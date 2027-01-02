"""Stage an authenticated StockLens download outside the live installation."""
import ctypes
import errno
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time


def _exchange(live, staged):
    # One filesystem operation keeps the app launchable even on power loss.
    # Refuse unsupported filesystems rather than removing an installation.
    libc = ctypes.CDLL(None, use_errno=True)
    a, b = os.fsencode(live), os.fsencode(staged)
    if sys.platform == "darwin":
        result = libc.renamex_np(a, b, 2)  # RENAME_SWAP
    else:
        result = libc.renameat2(-100, a, -100, b, 2)  # AT_FDCWD, RENAME_EXCHANGE
    if result:
        error = ctypes.get_errno()
        raise OSError(error, os.strerror(error))


def _unpack(archive, target):
    target.mkdir()
    size = count = 0

    def check(member, destination):
        nonlocal size, count
        count += 1
        size += member.size
        parts = Path(member.name).parts
        if (size > 2 * 1024**3 or count > 25000 or not parts or parts[0] != "StockLens"
                or ".." in parts or member.islnk()):
            raise OSError("Unexpected StockLens archive")
        if len(parts) == 1:
            if not member.isdir():
                raise OSError("Invalid StockLens folder")
            return None
        # Resolve even symbolic links within the replacement folder itself.
        return tarfile.data_filter(member.replace(name="/".join(parts[1:])), destination)

    with tarfile.open(archive, "r:gz") as package:
        package.extractall(target, filter=check)


def _mac_detach(mount):
    # macOS can briefly hold the read-only image open after ditto finishes.
    # Only retry a busy volume. Never force an eject or ignore a failure.
    for retry_delay in (2, 5, None):
        try:
            subprocess.run(["/usr/bin/hdiutil", "detach", mount], check=True, timeout=45)
            return
        except subprocess.CalledProcessError as exc:
            if exc.returncode != errno.EBUSY or retry_delay is None:
                raise
            time.sleep(retry_delay)


def _mac_copy(image, target):
    # Keep the mount outside the tree cleaned up after a failed copy.
    mount = Path(tempfile.mkdtemp(prefix="stocklens-image-"))
    try:
        subprocess.run(["/usr/bin/hdiutil", "attach", "-readonly", "-nobrowse",
                        "-mountpoint", mount, image], check=True, timeout=120)
        try:
            source = mount / "StockLens.app"
            if source.is_symlink() or not source.is_dir():
                raise OSError("No StockLens application in disk image")
            subprocess.run(["/usr/bin/ditto", "--qtn", source, target], check=True, timeout=240)
        finally:
            _mac_detach(mount)
    finally:
        if mount.exists() and not mount.is_mount():
            mount.rmdir()


def _validate(folder, mac):
    if mac:
        binary = folder / "Contents/MacOS/StockLens"
        with (folder / "Contents/Info.plist").open("rb") as source:
            info = plistlib.load(source)
        if (info.get("CFBundleIdentifier") != "app.stocklens.desktop"
                or info.get("CFBundleExecutable") != "StockLens"):
            raise OSError("Unexpected application identity")
    else:
        binary = folder / "StockLens"
        if ({f.name for f in folder.iterdir()} != {"_internal", "StockLens"}
                or (folder / "_internal").is_symlink()
                or not (folder / "_internal/index.html").is_file()):
            raise OSError("Only a standalone StockLens folder can be replaced")
    if binary.resolve() != binary or not binary.is_file() or not os.access(binary, os.X_OK):
        raise OSError("Missing StockLens executable")
    return binary


def _launch(folder, mac):
    if mac:
        # Launch Services handles any Gatekeeper prompts. Never clear quarantine.
        subprocess.run(["/usr/bin/open", "-n", folder, "--args", "--after-update"],
                       check=True)
    else:
        env = dict(os.environ, PYINSTALLER_RESET_ENVIRONMENT="1")
        env.pop("LD_LIBRARY_PATH", None)
        if "LD_LIBRARY_PATH_ORIG" in env:
            env["LD_LIBRARY_PATH"] = env["LD_LIBRARY_PATH_ORIG"]
        subprocess.Popen([folder / "StockLens", "--after-update"], cwd=folder,
                         env=env, start_new_session=True)


def prepare(kind, installer, executable, home, progress):
    """After signature verification, return a one-shot activation callback.

    The caller must close the current app after activation succeeds. A hidden
    sibling folder retains the previous version for recovery.
    """
    mac = kind in ("macos-arm64", "macos-x64")
    if not ((mac and sys.platform == "darwin")
            or (kind == "linux-archive" and sys.platform == "linux")):
        raise OSError("Unsupported installer")
    executable = executable.resolve(strict=True)
    live = executable.parents[2] if mac else executable.parent
    if mac:
        if live.name != "StockLens.app" or live.parent not in (
                Path("/Applications"), Path.home() / "Applications"):
            raise OSError("Install StockLens in Applications first")
    elif live.name != "StockLens":
        raise OSError("Expected a portable StockLens directory")
    if (home.resolve().is_relative_to(live) or installer.resolve().is_relative_to(live)
            or _validate(live, mac) != executable):
        raise OSError("Not a separate StockLens installation")

    original = live.stat()
    work = Path(tempfile.mkdtemp(prefix=".StockLens-backup-", dir=live.parent))
    staged = work / live.name
    try:
        if mac:
            _mac_copy(installer, staged)
        else:
            _unpack(installer, staged)
        _validate(staged, mac)
    except Exception:
        shutil.rmtree(work, ignore_errors=True)
        raise

    def activate():
        if not os.path.samestat(original, live.stat()):
            raise OSError("StockLens installation changed during the download")
        try:
            _exchange(live, staged)
        except OSError:
            shutil.rmtree(work, ignore_errors=True)
            raise
        try:
            _launch(live, mac)
        except Exception:
            _exchange(live, staged)
            shutil.rmtree(work, ignore_errors=True)
            raise

    return activate
