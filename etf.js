'use strict';

// The stock page stays mounted so that switching libraries preserves the chart and filters.
(()=>{
 const L=(en,fa)=>isPersian()?fa:en;
 const html=(tag,text,cls='')=>'<'+tag+' class="'+cls+'">'+esc(text)+'</'+tag+'>';
 const main=document.querySelector('main'), stocks=main.querySelector('.workspace'), stockPanel=main.querySelector('aside');
 const modes=['stocks','etfs','all'];
 const modeTitle=m=>({stocks:L('Stocks','سهام'),etfs:L('ETFs','صندوق‌ها'),all:L('All','همه')})[m];
 const stockFor=t=>t&&rows.find(r=>r.t===t||r.t===t.replace('.','-'));
 const category=v=>({
  Equity:L('Equity','سهامی'),Bond:L('Bond','اوراق قرضه'),Commodity:L('Commodity','کالایی'),
  'Real estate':L('Real estate','املاک'),Currency:L('Currency','ارزی'),Crypto:L('Crypto','رمزارز'),
  'Multi-asset':L('Multi-asset','چنددارایی'),Other:L('Other','سایر')
 }[v]||tr(v));
 const todayAge=r=>r.inception&&(r.date||r.asof)?(Date.parse(r.date||r.asof)-Date.parse(r.inception))/31557600000:null;
 const units={
  percent:v=>fmt(v)+'%', multiple:v=>fmt(v)+'×', signed:sign, dollars:v=>'$'+price(v),
  count:v=>fmt(v,0), millions:v=>'$'+short(v*1e6), years:v=>fmt(v,1)+' '+L('yrs','سال')
 };
 const metrics={
  price:['Price','قیمت','dollars'],change:['Day','روزانه','signed'],aum:['Assets (AUM)','دارایی صندوق','millions'],
  expense:['Expense ratio','نسبت هزینه','percent'],div:['Distribution yield','بازده پرداختی','percent'],
  cagr1:['1Y return','بازده یک‌ساله','signed'],cagr3:['3Y CAGR','رشد سالانهٔ ۳ساله','signed'],cagr5:['5Y CAGR','رشد سالانهٔ ۵ساله','signed'],
  cagr10:['10Y CAGR','رشد سالانهٔ ۱۰ساله','signed'],cagr20:['20Y CAGR','رشد سالانهٔ ۲۰ساله','signed'],
  divGrowth5:['5Y distribution growth','رشد ۵سالهٔ پرداختی','signed'],divGrowth10:['10Y distribution growth','رشد ۱۰سالهٔ پرداختی','signed'],
  pe:['Portfolio P/E','P/E سبد','multiple'],pb:['Portfolio P/B','P/B سبد','multiple'],
  peAvg:['10Y mean P/E','میانگین ۱۰سالهٔ P/E','multiple'],peMedian:['10Y median P/E','میانهٔ ۱۰سالهٔ P/E','multiple'],
  discount:['Below mean P/E','زیر میانگین P/E','signed'],medianDiscount:['Below median P/E','زیر میانهٔ P/E','signed'],
  draw3:['3M decline','افت ۳ماهه','percent'],draw4:['4M decline','افت ۴ماهه','percent'],draw:['Current drawdown','افت از اوج','percent'],
  maxDraw:['Max drawdown','بیشترین افت','percent'],beta:['Beta','بتا'],volatility:['Volatility','نوسان','percent'],
  holdingsCount:['Holdings','تعداد دارایی‌ها','count'],top10:['Top 10 weight','سهم ۱۰ دارایی اول','percent'],
  tech:['Technology weight','سهم فناوری','percent'],ai:['AI exposure','سهم هوش مصنوعی','percent'],
  age:['Fund age','عمر صندوق','years'],duration:['Duration','دیرش','years'],secYield:['30-day SEC yield','بازده ۳۰روزهٔ SEC','percent'],
  ytm:['Yield to maturity','بازده تا سررسید','percent'],volume:['Volume','حجم','count']
 };
 const label=k=>k==='t'?L('Ticker','نماد'):L(...metrics[k]);
 const value=(r,k)=>!Number.isFinite(r?.[k])?'—':(units[metrics[k]?.[2]]||fmt)(r[k]);
 const bare=(v,n=2)=>Number.isFinite(v)?fmt(v,n)+'%':'—';
 const titles={
  segment:['Fund focus','حوزهٔ سرمایه‌گذاری'],issuer:['Issuer','ناشر'],category:['Asset class','نوع دارایی'],sector:['Sector','بخش'],country:['Country / region','کشور یا منطقه'],
  benchmark:['Benchmark','شاخص مبنا'],inception:['Inception','تاریخ تأسیس'],active:['Management','مدیریت'],
  frequency:['Distribution frequency','تناوب پرداخت'],maturity:['Maturity band','بازهٔ سررسید'],credit:['Credit quality','کیفیت اعتباری'],ex:['Exchange','بورس']
 };
 const nameOf=k=>titles[k]?L(...titles[k]):label(k);
 const groups={
  overview:['issuer','category','segment','active','benchmark','inception','age','ex','country','sector','aum','expense','holdingsCount','top10','tech','ai'],
  income:['div','frequency','divGrowth5','divGrowth10','secYield','duration','maturity','ytm','credit'],
  performance:['cagr1','cagr3','cagr5','cagr10','cagr20','draw3','draw4','draw','maxDraw','beta','volatility','volume'],
  valuation:['pe','pb','peAvg','peMedian','discount','medianDiscount']
 };
 const groupTitle=g=>({overview:L('Fund overview','مشخصات صندوق'),income:L('Income','درآمد'),performance:L('Returns & risk','بازده و ریسک'),valuation:L('Portfolio valuation','ارزش‌گذاری سبد')})[g];
 const numbers=Object.keys(metrics);
 const selectKeys=['category','issuer','sector','country','active','segment'];
 const starText=on=>on?'★':'☆';
 const fresh=()=>({mode:'stocks',ticker:'',filter:{},watchlist:[],sort:'aum',direction:-1});
 addTranslations({
  'Stocks and ETFs':'سهام و صندوق‌ها',
  'Treasury':'خزانه‌داری','Agency':'نهادهای دولتی','Corporate':'شرکتی','Foreign government':'دولت‌های خارجی',
  'Municipal':'شهرداری','Securitized':'اوراق بهادارسازی‌شده','Cash & repo':'نقد و بازخرید','Derivatives':'مشتقات',
  'Unspecified':'نامشخص','<1 Y':'کمتر از یک سال','1–3 Y':'۱ تا ۳ سال','3–5 Y':'۳ تا ۵ سال','5–10 Y':'۵ تا ۱۰ سال',
  '10–20 Y':'۱۰ تا ۲۰ سال','>20 Y':'بیش از ۲۰ سال','monthly':'ماهانه','quarterly':'فصلی',
  'annually':'سالانه','weekly':'هفتگی','semiannual':'شش‌ماهه','semiannually':'شش‌ماهه','annual':'سالانه',
  'Global':'جهانی','Developed markets':'بازارهای توسعه‌یافته','Emerging markets':'بازارهای نوظهور'
 });
 let prefs=fresh(), loaded=false, universe=[], snapshot={}, mode='stocks',selected=null,selectedData=null,selectedFund=null;
 let sortKey='aum', dir=-1,allKey='t',allDir=1, watchOnly=false, filteredRows=[], tableView='prices', status={}, loading=false, token=0;
 let downloadMode='basic',pausing=false;
 let sequence=0, cache=new Map(), queries={etfs:'',all:''};
 const waiting=new Map();
 let lastSave='';
 function saveState(){
  if(!loaded)return;
  const pref={...prefs,mode,sort:sortKey,direction:dir};
  const encoded=JSON.stringify(pref);
  if(encoded!==lastSave)send('etfSave',{pref});
  lastSave=encoded;
 }
 const messageFor=(r,type='text')=>isPersian()&&r[type+'Fa']?r[type+'Fa']:r[type]||'';
 function details(ticker,step='M',refresh=false){
  if(refresh)for(const key of cache.keys())if(key.startsWith(ticker+':'))cache.delete(key);
  const key=ticker+':'+step;
  if(cache.has(key))return cache.get(key);
  const promise=new Promise((resolve,reject)=>{
   const id=++sequence;
   const timeout=setTimeout(()=>{if(waiting.delete(id)){cache.delete(key);reject(new Error('Timed out'))}},75000);
   waiting.set(id,{ticker,key,resolve,reject,timeout});
   send('etfChart',{id,tickers:[ticker],step,refresh});
  });
  cache.set(key,promise);
  if(cache.size>14)cache.delete(cache.keys().next().value);
  return promise;
 }
 function receive(event,data){
  if(event==='etfChart'||(event==='etfError'&&data.id!=null)){
   const req=waiting.get(data.id);if(!req)return;
   clearTimeout(req.timeout);waiting.delete(data.id);
   const item=data.series?.[req.ticker];
   if(item){
    const r=universe.find(row=>row.t===req.ticker);
    if(r&&item.row){
     Object.assign(r,item.row);
     r.age=todayAge(r);
     renderRows();
    }
    if(item.unavailable)cache.delete(req.key);
    req.resolve(item);
   }
   else{cache.delete(req.key);req.reject(new Error('No data'))}
   return;
  }
  if(event==='etfProgress'){
   if(!loading){
    loading=true;
    $('update').disabled=true;
    if($('fundDownload').open)renderSync();
   }
   status=data;
   updateProgress();
   return;
  }
  if(event==='etfError'){
   status=data;
   if('pending' in data)snapshot.pending=data.pending;
   if(snapshot.pending)downloadMode=snapshot.pending.mode;
   if(loading)$('update').disabled=false;
   loading=pausing=false;
   refreshHeader();
   if($('fundDownload').open)renderSync();
   else toast(messageFor(data));
   return;
  }
  if(event!=='etfInit')return;
  const completed=loading;
  if(completed)$('update').disabled=false;
  loading=pausing=false;status={};snapshot=data;
  if(data.pending)downloadMode=data.pending.mode;
  cache.clear();
  for(const r of waiting.values()){clearTimeout(r.timeout);r.reject(new Error('Refreshed'))}
  waiting.clear();
  universe=(data.rows||[]).map(r=>({...r,isFund:true,key:(r.t+' '+r.n).toLowerCase(),age:r.age??todayAge(r)}));
  if(!loaded){
   prefs={...fresh(),...data.pref};
   if(!prefs.filter||typeof prefs.filter!=='object')prefs.filter={};
   if(!Array.isArray(prefs.watchlist))prefs.watchlist=[];
   sortKey=numbers.includes(prefs.sort)||prefs.sort==='t'?prefs.sort:'aum';
   dir=prefs.direction===1?1:-1;
   mode=modes.includes(prefs.mode)?prefs.mode:'stocks';
   lastSave=JSON.stringify(prefs);
  }
  loaded=true;
  selectedFund=universe.find(r=>r.t===prefs.ticker);
  if($('fundDownload').open){
   if(data.pending||data.warning)renderSync();
   else $('fundDownload').close();
  }
  if($('fundDetails').open)$('fundDetails').close();
  switchMode(mode,mode==='all'&&selected&&!selected.isFund?stockFor(selected.t):selectedFund);
  if(completed){
   const result=data.pending?L('ETF download paused','دریافت صندوق‌ها متوقف شد'):L('ETF library updated','داده‌های صندوق‌ها به‌روز شد');
   toast(result+(universe.length?' · '+coverage():'')+(data.warning?' · '+messageFor(data,'warning'):''),7500);
  }
 }
 document.querySelector('.market').insertAdjacentHTML('afterend','<div id="marketMode" role="group"></div>');
 main.insertAdjacentHTML('beforeend',`
 <section id="fundSpace" hidden>
  <div id="fundEmpty" hidden></div>
  <div id="fundIdentity"></div>
  <div id="fundCharts"></div>
  <div id="fundNumbers"></div>
  <div id="fundFoot"></div>
 </section>
 <aside id="fundPanel" hidden>
  <div class="fControls">
   <div class="fFlex"><h3 id="fTitle"></h3><span id="fCount"></span><div class="spacer"></div><button id="fWatch"></button><button id="fFilters"></button></div>
   <div class="fSearch"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="8.4" cy="8.4" r="5.7"/><path d="M12.7 12.7 17 17"/></svg><input id="fQuery" maxlength="100" autocomplete="off"><button id="fClear">/</button></div>
   <div class="fFlex"><select id="fScope"></select><select id="fSort"></select></div>
   <div id="fViews"></div>
  </div>
  <div class="fLine" id="fHead"></div>
  <div id="fScroll" tabindex="0"><div id="fHeight"></div><div id="fRows"></div></div>
  <div id="fNone" hidden></div>
  <div id="fNav" class="fFlex"></div>
  <div id="fData" class="fFlex"></div>
 </aside>`);
 document.body.insertAdjacentHTML('beforeend','<dialog id="fundFilter"></dialog><dialog id="fundDetails"></dialog><dialog id="fundDownload"></dialog>');
 const closeBtn=()=>'<button class="fClose" type="button" data-fclose aria-label="'+tr('Close')+'">×</button>';
 const titleBar=text=>'<div class="fFlex fModal"><h3>'+esc(text)+'</h3><div class="spacer"></div>'+closeBtn()+'</div>';
 for(const dlg of ['fundDownload','fundDetails','fundFilter'])$(dlg).addEventListener('click',e=>{if(e.target.closest('[data-fclose]'))$(dlg).close()});
 function drawMode(){
  $('marketMode').setAttribute('aria-label',L('Browse investments','مرور بازار'));
  $('marketMode').innerHTML=modes.map(k=>'<button data-mode="'+k+'" aria-pressed="'+(mode===k)+'">'+modeTitle(k)+'</button>').join('');
  const search=universe.length?L('Find a stock or ETF','جست‌وجوی سهم یا صندوق'):tr('Find ticker or company');
  lookup.placeholder=search;lookup.setAttribute('aria-label',search);
  $('lookupList').setAttribute('aria-label',universe.length?tr('Stocks and ETFs'):tr('All stocks'));
 }
 function switchMode(next,requested){
  if(!modes.includes(next))return;
  if(mode!=='stocks')queries[mode]=$('fQuery').value;
  if(mode!==next)watchOnly=false;
  mode=next;
  const basic=next==='stocks';
  main.classList.remove('full');
  $('fundPanel').hidden=basic||(mode==='etfs'&&!universe.length);
  stockPanel.hidden=!basic;
  main.classList.toggle('fundPrompt',mode==='etfs'&&!universe.length);
  drawMode();refreshHeader();
  if(basic){
   ++token;
   $('fundSpace').hidden=true;stocks.hidden=false;
   if(requested)openStockChart(requested);
   requestAnimationFrame(renderList);
  }else{
   $('fQuery').value=queries[mode];
   renderControls();runFilter(requested||(mode==='etfs'?selectedFund:selected));
  }
  saveState();
 }
 function openStockChart(row){
  const inList=list.indexOf(row);
  pick(inList<0?idx:inList,inList>=0,row);
 }
 function jumpStock(t){
  const r=stockFor(t);
  if(!r){toast(L('This holding is outside your stock library.','این دارایی در فهرست سهام شما نیست.'));return}
  switchMode('stocks',r);
 }
 function open(row){
  if(!row.isFund&&mode==='stocks')return false;
  switchMode(mode==='all'?'all':row.isFund?'etfs':'stocks',row);
  return true;
 }
 $('marketMode').onclick=e=>{if(e.target.dataset.mode)switchMode(e.target.dataset.mode)};
 function syncLabel(){
  if(pausing)return L('Pausing…','در حال مکث…');
  if(loading)return L('Downloading','در حال دریافت')+(status.percent>=0?' '+Math.round(status.percent)+'%':'…');
  if(snapshot.pending)return L('Resume ETFs','ادامهٔ دریافت');
  return universe.length?L('Update ETFs','به‌روزرسانی صندوق‌ها'):L('Download ETFs','دریافت صندوق‌ها');
 }
 $('update').insertAdjacentHTML('afterend','<button id="fLibraryUpdate" hidden></button>');
 $('fLibraryUpdate').onclick=showSync;
 function syncAvailability(){
  const stockBusy=!loading&&$('update').disabled;
  for(const id of ['fFetch','fSetup','fRefresh','fLibraryUpdate']){
   if($(id))$(id).disabled=stockBusy||(id==='fFetch'&&pausing);
  }
  if($('fReload'))$('fReload').disabled=loading||!selectedData;
 }
 new MutationObserver(syncAvailability).observe($('update'),{attributes:true,attributeFilter:['disabled']});
 function refreshHeader(){
  const funds=mode==='etfs';
  $('info').hidden=$('update').hidden=funds;
  if(db?.through)$('asof').textContent=(mode==='all'?L('Stock data ·','سهام ·'):tr('Prices through'))+' '+date(db.through);
  $('fLibraryUpdate').hidden=!funds;
  $('fLibraryUpdate').textContent=syncLabel();
  $('fData').innerHTML='<button class="fLink" id="fAbout">'+L('ETF data','دادهٔ صندوق‌ها')+(snapshot.date?' · '+esc(date(snapshot.date)):'')+'</button><div class="spacer"></div><button class="fAccent" id="fRefresh">'+syncLabel()+'</button>';
  $('fRefresh').onclick=$('fAbout').onclick=showSync;
  if(funds){
   $('fAbout').textContent='ETFIQ'+(snapshot.through?' · '+date(snapshot.through):'')+' ↗';
   $('fAbout').onclick=()=>send('link',{kind:'etfiq'});
   $('fRefresh').textContent=loading||snapshot.pending?syncLabel():L('Data & sources','داده‌ها و منابع');
   if(!universe.length)emptyPanel();
  }
  syncAvailability();
 }
 function showSync(){
  if(!loading)downloadMode=snapshot.pending?.mode||(universe.length?'update':'basic');
  renderSync();
  if(!$('fundDownload').open)$('fundDownload').showModal();
  $('fundDownload').scrollTop=0;
 }
 function sourceLinks(r={}){
  const stamp=r.asof||snapshot.through||snapshot.date;
  return '<button data-fsource="etfiq" data-t="'+esc(r.t)+'" class="fLink" dir="ltr">ETFIQ (etfiq.com) ↗</button>'+
   (stamp?' · '+esc(date(stamp)):'')+
   ' · <button data-fsource="tiingo" class="fLink" dir="ltr">Data powered by Tiingo.com ↗</button>'+
   ' · <button data-fsource="etfprice" class="fLink" dir="ltr">Kaggle · benjaminpo ↗</button>';
 }
 document.addEventListener('click',e=>{
  const link=e.target.closest('[data-fsource]');
  if(link)send('link',{kind:link.dataset.fsource,t:link.dataset.t||''});
 });
 const planName=key=>({
  basic:L('Basic','پایه'),complete:L('Complete','کامل'),update:L('Update','به‌روزرسانی')
 })[key];
 const tally=(done,total)=>fmt(done,0)+' '+tr('of')+' '+fmt(total,0);
 function coverage(){
  return L('Offline histories','تاریخچه‌های آفلاین')+' · '+tally(universe.filter(r=>r.historyThrough).length,universe.length);
 }
 function progressCounts(task){
  const items=[];
  if(task.total>0)items.push([L('Checked','بررسی‌شده'),tally(task.done||0,task.total)]);
  if(task.saved!=null)items.push([L('Saved histories','تاریخچه‌های ذخیره‌شده'),fmt(task.saved,0)]);
  if(task.failed>0)items.push([L('Missing histories','تاریخچه‌های ناموجود'),fmt(task.failed,0)]);
  return items.map(([k,v])=>'<span>'+k+' <b>'+esc(v)+'</b></span>').join('');
 }
 function downloadOptions(){
  const pending=snapshot.pending;
  const plans=[
   ['basic',L('Directory and 21 popular fund histories. Other funds download as you open them.',
    'فهرست صندوق‌ها و تاریخچهٔ ۲۱ صندوق پرطرفدار. تاریخچهٔ سایر صندوق‌ها هنگام باز کردن آن‌ها دریافت می‌شود.')],
   ['complete',L('Save all available histories and holdings for offline screening. Reserve several hundred MB. You can pause and resume.',
    'همهٔ تاریخچه‌ها و دارایی‌های موجود را برای غربالگری آفلاین ذخیره کنید. چندصد مگابایت فضا نیاز است. امکان مکث و ادامه وجود دارد.')],
   ['update',!universe.length?L('Available after your first download.','پس از نخستین دریافت فعال می‌شود.'):snapshot.complete?
    L('Refresh the entire library, including newly listed funds.','کل کتابخانه را همراه با صندوق‌های تازه‌وارد به‌روز کنید.'):
    L('Refresh the directory, starter funds and histories you’ve saved.','فهرست صندوق‌ها، صندوق‌های اولیه و تاریخچه‌های ذخیره‌شده را به‌روز کنید.')]
  ];
  return (universe.length?'<div class="fLibrarySummary"><b>'+coverage()+'</b>'+
    '<span>'+planName(snapshot.complete?'complete':'basic')+(snapshot.date?' · '+esc(date(snapshot.date)):'')+'</span></div>':'')+
   (pending?'<div class="fPending"><b>'+L('Ready to resume','آمادهٔ ادامه')+' · '+planName(pending.mode)+'</b>'+
    '<div class="fCounts">'+progressCounts(pending)+'</div></div>':'')+
   '<div class="fPlans" role="radiogroup" aria-label="'+L('Download options','گزینه‌های دریافت')+'">'+
   plans.map(([key,description])=>'<label><input type="radio" name="fPlan" value="'+key+'"'+(key===downloadMode?' checked':'')+
    (key==='update'&&!universe.length&&pending?.mode!==key?' disabled':'')+'><span><b>'+planName(key)+'</b>'+description+'</span></label>').join('')+
   '</div><div class="fNote">'+L('Existing histories are kept. Coverage and reporting dates vary by fund.',
    'تاریخچه‌های ذخیره‌شده حفظ می‌شوند. پوشش و تاریخ گزارش‌ها برای هر صندوق متفاوت است.')+'</div>';
 }
 function updateProgress(){
  const text=syncLabel();
  $('fLibraryUpdate').textContent=text;
  if($('fSetup'))$('fSetup').textContent=text;
  if($('fRefresh'))$('fRefresh').textContent=text;
  if(!$('fTransfer'))return;
  const meter=$('fMeter');
  if(status.percent>=0)meter.value=status.percent;
  else meter.removeAttribute('value');
  $('fStage').textContent=planName(status.mode)||planName(downloadMode);
  $('fPercent').textContent=status.percent>=0?Math.round(status.percent)+'%':'';
  $('fTransferText').textContent=pausing?L('Saving progress before pausing…','در حال ذخیرهٔ پیشرفت پیش از مکث…'):
    messageFor(status)||L('Preparing download…','در حال آماده‌سازی دریافت…');
  $('fProgressCounts').innerHTML=progressCounts(status);
 }
 function renderSync(){
  const message=messageFor(status)||messageFor(snapshot,'warning');
  const dialog=$('fundDownload');
  dialog.innerHTML=titleBar(L('ETF data','داده‌های صندوق‌ها'))+
   (loading?'<section id="fTransfer"><div class="fFlex"><b id="fStage"></b><div class="spacer"></div><b id="fPercent" dir="ltr"></b></div>'+
    '<progress id="fMeter" max="100" aria-labelledby="fTransferText"></progress><div id="fTransferText" role="status"></div>'+
    '<div id="fProgressCounts" class="fCounts"></div></section>'+
    '<div class="fNote">'+L('Keep browsing as funds download. Pause before closing StockLens and resume from ETFs.',
     'هنگام دریافت می‌توانید به مرور ادامه دهید. پیش از بستن برنامه، مکث کنید. بعداً از بخش صندوق‌ها دریافت را ادامه دهید.')+'</div>':
    downloadOptions()+(message?'<div class="fWarning" role="status">'+esc(message)+'</div>':''))+
   '<div class="fSource">'+sourceLinks()+'<div>'+
   L('Issuer and vendor data remain subject to their owners’ terms.','داده‌های ناشران و تأمین‌کنندگان تابع شرایط استفادهٔ مالکان آن‌هاست.')+
   ' <button class="fLink" data-fsource="etflicense">'+L('Terms','شرایط استفاده')+' ↗</button></div></div>'+
   '<div class="actions"><button data-fclose>'+L(loading?'Continue browsing':'Close',loading?'ادامهٔ مرور':'بستن')+
    '</button><div class="spacer"></div><button class="primary" id="fFetch"></button></div>';
  const button=$('fFetch');
  const resume=()=>downloadMode===snapshot.pending?.mode;
  const updateAction=()=>{
   button.textContent=loading?(pausing?syncLabel():L('Pause','مکث')):resume()?L('Resume','ادامه'):
    downloadMode==='update'?L('Update ETFs','به‌روزرسانی صندوق‌ها'):L('Start download','شروع دریافت');
  };
  if(loading)updateProgress();
  for(const option of dialog.querySelectorAll('[name=fPlan]')){
   option.onchange=()=>{downloadMode=option.value;updateAction()};
  }
  updateAction();
  button.onclick=()=>{
   if(loading){
    if(pausing)return;
    pausing=true;button.disabled=true;updateAction();updateProgress();send('etfCancel');return;
   }
   if($('update').disabled)return;
   const action=resume()?'resume':downloadMode;
   status={};loading=true;$('update').disabled=true;renderSync();refreshHeader();
   send('etfRefresh',{mode:action});
  };
  syncAvailability();
 }
 function emptyPanel(){
  $('fundSpace').hidden=false;stocks.hidden=true;
  $('fundSpace').classList.add('empty');
  const box=$('fundEmpty');box.hidden=false;
  if(universe.length||mode==='all'){
   box.innerHTML='<h2>'+L('No matches for these filters','نتیجه‌ای با این فیلترها پیدا نشد')+'</h2><button class="fAccent" id="fResetHere">'+tr('Reset filters')+'</button>';
   $('fResetHere').onclick=resetFunds;return;
  }
  const intro=L('Explore exchange-traded funds','بررسی صندوق‌های قابل معامله');
  box.innerHTML='<div class="fSpark" aria-hidden="true"><svg viewBox="0 0 118 56"><path d="M5 51v-9h10v9m8 0V32h10v19m8 0V20h10v31m8 0V30h10v21m8 0V16h10v35m8 0V5h10v46" fill="currentColor" opacity=".26"/><path d="m2 35 25-12 18-12 20 10L95 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></div>'+
   '<h1>'+intro+'</h1><p>'+L('Compare up to five ETFs, explore their holdings and follow returns, distributions and drawdowns over time.','تا پنج صندوق را مقایسه کنید، دارایی‌های آن‌ها را ببینید و تغییرات بازده، پرداختی و افت از اوج را در طول زمان بررسی کنید.')+'</p>'+
   '<button class="fAccent" id="fSetup">'+syncLabel()+'</button>'+
   '<small>'+L('Optional download · Browse offline once saved','دریافت اختیاری · امکان مرور آفلاین پس از ذخیره')+'</small>';
  $('fSetup').onclick=showSync;
 }
 function option(k,v){return '<option value="'+esc(k)+'">'+esc(v)+'</option>'}
 function choices(k){
  if(k==='active')return [['yes',L('Active','فعال')],['no',L('Passive','غیرفعال')]];
  return [...new Set(universe.map(r=>r[k]).filter(Boolean))].sort().map(n=>[n,k==='category'?category(n):tr(n)]);
 }
 const scope=(k='category')=>option('',k==='category'?L('All asset classes','همهٔ دارایی‌ها'):L('Any','همه'))+choices(k).map(([v,n])=>option(v,n)).join('');
 const isStarred=r=>r.isFund?prefs.watchlist.includes(r.t):favourites.has(r.t);
 function toggleStar(r){
  if(!r.isFund)toggle(r.t);
  else{
   prefs.watchlist=isStarred(r)?prefs.watchlist.filter(t=>t!==r.t):prefs.watchlist.concat(r.t);
   saveState();if(selected===r)showIdentity(r);
  }
  if(watchOnly)runFilter();else renderRows();
 }
 function matchesFund(r,f){
  if((f.noLeverage&&(r.inverse||r.leveraged))||(f.savedOnly&&!r.historyThrough))return false;
  for(const key of selectKeys){
   if(!f[key])continue;
   if(key==='active'?r.active!==(f[key]==='yes'):r[key]!==f[key])return false;
  }
  for(const key in f){
   if(!Object.hasOwn(metrics,key)||!Array.isArray(f[key]))continue;
   const [lo,hi]=f[key], v=r[key];
   if(!Number.isFinite(v)||lo!=null&&v<lo||hi!=null&&v>hi)return false;
  }
  return true;
 }
 function filterForm(){
  const modal=$('fundFilter');
  const f=prefs.filter, saved=universe.filter(r=>r.historyThrough).length;
  const fields=selectKeys.map(k=>'<label>'+nameOf(k)+'<select name="'+k+'">'+scope(k)+'</select></label>').join('');
  const numberField=k=>{
   const kind=metrics[k][2];
   const suffix=kind==='millions'?L(' ($ millions)',' (میلیون دلار)'):kind==='percent'||kind==='signed'?' (%)':kind==='years'?L(' (years)',' (سال)'):kind==='dollars'?' ($)':'';
   const title=label(k)+suffix;
   const box=(i,name)=>'<input aria-label="'+esc(title+' '+name)+'" placeholder="'+name+'" type="number" name="'+k+i+'" value="'+esc(f[k]?.[i])+'" step="any" dir="ltr">';
   return '<div class="fRange"><span>'+title+'</span>'+box(0,L('Min','حداقل'))+box(1,L('Max','حداکثر'))+'</div>';
  };
  modal.innerHTML=titleBar(L('Screen ETFs','غربالگری صندوق‌ها'))+'<form id="fForm"><div class="fFields">'+fields+
   '<label><input type="checkbox" name="noLeverage"> '+L('Exclude leveraged & inverse','حذف صندوق‌های اهرمی و معکوس')+'</label>'+
   '<label><input type="checkbox" name="savedOnly"> '+L('Saved histories only','فقط با تاریخچهٔ ذخیره‌شده')+' · '+fmt(saved,0)+' '+tr('of')+' '+fmt(universe.length,0)+'</label></div>'+
   '<p class="fNote">'+L('Enter declines as positive percentages. Filters include both endpoints and skip missing values. Some metrics, including drawdowns, AI exposure and portfolio P/E, require saved histories or holdings.','درصد افت را مثبت وارد کنید. دو سر بازه لحاظ می‌شوند و داده‌های ناموجود از نتیجه کنار گذاشته می‌شوند. برخی شاخص‌ها مانند افت از اوج، سهم هوش مصنوعی و نسبت قیمت به سود سبد به تاریخچه یا دارایی‌های ذخیره‌شده نیاز دارند.')+'</p>'+
   Object.entries(groups).map(([g,keys])=>'<section class="fGroup"><h4>'+groupTitle(g)+'</h4><div class="fRanges">'+(g==='overview'?['price','change',...keys]:keys).filter(k=>metrics[k]).map(numberField).join('')+'</div></section>').join('')+
   '<div class="actions"><button type="button" id="fResetForm">'+tr('Reset')+'</button><div class="spacer"></div><span id="fPreview" role="status"></span><button class="primary" type="submit">'+tr('Show results')+'</button></div></form>';
  const form=$('fForm'), input=k=>form.elements.namedItem(k);
  selectKeys.forEach(k=>input(k).value=f[k]||'');
  for(const k of ['noLeverage','savedOnly'])input(k).checked=!!f[k];
  function read(){
   const result={};
   for(const k of ['noLeverage','savedOnly'])if(input(k).checked)result[k]=true;
   for(const k of selectKeys)if(input(k).value)result[k]=input(k).value;
   for(const k of numbers){
    const a=input(k+0),b=input(k+1);
    if(!a||!b)continue;
    const lo=a.value?Number(a.value):null,hi=b.value?Number(b.value):null;
    b.setCustomValidity(lo!=null&&hi!=null&&hi<lo?L('Maximum must be at least the minimum.','حداکثر باید از حداقل کمتر نباشد.'):'');
    if(lo!=null||hi!=null)result[k]=[lo,hi];
   }
   return result;
  }
  function preview(){
   const condition=read();
   $('fPreview').textContent=fmt(getResults(condition).length,0)+' '+L('funds','صندوق');
  }
  form.oninput=preview;
  form.onsubmit=e=>{e.preventDefault();prefs.filter=read();modal.close();renderControls();runFilter();saveState()};
  $('fResetForm').onclick=()=>{
   for(const el of form.querySelectorAll('select,input'))if(el.type==='checkbox')el.checked=false;else el.value='';
   preview();
  };
  preview();modal.showModal();modal.scrollTop=0;
 }
 const columns={
  prices:['t','price','expense','aum'],income:['t','div','top10','pe'],
  returns:['t','cagr1','cagr5','cagr10'],mixed:['t','price','change','type']
 };
 function currentColumns(){return columns[mode==='all'?'mixed':tableView]}
 const currentSort=()=>mode==='all'?allKey:sortKey;
 const currentDir=()=>mode==='all'?allDir:dir;
 function renderControls(){
  const all=mode==='all', count=Object.keys(prefs.filter).length;
  $('fTitle').textContent=all?L('All listings','همهٔ نمادها'):L('ETF screener','غربالگر صندوق‌ها');
  $('fFilters').hidden=all;
  $('fFilters').textContent=tr('Filters')+(count?' · '+count:'');
  $('fFilters').classList.toggle('on',!!count);
  $('fWatch').title=tr('Watchlist only');$('fWatch').setAttribute('aria-label',tr('Watchlist only'));
  $('fQuery').placeholder=all?L('Find a stock or ETF in this list','جست‌وجوی سهام یا صندوق در فهرست'):L('Find a fund in this list','جست‌وجوی صندوق در این فهرست');
  $('fQuery').setAttribute('aria-label',$('fQuery').placeholder);
  $('fClear').title=tr('Clear search');
  $('fScope').hidden=all;$('fScope').setAttribute('aria-label',nameOf('category'));
  $('fScope').innerHTML=scope();$('fScope').value=prefs.filter.category||'';
  $('fSort').innerHTML=(all?['t','price','change']:['t',...numbers]).map(k=>option(k,L('Sort','ترتیب')+' · '+label(k))).join('');
  $('fSort').setAttribute('aria-label',tr('Sort results'));$('fSort').value=currentSort();
  $('fViews').hidden=all;
  $('fViews').innerHTML=[['prices',L('Prices','قیمت')],['income',L('Income & P/E','درآمد و P/E')],['returns',L('Returns','بازده')]].map(([k,v])=>'<button data-tab="'+k+'" aria-pressed="'+(k===tableView)+'">'+v+'</button>').join('');
 }
 function renderHead(){
  const names={t:L('Ticker','نماد'),price:L('Price','قیمت'),change:L('Day','روزانه'),aum:L('AUM','دارایی'),expense:L('Fee','هزینه'),div:L('Yield','بازده'),pe:'P/E',
   top10:L('Top 10','۱۰ اول'),cagr1:L('1Y','۱ سال'),cagr5:L('5Y','۵ سال'),cagr10:L('10Y','۱۰ سال'),draw:L('Drop','افت'),type:L('Type','نوع')};
  $('fHead').innerHTML=currentColumns().map(k=>k==='type'?html('span',names[k]):
   '<button data-sort="'+k+'" title="'+esc(label(k))+'">'+names[k]+(k===currentSort()?(currentDir()===1?' ↑':' ↓'):'')+'</button>').join('');
  $('fCount').textContent=fmt(filteredRows.length,0);
  $('fWatch').textContent=starText(watchOnly);
  $('fWatch').setAttribute('aria-pressed',String(watchOnly));
  $('fClear').textContent=$('fQuery').value?'×':'/';
  $('fScroll').hidden=!!(!$('fundPanel').hidden&&!filteredRows.length);
  $('fNone').hidden=!!filteredRows.length;
  if(!filteredRows.length)$('fNone').innerHTML=html('b',tr('No matches'))+'<button class="fLink">'+tr('Reset filters')+'</button>';
  $('fHeight').style.height=filteredRows.length*54+'px';
 }
 function renderRows(){
  if($('fundPanel').hidden||$('fScroll').hidden)return;
  const scroll=$('fScroll'),top=Math.max(0,Math.floor(scroll.scrollTop/54)-3),cols=currentColumns().slice(1);
  $('fRows').style.transform='translateY('+(54*top)+'px)';
  $('fRows').innerHTML=filteredRows.slice(top,top+Math.ceil(scroll.clientHeight/54)+7).map((r,i)=>{
   const star=isStarred(r);
   const cell=k=>{
    const text=k==='type'?(r.isFund?'ETF':L('Stock','سهم')):value(r,k);
    const cls=k==='type'?'fTag':metrics[k][2]==='signed'?tone(r[k]):'';
    return '<span dir="ltr" class="'+cls+'" title="'+esc(text)+'">'+esc(text)+'</span>';
   };
   return '<button data-i="'+(top+i)+'" class="fLine fRow '+(r===selected?'on':'')+'" title="'+esc(r.n)+'">'+
    '<span class="fName"><span data-star title="'+tr('Toggle watchlist')+'" class="'+(star?'on':'')+'">'+starText(star)+'</span><span dir="ltr"><b>'+esc(r.t)+'</b><small>'+esc(r.n)+'</small></span></span>'+cols.map(cell).join('')+'</button>';
  }).join('');
 }
 function renderNav(){
  const i=filteredRows.indexOf(selected),n=filteredRows.length;
  $('fNav').innerHTML='<button aria-label="'+L('Previous','قبلی')+'" data-delta="-1" '+(i<1?'disabled':'')+'>↑</button><button aria-label="'+L('Next','بعدی')+'" data-delta="1" '+(i===n-1?'disabled':'')+'>↓</button>'+
   '<span>'+(i>=0?fmt(i+1,0)+' '+tr('of')+' '+fmt(n,0):n?L('Outside list','بیرون فهرست'):tr('No results'))+
   '</span><div class="spacer"></div><button data-reset class="fLink">'+tr('Reset filters')+'</button>';
 }
 function getResults(f){
  const q=$('fQuery').value.toLowerCase().trim().replace(/^(\w+)\.(\w)$/,'$1-$2');
  const all=mode==='all';
  return (all?universe.concat(rows):universe).filter(r=>(!q||r.key.includes(q))&&(!watchOnly||isStarred(r))&&(all||matchesFund(r,f)));
 }
 function runFilter(requested){
  const key=currentSort(),order=currentDir(),q=$('fQuery').value.toLowerCase().trim();
  filteredRows=getResults(prefs.filter);
  const rank=r=>r.t.toLowerCase()===q?0:r.t.toLowerCase().startsWith(q)?1:2;
  filteredRows.sort((a,b)=>{
   if(q&&rank(a)!==rank(b))return rank(a)-rank(b);
   if(a[key]==null||b[key]==null)return (a[key]==null)-(b[key]==null)||a.t.localeCompare(b.t);
   return order*(key==='t'?a.t.localeCompare(b.t):a[key]-b[key])||a.t.localeCompare(b.t);
  });
  renderHead();
  const next=requested||(requested!==false&&filteredRows.includes(selected)?selected:filteredRows[0]);
  chooseRow(next,true);
 }
 function setSort(k,reverse){
  const ascend=k==='t'||k==='expense';
  const next=reverse&&k===currentSort()?-currentDir():ascend?1:-1;
  if(mode==='all'){allKey=k;allDir=next}else{sortKey=k;dir=next}
  $('fSort').value=k;runFilter();saveState();
 }
 function resetFunds(){
  watchOnly=false;$('fQuery').value='';
  if(mode==='etfs'){prefs.filter={};sortKey='aum';dir=-1}
  else{allKey='t';allDir=1}
  renderControls();runFilter();saveState();
 }
 function nextRow(move){
  const i=filteredRows.indexOf(selected);
  if(filteredRows.length)chooseRow(filteredRows[Math.max(0,Math.min(i+move,filteredRows.length-1))],true);
 }
 $('fNone').onclick=resetFunds;
 $('fWatch').onclick=()=>{watchOnly=!watchOnly;runFilter()};
 $('fFilters').onclick=filterForm;
 $('fScope').onchange=e=>{
  if(e.target.value)prefs.filter.category=e.target.value;else delete prefs.filter.category;
  renderControls();runFilter();saveState();e.target.blur();
 };
 $('fSort').onchange=e=>{setSort(e.target.value,false);e.target.blur()};
 $('fHead').onclick=e=>{if(e.target.dataset.sort)setSort(e.target.dataset.sort,true)};
 $('fQuery').oninput=()=>runFilter($('fQuery').value?false:null);
 $('fClear').onclick=()=>{$('fQuery').value='';runFilter();$('fQuery').focus()};
 $('fViews').onclick=e=>{if(e.target.dataset.tab){tableView=e.target.dataset.tab;renderControls();renderHead();renderRows()}};
 $('fScroll').onscroll=renderRows;
 $('fRows').onclick=e=>{
  const row=e.target.closest('[data-i]');if(!row)return;
  const r=filteredRows[+row.dataset.i];
  if(e.target.closest('[data-star]'))toggleStar(r);else chooseRow(r,false);
 };
 $('fNav').onclick=e=>{if(e.target.hasAttribute('data-reset'))resetFunds();if(e.target.dataset.delta)nextRow(+e.target.dataset.delta)};
 new ResizeObserver(renderRows).observe($('fScroll'));
 function describe(r,k){
  const v=r[k];
  if(v==null||v==='')return '—';
  if(k==='inception')return date(v);
  if(k==='active')return v?L('Active','فعال'):L('Passive','غیرفعال');
  if(k==='category')return category(v);
  if(k==='frequency'&&isPersian())return tr(v.toLowerCase());
  return metrics[k]?value(r,k):tr(String(v));
 }
 function isBond(r){return r.category==='Bond'}
 function showIdentity(r){
  const star=isStarred(r),status=r.inverse?L('Inverse','معکوس'):'';
  const tags=[r.ex,category(r.category),r.issuer,r.active?L('Active','فعال'):null].filter(Boolean);
  const leverage=r.leveraged?L('Leveraged','اهرمی'):'';
  const warning=[status,leverage,Number.isFinite(r.leverage)&&r.leverage!==1?r.leverage+'×':''].filter(Boolean).join(' · ');
  const ident=$('fundIdentity');
  ident.innerHTML='<div class="fFlex"><b class="fTicker" dir="ltr">'+esc(r.t)+'</b><span class="fFundName" title="'+esc(r.n)+'" dir="ltr">'+esc(r.n)+'</span>'+
   '<button id="fFav" aria-pressed="'+star+'" aria-label="'+tr('Toggle watchlist')+'">'+starText(star)+'</button><div class="spacer"></div>'+
   '<strong dir="ltr">'+value(r,'price')+'</strong></div>'+
   '<div class="fFlex"><small title="'+esc(tags.join(' · '))+'">'+esc(tags.join(' · '))+'</small>'+
   (warning?html('b',warning,'fWarning'):'')+'<div class="spacer"></div><b dir="ltr" class="'+tone(r.change)+'">'+sign(r.change)+'</b></div>'+
   '<div class="fFlex fButtons"><button id="fFacts" class="fAccent">'+L('Fund details','مشخصات صندوق')+'</button>'+
   '<button id="fPortfolio">'+L('Holdings','دارایی‌ها')+'</button><button id="fAllocation">'+L('Allocation','ترکیب سبد')+'</button>'+
   '<div class="spacer"></div><button id="fReload" title="'+L('Download the latest history and holdings for this fund','دریافت آخرین تاریخچه و دارایی‌های این صندوق')+'">↻ '+L('Refresh fund','به‌روزرسانی صندوق')+'</button></div>';
  $('fFav').onclick=()=>toggleStar(r);
  $('fFacts').onclick=()=>showFacts('overview');
  $('fPortfolio').onclick=()=>showFacts('holdings');
  $('fAllocation').onclick=()=>showFacts('allocation');
  $('fReload').onclick=()=>chooseRow(r,false,true);
  const keys=['aum','expense','div',isBond(r)?'duration':r.pe!=null?'pe':'holdingsCount','cagr5','draw'];
  $('fundNumbers').innerHTML=keys.map(k=>'<div title="'+esc(label(k))+'"><small>'+(k==='draw'?L('Drawdown','افت از اوج'):label(k))+'</small><b dir="ltr" class="'+(k==='cagr5'?tone(r[k]):'')+'">'+value(r,k)+'</b></div>').join('');
  $('fundFoot').innerHTML=(r.date?html('span',tr('Prices through')+' '+date(r.date))+' · ':'')+sourceLinks(r);
  statusNotice();
 }
 function statusNotice(){
  const waiting=selectedData===null;
  const unavailable=!!selectedData?.unavailable||!selectedData?.bars?.length;
  $('fReload').disabled=waiting||loading;
  $('fundCharts').classList.toggle('fLoading',waiting);
  $('fAlert').hidden=!waiting&&!unavailable;
  $('fAlert').textContent=waiting?L('Loading fund history…','در حال بارگذاری تاریخچهٔ صندوق…'):
   selectedData?.bars?.length?L('Showing saved history. Refresh the fund when you are online.','تاریخچهٔ ذخیره‌شده نمایش داده شده است. هنگام اتصال به اینترنت صندوق را به‌روز کنید.'):
   snapshot.complete?L('No saved price history. Choose Refresh fund while online to try again.','تاریخچهٔ قیمت ذخیره نشده است. برای تلاش دوباره به اینترنت وصل شوید و «به‌روزرسانی صندوق» را انتخاب کنید.'):
   L('History unavailable. Check your connection and try Refresh fund.','تاریخچه موجود نیست. اتصال اینترنت را بررسی کرده و «به‌روزرسانی صندوق» را بزنید.');
 }
 $('fundIdentity').insertAdjacentHTML('afterend','<div id="fAlert" role="status" hidden></div>');
 let delay;
 function chooseRow(r,scroll,refresh=false){
  const same=selected===r&&mode!=='stocks'&&!$('fundSpace').hidden&&!$('fundSpace').classList.contains('empty');
  selected=r;
  if(scroll){
   const i=filteredRows.indexOf(r),el=$('fScroll');
   if(i<0||i*54<el.scrollTop||(i+1)*54>el.scrollTop+el.clientHeight)el.scrollTop=Math.max(0,i*54-el.clientHeight/2+27);
  }
  renderRows();renderNav();
  if(same&&r?.isFund&&!refresh)return;
  const session=++token;
  clearTimeout(delay);
  if(!r){emptyPanel();syncAvailability();return}
  if(!r.isFund){
   $('fundSpace').hidden=true;stocks.hidden=false;
   if(active!==r)openStockChart(r);
   return;
  }
  selectedFund=r;selectedData=null;
  prefs.ticker=r.t;saveState();
  stocks.hidden=true;$('fundSpace').hidden=false;$('fundSpace').classList.remove('empty');
  $('fundEmpty').hidden=true;
  showIdentity(r);
  ETFCharts.clear();
  // Rapid keyboard navigation should not queue a network request for every row.
  delay=setTimeout(async()=>{
   if(session!==token)return;
   let data;
   try{data=await details(r.t,'M',refresh)}
   catch{data={bars:[],unavailable:true}}
   if(session!==token)return;
   selectedData=data;
   showIdentity(r);
   ETFCharts.show(r,data);
   if($('fundDetails').open)showFacts(factTab);
  },refresh||cache.has(r.t+':M')?0:220);
 }
 function dataDate(r,k){
  const field=({div:'divDate',duration:'durationDate',pe:'valuationDate',pb:'valuationDate',holdingsCount:'holdingsDate',top10:'holdingsDate',
   aum:'aumDate',expense:'expenseDate',tech:'sectorsDate',ai:'holdingsDate',maturity:'durationDate'})[k];
  const stamp=r[k]!=null&&(r[k+'Date']||r[field]);
  return stamp?date(stamp):'';
 }
 function factGroup(r,g){
  const keys=groups[g].filter(k=>{
   if(k==='ytm'||k==='credit'||k==='secYield')return r[k]!=null;
   if(k==='maturity'||k==='duration')return isBond(r)||r[k]!=null;
   if(g==='valuation'&&k!=='pe'&&k!=='pb')return r[k]!=null;
   return true;
  });
  return '<section class="fGroup"><h4>'+groupTitle(g)+'</h4><dl>'+keys.map(k=>
   '<div><dt>'+nameOf(k)+(dataDate(r,k)?html('small',dataDate(r,k)):'')+'</dt><dd dir="auto">'+esc(describe(r,k))+'</dd></div>').join('')+'</dl></section>';
 }
 function allocations(title,items,stamp){
  if(!items?.length)return '';
  return '<section class="fGroup"><h4>'+title+(stamp?' · '+date(stamp):'')+'</h4>'+
   items.map(({n,w})=>'<div class="fShare"><span dir="auto">'+esc(tr(n))+'</span><span><i style="width:'+Math.max(0,Math.min(100,Number(w)||0))+'%"></i></span><b dir="ltr">'+bare(w)+'</b></div>').join('')+'</section>';
 }
 function sourceNotes(r){
  const providers=[r.peSource?'P/E · '+r.peSource:'',r.pbSource?'P/B · '+r.pbSource:''].filter(Boolean);
  const stamps=[r.peCoverage!=null?'P/E '+bare(r.peCoverage,1):'',r.pbCoverage!=null?'P/B '+bare(r.pbCoverage,1):''].filter(Boolean);
  return '<div class="fNote">'+
   (providers.length?'<p>'+L('Valuation source','منبع ارزش‌گذاری')+' · '+esc(providers.join(' · '))+(stamps.length?' · '+L('Weight covered','وزن تحت پوشش')+' '+stamps.join(' · '):'')+'</p>':'')+
   (r.peSource==='StockLens'||r.pbSource==='StockLens'?'<p>'+L('StockLens estimates portfolio multiples with a weighted harmonic mean of positive matched stock ratios, covering at least 80% of assets.','استاک‌لنز برای برآورد نسبت‌های سبد، از میانگین هارمونیک موزون نسبت‌های مثبت سهام با پوشش حداقل ۸۰ درصد دارایی‌ها استفاده می‌کند.')+'</p>':'')+
   (r.pe?'<p>'+L('Ten-year P/E statistics need at least 60 monthly observations and a full decade of history. StockLens saves reported valuations over time.','آمار ده‌سالهٔ P/E به دست‌کم ۶۰ مشاهدهٔ ماهانه در سابقه‌ای ده‌ساله نیاز دارد. استاک‌لنز به‌تدریج ارزش‌گذاری‌های گزارش‌شده را ذخیره می‌کند.')+'</p>':'')+
   (r.ai!=null?'<p>'+L('AI exposure is an estimate based on the combined weight of selected holdings.','سهم هوش مصنوعی برآوردی بر اساس وزن مجموع این دارایی‌هاست.')+' <bdi dir="ltr">NVDA, AMD, AVGO, TSM, ASML, ARM, MSFT, GOOG, GOOGL, AMZN, META</bdi></p>':'')+
   '<p>'+L('A dash indicates missing data. Issuer data remains subject to its owner’s terms.','خط تیره نشان می‌دهد اطلاعات موجود نیست. شرایط استفادهٔ هر ناشر در مورد داده‌های او اعمال می‌شود.')+'</p></div>';
 }
 let factTab='overview';
 function showFacts(tab){
  const r=selected;
  if(!r?.isFund)return;
  factTab=tab;
  const dlg=$('fundDetails'), d=selectedData||{};
  const tabs=[['overview',groupTitle('overview')],['returns',groupTitle('performance')],['holdings',L('Holdings','دارایی‌ها')],['allocation',L('Allocation','ترکیب سبد')]];
  const heading=titleBar(r.t+' · '+r.n)+'<div class="fTabs">'+tabs.map(([key,name])=>'<button aria-pressed="'+(key===tab)+'" data-pane="'+key+'">'+name+'</button>').join('')+'</div>';
  let content='';
  if(tab==='overview'){
   content=(r.description?'<p dir="auto">'+esc(r.description)+'</p>':'')+factGroup(r,'overview')+factGroup(r,'income')+
    (r.divEstimated?html('p',L('Estimated from the difference between total returns and price returns.','برآورد بر پایهٔ تفاوت بازده کل و بازده قیمت انجام شده است.'),'fNote'):'')+
    '<p class="fNote">'+L('Distribution yield is the past 12 months’ payouts, including special payments, divided by the latest price.','بازده پرداختی برابر است با مجموع پرداخت‌های ۱۲ ماه گذشته، شامل پرداخت‌های ویژه، تقسیم بر آخرین قیمت.')+'</p>'+
    (!isBond(r)||r.pe!=null?factGroup(r,'valuation'):'')+sourceNotes(r);
  }else if(tab==='returns'){
   content=factGroup(r,'performance')+
    '<p class="fNote">'+L('CAGR is the compound annual growth rate. Beta measures sensitivity to SPY over three years of monthly returns. Declines are shown as positive percentages.','رشد سالانه به‌صورت مرکب محاسبه می‌شود. بتا حساسیت به بازده ماهانهٔ صندوق SPY را طی سه سال نشان می‌دهد. افت‌ها به صورت درصد مثبت نشان داده می‌شوند.')+'</p>';
  }else if(tab==='allocation'){
   content=allocations(L('Sectors','بخش‌ها'),d.sectors,r.sectorsDate)+allocations(L('Countries','کشورها'),d.countries,r.countriesDate||r.holdingsDate)+
    allocations(L('Maturities','سررسیدها'),d.maturityMix,r.durationDate)+allocations(L('Bond types','انواع اوراق'),d.bondMix,r.durationDate);
  }else if(d.holdings?.length){
   const count=fmt(d.holdings.length,0)+(r.holdingsCount?(' '+tr('of')+' '+fmt(r.holdingsCount,0)):'');
   content='<p>'+count+' '+L('holdings reported','دارایی گزارش‌شده')+(r.holdingsDate?' · '+date(r.holdingsDate):'')+'</p>'+
    '<div class="fSearch"><input id="fHoldingQuery" type="search" placeholder="'+L('Find a holding','جست‌وجوی دارایی')+'"></div>'+
    '<p class="fNote">'+L('Select a linked ticker to open its stock chart.','برای مشاهدهٔ نمودار سهم، روی نماد پیونددار بزنید.')+'</p><div id="fPositions"></div>';
  }
  dlg.innerHTML=heading+'<div class="fBody">'+(content||html('p',selectedData?L('No breakdown available for this fund.','اطلاعات ترکیب این صندوق موجود نیست.'):L('Loading…','در حال دریافت…')))+
   '<div class="fSource">'+sourceLinks(r)+'</div></div>';
  dlg.querySelector('.fTabs').onclick=e=>{if(e.target.dataset.pane)showFacts(e.target.dataset.pane)};
  if($('fPositions')){
   const input=$('fHoldingQuery');
   let top=100;
   function draw(){
    const q=input.value.toLowerCase().trim();
    const matches=d.holdings.filter(h=>!q||[h.t,h.n,h.sector,h.country].join(' ').toLowerCase().includes(q));
    $('fPositions').innerHTML=matches.slice(0,top).map(h=>{
     const t=h.t||'—';
     const id=stockFor(t)?'<button class="fLink" dir="ltr" data-stock="'+esc(t)+'">'+esc(t)+' ↗</button>':html('span',t);
     return '<div class="fHolding">'+id+'<span dir="auto">'+esc(h.n)+html('small',[h.sector,h.country].filter(Boolean).map(tr).join(' · '))+'</span><b dir="ltr">'+bare(h.w)+'</b></div>';
    }).join('')+(matches.length>top?'<button data-more class="fAccent">'+L('Show more','نمایش بیشتر')+'</button>':matches.length?'':html('p',tr('No matches')));
   }
   $('fPositions').onclick=e=>{
    if(e.target.hasAttribute('data-more')){top+=100;draw()}
    if(e.target.dataset.stock){dlg.close();jumpStock(e.target.dataset.stock)}
   };
   input.oninput=()=>{top=100;draw()};draw();
  }
  if(!dlg.open)dlg.showModal();
 }
 function shortcut(e){
  if(mode==='stocks')return false;
  const k=e.key.toLowerCase(),editing=e.target.tagName==='INPUT'||e.target.tagName==='SELECT';
  if(e.target===$('fQuery')&&k==='escape'){$('fClear').click();$('fQuery').blur();return true}
  if(e.target===$('fQuery')&&k==='enter'){$('fQuery').blur();return true}
  if(['arrowup','arrowdown'].includes(k)&&(!editing||e.target===$('fQuery'))){e.preventDefault();nextRow(k==='arrowdown'?1:-1);return true}
  if(editing)return true;
  if(k==='/'&&!$('fundPanel').hidden){e.preventDefault();$('fQuery').focus();$('fQuery').select();return true}
  if(k==='f'&&selected){toggleStar(selected);return true}
  if(k==='e'||k==='escape'&&main.classList.contains('full')){main.classList.toggle('full');return true}
  return !!selected?.isFund||!selected;
 }
 window.addEventListener('stocklens-language',()=>{
  drawMode();refreshHeader();
  if(mode!=='stocks'){
   renderControls();renderHead();renderRows();renderNav();
   if(selected?.isFund)showIdentity(selected);
   else if(!selected)emptyPanel();
  }
  if($('fundDownload').open)renderSync();
  if($('fundDetails').open)showFacts(factTab);
 });
 window.ETFs={rows:()=>universe,open,shortcut,receive};
 ETFCharts.mount($('fundCharts'),{rows:()=>universe,details,stock:jumpStock,hasStock:t=>!!stockFor(t)});
 drawMode();
})();
