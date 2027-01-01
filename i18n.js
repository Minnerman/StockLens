'use strict';

// The financial records, IDs and saved filters keep their original values.
// Translate only the interface, keeping the source text for instant switching.
(()=>{
 const fa=Object.create(null);
 window.isPersian=()=>document.documentElement.lang==='fa';
 window.addTranslations=entries=>Object.assign(fa,entries);
 window.tr=source=>isPersian()&&Object.hasOwn(fa,source)?fa[source]:source;
 // Capture static markup before market records and user-entered text arrive.
 window.bindTranslations=root=>{
  const fixed=[];
  const scan=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  for(let n=scan.nextNode();n;n=scan.nextNode()){
   const en=n.data,key=en.trim();
   if(key&&Object.hasOwn(fa,key)){
    const node=n;
    fixed.push(()=>node.data=en.replace(key,tr(key)));
   }
  }
  for(const el of root.querySelectorAll('[placeholder],[aria-label],[title]')){
   for(const key of ['placeholder','aria-label','title']){
    const en=el.getAttribute(key);
    if(en&&Object.hasOwn(fa,en))fixed.push(()=>el.setAttribute(key,tr(en)));
   }
  }
  return ()=>fixed.forEach(refresh=>refresh());
 };
 window.setLanguage=language=>{
  const lang=language==='fa'?'fa':'en';
  document.documentElement.lang=lang;
  document.documentElement.dir=lang==='fa'?'rtl':'ltr';
  refreshUI();
  window.dispatchEvent(new Event('stocklens-language'));
 };
 document.addEventListener('click',event=>{
  if(!event.target.closest('[data-language]'))return;
  const language=isPersian()?'en':'fa';
  send('language',{language});
  setLanguage(language);
 });

 addTranslations({
  'US equities':'سهام آمریکا','فارسی':'English','Switch to Persian':'تغییر زبان به انگلیسی',
  'Search the full library, regardless of screener filters':'جست‌وجو در همهٔ سهام، مستقل از فیلترهای غربالگر',
  'Find ticker or company across all stocks':'جست‌وجوی نماد یا شرکت در همهٔ سهام',
  'Find ticker or company':'جست‌وجوی نماد یا شرکت','All stocks':'همهٔ سهام',
  'Sources and coverage':'منابع و پوشش داده‌ها','Loading local prices…':'در حال خواندن قیمت‌های ذخیره‌شده…',
  'Prices through':'قیمت‌ها تا','Switch colour theme':'تغییر حالت روشن یا تیره',
  'Check for Updates':'بررسی نسخهٔ جدید','Update data':'به‌روزرسانی داده‌ها',
  'Check for a new version of StockLens':'بررسی نسخهٔ جدید استاک‌لنز',
  'Add to watchlist (F)':'افزودن به دیده‌بان (F)','Remove from watchlist (F)':'حذف از دیده‌بان (F)',
  'Toggle favourite':'افزودن یا حذف از دیده‌بان','Toggle watchlist':'افزودن یا حذف از دیده‌بان',
  'Last trade':'آخرین معامله','Financials':'صورت‌های مالی',
  'Monthly':'ماهانه','Weekly':'هفتگی','Daily':'روزانه',
  '1Y':'۱ سال','3Y':'۳ سال','5Y':'۵ سال','10Y':'۱۰ سال','20Y':'۲۰ سال','All':'همه',
  'Chart history':'سابقهٔ نمودار','Extended':'کامل','US only':'فقط آمریکا',
  'Show earlier prices, EPS and P/E where available':'نمایش سابقهٔ بیشتر قیمت، EPS و P/E در صورت وجود',
  'Hide earlier periods in the charts. Ten-year comparisons stay the same.':'پنهان کردن دوره‌های قدیمی‌تر در نمودار، بدون تغییر مقایسه‌های ده‌ساله',
  'How the earlier prices and earnings are reconstructed':'روش بازسازی قیمت‌ها و سود دوره‌های قدیمی‌تر',
  'Logarithmic price axis':'محور لگاریتمی قیمت','Log':'لگاریتمی','Expand chart (E)':'بزرگ کردن نمودار (E)',
  'Restore screener (E)':'بازگرداندن غربالگر (E)','Expand chart':'بزرگ کردن نمودار',
  'Price candles and trading volume':'نمودار شمعی قیمت و حجم معاملات','Preparing chart…':'آماده‌سازی نمودار…',
  'Trailing P/E':'نسبت P/E گذشته‌نگر','10Y average':'میانگین ۱۰ ساله','10Y median':'میانهٔ ۱۰ ساله',
  'P/E data and calculation':'داده‌ها و روش محاسبهٔ P/E',
  'Trailing P/E. Shading marks losses, zero earnings and missing data.':'نسبت P/E گذشته‌نگر. سایه‌ها نشان‌دهندهٔ زیان، سود صفر و داده‌های ناموجودند.',
  'Historical earnings per share':'سابقهٔ سود هر سهم','Trailing EPS':'سود هر سهم ۱۲ ماهه',
  'Earnings in USD per US security. Annual EPS uses the latest available full financial year.':'سود به دلار آمریکا برای هر سهم ثبت‌شده در آمریکا. سود سالانه بر اساس آخرین سال مالی کامل موجود است.',
  'Number of periods in the visible range':'تعداد دوره‌ها در بازهٔ نمایش‌داده‌شده',
  'Profit':'سود','Loss':'زیان','Zero':'صفر','Missing':'ناموجود',
  'Historical earnings per share in US dollars, linear scale':'سابقهٔ سود هر سهم به دلار آمریکا، مقیاس خطی',
  'EPS unavailable':'سود هر سهم در دسترس نیست','Zoom out':'کوچک‌نمایی','Reset range':'بازنشانی بازه',
  'Zoom in':'بزرگ‌نمایی','Reset':'بازنشانی','Scroll to zoom · Drag to pan':'چرخش ماوس برای بزرگ‌نمایی · کشیدن برای جابه‌جایی',
  'Move to the latest candle':'رفتن به آخرین شمع','Latest ↦':'آخرین ↦','Latest':'آخرین',
  'Screener':'غربالگر سهام','Watchlist only':'فقط دیده‌بان','Filters':'فیلترها',
  'Find ticker or company in the list below':'جست‌وجوی نماد یا شرکت در فهرست زیر','Clear search':'پاک کردن جست‌وجو',
  'Market cap preset':'محدودهٔ ارزش بازار','All above $10M':'بالای ۱۰ میلیون دلار',
  'Above $1B':'بالای ۱ میلیارد دلار','Above $10B':'بالای ۱۰ میلیارد دلار','Above £10B':'بالای ۱۰ میلیارد پوند',
  'Above $50B':'بالای ۵۰ میلیارد دلار','Custom cap…':'ارزش بازار دلخواه…','Sort results':'مرتب‌سازی نتایج',
  'Prices':'قیمت‌ها','Compare P/E with the ten-year average':'مقایسهٔ P/E با میانگین ده‌ساله',
  'Compare P/E with the ten-year median':'مقایسهٔ P/E با میانهٔ ده‌ساله',
  'P/E vs avg':'مقایسه با میانگین','P/E vs median':'مقایسه با میانه','Company list':'فهرست شرکت‌ها',
  'No matches':'موردی یافت نشد','Try a different ticker or filter.':'نماد یا فیلتر دیگری را امتحان کنید.',
  'Star a company or turn off watchlist mode.':'شرکتی را ستاره‌دار کنید یا حالت دیده‌بان را خاموش کنید.',
  'Clear all filters':'پاک کردن همهٔ فیلترها','Previous company ↑':'شرکت قبلی ↑','Next company ↓':'شرکت بعدی ↓',
  'Reset filters':'بازنشانی فیلترها','No results':'بدون نتیجه','Back to':'بازگشت به','of':'از',
  'Close':'بستن','Annual':'سالانه','Quarterly':'فصلی','SEC filings':'گزارش‌های SEC','SEC filings ↗':'گزارش‌های SEC ↗',
  'How P/E is calculated':'روش محاسبهٔ P/E','Understanding P/E and EPS':'آشنایی با P/E و سود هر سهم',
  'Extended price and earnings history':'سابقهٔ کامل قیمت و سود',
  'Blue shading marks estimated USD equivalents on today’s share basis. Local prices can differ substantially from US prices because of trading hours, exchange rates and ADR premiums or discounts. A range change marked ≈ includes estimates.':'نواحی آبی نشان‌دهندهٔ قیمت‌های دلاری برآوردی بر پایهٔ تعداد سهام امروز هستند. ساعت معاملات، نرخ ارز و تفاوت قیمت گواهی سپردهٔ آمریکایی (ADR) می‌توانند باعث اختلاف زیاد بین قیمت محلی و قیمت آمریکا شوند. علامت ≈ یعنی تغییر قیمت در این بازه شامل ارقام برآوردی است.',
  'When compatible reports are available, StockLens uses EPS in USD per US security. It converts local earnings using historical exchange rates and the share ratio. Annual EPS uses the latest available full financial year without interpolating quarters.':'در صورت وجود گزارش‌های قابل مقایسه، استاک‌لنز سود هر سهم ثبت‌شده در آمریکا را به دلار نمایش می‌دهد. تبدیل سود محلی بر اساس نرخ تاریخی ارز و نسبت سهام انجام می‌شود. سود سالانه مربوط به آخرین سال مالی کامل موجود است و برای فصل‌ها برآورد جداگانه‌ای انجام نمی‌شود.',
  'hides earlier periods. The ten-year average, median and P/E filters still include eligible home-market months. Volume and price performance filters use US trades.':'دوره‌های پیشین را پنهان می‌کند. ماه‌های واجد شرایط بازار اصلی همچنان در میانگین و میانهٔ ده‌ساله و فیلترهای P/E محاسبه می‌شوند. فیلترهای حجم و عملکرد قیمت بر اساس معاملات آمریکا هستند.',
  'Screen companies':'غربالگری شرکت‌ها','Market cap currency':'ارز ارزش بازار','Cap unit':'واحد ارزش بازار',
  'USD ($)':'دلار آمریکا ($)','GBP (£)':'پوند بریتانیا (£)','Billions':'میلیارد','Millions':'میلیون',
  'Sector':'بخش اقتصادی','Industry':'صنعت','US companies only':'فقط شرکت‌های آمریکایی','Exclude Technology':'حذف بخش فناوری',
  'All sectors':'همهٔ بخش‌ها','All industries':'همهٔ صنایع','Exclude tickers':'حذف نمادها',
  'Separate symbols with commas or spaces':'نمادها را با ویرگول یا فاصله جدا کنید',
  'Manual exclusions. The list stays fixed when data updates.':'فهرست حذف دستی پس از به‌روزرسانی داده‌ها حفظ می‌شود.',
  'Show results':'نمایش نتایج','Market data':'داده‌های بازار','Price data':'داده‌های قیمت','Price data ↗':'داده‌های قیمت ↗',
  'Market cap':'ارزش بازار','Ticker':'نماد','Price':'قیمت','Day %':'تغییر روز','P/E · trailing':'نسبت P/E گذشته‌نگر',
  'Forward P/E':'نسبت P/E آتی','10Y average P/E':'میانگین ۱۰ سالهٔ P/E','10Y median P/E':'میانهٔ ۱۰ سالهٔ P/E',
  '10Y median P/E (×)':'میانهٔ ۱۰ سالهٔ P/E (×)','Below 10Y average':'زیر میانگین ۱۰ ساله',
  'Below 10Y median':'زیر میانهٔ ۱۰ ساله','Below 10Y average P/E (%)':'زیر میانگین ۱۰ سالهٔ P/E (٪)',
  'Below 10Y median P/E (%)':'زیر میانهٔ ۱۰ سالهٔ P/E (٪)','Dividend Yield (%)':'بازده سود نقدی (٪)',
  'Free Cash Flow Yield (%)':'بازده جریان نقدی آزاد (٪)','Dividend Yield':'بازده سود نقدی',
  'Free Cash Flow Yield':'بازده جریان نقدی آزاد','Employees':'کارکنان','Share price ($)':'قیمت سهم ($)',
  'Sales ($ millions)':'فروش (میلیون دلار)','Net margin (%)':'حاشیهٔ سود خالص (٪)',
  'Below 4M high (%)':'افت از اوج ۴ ماهه (٪)','10Y price gain (%)':'رشد ۱۰ سالهٔ قیمت (٪)',
  '4M decline':'افت ۴ ماهه','10Y gain':'رشد ۱۰ ساله','Sales':'فروش','Margin':'حاشیه سود','Min':'حداقل','Max':'حداکثر',
  'Sort':'ترتیب','EPS · Annual':'سود سالانهٔ هر سهم','EPS · TTM':'سود هر سهم ۱۲ ماهه',
  'Latest available annual earnings per share':'آخرین سود سالانهٔ هر سهم موجود',
  'Earnings per share, trailing 12 months':'سود هر سهم در ۱۲ ماه گذشته','Finviz forecast multiple':'نسبت آتی بر اساس پیش‌بینی Finviz',
  'Distributions per share over the past 365 days, including special dividends, divided by the latest closing price':'مجموع سود نقدی هر سهم در ۳۶۵ روز گذشته، شامل سودهای ویژه، تقسیم بر آخرین قیمت پایانی',
  'Operating cash flow less capital spending over the trailing 12 months, divided by market capitalisation':'جریان نقدی عملیاتی منهای مخارج سرمایه‌ای در ۱۲ ماه گذشته، تقسیم بر ارزش بازار',
  'Below the highest closing price in four months':'درصد افت از بالاترین قیمت پایانی در چهار ماه گذشته',
  '52W':'۵۲ هفته','10Y to date':'بازده ۱۰ ساله','Accounts through':'صورت‌های مالی تا','Finviz map estimate':'برآورد نقشهٔ بازار Finviz',
  'No matching companies. Adjust the filters to see a chart.':'شرکتی با این شرایط یافت نشد. برای مشاهدهٔ نمودار فیلترها را تغییر دهید.',
  'No valid candles available':'دادهٔ معتبری برای نمودار شمعی وجود ندارد',
  'Loading':'در حال بارگذاری','Source':'منبع','No matches in the full library':'در کل فهرست سهام موردی یافت نشد',
  'StockLens updates':'به‌روزرسانی استاک‌لنز','Installed version':'نسخهٔ نصب‌شده',
  'Automatically check for new versions':'بررسی خودکار نسخه‌های جدید',
  'StockLens checks GitHub daily while the app is open. You decide when to download and install an update.':'وقتی برنامه باز است، استاک‌لنز روزانه گیت‌هاب را بررسی می‌کند. زمان دریافت و نصب نسخهٔ جدید را شما انتخاب می‌کنید.',
  'Couldn’t save your update settings on this device.':'تنظیمات به‌روزرسانی در این دستگاه ذخیره نشد.',
  'Checking…':'در حال بررسی…','Try again':'تلاش دوباره','Check again':'بررسی دوباره',
  'Checking GitHub…':'در حال بررسی گیت‌هاب…','Couldn’t check for updates':'بررسی نسخهٔ جدید ممکن نشد',
  'StockLens is up to date':'استاک‌لنز به‌روز است','Looking for the latest public release of StockLens.':'در حال جست‌وجوی آخرین نسخهٔ عمومی استاک‌لنز.',
  'Check your internet connection or try again later.':'اتصال اینترنت را بررسی کنید یا بعداً دوباره تلاش کنید.',
  'Choose the installer for your computer on GitHub. Close StockLens before installing. Your data and watchlist stay on this device.':'در گیت‌هاب نصب‌کنندهٔ مناسب رایانه‌تان را انتخاب کنید. پیش از نصب، استاک‌لنز را ببندید. داده‌ها و دیده‌بان شما در این دستگاه حفظ می‌شوند.',
  'GitHub offers the public edition. It installs separately from this customised desktop copy and uses its own data folder.':'نسخهٔ عمومی گیت‌هاب جدا از این نسخهٔ شخصی نصب می‌شود و پوشهٔ دادهٔ جداگانه‌ای دارد.',
  'Use Update data to refresh prices and financial reports separately.':'برای دریافت قیمت‌ها و گزارش‌های مالی جدید از «به‌روزرسانی داده‌ها» استفاده کنید.',
  'View release on GitHub ↗':'مشاهده در گیت‌هاب ↗','View details →':'مشاهدهٔ جزئیات ←','Dismiss this version':'نادیده گرفتن این نسخه',
  'Update local data?':'داده‌های ذخیره‌شده به‌روز شوند؟','Cancel':'انصراف',
  'StockLens will check the public sources for changed files. A full update can download about 700 MB. You can continue browsing while it runs.':'استاک‌لنز فایل‌های تغییر‌یافته را از منابع عمومی دریافت می‌کند. دریافت همهٔ فایل‌ها حدود ۷۰۰ مگابایت حجم دارد. در این مدت می‌توانید به بررسی سهام ادامه دهید.'
 });

 // Keep each stored industry and country unchanged so filters work in either language.
 addTranslations({
  'Basic Materials':'مواد اولیه','Communication Services':'خدمات ارتباطی','Consumer Cyclical':'کالاهای مصرفی دوره‌ای',
  'Consumer Defensive':'کالاهای مصرفی ضروری','Energy':'انرژی','Financial Services':'خدمات مالی','Healthcare':'بهداشت و درمان',
  'Industrials':'صنایع','Real Estate':'املاک و مستغلات','Technology':'فناوری','Utilities':'خدمات عمومی',
  'Advertising Agencies':'آژانس‌های تبلیغاتی','Aerospace & Defense':'هوافضا و دفاع','Agricultural Inputs':'نهاده‌های کشاورزی',
  'Airlines':'شرکت‌های هواپیمایی','Airports & Air Services':'فرودگاه‌ها و خدمات هوایی','Aluminum':'آلومینیوم',
  'Apparel Manufacturing':'تولید پوشاک','Apparel Retail':'خرده‌فروشی پوشاک','Asset Management':'مدیریت دارایی',
  'Auto & Truck Dealerships':'نمایندگی‌های خودرو و کامیون','Auto Manufacturers':'خودروسازی','Auto Parts':'قطعات خودرو',
  'Banks - Regional':'بانک‌های منطقه‌ای','Banks-Diversified':'بانک‌های جامع','Banks-Regional':'بانک‌های منطقه‌ای',
  'Beverages-Brewers':'تولید آبجو','Beverages-Non-Alcoholic':'نوشیدنی‌های غیرالکلی','Beverages-Wineries & Distilleries':'تولید شراب و مشروبات تقطیری',
  'Biotechnology':'زیست‌فناوری','Broadcasting':'رادیو و تلویزیون','Building Materials':'مصالح ساختمانی',
  'Building Products & Equipment':'محصولات و تجهیزات ساختمانی','Business Equipment & Supplies':'تجهیزات و ملزومات اداری',
  'Capital Markets':'بازارهای سرمایه','Chemicals':'مواد شیمیایی','Coking Coal':'زغال‌سنگ کک‌شو',
  'Communication Equipment':'تجهیزات ارتباطی','Computer Hardware':'سخت‌افزار رایانه','Confectioners':'شیرینی و شکلات',
  'Conglomerates':'شرکت‌های چندرشته‌ای','Consulting Services':'خدمات مشاوره','Consumer Electronics':'لوازم الکترونیکی مصرفی',
  'Copper':'مس','Credit Services':'خدمات اعتباری','Department Stores':'فروشگاه‌های بزرگ','Diagnostics & Research':'تشخیص و پژوهش پزشکی',
  'Discount Stores':'فروشگاه‌های تخفیفی','Drug Manufacturers-General':'تولید داروهای عمومی',
  'Drug Manufacturers-Specialty & Generic':'تولید داروهای تخصصی و ژنریک','Education & Training Services':'خدمات آموزشی',
  'Electrical Equipment & Parts':'تجهیزات و قطعات برقی','Electronic Components':'قطعات الکترونیکی',
  'Electronic Gaming & Multimedia':'بازی‌های رایانه‌ای و چندرسانه‌ای','Electronics & Computer Distribution':'توزیع رایانه و لوازم الکترونیکی',
  'Engineering & Construction':'مهندسی و ساخت‌وساز','Entertainment':'سرگرمی','Farm & Heavy Construction Machinery':'ماشین‌آلات کشاورزی و سنگین ساختمانی',
  'Farm Products':'محصولات کشاورزی','Financial Conglomerates':'گروه‌های مالی','Financial Data & Stock Exchanges':'داده‌های مالی و بورس‌ها',
  'Food Distribution':'توزیع مواد غذایی','Footwear & Accessories':'کفش و لوازم جانبی','Furnishings, Fixtures & Appliances':'مبلمان و لوازم منزل',
  'Gambling':'شرط‌بندی','Gold':'طلا','Grocery Stores':'فروشگاه‌های مواد غذایی','Health Information Services':'خدمات اطلاعات سلامت',
  'Healthcare Plans':'طرح‌های پوشش درمانی','Home Improvement Retail':'خرده‌فروشی لوازم بازسازی خانه','Household & Personal Products':'محصولات خانگی و شخصی',
  'Industrial Distribution':'توزیع کالاهای صنعتی','Information Technology Services':'خدمات فناوری اطلاعات','Infrastructure Operations':'بهره‌برداری از زیرساخت‌ها',
  'Insurance Brokers':'کارگزاران بیمه','Insurance-Diversified':'بیمهٔ چندرشته‌ای','Insurance-Life':'بیمهٔ عمر',
  'Insurance-Property & Casualty':'بیمهٔ اموال و حوادث','Insurance-Reinsurance':'بیمهٔ اتکایی','Insurance-Specialty':'بیمهٔ تخصصی',
  'Integrated Freight & Logistics':'حمل بار و لجستیک یکپارچه','Internet Content & Information':'محتوا و اطلاعات اینترنتی','Internet Retail':'خرده‌فروشی اینترنتی',
  'Leisure':'تفریحات','Lodging':'اقامتگاه‌ها','Lumber & Wood Production':'تولید چوب و الوار','Luxury Goods':'کالاهای لوکس',
  'Marine Shipping':'حمل‌ونقل دریایی','Medical Care Facilities':'مراکز درمانی','Medical Devices':'دستگاه‌های پزشکی',
  'Medical Distribution':'توزیع محصولات پزشکی','Medical Instruments & Supplies':'ابزار و ملزومات پزشکی','Metal Fabrication':'ساخت محصولات فلزی',
  'Mortgage Finance':'تأمین مالی وام مسکن','Oil & Gas Drilling':'حفاری نفت و گاز','Oil & Gas E&P':'اکتشاف و تولید نفت و گاز',
  'Oil & Gas Equipment & Services':'تجهیزات و خدمات نفت و گاز','Oil & Gas Integrated':'شرکت‌های یکپارچهٔ نفت و گاز',
  'Oil & Gas Midstream':'انتقال و ذخیرهٔ نفت و گاز','Oil & Gas Refining & Marketing':'پالایش و فروش نفت و گاز',
  'Other Industrial Metals & Mining':'سایر فلزات صنعتی و معادن','Other Precious Metals & Mining':'سایر فلزات گران‌بها و معادن',
  'Packaged Foods':'غذاهای بسته‌بندی‌شده','Packaging & Containers':'بسته‌بندی و ظروف','Paper & Paper Products':'کاغذ و فرآورده‌های کاغذی',
  'Personal Services':'خدمات شخصی','Pharmaceutical Retailers':'داروخانه‌ها','Pollution & Treatment Controls':'کنترل و تصفیهٔ آلاینده‌ها','Publishing':'نشر',
  'REIT-Diversified':'صندوق املاک متنوع','REIT-Healthcare Facilities':'صندوق املاک درمانی','REIT-Hotel & Motel':'صندوق املاک هتلی',
  'REIT-Industrial':'صندوق املاک صنعتی','REIT-Mortgage':'صندوق وام رهنی','REIT-Office':'صندوق املاک اداری',
  'REIT-Residential':'صندوق املاک مسکونی','REIT-Retail':'صندوق املاک تجاری','REIT-Specialty':'صندوق املاک تخصصی',
  'Railroads':'حمل‌ونقل ریلی','Real Estate Services':'خدمات املاک','Real Estate-Development':'توسعهٔ املاک','Real Estate-Diversified':'املاک متنوع',
  'Recreational Vehicles':'خودروهای تفریحی','Rental & Leasing Services':'خدمات اجاره و لیزینگ','Residential Construction':'ساخت مسکن',
  'Resorts & Casinos':'تفریحگاه‌ها و کازینوها','Restaurants':'رستوران‌ها','Scientific & Technical Instruments':'ابزار علمی و فنی',
  'Security & Protection Services':'خدمات امنیتی و حفاظتی','Semiconductor Equipment & Materials':'تجهیزات و مواد نیمه‌رسانا',
  'Semiconductors':'نیمه‌رساناها','Shell Companies':'شرکت‌های بدون فعالیت عملیاتی','Silver':'نقره',
  'Software - Application':'نرم‌افزارهای کاربردی','Software-Application':'نرم‌افزارهای کاربردی','Software-Infrastructure':'نرم‌افزارهای زیرساختی',
  'Solar':'انرژی خورشیدی','Specialty Business Services':'خدمات تخصصی کسب‌وکار','Specialty Chemicals':'مواد شیمیایی تخصصی',
  'Specialty Industrial Machinery':'ماشین‌آلات صنعتی تخصصی','Specialty Retail':'خرده‌فروشی تخصصی','Staffing & Employment Services':'خدمات استخدام و کاریابی',
  'Steel':'فولاد','Telecom Services':'خدمات مخابراتی','Textile Manufacturing':'تولید منسوجات','Thermal Coal':'زغال‌سنگ حرارتی',
  'Tobacco':'دخانیات','Tools & Accessories':'ابزار و لوازم جانبی','Travel Services':'خدمات سفر','Trucking':'حمل بار جاده‌ای','Uranium':'اورانیوم',
  'Utilities-Diversified':'خدمات عمومی متنوع','Utilities-Independent Power Producers':'تولیدکنندگان مستقل برق','Utilities-Regulated Electric':'برق تعرفه‌ای',
  'Utilities-Regulated Gas':'گاز تعرفه‌ای','Utilities-Regulated Water':'آب تعرفه‌ای','Utilities-Renewable':'انرژی‌های تجدیدپذیر','Waste Management':'مدیریت پسماند',
  'Argentina':'آرژانتین','Australia':'استرالیا','Bahamas':'باهاما','Belgium':'بلژیک','Bermuda':'برمودا','Brazil':'برزیل',
  'British Virgin Islands':'جزایر ویرجین بریتانیا','Canada':'کانادا','Cayman Islands':'جزایر کیمن','Chile':'شیلی','China':'چین',
  'Colombia':'کلمبیا','Costa Rica':'کاستاریکا','Cyprus':'قبرس','Denmark':'دانمارک','Finland':'فنلاند','France':'فرانسه','Germany':'آلمان',
  'Gibraltar':'جبل‌الطارق','Greece':'یونان','Guernsey':'گرنزی','Hong Kong':'هنگ‌کنگ','India':'هند','Indonesia':'اندونزی','Ireland':'ایرلند',
  'Isle of Man':'جزیرهٔ من','Israel':'اسرائیل','Italy':'ایتالیا','Japan':'ژاپن','Jersey':'جرزی','Jordan':'اردن','Kazakhstan':'قزاقستان',
  'Luxembourg':'لوکزامبورگ','Macau':'ماکائو','Malaysia':'مالزی','Mexico':'مکزیک','Monaco':'موناکو','Netherlands':'هلند','Norway':'نروژ',
  'Panama':'پاناما','Peru':'پرو','Philippines':'فیلیپین','Singapore':'سنگاپور','South Africa':'آفریقای جنوبی','South Korea':'کرهٔ جنوبی',
  'Spain':'اسپانیا','Sweden':'سوئد','Switzerland':'سوئیس','Taiwan':'تایوان','Turkey':'ترکیه','United Arab Emirates':'امارات متحدهٔ عربی',
  'United Kingdom':'بریتانیا','United States':'آمریکا','Uruguay':'اروگوئه','Vietnam':'ویتنام'
 });

 addTranslations({
  'Checking data sources…':'بررسی منابع داده…','Checking the latest data…':'بررسی جدیدترین داده‌ها…',
  'Checking the additional bank prices…':'بررسی قیمت‌های تکمیلی بانک‌ها…','Checking valuations…':'بررسی ارزش‌گذاری‌ها…',
  'Keeping the previous valuation snapshot':'حفظ آخرین ارزش‌گذاری‌های ذخیره‌شده','Building the screener…':'آماده‌سازی غربالگر…',
  'Saving your local snapshot…':'ذخیرهٔ داده‌ها روی دستگاه…','Saving your library…':'ذخیرهٔ مجموعهٔ داده‌ها…',
  'Updating US listings':'به‌روزرسانی فهرست سهام آمریکا','Checking data sources':'بررسی منابع داده',
  'company tickers':'نمادهای شرکت‌ها','company profiles':'مشخصات شرکت‌ها','exchange rates':'نرخ‌های ارز','shares outstanding':'سهام منتشرشده',
  'dividends':'سودهای نقدی','financial statements':'صورت‌های مالی','historical prices':'قیمت‌های تاریخی','earnings per share':'سود هر سهم',
  'stock splits':'تجزیهٔ سهام','earnings calendar':'تقویم انتشار سود','SEC filing dates':'تاریخ ثبت گزارش‌های SEC',
  'stock profile':'مشخصات شرکت‌ها','exchange rate':'نرخ‌های ارز','stock shares outstanding':'سهام منتشرشده',
  'stock dividend events':'سودهای نقدی','stock statement v2':'صورت‌های مالی','stock prices':'قیمت‌های تاریخی','stock tailing eps':'سود هر سهم',
  'stock split events':'تجزیهٔ سهام','stock earning calendar':'تقویم انتشار سود','stock sec filing':'گزارش‌های SEC',
  'Incomplete stock directory':'فهرست سهام ناقص است.','Invalid GBP exchange rate':'نرخ تبدیل پوند معتبر نیست.',
  'Incomplete company snapshot':'اطلاعات شرکت‌ها ناقص است.','Insecure download redirect refused.':'تغییر مسیر دانلود به نشانی ناامن مسدود شد.',
  'Data file exceeds the expected size.':'حجم فایل بیش از حد مجاز است.','Download exceeds expected file size':'حجم فایل بیش از حد مجاز است.',
  'The provider file list is incomplete. Please try again later.':'فهرست فایل‌های منبع کامل نیست. بعداً دوباره تلاش کنید.',
  'Provider returned older prices. Previous data preserved.':'قیمت‌های دریافتی قدیمی‌تر بودند. داده‌های قبلی حفظ شدند.',
  'Provider returned older prices':'قیمت‌های دریافتی قدیمی‌تر بودند.',
  'Unexpected loss of listing coverage. Previous data preserved.':'تعداد نمادهای دریافت‌شده کمتر از حد انتظار بود. داده‌های قبلی حفظ شدند.',
  'Download stopped. Verified files will be reused on retry.':'دانلود متوقف شد. در تلاش بعدی از فایل‌های تأییدشده استفاده می‌شود.',
  'Could not finish the download. Check your connection and free disk space, then retry.':'دریافت داده‌ها کامل نشد. اتصال اینترنت و فضای خالی را بررسی و دوباره تلاش کنید.',
  'Could not complete this action. Check the local data and try again.':'این کار انجام نشد. داده‌های ذخیره‌شده را بررسی و دوباره تلاش کنید.',
  'A data update is running. Stop it or wait for it to finish.':'داده‌ها در حال به‌روزرسانی‌اند. فرایند را متوقف کنید یا منتظر پایان آن بمانید.',
  'Update in progress. Please wait before closing.':'پیش از بستن برنامه منتظر پایان به‌روزرسانی بمانید.',
  'Could not complete this action. Please try again.':'این کار انجام نشد. دوباره تلاش کنید.',
  'Update failed. Check the network and retry. Saved data remains available.':'به‌روزرسانی انجام نشد. اتصال اینترنت را بررسی کنید. داده‌های ذخیره‌شده همچنان در دسترس‌اند.'
 });
 window.dataMessage=text=>{
  if(!isPersian())return text.replace(/^\[(\d+)\/(\d+)\] /,'$1 of $2 · ');
  if(tr(text)!==text)return tr(text);
  const download=text.match(/^Could not download (.+) from (.+)\. Check your connection or try again later\.$/);
  if(download)return 'دریافت '+download[1]+' از '+download[2]+' ممکن نشد. اتصال اینترنت را بررسی کنید یا بعداً دوباره تلاش کنید.';
  if(text.startsWith('The provider checksum for '))return 'صحت فایل دریافت‌شده تأیید نشد. کمی بعد دوباره تلاش کنید.';
  if(text.startsWith('Incomplete or outdated download of '))return 'فایل دریافتی ناقص یا قدیمی است. کمی بعد دوباره تلاش کنید.';
  const prefix=text.match(/^\[(\d+)\/(\d+)\] /);
  const label=text.slice(prefix?.[0].length||0).split(' · ');
  let desc=label[0].replace(/…$/,'');
  const action=desc.match(/^(Downloading |Verified )/);
  if(action)desc=desc.slice(action[0].length);
  const name=tr(desc)!==desc?tr(desc):tr(desc.toLowerCase());
  let result=(prefix?prefix[1]+' از '+prefix[2]+' · ':'')+(action?.[1]==='Downloading '?'دریافت ':'')+name;
  if(action?.[1]==='Verified ')result+=' تأیید شد';
  if(label[1])result+=' · '+label[1].replace('retrying…','تلاش دوباره…').replace(' of ',' از ').replaceAll(' MB',' مگابایت');
  else if(text.endsWith('…'))result+='…';
  return result;
 };
 const refreshUI=bindTranslations(document.body);
})();
