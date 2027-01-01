"""Offline coverage for release discovery, reminders and user control."""
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

from app_updates import API, DAY, RELEASES, AppUpdates, fetch_latest


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.home = Path(tmp.name)
        self.updates = AppUpdates(self.home, "0.1.9", Mock())

    @patch("app_updates.requests.Session.get")
    def test_published_metadata_only(self, get):
        valid = dict(tag_name="v0.1.10", draft=False, prerelease=False,
                     html_url="https://example.org/untrusted")
        get.return_value.status_code = 200
        get.return_value.json.return_value = valid
        self.updates.finish(fetch_latest("0.1.9"))
        self.assertEqual(get.call_args.args, (API,))
        self.assertFalse(get.call_args.kwargs["allow_redirects"])
        self.assertEqual(self.updates.release_page(), RELEASES + "/tag/v0.1.10")
        self.assertTrue(self.updates.state()["notify"])
        for change in (dict(draft=True), dict(prerelease=True), dict(tag_name="v1.0.0-beta"),
                       dict(tag_name="v1.0.0/other"), dict(tag_name=None)):
            get.return_value.json.return_value = dict(valid, **change)
            with self.assertRaises(ValueError):
                fetch_latest("0.1.9")
        get.return_value.status_code = 403
        with self.assertRaises(OSError):
            fetch_latest("0.1.9")

    def test_dismissal_tracks_only_one_newer_version(self):
        for version in ("0.1.8", "0.1.9"):
            self.updates.finish(version)
            self.assertFalse(self.updates.state()["available"])
        self.updates.finish("0.1.10")
        self.updates.handle("dismiss")
        reopened = AppUpdates(self.home, "0.1.9", Mock())
        self.assertTrue(reopened.state()["available"])
        self.assertFalse(reopened.state()["notify"])
        reopened.finish("0.2.0")
        self.assertTrue(reopened.state()["notify"])
        installed = AppUpdates(self.home, "0.2.0", Mock())
        self.assertFalse(installed.state()["notify"])

    @patch("app_updates.threading.Thread")
    def test_schedule_opt_out_and_manual_retry(self, thread):
        self.updates.finish("0.1.9")
        self.updates.handle("auto")
        thread.assert_not_called()
        self.updates.checked -= DAY
        self.updates.handle("auto")
        self.updates.handle("check")
        thread.return_value.start.assert_called_once()
        self.updates.finish("0.1.9")
        self.updates.handle("disable")
        reopened = AppUpdates(self.home, "0.1.9", Mock())
        reopened.checked -= DAY
        reopened.handle("auto")
        self.assertFalse(reopened.checking)
        self.assertFalse(reopened.state()["automatic"])
        reopened.handle("check")
        self.assertTrue(reopened.checking)
        reopened.finish("1.0.0")
        self.assertTrue(reopened.available())
        self.assertFalse(reopened.state()["notify"])

    @patch("app_updates.fetch_latest", side_effect=OSError("Offline"))
    def test_offline_keeps_cached_version_and_library(self, fetch):
        prefs = self.home / "preferences.json"
        prefs.write_text('{"theme":"dark"}')
        self.updates.finish("0.1.10")
        self.updates._request()
        self.updates.on_result.assert_called_once_with("")
        self.updates.finish("")
        self.assertTrue(self.updates.state()["failed"])
        self.assertTrue(self.updates.state()["available"])
        self.assertEqual(prefs.read_text(), '{"theme":"dark"}')

    def test_unusable_settings_never_supply_a_link(self):
        for bad in ("{", "[]", json.dumps({"latest": "https://example.org", "checked": 100})):
            self.updates.file.write_text(bad)
            reopened = AppUpdates(self.home, "0.1.9", Mock())
            self.assertEqual(reopened.release_page(), RELEASES + "/latest")
            self.assertEqual(reopened.checked, 0)
