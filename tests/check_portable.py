"""Exercise a newly built package against an isolated stand-in for an old app."""
from pathlib import Path
import plistlib
import subprocess
import sys
import tempfile
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import portable_update


def make_fixture(root, mac):
    if mac:
        folder = root / "Applications/StockLens.app"
        executable = folder / "Contents/MacOS/StockLens"
        executable.parent.mkdir(parents=True)
        info = dict(CFBundleIdentifier="app.stocklens.desktop", CFBundleExecutable="StockLens")
        (folder / "Contents/Info.plist").write_bytes(plistlib.dumps(info))
    else:
        folder = root / "StockLens"
        executable = folder / "StockLens"
        (folder / "_internal").mkdir(parents=True)
        (folder / "_internal/index.html").write_text("old")
    executable.write_text("old")
    executable.chmod(0o755)
    return folder, executable


def verify(release):
    mac = sys.platform == "darwin"
    package, = release.glob("StockLens-*-macos-*.dmg" if mac else "StockLens-*-linux-x64.tar.gz")
    kind = ("macos-arm64" if package.name.endswith("-arm64.dmg") else "macos-x64") if mac else "linux-archive"
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp).resolve()
        folder, executable = make_fixture(root, mac)
        with patch.object(Path, "home", return_value=root):
            activate = portable_update.prepare(kind, package.resolve(), executable, root / "library", None)
        assert executable.read_text() == "old"
        # Avoid starting an interactive second copy or requiring OS approval in CI.
        with patch.object(portable_update, "_launch") as launch:
            activate()
            launch.assert_called_once_with(folder, mac)
        assert executable.stat().st_size > 100_000
        backup, = folder.parent.glob(".StockLens-backup-*")
        assert (backup / executable.relative_to(folder.parent)).read_text() == "old"
        if mac:
            assert (folder / "Contents/Resources/index.html").is_file()
        else:
            subprocess.run([executable, "--smoke-test"], check=True, timeout=45)
        print("Verified staged application and recoverable old copy:", package.name)


if __name__ == "__main__":
    verify(Path(sys.argv[1]))
