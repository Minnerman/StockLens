"""StockLens desktop client. The UI is bundled and never needs a web server."""
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
from urllib.parse import quote

from PySide6.QtCore import QObject, QLockFile, QStandardPaths, Qt, QTimer, QUrl, Signal, Slot
from PySide6.QtGui import QColor, QDesktopServices, QIcon
from PySide6.QtWidgets import QApplication, QMainWindow, QMessageBox
from PySide6.QtWebChannel import QWebChannel
from PySide6.QtWebEngineCore import QWebEnginePage, QWebEngineSettings
from PySide6.QtWebEngineWidgets import QWebEngineView

from app_updates import AppUpdates
import self_update
import etf

VERSION = "0.4.0"
ROOT = Path(__file__).resolve().parent
INDEX = QUrl.fromLocalFile(str(ROOT / "index.html"))
LINKS = {
    "prices": "https://huggingface.co/datasets/defeatbeta/yahoo-finance-data",
    "quotes": "https://finviz.com/",
    "directory": "https://www.nasdaqtrader.com/trader.aspx?id=symbollookup",
    "licence": "https://opendatacommons.org/licenses/by/1-0/",
}


class Cancelled(Exception):
    pass


class Library:
    """Single writer. Never point a reader at an unfinished download."""

    def __init__(self, home):
        import market, finance, foreign
        self.market, self.finance, self.foreign = market, finance, foreign
        self.home = home
        self.data = home / "data"
        self.prefs = home / "preferences.json"
        self.backup = home / "previous-snapshot"
        self.db = market.db_connect()
        self.lock = threading.RLock()
        self.reset()
        if not self.data.exists() and self.backup.exists():
            self.backup.rename(self.data)
        self.opening_error = False
        if self.data.exists():
            try:
                snapshot = market.read(self.data / "screen.json")
                if not all((self.data / name).is_file() for name in
                           ("stock_prices.parquet", "earnings.parquet", "financials.parquet")):
                    raise ValueError("Incomplete library")
                self.use(snapshot, self.data)
            except Exception:
                self.reset()
                self.opening_error = True

    def reset(self):
        self.snapshot = None
        self.symbols = set()
        self.overseas = {}

    def use(self, snapshot, folder):
        symbols = {row["t"] for row in snapshot["rows"]}
        if not symbols or not snapshot["through"]:
            raise ValueError("No usable listings")
        overseas = self.foreign.available(self.db, snapshot, folder)
        self.snapshot, self.symbols, self.overseas = snapshot, symbols, overseas

    def install(self, tmp, dest, new):
        with self.lock:
            previous = self.snapshot, self.symbols, self.overseas
            self.use(new, dest)
            try:
                if self.backup.exists():
                    self.backup.rename(tmp / "older")
                if self.data.exists():
                    self.data.rename(self.backup)
                dest.rename(self.data)
            except Exception:
                self.snapshot, self.symbols, self.overseas = previous
                if not self.data.exists() and self.backup.exists():
                    self.backup.rename(self.data)
                raise
            # The new snapshot is already committed. A locked old file can
            # stay in the backup folder until the next successful refresh.
            if self.backup.exists():
                try:
                    self.backup.rename(tmp / "prior")
                except OSError:
                    pass

    def preference(self):
        try:
            pref = self.market.read(self.prefs)
            return pref if isinstance(pref, dict) else {}
        except (OSError, ValueError):
            return {}

    def bars(self, ticker, step):
        with self.lock:
            bars = self.market.quotes(self.db, self.data, ticker, step)
            bars = self.finance.chart(self.db, self.data, ticker, bars)
            return self.foreign.extend(self.db, self.overseas.get(ticker), ticker, step, bars)


class Channel(QObject):
    # Expose only a message endpoint to the bundled page, never the window itself.
    output = Signal(str, str)
    done = Signal(str, str)
    release_result = Signal(str)
    install_progress = Signal(str, int)
    install_ready = Signal(object)

    def __init__(self, library, smoke=False):
        super().__init__()
        self.library = library
        self.smoke = smoke
        self.etfs = etf.Service(library.home, library.data, lambda: library.snapshot, self.send)
        self.busy = False
        self.stop = threading.Event()
        self.done.connect(self.finished)
        self.release_result.connect(self.release_checked)
        self.updates = AppUpdates(library.home, VERSION, self.release_result.emit)
        self.package = self_update.installed_package()
        self.install_stop = threading.Event()
        self.install_status = ""
        self.verified_file = None
        self.install_progress.connect(self.set_install_status)
        self.install_ready.connect(self.activate)
        if self.package and not smoke:
            self_update.cleanup(library.home, VERSION)

    @property
    def installing(self):
        return self.install_status in ("verifying", "downloading", "installing")

    def report_version(self, percent=-1):
        self.send("appUpdates", dict(self.updates.state(), package=self.package,
                  install=self.install_status, percent=percent))

    @Slot(str)
    def release_checked(self, latest):
        self.updates.finish(latest)
        self.report_version()

    @Slot(str, int)
    def set_install_status(self, stage, percent=-1):
        self.install_status = stage
        self.report_version(percent)

    def install_release(self, version):
        try:
            installer = self_update.download(self.library.home, VERSION, version, self.package,
                                             self.install_progress.emit, self.install_stop)
        except self_update.Stopped:
            self.install_progress.emit("cancelled", -1)
        except self_update.VerificationError:
            self.install_progress.emit("unverified", -1)
        except Exception:
            self.install_progress.emit("failed", -1)
        else:
            self.verified_file = installer
            self.install_progress.emit("installing", -1)
            try:
                activate = self_update.prepare(self.package, installer, self.library.home)
            except Exception:
                self.install_progress.emit("manual", -1)
            else:
                self.install_ready.emit(activate)

    @Slot(object)
    def activate(self, action):
        try:
            action()
        except Exception:
            self.set_install_status("manual")
        else:
            self.install_status = ""
            QApplication.exit(0)

    def send(self, event, payload):
        self.output.emit(event, json.dumps(payload, allow_nan=False, separators=(",", ":")))

    @Slot(str)
    def receive(self, raw):
        if len(raw) > 150000:
            return
        lib = self.library
        try:
            msg = json.loads(raw)
            cmd, ticker = msg["cmd"], msg.get("t")
            if cmd == "ready":
                try:
                    language = lib.market.read(lib.home / "language.json")
                except (OSError, ValueError):
                    language = "en"
                self.send("language", "fa" if language == "fa" else "en")
                if lib.snapshot:
                    self.send("init", dict(lib.snapshot, pref=lib.preference()))
                    self.etfs.init()
                else:
                    self.send("welcome", {"repair": lib.opening_error, "version": VERSION})
                if not self.smoke:
                    self.report_version()
            elif cmd == "language" and msg.get("language") in ("en", "fa"):
                lib.market.write(lib.home / "language.json", msg["language"])
            elif cmd == "appUpdates" and not self.smoke and not self.installing:
                if msg.get("action") == "check":
                    self.install_status = ""
                self.updates.handle(msg.get("action"))
                self.report_version()
            elif cmd == "installRelease" and self.package and not self.smoke and not self.installing:
                if self.busy or self.etfs.busy:
                    self.set_install_status("busy")
                elif (self.updates.available() and not self.updates.checking
                      and msg.get("version") == self.updates.latest):
                    self.verified_file = None
                    self.install_stop.clear()
                    self.set_install_status("verifying")
                    threading.Thread(target=self.install_release, args=(self.updates.latest,),
                                     daemon=True).start()
                else:
                    self.set_install_status("unverified")
            elif cmd == "stopInstall" and self.install_status in ("verifying", "downloading"):
                self.install_stop.set()
            elif cmd == "showInstaller" and self.install_status == "manual" and self.verified_file:
                QDesktopServices.openUrl(QUrl.fromLocalFile(str(self.verified_file.parent)))
            elif cmd == "visible" and self.smoke:
                QApplication.exit(0)
            elif cmd == "chart" and ticker in lib.symbols and msg["step"] in ("D", "W", "M"):
                bars, info = lib.bars(ticker, msg["step"])
                self.send("bars", {"id": msg["id"], "data": bars, "home": info})
            elif cmd == "financials" and ticker in lib.symbols:
                with lib.lock:
                    rows = lib.finance.statement_table(lib.db, lib.data, ticker)
                self.send("financials", {"t": ticker, "accounts": rows})
            elif cmd == "save" and lib.snapshot and isinstance(msg["pref"], dict):
                lib.market.write(lib.prefs, msg["pref"])
            elif cmd.startswith("etf") and not self.smoke:
                self.etfs.handle(msg, self.busy or self.installing)
            elif cmd == "link":
                url = LINKS.get(msg["kind"]) or etf.link(msg["kind"], ticker)
                if msg["kind"] == "release":
                    url = self.updates.release_page()
                if msg["kind"] == "finviz" and ticker in lib.symbols:
                    url = "https://finviz.com/quote.ashx?t=" + quote(ticker, safe="")
                if msg["kind"] == "sec" and str(msg.get("cik", "")).isdigit():
                    url = "https://www.sec.gov/edgar/browse/?CIK=" + str(int(msg["cik"]))
                if url:
                    QDesktopServices.openUrl(QUrl(url))
            elif cmd == "refresh" and not self.busy and not self.smoke and not self.installing:
                if self.etfs.busy:
                    self.send("failed", "An ETF download is in progress.")
                    return
                self.busy = True
                self.stop.clear()
                threading.Thread(target=self.refresh, daemon=True).start()
            elif cmd == "cancel" and self.busy:
                self.stop.set()
        except Exception:
            self.send("message", "Could not complete this action. Check the local data and try again.")

    def refresh(self):
        def notice(text):
            if self.stop.is_set():
                raise Cancelled
            self.send("progress", text)

        def install(tmp, dest, new):
            notice("Saving your library…")
            self.library.install(tmp, dest, new)

        try:
            self.library.market.refresh(notice, install)
            self.done.emit("updated", "")
        except Cancelled:
            self.done.emit("cancelled", "Download stopped. Verified files will be reused on retry.")
        except ValueError as error:
            self.done.emit("failed", str(error)[:240])
        except Exception:
            self.done.emit("failed", "Could not finish the download. Check your connection and free disk space, then retry.")

    @Slot(str, str)
    def finished(self, event, message):
        self.busy = False
        if event == "updated":
            self.send(event, dict(self.library.snapshot, pref=self.library.preference()))
            self.etfs.init()
        else:
            self.send(event, message)


class LocalPage(QWebEnginePage):
    def acceptNavigationRequest(self, url, kind, main_frame):
        return main_frame and url == INDEX

    def createWindow(self, kind):
        return None


class Window(QMainWindow):
    def __init__(self, library, smoke=False):
        super().__init__()
        self.setWindowTitle("StockLens")
        self.setMinimumSize(960, 660)
        self.resize(1440, 900)
        self.view = QWebEngineView(self)
        self.setCentralWidget(self.view)
        self.view.setContextMenuPolicy(Qt.ContextMenuPolicy.NoContextMenu)
        self.view.setAcceptDrops(False)
        page = LocalPage(self.view)
        page.setBackgroundColor(QColor("#080e18"))
        page.settings().setAttribute(QWebEngineSettings.WebAttribute.LocalContentCanAccessRemoteUrls, False)
        self.view.setPage(page)
        self.bridge = Channel(library, smoke)
        self.channel = QWebChannel(page)
        self.channel.registerObject("desktop", self.bridge)
        page.setWebChannel(self.channel)
        self.view.load(INDEX)

    def closeEvent(self, event):
        if self.bridge.installing:
            event.ignore()
        elif self.bridge.busy or self.bridge.etfs.busy:
            event.ignore()
            self.bridge.send("message", "A data update is running. Stop it or wait for it to finish.")
        else:
            event.accept()


def main():
    smoke = "--smoke-test" in sys.argv
    app = QApplication([sys.argv[0]])
    app.setApplicationName("StockLens")
    app.setApplicationVersion(VERSION)
    app.setDesktopFileName("stocklens")
    app.setWindowIcon(QIcon(str(ROOT / "stocklens.svg")))
    if smoke:
        scratch = tempfile.TemporaryDirectory()
        os.environ["STOCKLENS_HOME"] = scratch.name
    home = Path(os.environ.get("STOCKLENS_HOME") or QStandardPaths.writableLocation(
        QStandardPaths.StandardLocation.AppLocalDataLocation)).expanduser().resolve()
    os.environ["STOCKLENS_HOME"] = str(home)
    try:
        home.mkdir(parents=True, exist_ok=True)
        instance = QLockFile(str(home / "stocklens.lock"))
        instance.setStaleLockTime(0)
        if not instance.tryLock(15000 if "--after-update" in sys.argv else 100):
            raise RuntimeError("Close any other StockLens window and check write access to your data folder.")
        window = Window(Library(home), smoke)
    except Exception as exc:
        if smoke:
            raise
        QMessageBox.critical(None, "StockLens could not open", str(exc))
        return 1
    if smoke:
        import requests
        if not Path(requests.certs.where()).is_file():
            return 2
        QTimer.singleShot(25000, lambda: app.exit(1))
        window.show()
    else:
        window.showMaximized()
    result = app.exec()
    instance.unlock()
    return result


if __name__ == "__main__":
    sys.exit(main())
