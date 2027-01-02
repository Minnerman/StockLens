"""Local update checks. No network, desktop app or real installer required."""
import errno
import io
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch

import portable_update as updater
from check_portable import make_fixture


@unittest.skipUnless(sys.platform in ("linux", "darwin"), "Portable installs only")
class UpdateTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.home = self.root / "data"
        self.home.mkdir()
        self.note = self.home / "preferences.json"
        self.note.write_text('{"language":"fa"}')
        self.mac = sys.platform == "darwin"
        self.folder, self.binary = make_fixture(self.root, self.mac)
        self.archive = self.root / "download.tar.gz"
        self.enterContext(patch.object(Path, "home", return_value=self.root))

    def package(self, bad_member=None):
        with tarfile.open(self.archive, "w:gz") as tar:
            for path in ("StockLens/StockLens", "StockLens/_internal/index.html"):
                entry = tarfile.TarInfo(path)
                entry.size = 3
                entry.mode = 0o755
                tar.addfile(entry, io.BytesIO(b"new"))
            if bad_member:
                tar.addfile(bad_member)

    def prepare(self):
        if self.mac:
            def copy(image, dst):
                make_fixture(self.root / "staging", True)[0].rename(dst)
                (dst / "Contents/MacOS/StockLens").write_text("new")

            self.enterContext(patch.object(updater, "_mac_copy", side_effect=copy))
        else:
            self.package()
        return updater.prepare("macos-arm64" if self.mac else "linux-archive",
                               self.archive, self.binary, self.home, None)

    def test_activation_and_backup(self):
        callback = self.prepare()
        self.assertEqual(self.binary.read_text(), "old")
        with patch.object(updater, "_launch") as launch:
            callback()
            launch.assert_called_once_with(self.folder, self.mac)
        self.assertEqual(self.binary.read_text(), "new")
        self.assertEqual(self.note.read_text(), '{"language":"fa"}')
        backup, = self.folder.parent.glob(".StockLens-backup-*")
        self.assertEqual((backup / self.binary.relative_to(self.folder.parent)).read_text(), "old")
        with self.assertRaises(OSError):
            callback()

    def test_immediate_launch_failure_restores_current_app(self):
        callback = self.prepare()
        with patch.object(updater, "_launch", side_effect=OSError("Launch denied")):
            with self.assertRaisesRegex(OSError, "Launch denied"):
                callback()
        self.assertEqual(self.binary.read_text(), "old")
        self.assertFalse(list(self.folder.parent.glob(".StockLens-backup-*")))
        self.assertTrue(self.note.exists())

    def test_never_replace_an_app_containing_the_library(self):
        self.home = self.folder / "library"
        with self.assertRaises(OSError):
            self.prepare()
        self.assertEqual(self.binary.read_text(), "old")

    def test_reject_escaping_paths_and_links(self):
        link = tarfile.TarInfo("StockLens/_internal/link")
        link.type = tarfile.SYMTYPE
        link.linkname = "../../outside"
        for i, member in enumerate((tarfile.TarInfo("StockLens/../outside"), link)):
            self.package(member)
            with self.assertRaises((OSError, tarfile.FilterError)):
                updater._unpack(self.archive, self.root / f"package{i}")
            self.assertFalse((self.root / "outside").exists())

    def test_apple_busy_image_retries_normal_eject(self):
        mount = self.root / "mount"
        cmd = ["/usr/bin/hdiutil", "detach", mount]
        busy = subprocess.CalledProcessError(errno.EBUSY, cmd)
        with patch.object(updater.time, "sleep") as pause, \
             patch.object(updater.subprocess, "run", side_effect=[busy, None]) as run:
            updater._mac_detach(mount)
            self.assertEqual([call.args[0] for call in run.call_args_list], [cmd, cmd])
            pause.assert_called_once_with(2)

    def test_apple_detach_errors_still_abort(self):
        for code, attempts in ((errno.EBUSY, 3), (errno.EPERM, 1)):
            error = subprocess.CalledProcessError(code, "detach")
            with patch.object(updater.time, "sleep"), \
                 patch.object(updater.subprocess, "run", side_effect=error) as run:
                with self.assertRaises(subprocess.CalledProcessError):
                    updater._mac_detach(self.root / "mount")
                self.assertEqual(run.call_count, attempts)

    def test_mount_detached_even_when_copy_fails(self):
        def error_on_copy(command, **kwargs):
            if command[0].endswith("ditto"):
                raise OSError("No space")

        mount = self.root / "mount"
        (mount / "StockLens.app").mkdir(parents=True)
        with patch.object(tempfile, "mkdtemp", return_value=str(mount)), \
             patch.object(Path, "is_mount", return_value=True), \
             patch.object(updater.subprocess, "run", side_effect=error_on_copy) as run:
            with self.assertRaisesRegex(OSError, "No space"):
                updater._mac_copy(self.archive, self.root / "staged")
            self.assertIn("-readonly", run.call_args_list[0].args[0])
            self.assertIn("--qtn", run.call_args_list[1].args[0])
            self.assertEqual(run.call_args.args[0], ["/usr/bin/hdiutil", "detach", mount])
