"""Offline ETF calculations and optional local-library transactions."""
import tempfile
from pathlib import Path
import unittest
from unittest.mock import patch

import etf
import etf_history as history


def source():
    dates = ['2023-01-30', '2023-01-31', '2023-02-01', '2024-01-31']
    return dict(ticker='SPY', dates=dates, close=[100, 100, 99, 110], tri=[100, 100, 100, 111.111],
                count=len(dates), first=dates[0], last=dates[-1], checks={'vendorAdjusted': {'dividends': 1}})


class History(unittest.TestCase):
    def test_cash_reinvestment_returns_and_drawdown(self):
        series = history.read_series(source(), 'SPY')
        self.assertEqual(series['dist'], [['2023-02-01', 1]])
        daily = series['daily']
        self.assertIsNone(daily[1][8])
        self.assertEqual(daily[3][8], 1)
        self.assertAlmostEqual(daily[3][9], 100/110, places=5)
        stats = history.measures(daily, [])
        self.assertAlmostEqual(stats['cagr1'], 11.111)
        self.assertEqual(stats['maxDraw'], 1)
        self.assertEqual(stats['draw'], 0)
        self.assertNotIn('beta', stats)
        self.assertNotIn('cagr3', stats)

    def test_missing_income_and_bad_feeds(self):
        data = source()
        data['checks']['vendorAdjusted']['missing'] = 1
        series = history.read_series(data, 'SPY')
        self.assertTrue(series['distIncomplete'])
        self.assertIsNone(series['daily'][-1][9])
        with self.assertRaises(ValueError):
            history.read_series(data, 'QQQ')
        data['dates'][1] = data['dates'][0]
        with self.assertRaises(ValueError):
            history.read_series(data, 'SPY')

    def test_no_fake_candles_volume_or_partial_month(self):
        daily = history.read_series(source(), 'SPY')['daily']
        self.assertFalse(history.candles(daily, [['2023-01-30', 5, 6, 4, 5, 30]]))
        history.candles(daily, [['2023-01-30', 98, 103, 96, 100, 30]])
        self.assertIsNone(history.period_bars(daily, 'M')[0][5])
        history.candles(daily, [['2023-01-31', 99, 102, 95, 100, 40]])
        month = history.period_bars(daily, 'M')[0]
        self.assertEqual(month[:7], ['2023-01-30', 98, 103, 95, 100, 70, '2023-01-31'])
        self.assertIsNone(history.period_bars(daily, 'W')[0][1])
        self.assertEqual(daily[0][5], 30)

    def test_valuation_requires_real_dated_history(self):
        row = dict(pe=10, valuationDate='2025-12-31')
        history.valuations(row, [['2025-12-01', 20]])
        self.assertEqual(row['peHistory'], [['2025-12-31', 10]])
        self.assertNotIn('peAvg', row)
        prior = [[history.shift('2025-12-31', -m), 20] for m in range(1, 120)]
        history.valuations(row, prior)
        self.assertAlmostEqual(row['peAvg'], 2390/120, places=4)
        self.assertEqual(row['peMedian'], 20)
        self.assertEqual(row['medianDiscount'], 50)

    def test_three_year_monthly_beta_and_volatility(self):
        daily = [[history.shift('2026-12-31', i-37), None, None, None, 100, None, None, 100+i, None, None, 0]
                 for i in range(38)]
        stats = history.measures(daily, daily)
        self.assertEqual(stats['beta'], 1)
        self.assertGreater(stats['volatility'], 0)
        self.assertNotIn('beta', history.measures(daily, daily[1:]))


class Library(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        home = self.home = Path(tmp.name)
        (home / 'traded.txt').write_text('Symbol|Security Name|Listing Exchange|ETF|Test Issue\n'
                                         'SPY|Example|P|Y|N\nAAA|Other|Q|Y|N\nBBB|Example ETN|Q|Y|N\n')
        self.events = []
        self.service = etf.Service(home, home, lambda: {'rows': []},
                                   lambda event, payload: self.events.append((event, payload)))

    @patch('requests.get', side_effect=AssertionError('Network disabled'))
    def test_optional_setup_on_demand_and_rollback(self, get):
        self.service.init()
        self.assertEqual(self.events[-1][1]['rows'], [])
        self.assertFalse(self.service.db.exists())
        self.assertEqual(set(etf.listings(self.home)), {'SPY', 'AAA'})
        self.assertTrue(self.service._read('SPY', 'M', False)['unavailable'])
        rows = {t: dict(t=t, n=t, asof='2024-01-31') for t in ['SPY', 'AAA']}
        with patch('etf_facts.fetch', return_value=rows), patch('etf_facts.detail', return_value={}), \
             patch('etf_history.history', return_value=history.read_series(source(), 'SPY')) as load:
            self.service._refresh()
            self.assertEqual(self.events[-1][0], 'etfInit')
            self.assertEqual(len(self.events[-1][1]['rows']), 2)
            self.assertEqual(load.call_count, 1)
            self.assertEqual(len(self.service._read('SPY', 'D', False)['bars']), 4)
            self.assertTrue(self.service._read('FAKE', 'D', False)['unavailable'])
            self.assertEqual(load.call_count, 1)
            self.assertEqual(len(self.service._read('AAA', 'M', False)['bars']), 3)
            self.assertEqual(load.call_count, 2)
            self.service._refresh()
            self.assertEqual(load.call_count, 2)
            self.service.stop.set()
            self.service._refresh()
            self.assertEqual(self.events[-1][0], 'etfError')
            self.service.stop.clear()
        with patch('etf_facts.fetch', return_value={}):
            self.service._refresh()
            self.assertEqual(self.events[-1][0], 'etfError')
        self.assertEqual(len(self.service._read('AAA', 'D', False)['bars']), 4)
        get.assert_not_called()

    def test_safe_links_and_separate_preferences(self):
        self.assertEqual(etf.link('etfiq', 'SPY'), 'https://etfiq.com/funds/spy')
        self.assertNotIn('..', etf.link('etfiq', '../foo'))
        self.assertIsNone(etf.link('other', 'SPY'))
        self.service.handle(dict(cmd='etfSave', pref={'mode': 'etfs', 'ticker': 'AAA'}))
        self.service.init()
        self.assertEqual(self.events[-1][1]['pref']['ticker'], 'AAA')
        self.assertFalse((self.home / 'preferences.json').exists())
