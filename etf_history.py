"""Daily ETF prices and total returns. Keep missing candles and valuations missing."""
from bisect import bisect_right
import calendar
import csv
import datetime as dt
import io
import json
import math
from statistics import mean, median, stdev

import requests
import etf_net

KAGGLE = 'https://www.kaggle.com/api/v1/datasets/download/benjaminpo/finance-dataset'
SERIES = 'https://etfiq.com/data/series/'


def download(url, stop):
    return etf_net.fetch(url, stop, 5000000, optional=True)


def shift(day, months):
    d = dt.date.fromisoformat(day)
    year, month = divmod(d.year * 12 + d.month - 1 + months, 12)
    return dt.date(year, month + 1, min(d.day, calendar.monthrange(year, month + 1)[1])).isoformat()


def read_series(data, ticker):
    if data['ticker'].upper() != ticker:
        raise ValueError('Unexpected fund')
    days, prices, index = data['dates'], data['close'], data['tri']
    if not (0 < len(days) == len(index) == len(prices) == data['count'] <= 25000
            and data['first'] == days[0] and data['last'] == days[-1]):
        raise ValueError('Incomplete ETF series')
    bars, dist = [], []
    high = total = start = 0
    for i, (day, price, tri) in enumerate(zip(days, prices, index)):
        if (dt.date.fromisoformat(day).isoformat() != day or (i and days[i-1] >= day)
                or not (0 < price < 1e20 and 0 < tri < 1e20)):
            raise ValueError('Invalid price series')
        if i:
            # TRI reinvests cash on the ex-date. Reject changes within the
            # rounding error of a three-decimal index and tiny price noise.
            cash = prices[i-1] * tri / index[i-1] - price
            noise = 0.00051 * (price / tri + prices[i-1] / index[i-1])
            if max(noise, 0.0005) < cash < price:
                dist.append([day, round(cash, 6)])
                total += dist[-1][1]
        cutoff = shift(day, -12)
        while start < len(dist) and dist[start][0] <= cutoff:
            total -= dist[start][1]
            start += 1
        high = max(price, high)
        ttm = max(0, round(total, 6)) if cutoff >= days[0] else None
        bars.append([day, None, None, None, price, None, day, tri, ttm,
                     round(100 * ttm / price, 5) if ttm is not None else None,
                     round((1-price/high)*100, 5)])
    vendor = (data.get('checks') or {}).get('vendorAdjusted') or {}
    # Skipping a payment would bias all the income graphs and growth filters.
    incomplete = bool(vendor.get('missing') or vendor.get('dividends', len(dist)) != len(dist)
                      or (data.get('checks') or {}).get('suspectDays'))
    if incomplete:
        for bar in bars:
            bar[8] = bar[9] = None
        dist = []
    return dict(daily=bars, dist=dist, distEstimated=True, distIncomplete=incomplete,
                priceOnly=False, ohlcSource='')


def candles(bars, quotes):
    by_date = {d[0]: d for d in bars}
    valid = []
    matched = 0
    for quote in quotes:
        bar = by_date.get(str(quote[0])[:10])
        if bar is None:
            continue
        matched += 1
        try:
            op, high, low, close, volume = map(float, quote[1:])
        except (ValueError, TypeError):
            continue
        if (0 < low <= min(op, close, bar[4]) <= max(op, close, bar[4]) <= high < 1e20
                and 0 <= volume < 1e16 and math.isclose(close, bar[4], rel_tol=.001, abs_tol=.0001)):
            valid.append((bar, op, high, low, int(volume)))
    if not valid or len(valid) < .85 * matched:
        return False
    for bar, op, high, low, volume in valid:
        bar[1:4] = [op, high, low]
        bar[5] = volume
    return True


def _nasdaq(ticker, stop):
    data = download(f'{KAGGLE}/stocks_us%2F1d%2F{ticker}.csv', stop)
    if data is None:
        return []
    reader = csv.DictReader(io.StringIO(data.decode('utf-8-sig')))
    columns = ('Datetime', 'Open', 'High', 'Low', 'Close', 'Volume')
    if not set(columns).issubset(reader.fieldnames or []):
        raise ValueError('Unexpected ETF price file')
    # Close is on the split-adjusted share basis. Never use Adj Close as a price.
    return [tuple(row[k] for k in columns) for row in reader]


def _price_only(quotes, fund, source):
    """Match the current listing and keep unknown returns and cash flows blank."""
    if not quotes:
        return None
    asof = fund.get('asof') or fund.get('date')
    if not asof:
        return None
    inception = fund.get('inception')
    anchor = fund.get('date') if fund.get('price') else None
    latest = dt.date.fromisoformat(asof)
    if source == 'StockLens' and (not anchor or (latest-dt.date.fromisoformat(anchor)).days > 7):
        return None
    bars = []
    previous = None
    peak = 0
    matched = False
    for row in quotes:
        day = str(row[0])[:10]
        if day > asof or (inception and day < inception):
            continue
        stamp = dt.date.fromisoformat(day)
        if stamp.isoformat() != day or stamp.weekday() >= 5 or (bars and day <= bars[-1][0]):
            raise ValueError('Invalid ETF quote date')
        if bars and (stamp - previous).days > 31:
            # Do not join a defunct listing to a different fund using the same symbol.
            return None
        previous = stamp
        close = float(row[4])
        if not 0 < close < 1e20:
            raise ValueError('Invalid ETF close')
        if day == anchor:
            if not math.isclose(close, fund['price'], rel_tol=.001, abs_tol=.0051):
                return None
            matched = True
        peak = max(peak, close)
        bars.append([day, None, None, None, close, None, day, None, None, None,
                     round(100 * (1-close/peak), 5)])
    if not bars or (latest - previous).days > 7:
        return None
    if (anchor or source == 'StockLens') and not matched:
        return None
    if not inception and not matched:
        # Some new listings have only their first dated fee disclosure. Accept
        # a short, fresh Nasdaq series starting near that disclosure, never an
        # unmatched long history that may belong to an earlier instrument.
        fee = fund.get('expenseDate')
        first = dt.date.fromisoformat(bars[0][0])
        if not fee or (previous-first).days > 60 or abs((first-dt.date.fromisoformat(fee)).days) > 14:
            return None
    candles(bars, quotes)
    return dict(daily=bars, ohlcSource=source, priceOnly=True, dist=[],
                distIncomplete=True, distEstimated=False)


def history(ticker, exchange, local, stop, *, available=True, fund=None):
    data = download(SERIES + ticker.lower() + '.json', stop) if available else None
    if data is None:
        fund = fund or {}
        if fund.get('t', ticker) != ticker:
            raise ValueError('Unexpected fund')
        try:
            fallback = _price_only(local, fund, 'StockLens')
        except (TypeError, ValueError):
            fallback = None  # Bad local rows should not prevent an independent lookup.
        if fallback or exchange != 'Nasdaq':
            return fallback
        return _price_only(_nasdaq(ticker, stop), fund, 'Kaggle')
    result = read_series(json.loads(data), ticker)
    bars = result['daily']
    if candles(bars, local):
        result['ohlcSource'] = 'StockLens'
    elif exchange == 'Nasdaq':
        try:
            if candles(bars, _nasdaq(ticker, stop)):
                result['ohlcSource'] = 'Kaggle'
        except (ValueError, KeyError, csv.Error, requests.RequestException):
            pass  # Daily close and total return remain usable.
    return result


def period_bars(bars, step):
    if step == 'D':
        return bars
    periods = []
    previous = None
    for bar in bars:
        day = bar[0]
        key = day[:7] if step == 'M' else dt.date.fromisoformat(day).isocalendar()[:2]
        if key != previous:
            current = bar.copy()
            periods.append(current)
            previous = key
        else:
            current[4] = bar[4]
            current[6:] = bar[6:]
            if current[1] is None or bar[1] is None:
                # Never report partial OHLC or volume as a complete period.
                current[1:4] = [None] * 3
                current[5] = None
            else:
                current[2] = max(current[2], bar[2])
                current[3] = min(current[3], bar[3])
                current[5] += bar[5]
    return periods


def annualised(start, end, years):
    if start and start > 0 and end is not None and end >= 0:
        return round(100 * ((end/start)**(1/years) - 1), 4)


def measures(bars, spy):
    """Daily closing-price drawdowns and reinvested returns over calendar windows."""
    final = bars[-1]
    day, close = final[0], final[4]
    days = [b[0] for b in bars]
    result = dict(price=close, date=day, draw=final[10], maxDraw=max(b[10] for b in bars))
    if len(bars) > 1 and (dt.date.fromisoformat(day)-dt.date.fromisoformat(days[-2])).days <= 7:
        result['change'] = round(100 * (close/bars[-2][4]-1), 5)
    if final[5] is not None:
        result['volume'] = final[5]
    if final[9] is not None:
        result['div'] = final[9]
    for months in (3, 4):
        cutoff = shift(day, -months)
        if days[0] <= cutoff:
            high = max(b[4] for b in bars if b[0] >= cutoff)
            result[f'draw{months}'] = round(100*(1-close/high), 4)
    if final[7] is None:
        return result
    for years in (1, 3, 5, 10, 20):
        cutoff = shift(day, -years * 12)
        i = bisect_right(days, cutoff)-1
        if i < 0 or (dt.date.fromisoformat(cutoff)-dt.date.fromisoformat(days[i])).days > 7:
            continue
        result[f'cagr{years}'] = annualised(bars[i][7], final[7], years)
        if years in (5, 10):
            result[f'divGrowth{years}'] = annualised(bars[i][8], final[8], years)
    # Use the last 36 completed months, omitting the possibly partial current month.
    def monthly(seq):
        ends = {b[0][:7]: b for b in seq if b[0][:7] < day[:7]}
        return [ends.get(shift(day, -i)[:7]) for i in range(37, 0, -1)]
    def returns(seq):
        return [b[7]/a[7]-1 for a, b in zip(seq, seq[1:])]
    months = monthly(bars)
    if all(m and m[7] for m in months):
        fund = returns(months)
        result['volatility'] = round(stdev(fund)*math.sqrt(12)*100, 4)
        market = monthly(spy)
        if all(m and m[7] for m in market) and all(a[0] == b[0] for a, b in zip(months, market)):
            benchmark = returns(market)
            avg = mean(benchmark)
            variance = sum((v-avg)**2 for v in benchmark)
            if variance > 1e-14:
                result['beta'] = round(sum((x-avg)*y for x, y in zip(benchmark, fund))/variance, 4)
    return result


def valuations(fund, prior):
    """Store one observed P/E per month. Never apply today's portfolio to historical prices."""
    history = {}
    for day, value in prior + (fund.get('peHistory') or []):
        if value and value > 0 and day >= history.get(day[:7], ['', None])[0]:
            history[day[:7]] = [day, value]
    end = fund.get('valuationDate') or fund.get('asof')
    pe = fund.get('pe')
    if pe and end and pe > 0 and end >= history.get(end[:7], ['', None])[0]:
        history[end[:7]] = [end, pe]
    points = sorted(history.values())
    fund['peHistory'] = points
    if points:
        cutoff = shift(points[-1][0], -120)[:7]
        values = [v for d, v in points if d[:7] > cutoff]
        if len(values) >= 60 and points[0][0][:7] <= shift(points[-1][0], -119)[:7]:
            for key, metric, fn in [('peAvg', 'discount', mean), ('peMedian', 'medianDiscount', median)]:
                reference = fn(values)
                fund[key] = round(reference, 4)
                if pe and pe > 0:
                    fund[metric] = round((1-pe/reference)*100, 4)
