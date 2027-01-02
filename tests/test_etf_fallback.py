"""Offline checks for missing ETFIQ series and source separation."""
import datetime as dt
import json
import threading
import unittest
from unittest.mock import patch

import requests

import etf_history as h


def csv_data(rows):
    header = 'Datetime,Open,High,Low,Close,Adj Close,Volume\n'
    return (header + ''.join(f'{d}T00:00:00+0000,{o},{hi},{lo},{c},1,{vol}\n'
                             for d, o, hi, lo, c, vol in rows)).encode()


class PriceOnlyTests(unittest.TestCase):
    def setUp(self):
        self.stop = threading.Event()
        self.get = self.enterContext(patch.object(h.etf_net, 'fetch'))
        self.fund = dict(t='ABC', asof='2026-12-31', inception='2026-12-30',
                         date='2026-12-31', price=90)
        self.rows = [('2026-12-30', 99, 101, 98, 100, 45),
                     ('2026-12-31', 98, 99, 89, 90, 78)]
        self.get.return_value = csv_data(self.rows)

    def load(self, local=(), exchange='Nasdaq', available=False):
        return h.history('ABC', exchange, local, self.stop, available=available, fund=self.fund)

    def test_index_absence_fetches_only_nasdaq_and_uses_raw_close(self):
        result = self.load()
        self.get.assert_called_once_with(h.KAGGLE+'/stocks_us%2F1d%2FABC.csv', self.stop,
                                         5000000, optional=True)
        self.assertEqual(result['ohlcSource'], 'Kaggle')
        self.assertTrue(result['priceOnly'])
        self.assertTrue(result['distIncomplete'])
        self.assertEqual(result['dist'], [])
        month = h.period_bars(result['daily'], 'M')[0]
        self.assertEqual(month[1:6], [99, 101, 89, 90, 123])
        self.assertEqual(month[7:], [None, None, None, 10.0])

    def test_recent_verified_local_quote_and_recycled_ticker(self):
        previous = [('2021-03-01', 1, 2, 1, 2, 120)]
        result = self.load(previous + self.rows, exchange='NYSE Arca')
        self.assertEqual(result['ohlcSource'], 'StockLens')
        self.assertEqual(len(result['daily']), 2)
        self.assertIsNone(self.load(previous, exchange='NYSE Arca'))
        self.fund['price'] = 123.45
        self.assertIsNone(self.load(self.rows, exchange='NYSE Arca'))
        self.get.assert_not_called()

    def test_stale_local_data_falls_back_to_second_source(self):
        self.assertEqual(self.load(self.rows[:1])['ohlcSource'], 'Kaggle')
        self.fund['asof'] = '2027-02-01'
        self.assertIsNone(self.load(self.rows))

    def test_mismatch_or_recycled_listing_never_returns_unrelated_prices(self):
        self.fund['price'] = 5
        self.assertIsNone(self.load())
        self.fund.update(price=90, inception='2026-01-01')
        self.get.return_value = csv_data([('2026-02-02', 1, 2, 1, 2, 111)] + self.rows)
        self.assertIsNone(self.load())

    def test_missing_launch_and_price_require_dated_evidence(self):
        self.fund = dict(t='ABC', asof='2026-12-31')
        self.assertIsNone(self.load())
        self.fund['expenseDate'] = '2026-12-29'
        self.assertEqual(self.load()['daily'][0][0], '2026-12-30')

    def test_404_is_absence_but_network_errors_propagate(self):
        self.get.side_effect = [None, None]
        self.assertIsNone(self.load(available=True))
        self.get.side_effect = requests.Timeout()
        with self.assertRaises(requests.Timeout):
            self.load()
        with self.assertRaises(requests.Timeout):
            self.load(available=True)
        self.get.side_effect = InterruptedError()
        with self.assertRaises(InterruptedError):
            self.load()

    def test_daily_close_survives_inconsistent_open_without_invented_high(self):
        self.get.return_value = csv_data(self.rows[:1]+[('2026-12-31', 80, 92, 85, 90, 100)])
        last = self.load()['daily'][-1]
        self.assertEqual(last[1:6], [None, None, None, 90, None])

    def test_primary_index_and_candles_remain_available(self):
        dates = [r[0] for r in self.rows]
        primary = dict(ticker='ABC', dates=dates, close=[100, 90], tri=[100, 90],
                       count=2, first=dates[0], last=dates[-1])
        self.get.side_effect = [json.dumps(primary).encode(), csv_data(self.rows)]
        result = self.load(available=True)
        self.assertEqual(result['daily'][-1][7], 90)
        self.assertEqual(result['daily'][-1][5], 78)
        self.assertFalse(result.get('priceOnly', False))
        self.get.side_effect = [json.dumps(primary).encode(), None]
        result = self.load(available=True)
        self.assertEqual(result['daily'][-1][7], 90)
        self.assertIsNone(result['daily'][-1][5])

    def test_long_price_only_history_keeps_return_based_metrics_missing(self):
        end = dt.date.fromisoformat('2026-12-31')
        rows = [((end-dt.timedelta(weeks=i)).isoformat(), 99, 102, 89, 90 if not i else 100, 3)
                for i in range(320, -1, -1)]
        self.fund['inception'] = rows[0][0]
        self.get.return_value = csv_data(rows)
        daily = self.load()['daily']
        stats = h.measures(daily, daily)
        self.assertEqual(stats['draw3'], 10)
        self.assertEqual(stats['maxDraw'], 10)
        self.assertTrue({'beta','volatility','div','divGrowth5','cagr1','cagr3','cagr5'}.isdisjoint(stats))
