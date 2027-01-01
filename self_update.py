"""Authenticated, user-initiated upgrades of packaged StockLens installations."""
import hashlib
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urlsplit

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.serialization import load_pem_public_key
import requests

from app_updates import RELEASES, fetch_latest, version_number

# Publisher key for the exact bytes of SHA256SUMS.txt. It is separate from
# GitHub credentials, Apple notarisation and Windows Authenticode.
PUBLIC_KEY = b"""-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA2vP1c9hU5X+tOHcwQn91V+foHF0Vd/iVEH7Ysi+0YK4=
-----END PUBLIC KEY-----
"""
SUFFIX = {
    "windows": "windows-x64.exe",
    "macos-arm64": "macos-arm64.dmg",
    "macos-x64": "macos-x64.dmg",
    "linux-deb": "linux-x64.deb",
    "linux-archive": "linux-x64.tar.gz",
}
MAX_DOWNLOAD = 600 * 1024 * 1024


class VerificationError(Exception):
    pass


class Stopped(Exception):
    pass


def installed_package():
    if not getattr(sys, "frozen", False):
        return ""
    if sys.platform == "win32":
        return "windows"
    if sys.platform == "darwin":
        return "macos-arm64" if platform.machine() == "arm64" else "macos-x64"
    if sys.platform == "linux":
        if Path(sys.executable).resolve() == Path("/opt/stocklens/StockLens"):
            return "linux-deb"
        return "linux-archive"
    return ""


def asset_name(version, kind):
    if not version_number(version) or kind not in SUFFIX:
        raise VerificationError
    return f"StockLens-{version}-{SUFFIX[kind]}"


def expected_hash(manifest, signature, name):
    try:
        load_pem_public_key(PUBLIC_KEY).verify(signature, manifest)
        rows = manifest.decode("ascii").splitlines()
    except (InvalidSignature, ValueError) as exc:
        raise VerificationError from exc
    hashes = [row[:64] for row in rows if row[64:] == "  " + name]
    if len(hashes) != 1 or not re.fullmatch("[0-9a-f]{64}", hashes[0]):
        raise VerificationError
    return hashes[0]


def chunks(session, url, limit, stop):
    """Constrain every redirect, response length and transfer to GitHub HTTPS."""
    for _ in range(4):
        if stop.is_set():
            raise Stopped
        dest = urlsplit(url)
        if dest.scheme != "https" or dest.netloc not in (
                "github.com", "release-assets.githubusercontent.com", "objects.githubusercontent.com"):
            raise VerificationError
        with session.get(url, stream=True, timeout=(6, 25), allow_redirects=False) as response:
            if response.is_redirect:
                url = response.headers["Location"]
                continue
            if response.status_code != 200:
                raise OSError("Release download failed")
            total = int(response.headers.get("Content-Length", 0))
            if not 0 <= total <= limit:
                raise VerificationError
            count = 0
            for block in response.iter_content(256 * 1024):
                if stop.is_set():
                    raise Stopped
                count += len(block)
                if count > limit:
                    raise VerificationError
                yield block, count, total
            if not count or (total and count != total):
                raise VerificationError
            return
    raise VerificationError


def download(home, current, version, kind, progress, stop):
    filename = asset_name(version, kind)
    if version_number(version) <= version_number(current) or fetch_latest(current) != version:
        raise VerificationError
    base = f"{RELEASES}/download/v{version}/"
    with requests.Session() as session:
        session.trust_env = False
        session.headers.update({"User-Agent": "StockLens/" + current, "Accept-Encoding": "identity"})

        def small(name, size):
            return b"".join(block for block, _, _ in chunks(session, base + name, size, stop))

        digest = expected_hash(small("SHA256SUMS.txt", 8192), small("SHA256SUMS.txt.sig", 64), filename)
        cache = home / "updates"
        cache.mkdir(mode=0o700, exist_ok=True)
        folder = Path(tempfile.mkdtemp(prefix="stocklens-", dir=cache))
        target = folder / filename
        partial = folder / "download.part"
        try:
            check = hashlib.sha256()
            last = None
            with partial.open("xb") as out:
                for block, count, total in chunks(session, base + filename, MAX_DOWNLOAD, stop):
                    out.write(block)
                    check.update(block)
                    percent = count * 100 // total if total else -1
                    if last != percent:
                        progress("downloading", percent)
                        last = percent
            if check.hexdigest() != digest:
                raise VerificationError
            if stop.is_set():
                raise Stopped
            if sys.platform == "win32":
                # Preserve Windows' normal internet-origin checks on NTFS.
                with open(str(partial) + ":Zone.Identifier", "w", encoding="ascii") as zone:
                    zone.write("[ZoneTransfer]\nZoneId=3\n")
            partial.replace(target)
            return target
        except Exception:
            shutil.rmtree(folder, ignore_errors=True)
            raise


def _windows(installer, executable):
    # ShellExecute lets Windows display its own security prompts. Inno Setup
    # shows installation progress. No reboot or privilege escalation is requested.
    args = subprocess.list2cmdline(["/SP-", "/SILENT", "/NORESTART", "/STOCKLENSUPDATE=1",
                                    "/DIR=" + str(executable.parent)])
    os.startfile(str(installer), "open", arguments=args, cwd=str(installer.parent))


def _debian(installer, executable):
    # Only the system package manager needs administrator approval.
    import portable_update
    env = os.environ.copy()
    env.pop("LD_LIBRARY_PATH", None)
    subprocess.run(["/usr/bin/pkexec", "/usr/bin/dpkg", "--refuse-downgrade",
                    "--install", str(installer)], check=True, env=env, stdin=subprocess.DEVNULL)
    return lambda: portable_update._launch(executable.parent, False)


def prepare(kind, installer, home):
    """Run blocking staging in the worker and return a main-thread action."""
    executable = Path(sys.executable).resolve()
    if kind != installed_package():
        raise VerificationError
    if kind == "windows":
        return lambda: _windows(installer, executable)
    if kind == "linux-deb":
        return _debian(installer, executable)
    import portable_update
    return portable_update.prepare(kind, installer, executable, home, None)


def cleanup(home, current):
    """Remove only our own old installer files after a successful upgrade."""
    try:
        if (home / "updates").is_symlink():
            return
        for directory in (home / "updates").glob("stocklens-*"):
            if directory.is_symlink() or not directory.is_dir():
                continue
            for path in directory.glob("StockLens-*"):
                match = re.fullmatch(r"StockLens-([0-9.]+)-(.+)", path.name)
                if (match and match[2] in SUFFIX.values() and version_number(match[1])
                        and version_number(match[1]) <= version_number(current)):
                    path.unlink(missing_ok=True)
            if not any(directory.iterdir()):
                directory.rmdir()
    except OSError:
        pass
