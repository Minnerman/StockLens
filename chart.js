'use strict';
const canvas=$('chart'),peCanvas=$('pechart'),epsCanvas=$('epschart');
const chartPanels=[canvas,peCanvas,epsCanvas].filter(Boolean);
let start=0,end=0,hover=null,drag=null,frame=0,box={w:1,h:1};
window.addTranslations({
 'Est. USD':'دلار برآوردی','Vol':'حجم','Volume':'حجم','US volume':'حجم آمریکا',
 'Reconstructed USD prices':'قیمت‌های بازسازی‌شده به دلار',
 'Number of visible bars':'تعداد شمع‌های قابل مشاهده',
 'Trailing loss':'زیان ۱۲ماهه','Zero EPS':'سود هر سهم صفر','EPS unavailable':'سود هر سهم در دسترس نیست',
 'Loss · N/M':'زیان · بدون P/E','Zero EPS · N/M':'سود صفر · بدون P/E','No EPS':'سود نامشخص',
 'P/E not meaningful during a loss':'در دورهٔ زیان، نسبت P/E معنا ندارد',
 'P/E undefined at zero earnings':'در سود صفر، نسبت P/E تعریف نمی‌شود',
 'No usable earnings in this range':'در این بازه اطلاعات سود قابل استفاده نیست',
 'No positive P/E in this range':'در این بازه P/E مثبت وجود ندارد',
 'Log scale':'لگاریتمی',
 'Gaps indicate unavailable or non-positive earnings. The 10-year references stay fixed when zooming or selecting US only.':'فاصله‌های نمودار مربوط به سود نامشخص، سود صفر یا زیان هستند. با بزرگ‌نمایی یا انتخاب بازار آمریکا، میانگین و میانهٔ ده‌ساله تغییر نمی‌کنند.',
 'Earnings':'سود','Annual EPS':'سود هر سهم سالانه','Trailing EPS':'سود هر سهم ۱۲ماهه',
 'No usable earnings':'اطلاعات سود در دسترس نیست','Through':'تا','First used':'اولین استفاده',
 'bar':'شمع','bars':'شمع','range':'در بازه'
});

// Keep the same Gregorian reporting periods and Latin digits in both languages.
function chartDateFormat(options){
 const en=new Intl.DateTimeFormat('en-GB',{...options,timeZone:'UTC'});
 const fa=new Intl.DateTimeFormat('fa-IR-u-ca-gregory-nu-latn',{...options,timeZone:'UTC'});
 return {format:value=>(isPersian()?fa:en).format(value)};
}
const dayFmt=chartDateFormat({day:'numeric',month:'short',year:'numeric'});
const monthFmt=chartDateFormat({month:'short',year:'numeric'});
const shortFmt=chartDateFormat({month:'short',year:'2-digit'});
const tickDayFmt=chartDateFormat({day:'numeric',month:'short'});
const darkChart={rise:'#3dd9ac',fall:'#ff7587',muted:'#97a9bf',grid:'#1f2d40',axis:'#304258',cross:'#97a9bf',pe:'#80b6ff',mean:'#ffc86c',median:'#ce9bff',ink:'#091421',paper:'#edf4ff',missing:'#a5b9cf',zero:'#ffc86c',loss:'#ff94a1'};
const lightChart={rise:'#059570',fall:'#d8495f',muted:'#52687e',grid:'#e9eff5',axis:'#d0dce7',cross:'#52687e',pe:'#2762be',mean:'#a66400',median:'#8640c8',ink:'#fff',paper:'#15273a',missing:'#617790',zero:'#ae720c',loss:'#be394d'};

function clearCharts(){
 hover=drag=null;
 start=end=0;
 for(const c of chartPanels){
  const context=c.getContext('2d');
  context.clearRect(0,0,c.width,c.height);
  c.style.cursor='crosshair';
 }
 if(!peCanvas)return;
 $('peCursor').textContent=$('peSummary').textContent='';
 $('peCursor').title='';
 $('peNotice').hidden=true;
 $('epsTitle').textContent=tr('Trailing EPS');
 for(const id of ['epsValue','epsDetail','epsProfit','epsLoss','epsZero','epsMissing'])$(id).textContent='';
 $('epsDetail').title='';
 $('epsNotice').hidden=true;
}
function resetRange(){
 hover=drag=null;end=bars.length;start=0;
 if(years&&end){
  const cut=new Date(bars[end-1][6]+'T12:00Z');cut.setUTCFullYear(cut.getUTCFullYear()-years);
  let since=cut.toISOString().slice(0,10);
  if(interval==='M')since=since.slice(0,7)+'-31';
  while(start<end-1&&bars[start][6]<=since)start++;
 }
 paint();
}
function zoom(f,anchor=.5){
 if(!bars.length)return;
 const before=end-start,n=Math.min(bars.length,Math.max(5,Math.round(before*f)));
 const pivot=start+before*anchor;
 start=Math.max(0,Math.min(bars.length-n,Math.round(pivot-n*anchor)));end=start+n;
 hover=null;customRange();
}
function customRange(){
 for(const b of $('range').children)b.classList.remove('on');
 paint();
}
function niceStep(n){
 const p=10**Math.floor(Math.log10(n));
 return ([1,2,2.5,5,10].find(v=>v*p>=n)||10)*p;
}
function paint(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;render()})}
function showBar(i){
 const b=bars[i],col=tone(b[4]-b[1]);
 $('period').textContent=(interval==='M'?monthFmt:dayFmt).format(new Date(b[0]+'T12:00Z'));
 const labels=isPersian()?['آغاز','بیشینه','کمینه','پایان']:['O','H','L','C'];
 $('ohlc').innerHTML=labels.map((l,j)=>'<span>'+l+' <b dir="ltr" class="'+col+'">'+price(b[j+1])+'</b></span>').join('')+
  (b[13]?'<span class="reconstructed">'+tr('Est. USD')+'</span>':'<span>'+tr('Vol')+' <b dir="ltr" class="'+col+'">'+short(b[5])+'</b></span>');
}
function chartSurface(c,palette){
 const w=c.clientWidth,h=c.clientHeight,scale=window.devicePixelRatio||1,ctx=c.getContext('2d');
 if(c.width!==Math.round(w*scale)||c.height!==Math.round(h*scale)){
  c.width=Math.round(w*scale);c.height=Math.round(h*scale);
 }
 ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
 const line=(x1,y1,x2,y2,color,sw=1)=>{
  ctx.lineWidth=sw;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
 };
 const write=(text,x,y,color=palette.muted,align='left',bold=false)=>{
  ctx.textBaseline='middle';ctx.textAlign=align;ctx.font=(bold?'650 ':'')+(w<820?'11':'12')+'px system-ui,sans-serif';
  ctx.direction=isPersian()&&/[\u0600-\u06ff]/.test(text)?'rtl':'ltr';
  ctx.fillStyle=color;ctx.fillText(text,x,y);
 };
 const tag=(text,ty,color,ink=palette.ink)=>{
  ty=Math.max(10,Math.min(h-10,ty));
  ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(box.right+1,ty-10,w-box.right-1,20,4);ctx.fill();
  write(text,w-5,ty,ink,'right',true);
 };
 return {w,h,ctx,line,write,tag};
}
// All panels use identical candle centres, tick positions and hovered dates.
function timeTicks(v){
 const ticks=[],first=v[0],last=v[v.length-1];
 let lastX=-45,prevDate=first[0],days=(Date.parse(last[6])-Date.parse(first[0]))/86400000;
 const annual=days>4*365,yearGap=Math.ceil(days/365/(box.w/68));
 for(let j=0;j<v.length;j++){
  const stamp=v[j][0],year=Number(stamp.slice(0,4)),px=box.x(j);
  const show=annual?(year!==Number(prevDate.slice(0,4))&&(yearGap<=1||year%yearGap===0)):(days>120?prevDate.slice(0,7)!==stamp.slice(0,7):true);
  prevDate=stamp;
  if(!show||px-lastX<(annual?50:68)||px<23||px>box.right-23)continue;
  const text=annual?String(year):days>120?shortFmt.format(new Date(stamp+'T12:00Z')):tickDayFmt.format(new Date(stamp+'T12:00Z'));
  ticks.push([Math.round(px)+.5,text]);lastX=px;
 }
 return ticks;
}
function timeAxis(s,base,top,p,labels=true){
 const {left,right,ticks}=box;
 for(const [px,text] of ticks){
  s.line(px,top,px,base,p.grid);
  if(labels)s.write(text,px,base+15,p.muted,'center');
 }
 if(labels&&!ticks.length)s.write(bars[start][0],left,base+15);
 s.line(left,base+.5,right,base+.5,p.axis);
 s.line(right+.5,top,right+.5,base,p.axis);
}
function drawCursor(s,base,top,p,selected,labels=true){
 if(box.point<0)return;
 const {ctx,line,write}=s,xx=box.x(box.point);
 ctx.setLineDash([4,4]);line(xx,top,xx,base,p.cross);ctx.setLineDash([]);
 if(!labels)return;
 const label=interval==='M'?monthFmt.format(new Date(selected[0]+'T12:00Z')):interval==='W'?selected[0]+' – '+selected[6]:date(selected[0]);
 const tw=ctx.measureText(label).width+24,tx=Math.max(0,Math.min(box.right-tw,xx-tw/2));
 ctx.fillStyle=p.paper;ctx.beginPath();ctx.roundRect(tx,base+3,tw,23,4);ctx.fill();write(label,tx+tw/2,base+15,p.ink,'center',true);
}
// The source of a candle and the sign of its earnings are independent.
function shadeHome(s,p,top,base){
 if(!box.homeCount)return;
 const width=box.homeCount*box.dx,boundary=box.left+width;
 s.ctx.fillStyle=p.pe+'13';s.ctx.fillRect(box.left,top,width,base-top);
 if(box.homeCount<end-start){
  s.ctx.setLineDash([4,4]);s.line(boundary,top,boundary,base,p.pe);s.ctx.setLineDash([]);
 }
}
function pricePlot(s,v,p,min,max,vmax){
 const {w,h,ctx,line,write,tag}=s,{left,right,dx,point,x}=box;
 const b=v[v.length-1],top=10,base=h-28,divider=Math.round(base*.78),floor=divider-9;
 const unit=z=>logPrice?Math.log(z):z;
 const span=unit(max)-unit(min)||Math.abs(.02*unit(max))||.01;
 const low=unit(min)-span*.05,high=unit(max)+span*.05;
 const y=value=>top+(high-unit(value))/(high-low)*(floor-top);
 const toValue=py=>{const z=high-(py-top)/(floor-top)*(high-low);return logPrice?Math.exp(z):z};
 const lastY=y(b[4]),lastColor=b[4]>=b[1]?p.rise:p.fall;
 shadeHome(s,p,top,base);
 const nlabels=Math.max(3,Math.ceil((floor-top)/31));
 const printAxis=t=>{
  const ty=y(t);
  if(t<0||ty<4||ty>floor+5||!Number.isFinite(ty))return;
  line(left,Math.round(ty)+.5,right,Math.round(ty)+.5,p.grid);
  if(Math.abs(ty-lastY)>16)write(t<=0?'0':t<.01?t.toFixed(5):price(t),w-4,ty,p.muted,'right');
 };
 if(logPrice){for(let i=0;i<=nlabels;i++)printAxis(Math.exp(low+(high-low)*i/nlabels))}
 else{
  const step=niceStep((high-low)/nlabels);
  for(let j=Math.ceil(low/step);j<=Math.floor(high/step)&&j<Math.ceil(low/step)+40;j++)printAxis(j*step);
 }
 timeAxis(s,base,top,p);
 line(left,divider+.5,right,divider+.5,p.axis);
 const room=base-divider;
 if(box.homeCount){
  const width=box.homeCount*dx;
  const label=width>300?home.symbol+' · '+tr('Reconstructed USD prices'):tr('Est. USD');
  if(width>ctx.measureText(label).width+20)write(label,left+width/2,divider+room/2,p.pe,'center',true);
 }
 if(box.homeCount<v.length){
  if(room>=34)write(tr(box.homeCount?'US volume':'Volume'),w-4,divider+10,p.muted,'right');
  write(short(vmax),w-4,divider+(room>=34?room-9:room/2),p.muted,'right');
 }
 const candle=Math.max(.7,Math.min(23,Math.floor(dx*.73)));
 for(let j=0;j<v.length;j++){
  const a=v[j],centre=x(j),colour=a[4]>=a[1]?p.rise:p.fall;
  const oy=y(a[1]),cy=y(a[4]);
  ctx.fillStyle=colour;ctx.globalAlpha=dx<1?.74:1;
  const xx=dx>=1?Math.floor(centre)+.5:centre;
  line(xx,y(a[2]),xx,y(a[3]),colour,dx>=9?1.3:1);
  const startX=dx<2?xx-candle/2:Math.round(xx-candle/2);
  ctx.fillRect(startX,Math.min(oy,cy),candle,Math.max(1,Math.abs(oy-cy)));
  if(a[13])continue;
  ctx.globalAlpha=.52;
  const vh=(a[5]||0)/vmax*(room-5);
  ctx.fillRect(startX,base-vh,candle,vh);
 }
 ctx.globalAlpha=1;
 ctx.setLineDash([4,4]);line(left,lastY,right,lastY,lastColor+'9a');ctx.setLineDash([]);
 tag(price(b[4]),lastY,lastColor,p===darkChart?'#0a1923':'white');
 if(point>=0){
  drawCursor(s,base,top,p,v[point]);
  if(hover.panel===canvas&&hover.y>top&&hover.y<floor){
   const hy=hover.y;
   ctx.setLineDash([4,4]);line(left,hy,right,hy,p.cross);ctx.setLineDash([]);
   tag(price(toValue(hy)),hy,p.paper);
  }
 }
}

function positivePE(n){return Number.isFinite(n)&&n>0}
function peText(n){return positivePE(n)?(n<.01?'<0.01':fmt(n))+'×':'—'}
function peAxis(n,precision=1){
 return (n>=10000?short(n):n>0&&n<.01?n.toExponential(1):Number(n.toFixed(n>0&&n<1?3:precision)).toString())+'×';
}
// A reported zero is distinct both from a loss and from absent earnings.
function earningsState(bar){
 const eps=bar[9];
 return !Number.isFinite(eps)?'missing':eps<0?'loss':eps===0?'zero':'profit';
}
function earningsBands(v){
 const counts={profit:0,loss:0,missing:0,zero:0},gaps=[];
 for(let i=0;i<v.length;){
  const first=i,state=earningsState(v[i++]);
  while(i<v.length&&earningsState(v[i])===state)i++;
  counts[state]+=i-first;
  if(state!=='profit')gaps.push({state,left:box.left+box.dx*first,width:(i-first)*box.dx});
 }
 for(const state of Object.keys(counts)){
  $('eps'+state[0].toUpperCase()+state.slice(1)).textContent=fmt(counts[state],0);
 }
 $('epsKey').title=tr('Number of visible bars')+(box.homeCount?' · '+fmt(box.homeCount,0)+(isPersian()?' شمع از بازار مبدأ':' from the home market'):'');
 return gaps;
}
function shadeBands(s,p,top,base,earnings){
 shadeHome(s,p,top,base);
 for(const gap of box.gaps){
  if(earnings&&gap.state==='loss')continue;
  s.ctx.fillStyle=p[gap.state]+(gap.state==='zero'?'35':'25');
  s.ctx.fillRect(gap.left,top,gap.width,base-top);
 }
}
function labelBands(s,p,top,base,lines){
 const levels=[top,...lines,base].sort((a,b)=>a-b);
 let room=0,mid=0;
 for(let i=1;i<levels.length;i++){
  const space=levels[i]-levels[i-1];
  if(space>room){room=space;mid=levels[i]-space/2}
 }
 if(room<19)return;
 for(const {state,left,width} of box.gaps){
  const text=tr({loss:'Trailing loss',zero:'Zero EPS',missing:'EPS unavailable'}[state]);
  if(width>s.ctx.measureText(text).width+12)s.write(text,left+width/2,mid,p[state],'center',true);
 }
}
function pePlot(s,v,p){
 const {ctx,w,h,line,write}=s,{left,right,x,point}=box;
 const base=h-4,top=10,bottom=base-7;
 const references=[[active?.peAvg,p.mean,[6,4],1.5],[active?.peMedian,p.median,[2,4],2]].filter(([value])=>positivePE(value));
 let min=Infinity,max=-Infinity,valid=0;
 for(const b of v){
  if(!positivePE(b[7]))continue;
  valid++;min=Math.min(min,b[7]);max=Math.max(max,b[7]);
 }
 const cursor=$('peCursor'),summary=$('peSummary'),notice=$('peNotice');
 const selected=point>=0?v[point]:null;
 const reading=selected&&({loss:'Loss · N/M',zero:'Zero EPS · N/M',missing:'No EPS'})[earningsState(selected)];
 cursor.textContent=selected?date(selected[6])+'  ·  '+(reading?tr(reading):financeNumber((selected[13]?'≈ ':'')+peText(selected[7]))):'';
 cursor.dataset.state=selected?earningsState(selected):'';
 cursor.title=selected?.[8]?tr(selected[12]||'Earnings')+(isPersian()?' تا ':' through ')+date(selected[8]):'';
 notice.hidden=!!valid;
 if(!w||bottom<=top)return;
 shadeBands(s,p,top,base,false);
 if(!valid){
  timeAxis(s,base,top,p,false);
  const only=box.gaps.length===1?box.gaps[0].state:null;
  notice.textContent=tr(({loss:'P/E not meaningful during a loss',zero:'P/E undefined at zero earnings',missing:'No usable earnings in this range'})[only]||'No positive P/E in this range');
  notice.dataset.state=only||'';
  if(selected)drawCursor(s,base,top,p,selected,false);
  summary.textContent='';
  return;
 }
 for(const [value] of references){min=Math.min(min,value);max=Math.max(max,value)}
 // Near-zero earnings can create extreme multiples. Preserve every observation,
 // automatically using a labelled logarithmic scale for very wide ranges.
 const log=max/min>=12;
 const flags=[];
 if(log)flags.push(tr('Log scale'));
 if(box.homeCount||valid<v.length)flags.push(fmt(valid,0)+(isPersian()?' از ':' of ')+fmt(v.length,0)+' '+tr(v.length===1?'bar':'bars'));
 summary.textContent=flags.join(' · ');
 summary.title=tr('Gaps indicate unavailable or non-positive earnings. The 10-year references stay fixed when zooming or selecting US only.');
 const scale=z=>log?Math.log(z):z;
 const span=scale(max)-scale(min)||min*.2;
 const low=log?scale(min)-span*.06:Math.max(0,min-span*.09),high=scale(max)+span*.09;
 const y=z=>top+(high-scale(z))/(high-low)*(bottom-top);
 const n=Math.max(2,Math.ceil((bottom-top)/30));
 const delta=niceStep((high-low)/n);
 const precision=Math.max(0,Math.min(4,Math.ceil(-Math.log10(delta))+1));
 function tick(value){
  const yy=Math.round(y(value))+.5;
  line(left,yy,right,yy,p.grid);
  write(peAxis(value,precision),w-5,yy,p.muted,'right');
 }
 if(log){
  for(let j=0;j<=n;j++)tick(Math.exp(low+(high-low)*j/n));
 }else{
  const lo=Math.ceil(low/delta),hi=Math.floor(high/delta);
  if(hi-lo>=1){for(let j=lo;j<=hi;j++)tick(j*delta)}
  else{tick(low);tick(high)}
 }
 timeAxis(s,base,top,p,false);
 for(const [value,color,dash,width] of references){
  const yy=y(value);
  ctx.setLineDash(dash);line(left,yy,right,yy,color,width);ctx.setLineDash([]);
 }
 labelBands(s,p,top,base,references.map(([value])=>y(value)));
 // Never interpolate a P/E through a loss period or an unknown observation.
 ctx.lineJoin='round';
 const shade=ctx.createLinearGradient(0,top,0,base);
 shade.addColorStop(0,p.pe+'38');shade.addColorStop(1,p.pe+'02');
 function dot(i,r,outline=false){
  ctx.beginPath();ctx.arc(x(i),y(v[i][7]),r,0,Math.PI*2);ctx.fillStyle=p.pe;ctx.fill();
  if(outline){ctx.lineWidth=1.5;ctx.strokeStyle=p===darkChart?'#101a28':'white';ctx.stroke()}
 }
 let i=0;
 while(i<v.length){
  if(!positivePE(v[i][7])){i++;continue}
  const begin=i++;
  while(i<v.length&&positivePE(v[i][7])&&i!==box.homeCount)i++;
  if(i===begin+1){dot(begin,2.5);continue}
  ctx.beginPath();ctx.moveTo(x(begin),y(v[begin][7]));
  for(let j=begin+1;j<i;j++)ctx.lineTo(x(j),y(v[j][7]));
  ctx.lineWidth=1.9;ctx.strokeStyle=p.pe;ctx.stroke();
  ctx.lineTo(x(i-1),base);ctx.lineTo(x(begin),base);ctx.closePath();ctx.fillStyle=shade;ctx.fill();
 }
 if(positivePE(v[v.length-1][7]))dot(v.length-1,3.25,true);
 if(selected){
  drawCursor(s,base,top,p,selected,false);
  if(positivePE(selected[7])){
   const yy=y(selected[7]);
   ctx.setLineDash([3,4]);line(x(point),yy,right,yy,p.pe);ctx.setLineDash([]);
   s.tag(peAxis(selected[7],2),yy,p.pe);
   dot(point,4.5,true);
  }
 }
}
function earningsAmount(n,compact=false){
 if(!Number.isFinite(n))return '—';
 const a=Math.abs(n);
 let value=fmt(a,a>0&&a<.1?4:2);
 if(compact&&a>=1000)value=short(a);
 if(a>0&&a<.0001)value='<0.0001';
 return (n<0?'−':'')+'$'+value;
}
function earningsReadout(bar){
 const state=earningsState(bar);
 const value=$('epsValue'),detail=$('epsDetail');
 $('epsTitle').textContent=tr(/annual/i.test(bar[12])?'Annual EPS':'Trailing EPS');
 value.textContent=earningsAmount(bar[9]);value.dataset.state=state;
 const parts=[];
 if(bar[13])parts.push(home.symbol);
 if(state==='missing')parts.push(tr('No usable earnings'));
 else{
  if(bar[13]&&bar[12])parts.push(tr(bar[12]));
  if(bar[8])parts.push(tr('Through')+' '+date(bar[8]));
  if(bar[10])parts.push(tr('First used')+' '+date(bar[10])+(bar[11]?' ('+tr(bar[11])+')':''));
  if(!bar[13]&&bar[12])parts.push(tr(bar[12]));
 }
 detail.textContent=parts.join(' · ');
 detail.title=detail.textContent;
}
function earningsPlot(s,v,p){
 const {w,h,ctx,write,line}=s,{left,right,x,dx,point}=box;
 const top=9,base=h-27,bottom=base-7;
 const selected=v[point<0?v.length-1:point];
 earningsReadout(selected);
 if(!w||bottom<=top)return;
 let lo=0,hi=0,valid=false;
 for(const b of v){
  if(!Number.isFinite(b[9]))continue;
  valid=true;lo=Math.min(lo,b[9]);hi=Math.max(hi,b[9]);
 }
 shadeBands(s,p,top,base,true);
 timeAxis(s,base,top,p);
 $('epsNotice').hidden=valid;
 if(!valid)$('epsNotice').textContent=tr('EPS unavailable');
 if(valid){
  // Always keep zero on the linear scale, including all-loss windows.
  const extremes=[lo,hi],span=hi-lo||1;
  lo-=span*.08;hi+=span*.08;
  const y=value=>top+(hi-value)/(hi-lo)*(bottom-top);
  const zero=y(0);
  // Keep the actual extremes legible even when both sides of zero share a short panel.
  for(const tick of extremes){
   const yy=Math.round(y(tick))+.5;
   if(Math.abs(yy-zero)<15)continue;
   line(left,yy,right,yy,p.grid);write(earningsAmount(tick,true),w-5,yy,p.muted,'right');
  }
  line(left,zero,right,zero,p.cross);
  write('$0',w-5,zero,p.muted,'right');
  const width=dx<3?dx:Math.min(22,Math.round(dx*.75));
  for(let j=0;j<v.length;j++){
   const value=v[j][9];
   if(!Number.isFinite(value))continue;
   const yy=y(value);
   ctx.fillStyle=value<0?p.fall:value===0?p.zero:p.rise;
   const startX=dx<3?x(j)-width/2:Math.round(x(j)-width/2);
   if(!value)ctx.fillRect(startX,zero-1.5,width,3);
   else ctx.fillRect(startX,value>0?Math.min(yy,zero-1):zero,width,Math.max(1,Math.abs(zero-yy)));
  }
  if(point>=0&&Number.isFinite(selected[9])){
   const yy=y(selected[9]);
   ctx.setLineDash([3,4]);line(x(point),yy,right,yy,p.cross);ctx.setLineDash([]);
   s.tag(earningsAmount(selected[9],true),yy,p.paper);
   ctx.beginPath();ctx.arc(x(point),yy,3,0,2*Math.PI);ctx.fillStyle=p.paper;ctx.fill();
  }
 }
 if(point>=0)drawCursor(s,base,top,p,selected);
}
function render(){
 if(!bars.length||end<=start){clearCharts();return}
 const p=document.documentElement.dataset.theme==='dark'?darkChart:lightChart;
 const s=chartSurface(canvas,p),v=bars.slice(start,end),count=v.length,b=v[count-1],first=v[0];
 if(!s.w||!s.h||!count)return;
 let max=0,min=Infinity,vmax=1;
 for(const a of v){min=Math.min(min,a[3]);max=Math.max(max,a[2]);vmax=Math.max(vmax,a[5]||0)}
 const side=max>99999?95:76,left=4,right=s.w-side,w=right-left;
 const dx=w/(count+Math.min(2,count*.04)),x=i=>left+(i+.5)*dx;
 const point=hover&&hover.x>=left&&hover.x<right?Math.max(0,Math.min(count-1,Math.floor((hover.x-left)/dx))):-1;
 box={w,h:s.h,dx,left,right,x,point,homeCount:0};
 while(box.homeCount<count&&v[box.homeCount][13])box.homeCount++;
 box.ticks=timeTicks(v);
 box.gaps=earningsBands(v);
 pricePlot(s,v,p,min,max,vmax);
 if(peCanvas)pePlot(chartSurface(peCanvas,p),v,p);
 if(epsCanvas)earningsPlot(chartSurface(epsCanvas,p),v,p);
 showBar(point<0?end-1:start+point);
 // The first US candle never inherits the prior foreign close as its baseline.
 const prior=bars[start-1],base=prior&&!!prior[13]===!!first[13]?prior[4]:first[1];
 const gain=(b[4]/base-1)*100;
 setText('ret',financeNumber((box.homeCount?'≈ ':'')+sign(gain))+' '+tr('range'),tone(gain));
 $('ret').title=box.homeCount?(isPersian()?'تغییر برآوردی قیمت شامل '+fmt(box.homeCount,0)+' شمع بازسازی‌شده است. قیمت‌های بازار مبدأ ممکن است با بازار آمریکا متفاوت باشند.':'Estimated price change includes '+fmt(box.homeCount,0)+' reconstructed bars. Local prices can differ from US prices.') :'';
 $('dates').textContent=date(first[0],interval==='M')+(isPersian()?' تا ':' – ')+date(b[6])+'  ·  '+fmt(count,0)+' '+tr('bars');
 $('jump').hidden=end===bars.length;
}
for(const c of chartPanels){
 c.addEventListener('wheel',e=>{
  e.preventDefault();
  zoom(e.deltaY>0?1.24:.806,Math.min(1,Math.max(0,(e.offsetX-box.left)/box.w)));
 },{passive:false});
 c.onpointerdown=e=>{
  if(!bars.length||e.button!==0)return;
  drag={x:e.clientX,start,end};c.setPointerCapture(e.pointerId);c.style.cursor='grabbing';hover=null;paint();
 };
 c.onpointermove=e=>{
  if(drag){
   const delta=Math.round((drag.x-e.clientX)/box.dx),n=drag.end-drag.start;
   const next=Math.max(0,Math.min(bars.length-n,drag.start+delta));
   if(next!==start){start=next;end=start+n;customRange()}
  }else{hover={panel:c,x:e.offsetX,y:e.offsetY};paint()}
 };
 c.onpointerup=c.onpointercancel=()=>{drag=null;c.style.cursor='crosshair';paint()};
 c.onpointerleave=()=>{hover=null;paint()};
 c.ondblclick=()=>{syncTools();resetRange()};
}
$('zoom').onclick=e=>{const z=e.target.dataset.z;if(z==='reset'){syncTools();resetRange()}else if(z)zoom(z==='in'?.75:1.33,1)};
$('jump').onclick=()=>{start=bars.length-(end-start);end=bars.length;paint()};
const chartResize=new ResizeObserver(()=>{paint();renderList()});
chartResize.observe($('plot'));
if(peCanvas)chartResize.observe($('peplot'));
if(epsCanvas)chartResize.observe($('epsplot'));
