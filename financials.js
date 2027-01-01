'use strict';
window.addTranslations({
 'Light mode':'حالت روشن','Dark mode':'حالت تیره',
 'Company':'شرکت','10Y avg':'میانگین','10Y med':'میانه',
 'Below':'اختلاف','Cap':'ارزش',
 'Positive means below the median':'عدد مثبت یعنی کمتر از میانه','Positive means below the average':'عدد مثبت یعنی کمتر از میانگین',
 'N/M':'بی‌معنا','median':'میانه','average':'میانگین',
 'Earnings through':'سود تا','No matching earnings series':'سابقهٔ سود متناظری وجود ندارد',
 'TTM statement':'گزارش ۱۲ماهه','Verified history':'سوابق تأییدشده','Historical EPS':'سوابق سود هر سهم',
 'Annual statement':'گزارش سالانه','Four quarters':'چهار فصل','SEC annual':'گزارش سالانهٔ SEC',
 'SEC + quarters':'گزارش SEC و نتایج فصلی','Unavailable':'در دسترس نیست',
 'Estimated':'برآوردی','Calendar':'تقویم اعلام نتایج','Release':'اعلام نتایج',
 'Matched 8-K':'گزارش تطبیق‌یافتهٔ 8-K','Same-day 8-K':'گزارش 8-K همان روز',
 'Issuer release':'اطلاعیهٔ ناشر','SEC filing':'گزارش ثبت‌شده در SEC',
 'Home · trailing EPS':'بازار مبدأ · سود ۱۲ماههٔ هر سهم','Home · annual EPS':'بازار مبدأ · سود سالانهٔ هر سهم',
 'Home · annual diluted':'بازار مبدأ · سود رقیق‌شدهٔ سالانه','Home · trailing diluted':'بازار مبدأ · سود رقیق‌شدهٔ ۱۲ماهه',
 'Home · four quarters':'بازار مبدأ · چهار فصل',
 'Loading financial reports…':'در حال دریافت گزارش‌های مالی…',
 'No annual statements are available for this company.':'صورت‌های مالی سالانهٔ این شرکت در دسترس نیست.',
 'No quarterly statements are available for this company.':'صورت‌های مالی فصلی این شرکت در دسترس نیست.',
 'Reported currency':'ارز گزارش‌شده','Financials':'صورت‌های مالی','FY':'سال مالی','Quarter':'فصل','TTM':'۱۲ ماه اخیر',
 'Revenue':'درآمد','Net income':'سود خالص','Net margin':'حاشیهٔ سود خالص','Diluted EPS':'سود رقیق‌شدهٔ هر سهم',
 'Operating cash flow':'جریان نقدی عملیاتی','Capital spending':'مخارج سرمایه‌ای','Free cash flow':'جریان نقدی آزاد',
 'Cash & equivalents':'وجه نقد و معادل‌های آن','Total debt':'کل بدهی مالی','Net debt':'بدهی مالی خالص',
 'Total assets':'کل دارایی‌ها','Equity':'حقوق صاحبان سهام',
 'Inconsistent EPS and net income signs':'علامت سود هر سهم و سود خالص با هم سازگار نیست',
 'Not reported':'گزارش نشده',
 'TTM covers the trailing 12 months. Balance sheet values are period-end figures.':'منظور از TTM، دوازده ماه منتهی به تاریخ گزارش است. ارقام ترازنامه مربوط به پایان دوره‌اند.',
 'Free cash flow is operating cash flow less capital spending. Net debt is debt less cash and equivalents. Dashes indicate unavailable or inconsistent values.':'جریان نقدی آزاد برابر است با جریان نقدی عملیاتی منهای مخارج سرمایه‌ای. برای محاسبهٔ بدهی مالی خالص، وجه نقد و معادل‌های آن را از کل بدهی مالی کم می‌کنیم. خط تیره نشان‌دهندهٔ داده‌های ناموجود یا ناسازگار است.',
 'Latest free cash flow yield':'آخرین بازده جریان نقدی آزاد'
});

// Isolate signs, currency symbols and ratios embedded in right-to-left text.
function financeNumber(value){return isPersian()?'\u2066'+value+'\u2069':value}

function applyTheme(){
 document.documentElement.dataset.theme=theme;
 const dark=theme==='dark';
 $('themeText').textContent=tr(dark?'Light mode':'Dark mode');
 $('theme').setAttribute('aria-pressed',String(dark));
 paint();
}
$('theme').onclick=()=>{theme=theme==='dark'?'light':'dark';applyTheme();save()};
function viewHeaders(){
 for(const b of $('views').children)b.classList.toggle('on',b.dataset.view===view);
 const fields=view==='prices'?['t','price','change','cap']:view==='median'?['t','pe','peMedian','medianDiscount']:['t','pe','peAvg','discount'];
 const names={t:'Company',pe:'P/E',peAvg:'10Y avg',peMedian:'10Y med',discount:'Below',medianDiscount:'Below',price:'Price',change:'Day %',cap:'Cap'};
 document.querySelectorAll('.head button').forEach((b,i)=>{
  const key=fields[i];b.dataset.k=key;
  b.textContent=tr(names[key])+(sort===key?(direction===1?' ↑':' ↓'):'');
  const help=isPersian()?' (٪). مقادیر منفی یعنی نسبت قیمت به سود بالاتر از مبنای مقایسه است.':' P/E (%). Negative values are above the reference.';
  b.title=tr(order[key])+(['discount','medianDiscount'].includes(key)?help:'');
 });
}
$('views').onclick=e=>{if(!e.target.dataset.view)return;view=e.target.dataset.view;viewHeaders();renderList();if(active)valuationHeader(active);save()};
function rowValues(r){
 if(view==='prices')return '<span>'+price(r.price)+'</span><span class="'+tone(r.change)+'">'+sign(r.change)+'</span><span>'+cap(r)+'</span>';
 const val=x=>x==null?'—':x>=10000?short(x):fmt(x,x>=1000?0:x>=100?1:2);
 const median=view==='median',gap=median?r.medianDiscount:r.discount;
 return '<span>'+val(r.pe)+'</span><span>'+val(median?r.peMedian:r.peAvg)+'</span><span class="'+tone(gap)+'" title="'+tr(median?'Positive means below the median':'Positive means below the average')+'">'+(gap==null?'—':fmt(gap,Math.abs(gap)>=100?0:2)+'%')+'</span>';
}
function homeCoverage(r){
 if(!r.homeMonths)return '';
 if(isPersian())return 'قیمت‌های بازار مبدأ در '+r.homeMonths+' ماه معتبر به کار رفته‌اند'+
  (r.homeAnnual?' که '+r.homeAnnual+' ماه آن بر اساس سود سالانهٔ هر سهم بوده است':'')+'.';
 return 'Home-market prices account for '+r.homeMonths+' of the valid months'+
  (r.homeAnnual?', including '+r.homeAnnual+' based on annual EPS':'')+'.';
}
function valuationHeader(r){
 $('bio').textContent=r.description;$('bio').title=r.description;
 setText('peCurrent',r.eps!=null&&r.eps<=0?tr('N/M'):peText(r.pe));
 setText('peAvg',peText(r.peAvg));setText('peMedian',peText(r.peMedian));
 const median=view==='median'||(view==='prices'&&[filter.medianDiscount,filter.peMedian].some(range=>range?.some(x=>x!=null)));
 const v=median?r.medianDiscount:r.discount,reference=median?'median':'average';
 const relation=v==null?'':v===0?(isPersian()?'برابر با ':'At '):financeNumber(fmt(Math.abs(v))+'%')+
  (isPersian()?(v>0?' کمتر از ':' بیشتر از '):(v>0?' below ':' above '));
 setText('peDiff',v==null?'':relation+tr(reference),tone(v));
 const note=isPersian()?'از ۱۲۰ ماه، '+r.peMonths+' ماه با سود مثبت به پایان رسیده‌اند. تاریخ انتشار برای '+r.peEstimated+' ماه برآوردی است. ':
  r.peMonths+' of 120 month-ends have positive earnings. '+r.peEstimated+' use an estimated reporting date. ';
 $('peAvg').title=$('peMedian').title=$('peHow').title=note+homeCoverage(r)+(isPersian()?' برای جزئیات، روی ⓘ کلیک کنید.':' Click ⓘ for details.');
 $('peCurrent').title=tr(r.peSrc)+' · '+(r.epsPeriod?tr('Earnings through')+' '+date(r.epsPeriod):tr('No matching earnings series'));
}
function explainPersian(r,from,to){
 const amount=value=>financeNumber('$'+value);
 const multiple=value=>'<b dir="ltr">'+esc(peText(value))+'</b>';
 const basis=r.eps==null?'اطلاعات کافی برای محاسبهٔ قابل اتکای نسبت فعلی قیمت به سود موجود نیست.':
  r.eps<=0?'سود ۱۲ ماه اخیر صفر یا منفی است. در این حالت نسبت قیمت به سود معنا ندارد.':
  'با تقسیم قیمت پایانی '+date(r.date)+' ('+amount(price(r.price))+') بر سود '+(/annual/i.test(r.peSrc)?'سالانه':'۱۲ ماه اخیر')+' به ازای هر سهم ('+amount(fmt(r.eps,Math.abs(r.eps)<1?4:2))+')، نسبت قیمت به سود برابر '+multiple(r.pe)+' است.';
 const reason=r.peAvg==null?
  'برای مقایسهٔ ده‌ساله به قیمت ۱۲۰ ماه و دست‌کم ۶۰ نسبت مثبت و معتبر نیاز است. این نماد برای '+r.peYears+' ماه قیمت و برای '+r.peMonths+' ماه نسبت معتبر دارد.':
  'میانگین حسابی '+multiple(r.peAvg)+' و میانه '+multiple(r.peMedian)+' است. سود بسیار اندک در بعضی ماه‌ها می‌تواند میانگین را به‌شدت بالا ببرد.';
 const periods='<b>'+from+' تا '+to+'</b> · از ۱۲۰ ماه، '+r.peMonths+' ماه نسبت معتبر داشتند، '+r.peLosses+' ماه با زیان یا سود صفر همراه بودند و برای '+(120-r.peMonths-r.peLosses)+' ماه دادهٔ قابل استفاده موجود نبود.';
 return '<p><b dir="ltr">'+esc(r.t)+' · '+esc(r.n)+'</b></p><p>'+basis+'</p>'+
  (r.eps!=null?'<p>سود تا '+date(r.epsPeriod)+' · '+esc(tr(r.peSrc))+' · اولین استفاده در '+date(r.epsKnown)+' ('+esc(tr(r.timing||''))+').</p>':'')+
  '<p>'+periods+'</p><p>'+reason+'</p>'+
  (r.homeMonths?'<p><b>'+homeCoverage(r)+'</b> حتی در حالت «فقط آمریکا»، میانگین، میانه و غربالگر از همین سابقه استفاده می‌کنند. مبنای سود سالانهٔ هر سهم، آخرین سال مالی کامل در دسترس در آن تاریخ است. نتایج فصلی از روی ارقام سالانه تخمین زده نمی‌شوند.</p>':'')+
  '<p>نسبت قیمت به سود (P/E) از تقسیم قیمت پایانی بر آخرین سود ۱۲ماههٔ هر سهم به دست می‌آید. خط‌چین زرد میانگین و نقطه‌چین بنفش میانه را نشان می‌دهد. هر دو بر اساس ۱۲۰ ماه کامل پیش از ماه جاری محاسبه می‌شوند و با بزرگ‌نمایی تغییر نمی‌کنند.</p>'+
  '<p>برای دیدن دورهٔ مالی و اولین روز معاملاتی قابل استفاده، نشانگر را روی نمودار ببرید. زمینهٔ قرمز نشان‌دهندهٔ زیان، زرد نشانهٔ سود صفر و خاکستری نشانهٔ داده‌های ناموجود یا قدیمی است. نسبت P/E فقط برای سود مثبت نمایش داده می‌شود.</p>'+
  '<p>در صورت دسترسی، از تاریخ انتشار گزارش‌ها استفاده می‌شود. در <b>'+r.peEstimated+'</b> ماه معتبر، تاریخ انتشار برآوردی است. تعدیل تعداد سهام، اصلاح گزارش‌ها و جمع سود چهار فصل ممکن است باعث اختلاف با گزارش سالانه شود.</p>';
}

function explain(){
 const r=active;if(!r)return;
 const cut=new Date(db.through.slice(0,7)+'-01T12:00Z');
 cut.setUTCMonth(cut.getUTCMonth()-1);const to=monthFmt.format(cut);
 cut.setUTCMonth(cut.getUTCMonth()-119);const from=monthFmt.format(cut);
 if(isPersian()){
  $('explain').innerHTML=explainPersian(r,from,to);
  if(!$('method').open)$('method').showModal();
  return;
 }
 const basis=r.eps==null?'A reliable current earnings multiple is unavailable.':
   r.eps<=0?'Trailing earnings are zero or negative. The P/E is not meaningful.':
   'The '+date(r.date)+' close of $'+price(r.price)+' divided by '+(/annual/i.test(r.peSrc)?'annual':'trailing')+' earnings of $'+fmt(r.eps,Math.abs(r.eps)<1?4:2)+' per share gives <b>'+peText(r.pe)+'</b>.';
 const reason=r.peAvg==null?'A ten-year reference needs 120 monthly prices and at least 60 valid positive multiples. This listing has '+r.peYears+' monthly prices and '+r.peMonths+' valid multiples.':'The arithmetic mean is <b>'+peText(r.peAvg)+'</b> and the median is <b>'+peText(r.peMedian)+'</b>. Months with very small profits can raise the mean substantially.';
 $('explain').innerHTML='<p><b>'+esc(r.t)+' · '+esc(r.n)+'</b></p><p>'+basis+'</p>'+
 (r.eps!=null?'<p>Earnings through '+date(r.epsPeriod)+' · '+esc(r.peSrc)+' · first used '+date(r.epsKnown)+' ('+esc(r.timing)+').</p>':'')+
 '<p><b>'+from+' – '+to+'</b> · '+r.peMonths+' valid months out of 120. '+r.peLosses+' months had losses or zero earnings. '+(120-r.peMonths-r.peLosses)+' lacked usable data.</p><p>'+reason+'</p>'+
 (r.homeMonths?'<p><b>'+homeCoverage(r)+'</b> The average, median and screener use the same history even in US only view. Annual EPS uses the latest full year available at the time. StockLens does not interpolate quarterly results.</p>':'')+
 '<p>P/E divides the close by the latest available twelve months of earnings per share. The dashed amber line shows the average and the dotted purple line shows the median. Both use 120 completed calendar months, exclude the current month and stay fixed when you zoom.</p>'+
 '<p>Hover to see the fiscal period and first eligible session. Red shading marks a loss, amber marks zero and grey marks missing or stale earnings. Only positive earnings produce a P/E.</p>'+
 '<p>StockLens uses available reporting dates. <b>'+r.peEstimated+'</b> valid months use an estimated publication date. Share adjustments, revisions and four-quarter sums can differ from annual reports.</p>';
 if(!$('method').open)$('method').showModal();
}
$('peHow').onclick=explain;$('openPE').onclick=explain;
let statementRows=[],accountMode='annual',accountCompany=null;
$('financials').onclick=()=>{
 if(!active)return;
 accountCompany=active;statementRows=[];
 $('statementTitle').textContent=active.t+'  ·  '+active.n;
 $('statementBio').textContent=active.description;
 $('accountTable').textContent=tr('Loading financial reports…');
 $('statementUnit').textContent=$('statementNotes').textContent='';
 $('sec').hidden=!active.cik;
 $('financialDialog').showModal();send('financials',{t:ticker});
};
$('sec').onclick=()=>send('link',{kind:'sec',cik:accountCompany.cik});
$('annual').onclick=()=>{accountMode='annual';drawTable()};
$('quarterly').onclick=()=>{accountMode='quarterly';drawTable()};
function showAccounts(v){if(v.t===accountCompany?.t){statementRows=v.accounts;drawTable()}}
function drawTable(){
 const c=accountCompany,annual=accountMode==='annual';
 $('annual').classList.toggle('on',annual);
 $('quarterly').classList.toggle('on',!annual);
 const rows=statementRows.filter(x=>x.period_type===accountMode);
 const recent=statementRows.find(x=>x.period_type==='TTM');
 const lastQuarter=statementRows.filter(x=>x.period_type==='quarterly').at(-1);
 if(annual&&recent&&(!rows.length||recent.report_date>rows.at(-1).report_date)){
  let trailing={...recent};
  if(lastQuarter?.report_date===recent.report_date)
   for(let k of ['cash','debt','assets','equity'])trailing[k]=lastQuarter[k];
  rows.push(trailing);
 }
 if(!rows.length){$('accountTable').textContent=tr('No '+accountMode+' statements are available for this company.');$('statementUnit').textContent=$('statementNotes').textContent='';return}
 const currency=rows.at(-1).currency||tr('Reported currency');
 $('statementUnit').textContent=isPersian()?'میلیون '+currency+' به‌جز سود هر سهم و درصدها':currency+' millions, except EPS and percentages';
 const data=[
  ['Revenue','revenue'],['Net income','income'],['Net margin','margin'],['Diluted EPS','eps'],
  ['Operating cash flow','cfo'],['Capital spending','capex'],['Free cash flow','fcf'],
  ['Cash & equivalents','cash'],['Total debt','debt'],['Net debt','nd'],['Total assets','assets'],['Equity','equity']];
 const headers=rows.map(r=>'<th dir="auto">'+tr(({annual:'FY',quarterly:'Quarter',TTM:'TTM'})[r.period_type])+'<small>'+date(r.report_date)+'</small></th>').join('');
 const html=data.map(([label,key])=>{
  const cells=rows.map(r=>{
   let val=key==='nd'?(r.debt!=null&&r.cash!=null?r.debt-r.cash:null):r[key];
   if(key==='capex'&&val!=null)val=Math.abs(val);
   let contradiction=key==='eps'&&val!=null&&r.income!=null&&val*r.income<0;
   if(contradiction)val=null;
   let text=val==null?'—':key==='margin'?fmt(val,1)+'%':key==='eps'?fmt(val,2):fmt(val/1e6,Math.abs(val)<1e7?2:Math.abs(val)<1e8?1:0);
   return '<td class="'+(val<0&&key!=='nd'?'down':'')+'" title="'+(contradiction?tr('Inconsistent EPS and net income signs'):val==null?tr('Not reported'):fmt(val,key==='eps'?4:2))+'">'+text+'</td>';
  }).join('');
  return '<tr class="'+(['revenue','cfo','cash'].includes(key)?'group':'')+'"><th dir="auto">'+tr(label)+'</th>'+cells+'</tr>';
 }).join('');
 $('accountTable').innerHTML='<table><thead><tr><th dir="auto">'+tr('Financials')+'</th>'+headers+'</tr></thead><tbody>'+html+'</tbody></table>';
 $('statementNotes').textContent=(annual&&recent?tr('TTM covers the trailing 12 months. Balance sheet values are period-end figures.')+' ':'')+
  tr('Free cash flow is operating cash flow less capital spending. Net debt is debt less cash and equivalents. Dashes indicate unavailable or inconsistent values.')+
  (c.fcfYield!=null?' '+tr('Latest free cash flow yield')+' '+financeNumber(fmt(c.fcfYield)+'%')+'.':'');
}

window.addEventListener('stocklens-language',()=>{
 if($('method').open)explain();
 if($('financialDialog').open&&accountCompany)drawTable();
});
