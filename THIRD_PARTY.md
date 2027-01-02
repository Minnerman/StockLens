# StockLens third-party notices

The StockLens code is released under the MIT licence. The licence applies to StockLens code and artwork. Each dependency keeps its own licence.

## Desktop runtime

The packaged build uses CPython 3.12 (PSF licence), [DuckDB](https://github.com/duckdb/duckdb) (MIT), Requests (Apache-2.0), Certifi (MPL-2.0), urllib3 (MIT), idna (BSD) and charset-normalizer (MIT). PyInstaller builds the executable using its GPL bootloader exception. See the bundled licences directory for notices.

StockLens uses dynamically linked [Qt and Qt for Python](https://doc.qt.io/qtforpython-6/licenses.html) including PySide6, Shiboken, Qt Widgets, WebChannel, SVG and WebEngine under the GNU Lesser General Public License version 3 where applicable. The package includes the LGPL v3 and GPL v3 texts. Qt and PySide are used unmodified. You may replace these libraries with compatible modified versions and reverse engineer this application for debugging those modifications. The build keeps shared libraries separate. Rebuild using the public scripts and compatible libraries when code signing or platform rules require it.

For the pinned Qt 6.11.3 release see the [Qt sources](https://download.qt.io/archive/qt/6.11/6.11.3/submodules/), [Qt for Python sources](https://code.qt.io/cgit/pyside/pyside-setup.git/tree/?h=v6.11.3) and [Qt for Python build instructions](https://doc.qt.io/qtforpython-6/building_from_source/index.html). Chromium and dependencies embedded in Qt WebEngine have additional terms. See [Qt WebEngine licensing and third-party credits](https://doc.qt.io/qt-6/qtwebengine-licensing.html) and the corresponding qtwebengine source tree. See also the [Certifi source](https://github.com/certifi/python-certifi).

Update verification uses [PyNaCl](https://pynacl.readthedocs.io/) (Apache-2.0), libsodium (ISC), CFFI (MIT) and pycparser (BSD). The package licences are included in the application.

## Data providers

Contains software to retrieve the [Defeat Beta financial database](https://huggingface.co/datasets/defeatbeta/yahoo-finance-data) from Hugging Face, available under the [Open Data Commons Attribution License v1.0](https://opendatacommons.org/licenses/by/1-0/). The dataset cites Yahoo Finance and other sources. StockLens builds derived views and computes aggregates on the user's device. The downloadable listing directory is from [Nasdaq Trader](https://www.nasdaqtrader.com/trader.aspx?id=symbollookup). Users are responsible for complying with applicable provider terms. Data rights are separate from software rights. No endorsement is implied.

No market data is included in the code repository or installers. Illustrations in the user interface and project screenshots are synthetic.

## Optional ETF sources

The fund directory is matched to Nasdaq Trader ETF listings. [ETFIQ (etfiq.com)](https://etfiq.com/data/) supplies calculated metrics, fund data from issuers and total return indices. See [methodology](https://etfiq.com/methodology/) and [licence and attribution](https://etfiq.com/license/). Closing price data powered by [Tiingo.com](https://www.tiingo.com/). Issuer and vendor fields retain their respective terms. Matching candles may use the local Defeat Beta database and [benjaminpo’s finance dataset on Kaggle](https://www.kaggle.com/datasets/benjaminpo/finance-dataset). Users opt into ETF downloads separately. Basic requests starter funds and individual symbols as needed. Complete requests available histories for the entire ETF catalogue. Updates follow the chosen scope. Providers receive direct requests that can include ticker symbols. StockLens stores fund data and download progress locally. Provider terms and coverage apply to both download options.
