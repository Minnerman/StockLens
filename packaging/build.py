"""Build one native installer set on its target OS. No downloads or user data."""
import argparse
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image
from PySide6.QtGui import QImage, QPainter
from PySide6.QtSvg import QSvgRenderer

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'build'
DIST = ROOT / 'dist' / 'StockLens'
OUTPUT = ROOT / 'release'
VERSION = re.search(r'^VERSION\s*=\s*"([0-9]+\.[0-9]+\.[0-9]+)"',
                    (ROOT / "stocklens.py").read_text(encoding="utf-8"), re.M).group(1)


def run(*parts, **kwargs):
    subprocess.run([str(p) for p in parts], check=True, **kwargs)


def icons():
    image = QImage(1024, 1024, QImage.Format.Format_ARGB32_Premultiplied)
    image.fill(0)
    svg = QSvgRenderer(str(ROOT / 'stocklens.svg'))
    if not svg.isValid():
        raise ValueError('Invalid StockLens icon')
    painter = QPainter(image)
    svg.render(painter)
    painter.end()
    if not image.save(str(BUILD / 'stocklens.png')):
        raise OSError('Could not render app icon')
    with Image.open(BUILD / 'stocklens.png') as png:
        png.save(BUILD / 'stocklens.ico', sizes=[(s, s) for s in (16, 20, 24, 32, 40, 48, 64, 128, 256)])
        if sys.platform == 'darwin':
            png.save(BUILD / 'stocklens.icns')


def linux():
    if platform.machine() != 'x86_64':
        raise RuntimeError('Build these packages on x86_64 Linux.')
    name = f'StockLens-{VERSION}-linux-x64'
    with tempfile.TemporaryDirectory(dir=BUILD) as work:
        package = Path(work) / "package"
        app = package / 'opt' / 'stocklens'
        shutil.copytree(DIST, app, symlinks=True)
        applications = package / 'usr/share/applications'
        applications.mkdir(parents=True)
        shutil.copyfile(ROOT / 'packaging/stocklens.desktop', applications / 'stocklens.desktop')
        icon = package / 'usr/share/icons/hicolor/scalable/apps/stocklens.svg'
        icon.parent.mkdir(parents=True)
        shutil.copyfile(ROOT / 'stocklens.svg', icon)
        (package / 'usr/bin').mkdir()
        (package / 'usr/bin/stocklens').symlink_to('/opt/stocklens/StockLens')
        (package / 'DEBIAN').mkdir(mode=0o755)
        size = sum(f.stat().st_size for f in app.rglob('*') if not f.is_symlink() and f.is_file())
        owner = os.getenv('GITHUB_REPOSITORY_OWNER', '')
        contact = owner + '@users.noreply.github.com' if re.fullmatch('[A-Za-z0-9-]+', owner) else 'stocklens@localhost'
        (package / 'DEBIAN/control').write_text(f"""Package: stocklens
Version: {VERSION}
Architecture: amd64
Section: utils
Priority: optional
Maintainer: StockLens contributors <{contact}>
Installed-Size: {size // 1024}
Depends: libc6 (>= 2.39), libstdc++6, libnss3, libasound2t64, libdbus-1-3, libgl1, libegl1, libfontconfig1, libx11-6, libxcb-cursor0, libxcb-shape0, libxcb-icccm4, libxcb-keysyms1, libxcb-xkb1, libxkbcommon-x11-0, libxcomposite1, libxdamage1, libxrandr2, libxfixes3, libxtst6, libgbm1
Description: Desktop equity screener and financial charts
 Explore US-listed companies with locally stored market data.
 Download the financial data directly from providers on first launch.
""", encoding='utf-8')
        run('dpkg-deb', '--root-owner-group', '-Zzstd', '-z6', '--build', package, OUTPUT / (name + '.deb'))
    # Normalise archive ownership so no details about the build machine leak out.
    run('tar', '--owner=0', '--group=0', '--numeric-owner',
        '-I', 'pigz -3' if shutil.which('pigz') else 'gzip -3',
        '-cf', OUTPUT / (name + '.tar.gz'), '-C', DIST.parent, DIST.name)


def macos():
    arch = {'x86_64': 'x64', 'arm64': 'arm64'}[platform.machine()]
    app = DIST.with_suffix('.app')
    with tempfile.TemporaryDirectory(dir=BUILD) as work:
        # Preserve both symlinks inside Qt frameworks and PyInstaller's ad-hoc signature.
        run('ditto', app, Path(work) / app.name)
        (Path(work) / 'Applications').symlink_to('/Applications', target_is_directory=True)
        run('hdiutil', 'create', '-ov', '-volname', 'StockLens', '-srcfolder', work,
            '-format', 'UDZO', OUTPUT / f'StockLens-{VERSION}-macos-{arch}.dmg')


def windows():
    compiler = shutil.which('iscc') or Path(os.environ['ProgramFiles(x86)']) / 'Inno Setup 6/ISCC.exe'
    run(compiler, '/Qp', '/DAppVersion=' + VERSION, ROOT / 'packaging/windows.iss')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    phase = parser.add_mutually_exclusive_group()
    phase.add_argument('--freeze-only', action='store_true')
    phase.add_argument('--package-only', action='store_true')
    args = parser.parse_args()
    os.chdir(ROOT)
    tag = os.getenv('GITHUB_REF', '')
    if tag.startswith('refs/tags/') and tag != f'refs/tags/v{VERSION}':
        sys.exit('The release tag must match VERSION in stocklens.py')
    if not args.package_only:
        BUILD.mkdir(exist_ok=True)
        icons()
        run(sys.executable, '-m', 'PyInstaller', '--noconfirm', '--clean', '--log-level=WARN',
            'packaging/StockLens.spec', env=dict(os.environ, STOCKLENS_VERSION=VERSION,
                                              PYINSTALLER_CONFIG_DIR=str(BUILD / 'cache')))
    if not args.freeze_only:
        OUTPUT.mkdir(exist_ok=True)
        {'win32': windows, 'darwin': macos, 'linux': linux}[sys.platform]()
