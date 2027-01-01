"""StockLens – a local, versioned snapshot of US exchange-listed equities."""
import csv, datetime as dt, hashlib, json, math, os, re, shutil, tempfile, time
from pathlib import Path

from storage import HOME, DATA
import duckdb
import finance

SOURCE = 'https://huggingface.co/datasets/defeatbeta/yahoo-finance-data/resolve/main/'
DIRECTORY = 'https://www.nasdaqtrader.com/dynamic/SymDir/nasdaqtraded.txt'
FILES = ['company_tickers.json','stock_profile.parquet','exchange_rate.parquet',
         'stock_shares_outstanding.parquet','stock_dividend_events.parquet',
         'stock_statement_v2.parquet','stock_prices.parquet'] + [n+'.parquet' for n in finance.INPUTS]
EXCH = {'A':'NYSE American','N':'NYSE','P':'NYSE Arca','Q':'Nasdaq','Z':'Cboe',
        'F':'TXSE','V':'IEX','M':'NYSE Texas'}
def read(file):
    with file.open(encoding='utf-8') as f:
        return json.load(f)

def write(file, data):
    tmp = file.with_suffix('.new')
    tmp.write_text(json.dumps(data,ensure_ascii=False,allow_nan=False,separators=(',',':')),encoding='utf-8')
    tmp.replace(file)

def db_connect():
    return duckdb.connect(':memory:',config={'threads':3,'memory_limit':'1200MB',
        'temp_directory':str(HOME/'duckdb-temp'),
        'autoinstall_known_extensions':False,'autoload_known_extensions':False})


def quotes(db,file,symbol,step):
    parts={'M':'month','W':'week','D':'day'}
    part=parts[step]
    # Bucket by New York trading date. Include only trading days with valid OHLC.
    query=f'''with bars as (select report_date, open,high,low,close,volume
      from read_parquet(?) where symbol=? and open>0 and low>0 and high>0 and close>0
      and high>=low)
      select min(report_date),arg_min(open,report_date)::double,
        greatest(max(high),max(open),max(close))::double,
        least(min(low),min(open),min(close))::double,arg_max(close,report_date)::double,
        sum(volume)::bigint,max(report_date) from bars
        group by date_trunc('{part}',report_date::date) order by 1'''
    return db.execute(query,[str(file/'stock_prices.parquet'),symbol]).fetchall()

def listing_info(folder):
    with (folder/'traded.txt').open(encoding='utf-8-sig',errors='replace') as f:
        return {r['Symbol'].replace('.','-'):(r['Listing Exchange'],r['Security Name'].strip())
                for r in csv.DictReader(f, delimiter='|')
                if r['ETF']=='N' and r['Test Issue']=='N' and '$' not in r['Symbol']}

def build(folder,asof):
    with db_connect() as db:
        return _build(db,folder,asof)

def _build(db,folder,asof):
    for name in ['stock_prices','stock_profile','exchange_rate','stock_shares_outstanding',
                 'stock_dividend_events','stock_statement_v2']:
        db.read_parquet(str(folder/(name+'.parquet'))).create_view(name)
    listings=listing_info(folder)
    tags={r['ticker'].replace('.','-'):r for r in read(folder/'company_tickers.json').values()}
    if len(listings)<3500 or len(tags)<3500:
        raise ValueError('Incomplete stock directory')
    last=db.sql('select max(report_date) from stock_prices').fetchone()[0]
    day=dt.date.fromisoformat(last)
    fxdate,gbp=db.execute("select report_date,close::double from exchange_rate where symbol='GBP=X' and report_date<=? order by 1 desc limit 1",[last]).fetchone()
    if not 0.25<gbp<2: raise ValueError('Invalid GBP exchange rate')
    profile={r[0]:r[1:] for r in db.sql('select symbol,country,sector,industry,full_time_employees,long_business_summary from stock_profile').fetchall()}
    shares={r[0]:r[1:] for r in db.sql('select symbol,max(report_date),arg_max(shares_outstanding,report_date) from stock_shares_outstanding where shares_outstanding>0 and report_date<=? group by symbol',params=[last]).fetchall()}
    div=dict(db.execute('''select symbol,sum(amount)::double from stock_dividend_events
         where report_date > ? and report_date<=? group by symbol''',[(day-dt.timedelta(days=365)).isoformat(),last]).fetchall())
    reports=finance.make_reports(db,folder,last,tags)
    finance.make_earnings(db,folder,last)
    splits={s:(d,r) for s,d,r in db.sql("""select symbol,max(report_date),arg_max(ratio,report_date)
        from splits where ratio!=1 group by 1""").fetchall()}
    # Restrict this scan to the last year, plus a small window around the 10-year comparison.
    decade=(day.replace(day=28) if (day.month,day.day)==(2,29) else day).replace(year=day.year-10)
    week52=(day-dt.timedelta(weeks=52)).isoformat()
    mm=day.month-4
    then=dt.date(day.year-int(mm<=0),(mm-1)%12+1,1)
    import calendar
    four=then.replace(day=min(day.day,calendar.monthrange(then.year,then.month)[1])).isoformat()
    hist=db.execute("""with recent as (
      select symbol,report_date,close::double as px,high::double as hi,low::double as lo,volume
      from stock_prices where report_date>? and close>0 and open>0 and high>=low and low>0),
      prices as (select symbol,max(report_date) as dt,arg_max(px,report_date,2) as pair,
        max(hi),min(lo),max(px) filter(report_date>=?),arg_max(volume,report_date)
        from recent group by symbol),
      old as (select symbol,arg_max(close,report_date)::double as was from stock_prices
      where report_date between ? and ? and close>0 group by symbol)
      select prices.*,was from prices left join old using(symbol)""",
      [week52,four,(decade-dt.timedelta(days=12)).isoformat(),decade.isoformat()]).fetchall()
    rows=[]
    exclude=re.compile(r'\b(warrants?|preferred|preference shares|notes? due|adw|rights|debentures|closed.end fund|ETN|ETF)\b| - depositary shares$|(?: - |corporate |equity |partnership )units?\b|acquisition .*\bunits?\b',re.I)
    stale=(day-dt.timedelta(days=550)).isoformat()
    for t,date,pair,hi,lo,peak,vol,old in hist:
        if t not in listings: continue
        exchange,title=listings[t]
        if exclude.search(title) or t not in tags: continue
        if re.search(r'\b(fund|trust for|portfolio|income trust)\b',title,re.I): continue
        if date < (day-dt.timedelta(days=15)).isoformat(): continue
        info=tags[t]
        name=info.get('title') or title
        country,sector,industry,emp,summary=profile.get(t,('','','',None,None))
        if industry and 'Closed-End Fund' in industry: continue
        px=pair[0]
        rep,eps,sales,income,reported,reportdate,fcf=reports.get(t,(None,)*7)
        if not rep or rep<stale: eps=sales=income=fcf=None
        usd=info.get('financial_currency')=='USD'
        profit=round(income/sales*100,2) if sales and sales>0 and income!=None else None
        sharedate,num=shares.get(t,(None,None))
        # Shares in the direct feed use the listed security's share basis.
        # Never multiply an ADR price by an issuer's local ordinary shares.
        split,ratio=splits.get(t,('',1))
        eligible=(usd and reported and reported>0 and reportdate and reportdate>=stale
                  and not re.search(r'\b(depositary|depository|ADS|ADR)\b',title,re.I))
        # Some reports have been restated for a recent split that the
        # outstanding-shares feed does not yet reflect. Require agreement.
        if (eligible and num and sharedate<split and reportdate>=sharedate
                and 0.85<reported/(num*ratio)<1.15):
            num,sharedate=reported,reportdate
        elif eligible and country=='United States' and reportdate>=split and (
                not num or (reportdate>sharedate and 0.85<reported/num<1.15)):
            num,sharedate=reported,reportdate
        elif not num or sharedate<stale or sharedate<split:
            num=None
        if not num: continue
        mcap=px*num/1e6
        if not math.isfinite(mcap) or mcap<=10: continue
        source='Close × shares on '+sharedate
        rows.append(dict(t=t,n=name,ex=EXCH.get(exchange,exchange),country=country or '',
          sec=sector or '',ind=industry or '',emp=emp if emp and emp>0 else None,cap=round(mcap,3),
          capsrc=source,
          price=px,prev=pair[1] if len(pair)>1 else None,date=date,hi=hi,lo=lo,
          vol=vol,div=round(100*div.get(t,0)/px,2) if t in div else None,
          draw=round(max(0,100*(1-px/peak)),2) if peak else None,
          perf=round(100*(px/old-1),2) if old else None,
          sales=round(sales/1e6,2) if sales!=None and usd else None,margin=profit,
          fcf=round(fcf/1e6,2) if usd and fcf!=None else None,
          fcfYield=round(100*fcf/1e6/mcap,2) if usd and fcf!=None else None,
          description=finance.profile(summary,name,industry,country),
          cik=info.get('cik_str'),rep=rep))
    finance.valuation_stats(db,rows,last,folder)
    rows.sort(key=lambda x:-x['cap'])
    if len(rows)<3000 or sum(r['pe'] is not None for r in rows)<1000: raise ValueError('Incomplete company snapshot')
    snapshot={'version':2,'rows':rows,'through':last,'asof':asof,'fx':gbp,'fxdate':fxdate}
    write(folder/'screen.json',snapshot)
    return snapshot

LABELS={
    'company_tickers':'company tickers','stock_profile':'company profiles',
    'exchange_rate':'exchange rates','stock_shares_outstanding':'shares outstanding',
    'stock_dividend_events':'dividends','stock_statement_v2':'financial statements',
    'stock_prices':'historical prices','stock_tailing_eps':'earnings per share',
    'stock_split_events':'stock splits','stock_earning_calendar':'earnings calendar',
    'stock_sec_filing':'SEC filing dates',
}


def _digest(file):
    with file.open('rb') as src:
        return hashlib.file_digest(src,'sha256').hexdigest()


def _fetch(conn,url,target,notice,label,expected=None,limit=16_000_000,size=None):
    """Stage a bounded download. Never expose incomplete files to the importer."""
    import requests
    partial=target.with_suffix('.part')
    for attempt in range(3):
        try:
            notice(label+('…' if not attempt else ' · retrying…'))
            with conn.get(url,stream=True,timeout=(12,45)) as response:
                response.raise_for_status()
                if not response.url.startswith('https://'):
                    raise ValueError('Insecure download redirect refused.')
                total=size or int(response.headers.get('Content-Length',0))
                if total>limit:
                    raise ValueError('Data file exceeds the expected size.')
                count=0
                digest=hashlib.sha256()
                with partial.open('wb') as out:
                    for chunk in response.iter_content(1024*1024):
                        count+=len(chunk)
                        if count>limit:
                            raise ValueError('Data file exceeds the expected size.')
                        out.write(chunk)
                        digest.update(chunk)
                        progress=f' · {count/1e6:.1f}'+(f' / {total/1e6:.1f}' if total else '')+' MB'
                        notice(label+progress)
                if expected and digest.hexdigest()!=expected:
                    raise ValueError('The provider checksum for '+target.name+' did not match. Please retry shortly.')
                partial.replace(target)
                return
        except requests.RequestException as exc:
            if attempt==2 or (exc.response is not None and exc.response.status_code in (401,403,404,429)):
                host='Nasdaq Trader' if url==DIRECTORY else 'Hugging Face'
                raise ValueError(f'Could not download {target.name} from {host}. Check your connection or try again later.') from exc
            time.sleep(1+attempt)
        finally:
            partial.unlink(missing_ok=True)


def _stage(source,target):
    try:
        os.link(source,target)
    except OSError:  # Some filesystems do not support hard links.
        shutil.copyfile(source,target)


def refresh(notice,activate):
    """Build locally from official data files, both on first use and on update.

    A cancelled run retains complete, verified files under downloads. An
    installed snapshot is never modified in place. The caller swaps it in
    only after all checks pass and concurrent chart queries are done.
    """
    import requests
    cache=HOME/'downloads'
    cache.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=HOME,prefix='stage-') as tmp, requests.Session() as conn:
        tmp=Path(tmp)
        dest=tmp/'snapshot'
        dest.mkdir()
        conn.headers.update({'User-Agent':'StockLens/0.2.2 (desktop research app)'})
        _fetch(conn,SOURCE+'spec.json',dest/'spec.json',notice,'Checking data sources')
        spec=read(dest/'spec.json')
        hashes=spec.get('hashes',{})
        if not all(re.fullmatch(r'[a-f0-9]{64}',hashes.get('US/'+f,'')) for f in FILES):
            raise ValueError('The provider file list is incomplete. Please try again later.')
        total=len(FILES)+1
        for i,name in enumerate(FILES,1):
            prefix=f'[{i}/{total}] '
            label=LABELS[Path(name).stem]
            key='US/'+name
            digest=hashes[key]
            for src in (DATA/name,cache/name):
                if src.is_file() and _digest(src)==digest:
                    notice(prefix+'Verified '+label)
                    break
            else:
                size=spec.get('footer_index',{}).get(key,{}).get('file_size')
                _fetch(conn,SOURCE+'data/'+key,cache/name,notice,prefix+'Downloading '+label,
                       digest,1_500_000_000,size)
                src=cache/name
            _stage(src,dest/name)
        _fetch(conn,DIRECTORY,dest/'traded.txt',notice,f'[{total}/{total}] Updating US listings')
        notice('Building the screener…')
        new=build(dest,dt.datetime.now(dt.timezone.utc).date().isoformat())
        try:
            old=read(DATA/'screen.json')
            previous_date=dt.date.fromisoformat(old['through']).isoformat()
            previous_count=len(old['rows'])
        except (OSError,ValueError,KeyError,TypeError):
            previous_date,previous_count='',0  # First install or unreadable snapshot.
        if new['through']<previous_date:
            raise ValueError('Provider returned older prices. Previous data preserved.')
        if len(new['rows'])<0.9*previous_count:
            raise ValueError('Unexpected loss of listing coverage. Previous data preserved.')
        notice('Saving your local snapshot…')
        activate(tmp,dest,new)
        # Installed inputs now live in DATA. Remove only files this app owns.
        for name in FILES:
            try:
                (cache/name).unlink(missing_ok=True)
            except OSError:
                pass
