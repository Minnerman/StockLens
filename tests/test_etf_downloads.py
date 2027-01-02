"""End-to-end local transfer tests using a tiny, synthetic directory."""
from collections import Counter
from pathlib import Path
import tempfile
import threading
import unittest
from unittest.mock import MagicMock, patch

import requests

import etf
import etf_net


class TransferTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.events = []
        self.counts = Counter()
        self.symbols = ['SPY', 'ONE', 'TWO', 'NONE']
        self.day = '2026-12-28'
        self.offline = set()
        self.directory()
        self.enterContext(patch('etf_facts.fetch', side_effect=self.catalogue))
        self.enterContext(patch('etf_history.history', side_effect=self.history))
        self.enterContext(patch('etf_facts.detail', return_value={'holdings': [{'n': 'Example', 'w': 70}]}))
        self.enterContext(patch('etf_net.fetch', side_effect=AssertionError('Unexpected network transfer')))
        self.restart()

    def directory(self):
        (self.home / 'traded.txt').write_text('Symbol|Security Name|Listing Exchange|ETF|Test Issue\n' +
            ''.join(f'{t}|Fund {t}|P|Y|N\n' for t in self.symbols))

    def catalogue(self, folder, tickers, stocks, notice, stop):
        return {t: dict(t=t, n='Fund '+t, date=self.day, asof=self.day) for t in tickers}

    def history(self, ticker, *args, **kwargs):
        self.counts[ticker] += 1
        if ticker in self.offline:
            raise requests.ConnectionError('Disconnected')
        if ticker == 'NONE':
            return None
        return dict(daily=[[self.day, None, None, None, 10., None, self.day, 100., None, None, 0]], dist=[])

    def restart(self):
        snap = dict(rows=[], through=self.day)
        self.service = etf.Service(self.home, self.home, lambda: snap,
                                   lambda event, data: self.events.append((event, data)))
        self.service.init()

    def run_sync(self, mode):
        self.service.stop.clear()
        self.service.busy = True
        self.service._refresh(mode)
        self.assertEqual(self.events[-1][0], 'etfInit', self.events[-1][0])
        self.assertFalse(self.service.busy)
        return self.events[-1][1]

    def test_basic_complete_and_update_adds_new_listings(self):
        basic = self.run_sync('basic')
        self.assertFalse(basic['complete'])
        self.assertEqual(self.counts, {'SPY': 1})
        self.assertEqual(len(basic['rows']), 4)
        complete = self.run_sync('complete')
        self.assertTrue(complete['complete'])
        self.assertEqual(self.counts, dict.fromkeys(self.symbols, 1))
        self.assertNotIn('pending', complete)
        self.assertEqual(sum('historyThrough' in r for r in complete['rows']), 3)
        self.assertIn('1 ', complete['warning'])
        self.symbols.append('NEW')
        self.directory()
        self.run_sync('update')
        self.assertEqual(self.counts, dict.fromkeys(self.symbols, 1))
        self.run_sync('basic')
        self.assertTrue(self.service._read('NEW', 'M', False)['bars'])
        self.assertEqual(self.counts['NEW'], 1)

    def test_pause_and_restart_avoid_repeating_completed_downloads(self):
        def pause(event, data):
            self.events.append((event, data))
            if event == 'etfProgress' and data['done'] == 1:
                self.service.handle(dict(cmd='etfCancel'))
        self.service.send = pause
        partial = self.run_sync('complete')
        self.assertEqual(partial['pending']['done'], 1)
        self.assertEqual(self.counts, {'SPY': 1})
        self.restart()
        self.assertEqual(self.events[-1][1]['pending'], partial['pending'])
        self.assertTrue(self.service._read('SPY', 'W', False)['bars'])
        self.assertTrue(self.service._read('ONE', 'W', False)['unavailable'])
        finished = self.run_sync('resume')
        self.assertNotIn('pending', finished)
        self.assertEqual(self.counts, dict.fromkeys(self.symbols, 1))

    def test_confirmed_missing_fund_has_offline_details_and_no_network(self):
        self.run_sync('complete')
        self.restart()
        missing = self.service._read('NONE', 'D', False)
        self.assertTrue(missing['unavailable'])
        self.assertEqual(missing['holdings'][0]['n'], 'Example')
        self.assertEqual(self.counts['NONE'], 1)
        self.service._read('NONE', 'D', True)
        self.assertEqual(self.counts['NONE'], 2)

    def test_recovery_only_retries_transient_failures_and_keeps_old_prices(self):
        self.run_sync('complete')
        old = self.day
        self.day = '2026-12-29'
        self.offline.add('TWO')
        partial = self.run_sync('update')
        self.assertEqual(partial['pending']['done'], 3)
        self.assertEqual(self.service._read('TWO', 'M', False)['bars'][-1][0], old)
        self.offline.clear()
        self.restart()
        self.assertNotIn('pending', self.run_sync('resume'))
        self.assertEqual(self.counts, {'SPY': 2, 'ONE': 2, 'TWO': 3, 'NONE': 2})
        self.assertEqual(self.service._read('TWO', 'D', False)['bars'][-1][0], self.day)

    def test_partial_catalogue_does_not_replace_library(self):
        self.run_sync('complete')
        with patch('etf_facts.fetch', return_value={}):
            self.service._refresh('update')
        self.assertEqual(self.events[-1][0], 'etfError')
        self.assertEqual(self.events[-1][1]['pending']['mode'], 'update')
        self.restart()
        self.assertEqual(len(self.events[-1][1]['rows']), 4)
        self.run_sync('resume')
        self.assertEqual(self.counts, dict.fromkeys(self.symbols, 1))


class NetworkTests(unittest.TestCase):
    def test_backoff_and_cancel(self):
        self.assertEqual(etf_net._backoff('42', 5), 42)
        self.assertEqual(etf_net._backoff('not a date', 5), 5)
        stop = threading.Event()
        stop.set()
        with self.assertRaises(InterruptedError):
            etf_net.fetch('https://etfiq.com/data/series/spy.json', stop, 100)

    def test_retry_transient_http_error_and_enforce_size(self):
        session = MagicMock()
        response = session.get.return_value.__enter__.return_value
        response.url = 'https://etfiq.com/data/series/spy.json'
        response.is_redirect = False
        response.status_code = 502
        response.headers = {}
        response.raise_for_status.side_effect = [requests.HTTPError(response=response), None, None]
        response.iter_content.return_value = [b'price']
        stop = threading.Event()
        with patch.object(etf_net._local, 'session', session, create=True), \
             patch.object(etf_net, '_pace'), patch.object(stop, 'wait', return_value=False):
            self.assertEqual(etf_net.fetch(response.url, stop, 10), b'price')
            self.assertEqual(session.get.call_count, 2)
            with self.assertRaises(ValueError):
                etf_net.fetch(response.url, stop, 4)

    def test_no_unapproved_destination(self):
        with self.assertRaises(ValueError):
            etf_net.fetch('https://other.example/data.json', threading.Event(), 100)


if __name__ == '__main__':
    unittest.main()
