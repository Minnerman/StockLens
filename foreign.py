"""Dated international history shared by the chart and the screener."""
import csv
from bisect import bisect_right
from collections import defaultdict
from functools import lru_cache
from storage import HOME

WORLD=HOME/'world'/'prices.parquet'
REPORTS=WORLD.with_name('reports.csv')

@lru_cache(maxsize=1)
def ledger():
    records=defaultdict(list)
    if REPORTS.exists():
        with REPORTS.open(encoding='utf8') as src:
            for r in csv.DictReader(src):
                key=r['symbol'],int(r['cik'])
                records[key].append((r['published'],r['expires'],r['fiscal'],float(r['eps']),r['timing'],r['basis']))
    return {key:([x[0] for x in events],events) for key,events in records.items()}

def earnings(series,day):
    if not series:return None
    i=bisect_right(series[0],day)-1
    if i<0:return None
    published,expires,fiscal,eps,timing,basis=series[1][i]
    if day>expires:return None
    return fiscal,eps,published,timing,basis

def replacement(series,day,period,value):
    """Only use a local result for a US close if fresher or a verified correction."""
    rec=earnings(series,day)
    if not rec or (period and rec[0]<period):return None
    if value is None or rec[0]!=period or rec[3]=='Issuer release':return rec
    return None

def available(db,snapshot,folder):
    """Check issuer identity and share basis once per snapshot, including after updates."""
    if not WORLD.exists():return {}
    current={r['t']:r['cik'] for r in snapshot['rows']}
    joined=db.execute("""select distinct us,cik,local_symbol,currency,ratio,first_us::varchar,
                         source,note,asof_day::varchar
                         from read_parquet(?) where asof_day<=?::date""",
                      [str(WORLD),snapshot['through']]).fetchall()
    changes=dict(db.execute("""select symbol,max(report_date) from read_parquet(?)
                               where report_date<=? group by symbol""",
                            [str(folder/'stock_split_events.parquet'),snapshot['through']]).fetchall())
    result={}
    for t,cik,local,cur,ratio,first,source,note,asof in joined:
        if current.get(t)!=cik or changes.get(t,'')>asof:continue
        fx='' if cur=='USD' else (' · FX from Yahoo Finance' if cur in ('ARS','COP','CLP')
                                   else ' · FX from the ECB and Yahoo Finance')
        directory='SEC filing' if 'sec.gov/' in source else 'BNY DR Directory' if 'adrbny.com/' in source else 'local listing records'
        result[t]=dict(symbol=local,currency=cur,ratio=ratio,firstUS=first,note=note,cik=cik,
                       source='Yahoo Finance prices'+fx+' · Share basis from '+directory)
    return result

def extend(db,info,ticker,step,actual):
    """Prepend only complete buckets strictly before the first US bucket."""
    if not info or not actual or actual[0][0]>info['firstUS']:return actual,None
    unit={'D':'day','W':'week','M':'month'}[step]
    rows=db.execute(f"""select min(day)::varchar,arg_min(o,day),max(h),min(l),arg_max(c,day),
                             NULL,max(day)::varchar
                         from read_parquet(?) where us=? and day<date_trunc('{unit}',?::date)
                         group by date_trunc('{unit}',day) order by 1""",
                    [str(WORLD),ticker,actual[0][0]]).fetchall()
    series=ledger().get((ticker,info['cik']))
    def fields(b,rec):
        if not rec:return (None,)*6
        eps=rec[1]
        return (round(b[4]/eps,4) if eps>0 else None,*rec)
    # The price source flag stays separate from the earnings source.
    prefix=[(*b,*fields(b,earnings(series,b[6])),True) for b in rows]
    if series:
        actual=[(*b[:7],*fields(b,rec)) if (rec:=replacement(series,b[6],b[8],b[9])) else b for b in actual]
    if not rows:return actual,None
    return prefix+actual,dict(info,first=rows[0][0],through=rows[-1][6],firstUS=actual[0][0])

def include_months(db,rows,last,folder):
    """Add the same preceding month-ends as extend(), never combine venues."""
    db.execute('alter table valuations add column home boolean default false')
    active=available(db,dict(rows=rows,through=last),folder)
    if not active:return
    months=db.execute("""with firsts as (
           select symbol,min(report_date::date) earliest from stock_prices
           where symbol in (select unnest(?::varchar[])) and close>0 and open>0 and high>=low and low>0 group by 1)
        select us, max(day)::varchar as day_end,arg_max(c,day),earliest::varchar
           from read_parquet(?) p join firsts on us=symbol
           where day>=date_trunc('month',?::date)-interval '10 years'
             and day<date_trunc('month',earliest) and earliest<=p.first_us
           group by us,date_trunc('month',day),earliest""",[list(active),str(WORLD),last]).fetchall()
    extra=[]
    for t,day,close,_ in months:
        rec=earnings(ledger().get((t,active[t]['cik'])),day)
        period,eps,pub,timing,basis=rec or (None,)*5
        extra.append([t,day,close,period,timing,pub,basis,eps])
    if extra:
        db.execute("""insert into valuations
          select *,if(eps>0,price/eps,null),true from (
             select unnest(?::varchar[]),unnest(?::date[]),unnest(?::double[]) price,false,
                    unnest(?::date[]),unnest(?::varchar[]),unnest(?::date[]),
                    unnest(?::varchar[]),unnest(?::double[]) eps)""",[list(col) for col in zip(*extra)])
    for t,dt,period,value in db.sql("""select symbol,dt::varchar,fiscal::varchar,eps_used
        from valuations where not home and symbol in (select unnest(?::varchar[]))""",params=[list(active)]).fetchall():
        if t not in active:continue
        rec=replacement(ledger().get((t,active[t]['cik'])),dt,period,value)
        if rec:
            db.execute("""update valuations set fiscal=?,eps_used=?,published=?,timing=?,basis=?,
                     multiple=if(? > 0,price/?,null) where symbol=? and dt=?""",[*rec,rec[1],rec[1],t,dt])
