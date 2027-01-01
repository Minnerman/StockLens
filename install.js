'use strict';

// A version notification alone never starts a download.
(()=>{
 addTranslations({
  'Update':'به‌روزرسانی',
  'Update and restart StockLens':'به‌روزرسانی و راه‌اندازی مجدد استاک‌لنز',
  'Update downloads and verifies the installer, then restarts StockLens. Your computer may ask for permission.':'با انتخاب به‌روزرسانی، فایل نصب دریافت و اعتبارسنجی می‌شود و برنامه دوباره اجرا خواهد شد. ممکن است سیستم‌عامل از شما اجازه بخواهد.',
  'Checking the signed release…':'در حال بررسی امضای نسخهٔ جدید…',
  'Downloading StockLens…':'در حال دریافت استاک‌لنز…',
  'Installing StockLens…':'در حال نصب استاک‌لنز…',
  'Please approve any system prompt to finish the update.':'برای تکمیل به‌روزرسانی، درخواست مجوز سیستم‌عامل را بررسی و تأیید کنید.',
  'Download cancelled. Your current app is unchanged.':'دریافت لغو شد. نسخهٔ فعلی برنامه تغییری نکرده است.',
  'Could not download the update. Check your connection and free disk space, then try again.':'دریافت به‌روزرسانی ممکن نشد. اتصال اینترنت و فضای خالی دیسک را بررسی و دوباره تلاش کنید.',
  'This release could not be verified. Nothing was installed. Check for updates again later.':'اعتبار این نسخه تأیید نشد. چیزی نصب نشده است. بعداً دوباره نسخهٔ جدید را بررسی کنید.',
  'Finish or cancel the financial data download before updating StockLens.':'پیش از به‌روزرسانی برنامه، صبر کنید تا دریافت داده‌های مالی تمام شود یا آن را لغو کنید.',
  'Automatic installation could not finish. Open the folder to install the verified download with your system installer.':'نصب خودکار به پایان نرسید. پوشه را باز کنید و فایل تأییدشده را با ابزار نصب سیستم‌عامل خود نصب کنید.',
  'Show installer':'نمایش فایل نصب',
  'Release notes ↗':'توضیحات نسخه ↗'
 });
 const status={
  verifying:'Checking the signed release…', downloading:'Downloading StockLens…', installing:'Installing StockLens…',
  cancelled:'Download cancelled. Your current app is unchanged.',
  failed:'Could not download the update. Check your connection and free disk space, then try again.',
  unverified:'This release could not be verified. Nothing was installed. Check for updates again later.',
  busy:'Finish or cancel the financial data download before updating StockLens.',
  manual:'Automatic installation could not finish. Open the folder to install the verified download with your system installer.'
 };
 const button=document.createElement('button'), notice=document.createElement('button');
 button.id='installRelease';button.className='primary';notice.id='noticeInstall';
 button.hidden=notice.hidden=true;
 $('releaseLink').after(button);
 $('showUpdate').before(notice);
 const progress=document.createElement('progress');
 progress.id='installProgress';progress.max=100;progress.hidden=true;
 $('releaseHelp').before(progress);
 let active=false;
 function start(){
  if(active||!appUpdateState?.available||!appUpdateState.package)return;
  if(!versionDialog.open)versionDialog.showModal();
  $('updateNotice').hidden=true;
  button.disabled=notice.disabled=true;
  send('installRelease',{version:appUpdateState.latest});
 }
 notice.onclick=start;
 button.onclick=()=>active?send('stopInstall'):appUpdateState.install==='manual'?send('showInstaller'):start();
 versionDialog.addEventListener('cancel',e=>{if(active)e.preventDefault()});
 window.addEventListener('app-release',({detail:s})=>{
  if(!s.package)return;
  const mode=s.install, installing=mode==='installing';
  active=['verifying','downloading','installing'].includes(mode);
  const available=s.available&&!s.checking&&!s.failed;
  for(const b of versionDialog.querySelectorAll('.close'))b.disabled=active;
  $('autoUpdates').disabled=active;
  $('checkAgain').hidden=active;
  $('releaseLink').hidden=active||!s.available||s.checking;
  $('releaseLink').classList.remove('primary');
  $('releaseLink').textContent=tr('Release notes ↗');
  button.hidden=!available||mode==='unverified'||installing;
  button.textContent=tr(active?'Cancel':mode==='manual'?'Show installer':'Update');
  notice.hidden=!available||active||mode==='unverified';
  notice.textContent=tr('Update');
  notice.title=tr('Update and restart StockLens');
  button.disabled=notice.disabled=false;
  progress.hidden=!active;
  if(mode==='downloading'&&s.percent>=0)progress.value=s.percent;
  else progress.removeAttribute('value');
  if(!available)return;
  if(active)$('releaseStatus').textContent=tr(status[mode])+(mode==='downloading'&&s.percent>=0?' '+s.percent+'%':'');
  $('releaseHelp').textContent=tr(installing?'Please approve any system prompt to finish the update.':
    (!active&&status[mode])||'Update downloads and verifies the installer, then restarts StockLens. Your computer may ask for permission.');
 });
})();
