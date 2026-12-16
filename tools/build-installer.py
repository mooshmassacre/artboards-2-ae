#!/usr/bin/env python3
"""Build outputs/Artboards-2-AE-Instalador-<version>.zip (macOS, Apple silicon + Intel)."""
from pathlib import Path
import json, plistlib, shutil, subprocess, tempfile
ROOT = Path(__file__).resolve().parents[1]
version = json.loads((ROOT / 'uxp/manifest.json').read_text())['version']
run = lambda *a: subprocess.run([str(x) for x in a], check=True)
with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp); app = tmp / 'Instalar Artboards 2 AE.app'; contents = app / 'Contents'
    (contents / 'MacOS').mkdir(parents=True); res = contents / 'Resources'
    shutil.copytree(ROOT / 'uxp', res / 'plugin', ignore=shutil.ignore_patterns('.*'))
    shutil.copy(ROOT / 'LICENSE', res / 'plugin/LICENSE.md')
    for arch in ('arm64', 'x86_64'):
        run('swiftc', '-O', '-target', f'{arch}-apple-macos12.0', ROOT / 'installer/main.swift', '-o', tmp / arch)
    run('lipo', '-create', tmp / 'arm64', tmp / 'x86_64', '-output', contents / 'MacOS/installer')
    icons = tmp / 'icon.iconset'; icons.mkdir()
    for s in (16, 32, 128, 256, 512):
        for k in (1, 2):
            run('sips', '-z', s * k, s * k, ROOT / 'installer/icon.png', '--out', icons / f"icon_{s}x{s}{'@2x' if k == 2 else ''}.png")
    run('iconutil', '-c', 'icns', icons, '-o', res / 'icon.icns')
    (contents / 'Info.plist').write_bytes(plistlib.dumps({
        'CFBundleIdentifier': 'studio.mooshmassacre.artboards2ae.installer', 'CFBundleName': 'Instalar Artboards 2 AE',
        'CFBundleExecutable': 'installer', 'CFBundleIconFile': 'icon', 'CFBundlePackageType': 'APPL',
        'CFBundleShortVersionString': version, 'CFBundleVersion': version, 'LSMinimumSystemVersion': '12.0', 'NSHighResolutionCapable': True}))
    # Ad-hoc signature. Public distribution needs Developer ID signing and notarization.
    run('codesign', '--force', '--deep', '-s', '-', app)
    out = ROOT / f'outputs/Artboards-2-AE-Instalador-{version}.zip'; out.unlink(missing_ok=True)
    run('ditto', '-c', '-k', '--keepParent', app, out)
print(out)
