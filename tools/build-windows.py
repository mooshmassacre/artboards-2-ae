#!/usr/bin/env python3
"""Build outputs/Artboards-2-AE-Windows-<version>.zip: the .ccx plus install/remove scripts.
Runs on any OS; needs only Python. The scripts call Adobe's own plugin installer agent."""
from pathlib import Path
import io, json, zipfile
ROOT = Path(__file__).resolve().parents[1]; SRC = ROOT / 'uxp'; WIN = ROOT / 'installer/windows'
version = json.loads((SRC / 'manifest.json').read_text())['version']
text = lambda p: p.read_text(encoding='utf-8').replace('\r\n', '\n')

ccx = io.BytesIO()
with zipfile.ZipFile(ccx, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in sorted(SRC.rglob('*')):
        if p.is_file() and not p.name.startswith('.'): z.write(p, p.relative_to(SRC).as_posix())
    z.write(ROOT / 'LICENSE', 'LICENSE.md')

folder = f'Artboards 2 AE {version} - Windows'
out = ROOT / f'outputs/Artboards-2-AE-Windows-{version}.zip'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr(f'{folder}/Artboards-2-AE-{version}.ccx', ccx.getvalue())
    for p in sorted(WIN.glob('*.cmd')):  # cmd.exe needs CRLF line endings
        z.writestr(f'{folder}/{p.name}', text(p).replace('\n', '\r\n').encode('utf-8'))
    z.writestr(f'{folder}/LEIA-ME.txt', text(WIN / 'LEIA-ME.txt').replace('\n', '\r\n').encode('utf-8'))
    z.writestr(f'{folder}/LICENSE.md', text(ROOT / 'LICENSE').encode('utf-8'))
print(out)
