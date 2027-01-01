"""Check for a newer public StockLens release without downloading an installer."""
import json
import re
import threading
import time

import requests


RELEASES = "https://github.com/Minnerman/StockLens/releases"
API = "https://api.github.com/repos/Minnerman/StockLens/releases/latest"
DAY = 24 * 60 * 60


def version_number(text):
    if not isinstance(text, str) or not re.fullmatch(r"[0-9]{1,8}\.[0-9]{1,8}\.[0-9]{1,8}", text):
        return ()
    return tuple(map(int, text.split(".")))


def fetch_latest(current):
    # Public metadata only. Do not pick up GitHub credentials from a .netrc.
    with requests.Session() as session:
        session.trust_env = False
        response = session.get(API, timeout=(4, 8), allow_redirects=False,
                               headers={"Accept": "application/vnd.github+json",
                                        "User-Agent": "StockLens/" + current})
        if response.status_code != 200:
            raise OSError("GitHub release check unavailable")
        release = response.json()
    if (not isinstance(release, dict) or release.get("draft") is not False
            or release.get("prerelease") is not False):
        raise ValueError("Expected a published release")
    tag = release.get("tag_name")
    if not isinstance(tag, str) or not tag.startswith("v") or not version_number(tag[1:]):
        raise ValueError("Unexpected release tag")
    return tag[1:]


class AppUpdates:
    """State belongs to the UI thread. Only the HTTPS request runs in a worker."""

    def __init__(self, home, current, on_result):
        self.file = home / "app-updates.json"
        self.current = current
        self.on_result = on_result
        self.checking = self.failed = self.save_error = False
        try:
            saved = json.loads(self.file.read_text(encoding="utf-8"))
        except (ValueError, OSError):
            saved = {}
        if not isinstance(saved, dict):
            saved = {}
        self.automatic = saved.get("automatic") is not False
        self.dismissed = saved.get("dismissed", "")
        self.latest = saved.get("latest", "")
        if not version_number(self.latest):
            self.latest = ""
        self.checked = saved.get("checked", 0)
        if not isinstance(self.checked, int) or not self.latest:
            self.checked = 0

    def save(self):
        state = dict(automatic=self.automatic, checked=self.checked,
                     latest=self.latest, dismissed=self.dismissed)
        try:
            pending = self.file.with_suffix(".tmp")
            pending.write_text(json.dumps(state), encoding="utf-8")
            pending.replace(self.file)
            self.save_error = False
        except OSError:
            self.save_error = True

    def available(self):
        return version_number(self.latest) > version_number(self.current)

    def release_page(self):
        # Never open arbitrary URLs supplied by the API, settings file or UI.
        if self.available():
            return RELEASES + "/tag/v" + self.latest
        return RELEASES + "/latest"

    def state(self):
        available = self.available()
        return dict(current=self.current, latest=self.latest, available=available,
                    notify=available and self.automatic and self.dismissed != self.latest,
                    automatic=self.automatic, checking=self.checking,
                    failed=self.failed, saveError=self.save_error)

    def handle(self, action):
        if action in ("enable", "disable"):
            self.automatic = action == "enable"
            self.save()
        elif action == "dismiss" and self.available():
            self.dismissed = self.latest
            self.save()
        elif action in ("auto", "check") and not self.checking:
            if action == "auto" and (not self.automatic or 0 <= time.time() - self.checked < DAY):
                return
            self.checking = True
            self.failed = False
            threading.Thread(target=self._request, daemon=True).start()

    def _request(self):
        try:
            result = fetch_latest(self.current)
        except (OSError, ValueError):
            result = ""
        self.on_result(result)

    def finish(self, latest):
        self.checking = False
        self.failed = not version_number(latest)
        if not self.failed:
            self.latest = latest
            self.checked = int(time.time())
            self.save()
