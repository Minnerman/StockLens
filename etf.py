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

import requests

import etf_net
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
    'interrupted': ('Some files could not be downloaded. Resume to retry.', 'دریافت بعضی فایل‌ها انجام نشد. برای تلاش مجدد «ادامه» را بزنید.'),
    'failed': ('ETF update failed. Check your connection and free space. Saved funds are kept.',
               'به‌روزرسانی صندوق‌ها انجام نشد. اتصال و فضای خالی را بررسی کنید. اطلاعات قبلی حفظ شد.'),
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
        self._local = None
        self.complete = False
        self._local_date = None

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
        self.complete = result.get('complete', False)
        self.send('etfInit', result)

    def _status(self, key):
        en, fa = MESSAGES[key]
        error = dict(text=en, textFa=fa)
        if self.db.is_file():
            try:
                with closing(self._connect()) as db:
                    error['pending'] = self._meta(db).get('pending')
            except (ValueError, sqlite3.Error):
                pass
        self.send('etfError', error)

    def handle(self, msg, blocked=False):
        cmd = msg['cmd']
        if cmd == 'etfSave' and isinstance(msg.get('pref'), dict) and len(encode(msg['pref'])) < 140000:
            market.write(self.pref, msg['pref'])
        elif cmd == 'etfRefresh':
            if blocked or self.busy or not self.snapshot():
                self._status('busy')
                return
            mode = msg.get('mode', 'update')
            if mode not in ('basic', 'complete', 'update', 'resume'):
                self._status('failed')
                return
            self.busy = True
            self.stop.clear()
            threading.Thread(target=self._refresh, args=(mode,), daemon=True).start()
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

    def _enrich(self, fund, old, spy, stop, force=False, *, end=None, book_date=None):
        """Refresh changed series only. Preserve previously verified data on errors."""
        t = fund['t']
        if stop.is_set():
            raise InterruptedError()
        bars = old.get('daily') or []
        same = old.get('snapshot') == fund['asof'] and old.get('stockDate') == self.snapshot().get('through')
        due = end or fund.get('date') or fund['asof']
        if (not force and same and not old.get('retry') and old.get('checked')
                and (not end or (bars and not old.get('priceOnly') and bars[-1][0] >= end))
                and (not book_date or (old.get('detail') or {}).get('holdingsDate') == book_date)):
            return old
        cache = dict(old)
        cache.pop('retry', None)
        try:
            if force or not bars or bars[-1][0] < due or (end and old.get('priceOnly')):
                use_local = self._local_date != self.snapshot().get('through') or self._local is None or t in self._local
                local = quotes(self.data, t) if use_local else []
                fresh = history.history(t, fund['ex'], local, stop, available=end != '', fund=fund)
                if fresh:
                    if bars and (fresh['daily'][-1][0] < bars[-1][0] or
                                 len(fresh['daily']) < len(bars) * .9):
                        raise ValueError('Stale prices')
                    for key in ('ohlcSource', 'priceOnly'):
                        cache.pop(key, None)
                    cache.update(fresh)
                    bars = cache['daily']
            if bars:
                cache['stats'] = history.measures(bars, bars if t == 'SPY' else spy)
        except (requests.RequestException, ValueError, TypeError, KeyError, ArithmeticError, IndexError):
            cache['retry'] = True
        if stop.is_set():
            raise InterruptedError()
        try:
            detail = etf_facts.detail(t, lambda *_: None, stop, stock_rows=self._stocks(), fund=fund,
                                      book_date=book_date, previous=old.get('detail'))
            if detail:
                cache['detail'] = detail
        except (requests.RequestException, ValueError, TypeError, KeyError, ArithmeticError, IndexError):
            cache['retry'] = True
        if stop.is_set():
            raise InterruptedError()
        if not cache.get('retry'):
            cache.update(snapshot=fund['asof'], stockDate=self.snapshot().get('through'), checked=True)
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

    def _refresh(self, mode='update'):
        if self.stop.is_set() and not self.busy:
            self._status('interrupted')
            return
        result = None
        try:
            with tempfile.TemporaryDirectory(prefix='etf-', dir=self.home) as tmp:
                self._update(Path(tmp), mode)
        except Exception:
            if not self.stop.is_set():
                result = 'failed'
        finally:
            self.busy = False
        if result:
            self._status(result)
        else:
            self.init()

    @staticmethod
    def _meta(db):
        row = db.execute('SELECT value FROM meta').fetchone()
        return json.loads(row[0]) if row else {}

    @staticmethod
    def _save_meta(db, info):
        db.execute('DELETE FROM meta')
        db.execute('INSERT INTO meta VALUES(?)', (encode(info),))

    def _catalogue(self, folder, notice):
        directory = listings(self.data)
        # A standalone ETF refresh also picks up new symbols between stock updates.
        if len(directory) >= 100:
            try:
                raw = etf_net.fetch(market.DIRECTORY, self.stop, 8_000_000)
                (folder / 'traded.txt').write_bytes(raw)
                updated = listings(folder)
                if len(updated) >= .8 * len(directory):
                    directory = updated
            except (requests.RequestException, ValueError, KeyError):
                pass  # Stock setup also retains a validated exchange directory.
        if not directory:
            raise ValueError('Missing listing directory')
        funds = etf_facts.fetch(folder, set(directory), self._stocks(), notice, self.stop)
        if len(funds) < len(directory) * .5:
            raise ValueError('Incomplete ETF catalogue')
        for ticker, fund in funds.items():
            fund['ex'] = directory[ticker]
        through = max(row['asof'] for row in funds.values())
        indexes = etf_facts.availability(self.stop, through) if len(funds) >= 100 else {}
        return funds, through, indexes

    def _plan(self, db, folder, info, task):
        def notice(key, pct):
            if self.stop.is_set():
                raise InterruptedError()
            self._progress(task, key, round(pct * .1))
        notice('funds', 0)
        funds, through, indexes = self._catalogue(folder, notice)
        previous = db.execute('SELECT COUNT(*) FROM funds').fetchone()[0]
        if (info.get('through') or '') > through or len(funds) < previous * .8:
            raise ValueError('Stale or incomplete catalogue')
        mode = task['mode']
        complete = mode == 'complete' or (mode == 'update' and info.get('complete', False))
        cached = {r[0] for r in db.execute('SELECT t FROM history')}
        desired = set(funds) if complete else set(STARTERS)
        if mode == 'update':
            desired.update(cached)
        selected = [t for t in dict.fromkeys(STARTERS + sorted(desired,
                    key=lambda k: (-(funds.get(k, {}).get('aum') or 0), k))) if t in funds]
        task.update(total=len(selected), phase='histories')
        # Publish only a verified catalogue. Retain the last working chart and
        # its dated details until each replacement can be committed with its row.
        with db:
            db.execute('DELETE FROM work')
            db.execute('CREATE TEMP TABLE incoming(t TEXT PRIMARY KEY)')
            db.executemany('INSERT INTO incoming VALUES(?)', ((t,) for t in funds))
            db.execute('DELETE FROM history WHERE t NOT IN (SELECT t FROM incoming)')
            db.execute('DELETE FROM funds WHERE t NOT IN (SELECT t FROM incoming)')
            for t, fund in funds.items():
                if self.stop.is_set():
                    raise InterruptedError()
                old = db.execute('SELECT fund FROM funds WHERE t=?', (t,)).fetchone() if t in cached else None
                prior = unpacked(old[0]) if old else {}
                if prior.get('inception') and fund.get('inception') and prior.get('historyThrough', '') < fund['inception'] and prior['inception'] != fund['inception']:
                    db.execute('DELETE FROM history WHERE t=?', (t,))
                    prior = {}
                # A Basic refresh must not discard any previously opened funds.
                row = dict(prior, **fund)
                if prior.get('bookKind') and prior.get('holdings'):
                    row.update({k: prior[k] for k in ('holdings','holdingsDate','holdingsCount') if k in prior})
                if prior.get('historyThrough'):
                    task['saved'] += 1
                db.execute('INSERT OR REPLACE INTO funds VALUES(?,?,?)', (t, encode(summary(row)), packed(row)))
            for t in selected:
                end = indexes['series'].get(t, '') if 'series' in indexes else None
                stamp = None
                if 'books' in indexes:
                    book = indexes['books'].get(t) or {}
                    stamp = book.get('asOf') if book.get('n') else ''
                db.execute('INSERT INTO work VALUES(?,?,?,?)', (t, packed(funds[t]), end, stamp))
            info.clear()
            info.update(date=dt.datetime.now(dt.timezone.utc).date().isoformat(),
                        through=through, complete=complete, pending=task)
            self._save_meta(db, info)
        self._generation += 1

    def _progress(self, task, key='history', percent=None):
        en, fa = MESSAGES[key]
        if percent is None:
            percent = 10 + round(89*task['done']/max(1, task['total']))
        self.send('etfProgress', dict(task, text=en, textFa=fa, percent=percent))

    def _one(self, job, spy):
        t, base, end, stamp, data = job
        if self.stop.is_set():
            raise InterruptedError()
        old = unpacked(data)
        fund = unpacked(base)
        cache = self._enrich(fund, old, spy, self.stop, end=end, book_date=stamp)
        row = self._merge(fund, cache, old.get('peHistory', []))
        cache['peHistory'] = row.get('peHistory', [])
        return (t, encode(summary(row)), packed(row), packed(cache), bool(old.get('daily')),
                bool(cache.get('daily')), bool(cache.get('retry')), cache.get('daily') if t == 'SPY' else None)

    def _run_queue(self, db, info):
        task = info['pending']
        self._progress(task)
        row = db.execute("SELECT data FROM history WHERE t='SPY'").fetchone()
        spy = unpacked(row[0]).get('daily', []) if row else []
        self._stocks()
        try:
            with closing(market.db_connect()) as stocks:
                self._local = {row[0] for row in stocks.execute('SELECT DISTINCT symbol FROM read_parquet(?)',
                               [str(self.data / 'stock_prices.parquet')]).fetchall()}
        except Exception:
            self._local = set()
        self._local_date = self.snapshot().get('through')
        # Only the coordinator writes SQLite. Bound the number of histories
        # kept in RAM and checkpoint each short group of completed downloads.
        remaining = [r[0] for r in db.execute('SELECT t FROM work ORDER BY rowid')]
        failures = 0
        with ThreadPoolExecutor(max_workers=7) as pool:
            while remaining and not self.stop.is_set():
                count = 1 if remaining[0] == 'SPY' else 21
                group, remaining = remaining[:count], remaining[count:]
                pending = []
                for t in group:
                    job = db.execute('SELECT t,base,price_end,book_date,data FROM work LEFT JOIN history USING(t) WHERE t=?', (t,)).fetchone()
                    pending.append(pool.submit(self._one, job, spy))
                results = []
                for future in as_completed(pending):
                    try:
                        results.append(future.result())
                    except InterruptedError:
                        if not self.stop.is_set():
                            raise
                batch_errors = 0
                with db:
                    for t, flat, fund, cache, had, has, retry, benchmark in results:
                        task['saved'] += int(has) - int(had)
                        if benchmark:
                            spy = benchmark
                        db.execute('INSERT OR REPLACE INTO history VALUES(?,?)', (t, cache))
                        db.execute('UPDATE funds SET summary=?,fund=? WHERE t=?', (flat, fund, t))
                        if retry:
                            failures += 1
                            batch_errors += 1
                            continue
                        db.execute('DELETE FROM work WHERE t=?', (t,))
                        task['done'] += 1
                        task['failed'] += int(not has)
                    self._save_meta(db, info)
                self._progress(task)
                # Pause even late in a long download if the connection disappears.
                if batch_errors >= 12:
                    break
        if task['done'] < task['total']:
            if failures:
                info.update(warning=MESSAGES['interrupted'][0], warningFa=MESSAGES['interrupted'][1])
            with db:
                self._save_meta(db, info)
            return
        self._progress(task, 'saving', 100)
        info.pop('pending')
        info.pop('warning', None)
        info.pop('warningFa', None)
        if task['failed']:
            n = task['failed']
            info.update(warning=f'{n:,} funds have no available price history.',
                        warningFa=f'برای {n:,} صندوق تاریخچهٔ قیمت موجود نیست.')
        with db:
            self._save_meta(db, info)
        self._generation += 1

    def _update(self, folder, mode='update'):
        with closing(self._connect()) as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS meta(value TEXT);
                CREATE TABLE IF NOT EXISTS funds(t TEXT PRIMARY KEY, summary TEXT, fund BLOB);
                CREATE TABLE IF NOT EXISTS history(t TEXT PRIMARY KEY, data BLOB);
                CREATE TABLE IF NOT EXISTS work(t TEXT PRIMARY KEY, base BLOB, price_end TEXT, book_date TEXT);
            """)
            info = self._meta(db)
            task = info.get('pending') if mode == 'resume' else None
            if not task:
                if mode == 'resume':
                    raise ValueError('No interrupted download')
                task = dict(mode=mode, phase='catalogue', done=0, total=0, failed=0, saved=0)
                info['pending'] = task
                with db:
                    self._save_meta(db, info)
            if task['phase'] == 'catalogue':
                self._plan(db, folder, info, task)
            self.complete = info.get('complete', False)
            self._run_queue(db, info)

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
            if self.busy or (not force and (cache.get('daily') or self.complete
                                            or self._meta(db).get('complete'))):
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
            if updated.get('retry') or not updated.get('daily'):
                result['unavailable'] = True
            return result
