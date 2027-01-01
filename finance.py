"""Point-by-date trailing valuation estimates and like-for-like financial statements."""
import datetime as dt
from storage import HOME
import json
import re
from bisect import bisect_right
import foreign

INPUTS=['stock_tailing_eps','stock_split_events','stock_earning_calendar','stock_sec_filing']
ITEMS={
    'eps':'diluted_eps','revenue':'total_revenue','common':'net_income_available_to_common_stockholders',
    'units':'net_income_allocated_to_common_unitholders','net':'net_income_after_non_controlling_minority_interests',
    'diluted':'diluted_net_income_available_to_common_stockholders',
    'cfo':'cash_flow_from_operating_activities_indirect','capex':'capital_expenditure_calculated',
    'cash':'cash_and_cash_equivalents','debt':'total_debt','equity':'common_equity_book_value',
    'shares':'common_shares_outstanding','assets':'total_assets'
}
def profile(summary,name,industry,country):
    """Use actual profile text if available, otherwise show just known classifications."""
    if not summary or len(summary.strip())<20:
        if industry:
            return f'{name} operates in {industry.lower()}' + (f' and is based in {country}.' if country else '.')
        return 'A company description is unavailable from the current data provider.'
    text=' '.join(summary.split()).replace(', together with its subsidiaries,','').replace(', through its subsidiaries,','')
    # Keep Inc., Corp. etc. attached to the subject.
    parts=re.split(r'(?<! Inc\.)(?<! Ltd\.)(?<! Co\.)(?<! Corp\.)(?<! [A-Z]\.)(?<=\.) (?=[A-Z])',text)
    result=parts[0]
    if len(result)<150 and len(parts)>1 and len(result)+len(parts[1])<300:
        result+=' '+parts[1]
    if len(result)>310:
        result=result[:306].rsplit(' ',1)[0].rstrip(',;:')+'…'
    return result

def make_reports(db,folder,last,tags):
    # Aggregate records from the same date and period only. Some companies have more than one TTM row.
    db.execute('create temp table currencies(symbol varchar, currency varchar)')
    db.execute("""insert into currencies select unnest(j.keys),unnest(j.vals)
        from (select ?::varchar[] as keys, ?::varchar[] as vals) j""",
        [list(tags),[v.get('financial_currency') for v in tags.values()]])
    agg=', '.join(f"max(item_value) filter(item_name='{name}')::double as {key}" for key,name in ITEMS.items())
    db.execute(f"""create temp table financials as with bydate as (
      select symbol, report_date, period_type, {agg}
      from stock_statement_v2 where item_name in {tuple(ITEMS.values())}
        and report_date<=? group by 1,2,3)
      select *,coalesce(common,units,net) as income,
          cfo-abs(capex) as fcf, 100*coalesce(common,units,net)/nullif(revenue,0) as margin
        from bydate left join currencies using (symbol)""",[last])
    db.sql("select * from financials where period_type in ('annual','TTM','quarterly') order by symbol,report_date").write_parquet(str(folder/'financials.parquet'))
    return {r[0]:r[1:] for r in db.sql("""with t as (
          select * from financials where period_type='TTM'
          qualify row_number() over(partition by symbol order by report_date desc)=1),
        q as (select symbol,shares,report_date from financials where period_type='quarterly' and shares>0
          qualify row_number() over(partition by symbol order by report_date desc)=1)
        select coalesce(t.symbol,q.symbol),t.report_date,t.eps,t.revenue,t.income,q.shares,q.report_date,t.fcf
        from t full outer join q using(symbol)""").fetchall()}

def load_history(db,folder,last):
    """Match supplementary results by issuer, actual filing and fiscal period."""
    db.execute("""create temp table issuers as select replace(v.ticker,'.','-') symbol,
        v.cik_str::bigint cik, v.financial_currency as currency,
        count(*) over (partition by v.cik_str) classes
        from (select unnest(j.vals) v from (select ? as vals) j)""",
        [[{'ticker':r['ticker'],'cik_str':int(r['cik_str']),'financial_currency':r.get('financial_currency')}
          for r in json.loads((folder/'company_tickers.json').read_text(encoding='utf-8')).values() if r.get('cik_str')]])
    db.execute("""create temp table filings as with reports as (
        select s.symbol,try_cast(s.cik as bigint) cik, accession_number as accession,form_type,
            try_cast(report_date as date) as period_end,try_cast(filing_date as date) as filed,
            acceptance_date_time as stamp from stock_sec_filing s
        where form_type in ('10-Q','10-K','20-F','40-F') and filing_date<=?)
        select *,last_day(period_end-8) as fiscal,
            -- Older bulk timestamps can be local or UTC. Only treat an
            -- unambiguous morning acceptance as available before the close.
            filed+if(substr(stamp,1,10)=filed::varchar and substr(stamp,12,5) >= '06:00'
                     and substr(stamp,12,5) < '13:00',0,1) as usable
        from reports where filed-period_end between 1 and 150""",[last])
    # Optional historical SEC and earnings calendar supplements, created by
    # import_history.py from locally supplied reports. Default datasets use
    # issuer filings and the earnings calendar supplied by Defeat Beta.
    optional=HOME/'history'
    tables={
        'paired':'cik bigint, accession varchar, fiscal date, event varchar, span int, eps double',
        'frames':'cik bigint, accession varchar, report_date date, span int, eps double',
        'sessions':'cik bigint, accession varchar, announced date, session date',
    }
    for name,columns in tables.items():
        path=optional/(name+'.parquet')
        if path.is_file():
            db.read_parquet(str(path)).create_view('hist_'+name)
        else:
            db.execute(f'create temp table hist_{name} ({columns})')
    # A matched release must belong to the same issuer AND the same
    # 10-Q/10-K as the period in the filing directory. Never use an arbitrary 8-K.
    db.execute("""create temp table releases as
        select f.symbol,f.cik,f.fiscal,f.accession,f.filed,f.period_end,
            s.session,p.span,p.eps
        from filings f join hist_paired p using(cik,accession,fiscal)
        join hist_sessions s on s.cik=f.cik and s.accession=p.event
        where f.form_type in ('10-K','10-Q') and s.announced>f.period_end
          and s.announced<=f.filed and (p.span=1 or f.form_type='10-K')""")
    db.execute("""create temp table release_calendar as with
        cal as (select symbol,last_day(try_cast(fiscal_quarter_ending as date)-8) as fiscal,
             min(try_cast(report_date as date) + if(time='time-pre-market',0,1)) as announced
             from stock_earning_calendar where report_date<=?
             and try_cast(report_date as date)-try_cast(fiscal_quarter_ending as date) between 1 and 135
             group by 1,2),
        potential as (
            select symbol,fiscal,usable as day,'SEC' as timing,4 priority from filings
            union all select symbol,fiscal,announced,'Calendar',3 from cal
            union all select symbol,fiscal,session,'Matched 8-K',2 from releases
            union all
            select f.symbol,f.fiscal,s.session,'Same-day 8-K',2 from filings f
              join hist_sessions s on s.cik=f.cik and s.announced=f.filed
              where f.form_type in ('10-K','10-Q'))
        select symbol,fiscal,day as published,timing from potential
        where fiscal is not null and day>fiscal
        qualify row_number() over(partition by symbol,fiscal order by day,priority,timing)=1""",[last])
    # Use only original USD diluted facts for a single listed share class.
    # Frames often contain later restatements. Requiring the original accession
    # and date prevents taking an EPS from a later comparative period.
    db.execute("""create temp table extra_eps as with facts as (
        select f.symbol,f.cik,f.fiscal,f.filed,h.span,h.eps from filings f
        join hist_frames h on h.cik=f.cik and h.accession=f.accession and h.report_date=f.period_end
        where f.form_type in ('10-Q','10-K') and (h.span=1 or f.form_type='10-K')
        union all select symbol,cik,fiscal,filed,span,eps from releases where eps is not null),
        clean as (select symbol, fiscal,span,min(eps) as eps,max(filed) as filed
          from facts join issuers using(symbol,cik)
          where currency='USD' and classes=1 and abs(eps)<1000
          group by 1,2,3 having max(eps)-min(eps)<0.001 and count(distinct filed)=1),
        adjusted as (
          select a.symbol,a.fiscal,a.span,a.eps/coalesce(product(ratio),1) as eps
          from clean a left join splits s on s.symbol=a.symbol and s.report_date::date>a.filed-14
          group by a.symbol,a.fiscal,a.span,a.eps,a.filed
          having min(s.report_date::date) is null or min(s.report_date::date)>a.filed+14)
        select symbol,fiscal,max(eps) filter(span=1) as q_eps,max(eps) filter(span=4) as fy_eps
        from adjusted group by 1,2""")

def make_earnings(db,folder,last):
    """Assemble one sequence of dated EPS changes per ticker. Never use a refresh date as a release."""
    for name in INPUTS:
        db.read_parquet(str(folder/(name+'.parquet'))).create_view(name)
    # The price history and the EPS series are normally already split adjusted.
    # Bring an individual stale EPS observation forward only for later splits.
    db.execute("""create temp table splits as select symbol, report_date,
        try_cast(split_part(split_factor,':',1) as double) /
        nullif(try_cast(split_part(split_factor,':',2) as double),0) as ratio
        from stock_split_events where report_date<=? and ratio>0""",[last])
    db.execute("""create temp table old_eps as with y as (
        select symbol,report_date::date as fiscal,eps::double as quarter_eps,tailing_eps::double as value,
               update_time from stock_tailing_eps where report_date<=? and report_date>='1992-01-01'
        qualify row_number() over (partition by symbol,report_date order by update_time desc)=1
        ), recent as (select * from splits where report_date>=(select min(update_time) from y)),
        clean as (select y.symbol,y.fiscal,quarter_eps/coalesce(product(ratio),1) as quarter_eps,
          value/coalesce(product(ratio),1) as adjusted_eps from y
          left join recent on y.symbol=recent.symbol and recent.report_date>y.update_time
          group by 1,2,y.quarter_eps,value)
        select symbol,fiscal,quarter_eps,case when
          count(nullif(quarter_eps,0)) over w=4 and
          (adjusted_eps<>0 or abs(sum(quarter_eps) over w)<0.01) and
          -- Retailers with 52/53-week years can have unequal fiscal quarters.
          -- Only relax the nine-month span when the four EPS values reconcile.
          (date_diff('month',min(fiscal) over w,fiscal)=9 or
            (date_diff('month',min(fiscal) over w,fiscal) in (8,10) and
             abs(adjusted_eps-sum(quarter_eps) over w)<0.01 and
             min(gap) over g>=2 and max(gap) over g<=4))
          then adjusted_eps end as hist_eps
        from (select *,date_diff('month',lag(fiscal) over(partition by symbol order by fiscal),fiscal) gap from clean)
        window w as (partition by symbol order by fiscal rows between 3 preceding and current row),
               g as (partition by symbol order by fiscal rows between 2 preceding and current row)""",[last])
    db.execute("""create temp table declared as with q as (
        select symbol, report_date::date as fiscal,eps,
          count(eps) over w as n,sum(eps) over w as total,min(report_date::date) over w as oldest
          from financials where period_type='quarterly' and currency='USD'
          window w as (partition by symbol order by report_date rows between 3 preceding and current row)),
        actual as (select symbol,report_date::date as fiscal,
            max(case when period_type='TTM' then eps end) as ttm,
            max(case when period_type='annual' and (coalesce(diluted,income) is null
                or eps*coalesce(diluted,income)>=0) then eps end) as annual,
            max(case when period_type='TTM' then coalesce(diluted,income) end) as result
            from financials where period_type in ('annual','TTM') and currency='USD'
            group by 1,2)
        select symbol, fiscal, ttm,annual,result,
          case when n=4 and date_diff('month',oldest,fiscal)=9 then round(total,4) end as rolling
        from actual full outer join q using(symbol,fiscal)""")
    load_history(db,folder,last)
    # Use verified annual reports where available. Preserve historical split
    # adjustments when the annual feed uses a different per-share basis.
    db.execute("""create temp table trading_days as select distinct report_date::date as session
        from stock_prices where symbol in ('IBM','KO','AAPL','SPY') and close>0""")
    db.execute("""create temp table known as with original_periods as (
        select distinct symbol,fiscal from filings join issuers using(symbol,cik)
        where form_type in ('10-K','10-Q') and currency='USD' and classes=1),
        sources as (
        select symbol,fiscal,ttm,result,annual,hist_eps,rolling,fy_eps,q_eps,
             if(orig.symbol is not null,coalesce(nullif(quarter_eps,0),q_eps),null) as q,
             coalesce(published,fiscal+60) as available,coalesce(timing,'Estimated') as timing,
             o.symbol is not null as observed
        from old_eps o full outer join declared using(symbol,fiscal)
        full outer join extra_eps using(symbol,fiscal)
        left join original_periods orig using(symbol,fiscal)
        left join release_calendar using(symbol,fiscal)),
        coverage as (select *,
            case when count(q) over w=4 and count(q_eps) over w>0
                 and date_diff('month',min(fiscal) over w,fiscal)=9
                 and max(available) over w<=available then sum(q) over w end as recovered
          from sources window w as (partition by symbol,month(fiscal)%3 order by fiscal
             rows between 3 preceding and current row)),
        timeline as (select symbol,fiscal,
            case when ttm is not null and ttm*result<0 then null
                 else coalesce(ttm,hist_eps,annual,rolling,fy_eps,round(recovered,6)) end as eps,
            case when ttm is not null then 'TTM statement'
                 when hist_eps is not null then 'Historical EPS' when annual is not null then 'Annual statement'
                 when rolling is not null then 'Four quarters' when fy_eps is not null then 'SEC annual'
                 when recovered is not null then 'SEC + quarters' else 'Unavailable' end as basis,
            available,timing from coverage
            where observed or ttm is not null or annual is not null or hist_eps is not null
                or rolling is not null or fy_eps is not null or recovered is not null),
        dated as (select symbol,fiscal,eps,basis,
             if(session-available between 0 and 7,session,available) published,timing
             from timeline asof left join trading_days on available<=session),
        periods as (
            select symbol,fiscal,min(period_end) as actual_end,min(filed) as filed
            from filings join issuers using(symbol,cik)
            group by symbol,fiscal having count(distinct period_end)=1),
        -- Some 52/53-week businesses use a neighbouring month in the calendar
        -- and TTM statement. Require a unique filing near the announcement.
        adjacent as (
            select t.symbol,t.fiscal,min(p.actual_end) as actual_end
            from dated t join periods p on p.symbol=t.symbol
                and abs(t.fiscal-p.actual_end)<=31 and p.actual_end<t.published
                and p.filed-t.published between -1 and 30
            where t.timing='Calendar' and t.basis='TTM statement' and t.eps is not null
            group by t.symbol,t.fiscal having count(*)=1),
        resolved as (
            select d.*,coalesce(if(p.actual_end<d.published,p.actual_end,null),
                                  a.actual_end,d.fiscal) as period_end
            from dated d left join periods p using(symbol,fiscal)
            left join adjacent a using(symbol,fiscal)
            qualify row_number() over(partition by d.symbol,period_end
                order by d.published, (d.basis='TTM statement') desc,d.fiscal desc)=1)
        select symbol,period_end as fiscal,eps,basis,published,timing from resolved
        where published<=?::date
        qualify period_end=max(period_end) over(partition by symbol order by published range unbounded preceding)""",[last])
    db.sql('select * from known order by symbol,published').write_parquet(str(folder/'earnings.parquet'))

def valuation_stats(db,rows,last,folder):
    # A fixed 120 completed calendar months: never replace a year of losses by older observations.
    db.execute("create temp table listed as select unnest(?::varchar[]) as symbol, unnest(?::date[]) as latest,unnest(?::double[]) as px",
               [[r['t'] for r in rows],[r['date'] for r in rows],[r['price'] for r in rows]])
    db.execute("""create temp table valuations as with bounds as
        (select date_trunc('month',?::date)::date as until_day),
        bars as (select p.symbol,max(report_date::date) as dt,arg_max(close,report_date)::double as price,false as current_bar
          from stock_prices p inner join listed using(symbol), bounds
          where report_date>=strftime(until_day - interval '10 years','%Y-%m-%d')
          and report_date<strftime(until_day,'%Y-%m-%d')
          and close>0 and low>0 and high>=low and open>0
          group by p.symbol,substr(report_date,1,7)
          union all select symbol,latest,px,true from listed)
        select b.*,e.fiscal,e.timing,e.published,e.basis,
          if(b.dt-e.fiscal<=185,e.eps,null) as eps_used,
          if(eps_used>0,b.price/eps_used,null) as multiple
        from bars b asof left join known e on b.symbol=e.symbol and b.dt>=e.published""",[last])
    foreign.include_months(db,rows,last,folder)
    totals={x[0]:x[1:] for x in db.sql("""select symbol, count(*),count(multiple),
       avg(multiple), median(multiple),count(*) filter(timing='Estimated' and multiple is not null),
       count(*) filter(eps_used<=0),count(multiple) filter(home),
       count(multiple) filter(home and basis like '%annual%')
       from valuations where not current_bar group by 1""").fetchall()}
    present={x[0]:x[1:] for x in db.sql("""select symbol,eps_used,multiple,cast(fiscal as varchar),
        cast(published as varchar),timing,basis,dt-fiscal from valuations where current_bar""").fetchall()}
    for r in rows:
        symbol=r['t']
        n,usable,mean,median,estimated,losses,home,annual=totals.get(symbol,(0,0,None,None,0,0,0,0))
        eps,val,period,available,timing,basis,age=present[symbol]
        # Keep the comparison genuinely ten-year. Do not extrapolate from recent listings.
        full=n==120 and usable>=60
        src=basis
        if val is None and eps is None: src='Unavailable'
        compare=val is not None and full
        r.update(pe=round(val,2) if val else None,eps=eps,epsPeriod=period,epsKnown=available,
                 timing=timing,peSrc=src,peMonths=usable,peEstimated=estimated,
                 peYears=n,peLosses=losses,homeMonths=home,homeAnnual=annual,peAvg=round(mean,2) if full else None,
                 peMedian=round(median,2) if full else None,
                 discount=round((1-val/mean)*100,2) if compare else None,
                 medianDiscount=round((1-val/median)*100,2) if compare else None)

def chart(db,folder,symbol,bars):
    dates=db.execute("""select published::varchar, fiscal::varchar,eps,(fiscal+185)::varchar,timing,basis
          from read_parquet(?) where symbol=? order by published""",
          [str(folder/'earnings.parquet'),symbol]).fetchall()
    keys=[row[0] for row in dates]
    out=[]
    for bar in bars:
        i=bisect_right(keys,bar[6])-1
        if i<0 or dates[i][3]<bar[6]:
            out.append((*bar,None,None,None,None,None,None))
        else:
            available,period,eps,_,timing,basis=dates[i]
            out.append((*bar,round(bar[4]/eps,4) if eps and eps>0 else None,period,eps,available,timing,basis))
    return out

def statement_table(db,folder,symbol):
    stmt=db.execute("""select report_date,period_type,currency,revenue,income,eps,margin,cfo,capex,fcf,cash,debt,equity,assets
        from read_parquet(?) where symbol=? and period_type in ('annual','TTM','quarterly')
        qualify row_number() over(partition by period_type order by report_date desc)<=
              case when period_type='TTM' then 1 else 5 end
        order by period_type,report_date""",[str(folder/'financials.parquet'),symbol])
    fields=[x[0] for x in stmt.description]
    return [dict(zip(fields,x)) for x in stmt.fetchall()]
