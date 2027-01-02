# The explicit allow-list keeps personal settings, databases and reports out of releases.
import os
import sys
from importlib.metadata import distribution
from pathlib import Path

root = Path(SPECPATH).parent
build = root / 'build'
assets = ['index.html', 'app.js', 'chart.js', 'financials.js', 'welcome.js', 'welcome.css',
          'etf.js', 'etf.css', 'etf_charts.js', 'etf_charts.css',
          'style.css', 'i18n.js', 'i18n.css', 'install.js', 'stocklens.svg',
          'README.md', 'README.fa.md', 'LICENSE', 'THIRD_PARTY.md']
files = [(str(root / filename), '.') for filename in assets]
files += [(str(build / 'stocklens.png'), '.'), (str(root / 'packaging/licenses'), 'licenses')]
for name in ('requests', 'certifi', 'charset_normalizer', 'idna', 'urllib3', 'duckdb', 'pyinstaller',
             'PyNaCl', 'cffi', 'pycparser'):
    for f in distribution(name).files or []:
        if '.dist-info/licenses/' in f.as_posix():
            files.append((str(f.locate()), 'licenses/' + name))
icon = { 'win32': 'stocklens.ico', 'darwin': 'stocklens.icns' }.get(sys.platform, 'stocklens.png')
a = Analysis([str(root / 'stocklens.py')], pathex=[str(root)], datas=files,
             hookspath=[str(root / 'packaging/hooks')],
             hiddenimports=['_cffi_backend', 'PySide6.QtWebEngineCore', 'PySide6.QtWebChannel', 'PySide6.QtSvg'],
             excludes=['tkinter', 'PIL', 'numpy', 'pandas', 'matplotlib', 'pytest', 'IPython'])

# QtWebEngine's helper and ICU/resources are collected by PyInstaller's Qt hooks.
# The desktop app uses Qt Widgets and HTML, with no QML or translated Chromium UI.
def keep(entry):
    dest = '/' + entry[0].replace('\\', '/')
    if '/qml/' in dest or '/translations/qtwebengine_locales/' in dest and not dest.endswith(('/en-GB.pak', '/en-US.pak')):
        return False
    return True

pyz = PYZ(a.pure)
exe = EXE(pyz, a.scripts, [], exclude_binaries=True, name='StockLens', icon=str(build / icon),
          strip=False, upx=False, console=False)
bundle = COLLECT(exe, list(filter(keep, a.binaries)), list(filter(keep, a.datas)),
                 strip=False, upx=False, name='StockLens')
if sys.platform == 'darwin':
    version = os.environ['STOCKLENS_VERSION']
    app = BUNDLE(bundle, name='StockLens.app', icon=str(build / icon),
                 bundle_identifier='app.stocklens.desktop', version=version,
                 info_plist={'CFBundleShortVersionString': version,
                             'LSFileQuarantineEnabled': True,
                             'NSHighResolutionCapable': True,
                             'LSApplicationCategoryType': 'public.app-category.finance'})
