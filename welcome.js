'use strict';

// A decorative illustration, deliberately independent of downloaded securities.
function coverGraphic(){
 const closes=[38,34,39,43,45,53,57,54,63,56,52,47,50,59,65,77,74,79,87,85,78,80,84,77,71,63,66,70,76,75,89,95,99,110,121,117,124,121,109,105,113,119,131,134,142,139,150,161,154,148,151,158,174];
 const candles=closes.map((price,i)=>{
  const open=(closes[i-1]||31)+Math.sin(i*4.7)*2.7;
  const col=price>open?'#60eac1':'#ff7d92';
  const top=257-Math.max(price,open)*1.26, h=Math.max(Math.abs(price-open)*1.26,2);
  const v=Math.round((4+Math.abs(Math.sin(i*.65)*13)+h)*1.3);
  return '<g transform="translate('+i*10+' 0)" fill="'+col+'"><path d="M0 '+(top-3-i%5)+'v'+(h+10+i%7)+'" stroke="'+col+'" stroke-width="1.5"/><rect x="-3.15" y="'+top+'" width="6.3" height="'+h+'" rx=".9"/><rect x="-3" y="'+(303-v)+'" width="6.5" height="'+v+'" opacity=".32"/></g>'
 }).join('');
 return `<svg id="welcomeArt" viewBox="0 0 560 320" aria-hidden="true">
 <defs><pattern id="mesh" width="56" height="48" patternUnits="userSpaceOnUse"><path d="M56 0H0V48" stroke="#8cb6d4" stroke-opacity=".26" fill="none"/></pattern>
 <linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#44e7ba" stop-opacity=".22"/><stop offset="1" stop-color="#2ee0b8" stop-opacity="0"/></linearGradient></defs>
 <path d="M0 0h560v304H0z" fill="url(#mesh)"/>
 <path id="trail" d="M-10 236C60 223 91 174 134 187S179 147 217 151S262 223 335 141S384 155 437 118S470 103 526 72L570 52V280H-10Z" fill="url(#mist)"/>
 <path d="M0 38h560" stroke="#52e0bd" stroke-dasharray="3 6" opacity=".6"/>
 ${candles}
 <circle cx="520" cy="38" r="18" fill="#52e0bd" opacity=".12"/><circle cx="520" cy="38" r="5" fill="#a1ffe4"/>
 </svg>`;
}
addTranslations({
 'US EQUITIES':'سهام آمریکا','GETTING STARTED':'شروع کار','Explore companies':'عملکرد شرکت‌ها را','across':'در طول','decades.':'دهه‌ها ببینید.',
 'Set up your library':'راه‌اندازی مجموعهٔ داده‌ها','Repair your library':'ترمیم مجموعهٔ داده‌ها',
 'Your local library could not be opened. Download a verified copy to get back to your charts.':'داده‌های ذخیره‌شده باز نشدند. برای بازگشت به نمودارها، نسخه‌ای تأییدشده دریافت کنید.',
 'Screen US-listed stocks and compare price, earnings and valuation history, even when you’re offline.':'سهام بازار آمریکا را غربال کنید و سابقهٔ قیمت، سود و ارزش‌گذاری را حتی بدون اینترنت مقایسه کنید.',
 'About 700 MB to download':'حدود ۷۰۰ مگابایت برای دانلود','Allow 3 GB of free space for setup and updates.':'برای راه‌اندازی و به‌روزرسانی ۳ گیگابایت فضای خالی نیاز است.',
 'Private by design':'حفظ حریم خصوصی','Watchlists and settings stay on this device.':'دیده‌بان و تنظیمات شما در همین دستگاه ذخیره می‌شوند.',
 'Download financial data':'دریافت داده‌های مالی','Retry download':'تلاش دوباره برای دریافت داده‌ها',
 'Downloaded directly from':'داده‌ها مستقیماً از','on Hugging Face and':'در Hugging Face و',
 'for personal research. Provider terms apply.':'برای پژوهش شخصی دریافت می‌شوند. شرایط استفادهٔ این منابع را رعایت کنید.',
 'Current file':'فایل جاری','Stopping after the current step…':'توقف پس از پایان مرحلهٔ جاری…'
});
const downloadIcon='<svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>';
const statusCard=document.createElement('div');
statusCard.id='syncStatus';statusCard.hidden=true;
statusCard.innerHTML='<div class="syncLine"><span id="syncText" role="status"></span><button id="stopSync">Cancel</button></div><progress id="fileProgress" max="100" aria-label="Current file"></progress>';
document.body.append(statusCard);
let setupLabels,progressText='';
const syncLabels=bindTranslations(statusCard);
function translateSetup(){
 setupLabels?.();syncLabels();
 if(!statusCard.hidden)$('syncText').textContent=dataMessage(progressText);
 if($('setupResult')&&!$('setupResult').hidden){
  $('getData').innerHTML=downloadIcon+' '+tr('Retry download');
  $('setupResult').textContent=dataMessage(progressText);
 }
}
window.addEventListener('stocklens-language',translateSetup);
$('stopSync').onclick=()=>{
 send('cancel');$('stopSync').disabled=true;
 progressText='Stopping after the current step…';$('syncText').textContent=tr(progressText);
};
function showWelcome({version,repair}){
 const card=document.createElement('section');card.id='setup';
 card.innerHTML=`<div class="welcomeFrame">
  <div class="welcomeCover">
   <div class="wordmark"><img src="stocklens.svg" alt="">Stock<span>Lens</span></div>
   <div class="artText">Explore companies<br>across <em>decades.</em></div>
   ${coverGraphic()}
   <div class="artFooter"><span>US EQUITIES</span><button id="setupCheckUpdates">Check for Updates</button><span>STOCKLENS &nbsp; ${esc(version)}</span></div>
  </div>
  <div class="setupContent">
   <div class="setupHeading"><div class="introKicker">GETTING STARTED</div><button id="setupLanguage" type="button" data-language aria-label="Switch to Persian" title="Switch to Persian">فارسی</button></div>
   <h1>${repair?'Repair your library':'Set up your library'}</h1>
   <p id="welcomeBody">${repair?'Your local library could not be opened. Download a verified copy to get back to your charts.':'Screen US-listed stocks and compare price, earnings and valuation history, even when you’re offline.'}</p>
   <div class="welcomeItem">
   <svg viewBox="0 0 24 24"><ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 4 16 4 16 0v-13M4 12c0 4 16 4 16 0"/></svg>
   <div><b>About 700 MB to download</b><span>Allow 3 GB of free space for setup and updates.</span></div></div>
   <div class="welcomeItem"><svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3"/></svg>
   <div><b>Private by design</b><span>Watchlists and settings stay on this device.</span></div></div>
   <div id="setupAction"><button type="button" id="getData">${downloadIcon} Download financial data</button>
   <div id="syncSlot"></div><div id="setupResult" hidden role="alert"></div></div>
   <div class="providerCopy">Downloaded directly from <button data-provider="prices">Defeat Beta</button> on Hugging Face and <button data-provider="directory">Nasdaq Trader</button> for personal research. Provider terms apply.</div>
  </div>
 </div>`;
 document.body.append(card);
 setupLabels=bindTranslations(card);
 $('syncSlot').append(statusCard);
 translateSetup();
 $('setupCheckUpdates').onclick=checkApp;
 $('getData').onclick=()=>{downloadStatus('progress','Checking data sources…');send('refresh')};
 card.querySelectorAll('[data-provider]').forEach(b=>b.onclick=()=>send('link',{kind:b.dataset.provider}));
 $('getData').focus({preventScroll:true});
 requestAnimationFrame(()=>send('visible'));
}
function finishSetup(){
 statusCard.hidden=true;document.body.append(statusCard);
 setupLabels=null;
 $('setup')?.remove();document.body.classList.remove('booting');
}
function downloadStatus(event,value){
 const activeSync=event==='progress';
 if(!activeSync||!$('stopSync').disabled)progressText=value;
 if(statusCard.hidden)$('stopSync').disabled=false;
 statusCard.hidden=!activeSync;
 $('update').disabled=activeSync;
 if($('setup')){
  $('getData').hidden=activeSync;
  $('setupResult').hidden=activeSync;
  if(!activeSync){
   $('getData').innerHTML=downloadIcon+' '+tr('Retry download');
   $('setupResult').textContent=dataMessage(value);
   $('setupResult').className=event==='failed'?'failure':'';
  }
 }else if(!activeSync)toast(dataMessage(value),8000);
 if(activeSync&&!$('stopSync').disabled){
  const m=value.match(/([\d.]+) \/ ([\d.]+) MB/);
  if(m&&+m[2])$('fileProgress').value=100*m[1]/m[2];
  else $('fileProgress').removeAttribute('value');
  $('syncText').textContent=dataMessage(value);
  $('stopSync').hidden=value.startsWith('Saving');
 }
}
new QWebChannel(qt.webChannelTransport,channel=>{
 desktop=channel.objects.desktop;
 desktop.output.connect((event,value)=>window.deliver(event,JSON.parse(value)));
 send('ready');
});
