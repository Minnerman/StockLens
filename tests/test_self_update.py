"""Signed download fixtures. These tests never install code or use the network."""
import hashlib
import os
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import Mock, patch

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
import self_update as update


class DownloadTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        key = Ed25519PrivateKey.generate()
        public = key.public_key().public_bytes(serialization.Encoding.PEM,
                                               serialization.PublicFormat.SubjectPublicKeyInfo)
        self.enterContext(patch.object(update, "PUBLIC_KEY", public))
        self.enterContext(patch.object(update, "fetch_latest", return_value="0.3.0"))
        self.get = self.enterContext(patch.object(update.requests.Session, "get", side_effect=self.fetch))
        self.progress = Mock()
        self.stop = threading.Event()
        self.name = update.asset_name("0.3.0", "linux-archive")
        payload = b"test stocklens installer"
        manifest = (hashlib.sha256(payload).hexdigest() + "  " + self.name + "\n").encode()
        self.files = {self.name: payload, "SHA256SUMS.txt": manifest,
                      "SHA256SUMS.txt.sig": key.sign(manifest)}

    def fetch(self, url, **options):
        self.assertTrue(url.startswith(update.RELEASES + "/download/v0.3.0/"))
        self.assertFalse(options["allow_redirects"])
        data = self.files[url.split("/")[-1]]
        reply = Mock(is_redirect=False, status_code=200, headers={"Content-Length": str(len(data))})
        reply.iter_content.return_value = [data]
        context = Mock()
        context.__enter__ = Mock(return_value=reply)
        context.__exit__ = Mock(return_value=False)
        return context

    def download(self, version="0.3.0", kind="linux-archive"):
        return update.download(self.home, "0.2.0", version, kind, self.progress, self.stop)

    def test_distinct_installer_for_each_supported_platform(self):
        self.assertEqual({update.asset_name("0.3.0", k) for k in update.SUFFIX},
                         {"StockLens-0.3.0-" + n for n in (
                             "macos-arm64.dmg", "macos-x64.dmg", "windows-x64.exe",
                             "linux-x64.deb", "linux-x64.tar.gz")})

    def test_verified_download_and_cleanup(self):
        installer = self.download()
        self.assertEqual(installer.read_bytes(), self.files[self.name])
        self.progress.assert_called_once_with("downloading", 100)
        update.cleanup(self.home, "0.2.0")
        self.assertTrue(installer.exists())
        update.cleanup(self.home, "0.3.0")
        self.assertFalse(installer.parent.exists())

    def test_invalid_signature_or_wrong_package_never_reaches_download(self):
        with self.assertRaises(update.VerificationError):
            self.download(kind="windows")
        self.files["SHA256SUMS.txt.sig"] = b"x" * 64
        with self.assertRaises(update.VerificationError):
            self.download()
        self.assertFalse((self.home / "updates").exists())
        self.assertEqual(self.get.call_count, 4)

    def test_altered_installer_and_cancellation_remove_partial_files(self):
        self.files[self.name] += b"!"
        with self.assertRaises(update.VerificationError):
            self.download()
        self.stop.set()
        with self.assertRaises(update.Stopped):
            self.download()
        self.assertEqual(list((self.home / "updates").iterdir()), [])

    def test_version_must_be_latest_and_newer(self):
        for version in ("0.1.0", "0.2.0", "0.2.1", "../other", "0.3.0-beta"):
            with self.assertRaises(update.VerificationError):
                self.download(version)
        self.get.assert_not_called()

    def test_foreign_or_plaintext_redirects_not_followed(self):
        session = Mock()
        for url in ("http://github.com/download", "https://example.org", "https://github.com@example.org"):
            with self.assertRaises(update.VerificationError):
                list(update.chunks(session, url, 10, self.stop))
        session.get.assert_not_called()

    @patch.object(os, "startfile", create=True)
    def test_windows_installer_uses_os_prompts_and_no_reboot(self, start):
        update._windows(Path("update.exe"), Path("StockLens") / "StockLens.exe")
        self.assertIn("/NORESTART", start.call_args.kwargs["arguments"])
        self.assertIn("/STOCKLENSUPDATE=1", start.call_args.kwargs["arguments"])

    @patch("self_update.subprocess.run")
    def test_linux_deb_uses_system_authorisation_for_one_package(self, run):
        installer = self.home / "stocklens.deb"
        update._debian(installer, Path("/opt/stocklens/StockLens"))
        self.assertEqual(run.call_args.args[0], ["/usr/bin/pkexec", "/usr/bin/dpkg",
                         "--refuse-downgrade", "--install", str(installer)])
        self.assertTrue(run.call_args.kwargs["check"])
