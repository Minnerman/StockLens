"""Optional ETF library. Nothing is downloaded until the user opts in."""
import csv
import datetime as dt
import json
import re
import sqlite3
import tempfile
import threading
import zlib
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextlib import closing
from pathlib import Path

import market
import etf_facts
import etf_history as history

STARTERS = 'SPY VOO QQQ VTI SCHD IVV GLD TLT AGG BND VIG IWM VXUS XLK XLF XLE XLV VNQ TQQQ JEPI IBIT'.split()
EXTRA = {'holdings', 'countries', 'sectors', 'bondMix', 'maturityMix', 'peHistory', 'dist'}
SYMBOL = re.compile(r'[A-Z][A-Z0-9-]{0,9}')
MESSAGES = {
    'funds': ('Reading ETF listings, fees and returns…', 'دریافت فهرست صندوق‌ها، کارمزد و بازده…'),
    'metrics': ('Reading sector and bond data…', 'دریافت اطلاعات بخش‌ها و اوراق قرضه…'),
    'history': ('Saving price and distribution histories', 'ذخیرهٔ تاریخچهٔ قیمت و پرداخت‌ها'),
    'saving': ('Saving ETF library…', 'ذخیرهٔ کتابخانهٔ صندوق‌ها…'),
    'busy': ('Finish the current update first.', 'ابتدا به‌روزرسانی فعلی را تکمیل کنید.'),
    'cancelled': ('ETF download cancelled. Saved data is unchanged.', 'دریافت صندوق‌ها لغو شد. اطلاعات قبلی حفظ شد.'),
    'failed': ('ETF update failed. Check your connection and free space. Saved data is unchanged.',
               'به‌روزرسانی صندوق‌ها انجام نشد. اتصال و فضای خالی را بررسی کنید. اطلاعات قبلی حفظ شد.'),
    'partial': ('Some histories could not be refreshed.', 'بعضی تاریخچه‌ها به‌روز نشدند.'),
    'corrupt': ('Cannot read the ETF library. Check your data folder.', 'خواندن کتابخانهٔ صندوق‌ها ممکن نیست. پوشهٔ داده‌ها را بررسی کنید.'),
}


def link(kind, ticker):
    if kind == 'etfiq':
        if isinstance(ticker, str) and SYMBOL.fullmatch(ticker):
            return 'https://etfiq.com/funds/' + ticker.lower()
        return 'https://etfiq.com/screener/'
    return {'tiingo': 'https://www.tiingo.com/', 'etfprice': 'https://www.kaggle.com/datasets/benjaminpo/finance-dataset',
            'etflicense': 'https://etfiq.com/license/'}.get(kind)


def listings(data):
    with (data / 'traded.txt').open(encoding='utf-8-sig', errors='replace') as source:
        return {r['Symbol'].replace('.', '-'): market.EXCH.get(r['Listing Exchange'], r['Listing Exchange'])
                for r in csv.DictReader(source, delimiter='|')
                if r.get('ETF') == 'Y' and r.get('Test Issue') == 'N'
                and not re.search(r'\bETNs?\b|exchange[- ]traded notes?\b', r['Security Name'], re.I)}


def stock_ratios(data, snapshot):
    rows = snapshot['rows']
    try:
        with closing(market.db_connect()) as db:
            equity = dict(db.execute("""SELECT symbol,arg_max(equity, report_date) FROM read_parquet(?)
                WHERE currency = 'USD' AND period_type = 'quarterly'
                  AND report_date BETWEEN ? AND ? GROUP BY symbol""",
                [str(data / 'financials.parquet'), history.shift(snapshot['through'], -9),
                 snapshot['through']]).fetchall())
        return [dict(r, pb=r['cap'] * 1e6 / equity[r['t']]) if (r.get('cap') or 0) > 0
                and (equity.get(r['t']) or 0) > 0 else r for r in rows]
    except Exception:
        return rows  # Optional book value coverage varies by stock library.


def quotes(data, ticker):
    try:
        with closing(market.db_connect()) as db:
            return db.execute("""SELECT report_date, open, high, low, close, volume
                FROM read_parquet(?) WHERE symbol=? ORDER BY report_date""",
                [str(data / 'stock_prices.parquet'), ticker]).fetchall()
    except Exception:
        return []


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(',', ':'))


def packed(obj):
    return zlib.compress(encode(obj).encode(), 3)


def unpacked(blob):
    return json.loads(zlib.decompress(blob)) if blob else {}


def summary(fund):
    return {k: v for k, v in fund.items() if k not in EXTRA}


def describe(fund, cache, step):
    bars = cache.get('daily') or []
    result = {k: v for k, v in fund.items() if k in EXTRA}
    result.update(row=summary(fund), bars=history.period_bars(bars, step),
                  ohlcSource=cache.get('ohlcSource', ''), unavailable=not bars,
                  distEstimated=cache.get('distEstimated', False), distIncomplete=cache.get('distIncomplete', False))
    if bars and not cache.get('distIncomplete'):
        result['dist'] = cache['dist']
    else:
        result['distEstimated'] = False
    return result


class Service:
    def __init__(self, home, data, snapshot, send):
        self.home, self.data, self.snapshot, self.send = home, data, snapshot, send
        self.db = home / 'etfs.sqlite'
        self.pref = home / 'etf-preferences.json'
        self.stop = threading.Event()
        self.busy = False
        self.stocks = None
        self._workers = threading.BoundedSemaphore(3)
        self._locks = [threading.Lock() for _ in range(31)]
        self._generation = 0

    def _connect(self):
        return sqlite3.connect(self.db, timeout=15)

    def init(self):
        try:
            prefs = market.read(self.pref)
        except (OSError, ValueError):
            prefs = {}
        result = dict(rows=[], date=None, through=None, pref=prefs if isinstance(prefs, dict) else {},
                      sources='ETFIQ, Tiingo, Nasdaq Trader, StockLens, Kaggle')
        if self.db.is_file():
            try:
                with closing(self._connect()) as db:
                    if db.execute("SELECT 1 FROM sqlite_master WHERE name='meta'").fetchone():
                        meta = db.execute('SELECT value FROM meta').fetchone()
                        if meta:
                            result.update(json.loads(meta[0]))
                            result['rows'] = [json.loads(r[0]) for r in db.execute('SELECT summary FROM funds')]
            except (ValueError, sqlite3.Error):
                result.update(warning=MESSAGES['corrupt'][0], warningFa=MESSAGES['corrupt'][1])
        self.send('etfInit', result)

    def _status(self, key, percent=None, suffix=''):
        en, fa = MESSAGES[key]
        self.send('etfProgress' if percent is not None else 'etfError',
                  dict(text=en+suffix, textFa=fa+suffix, percent=percent))

    def handle(self, msg, blocked=False):
        cmd = msg['cmd']
        if cmd == 'etfSave' and isinstance(msg.get('pref'), dict) and len(encode(msg['pref'])) < 140000:
            market.write(self.pref, msg['pref'])
        elif cmd == 'etfRefresh':
            if blocked or self.busy or not self.snapshot():
                self._status('busy')
                return
            self.busy = True
            self.stop.clear()
            threading.Thread(target=self._refresh, daemon=True).start()
        elif cmd == 'etfCancel':
            if self.busy:
                self.stop.set()
        elif cmd == 'etfChart' and msg.get('step') in ('D', 'W', 'M') and isinstance(msg.get('id'), int):
            tickers = msg.get('tickers')
            if (isinstance(tickers, list) and 1 <= len(tickers) <= 6
                    and all(isinstance(t, str) and SYMBOL.fullmatch(t) for t in tickers)):
                threading.Thread(target=self._chart, args=(msg,), daemon=True).start()

    def _stocks(self):
        snapshot = self.snapshot()
        if self.stocks is None or self.stocks[0] is not snapshot:
            self.stocks = (snapshot, stock_ratios(self.data, snapshot))
        return self.stocks[1]

    def _enrich(self, fund, old, spy, stop, force=False):
        """Reuse the local snapshot on network failure. Cache a separate dated book."""
        t = fund['t']
        same = old.get('snapshot') == fund['asof']
        if same and not force and old.get('daily'):
            return old
        cache = dict(old)
        try:
            if force or not old.get('daily') or old['daily'][-1][0] < (fund.get('date') or fund['asof']):
                fresh = history.history(t, fund['ex'], quotes(self.data, t), stop)
                if old.get('daily') and (fresh['daily'][-1][0] < old['daily'][-1][0] or
                                         len(fresh['daily']) < len(old['daily']) * .9):
                    raise ValueError('Stale prices')
                cache.update(fresh)
            bars = cache['daily']
            cache['stats'] = history.measures(bars, bars if t == 'SPY' else spy)
            cache['snapshot'] = fund['asof']
        except Exception:
            if stop.is_set():
                raise InterruptedError()
            cache['snapshot'] = None
        if stop.is_set():
            raise InterruptedError()
        try:
            detail = etf_facts.detail(t, lambda *_: None, stop, stock_rows=self._stocks(), fund=fund)
            if detail:
                cache['detail'] = detail
        except Exception:
            if stop.is_set():
                raise InterruptedError()
        return cache

    @staticmethod
    def _merge(fund, cache, prior):
        out = dict(fund)
        detail = cache.get('detail') or {}
        if detail:
            out.update(detail)
        stats = cache.get('stats') or {}
        if stats and stats['date'] >= (fund.get('date') or ''):
            out.update(stats)
            if (fund.get('div') is not None and not fund.get('divEstimated')
                    and fund.get('divDate') == stats['date']):
                out['div'] = fund['div']
            elif stats.get('div') is not None:
                out.update(divDate=stats['date'], divEstimated=True)
        if cache.get('daily'):
            out['historyThrough'] = cache['daily'][-1][0]
        history.valuations(out, prior)
        return out

    def _refresh(self):
        try:
            with tempfile.TemporaryDirectory(prefix='etf-', dir=self.home) as tmp:
                self._update(Path(tmp))
        except Exception:
            self.busy = False
            self._status('cancelled' if self.stop.is_set() else 'failed')
        else:
            self.busy = False
            self.init()

    def _update(self, folder):
        def notice(key, pct):
            if self.stop.is_set():
                raise InterruptedError()
            self._status(key, round(pct*.44))

        notice('funds', 0)
        directory = listings(self.data)
        if not directory:
            raise ValueError('Missing listing directory')
        funds = etf_facts.fetch(folder, set(directory), self._stocks(), notice, self.stop)
        if len(funds) < len(directory) * .5:
            raise ValueError('Incomplete ETF catalogue')
        for ticker, fund in funds.items():
            fund['ex'] = directory[ticker]
        through = max(row['asof'] for row in funds.values())
        with closing(self._connect()) as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS meta(value TEXT);
                CREATE TABLE IF NOT EXISTS funds(t TEXT PRIMARY KEY, summary TEXT, fund BLOB);
                CREATE TABLE IF NOT EXISTS history(t TEXT PRIMARY KEY, data BLOB);
            """)
            old = db.execute('SELECT value FROM meta').fetchone()
            if old and (json.loads(old[0])['through'] > through or
                        len(funds) < .8 * db.execute('SELECT COUNT(*) FROM funds').fetchone()[0]):
                raise ValueError('Stale or incomplete catalogue')
            cached = {r[0] for r in db.execute('SELECT t FROM history')}
            selected = [t for t in dict.fromkeys(STARTERS + sorted(cached)) if t in funds]
            spy = []
            def update(t):
                if self.stop.is_set():
                    raise InterruptedError()
                with closing(self._connect()) as conn:
                    record = conn.execute('SELECT data FROM history WHERE t=?', (t,)).fetchone()
                cache = self._enrich(funds[t], unpacked(record[0]) if record else {}, spy, self.stop)
                (folder / ('fund-' + t + '.bin')).write_bytes(packed(cache))
                return cache.get('snapshot') is not None
            self._status('history', 45)
            partial = False
            if 'SPY' in selected:
                selected.remove('SPY')
                partial = not update('SPY')
                spy = unpacked((folder / 'fund-SPY.bin').read_bytes()).get('daily', [])
            with ThreadPoolExecutor(max_workers=3) as pool:
                tasks = [pool.submit(update, t) for t in selected]
                for i, task in enumerate(as_completed(tasks), 1):
                    partial |= not task.result()
                    self._status('history', 45+round(50*i/len(tasks)), f' · {i}/{len(tasks)}')
            self._status('saving', 96)
            info = dict(date=dt.datetime.now(dt.timezone.utc).date().isoformat(), through=through)
            if partial:
                info.update(warning=MESSAGES['partial'][0], warningFa=MESSAGES['partial'][1])
            # A cancelled refresh never replaces even part of a previous library.
            with db:
                db.execute('DELETE FROM meta')
                db.execute('INSERT INTO meta VALUES(?)', (encode(info),))
                for file in folder.glob('fund-*.bin'):
                    db.execute('INSERT OR REPLACE INTO history VALUES(?,?)', (file.stem[5:], file.read_bytes()))
                db.execute('DELETE FROM funds')
                for t, row in funds.items():
                    if self.stop.is_set():
                        raise InterruptedError()
                    record = db.execute('SELECT data FROM history WHERE t=?', (t,)).fetchone()
                    if record:
                        cache = unpacked(record[0])
                        row = self._merge(row, cache, cache.get('peHistory', []))
                        if row.get('peHistory') != cache.get('peHistory'):
                            cache['peHistory'] = row['peHistory']
                            db.execute('UPDATE history SET data=? WHERE t=?', (packed(cache), t))
                    db.execute('INSERT INTO funds VALUES(?,?,?)', (t, encode(summary(row)), packed(row)))
                db.execute('DELETE FROM history WHERE t NOT IN (SELECT t FROM funds)')
                if self.stop.is_set():
                    raise InterruptedError()
            self._generation += 1

    def _chart(self, msg):
        result = {}
        with self._workers:
            for t in msg['tickers']:
                try:
                    with self._locks[hash(t) % len(self._locks)]:
                        result[t] = self._read(t, msg['step'], msg.get('refresh') is True)
                except Exception:
                    result[t] = dict(bars=[], unavailable=True)
        self.send('etfChart', dict(id=msg['id'], series=result))

    def _read(self, t, step, force):
        if not self.db.is_file():
            return dict(bars=[], unavailable=True)
        generation = self._generation
        with closing(self._connect()) as db:
            record = db.execute('SELECT fund, data FROM funds LEFT JOIN history USING(t) WHERE t=?', (t,)).fetchone()
            if not record:
                return dict(bars=[], unavailable=True)
            fund, cache = map(unpacked, record)
            if self.busy or (not force and cache.get('daily')):
                return describe(fund, cache, step)
            spy_record = db.execute("SELECT data FROM history WHERE t='SPY'").fetchone()
            spy = unpacked(spy_record[0]).get('daily', []) if spy_record else []
            updated = self._enrich(fund, cache, spy, threading.Event(), force)
            row = self._merge(fund, updated, fund.get('peHistory', []))
            updated['peHistory'] = row['peHistory']
            if generation == self._generation and not self.busy and (updated.get('daily') or updated.get('detail')):
                with db:
                    db.execute('INSERT OR REPLACE INTO history VALUES(?,?)', (t, packed(updated)))
                    db.execute('UPDATE funds SET summary=?,fund=? WHERE t=?', (encode(summary(row)), packed(row), t))
            result = describe(row, updated, step)
            if updated.get('snapshot') is None:
                result['unavailable'] = True
            return result
