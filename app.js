'use strict';
const $=id=>document.getElementById(id);
let desktop;
const send=(cmd,args={})=>desktop?.receive(JSON.stringify({cmd,...args}));
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=(x,n=2)=>x==null?'—':x.toLocaleString('en-US',{minimumFractionDigits:n,maximumFractionDigits:n});
const price=x=>x==null?'—':fmt(x,x<1?4:2);
const sign=x=>x==null?'—':(x>0?'+':'')+fmt(x)+'%';
const tone=x=>x==null||x===0?'':x>0?'up':'down';
function short(n){if(n==null)return '—';for(const [unit,p] of [['T',1e12],['B',1e9],['M',1e6],['K',1e3]])if(Math.abs(n)>=p)return fmt(n/p,Math.abs(n/p)>=100?0:Math.abs(n/p)>=10?1:2)+unit;return fmt(n,0)}
function date(d,month=false){return new Date(d+'T12:00:00Z').toLocaleDateString(isPersian()?'fa-IR-u-ca-gregory-nu-latn':'en-GB',{day:month?undefined:'numeric',month:'short',year:'numeric',timeZone:'UTC'})}
const limits={cap:'Market cap',pe:'P/E · trailing',peMedian:'10Y median P/E (×)',discount:'Below 10Y average P/E (%)',medianDiscount:'Below 10Y median P/E (%)',div:'Dividend Yield (%)',fcfYield:'Free Cash Flow Yield (%)',emp:'Employees',price:'Share price ($)',sales:'Sales ($ millions)',margin:'Net margin (%)',draw:'Below 4M high (%)',perf:'10Y price gain (%)'};
const order={cap:'Market cap',t:'Ticker',price:'Price',change:'Day %',pe:'P/E',peAvg:'10Y average P/E',peMedian:'10Y median P/E',discount:'Below 10Y average',medianDiscount:'Below 10Y median',div:'Dividend Yield',fcfYield:'Free Cash Flow Yield',emp:'Employees',draw:'4M decline',perf:'10Y gain',sales:'Sales',margin:'Margin'};
const defaults=()=>({cur:'USD',unit:1000,sector:'',industry:'',domestic:false,exclude:false,omit:[],cap:[10,null]});
let theme='dark',view='prices';
let filter=defaults(),interval='M',years=10,logPrice=false,ticker='',watch=false,favourites=new Set(),sort='cap',direction=-1;
let db,rows=[],list=[],active=null,idx=-1,bars=[],serial=0,saveId,toastId,chartId,timer;
let allBars=[],home=null,extended=true;
const rowSize=54;
function save(){clearTimeout(saveId);saveId=setTimeout(()=>send('save',{pref:{theme,view,filter,interval,years,logPrice,ticker,favourites:[...favourites],sort,direction}}),100)}
function toast(msg,delay=4200){clearTimeout(toastId);$('toast').textContent=msg;$('toast').hidden=false;if(delay)toastId=setTimeout(()=>$('toast').hidden=true,delay)}
function currency(f=filter){return f.cur==='GBP'?'£':'$'}
function factor(f=filter){return f.cur==='GBP'?db.fx:1}
function cap(r){return currency()+short(r.cap*1e6*factor())}
function options(values,label){
 const vals=[...new Set(values.filter(Boolean))];
 if(isPersian())vals.sort((a,b)=>tr(a).localeCompare(tr(b),'fa'));else vals.sort();
 return '<option value="">'+tr(label)+'</option>'+vals.map(x=>'<option value="'+esc(x)+'">'+esc(tr(x))+'</option>').join('');
}
function init(snapshot){
 db=snapshot;rows=snapshot.rows;
 if(snapshot.pref){
  let p=snapshot.pref;theme=p.theme==='light'?'light':'dark';view=['values','median'].includes(p.view)?p.view:'prices';
  filter={...defaults(),...p.filter};interval=p.interval||'M';years=p.years??10;logPrice=p.logPrice||false;ticker=p.ticker||'';favourites=new Set(p.favourites||[]);sort=p.sort||'cap';direction=p.direction||-1;
 }
 for(let r of rows){r.change=r.prev?100*(r.price/r.prev-1):null;r.key=(r.t+' '+r.n).toLowerCase()}
 renderDirectory();
 applyTheme();viewHeaders();syncTools();run(true,true);
 if(document.activeElement===lookup)searchLibrary();
}
function renderDirectory(){
 $('asof').textContent=tr('Prices through')+' '+date(db.through);
 $('sector').innerHTML=options(rows.map(x=>x.sec),'All sectors');
 $('details').innerHTML=isPersian()?
 '<p><b>'+fmt(rows.length,0)+' نماد در بازار آمریکا</b> با قیمت‌های اخیر و ارزش بازار برآوردی بیش از ۱۰ میلیون دلار. این فهرست شامل شرکت‌های بین‌المللی و انواع مختلف سهام یک شرکت است و ممکن است کامل نباشد.</p>'+
 '<p><b>قیمت‌ها تا '+date(db.through)+'</b> · داده‌های <button data-provider="prices">Defeat Beta</button> در Hugging Face با مجوز <button data-provider="licence">ODC-By</button> شامل اطلاعات Yahoo Finance و فهرست نمادهای Nasdaq Trader است. استاک‌لنز نمودارها، نسبت‌های مالی و نتایج غربالگری را روی این دستگاه محاسبه می‌کند.</p>'+
 '<p><b>آخرین پردازش در '+date(db.asof)+'</b> · تاریخ منابع متفاوت است. ارزش بازار از تعداد سهام منتشرشده و آخرین قیمت پایانی به دست می‌آید. شمع‌های ماهانه و هفتگی بر اساس معاملات دلاری، با تعدیل تجزیهٔ سهام و بدون سرمایه‌گذاری مجدد سود نقدی رسم می‌شوند. آخرین شمع ممکن است کامل نباشد.</p>'+
 '<p><b>سود و ارزش‌گذاری</b> · نشانگر را روی نمودار ببرید تا دوره و زمان گزارش نمایش داده شود. تاریخ‌ها ممکن است برآوردی باشند. نسبت P/E فقط برای سود مثبت محاسبه می‌شود. روش محاسبات ده‌ساله در راهنمای P/E آمده است. نسخهٔ عمومی فقط سابقهٔ معاملات آمریکا را پوشش می‌دهد.</p>'+
 '<p>نرخ تبدیل ارزش بازار در '+date(db.fxdate)+' برابر با '+fmt(db.fx,4)+' پوند برای هر دلار آمریکا بوده است. بازده سود نقدی از تقسیم مجموع سود نقدی هر سهم در ۳۶۵ روز گذشته، شامل سودهای ویژه، بر آخرین قیمت پایانی به دست می‌آید. بازده جریان نقدی آزاد برابر است با جریان نقدی عملیاتی منهای مخارج سرمایه‌ای در ۱۲ ماه گذشته، تقسیم بر ارزش بازار. افت چهارماهه از بالاترین قیمت پایانی محاسبه می‌شود.</p>'+
 '<p>برای پژوهش شخصی. ارقام مهم را با گزارش‌های شرکت تطبیق دهید. تنظیمات، دیده‌بان و فایل‌های دریافتی روی دستگاه شما می‌مانند. برای به‌روزرسانی داده‌ها با تأمین‌کنندگان و برای بررسی نسخهٔ جدید با گیت‌هاب ارتباط برقرار می‌شود.</p>':
 '<p><b>'+fmt(rows.length,0)+' US-listed tickers</b> with recent prices and estimated market caps above $10 million. Includes international companies and separate share classes. Coverage can be incomplete.</p>'+
 '<p><b>Prices through '+date(db.through)+'.</b> StockLens uses the <button data-provider="prices">Defeat Beta financial database</button> on Hugging Face (<button data-provider="licence">ODC-By</button>), including Yahoo Finance data, and the Nasdaq Trader symbol directory. StockLens calculates candles, financial ratios and screen results locally.</p>'+
 '<p><b>Last built '+date(db.asof)+'.</b> Source dates vary. Market capitalisation uses shares outstanding and the latest available closing price. Monthly and weekly candles use USD trades, provider split adjustments and no dividend reinvestment. The latest candle can be partial.</p>'+
 '<p><b>Earnings and valuation.</b> Hover over a chart for the reporting period and timing. Dates may be estimated. P/E requires positive earnings. Open the P/E guide for the ten-year calculation. The public download covers US trading history only.</p>'+
 '<p>£ market caps use £'+fmt(db.fx,4)+' per US dollar on '+date(db.fxdate)+'. Dividend Yield uses the past 365 days of distributions per share, including special dividends, divided by the latest closing price. Free Cash Flow Yield divides trailing 12-month operating cash flow less capital spending by market capitalisation. The four-month decline is measured from the highest closing price.</p>'+
 '<p>For personal research. Check significant figures against issuer filings. The desktop app keeps your screen, watchlist and downloads on this device. Data updates contact providers directly. App version checks contact GitHub.</p>';
 $('details').onclick=e=>{if(e.target.dataset.provider)send('link',{kind:e.target.dataset.provider})};
 $('sort').value=sort;
}
function matches(r,f){
 if(f.omit?.includes(r.t))return false;
 if(f.domestic&&r.country!=='United States'||f.exclude&&r.sec==='Technology'||f.sector&&r.sec!==f.sector||f.industry&&r.ind!==f.industry)return false;
 for(const k of Object.keys(limits)){
  let [a,b]=f[k]||[];if(a==null&&b==null)continue;
  let v=k==='cap'?r.cap*factor(f)/f.unit:r[k];
  if(v==null||(a!=null&&(k==='cap'?v<=a:v<a))||(b!=null&&v>b))return false;
 }
 return true;
}
function filtered(f){
 let q=$('query').value.toLowerCase().trim().replace(/^(\w+)\.(\w)$/,'$1-$2');
 return rows.filter(r=>(!q||r.key.includes(q))&&(!watch||favourites.has(r.t))&&matches(r,f));
}
function run(keep=false,restoreChart=false){
 let q=$('query').value.toLowerCase().trim().replace(/^(\w+)\.(\w)$/,'$1-$2');
 list=filtered(filter);
 const rank=r=>r.t.toLowerCase()===q?0:r.t.toLowerCase().startsWith(q)?1:2;
 list.sort((a,b)=>{
  if(q&&rank(a)!==rank(b))return rank(a)-rank(b);
  if(a[sort]==null||b[sort]==null)return (a[sort]==null)-(b[sort]==null);
  return direction*(sort==='t'?a.t.localeCompare(b.t):a[sort]-b[sort]);
 });
 renderCount();
 $('clear').textContent=q?'×':'/';
 $('watch').classList.toggle('on',watch);
 $('watch').setAttribute('aria-pressed',String(watch));
 $('space').style.height=(list.length*rowSize)+'px';
 $('list').hidden=!list.length;$('empty').hidden=!!list.length;

 let [min,max]=filter.cap||[],floor=min*filter.unit;
 let quick=max!=null?'custom':filter.cur==='GBP'?(floor===10000?'gbp':'custom'):floor<=10?'all':[1000,10000,50000].includes(floor)?String(floor):'custom';
 $('quick').value=quick;$('quick').dataset.saved=quick;
 let num=Number(!!filter.omit?.length)+Number(filter.exclude)+Number(filter.domestic)+Number(!!filter.sector)+Number(!!filter.industry)+Number(quick==='custom')+Object.keys(limits).filter(k=>k!=='cap'&&filter[k]?.some(x=>x!=null)).length;
 $('filters').classList.toggle('on',!!num);$('active').textContent=num||'';
 viewHeaders();
 let pos=keep?list.findIndex(r=>r.t===ticker):0;
 if(!keep||pos<0)$('list').scrollTop=0;
 const outside=restoreChart&&pos<0?rows.find(r=>r.t===ticker):undefined;
 pick(list.length?Math.max(0,pos):-1,true,outside);
}
function renderCount(){
 $('count').textContent=fmt(list.length,0);
 const issuers=fmt(new Set(list.map(x=>x.cik||x.t)).size,0);
 $('count').title=isPersian()?'تعداد نمادها · '+issuers+' ناشر مجزا بر اساس شناسه‌های موجود':'Tickers · '+issuers+' distinct issuers by available identifiers';
 $('empty').querySelector('span').textContent=tr(watch?'Star a company or turn off watchlist mode.':'Try a different ticker or filter.');
}
function renderList(){
 const start=Math.max(0,Math.floor($('list').scrollTop/rowSize)-3);
 $('virtual').style.transform='translateY('+(start*rowSize)+'px)';
 $('virtual').innerHTML=list.slice(start,start+Math.ceil($('list').clientHeight/rowSize)+7).map((r,j)=>{
 let st=favourites.has(r.t);
 return '<button class="row '+(r===active?'selected':'')+'" data-i="'+(j+start)+'" title="'+esc(r.n)+'"><span class="label"><span class="sstar '+(st?'on':'')+'" title="'+tr('Toggle watchlist')+'"><svg class="icon star" aria-hidden="true"><use href="#ico-star"/></svg></span><div><b>'+esc(r.t)+'</b><small>'+esc(r.n)+'</small></div></span>'+rowValues(r)+'</button>';
 }).join('');
}
function setText(id,txt,cls=''){$(id).textContent=txt;$(id).className=cls}
function renderPosition(i){
 const outside=!!list[i]&&active!==list[i];
 $('position').hidden=outside;
 $('resumeList').hidden=!outside;
 if(outside)$('resumeList').textContent=tr('Back to')+' '+list[i].t;
 $('position').textContent=i<0?tr('No results'):fmt(i+1,0)+' '+tr('of')+' '+fmt(list.length,0);
}
function pick(i,focus=false,stock=list[i]){
 idx=i; active=stock;
 renderPosition(i);
 $('prev').disabled=i<=0;$('next').disabled=i<0||i>=list.length-1;
 if(focus&&i>=0){
  let el=$('list'),top=i*rowSize;
  if(top<el.scrollTop||top+rowSize>el.scrollTop+el.clientHeight)el.scrollTop=top-Math.floor(el.clientHeight/rowSize/2)*rowSize;
 }
 renderList();
 $('fav').disabled=$('go').disabled=$('financials').disabled=$('peHow').disabled=!active;
 if(!active){
  serial++;clearTimeout(chartId);clearBars();for(let id of ['ticker','name','price','delta','bio','peCurrent','peAvg','peMedian','peDiff','context','metrics','companyInfo','ohlc','period','ret','dates'])$(id).textContent='';
  $('notice').textContent=tr('No matching companies. Adjust the filters to see a chart.');$('notice').hidden=false;return;
 }
 ticker=active.t;
 renderCompany(active);
 loadBars();save();
}
function ltr(text){return isPersian()?'\u2066'+text+'\u2069':text}
function renderCompany(r){
 setText('ticker',ticker);setText('name',r.n);$('name').title=r.n;
 $('context').innerHTML=(r.ex?'<b>'+esc(r.ex)+'</b>':'')+esc([tr(r.sec),tr(r.ind),r.date!==db.through?tr('Last trade')+' '+date(r.date):''].filter(Boolean).join('   ·   '));
 setText('price','$'+price(r.price));
 setText('delta',r.prev?(r.price>=r.prev?'+':'')+fmt(r.price-r.prev,r.price<1?4:2)+'  ('+sign(r.change)+(isPersian()?')  یک روز':')  1D'):'—',tone(r.change));
 star();valuationHeader(r);
 const percent=value=>value==null?'—':fmt(value)+'%';
 const capSource=isPersian()&&r.capsrc?.startsWith('Close × shares on ')?'قیمت پایانی × تعداد سهام در '+date(r.capsrc.slice(-10)):tr(r.capsrc);
 const metrics=[
  ['Market cap',cap(r),capSource],
  [/annual/i.test(r.peSrc)?'EPS · Annual':'EPS · TTM',r.eps==null?'—':'$'+fmt(r.eps),/annual/i.test(r.peSrc)?'Latest available annual earnings per share':'Earnings per share, trailing 12 months'],
  ['Employees',fmt(r.emp,0)],
  ['Dividend Yield',percent(r.div),'Distributions per share over the past 365 days, including special dividends, divided by the latest closing price'],
  ['Free Cash Flow Yield',percent(r.fcfYield),'Operating cash flow less capital spending over the trailing 12 months, divided by market capitalisation'],
  ['4M decline',percent(r.draw),'Below the highest closing price in four months']
 ];
 $('metrics').innerHTML=metrics.map(([name,v,tip])=>'<div class="metric" title="'+esc(tr(tip||name))+'">'+esc(tr(name))+'<strong>'+esc(v)+'</strong></div>').join('');
 setText('companyInfo',[tr(r.country),tr('52W')+'  '+ltr('$'+price(r.lo)+' – $'+price(r.hi)),r.perf!=null?tr('10Y to date')+'  '+ltr(sign(r.perf)):'',r.sales!=null?tr('Sales')+'  '+ltr('$'+short(r.sales*1e6)):'',r.margin!=null?tr('Margin')+'  '+ltr(fmt(r.margin,1)+'%'):''].filter(Boolean).join('    ·    '));
 $('companyInfo').title=$('companyInfo').textContent+'  ·  '+capSource+(r.rep?'  ·  '+tr('Accounts through')+' '+r.rep:'');
}
function star(){const on=favourites.has(ticker);$('fav').classList.toggle('on',on);$('fav').setAttribute('aria-pressed',String(on));$('fav').title=tr(on?'Remove from watchlist (F)':'Add to watchlist (F)')}
function toggle(t){if(!t)return;favourites.has(t)?favourites.delete(t):favourites.add(t);if(watch)run(true,active!==list[idx]);else{star();renderList()}save()}
function clearBars(){
 home=null;allBars=bars=[];$('historyTools').hidden=true;
 $('ret').title='';clearCharts();
}
function historyMode(include){
 extended=include;
 bars=home&&!extended?allBars.filter(b=>!b[13]):allBars;
 for(const id of ['extended','usOnly']){
  const on=(id==='extended')===extended;
  $(id).classList.toggle('on',on);$(id).setAttribute('aria-pressed',String(on));
 }
 $('notice').hidden=bars.length>0;
 if(!bars.length)$('notice').textContent=tr('No valid candles available');
 syncTools();resetRange();
}
function receiveBars(value){
 allBars=value.data;
 home=allBars[0]?.[13]?value.home:null;
 $('historyTools').hidden=!home;
 renderHistory();
 historyMode(extended);
}
function renderHistory(){
 if(home){
  const factor=Number(home.ratio).toLocaleString('en-US',{maximumSignificantDigits:8});
  const fx=home.currency==='USD'?'USD':home.currency+' → USD';
  $('homeLabel').textContent=home.symbol+' · '+fx+' · ×'+factor;
  $('historyHow').title=isPersian()?'بازسازی قیمت‌ها با استفاده از '+home.symbol+' · قیمت‌های آمریکا از '+date(home.firstUS)+' · برای جزئیات کلیک کنید':'Reconstructed prices from '+home.symbol+' · US prices from '+date(home.firstUS)+' · Click for details';
  $('homePeriod').textContent=home.symbol+' · '+date(home.first)+' – '+date(home.through);
  $('homeMethod').textContent=isPersian()?'هر سهم '+ticker+' در آمریکا معادل '+factor+' واحد از نماد '+home.symbol+' در بازار اصلی است. استاک‌لنز این نسبت را برای قیمت‌های روزانهٔ '+(home.currency==='USD'?'دلاری':'تبدیل‌شده از '+home.currency+' به دلار آمریکا با نرخ‌های تاریخی ارز')+' اعمال می‌کند. قیمت‌های بازار آمریکا از '+date(home.firstUS)+' در دسترس‌اند.':'StockLens uses '+factor+' local '+(Number(home.ratio)===1?'unit':'units')+' of '+home.symbol+' for each US-listed '+ticker+' security. It applies this ratio to daily prices'+(home.currency==='USD'?' in USD':' converted from '+home.currency+' to USD at historical exchange rates')+'. US prices in StockLens begin on '+date(home.firstUS)+'.';
  if(home.note)$('homeMethod').textContent+=' '+home.note;
  $('homeSource').textContent=home.source?tr('Source')+' · '+home.source:'';
 }
}
$('extended').onclick=()=>historyMode(true);
$('usOnly').onclick=()=>historyMode(false);
$('historyHow').onclick=()=>$('historyInfo').showModal();
function loadBars(){
 if(!active)return;
 const id=++serial;clearTimeout(chartId);clearBars();
 $('notice').textContent=tr('Loading')+' '+ticker+'…';$('notice').hidden=false;
 for(let field of ['period','ret','ohlc','dates'])$(field).textContent='';
 chartId=setTimeout(()=>send('chart',{t:ticker,step:interval,id}),22);
}
function syncTools(){
 for(let id of ['interval','range'])for(let btn of $(id).children)btn.classList.toggle('on',btn.dataset.v===String(id==='interval'?interval:years));
 $('log').classList.toggle('on',logPrice);
}
const spans={M:10,W:5,D:1};
function step(v){if(!active||interval===v)return;spans[interval]=years;interval=v;years=spans[v];syncTools();loadBars();save()}
function chooseRange(v){years=v;syncTools();resetRange();save()}
function move(n){if(list.length)pick(Math.max(0,Math.min(list.length-1,idx+n)),true)}
function reset(){watch=false;$('query').value='';filter={...defaults(),cap:[10,null],unit:1};sort='cap';direction=-1;$('sort').value=sort;run(true);save()}
function fillForm(f){
 $('omit').value=(f.omit||[]).join(', ');
 $('sector').value=f.sector;industries();$('industry').value=f.industry;
 for(let k of ['cur','unit'])$(k).value=f[k];
 for(let k of ['domestic','exclude'])$(k).checked=!!f[k];
 for(let k of Object.keys(limits))for(let i of [0,1])$(k+i).value=f[k]?.[i]??'';
 preview();
}
function industries(){$('industry').innerHTML=options(rows.filter(r=>!$('sector').value||r.sec===$('sector').value).map(r=>r.ind),'All industries')}
function readForm(){
 let f={cur:$('cur').value,unit:+$('unit').value,sector:$('sector').value,industry:$('industry').value,domestic:$('domestic').checked,exclude:$('exclude').checked};
 f.omit=[...new Set($('omit').value.toUpperCase().split(/[\s,،]+/).filter(Boolean).map(t=>t.replace(/^(\w+)\.(\w)$/,'$1-$2')))];
 for(let k of Object.keys(limits))f[k]=[0,1].map(i=>$(k+i).value===''?null:+$(k+i).value);
 return f;
}
function preview(){
 let f=readForm();
 const count=filtered(f).length;
 $('apply').textContent=isPersian()?'نمایش '+fmt(count,0)+' نماد':'Show '+fmt(count,0)+(count===1?' ticker':' tickers');
 $('note').textContent=isPersian()?'برای یافتن سهم‌هایی که P/E آن‌ها حداقل ۲۵٪ زیر میانهٔ ده‌ساله است، عدد ۲۵ را در حداقل «زیر میانهٔ ۱۰ ساله» وارد کنید. برای استفاده از میانه به‌تنهایی، میانگین را خالی بگذارید. فیلترهای فعال موارد فاقد داده را حذف می‌کنند. فقط حداقل ارزش بازار از بازه خارج است. هر پوند برابر با '+fmt(1/db.fx,4)+' دلار است.':'Enter 25 under Below 10Y median P/E to find stocks at least 25% below their median. Leave the average blank to use only the median. Active limits exclude missing data. Only the cap minimum is exclusive. £1 = $'+fmt(1/db.fx,4)+'.';
}
function showFilters(){fillForm(filter);$('panel').showModal()}
function localiseForm(){
 $('bounds').innerHTML=Object.entries(limits).map(([k,v])=>'<div class="bound"><label for="'+k+'0">'+tr(v)+'</label>'+['Min','Max'].map(tr).map((m,i)=>'<input type="number" step="any" aria-label="'+tr(v)+' '+m+'" placeholder="'+m+'" id="'+k+i+'">').join('')+'</div>').join('');
 $('sort').innerHTML=Object.entries(order).map(([k,v])=>'<option value="'+k+'">'+tr('Sort')+' · '+tr(v)+'</option>').join('');
}
localiseForm();
$('panel').onclose=()=>{$('quick').value=$('quick').dataset.saved};$('filters').onclick=showFilters;$('sector').oninput=industries;$('form').oninput=preview;
$('form').onsubmit=e=>{e.preventDefault();filter=readForm();$('panel').close();run(true);save()};
$('resetForm').onclick=()=>fillForm({...defaults(),cap:[10,null],unit:1});
$('quick').onchange=e=>{
 let v=e.target.value;
 if(v==='custom'){showFilters();return}
 filter.cur=v==='gbp'?'GBP':'USD';filter.unit=v==='all'?1:1000;
 filter.cap=[v==='all'||v==='gbp'?10:Number(v)/1000,null];run(true);save();$('quick').blur();
};
const sortDirection=k=>['t','pe','peAvg','peMedian'].includes(k)?1:-1;
$('sort').onchange=e=>{sort=e.target.value;direction=sortDirection(sort);run();save();$('sort').blur()};
document.querySelectorAll('.head button').forEach(b=>b.onclick=()=>{direction=sort===b.dataset.k?-direction:sortDirection(b.dataset.k);sort=b.dataset.k;$('sort').value=sort;run();save()});
$('query').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>run(!$('query').value),70)};
$('clear').onclick=()=>{$('query').value='';run(true);$('query').focus()};
$('reset').onclick=$('clearFilters').onclick=reset;
$('watch').onclick=()=>{watch=!watch;run(true)};
$('fav').onclick=()=>toggle(ticker);
$('list').onscroll=renderList;
$('virtual').onclick=e=>{let b=e.target.closest('.row');if(!b)return;let i=+b.dataset.i;if(e.target.closest('.sstar'))toggle(list[i].t);else pick(i)};
$('next').onclick=()=>move(1);$('prev').onclick=()=>move(-1);
$('interval').onclick=e=>{if(e.target.dataset.v)step(e.target.dataset.v)};
$('range').onclick=e=>{if(e.target.dataset.v)chooseRange(+e.target.dataset.v)};
$('expand').onclick=()=>{const full=document.querySelector('main').classList.toggle('full');$('expand').title=tr(full?'Restore screener (E)':'Expand chart (E)');$('expand').setAttribute('aria-label',$('expand').title);requestAnimationFrame(renderList)};
$('log').onclick=()=>{logPrice=!logPrice;syncTools();paint();save()};
$('info').onclick=()=>$('about').showModal();$('go').onclick=()=>send('link',{kind:'finviz',t:ticker});
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('[data-link]').forEach(b=>b.onclick=()=>send('link',{kind:b.dataset.link}));
$('update').onclick=()=>$('confirm').showModal();
$('download').onclick=()=>{$('confirm').close();$('update').disabled=true;send('refresh')};

// Search all downloaded listings independently of the filtered sidebar.
const lookup=$('lookup'),lookupList=$('lookupList');
let suggestions=[],highlight=-1;
if(/Mac/.test(navigator.platform))$('lookupKey').textContent='⌘ K';
function closeLookup(){
 suggestions=[];highlight=-1;
 $('lookupMenu').hidden=true;
 lookup.setAttribute('aria-expanded','false');
 lookup.removeAttribute('aria-activedescendant');
}
function highlightStock(i){
 if(!suggestions.length)return;
 highlight=(i+suggestions.length)%suggestions.length;
 Array.from(lookupList.children).forEach((item,n)=>item.setAttribute('aria-selected',String(n===highlight)));
 const item=lookupList.children[highlight];
 lookup.setAttribute('aria-activedescendant',item.id);
 item.scrollIntoView({block:'nearest'});
}
function searchLibrary(){
 const q=lookup.value.toLowerCase().trim().replace(/\s+/g,' ').replace(/^(\w+)\.(\w)$/,'$1-$2');
 closeLookup();
 if(!q||!db)return;
 const ranked=[[],[],[],[],[]];
 for(const r of rows.concat(window.ETFs?.rows()||[])){
  if(!r.key.includes(q))continue;
  const t=r.t.toLowerCase(),n=r.n.toLowerCase();
  const rank=t===q?0:n===q?1:t.startsWith(q)?2:n.startsWith(q)?3:4;
  ranked[rank].push(r);
 }
 // Within each rank the library is already ordered by market capitalisation.
 const hits=ranked.flat();
 suggestions=hits.slice(0,8);
 $('lookupStatus').textContent=hits.length?(window.ETFs?.rows().length?tr('Stocks and ETFs'):tr('All stocks'))+' · '+fmt(hits.length,0)+(isPersian()?' نتیجه':hits.length===1?' match':' matches'):tr('No matches in the full library');
 lookupList.innerHTML=suggestions.map((r,i)=>
  '<div role="option" id="stockOption'+i+'" data-i="'+i+'"><b>'+esc(r.t)+'</b><span>'+esc(r.n)+'</span><small>'+esc(r.isFund?'ETF':r.ex)+'</small></div>').join('');
 $('lookupMenu').hidden=false;
 lookup.setAttribute('aria-expanded','true');
 highlightStock(0);
}
function openStock(i){
 const stock=suggestions[i];
 if(!stock)return;
 lookup.value='';closeLookup();lookup.blur();
 if(window.ETFs?.open(stock))return;
 const pos=list.indexOf(stock);
 // Keep the current sidebar position when looking outside its results.
 pick(pos<0?idx:pos,false,stock);
}
lookup.oninput=lookup.onfocus=searchLibrary;
lookup.onblur=closeLookup;
lookup.onkeydown=e=>{
 if(e.isComposing)return;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();highlightStock(highlight+(e.key==='ArrowDown'?1:-1));
 }else if(e.key==='Enter'){
  e.preventDefault();openStock(highlight);
 }else if(e.key==='Escape'){
  e.preventDefault();lookup.value='';lookup.blur();
 }
};
lookupList.onmousedown=e=>e.preventDefault();
lookupList.onclick=e=>{const item=e.target.closest('[role=option]');if(item)openStock(+item.dataset.i)};
$('resumeList').onclick=()=>pick(idx,true);

document.addEventListener('keydown',e=>{
 if(!db||document.querySelector('dialog[open]'))return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();lookup.focus();lookup.select();return}
 if(e.target===lookup||e.metaKey||e.ctrlKey||e.altKey)return;
 if(window.ETFs?.shortcut(e))return;
 let k=e.key.toLowerCase();
 if(e.target===$('query')&&k==='escape'){$('clear').click();$('query').blur();return}
 if(e.target===$('query')&&k==='enter'){$('query').blur();return}
 if(['arrowup','arrowdown'].includes(k)&&e.target.tagName!=='SELECT'){e.preventDefault();move(k==='arrowdown'?1:-1);return}
 if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT')return;
 if(k==='/'){e.preventDefault();$('query').select();$('query').focus()}
 if(k==='f'&&active)toggle(ticker);
 if(k==='e'||(k==='escape'&&document.querySelector('main.full')))$('expand').click();
 if(['m','w','d'].includes(k))step(k.toUpperCase());
});

// App version checks are independent of financial data updates.
const versionDialog=$('appUpdates');
let appUpdateState,updateTimer;
function appUpdateAction(action){send('appUpdates',{action})}
function checkAutomatically(){
 if(appUpdateState?.automatic&&!appUpdateState.checking)appUpdateAction('auto');
}
function displayUpdates(state){
 appUpdateState=state;
 if(!updateTimer){
  setTimeout(checkAutomatically,2500);
  updateTimer=setInterval(checkAutomatically,3600000);
 }
 const {current,latest,available,notify,checking,failed}=state;
 const announcement=isPersian()?'نسخهٔ '+latest+' استاک‌لنز در دسترس است':'StockLens '+latest+' is available';
 $('installedVersion').textContent=tr('Installed version')+' · '+current;
 $('autoUpdates').checked=state.automatic;
 $('updateSaveError').hidden=!state.saveError;
 $('checkAgain').disabled=checking;
 $('checkAgain').textContent=tr(checking?'Checking…':failed?'Try again':'Check again');
 $('releaseLink').hidden=checking||!available;
 $('checkAgain').classList.toggle('primary',$('releaseLink').hidden);
 $('releaseStatus').textContent=tr(checking?'Checking GitHub…':failed?'Couldn’t check for updates':
  available?announcement:'StockLens is up to date');
 $('releaseHelp').textContent=checking?tr('Looking for the latest public release of StockLens.'):
  failed?tr('Check your internet connection or try again later.')+(available?(isPersian()?' در بررسی قبلی نسخهٔ '+latest+' پیدا شد.':' The last check found version '+latest+'.'):''):
  tr(available?'Choose the installer for your computer on GitHub. Close StockLens before installing. Your data and watchlist stay on this device.':
  'Use Update data to refresh prices and financial reports separately.');
 $('checkUpdates').classList.toggle('hasUpdate',notify);
 $('checkUpdates').title=notify?announcement:tr('Check for a new version of StockLens');
 $('newVersion').textContent=available?announcement:'';
 $('updateNotice').hidden=!notify||versionDialog.open;
 window.dispatchEvent(new CustomEvent('app-release',{detail:state}));
}
function checkApp(){
 versionDialog.showModal();
 $('updateNotice').hidden=true;
 if(appUpdateState)displayUpdates({...appUpdateState,checking:true,failed:false});
 appUpdateAction('check');
}
$('checkUpdates').onclick=checkApp;
$('checkAgain').onclick=()=>appUpdateAction('check');
$('releaseLink').onclick=()=>send('link',{kind:'release'});
$('autoUpdates').onchange=e=>appUpdateAction(e.target.checked?'enable':'disable');
$('dismissUpdate').onclick=()=>appUpdateAction('dismiss');
$('showUpdate').onclick=()=>{versionDialog.showModal();$('updateNotice').hidden=true};

// Refresh the interface without a reload, a new price request or a change to chart zoom.
window.addEventListener('stocklens-language',()=>{
 localiseForm();
 if(appUpdateState)displayUpdates(appUpdateState);
 if(!db)return;
 renderDirectory();renderCount();renderPosition(idx);renderList();
 applyTheme();viewHeaders();
 if(active){
  renderCompany(active);renderHistory();
  if(!bars.length)$('notice').textContent=allBars.length?tr('No valid candles available'):tr('Loading')+' '+ticker+'…';
 }else $('notice').textContent=tr('No matching companies. Adjust the filters to see a chart.');
 if(!$('lookupMenu').hidden)searchLibrary();
 if(document.querySelector('main.full'))$('expand').title=tr('Restore screener (E)');
});
window.deliver=(event,value)=>{
 if(event.startsWith('etf')){window.ETFs?.receive(event,value);return}
 if(event==='language'){setLanguage(value);return}
 if(event==='appUpdates'){displayUpdates(value);return}
 if(event==='welcome'){showWelcome(value);return}
 if(event==='init'||event==='updated'){
  finishSetup();$('update').disabled=false;init(value);
  if(event==='updated')toast((isPersian()?'داده‌ها آماده‌اند · '+fmt(value.rows.length,0)+' نماد · قیمت‌ها تا ':'Library ready · '+fmt(value.rows.length,0)+' tickers · Prices through ')+date(value.through),6000);
 }
 if(event==='financials')showAccounts(value);
 if(event==='bars'&&value.id===serial)receiveBars(value);
 if(['failed','progress','cancelled'].includes(event))downloadStatus(event,value);
 if(event==='message')toast(dataMessage(value),6500);
};
