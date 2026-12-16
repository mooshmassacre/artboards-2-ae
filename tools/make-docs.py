#!/usr/bin/env python3
"""Write docs/*.svg and render them to PNG with WebKit (macOS)."""
from pathlib import Path
import subprocess
DOCS = Path(__file__).resolve().parents[1] / 'docs'
TILE, RAISED, LINE, LIGHT, DIM, GRAY, ACCENT = '#1C1C1E', '#2A2A2C', '#3A3A3D', '#F5F5F7', '#A1A1A6', '#7D7D82', '#FF7A45'
SANS = '-apple-system, SF Pro Display, Helvetica Neue, sans-serif'
def rect(x, y, w, h, r=0, fill='none', **a):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" ' + ' '.join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items()) + '/>'
def text(x, y, s, size, fill=LIGHT, weight=400, font=SANS, anchor='start', spacing=0):
    return f'<text x="{x}" y="{y}" font-family="{font}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" letter-spacing="{spacing}">{s}</text>'
def frame(x, y, w, h, color, line, r, bg=TILE):
    return rect(x + line / 2, y + line / 2, w - line, h - line, r - line / 2, bg, stroke=color, stroke_width=line)
def mark(bg=TILE):
    return frame(0, 0, 9, 17, GRAY, 1.5, 2, bg) + frame(0, 0, 17, 10, GRAY, 1.5, 2, bg) + frame(0, 0, 12.4, 13, ACCENT, 1.5, 2, bg)
def place(x, y, size): return f'<g transform="translate({x} {y}) scale({size / 17})">{mark()}</g>'
def icon(x, y, size): return rect(x, y, size, size, size * .22, TILE) + place(x + size * .23, y + size * .23, size * .54)
def switch(x, y): return rect(x, y, 28, 16, 8, ACCENT) + f'<circle cx="{x + 20}" cy="{y + 8}" r="6" fill="#fff"/>'
def panel(x, y, k):
    """The plugin panel, drawn from uxp/style.css."""
    light, dim = '#F0F0F0', '#C4C4C4'
    s = rect(0, 0, 300, 436, 10, '#535353') + f'<path d="M0 10a10 10 0 0 1 10-10h280a10 10 0 0 1 10 10v20H0z" fill="#424242"/>' + rect(0, 6, 112, 24, 4, '#535353')
    s += text(12, 23, 'Artboards 2 AE', 11, light, 600)
    s += '<g transform="translate(16 48)" fill="none">' + rect(.5, .5, 62, 35, 3, stroke=dim, opacity=.7) + rect(.5, .5, 35, 62, 3, stroke=dim, opacity=.7) + rect(1, 1, 62, 62, 3, stroke=ACCENT, stroke_width=2) + '</g>'
    s += text(102, 77, '3 artboards', 17, light, 600) + text(102, 96, 'campanha.psd', 12, dim)
    s += text(16, 138, 'Tamanho do quadro', 11, dim)
    for px, name, size, on in ((16, 'Primeira', '1280 × 720', 0), (154, 'Maior', '1920 × 1920', 1)):
        s += rect(px, 147, 130, 42, 8, stroke=ACCENT if on else '#6B6B6B') + text(px + 11, 165, name, 12, light, 600) + text(px + 11, 180, size, 11, dim)
    for i, label in enumerate(('Recortar nas artboards', 'Máscara nos grupos', 'Manter cor de fundo', 'Desbloquear layers')):
        s += text(16, 221 + i * 28, label, 12, light) + switch(256, 209 + i * 28)
    s += rect(16, 338, 268, 36, 10, ACCENT) + text(150, 361, 'Converter cópia', 13, '#1F0E06', 600, anchor='middle')
    s += text(150, 398, 'Seu PSD original não é alterado.', 11, dim, anchor='middle')
    return f'<g transform="translate({x} {y}) scale({k})">{s}</g>'
def svg(name, w, h, body):
    (DOCS / f'{name}.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n{body}\n</svg>\n')
    return name, w, h
def board(x, y, w, h, color, label=None, line=4):
    """A sample artboard in the language of the mark: an outlined frame with its layers."""
    s = frame(x, y, w, h, color, line, 10, RAISED) + f'<circle cx="{x + w - 44}" cy="{y + 44}" r="18" fill="{color}"/>'
    s += rect(x + 26, y + 30, min(w - 112, 130), 10, 5, color) + rect(x + 26, y + 50, min(w - 130, 84), 10, 5, color, opacity=.5) + rect(x + 26, y + h - 46, 62, 20, 10, color)
    return s + (text(x, y - 16, label, 17, DIM) if label else '')
files = [svg('icone', 120, 120, icon(0, 0, 120))]
px, py, k = 1168, 86, 1.5
pw, ph, pad = 300 * k, 436 * k, 26
b = rect(0, 0, 1800, 825, fill=TILE)
# The panel sits in the winning frame; the other two run off the edge from the same corner.
b += frame(px - pad, py - pad, 380, 1000, LINE, 4, 28) + frame(px - pad, py - pad, 1000, 420, LINE, 4, 28)
b += frame(px - pad, py - pad, pw + 2 * pad, ph + 2 * pad, ACCENT, 4, 28) + panel(px, py, k)
b += place(112, 190, 104) + text(106, 410, 'Artboards 2 AE', 112, weight=600, spacing=-3)
b += text(112, 484, 'As artboards do Photoshop,', 36, DIM) + text(112, 530, 'prontas para animar no After Effects.', 36, DIM)
files.append(svg('banner', 1800, 825, b))
A, B, C = ACCENT, GRAY, '#B4B4B9'
f = rect(0, 0, 1600, 700, fill=TILE) + text(60, 96, 'Como funciona', 44, weight=600, spacing=-1)
f += text(60, 134, 'Cada artboard vira um grupo. Todos ficam presos pelo mesmo canto.', 22, DIM)
f += text(60, 222, 'Photoshop', 22, weight=600) + board(60, 290, 260, 146, A, 'A') + board(360, 290, 178, 316, B, 'B') + board(578, 290, 280, 158, C, 'C')
f += f'<path d="M916 448h52m-17-17 17 17-17 17" fill="none" stroke="{ACCENT}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'
f += text(1026, 222, 'After Effects', 22, weight=600) + text(1026, 274, 'Um quadro só', 17, DIM)
f += rect(1026, 290, 316, 316, 10, 'none', stroke='#5A5A5E', stroke_width=2, stroke_dasharray='7 7')
f += board(1026, 290, 280, 158, C) + board(1026, 290, 178, 316, B) + board(1026, 290, 260, 146, A)
for i, (n, c) in enumerate((('A', A), ('B', B), ('C', C))):
    y = 290 + i * 60
    f += rect(1374, y, 180, 48, 10, RAISED) + rect(1389, y + 17, 14, 14, 3, 'none', stroke=c, stroke_width=3) + text(1418, y + 30, f'Composição {n}', 16)
files.append(svg('como-funciona', 1600, 700, f))
SWIFT = '''import WebKit
final class D: NSObject, WKNavigationDelegate { let out: String; let w: Int; init(_ o: String, _ w: Int) { out = o; self.w = w }
 func webView(_ v: WKWebView, didFinish n: WKNavigation!) { DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
  let c = WKSnapshotConfiguration(); c.snapshotWidth = NSNumber(value: Double(self.w) / Double(NSScreen.main?.backingScaleFactor ?? 1))
  v.takeSnapshot(with: c) { i, _ in let r = NSBitmapImageRep(data: i!.tiffRepresentation!)!
   try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: self.out)); exit(0) } } } }
let a = CommandLine.arguments, w = Int(a[2])!, h = Int(a[3])!, d = D(a[4], Int(a[5])!); _ = NSApplication.shared
let v = WKWebView(frame: NSRect(x: 0, y: 0, width: w, height: h)); v.setValue(false, forKey: "drawsBackground"); v.navigationDelegate = d
v.loadHTMLString("<style>*{margin:0}svg{display:block}</style>" + (try! String(contentsOfFile: a[1], encoding: .utf8)), baseURL: nil)
RunLoop.main.run()'''
if __name__ == '__main__':
    import tempfile
    with tempfile.TemporaryDirectory() as t:
        (Path(t) / 'r.swift').write_text(SWIFT); subprocess.run(['swiftc', f'{t}/r.swift', '-o', f'{t}/r'], check=True)
        for n, w, h in files: subprocess.run([f'{t}/r', DOCS / f'{n}.svg', str(w), str(h), DOCS / f'{n}.png', str(1024 if n == 'icone' else w)], check=True)
