#!/usr/bin/env python3
"""Package uxp/ as outputs/Artboards-2-AE-<version>.ccx."""
from pathlib import Path
import json, zipfile
ROOT = Path(__file__).resolve().parents[1]; SRC = ROOT / 'uxp'
version = json.loads((SRC / 'manifest.json').read_text())['version']
out = ROOT / f'outputs/Artboards-2-AE-{version}.ccx'
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    for p in sorted(SRC.rglob('*')):
        if p.is_file() and not p.name.startswith('.'): z.write(p, p.relative_to(SRC).as_posix())
    z.write(ROOT / 'LICENSE', 'LICENSE.md')
print(out)
