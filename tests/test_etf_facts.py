"""Offline tests using invented prices, portfolios and share classes."""
import threading
import unittest
from unittest.mock import Mock, patch

import etf_facts as feeds


DAY = '2025-04-30'


class FundTests(unittest.TestCase):
    def setUp(self):
        self.stop = threading.Event()
        self.notice = Mock()
        self.stocks = [
            dict(t='NVDA', n='First', country='United States', sec='Technology', pe=50, pb=5, date=DAY),
            dict(t='ACME', n='Second', country='United States', sec='Finance', pe=20, pb=2, date=DAY),
            dict(t='NEG', n='Loss', country='United States', sec='Energy', pe=-1, date=DAY),
        ]

    def test_bulk_filter_yields_allocation_and_returns(self):
        funds = [dict(ticker='AAA', name='Example', category='Stocks', fee=0.12,
                      net_assets=251230000, net_assets_asof=DAY, tracks='Example Index',
                      holdings_count=20, yield_12m=5, launched='2020-01-02'),
                 dict(ticker='BBB', name='Ultra Short Income ETF', category='Bonds'),
                 dict(ticker='CCC', name='Outside universe'), dict(ticker='DDD', name='A daily ETN')]
        items = {
            'data/screener': dict(asOf=DAY, funds=funds),
            'data/screener-desk': dict(live={'AAA': dict(close='25.45', date=DAY)}),
            'data/core': [dict(ticker='AAA', structure='index', trailing12mCash=4,
                               payFrequency='monthly', asOf=DAY, cik='0001234567',
                               top=[dict(t='ACME', n='Example co', w=12.5)],
                               windows={'3Y': dict(total=33.1, days=1095),
                                        '5Y': dict(total=100, days=300)})],
            'data/sectors': dict(taxonomy=[dict(id='technology', name='Tech')],
                                 funds={'AAA': dict(kind='equity', asOf=DAY, read=96,
                                                    sectors={'technology': 28.4})}),
            'data/bonds': dict(funds={'BBB': dict(asOf=DAY, duration=dict(years=0.4),
                                mix=dict(total=100, treasury=80, corporate=20),
                                maturity=dict(under1=97, total=100, none=3))})
        }
        with patch.object(feeds, '_json', side_effect=lambda path, stop: items.get(path, [])):
            data = feeds.fetch(None, {'AAA', 'BBB', 'DDD'}, self.stocks, self.notice, self.stop)
        self.assertEqual(set(data), {'AAA', 'BBB'})
        a, b = data['AAA'], data['BBB']
        self.assertEqual((a['price'], a['expense'], a['aum']), (25.45, 0.12, 251.23))
        self.assertEqual((a['div'], a['yield1y'], a['cagr3']), (4, 5, 10))
        self.assertNotIn('cagr5', a)
        self.assertEqual(a['tech'], 28.4)
        self.assertEqual(a['holdings'][0]['sector'], 'Finance')
        self.assertFalse(a['active'])
        self.assertFalse(b['leveraged'])
        self.assertEqual((b['category'], b['duration'], b['maturity']), ('Bond', 0.4, '<1 Y'))
        self.assertEqual(len(b['bondMix']), 2)
        self.assertNotIn('tech', b)
        self.notice.assert_called_with('metrics', 100)

    def test_income_cash_and_leverage(self):
        out = dict(category='Other')
        feeds._desk(out, dict(factor=-2, subkind='bond', asOf=DAY,
                              windows={'1Y': dict(cash=10, price=25, days=365, to=DAY)},
                              distributions=[dict(amount=1, date=DAY),
                                             dict(amount=2, date='2025-05-01')]), {})
        self.assertEqual((out['category'], out['leverage']), ('Bond', -2))
        self.assertTrue(out['inverse'] and out['leveraged'])
        self.assertEqual(out['div'], 8)
        self.assertEqual(out['dist'], [[DAY, 1]])

    def portfolio(self, entries, **kwargs):
        book = dict(t='ABC', kind='equity', h=entries, asOf=DAY, **kwargs)
        return feeds._portfolio('ABC', book, self.stocks, {})

    def test_harmonic_mean_loss_and_country(self):
        data = self.portfolio([['One', '', '', 40], ['Two', 'ACME', '', 50],
                               ['Three', 'NEG', '', 8], ['Cash', '', '', 2, 'CASH']],
                              tk={'0': 'NVDA'})
        self.assertAlmostEqual(data['pe'], 90 / (40/50 + 50/20), places=3)
        self.assertEqual(data['peCoverage'], 90)
        self.assertAlmostEqual(data['pb'], 90 / (40/5 + 50/2), places=3)
        self.assertEqual(data['ai'], 40)
        self.assertEqual(data['countries'], [dict(n='United States', w=98)])
        self.assertEqual(data['holdings'][0]['t'], 'ACME')

    def test_inadequate_or_stale_coverage_and_short_positions(self):
        missing = self.portfolio([['One', 'NVDA', '', 20], ['Unmatched', '', '', 80]])
        self.assertNotIn('ai', missing)
        self.assertNotIn('pe', missing)
        hedged = self.portfolio([['One', 'NVDA', '', 100], ['Short', 'ACME', '', -20]])
        self.assertNotIn('pe', hedged)
        self.stocks[0]['date'] = '2021-10-11'
        self.assertNotIn('pe', self.portfolio([['One', 'NVDA', '', 100]]))
        foreign = self.portfolio([['Foreign', 'NVDA', '', 100, '', 'JP']])
        self.assertNotIn('ai', foreign)
        self.assertEqual(foreign['countries'][0]['n'], 'Japan')

    @patch('etf_facts._json')
    def test_issuer_priority_and_snapshot_date(self, download):
        download.side_effect = [
            dict(t='ABC', kind='equity', h=[['One', 'NVDA', '', 100]], asOf=DAY),
            dict(ticker='ABC', key_stats=[dict(key='pe', number=33, as_of='2025-04-01',
                                               source='Example issuer')])]
        row = feeds.detail('ABC', self.notice, self.stop, self.stocks)
        self.assertEqual(row['peHistory'], [['2025-04-01', 33]])
        self.assertEqual(row['peSource'], 'Example issuer')
        self.assertNotIn('peCoverage', row)
        self.assertEqual(row['pbSource'], 'StockLens')

    @patch('etf_facts.requests.get')
    def test_cancel_and_invalid_symbol_do_not_download(self, get):
        with self.assertRaises(ValueError):
            feeds.detail('../AAA', self.notice, self.stop)
        self.stop.set()
        with self.assertRaises(InterruptedError):
            feeds.fetch(None, set(), [], self.notice, self.stop)
        get.assert_not_called()


if __name__ == '__main__':
    unittest.main()
