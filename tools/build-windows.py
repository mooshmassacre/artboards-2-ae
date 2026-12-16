#!/usr/bin/env python3
"""Build outputs/Artboards-2-AE-Windows-<version>.zip: the installer .exe plus the plain .ccx.
Run on Windows. Uses the C# compiler that ships with .NET Framework 4, nothing else to install."""
from pathlib import Path
import json, os, subprocess, sys, tempfile, zipfile
ROOT = Path(__file__).resolve().parents[1]; SRC = ROOT / 'uxp'; WIN = ROOT / 'installer/windows'
csc = Path(os.environ.get('WINDIR', '')) / 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if os.name != 'nt' or not csc.exists(): sys.exit('Este build precisa do Windows com .NET Framework 4.')
version = json.loads((SRC / 'manifest.json').read_text(encoding='utf-8'))['version']
text = lambda p: p.read_text(encoding='utf-8').replace('\r\n', '\n')

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp); ccx = tmp / f'Artboards-2-AE-{version}.ccx'; exe = tmp / 'Instalar Artboards 2 AE.exe'
    with zipfile.ZipFile(ccx, 'w', zipfile.ZIP_DEFLATED) as z:
        for p in sorted(SRC.rglob('*')):
            if p.is_file() and not p.name.startswith('.'): z.write(p, p.relative_to(SRC).as_posix())
        z.write(ROOT / 'LICENSE', 'LICENSE.md')
    info = tmp / 'Version.cs'
    info.write_text(f'[assembly: System.Reflection.AssemblyVersion("{version}.0")]\n', encoding='utf-8')
    subprocess.run([str(csc), '/nologo', '/target:winexe', '/optimize+', '/codepage:65001', f'/out:{exe}',
        f'/win32icon:{WIN / "icon.ico"}', f'/win32manifest:{WIN / "app.manifest"}',
        f'/resource:{ccx},plugin.ccx', f'/resource:{ROOT / "installer/icon.png"},icon.png',
        '/r:System.Windows.Forms.dll', '/r:System.Drawing.dll', str(WIN / 'Installer.cs'), str(info)], check=True)
    folder = f'Artboards 2 AE {version} - Windows'
    out = ROOT / f'outputs/Artboards-2-AE-Windows-{version}.zip'
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        z.write(exe, f'{folder}/{exe.name}'); z.write(ccx, f'{folder}/{ccx.name}')
        z.writestr(f'{folder}/LEIA-ME.txt', text(WIN / 'LEIA-ME.txt').replace('\n', '\r\n').encode('utf-8'))
        z.writestr(f'{folder}/LICENSE.md', text(ROOT / 'LICENSE').encode('utf-8'))
print(out)
