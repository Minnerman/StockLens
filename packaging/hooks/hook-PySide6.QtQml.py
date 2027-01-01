"""WebEngine links QtQml but StockLens has no QML import tree or QML plugins."""
from PyInstaller.utils.hooks.qt import add_qt6_dependencies

hiddenimports, binaries, datas = add_qt6_dependencies(__file__)
