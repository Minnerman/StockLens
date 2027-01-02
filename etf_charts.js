'use strict';

// ETF chart panels are independent of the stock chart's ticker, zoom and filters.
(()=>{
window.addTranslations({
 'Compare ETFs':'مقایسهٔ صندوق‌ها','Compare':'مقایسه','Add ETF by ticker or name':'افزودن صندوق با نماد یا نام',
 'Remove ETF':'حذف صندوق','Up to 5 ETFs':'حداکثر ۵ صندوق','All five slots are in use':'هر پنج جایگاه پر است',
 'No other matches':'مورد دیگری پیدا نشد','Add another fund to compare':'صندوق دیگری برای مقایسه اضافه کنید',
 'Loading fund history…':'در حال دریافت سابقهٔ صندوق…','No prices available':'سابقهٔ قیمت موجود نیست',
 'No data in this period':'در این بازه داده‌ای موجود نیست','No shared dates':'تاریخ مشترکی وجود ندارد',
 'Price candles and volume':'شمع‌های قیمت و حجم معاملات','Showing closing prices only':'فقط قیمت‌های پایانی',
 'Vol':'حجم','Zoom out':'کوچک‌نمایی','Zoom in':'بزرگ‌نمایی',
 'Incomplete distribution history':'سابقهٔ پرداختی‌ها ناقص است',
 'Scroll to zoom · Drag to pan':'چرخش ماوس برای بزرگ‌نمایی · کشیدن برای جابه‌جایی',
 'Price change':'تغییر قیمت','Compare price performance with SPY, rebased at the first shared close':'مقایسهٔ عملکرد قیمت با SPY از اولین قیمت پایانی مشترک',
 'Growth of $10,000':'رشد ۱۰ هزار دلار','Distributions · 12M':'پرداختی ۱۲ ماهه','Distributions · year':'پرداختی سالانه',
 'Distribution yield':'بازده پرداختی','Price drawdown':'افت از اوج قیمت','Portfolio P/E':'نسبت P/E سبد',
 'First visible close = $10,000. Total return assumes reinvestment.':'ارزش آغازین در نخستین قیمت پایانی قابل مشاهده ۱۰ هزار دلار است. بازده کل با سرمایه‌گذاری مجدد محاسبه شده است.',
 'Price only':'فقط قیمت','Total return':'بازده کل','Distributions reinvested':'با سرمایه‌گذاری مجدد',
 'Closing price below its previous peak, including history before the visible period.':'افت قیمت پایانی از بالاترین قیمت تا آن تاریخ، با احتساب داده‌های پیش از بازهٔ نمایش.',
 'Cash distributed per share over the preceding twelve months.':'پرداخت نقدی به ازای هر واحد طی دوازده ماه گذشته.',
 'Trailing twelve-month distributions divided by the closing price.':'مجموع پرداختی دوازده ماه گذشته تقسیم بر قیمت پایانی.',
 'Reported portfolio valuations only. Historical holdings are not extrapolated.':'فقط ارزش‌گذاری‌های گزارش‌شدهٔ سبد. داده‌های ترکیب فعلی به گذشته تعمیم داده نشده است.',
 'Cash paid per share during each calendar year. The first and last years may be partial.':'مبلغ پرداختی هر واحد در هر سال میلادی. سال اول و آخر ممکن است ناقص باشند.',
 'Per share':'هر واحد','Partial years possible':'احتمال سال‌های ناقص','Worst visible':'بیشترین افت در بازه',
 'No historical P/E':'سابقهٔ P/E در دسترس نیست','SPY unavailable':'دادهٔ SPY موجود نیست',
 'Benchmark':'شاخص مبنا','Fund assets':'دارایی صندوق','Expense ratio':'کارمزد سالانه',
 'Window return':'بازده بازه','Window CAGR':'رشد مرکب سالانهٔ بازه','Max drawdown · window':'بیشترین افت در بازه',
 'Ending value':'ارزش پایانی','Trailing yield':'بازده ۱۲ ماهه','Top 10 weight':'وزن ۱۰ دارایی برتر',
 'Key figures':'ارقام اصلی','Top holdings':'بزرگ‌ترین دارایی‌ها','Holdings as of':'تاریخ ترکیب دارایی‌ها',
 'Shared observations':'داده‌های مشترک','Periods over one year are annualised.':'بازده دوره‌های بیش از یک سال به‌صورت سالانه محاسبه شده است.',
 'Common dates only. Drawdown uses closing prices within the period.':'فقط تاریخ‌های مشترک. افت بر اساس قیمت‌های پایانی همین دوره است.',
 'Price returns exclude distributions for all funds.':'بازده قیمت برای همهٔ صندوق‌ها بدون پرداختی‌ها محاسبه شده است.',
 'No history':'بدون سابقه','Monthly closes':'قیمت‌های پایانی ماهانه','No valid data':'دادهٔ معتبری در دسترس نیست',
 'Reported P/E':'نسبت P/E گزارش‌شده','From first common close':'از اولین قیمت پایانی مشترک',
 'ETF chart measure':'معیار نمودار صندوق','Open stock chart':'باز کردن نمودار سهم',
 'Compare up to five funds using the same dates':'مقایسهٔ حداکثر پنج صندوق در تاریخ‌های مشترک',
 'Estimated distributions':'پرداختی برآوردی','≈ Estimated distributions':'≈ پرداختی برآوردی','Estimated':'برآوردی',
 'Estimates from closing prices and total returns may be incomplete and include capital gains or return of capital.':'این برآورد بر پایهٔ قیمت پایانی و بازده کل است و ممکن است ناقص باشد یا سود فروش دارایی و بازگشت اصل سرمایه را نیز شامل شود.',
 'Volatility · 3Y':'نوسان ۳ ساله','Beta · 3Y':'بتای ۳ ساله','Holdings':'دارایی‌ها','CAGR':'رشد مرکب سالانه','Portfolio P/B':'نسبت P/B سبد',
 'Fund metrics use the latest available snapshot.':'شاخص‌های صندوق بر پایهٔ آخرین داده‌های موجود است.',
 'Choose a fund to begin':'برای شروع یک صندوق انتخاب کنید','Rebased price':'قیمت هم‌مقیاس',
 'Full common history':'کل سابقهٔ مشترک','Nearest monthly closes':'نزدیک‌ترین قیمت‌های پایانی ماهانه'
});

const valid=Number.isFinite;
const positive=x=>valid(x)&&x>0;
const fmt=(x,d=2)=>valid(x)?x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const dollars=x=>valid(x)?'$'+fmt(x,Math.abs(x)<1?4:2):'—';
const pct=(x,plus=false)=>valid(x)?(x>0&&plus?'+':'')+fmt(x)+'%':'—';
const multiple=x=>positive(x)?fmt(x)+'×':'—';
function compact(x){
 if(!valid(x))return '—';
 for(const [units,mult] of [['T',1e12],['B',1e9],['M',1e6],['K',1e3]]){
  if(Math.abs(x)>=mult)return fmt(x/mult,Math.abs(x)>=100*mult?0:1)+units;
 }
 return fmt(x,0);
}
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ltr=v=>'<bdi dir="ltr">'+escape(v)+'</bdi>';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const stamp=b=>b[6]||b[0];
const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const persianMonths=['ژانویه','فوریه','مارس','آوریل','مه','ژوئن','ژوئیه','اوت','سپتامبر','اکتبر','نوامبر','دسامبر'];
function day(date,how='day'){
 if(!date)return '—';
 const m=(isPersian()?persianMonths:months)[+date.slice(5,7)-1];
 return how==='day'?+date.slice(8,10)+' '+m+' '+date.slice(0,4):how==='month'?m+' '+date.slice(0,4):m+' '+date.slice(2,4);
}
function dataFor(details){
 return (details?.bars||[]).filter(b=>positive(b[4])&&stamp(b));
}
const ranges=[1,3,5,10,20,0];
const controls=()=>ranges.map(y=>'<button type="button" data-fcy="'+y+'">'+tr(y?y+'Y':'All')+'</button>').join('');
function yearsAgo(d,y){
 const target=+d.slice(0,4)-y,mmdd=d.slice(4);
 return target+(mmdd==='-02-29'&&new Date(Date.UTC(target,1,29)).getUTCMonth()!==1?'-02-28':mmdd);
}
function startOf(bars,years){
 if(!years||!bars.length)return 0;
 const from=yearsAgo(stamp(bars.at(-1)),years);
 const first=bars.findIndex(b=>stamp(b)>from);
 return first<0?0:first;
}
function colours(){
 const dark=document.documentElement.dataset.theme==='dark';
 return dark?{lines:['#70baff','#f7c66c','#49dfbb','#d69aff','#ff8894'],gain:'#3dd9ac',fall:'#ff7587',grid:'#263749',axis:'#3c5069',faint:'#9dadc2',label:'#e6edf9',pill:'#0e1a29'}:
  {lines:['#205fbc','#99610a','#007a62','#863db0','#ba354d'],gain:'#008569',fall:'#d6445a',grid:'#e5ebf1',axis:'#c7d5e3',faint:'#52687d',label:'#16293b',pill:'#ffffff'};
}
const methods={
 growth:['Growth of $10,000','First visible close = $10,000. Total return assumes reinvestment.'],
 dd:['Price drawdown','Closing price below its previous peak, including history before the visible period.'],
 dist:['Distributions · 12M','Cash distributed per share over the preceding twelve months.'],
 annual:['Distributions · year','Cash paid per share during each calendar year. The first and last years may be partial.'],
 yield:['Distribution yield','Trailing twelve-month distributions divided by the closing price.'],
 pe:['Portfolio P/E','Reported portfolio valuations only. Historical holdings are not extrapolated.']
};

// Use a single, consistent return basis for each displayed comparison.
function basis(groups){return groups.every(g=>g.length&&g.every(b=>positive(b[7])))?7:4}
function growth(data,column,initial=data[0]?.[column]){
 return data.map(b=>positive(initial)&&positive(b?.[column])?10000*b[column]/initial:null);
}
function spanOf(values,zero=false){
 let min=zero?0:Infinity,max=zero?0:-Infinity;
 for(const x of values){if(valid(x)){min=Math.min(min,x);max=Math.max(max,x)}}
 if(!Number.isFinite(min))return [0,1];
 if(min===max){const d=Math.abs(min*.02)||.1;return [min-d,max+d]}
 return [min,max];
}
function nice(n){
 const exp=Math.pow(10,Math.floor(Math.log10(n)));
 return ([1,2,2.5,5,10].find(k=>k*exp>=n)||10)*exp;
}
function plot(c,visible,hover,labels=false){
 const ctx=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight,dpr=window.devicePixelRatio||1;
 if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){
  c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
 }
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.clearRect(0,0,w,h);
 if(!w||h<8)return;
 const palette=colours(),left=4,right=w-(w<760?67:78),top=6,base=h-(labels?25:6);
 const dx=(right-left)/Math.max(1,visible.length),x=i=>left+dx*(i+.5);
 function line(x1,y1,x2,y2,colour,width=1){
  ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
 }
 function text(value,x1,y1,colour=palette.faint,align='right',bold=false){
  ctx.textBaseline='middle';ctx.textAlign=align;ctx.font=(bold?'600 ':'')+(w<760?'11px':'12px')+' system-ui,sans-serif';
  ctx.direction=/[\u0600-\u06ff]/.test(value)?'rtl':'ltr';
  ctx.fillStyle=colour;ctx.fillText(value,x1,y1);
 }
 function tag(label,y,colour,ink=palette.pill){
  const ty=clamp(y,10,base-8);
  ctx.fillStyle=colour;ctx.fillRect(right+1,ty-9,w-right-1,18);text(label,w-5,ty,ink,'right',true);
 }
 function empty(label){text(tr(label),right/2,base/2,palette.faint,'center')}
 function cursor(){
  if(hover==null||!visible[hover])return;
  const here=x(hover);
  ctx.setLineDash([4,4]);line(here,top,here,base,palette.faint);ctx.setLineDash([]);
  if(!labels)return;
  const label=day(stamp(visible[hover])),size=ctx.measureText(label).width+20;
  const sx=clamp(here-size/2,0,right-size);
  ctx.fillStyle=palette.label;ctx.fillRect(sx,base+2,size,22);text(label,sx+size/2,base+13,palette.pill,'center',true);
 }
 function grid(){
  const first=stamp(visible[0]),last=stamp(visible.at(-1));
  const days=(Date.parse(last)-Date.parse(first))/86400000;
  const byYear=days>365*4,yearStep=Math.max(1,Math.ceil(days/365/(right/59)));
  let prev='',lastX=-90;
  for(let i=0;i<visible.length;i++){
   const dt=stamp(visible[i]),xx=x(i),group=dt.slice(0,byYear?4:days>135?7:10);
   if(group===prev)continue;
   prev=group;
   if(xx<26||xx>right-28||xx-lastX<(byYear?54:78)||byYear&&+group%yearStep)continue;
   lastX=xx;
   line(xx,top,xx,base,palette.grid);
   if(labels)text(byYear?group:days>135?day(dt,'short'):day(dt).slice(0,-5),xx,base+14,palette.faint,'center');
  }
  line(right+.5,top,right+.5,base,palette.axis);
  if(labels)line(left,base+.5,right,base+.5,palette.axis);
 }
 function scale(values,format,{floor=base,log=false,zero=false,tagValue=null}={}){
  const unit=v=>log?Math.log(v):v;
  const [min,max]=spanOf(values,zero),span=unit(max)-unit(min)||.02;
  const low=unit(min)-span*.065,high=unit(max)+span*.065;
  const y=v=>top+(high-unit(v))*(floor-top)/(high-low);
  const divisions=clamp(Math.round((floor-top)/30),2,10);
  const step=nice((high-low)/divisions);
  for(let i=0;i<=divisions+1;i++){
   const value=log?Math.exp(low+i*(high-low)/divisions):(Math.ceil(low/step)+i)*step;
   const yp=y(value);
   if(yp<top-1||yp>floor+1||!valid(yp))continue;
   line(left,yp,right,yp,palette.grid);
   if(!valid(tagValue)||Math.abs(yp-y(tagValue))>15)text(format(value),w-4,yp);
  }
  return y;
 }
 function curve(values,y,colour,{dashed=false,fill=false,width=1.7,dots=false}={}){
  const trace=(i,j)=>{
   ctx.beginPath();ctx.moveTo(x(i),y(values[i]));
   for(let k=i+1;k<j;k++)ctx.lineTo(x(k),y(values[k]));
   if(dashed)ctx.setLineDash([4,3]);
   ctx.lineWidth=width;ctx.strokeStyle=colour;ctx.stroke();ctx.setLineDash([]);
   if(fill&&j>i+1){
    const wash=ctx.createLinearGradient(0,top,0,base);
    wash.addColorStop(0,colour+'2a');wash.addColorStop(1,colour+'05');
    ctx.lineTo(x(j-1),base);ctx.lineTo(x(i),base);ctx.closePath();ctx.fillStyle=wash;ctx.fill();
   }
   for(let k=i;k<j;k++){
    if(k!==hover&&k!==j-1&&!dots)continue;
    ctx.fillStyle=colour;ctx.beginPath();ctx.arc(x(k),y(values[k]),hover===k?3.5:2.3,0,2*Math.PI);ctx.fill();
   }
  };
  for(let i=0;i<values.length;){
   if(!valid(values[i])){i++;continue}
   const start=i++;
   while(i<values.length&&valid(values[i]))i++;
   trace(start,i);
  }
 }
 if(visible.length)grid();
 return {w,h,ctx,palette,x,dx,left,right,base,top,line,tag,text,empty,scale,curve,cursor};
}

function hasCandle(b){return positive(b[1])&&positive(b[2])&&positive(b[3])}
function candlePlot(surface,v,spyPrices,log){
 const {w,ctx,palette:p,x,dx,right,base,line,text,tag,scale,curve,cursor}=surface;
 const vmax=Math.max(...v.map(b=>b[5]||0)),width=clamp(dx*.7,.8,23);
 const divider=vmax?Math.round(base*.79):base,last=v.at(-1)[4];
 const bounds=v.flatMap(b=>hasCandle(b)?[b[2],b[3]]:[b[4]]);
 const y=scale(bounds.concat(spyPrices),a=>fmt(a,Math.abs(a)<1?4:2),{floor:divider-8,log,tagValue:last});
 if(vmax)line(4,divider,right,divider,p.axis);
 for(let i=0;i<v.length;i++){
  const b=v[i],colour=b[4]>=(b[1]??v[i-1]?.[4]??b[4])?p.gain:p.fall;
  const xx=Math.floor(x(i))+.5;
  if(hasCandle(b)){
   line(xx,y(b[2]),xx,y(b[3]),colour,dx>9?1.4:1);
   ctx.fillStyle=colour;ctx.fillRect(xx-width/2,Math.min(y(b[1]),y(b[4])),width,Math.max(1,Math.abs(y(b[1])-y(b[4]))));
  }
  if(vmax&&positive(b[5])){
   ctx.fillStyle=colour+'88';
   const height=b[5]/vmax*(base-divider-4);
   ctx.fillRect(xx-width/2,base-height,width,height);
  }
 }
 // Preserve all known candles when a secondary OHLC feed lags the latest closes.
 curve(v.map(b=>hasCandle(b)?null:b[4]),y,p.lines[0]);
 if(spyPrices.length)curve(spyPrices,y,p.lines[1],{dashed:true});
 line(4,base,right,base,p.axis);
 if(vmax)text(tr('Vol'),w-4,divider+9);
 if(base-divider>=27)text(compact(vmax||null),w-4,base-8);
 const color=last>=(v.at(-1)[1]??v.at(-2)?.[4]??last)?p.gain:p.fall;
 ctx.setLineDash([4,4]);line(4,y(last),right,y(last),color+'99');ctx.setLineDash([]);
 tag(fmt(last,last<1?4:2),y(last),color);
 cursor();
}

function priceHistory(visible,history){
 // Respect the actual report date, even if month-end falls on a weekend.
 // Never carry today's valuation back through unreported periods.
 const key=d=>step==='M'?d.slice(0,7):d;
 const points=(history||[]).filter(d=>positive(d[1])).slice().sort((a,b)=>a[0].localeCompare(b[0]));
 let i=0;
 return visible.map(b=>{
  while(i<points.length&&key(points[i][0])<=key(stamp(b)))i++;
  const p=points[i-1];
  return p&&key(p[0])>=key(b[0])?p:null;
 });
}
function lowerPlot(surface,v,data,mode,spy,hover,row,header){
 const {palette:p,right,ctx,scale,x,dx,curve,line,cursor,empty,base}=surface;
 const pos=hover??v.length-1;
 let values,other=[],suffix='',format=dollars,colour=p.lines[0];
 let area=false,bars=false,refs=[];
 switch(mode){
  case 'growth': {
   const column=basis([v]);
   values=growth(v,column);
   suffix=tr(column===7?'Distributions reinvested':'Price only');
   // The overlay and the fund must start at exactly the same valuation date.
   if(spy.length&&positive(spy[0]?.[column]))other=growth(spy,column);
   else if(spy.length)suffix+=' · '+tr('SPY unavailable');
   area=true;break;
  }
  case 'dd':
   values=v.map(b=>valid(b[10])?-Math.abs(b[10]):null);
   format=pct;colour=p.fall;bars=true;
   if(values.some(valid))suffix=tr('Worst visible')+' \u2066'+pct(spanOf(values)[0])+'\u2069';
   break;
  case 'dist':
   values=v.map(b=>b[8]);suffix=tr('Per share');colour=p.gain;area=true;break;
  case 'yield':
   values=v.map(b=>b[9]);format=pct;colour=p.lines[1];area=true;break;
  case 'annual':{
   const sums=new Map();
   for(const [dt,cash] of data.dist||[]){
    const yr=dt.slice(0,4);
    if(valid(cash))sums.set(yr,(sums.get(yr)||0)+cash);
   }
   values=v.map(b=>sums.get(stamp(b).slice(0,4)));
   colour=p.gain;suffix=tr('Partial years possible');bars=true;break;
  }
  case 'pe':{
   const history=priceHistory(v,data.peHistory);
   values=history.map(p=>p?.[1]);format=multiple;colour=p.lines[3];
   if(history[pos])suffix=day(history[pos][0]);
   refs=[[row.peAvg,p.lines[1],'10Y average'],[row.peMedian,p.lines[0],'10Y median']].filter(r=>positive(r[0]));
   break;
  }
 }
 const income=['dist','annual','yield'].includes(mode),estimated=data.distEstimated&&income;
 if(estimated)suffix=tr('Estimated')+(suffix?' · '+suffix:'');
 header.title=tr(methods[mode][1])+(estimated?' '+tr('Estimates from closing prices and total returns may be incomplete and include capital gains or return of capital.'):'');
 header.querySelector('select').title=header.title;
 const dataAvailable=values.some(valid);
 header.querySelector('strong').textContent=(estimated&&valid(values[pos])?'≈ ':'')+(mode==='annual'?stamp(v[pos]).slice(0,4)+' · ':'')+format(values[pos]);
 header.querySelector('strong').style.color=colour;
 const notes=[escape(suffix),...refs.map(([val,c,label])=>'<span style="color:'+c+'">'+tr(label)+' '+ltr(multiple(val))+'</span>')];
 if(other.length)notes.push('<span dir="ltr" style="color:'+p.lines[1]+'">SPY '+ltr(format(other[pos]))+'</span>');
 header.querySelector('small').innerHTML=dataAvailable?notes.filter(Boolean).join(' · '):'';
 if(!dataAvailable){
  empty(mode==='pe'?'No historical P/E':income&&data.distIncomplete?'Incomplete distribution history':'No data in this period');cursor();return;
 }
 const shortLabel=value=>Math.abs(value)>=1e4&&format===dollars?'$'+compact(value):format(value);
 const y=scale(values.concat(other,refs.map(r=>r[0])),shortLabel,{zero:bars});
 for(const [ref,c] of refs){
  ctx.setLineDash([4,4]);line(4,y(ref),right,y(ref),c);ctx.setLineDash([]);
 }
 if(bars){
  const zero=y(0);
  for(let i=0;i<v.length;){
   let next=i+1;
   if(mode==='annual')while(next<v.length&&stamp(v[next]).slice(0,4)===stamp(v[i]).slice(0,4))next++;
   const value=values[i];
   if(valid(value)){
    const width=clamp(dx*(next-i)*.77,.8,94),xx=(x(i)+x(next-1))/2;
    ctx.fillStyle=colour+(pos>=i&&pos<next?'':'bb');
    ctx.fillRect(xx-width/2,Math.min(y(value),zero),width,Math.max(1,Math.abs(y(value)-zero)));
   }
   i=next;
  }
  line(4,zero,right,zero,p.axis);
 }else{
  curve(values,y,colour,{fill:area,dots:mode==='pe'&&v.length<80});
  if(other.length)curve(other,y,p.lines[1],{dashed:true});
 }
 cursor();
}

let root,api,chart,dialog,release,rangeBar,quote,axis,panels,priceCanvas,frame=0;
let fund=null,details=null,candles=[],spyBars=new Map(),step='M',range=10,left=0,right=0;
let log=false,benchmark=false,pointer=null,drag=null,loading=false,serial=0;
const choices=['growth','dd'];
const groupOptions=()=>Object.entries(methods).map(([k,v])=>'<option value="'+k+'">'+tr(v[0])+'</option>').join('');
function labels(){
 const modes={M:'Monthly',W:'Weekly',D:'Daily'};
 for(const b of chart.querySelectorAll('[data-step]'))b.textContent=tr(modes[b.dataset.step]);
 rangeBar.innerHTML=controls();
 const spy=chart.querySelector('[data-action=spy]');
 spy.title=tr('Compare price performance with SPY, rebased at the first shared close');
 const logBtn=chart.querySelector('[data-action=log]');
 logBtn.title=tr('Logarithmic price axis');logBtn.textContent=tr('Log');
 const compareBtn=chart.querySelector('[data-action=compare]');
 compareBtn.textContent=tr('Compare');compareBtn.title=tr('Compare up to five funds using the same dates');
 priceCanvas.setAttribute('aria-label',tr('Price candles and volume'));
 for(const [i,panel] of panels.entries()){
  panel.select.innerHTML=groupOptions();
  panel.select.value=choices[i];
  panel.select.setAttribute('aria-label',tr('ETF chart measure')+' '+(i+1));
  panel.select.title=tr(methods[choices[i]][1]);
  panel.canvas.setAttribute('aria-label',tr(methods[choices[i]][0]));
 }
 axis.querySelector('[data-action=reset]').textContent=tr('Reset');
 axis.querySelector('[data-action=more]').title=tr('Zoom in');
 axis.querySelector('[data-action=less]').title=tr('Zoom out');
 axis.querySelector('small').textContent=tr('Scroll to zoom · Drag to pan');
}
function sync(){
 chart.querySelector('[data-action=compare]').disabled=!fund;
 for(const b of chart.querySelectorAll('[data-step],[data-fcy],[data-action=log],[data-action=spy]')){
  const on=b.hasAttribute('data-step')?step===b.dataset.step:
    b.hasAttribute('data-fcy')?range===+b.dataset.fcy&&!chart.classList.contains('fc-custom'):
    b.dataset.action==='log'?log:benchmark&&fund?.t!=='SPY';
  b.setAttribute('aria-pressed',String(on));
  if(b.dataset.action==='spy')b.disabled=fund?.t==='SPY'||!api.rows().some(r=>r.t==='SPY');
 }
}
function queue(){
 if(!frame)frame=requestAnimationFrame(()=>{frame=0;render()});
}
function reset(){
 left=startOf(candles,range);right=candles.length;pointer=drag=null;
 chart.classList.remove('fc-custom');sync();queue();
}
function zoom(factor,anchor=.5){
 if(!candles.length)return;
 const width=right-left,n=clamp(Math.round(width*factor),Math.min(4,candles.length),candles.length);
 left=clamp(Math.round(left+(width-n)*anchor),0,candles.length-n);right=left+n;
 pointer=drag=null;chart.classList.add('fc-custom');sync();queue();
}
function fraction(c,e){
 const rect=c.getBoundingClientRect();
 return clamp((e.clientX-rect.left-4)/(rect.width-(rect.width<760?71:82)),0,1);
}
function attachCanvas(c){
 c.addEventListener('pointermove',e=>{
  if(!candles.length)return;
  const f=fraction(c,e);
  if(drag&&drag.id===e.pointerId){
   const n=right-left;
   left=clamp(drag.start+Math.round((drag.f-f)*n),0,candles.length-n);
   right=left+n;pointer=null;
   if(left!==drag.start){chart.classList.add('fc-custom');sync()}
  }else pointer=Math.min(right-left-1,Math.floor(f*(right-left)));
  queue();
 });
 c.addEventListener('pointerdown',e=>{
  if(e.button!==0||!candles.length)return;
  drag={id:e.pointerId,f:fraction(c,e),start:left};c.setPointerCapture(e.pointerId);
  c.style.cursor='grabbing';
 });
 c.addEventListener('lostpointercapture',()=>{drag=null;c.style.cursor='crosshair'});
 c.addEventListener('pointerleave',()=>{pointer=null;queue()});
 c.addEventListener('wheel',e=>{
  if(!candles.length||e.ctrlKey||e.metaKey)return;
  e.preventDefault();zoom(e.deltaY>0?1.22:.8,fraction(c,e));
 },{passive:false});
 c.addEventListener('dblclick',reset);
}
function render(){
 if(!chart.clientWidth||!chart.clientHeight)return;
 const v=candles.slice(left,right),cur=v[pointer??v.length-1];
 const main=plot(priceCanvas,v,pointer);
 if(!main)return;
 if(!cur){
  main.empty(loading?'Loading fund history…':'No prices available');
  quote.textContent='';axis.querySelector('span').textContent='';
  for(const panel of panels){
   plot(panel.canvas,[],null);panel.head.querySelector('strong').textContent='';
   panel.head.querySelector('small').textContent='';
  }
  return;
 }
 const spyOn=benchmark&&fund.t!=='SPY',spy=spyOn?v.map(b=>spyBars.get(stamp(b))):[];
 const scaled=spy[0]&&spy.at(-1)?spy.map(b=>b?b[4]*v[0][4]/spy[0][4]:null):[];
 const change=100*(v.at(-1)[4]/v[0][4]-1);
 const labels=isPersian()?['آغاز','بیشینه','کمینه','پایان']:['O','H','L','C'];
 const quoteInfo=!hasCandle(cur)?tr('Showing closing prices only')+' '+ltr(dollars(cur[4])):
  labels.map((label,i)=>label+' '+ltr(fmt(cur[i+1],cur[i+1]<1?4:2))).join('　');
 const stampText=step==='M'?day(stamp(cur),'month'):day(stamp(cur));
 quote.innerHTML='<strong>'+escape(stampText)+'</strong><span>'+quoteInfo+'</span>'+(valid(cur[5])?'<span>'+tr('Vol')+' '+ltr(compact(cur[5]))+'</span>':'')+
  (spyOn?'<span class="fc-spy" title="'+tr('From first common close')+'">'+(scaled.length?'SPY '+ltr(pct(100*(spy.at(-1)[4]/spy[0][4]-1),true)):tr('SPY unavailable'))+'</span>':'')+
  '<b class="'+(change<0?'down':'up')+'" dir="ltr" title="'+tr('Price change')+'">'+pct(change,true)+'</b>';
 candlePlot(main,v,scaled,log);
 for(const [i,panel] of panels.entries()){
  const s=plot(panel.canvas,v,pointer,i===1);
  if(s)lowerPlot(s,v,details,choices[i],spy,pointer,fund,panel.head);
 }
 axis.querySelector('span').textContent=day(stamp(v[0]))+' – '+day(stamp(v.at(-1)));
}
async function fetchSpy(){
 const id=serial;
 if(!benchmark||fund?.t==='SPY'||!api.rows().some(r=>r.t==='SPY'))return;
 try{
  const data=await api.details('SPY',step);
  if(id!==serial||!benchmark)return;
  spyBars=new Map(dataFor(data).map(b=>[stamp(b),b]));queue();
 }catch{if(id===serial){spyBars.clear();queue()}}
}
async function load(row,initial){
 const id=++serial;
 fund=row;details=null;spyBars.clear();candles=[];loading=true;reset();
 try{
  const result=initial&&step==='M'?initial:await api.details(row.t,step);
  if(id!==serial)return;
  details=result;
 }catch{if(id===serial)details=null}
 if(id!==serial)return;
 loading=false;
 if(details?.row)fund={...row,...details.row};
 candles=dataFor(details);
 reset();fetchSpy();
}
function clear(){
 serial++;fund=details=null;spyBars.clear();candles=[];loading=false;
 if(chart)reset();
}
function onClick(e){
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.step&&step!==b.dataset.step){
  step=b.dataset.step;if(fund)load(fund);else sync();return;
 }
 if(b.hasAttribute('data-fcy')){range=+b.dataset.fcy;reset();return}
 switch(b.dataset.action){
  case 'more': zoom(.8);break;
  case 'less': zoom(1.22);break;
  case 'reset': reset();break;
  case 'spy': benchmark=!benchmark;spyBars.clear();sync();fetchSpy();queue();break;
  case 'log': log=!log;sync();queue();break;
  case 'compare': if(fund)compare(fund);break;
 }
}

// Comparison uses exact, shared monthly close dates. Never pad a new fund
// with pre-inception data or splice a price return onto a total-return line.
function align(entries){
 const maps=entries.map(e=>new Map(dataFor(e.detail).map(b=>[stamp(b),b])));
 const available=maps.map((m,i)=>m.size>=2?i:-1).filter(i=>i>=0);
 const dates=available.length?[...maps[available[0]].keys()].filter(d=>available.every(i=>maps[i].has(d))).sort():[];
 const groups=maps.map(map=>map.size<2?[]:dates.map(d=>map.get(d)));
 return {dates,groups,available,column:basis(groups.filter(g=>g.length))};
}
function comparisonStart(dates,n){
 if(!n||!dates.length)return 0;
 const target=yearsAgo(dates.at(-1),n);
 // In a partial month, the preceding monthly close may be nearer than
 // the end of the matching month. Avoid jumping back to all-time history.
 let distance=18*86400000,index=-1;
 for(let i=0;i<dates.length;i++){
  const gap=Math.abs(Date.parse(dates[i])-Date.parse(target));
  if(gap<=distance){index=i;distance=gap}
 }
 return index;
}
function annual(data,column,years){
 if(data.length<2)return null;
 const first=data[0],last=data.at(-1),ratio=last[column]/first[column];
 if(years===1)return (ratio-1)*100;
 const days=(Date.parse(stamp(last))-Date.parse(stamp(first)))/86400000;
 return days<360?null:100*(Math.pow(ratio,365.2425/days)-1);
}
function worst(data){
 if(data.length<2)return null;
 let high=0,low=0;
 for(const b of data){
  const p=b[4];high=Math.max(p,high);low=Math.min(low,100*(p/high-1));
 }
 return low;
}
let selected=[],comparison=null,compareRange=10,compareCursor=null;
function headerChips(){
 const pal=colours(),chips=dialog.querySelector('.fc-chips');
 chips.innerHTML=selected.map((entry,i)=>
   '<div style="--fc-series:'+pal.lines[i]+'" title="'+escape(entry.row.n)+'">'+
   '<bdi dir="ltr">'+escape(entry.row.t)+'</bdi> <b dir="ltr"></b>'+
   '<button type="button" data-fcremove="'+i+'" title="'+tr('Remove ETF')+'" aria-label="'+tr('Remove ETF')+' '+escape(entry.row.t)+'">×</button></div>').join('');
}
function compareTable(){
 const {dates,groups,column,series,values}=comparison;
 const columns=selected.map(e=>e.row),tag=row=>ltr(row.t);
 const section=(heading,data)=>'<tr class="fc-section"><th colspan="'+(columns.length+1)+'">'+tr(heading)+'</th></tr>'+data;
 const row=(label,fn)=>'<tr><th scope="row">'+label+'</th>'+columns.map((item,i)=>'<td>'+fn(item,i)+'</td>').join('')+'</tr>';
 const numeric=(label,fn)=>row(tr(label),(r,i)=>ltr(fn(r,i)));
 let body='<thead><tr><th scope="col">'+tr('Monthly closes')+'</th>'+columns.map((r,i)=>
  '<th scope="col" style="color:'+colours().lines[i]+'">'+tag(r)+'</th>').join('')+'</tr></thead><tbody>';
 body+=numeric('Ending value',(_,i)=>dollars(values[i].at(-1)));
 body+=numeric('Window return',(_,i)=>pct(values[i].at(-1)/100-100,true));
 body+=numeric('Window CAGR',(_,i)=>pct(annual(series[i],column),true));
 body+=numeric('Max drawdown · window',(_,i)=>pct(worst(series[i])));
 for(const n of ranges.filter(Boolean)){
  const initial=comparisonStart(dates,n);
  body+=numeric(tr(n+'Y')+' '+(n===1?tr(column===7?'Total return':'Price change'):tr('CAGR')),
    (_,i)=>initial<0?'—':pct(annual(groups[i].slice(initial),column,n),true));
 }
 body+=section('Key figures',
  numeric('Fund assets',r=>valid(r.aum)?'$'+compact(r.aum*1e6):'—')+
  numeric('Expense ratio',r=>pct(r.expense))+
  numeric('Trailing yield',r=>(r.divEstimated&&valid(r.div)?'≈ ':'')+pct(r.div))+
  numeric('Portfolio P/E',r=>multiple(r.pe))+
  numeric('Portfolio P/B',r=>multiple(r.pb))+
  numeric('Volatility · 3Y',r=>pct(r.volatility))+
  numeric('Beta · 3Y',r=>fmt(r.beta))+
  numeric('Holdings',r=>fmt(r.holdingsCount,0))+
  numeric('Top 10 weight',r=>pct(r.top10))+
  row(tr('Benchmark'),r=>'<bdi>'+escape(r.benchmark||'—')+'</bdi>'));
 const top=selected.map(e=>(e.detail?.holdings||[]).slice().sort((a,b)=>(b.w??-Infinity)-(a.w??-Infinity)).slice(0,10));
 const shown=Math.max(0,...top.map(a=>a.length));
 let holdings=row(tr('Holdings as of'),r=>ltr(r.holdingsDate||'—'));
 if(!shown)holdings=row(tr('No valid data'),()=> '—');
 for(let k=0;k<shown;k++)holdings+=row(String(k+1),(_,i)=>{
  const h=top[i][k];
  if(!h)return '—';
  const name=escape(h.t||h.n||'—'),title=escape(h.n||h.t||'');
  const link=h.t&&api.hasStock?.(h.t)?
   '<button type="button" title="'+tr('Open stock chart')+' · '+title+'" data-fcstock="'+escape(h.t)+'">'+name+'</button>':
   '<span title="'+title+'">'+name+'</span>';
  return '<div class="fc-holding" dir="ltr">'+link+' '+ltr(pct(h.w))+'</div>';
 });
 body+=section('Top holdings',holdings);
 dialog.querySelector('table').innerHTML=body+'</tbody>';
}
function compareGraph(){
 if(!dialog?.open||!comparison||!selected.length)return;
 const {series,values,visible,available}=comparison;
 const plotArea=plot(dialog.querySelector('canvas'),visible,compareCursor,true);
 if(!plotArea)return;
 if(visible.length<2)plotArea.empty('No shared dates');
 else{
  const {scale,curve,cursor,palette}=plotArea;
  const y=scale(values.flat(),n=>'$'+compact(n));
  values.forEach((v,i)=>{if(v.length)curve(v,y,palette.lines[i],{width:2})});
  cursor();
 }
 const pos=compareCursor??visible.length-1;
 dialog.querySelectorAll('.fc-chips b').forEach((b,i)=>{
  b.textContent=available.includes(i)?dollars(values[i][pos]):tr('No history');
 });
}
function renderComparison(){
 if(!dialog?.open)return;
 headerChips();
 const search=dialog.querySelector('.fc-find input'),table=dialog.querySelector('table');
 search.disabled=selected.length>=5;
 search.placeholder=tr(search.disabled?'All five slots are in use':'Add ETF by ticker or name');
 dialog.querySelector('.fc-find small').textContent=selected.length+' / 5';
 const summary=dialog.querySelector('.fc-comparison-meta'),hint=dialog.querySelector('.fc-hint');
 compareCursor=null;
 const waiting=selected.some(e=>e.pending);
 dialog.querySelector('.fc-viz').hidden=!selected.length||waiting;
 table.hidden=waiting||!selected.length;hint.hidden=waiting||!selected.length;
 dialog.querySelectorAll('[data-fcy]').forEach(b=>{
  b.disabled=waiting||!selected.length;
  b.setAttribute('aria-pressed',String(+b.dataset.fcy===compareRange));
 });
 if(waiting||!selected.length){
  summary.textContent=tr(waiting?'Loading fund history…':'Choose a fund to begin');
  comparison=null;return;
 }
 const aligned=align(selected),{groups,dates,column,available}=aligned;
 const initial=comparisonStart(dates,compareRange),idx=Math.max(0,initial);
 const series=groups.map(g=>dates.length-idx<2?[]:g.slice(idx));
 const visible=series[available[0]]||[];
 const values=series.map(g=>growth(g,column));
 comparison={...aligned,series,visible,values};
 const basisLabel=tr(column===7?'Total return':'Price only');
 summary.innerHTML=visible.length>=2?
   '<b>'+tr('Growth of $10,000')+'</b> · '+basisLabel+' · '+(initial<0?tr('Full common history')+' · ':'')+ltr(day(dates[idx])+' – '+day(dates.at(-1)))+' · '+(dates.length-idx)+' '+tr('Shared observations'):'';
 hint.textContent=(column===4?tr('Price returns exclude distributions for all funds.')+' ':'')+
  tr('Common dates only. Drawdown uses closing prices within the period.')+' '+tr('Nearest monthly closes')+'. '+tr('Periods over one year are annualised.')+' '+tr('Fund metrics use the latest available snapshot.')+
  (selected.some(e=>e.row.divEstimated)?' '+tr('≈ Estimated distributions'):'');
 compareGraph();compareTable();
}
async function addFund(row){
 if(!row||selected.length>=5||selected.some(s=>s.row.t===row.t))return;
 const entry={row,pending:true,detail:null};
 selected.push(entry);renderComparison();
 try{
  const result=await api.details(row.t,'M');
  entry.detail=result;
  if(result?.row)entry.row={...row,...result.row};
 }catch{/* This column keeps the available snapshot even when its history is missing. */}
 entry.pending=false;
 if(selected.includes(entry))renderComparison();
}
function compare(row,others){
 if(!row)return;
 const pool=api.rows(),get=t=>pool.find(r=>r.t===t);
 // Opening from another fund prepends it and retains previous choices when possible.
 const previous=others??selected.map(e=>get(e.row.t));
 selected=[];comparison=null;compareCursor=null;compareRange=range;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 dialog.querySelector('input').value='';
 dialog.querySelector('.fc-matches').hidden=true;
 addFund(row);
 for(const other of previous)addFund(typeof other==='string'?get(other):other);
 if(selected.length<5)dialog.querySelector('input').focus({preventScroll:true});
}
function mountCompare(){
 dialog=document.createElement('dialog');
 dialog.className='fc-dialog';
 dialog.setAttribute('aria-labelledby','fcTitle');
 dialog.innerHTML='<div class="fc-head"><h3 id="fcTitle"></h3><div class="fc-find"><input type="search" dir="auto" maxlength="80" autocomplete="off"><small></small><div class="fc-matches" hidden></div></div>'+
  '<div class="fc-range"></div><button class="fc-close" type="button">×</button></div>'+
  '<div class="fc-chips"></div><div class="fc-comparison-meta" role="status"></div><div class="fc-viz"><canvas></canvas></div>'+
  '<div class="fc-hint"></div><table></table>';
 document.body.appendChild(dialog);
 const input=dialog.querySelector('input'),hits=dialog.querySelector('.fc-matches');
 let options=[],idx=0;
 function hide(){hits.hidden=true;options=[]}
 function choose(i){
  const item=options[i];
  input.value='';hide();addFund(item);
 }
 function search(){
  const q=input.value.trim().toLowerCase();
  if(!q||input.disabled)return hide();
  const matches=api.rows().filter(r=>!selected.some(item=>item.row.t===r.t)&&
    (r.t+' '+r.n).toLowerCase().includes(q));
  const rank=r=>r.t.toLowerCase()===q?0:r.t.toLowerCase().startsWith(q)?1:2;
  options=matches.sort((a,b)=>rank(a)-rank(b)||(b.aum||0)-(a.aum||0)).slice(0,7);idx=0;
  hits.innerHTML=options.length?options.map((r,i)=>
   '<button type="button" dir="ltr" data-fcresult="'+i+'" aria-selected="'+(i===idx)+'"><b>'+escape(r.t)+'</b> '+escape(r.n)+'</button>').join(''):
   '<div>'+tr('No other matches')+'</div>';
  hits.hidden=false;
 }
 input.oninput=input.onfocus=search;
 input.onblur=hide;hits.onmousedown=e=>e.preventDefault();
 input.onkeydown=e=>{
  if(hits.hidden)return;
  if(e.key==='Escape'){e.preventDefault();hide();return}
  if(!options.length)return;
  if(e.key==='Enter'){e.preventDefault();choose(idx);return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();idx=(idx+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;
   [...hits.children].forEach((b,i)=>b.setAttribute('aria-selected',String(i===idx)));
  }
 };
 dialog.onclick=e=>{
  const button=e.target.closest('button');if(!button)return;
  const d=button.dataset;
  if(button.classList.contains('fc-close'))dialog.close();
  else if('fcresult' in d)choose(+d.fcresult);
  else if('fcremove' in d){
   selected.splice(+d.fcremove,1);renderComparison();
   if(!selected.length)input.focus();
  }
  else if('fcy' in d){compareRange=+d.fcy;renderComparison()}
  else if(d.fcstock){dialog.close();api.stock(d.fcstock)}
 };
 const c=dialog.querySelector('canvas');
 c.onpointermove=e=>{
  const n=comparison?.visible.length;
  if(!n)return;
  compareCursor=Math.min(n-1,Math.floor(fraction(c,e)*n));compareGraph();
 };
 c.onpointerleave=()=>{compareCursor=null;compareGraph()};
}
function compareLabels(){
 dialog.querySelector('h3').textContent=tr('Compare ETFs');
 dialog.querySelector('.fc-close').setAttribute('aria-label',tr('Close'));
 dialog.querySelector('input').setAttribute('aria-label',tr('Add ETF by ticker or name'));
 dialog.querySelector('canvas').setAttribute('aria-label',tr('Growth of $10,000'));
 dialog.querySelector('.fc-range').innerHTML=controls();
 if(dialog.open)renderComparison();
}
function mount(container,options){
 api=options;
 if(root===container&&chart)return;
 release?.();
 root=container;
 root.innerHTML='<section class="fc-chart"><div class="fc-tools"><div class="fc-steps">'+
  ['M','W','D'].map(key=>'<button type="button" data-step="'+key+'"></button>').join('')+
  '</div><div class="fc-range"></div><div class="fc-end">'+
  '<button type="button" data-action="spy">SPY</button><button type="button" data-action="log"></button>'+
  '<button type="button" data-action="compare"></button></div></div>'+
  '<div class="fc-quote"></div><div class="fc-plot fc-price"><canvas></canvas></div>'+
  [0,1].map(i=>'<div class="fc-caption"><select></select><strong dir="ltr"></strong><small></small></div>'+
   '<div class="fc-plot fc-sub"><canvas></canvas></div>').join('')+
  '<div class="fc-axis"><div dir="ltr"><button type="button" data-action="less">−</button><button type="button" data-action="reset"></button><button type="button" data-action="more">+</button></div><span></span><small></small></div></section>';
 chart=root.firstElementChild;rangeBar=chart.querySelector('.fc-range');quote=chart.querySelector('.fc-quote');
 axis=chart.querySelector('.fc-axis');priceCanvas=chart.querySelector('.fc-price canvas');
 panels=[...chart.querySelectorAll('.fc-caption')].map((head,i)=>{
  const select=head.querySelector('select'),canvas=head.nextElementSibling.querySelector('canvas');
  select.onchange=()=>{
   choices[i]=select.value;
   select.title=tr(methods[select.value][1]);
   canvas.setAttribute('aria-label',tr(methods[select.value][0]));queue();
  };
  return {head,select,canvas};
 });
 chart.onclick=onClick;
 for(const canvas of chart.querySelectorAll('canvas'))attachCanvas(canvas);
 mountCompare();
 const localise=()=>{labels();sync();compareLabels();queue()};
 localise();window.addEventListener('stocklens-language',localise);
 const resize=new ResizeObserver(()=>{
  chart.classList.toggle('fc-tight',chart.clientWidth<750);
  chart.classList.toggle('fc-small',chart.clientWidth<600);
  queue();compareGraph();
 });
 resize.observe(root);resize.observe(dialog.querySelector('.fc-viz'));
 const theme=new MutationObserver(()=>{queue();renderComparison()});
 theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 release=()=>{theme.disconnect();resize.disconnect();dialog.remove();window.removeEventListener('stocklens-language',localise)};
}
window.ETFCharts={mount,show:load,clear,compare};
})();
