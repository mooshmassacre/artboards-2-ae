#!/usr/bin/env python3
"""Build the CEP beta from the validated JSX; no geometry reimplementation."""
from pathlib import Path
import hashlib, json, zipfile, re, struct, zlib, math
ROOT=Path(__file__).resolve().parents[1]
PLUGIN=ROOT/'plugin'
source=(ROOT/'outputs/Artboards 2 AE.jsx').read_text()
assert 'v1.0.3' in source
engine=source.replace('#target photoshop\n','',1)
def once(old,new):
    global engine
    assert engine.count(old)==1, old[:100]
    engine=engine.replace(old,new,1)
once('(function () {','var A2AEEngine = {};\nA2AEEngine.run = function (panelOptions) {')
once('}());','};')
once("if (!app.documents.length) { alert('Abra um PSD com artboards antes de executar.',TITLE); return; }", "if (!app.documents.length) return {status:'error',message:'Abra um PSD com artboards antes de executar.'};")
once('options = ui(); if (!options) return;', 'options = panelOptions;')
a=engine.index("        alert(boards.length + ' artboard(s) convertida(s).")
b=engine.index('\n    } catch (error)',a)
engine=engine[:a]+"        return {status:'success',message:boards.length + ' artboard(s) convertida(s).\\n' + result};"+engine[b:]
a=engine.index("        showFailure('Versão: 1.0.3")
b=engine.index('\n    } finally {',a)
engine=engine[:a]+"""        return {status:'error',message:'A conversão foi interrompida. O original foi preservado.',
            diagnostic:'Plugin 0.1.0 beta / motor 1.0.3\\nPhotoshop: ' + app.version + '\\nEtapa: ' + stage + '\\n' + error.message +
            (error.line ? '\\nLinha: ' + error.line : '') + cleanup};"""+engine[b:]
(PLUGIN/'host/engine.jsx').write_text(engine)
(PLUGIN/'LICENSE.md').write_bytes((ROOT/'LICENSE').read_bytes())
(PLUGIN/'ENGINE-PROVENANCE.json').write_text(json.dumps({'engineVersion':'1.0.3','panelVersion':'0.1.0-beta.1','source':'outputs/Artboards 2 AE.jsx','sourceSHA256':hashlib.sha256(source.encode()).hexdigest(),'adaptation':'Entrypoint, panel options and return values only; conversion functions unchanged.'},indent=2)+'\n')
# Original code-native icon: offset artboard frames plus an arrow, transparent PNGs.
# Supersampling keeps small dock icons clean without external imaging dependencies.
segments=[(4,13,4,4),(4,4,16,4),(16,4,16,7),(7,17,7,8),(7,8,20,8),(20,8,20,13),(10,20,10,12),(10,12,15,12),(10,20,15,20),(14,16,23,16),(19,12,23,16),(23,16,19,20)]
def distance(px,py,x1,y1,x2,y2):
    dx,dy=x2-x1,y2-y1
    t=max(0,min(1,((px-x1)*dx+(py-y1)*dy)/(dx*dx+dy*dy)))
    return math.hypot(px-(x1+t*dx),py-(y1+t*dy))
def png(path,size,rgb):
    rows=[]; samples=4
    for y in range(size):
        row=bytearray([0])
        for x in range(size):
            hit=0
            for sy in range(samples):
                for sx in range(samples):
                    px=(x+(sx+.5)/samples)*26/size; py=(y+(sy+.5)/samples)*26/size
                    if min(distance(px,py,*line) for line in segments)<=.85:hit+=1
            row.extend((*rgb,round(255*hit/(samples*samples))))
        rows.append(bytes(row))
    def chunk(kind,data):return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',size,size,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows)))+chunk(b'IEND',b''))
for name,color in [('light',(43,52,64)),('dark',(235,241,245)),('accent',(134,229,204))]:
    for suffix,size in [('',24),('_x2',48),('@2X',48)]:png(PLUGIN/'assets'/('icon-'+name+suffix+'.png'),size,color)
paths=' '.join('M %s %s L %s %s'%line for line in segments)
(PLUGIN/'assets/mark.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 26 26"><rect width="26" height="26" rx="6" fill="#2e4642"/><path d="'+paths+'" fill="none" stroke="#86e5cc" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>\n')
out=ROOT/'outputs/Artboards-2-AE-Plugin-0.1.0-beta.1.zip'
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
    for p in sorted(PLUGIN.rglob('*')):
        if p.is_file() and not p.name.startswith('.'):z.write(p,'Artboards 2 AE Plugin/'+str(p.relative_to(PLUGIN)))
with zipfile.ZipFile(out) as z:assert z.testzip() is None
print(out)
