"""Prepare the local historical supplement. Normal price updates reuse it offline.

Inputs: ZipLime earnings.parquet and announcements.parquet, SEC XBRL frames
EarningsPerShareDiluted/USD-per-shares/CY*.json. See README for provenance.
"""
import json
from pathlib import Path
from market import HOME, db_connect

def prepare(folder):
    db=db_connect()
    dest=HOME/'history'
    dest.mkdir(parents=True, exist_ok=True)
    for name in ['earnings','announcements']:
        db.read_parquet(str(folder/(name+'.parquet'))).create_view(name)
    db.sql("""select distinct cik::bigint cik,accession_number as accession,
              announced_date_et as announced, first_tradeable_session as session
          from announcements where form='8-K' and acceptance_source='filing_header'
          and first_tradeable_session-announced_date_et between 0 and 7
          order by 1,3""").write_parquet(str(dest/'sessions.parquet'),compression='zstd')
    # Require a full, unamended statement period. Keep the accession for a
    # second check against the actual 10-Q or 10-K at each StockLens refresh.
    db.sql("""select e.cik::bigint cik, e.period_end fiscal,
                e.accession_number as event,e.statement_accession as accession,
                e.quarters as span,
                case when currency='USD' and eps_quality='ok' and abs(eps_diluted)<10000
                  then eps_diluted end as eps
            from earnings e where form='8-K' and quarters in (1,4)
            and days_announcement_to_statement between 0 and 40
            and announced_date_et-period_end between 7 and 105
            and ((quarters=1 and fiscal_period in ('Q1','Q2','Q3','FY')) or
                 (quarters=4 and fiscal_period='FY'))
            window w as (partition by cik,period_end)
            qualify min(first_tradeable_session) over w=max(first_tradeable_session) over w
            order by 1,2""").write_parquet(str(dest/'paired.parquet'),compression='zstd')
    import csv, tempfile
    with tempfile.TemporaryDirectory() as scratch:
        raw=Path(scratch)/'frames.csv'
        with raw.open('w',newline='',encoding='utf-8') as f:
            writer=csv.writer(f)
            writer.writerow(['cik','accession','start_day','end_day','eps'])
            frames=sorted((folder/'frames').glob('CY*.json'))
            for frame in frames:
                j=json.loads(frame.read_text(encoding='utf-8'))
                assert j['ccp']==frame.stem and j['uom']=='USD/shares' and j['tag']=='EarningsPerShareDiluted'
                for item in j['data']:
                    writer.writerow([item[k] for k in ('cik','accn','start','end','val')])
        db.read_csv(str(raw)).create_view('frames')
        db.sql("""select distinct cik::bigint cik,accession,end_day::date report_date,
                if(end_day-start_day>300,4,1) span,eps::double as eps
                from frames where abs(eps)<10000 and (end_day-start_day between 76 and 104
                 or end_day-start_day between 350 and 377)
                order by 1,3""").write_parquet(str(dest/'frames.parquet'),compression='zstd')
    db.close()
if __name__=='__main__':
    import sys
    prepare(Path(sys.argv[1]))
