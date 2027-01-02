# StockLens · US stock and ETF screener

[**فارسی — معرفی، دانلود و راهنمای نصب**](README.fa.md)

**[Free desktop downloads](#install)** &nbsp; · &nbsp; [All releases](https://github.com/Minnerman/StockLens/releases) &nbsp; · &nbsp; [Getting started](#get-started)

StockLens is a free, open-source screener for US-listed stocks and ETFs on Windows, macOS and Linux. Use it in English or Persian. Download the data once and explore your library offline, with no subscription or StockLens account.

- **Stocks** — Compare a company's P/E with its ten-year average and median. Track earnings per share (EPS) and free cash flow yield, and explore up to 20 years of daily, weekly or monthly candlestick charts where available.
- **ETFs** — Filter funds by fees, returns and risk, explore their holdings and compare up to five funds side by side. The optional bulk download saves available ETF histories for offline use.

<div dir="rtl" lang="fa">

استاک‌لنز نرم‌افزاری رایگان و متن‌باز برای غربالگری سهام و صندوق‌های قابل معامله (ETF) در بورس‌های آمریکاست. پس از دانلود داده‌ها می‌توانید بدون اینترنت شرکت‌ها را از نظر بنیادی تحلیل کنید و کارمزد، بازده و ترکیب دارایی‌های حداکثر پنج صندوق را با هم مقایسه کنید.

</div>

![StockLens desktop dashboard with illustrative companies](docs/dashboard.png)

*Interface preview with fictional data. The release contains no market database.*

## Install

Choose your free **StockLens 0.4.0** installer below. Python and the desktop runtime are included. You can also [browse release files](https://github.com/Minnerman/StockLens/releases/latest).

| Computer | Download | Install |
| --- | --- | --- |
| Windows 11, x64 | [Windows setup (.exe)](https://github.com/Minnerman/StockLens/releases/download/v0.4.0/StockLens-0.4.0-windows-x64.exe) | Run Setup and open StockLens from Start. The desktop shortcut is optional. |
| Mac, Apple silicon | [Mac Apple silicon (.dmg)](https://github.com/Minnerman/StockLens/releases/download/v0.4.0/StockLens-0.4.0-macos-arm64.dmg) | Open the disk image and drag StockLens into Applications. |
| Mac, Intel | [Mac Intel (.dmg)](https://github.com/Minnerman/StockLens/releases/download/v0.4.0/StockLens-0.4.0-macos-x64.dmg) | Use the Intel disk image and drag StockLens into Applications. |
| Linux Mint 22 or Ubuntu 24.04, x64 | [Mint / Ubuntu (.deb)](https://github.com/Minnerman/StockLens/releases/download/v0.4.0/StockLens-0.4.0-linux-x64.deb) | Open the package with the software installer, select Install and launch StockLens from the menu. |
| Other compatible Linux desktops, x64 | [Linux archive (.tar.gz)](https://github.com/Minnerman/StockLens/releases/download/v0.4.0/StockLens-0.4.0-linux-x64.tar.gz) | Extract the entire folder and run the StockLens executable. Requires a compatible desktop and system libraries, including glibc 2.39 or newer. |

These are preview builds. Windows and macOS packages do not have verified publisher signatures or Apple notarisation. Your system may warn or block installation. Use a trusted release and compare its file digest to [SHA256SUMS.txt](https://github.com/Minnerman/StockLens/releases/download/v0.4.0/SHA256SUMS.txt). Follow your operating system's security guidance. The source build is also available below.

## Updating StockLens

If you are using **0.1.3 or earlier**, close StockLens and install 0.4.0 once from the links above. Keep your existing application data folder to reuse your library, settings and watchlist.

- Starting with **0.2.2**, select **Update** in a new-version notification or under **Check for Updates**. StockLens downloads the matching installer, verifies its signed checksum and starts installation. Save your work first. The app restarts after installation. Your operating system may ask for approval. If it cannot finish automatically, **Show installer** opens the folder containing the verified file.
- Automatic checks run daily while StockLens is open. To disable them, clear **Automatically check for new versions**. Click × on a notification to dismiss that release. Nothing is installed until you choose **Update**.
- On Mac, run StockLens from **Applications**. On Linux, the Debian package asks for administrator approval. The portable Linux edition needs a writable, standalone **StockLens** folder. Mac and portable updates keep a recovery copy next to the app in a hidden `.StockLens-backup-*` folder. After checking the new version, you can remove an unneeded backup. Source checkouts are updated manually.
- **Update data** refreshes stock prices and company reports. Choose **Update ETFs** in the ETF section for funds. Your library remains usable offline.

## English and Persian

Select **فارسی** on the setup screen or toolbar to use the right-to-left Persian interface. Select **English** to switch back. StockLens remembers the language on this device. Company names, ticker symbols and provider descriptions keep their original text. Dates remain Gregorian and charts run from earlier to later periods in both languages.

## Get started

1. Allow about **3 GB of free space** for stock setup and updates. Open StockLens and select **Download financial data**. A new library currently downloads about **700 MB** directly from data providers. The final indexing step may take a few minutes.
2. The first view shows listings above **$10 billion**. Select **All above $10M** to browse the full available library. The search in the toolbar opens any stock in your library without changing the screener. Type a ticker or company name, then click a result or use ↑, ↓ and Enter. The search inside **Screener** narrows the list below it.
3. Click a company, select **Monthly**, **Weekly** or **Daily**, and choose a range up to **20Y** or **All**. Hover across the charts to inspect the same period. Scroll to zoom, drag to pan and double-click to reset.
4. Open **Financials** for annual and quarterly figures. **P/E vs avg** and **P/E vs median** compare the latest available multiple with the historical reference. The star saves a company locally.
5. Select **Update data** when online. The app verifies saved data, fetches changed files and refreshes the listing directory. A changed file is downloaded in full. A large refresh can use about as much bandwidth as the initial setup. Completed and verified files can be reused after cancellation. A partial file restarts.

<details>
<summary>First-run screen</summary>

![First-run setup](docs/setup.png)
</details>

**Dividend Yield** shows the previous 365 days of distributions per share, including special dividends, as a percentage of the latest close. **Free Cash Flow Yield** shows operating cash flow less capital spending over the trailing 12 months as a percentage of market capitalisation. Both appear below the charts. A dash means no value is available.

**Shortcuts** — `Ctrl+K` (Mac `⌘K`) search all stocks, `/` search the list, `↑` and `↓` switch companies, `M` monthly, `W` weekly, `D` daily, `F` toggle watchlist, `E` expand chart, `Esc` close a dialog or restore the layout.

## Optional ETF library

After stock setup, open **ETFs** and choose **Download ETFs** or **Update ETFs**. For offline use, choose **Complete → Start download**. You can skip ETF downloads if you only need stocks.

| Option | What StockLens downloads |
| --- | --- |
| **Basic** | The US ETF catalogue, screening data and histories for 21 popular funds where available. Open or compare other funds online to save them individually. Switching to Basic keeps histories you already have. |
| **Complete** | The catalogue and all available price histories, holdings and fund metrics. Choose this before going offline. A full download can take time and use several hundred megabytes of additional storage. |
| **Update** | The latest catalogue and updates for your chosen library. Basic updates the starter set and saved funds. Complete also checks newly listed ETFs. Changed funds may need their entire history downloaded again. |

**Progress and recovery**

You can browse while the download runs in the background. StockLens retries temporary failures and saves completed downloads. Choose **Pause** to stop. After a pause or interruption, choose **Resume** to continue from saved progress, even after reopening StockLens.

**Offline screening**

Check how many histories were saved. **Filters → Saved histories only** limits the list to funds with local charts. In Complete mode, opening a fund with missing history stays offline. Choose **Refresh fund** when online to retry it. Data providers may have no price series, holdings or valuations for a fund. The catalogue count can therefore exceed the number of saved histories.

**Exploring funds**

**Stocks** opens the company screener and **All** combines stocks and ETFs. Stock updates, ETF downloads and software updates are separate. ETF favourites, filters and the last selected fund are saved on this device.

- Screen by assets, fees, yield, performance, risk, strategy and portfolio exposures. Open **Fund details**, **Holdings** or **Allocation** to inspect the portfolio and follow a matched holding to its stock chart. Compare up to five funds over shared dates. Filters skip unavailable values. Some metrics require a saved history or holdings report.
- Choose daily, weekly or monthly prices. Candles and volume require matching daily data for the entire bar. A line or dot indicates closing prices only. Use the two lower chart menus to examine growth of $10,000 with distributions reinvested, drawdowns, income, yield and dated portfolio P/E. Growth and comparison charts show their return basis.
- Price drawdowns measure losses from prior closing highs. Three- and four-month declines use highs inside those calendar windows. Beta against SPY and annualised volatility use 36 monthly returns. Distribution growth uses trailing annual cash totals. Estimated cash amounts inferred from split-adjusted prices and total returns can include capital gains and return of capital. Income can be unavailable when payment counts disagree.
- StockLens prefers dated issuer valuations. Portfolio P/E and P/B estimates use a weighted harmonic mean when at least 80% of assets have matched positive ratios. The AI proxy sums a fixed set of large technology holdings (NVDA, AMD, AVGO, TSM, ASML, ARM, MSFT, GOOG, GOOGL, AMZN and META) when at least 90% of weight is matched. It cannot measure all AI-related activity. Portfolio P/E builds from observed monthly snapshots. Ten-year averages and medians require a decade of history and at least 60 valid months. Today's holdings are never projected into the past.
- Data comes directly from [ETFIQ (etfiq.com)](https://etfiq.com/data/), including issuer data and closing prices powered by [Tiingo.com](https://www.tiingo.com/), and the Nasdaq Trader listing directory. Candles use matched local prices or [benjaminpo's finance dataset on Kaggle](https://www.kaggle.com/datasets/benjaminpo/finance-dataset) for covered Nasdaq listings. See the dates and sources in the app and the [ETFIQ terms](https://etfiq.com/license/). Source rights and availability vary. The local library is stored in `etfs.sqlite` alongside `etf-preferences.json`. No fund data is distributed in the app.

## Data, privacy and limitations

- **Personal research.** The app requests the [Defeat Beta financial database](https://huggingface.co/datasets/defeatbeta/yahoo-finance-data) from Hugging Face, including Yahoo Finance prices, profiles, statements, exchange rates and filing metadata. The dataset is marked [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/) and intended for research and education. StockLens derives weekly and monthly candles, ratios, earnings series and screen results locally. It checks each of the eleven source files against the provider's SHA-256 manifest. It also reads the [Nasdaq Trader listing file](https://www.nasdaqtrader.com/trader.aspx?id=symbollookup) over HTTPS and checks directory coverage.
- App version checks send a request to the public GitHub releases API with the StockLens version. Choosing **Update** downloads the signed checksum list and one matching release asset from GitHub. Your watchlist, settings and library stay on your device. The last successful check and notification preferences are saved in `app-updates.json` alongside your preferences.
- The program contains no market database, hosted proxy, analytics or shared API credentials. Data providers receive normal direct web requests. Clicking external links opens your browser, and a company link can include its ticker or SEC identifier. Provider access rules and third-party rights apply separately. Check applicable terms before commercial use or sharing any data.
- Includes US-listed foreign companies where covered. Price history begins with the available US trading data. There is no automatic Finviz or Yahoo website collection, forward P/E feed or bundled pre-US trading history. Listings with missing, stale or incompatible share counts can be omitted. A market cap estimate is the closing price times available shares. Cross-listings, ADRs, ticker reuse, corporate actions and revisions can affect estimates. Stock charts sum daily volume and exclude dividend reinvestment.
- The price/earnings ratio uses the close and available trailing earnings. Non-positive earnings appear on the EPS chart and leave gaps on the P/E chart. The ten-year mean and median require 120 monthly prices preceding the latest price month and at least 60 usable positive multiples. No negative or undefined multiples enter the statistics. Reporting dates can be estimated. The app does not guarantee complete point-in-time data or real-time quotes. Verify important figures against issuer filings.
- A failed stock download keeps the previous working snapshot. Reopen the app and retry if a provider is unavailable. Financial data updates are manual. Opening a saved library works offline.
- Data and preferences are stored under the local application data folder for StockLens. Typical locations are `%LOCALAPPDATA%\StockLens` on Windows, `~/Library/Application Support/StockLens` on macOS and `~/.local/share/StockLens` on Linux. Use the `STOCKLENS_HOME` environment variable for a separate library. The app installer and this folder are independent.

## Run from source

Use 64-bit Python 3.12 with a graphical desktop. From the project folder on Windows run the following in PowerShell.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe stocklens.py
```

On macOS or Linux use the following commands.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python stocklens.py
```

On Ubuntu/Mint, install Python's venv package if missing. The Linux desktop libraries are listed in the [build workflow](.github/workflows/desktop.yml). For optional locally supplied SEC and earnings-calendar files, see [historical inputs](docs/history.md).

## Build installers

See the [release guide](docs/release.md) for GitHub Actions and local builds. Review the [MIT licence](LICENSE) for StockLens and [third-party notices](THIRD_PARTY.md) for dependencies and data terms.
