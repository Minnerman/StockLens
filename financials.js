'use strict';
function applyTheme(){
 document.documentElement.dataset.theme=theme;
 const dark=theme==='dark';
 $('themeText').textContent=dark?'Light mode':'Dark mode';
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
  b.textContent=names[key]+(sort===key?(direction===1?' ↑':' ↓'):'');
  b.title=['discount','medianDiscount'].includes(key)?order[key]+' P/E (%). Negative values are above the reference.':order[key];
 });
}
$('views').onclick=e=>{if(!e.target.dataset.view)return;view=e.target.dataset.view;viewHeaders();renderList();if(active)valuationHeader(active);save()};
function rowValues(r){
 if(view==='prices')return '<span>'+price(r.price)+'</span><span class="'+tone(r.change)+'">'+sign(r.change)+'</span><span>'+cap(r)+'</span>';
 const val=x=>x==null?'—':x>=10000?short(x):fmt(x,x>=1000?0:x>=100?1:2);
 const median=view==='median',gap=median?r.medianDiscount:r.discount;
 return '<span>'+val(r.pe)+'</span><span>'+val(median?r.peMedian:r.peAvg)+'</span><span class="'+tone(gap)+'" title="Positive means below the '+(median?'median':'average')+'">'+(gap==null?'—':fmt(gap,Math.abs(gap)>=100?0:2)+'%')+'</span>';
}
function homeCoverage(r){
 if(!r.homeMonths)return '';
 return 'Home-market prices account for '+r.homeMonths+' of the valid months'+
  (r.homeAnnual?', including '+r.homeAnnual+' based on annual EPS':'')+'.';
}
function valuationHeader(r){
 $('bio').textContent=r.description;$('bio').title=r.description;
 setText('peCurrent',r.eps!=null&&r.eps<=0?'N/M':peText(r.pe));
 setText('peAvg',peText(r.peAvg));setText('peMedian',peText(r.peMedian));
 const median=view==='median'||(view==='prices'&&[filter.medianDiscount,filter.peMedian].some(range=>range?.some(x=>x!=null)));
 const v=median?r.medianDiscount:r.discount,reference=median?'median':'average';
 setText('peDiff',v==null?'':(v===0?'At ':fmt(Math.abs(v))+'% '+(v>0?'below ':'above '))+reference,tone(v));
 const note=r.peMonths+' of 120 month-ends have positive earnings. '+r.peEstimated+' use an estimated reporting date. '+homeCoverage(r);
 $('peAvg').title=$('peMedian').title=$('peHow').title=note+' Click ⓘ for details.';
 $('peCurrent').title=r.peSrc+' · '+(r.epsPeriod?'Earnings through '+date(r.epsPeriod):'No matching earnings series');
}
function explain(){
 const r=active;if(!r)return;
 const cut=new Date(db.through.slice(0,7)+'-01T12:00Z');
 cut.setUTCMonth(cut.getUTCMonth()-1);const to=monthFmt.format(cut);
 cut.setUTCMonth(cut.getUTCMonth()-119);const from=monthFmt.format(cut);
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
 $('method').showModal();
}
$('peHow').onclick=explain;$('openPE').onclick=explain;
let statementRows=[],accountMode='annual',accountCompany=null;
$('financials').onclick=()=>{
 if(!active)return;
 accountCompany=active;statementRows=[];
 $('statementTitle').textContent=active.t+'  ·  '+active.n;
 $('statementBio').textContent=active.description;
 $('accountTable').textContent='Loading financial reports…';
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
 if(!rows.length){$('accountTable').textContent='No '+accountMode+' statements are available for this company.';$('statementUnit').textContent=$('statementNotes').textContent='';return}
 $('statementUnit').textContent=(rows.at(-1).currency||'Reported currency')+' millions, except EPS and percentages';
 const data=[
  ['Revenue','revenue'],['Net income','income'],['Net margin','margin'],['Diluted EPS','eps'],
  ['Operating cash flow','cfo'],['Capital spending','capex'],['Free cash flow','fcf'],
  ['Cash & equivalents','cash'],['Total debt','debt'],['Net debt','nd'],['Total assets','assets'],['Equity','equity']];
 const headers=rows.map(r=>'<th>'+({annual:'FY',quarterly:'Quarter',TTM:'TTM'})[r.period_type]+'<small>'+date(r.report_date)+'</small></th>').join('');
 const html=data.map(([label,key])=>{
  const cells=rows.map(r=>{
   let val=key==='nd'?(r.debt!=null&&r.cash!=null?r.debt-r.cash:null):r[key];
   if(key==='capex'&&val!=null)val=Math.abs(val);
   let contradiction=key==='eps'&&val!=null&&r.income!=null&&val*r.income<0;
   if(contradiction)val=null;
   let text=val==null?'—':key==='margin'?fmt(val,1)+'%':key==='eps'?fmt(val,2):fmt(val/1e6,Math.abs(val)<1e7?2:Math.abs(val)<1e8?1:0);
   return '<td class="'+(val<0&&key!=='nd'?'down':'')+'" title="'+(contradiction?'Inconsistent EPS and net income signs':val==null?'Not reported':fmt(val,key==='eps'?4:2))+'">'+text+'</td>';
  }).join('');
  return '<tr class="'+(['revenue','cfo','cash'].includes(key)?'group':'')+'"><th>'+label+'</th>'+cells+'</tr>';
 }).join('');
 $('accountTable').innerHTML='<table><thead><tr><th>Financials</th>'+headers+'</tr></thead><tbody>'+html+'</tbody></table>';
 $('statementNotes').textContent=(annual&&recent?'TTM covers the trailing 12 months. Balance sheet values are period-end figures. ':'')+
  'Free cash flow is operating cash flow less capital spending. Net debt is debt less cash and equivalents. Dashes indicate unavailable or inconsistent values.'+
  (c.fcfYield!=null?' Latest free cash flow yield '+fmt(c.fcfYield)+'%.':'');
}
