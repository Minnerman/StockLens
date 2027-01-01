"""Offline tests for first-run download, failure recovery and update safety."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import Mock, patch

import requests

import market


class DownloadTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.data = self.home / 'data'
        self.files = {'company_tickers.json': b'{}', 'stock_prices.parquet': b'prices'}
        self.published = self.files.copy()
        self.requests = []
        self.installed = Mock()
        self.snapshot = {'through': '2025-01-31', 'rows': [{}] * 100}
        self.build = Mock(return_value=self.snapshot)
        self.enterContext(patch.multiple(market, HOME=self.home, DATA=self.data,
                                         FILES=list(self.files), build=self.build))
        self.enterContext(patch.object(requests.Session, 'get', self.fetch))

    def fetch(self, url, **kwargs):
        name = url.split('/')[-1]
        self.requests.append(name)
        if url == market.SOURCE + 'spec.json':
            raw = json.dumps({'hashes': {'US/' + k: hashlib.sha256(v).hexdigest()
                                        for k, v in self.files.items()}}).encode()
        elif url == market.DIRECTORY:
            raw = b'listings'
        else:
            self.assertEqual(url, market.SOURCE + 'data/US/' + name)
            raw = self.published[name]
        r = requests.Response()
        r.status_code = 200
        r.url = url
        r._content = raw
        r._content_consumed = True
        return r

    def test_interrupted_first_install_reuses_only_verified_files(self):
        class Cancelled(Exception):
            pass

        def cancel(label):
            if 'historical prices' in label and ' MB' in label:
                raise Cancelled()

        with self.assertRaises(Cancelled):
            market.refresh(cancel, self.installed)
        self.installed.assert_not_called()
        self.assertFalse(self.data.exists())
        self.assertFalse(any(self.home.rglob('*.part')))
        self.requests.clear()
        market.refresh(lambda _: None, self.installed)
        self.assertEqual(self.requests, ['spec.json', 'stock_prices.parquet', 'nasdaqtraded.txt'])
        self.installed.assert_called_once()

    def test_corrupt_download_does_not_replace_existing_snapshot(self):
        self.data.mkdir()
        old = self.data / 'stock_prices.parquet'
        old.write_bytes(b'old')
        self.published[old.name] = b'truncated'
        with self.assertRaisesRegex(ValueError, 'checksum'):
            market.refresh(lambda _: None, self.installed)
        self.installed.assert_not_called()
        self.build.assert_not_called()
        self.assertEqual(old.read_bytes(), b'old')
        self.assertFalse((self.home / 'downloads' / old.name).exists())

    def test_unchanged_data_reused_and_invalid_index_repairable(self):
        self.data.mkdir()
        for name, raw in self.files.items():
            (self.data / name).write_bytes(raw)
        (self.data / 'screen.json').write_bytes(b'{')
        market.refresh(lambda _: None, self.installed)
        self.assertEqual(self.requests, ['spec.json', 'nasdaqtraded.txt'])
        self.installed.assert_called_once()

    def test_older_prices_and_large_coverage_loss_are_rejected(self):
        self.data.mkdir()
        for date, count, reason in [('2025-02-01', 100, 'older'), ('2025-01-30', 150, 'coverage')]:
            with self.subTest(reason):
                market.write(self.data / 'screen.json', {'through': date, 'rows': [{}] * count})
                with self.assertRaisesRegex(ValueError, reason):
                    market.refresh(lambda _: None, self.installed)
                self.installed.assert_not_called()


if __name__ == '__main__':
    unittest.main()
