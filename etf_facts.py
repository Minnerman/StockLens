"""Opt-in ETFIQ public data feeds, for the user's own local research.

https://etfiq.com/data/ and https://etfiq.com/license/
Display the provider and dates with the results. Issuer figures and Tiingo
prices remain subject to their owners' terms. Do not package downloaded data.
"""
from collections import defaultdict
from datetime import date
import json
import math
import re

import requests

import etf_net


_BASE = 'https://etfiq.com/'
_SYMBOL = re.compile(r'[A-Z][A-Z0-9-]{0,9}')
_AI = frozenset('NVDA AMD AVGO TSM ASML ARM MSFT GOOGL GOOG AMZN META'.split())
_COUNTRY = dict(
    US='United States', CA='Canada', JP='Japan', CN='China', HK='Hong Kong',
    IN='India', TW='Taiwan', KR='South Korea', DE='Germany', GB='United Kingdom',
    UK='United Kingdom', FR='France', ES='Spain', IT='Italy', NL='Netherlands',
    IL='Israel', CH='Switzerland', BE='Belgium', SE='Sweden', FI='Finland',
    DK='Denmark', PT='Portugal', IE='Ireland', NO='Norway', AU='Australia',
    NZ='New Zealand', MX='Mexico', BR='Brazil', SG='Singapore', ZA='South Africa',
    AR='Argentina', PL='Poland', ID='Indonesia', AT='Austria', LU='Luxembourg',
    TH='Thailand', SA='Saudi Arabia', MY='Malaysia', CL='Chile', KY='Cayman Islands',
    BM='Bermuda', VN='Vietnam', TR='Turkey', AE='United Arab Emirates'
)
_MATURITY = {'under1': '<1 Y', '1to3': '1–3 Y', '3to5': '3–5 Y',
             '5to10': '5–10 Y', '10to20': '10–20 Y', 'over20': '>20 Y', 'none': 'Unspecified'}
_BOND = {'treasury': 'Treasury', 'agency': 'Agency', 'corporate': 'Corporate',
         'foreignGovernment': 'Foreign government', 'municipal': 'Municipal',
         'securitized': 'Securitized', 'cashAndRepo': 'Cash & repo',
         'derivatives': 'Derivatives', 'other': 'Other'}
_CLASSES = {'Stocks': 'Equity', 'Bonds': 'Bond', 'Themes': 'Equity',
            'Crypto': 'Crypto', 'Commodities': 'Commodity', 'Allocation': 'Multi-asset'}
# These are underlying exposures, not the type of derivative used by the fund.
_EXPOSURES = {'bond': 'Bond', 'bonds': 'Bond', 'commodity': 'Commodity',
              'metal': 'Commodity', 'metals': 'Commodity', 'crypto': 'Crypto',
              **dict.fromkeys(('company', 'country', 'single stock', 'sector', 'theme',
                               'us large cap', 'us small cap', 'us mid cap', 'international',
                               'index', 'index variant', 'sector or theme'), 'Equity')}


def _check(stop):
    if stop.is_set():
        raise InterruptedError('ETF download cancelled')


def _json(path, stop):
    _check(stop)
    data = etf_net.fetch(_BASE + path + '.json', stop, 32 * 1024 * 1024,
                         optional=path.startswith(('data/books/', 'funds/')))
    return json.loads(data) if data is not None else {}


def availability(stop, through):
    """Skip unlisted histories and empty portfolios only for a current index."""
    result = {}
    for kind, field in (('series', 'files'), ('books', 'books')):
        try:
            obj = _json('data/' + kind + '/index', stop)
            entries = obj.get(field)
            if (obj.get('asOf') or '') >= through and isinstance(entries, dict) and entries:
                result[kind] = entries
        except (requests.RequestException, ValueError, AttributeError):
            pass  # The per-fund endpoints work independently of the optional index.
    return result


def _number(value):
    if value is None or isinstance(value, bool):
        return None
    try:
        x = float(value)
        return x if math.isfinite(x) else None
    except (TypeError, ValueError, OverflowError):
        return None


def _date(value):
    try:
        return date.fromisoformat(value).isoformat()
    except (TypeError, ValueError):
        return None


def _clean(d):
    return {k: v for k, v in d.items() if v is not None and v != ''}


def _stock_index(rows):
    return {s['t'].replace('.', '-'): s for s in rows if s.get('t')}


def _holding(name, symbol, weight, stocks, country=None, equity=True):
    if not isinstance(name, str) or weight is None:
        return None
    # Bond identifiers such as T (Treasury) are not equity tickers.
    symbol = symbol.strip().upper().replace('.', '-') if equity and isinstance(symbol, str) else ''
    country = _COUNTRY.get(country, country)
    stock = stocks.get(symbol) if equity else None
    # A local symbol on a foreign exchange can also be a US stock symbol.
    if stock and country and country != stock.get('country') and country != 'United States':
        stock = None
        symbol = ''
    return _clean(dict(n=name, t=symbol if _SYMBOL.fullmatch(symbol) else None, w=weight,
                       country=country or (stock or {}).get('country'), sector=(stock or {}).get('sec')))


def _base(row, snapshot):
    label = row.get('category')
    sector = row.get('segment') or ''
    name = row.get('name') or row['ticker']
    category = _CLASSES.get(label, 'Other')
    if sector.lower() == 'currency':
        category = 'Currency'
    elif category == 'Equity' and re.search(r'\breal estate\b|\breits?\b', sector, re.I):
        category = 'Real estate'
    region = row.get('region')
    if region == 'Single country':
        region = _COUNTRY.get(row.get('region_detail'), row.get('region_detail'))
    assets = _number(row.get('net_assets'))
    return _clean(dict(
        t=row['ticker'], n=name, source='ETFIQ', asof=snapshot, issuer=row.get('issuer'),
        category=category, segment=sector, region=region, country=region,
        benchmark=row.get('tracks') or row.get('benchmark'), active=False if row.get('tracks') else None,
        leveraged=bool(re.search(r'\b(?:[2-9](?:\.\d+)?x|1\.\d+x|leveraged)\b', name, re.I)),
        inverse=bool(re.search(r'\b(?:inverse|bear)\b', name, re.I)),
        inception=_date(row.get('launched')), expense=_number(row.get('fee')),
        expenseDate=_date(row.get('fee_asof')), aum=round(assets/1e6, 6) if assets and assets > 0 else None,
        aumDate=_date(row.get('net_assets_asof')), holdingsCount=row.get('holdings_count'),
        holdingsDate=_date(row.get('holdings_asof')), top10=_number(row.get('holdings_top10')),
        cash=_number(row.get('holdings_cash')), cagr1=_number(row.get('ret_1y')),
        yield1y=_number(row.get('yield_12m')), yieldDate=_date(row.get('yield_12m_asof'))
    ))


def _desk(out, row, stocks):
    day = _date(row.get('asOf'))
    price = _number(row.get('price'))
    if price and price > 0 and day and day >= out.get('date', ''):
        out.update(price=price, date=day)
    out.update(_clean(dict(seriesId=row.get('seriesId'), cik=row.get('cik'),
                           frequency=row.get('payFrequency') or row.get('payoutFrequency'))))
    if row.get('structure') in ('index', 'active'):
        out['active'] = row['structure'] == 'active'
    exposure = row.get('subkind') or row.get('assetClass')
    if exposure and out['category'] == 'Other':
        out['category'] = _EXPOSURES.get(exposure.lower(), 'Other')
    factor = _number(row.get('factor'))
    if factor:
        out.update(leverage=factor, leveraged=abs(factor) > 1, inverse=factor < 0)
        if row.get('underName') and not out.get('benchmark'):
            out['underlying'] = row['underName']
    trailing = _number(row.get('trailing12mCash'))
    if trailing is not None and day:
        # ETFIQ's trailing12mCash is a percentage of current price, not dollars.
        out.update(div=trailing, divDate=day)
    windows = row.get('windows') or {}
    for years in (1, 3, 5, 10, 20):
        window = windows.get(f'{years}Y') or {}
        total = _number(window.get('total'))
        if total is not None and total >= -100 and (_number(window.get('days')) or 0) >= 365*years - 7:
            out[f'cagr{years}'] = round(100*((1 + total/100)**(1/years) - 1), 6)
    # Cash as a % of the starting price can be converted to % of end
    # price when both returns have the same period and split basis.
    year = windows.get('1Y') or {}
    cash, price_return = _number(year.get('cash')), _number(year.get('price'))
    if (trailing is None and cash is not None and price_return is not None and price_return > -100
            and day and day == year.get('to') and (_number(year.get('days')) or 0) >= 358):
        out.update(div=round(cash / (1 + price_return/100), 6), divDate=day)
    dist = [[_date(d.get('date')), _number(d.get('amount'))] for d in row.get('distributions') or []]
    if dist:
        out['dist'] = sorted([d, a] for d, a in dist if d and a and a > 0 and d <= (day or ''))
    if row.get('top'):
        holdings = [_holding(p.get('n'), p.get('t'), _number(p.get('w')), stocks,
                             equity=out['category'] in ('Equity', 'Real estate')) for p in row['top']]
        out['holdings'] = [h for h in holdings if h]
        if _date(row.get('holdingsAsOf')):
            out['holdingsDate'] = row['holdingsAsOf']


def _weights(values, names=None):
    result = []
    for k, v in (values or {}).items():
        w = _number(v)
        if w and w > 0 and (names is None or k in names):
            result.append(dict(n=names[k] if names else k, w=round(w, 4)))
    return sorted(result, key=lambda h: -h['w'])


def _sectors(out, row, taxonomy):
    if row.get('kind') != 'equity' or out['category'] not in ('Equity', 'Real estate'):
        return
    groups = _weights(row.get('sectors'), taxonomy)
    if groups:
        read = _number(row.get('read'))
        out.update(_clean(dict(sectors=groups, sectorsDate=_date(row.get('asOf')), sectorCoverage=read)))
        if (read and 90 <= read <= 105 and (_number(row.get('negative')) or 0) >= -2
                and not out.get('leveraged') and not out.get('inverse')):
            out.update(sector=groups[0]['n'], tech=_number(row['sectors'].get('technology', 0)))


def _bonds(out, row):
    day = _date(row.get('asOf'))
    duration = row.get('duration') or {}
    maturity = _weights(row.get('maturity'), _MATURITY)
    out.update(_clean(dict(duration=_number(duration.get('years')), durationDate=day,
                           durationBasis=duration.get('basis'), bondMix=_weights(row.get('mix'), _BOND),
                           maturityMix=maturity, maturity=maturity[0]['n'] if maturity else None,
                           seriesId=row.get('seriesId'))))


def fetch(folder, tickers, stock_rows, notice, stop):
    """Read the fixed set of nightly snapshots once. Never crawl fund pages."""
    stocks = _stock_index(stock_rows)
    notice('funds', 0)
    data = _json('data/screener', stop)
    snapshot = _date(data.get('asOf'))
    result = {}
    for row in data['funds']:
        t = row.get('ticker') or ''
        if not _SYMBOL.fullmatch(t) or (tickers and t not in tickers):
            continue
        if re.search(r'\bETNs?\b|exchange[- ]traded notes?\b', row.get('name') or '', re.I):
            continue
        result[t] = _base(row, snapshot)
    if not result or not snapshot:
        raise ValueError('No matching dated ETFIQ funds')
    del data
    files = ('screener-desk', 'core', 'thematic', 'income', 'leverage', 'crypto', 'alternatives',
             'funds', 'sectors', 'bonds')
    for i, file in enumerate(files, 1):
        notice('metrics' if file in ('sectors', 'bonds') else 'funds', i * 100 // (len(files) + 1))
        packet = _json('data/' + file, stop)
        if file == 'screener-desk':
            for t, live in packet['live'].items():
                price, day = _number(live.get('close')), _date(live.get('date'))
                if t in result and price and price > 0 and day:
                    result[t].update(price=price, date=day)
        elif file == 'sectors':
            names = {item['id']: item['name'] for item in packet['taxonomy']}
            for t, item in packet['funds'].items():
                if t in result:
                    _sectors(result[t], item, names)
        elif file == 'bonds':
            for t, item in packet['funds'].items():
                if t in result:
                    _bonds(result[t], item)
        else:
            for row in (packet if isinstance(packet, list) else packet['funds']):
                if row['ticker'] in result:
                    _desk(result[row['ticker']], row, stocks)
        del packet
        _check(stop)
    notice('metrics', 100)
    return result


def _exposures(out, holdings, stocks, asof):
    # Never backfill from today's constituents. Ignore stale valuations and
    # portfolios with material shorts rather than presenting false precision.
    positive = sum(p['w'] for p in holdings if p['w'] > 0)
    if not 90 <= positive <= 105 or sum(p['w'] for p in holdings if p['w'] < 0) < -2:
        return
    matched = [(p['w'], stocks[p['t']]) for p in holdings
               if p.get('t') in stocks and p['w'] > 0]
    matched_weight = sum(w for w, s in matched)
    if matched_weight >= 90:
        out['ai'] = round(sum(w for w, s in matched if s['t'] in _AI), 3)
        out['aiCoverage'] = round(matched_weight, 3)
    for key in ('pe', 'pb'):
        values = []
        for weight, s in matched:
            value, stamp = _number(s.get(key)), _date(s.get('date'))
            if not value or value < 0 or not stamp:
                continue
            if abs((date.fromisoformat(asof) - date.fromisoformat(stamp)).days) <= 31:
                values.append((weight, value, stamp))
        coverage = sum(w for w, _, _ in values)
        out[key + 'Coverage'] = round(coverage, 3)
        if coverage >= 80:
            out[key] = round(coverage / sum(w/v for w, v, _ in values), 3)
            out[key + 'Source'] = 'StockLens'
            out[key + 'Date'] = max(d for _, _, d in values)


def _portfolio(ticker, book, stock_rows, fund):
    day = _date(book.get('asOf'))
    if not day or book.get('t') != ticker or not book.get('h'):
        return {}
    stocks = _stock_index(stock_rows)
    locations, resolved = book.get('location') or [], book.get('tk') or {}
    equity = book.get('kind') == 'equity'
    holdings, countries = [], defaultdict(float)
    for i, record in enumerate(book['h']):
        if not isinstance(record, list) or len(record) < 4:
            continue
        name, ticker_raw, _, weight = record[:4]
        kind = record[4] if len(record) >= 5 else ''
        country = locations[i] if isinstance(locations, list) and i < len(locations) else None
        country = country or (record[5] if len(record) >= 6 else None)
        mapped = resolved.get(str(i)) if isinstance(resolved, dict) else None
        symbol = (mapped or ticker_raw) if kind != 'CASH' else None
        position = _holding(name, symbol, _number(weight), stocks, country, equity)
        if position is None:
            continue
        holdings.append(position)
        if position.get('country') and kind != 'CASH':
            countries[position['country']] += position['w']
    if not holdings:
        return {}
    holdings.sort(key=lambda p: -p['w'])
    out = _clean(dict(holdings=holdings, holdingsDate=day, holdingsCount=book.get('n'),
                      countries=_weights(countries), countriesDate=day, bookKind=book.get('kind')))
    if equity and not fund.get('leveraged') and not fund.get('inverse'):
        _exposures(out, holdings, stocks, day)
    return out


def detail(ticker, notice, stop, stock_rows=(), fund=None, *, book_date=None, previous=None):
    """One selected fund only. Dated issuer valuation takes priority over an estimate."""
    if not isinstance(ticker, str) or not _SYMBOL.fullmatch(ticker):
        raise ValueError('Invalid ETF ticker')
    fund = fund or {}
    notice('holdings', 0)
    if book_date and previous and previous.get('holdingsDate') == book_date:
        # Keep the issuer's saved weights, but value them using the latest local stocks.
        out = {k: previous[k] for k in ('holdings', 'holdingsDate', 'holdingsCount',
                                        'countries', 'countriesDate', 'bookKind') if k in previous}
        if out.get('bookKind') == 'equity' and not (fund.get('leveraged') or fund.get('inverse')):
            _exposures(out, out['holdings'], _stock_index(stock_rows), book_date)
    else:
        book = _json('data/books/' + ticker.lower(), stop) if book_date != '' else {}
        out = _portfolio(ticker, book, stock_rows, fund)
    notice('metrics', 60)
    if (out.get('bookKind') == 'equity' or fund.get('category') in ('Equity', 'Real estate')) and not (
            fund.get('leveraged') or fund.get('inverse')):
        try:
            facts = _json('funds/' + ticker.lower(), stop)
        except (requests.RequestException, ValueError):
            facts = {}  # This optional source need not invalidate a usable portfolio.
        if facts.get('ticker') == ticker:
            for stat in facts.get('key_stats') or []:
                key = stat.get('key')
                stamp, value = _date(stat.get('as_of')), _number(stat.get('number'))
                if key in ('pe', 'pb') and value and value > 0 and stamp:
                    out[key] = value
                    out[key + 'Source'] = stat.get('source') or 'ETFIQ'
                    out[key + 'Date'] = stamp
                    out.pop(key + 'Coverage', None)
    if out.get('pe'):
        out['valuationDate'] = out['peDate']
        out['peHistory'] = [[out['peDate'], out['pe']]]
    elif out.get('pb'):
        out['valuationDate'] = out['pbDate']
    _check(stop)
    notice('metrics', 100)
    return out
