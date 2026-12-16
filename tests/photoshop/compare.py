#!/usr/bin/env python3
"""Compare artboard renders before/after conversion (overlapping area only)."""
import sys
from pathlib import Path
from PIL import Image, ImageChops
root = Path(__file__).resolve().parents[2] / 'work/cmp'
bad = 0
for before in sorted(root.glob('*-antes.png')):
    a = Image.open(before).convert('RGBA'); b = Image.open(str(before).replace('antes', 'depois')).convert('RGBA')
    w, h = min(a.width, b.width), min(a.height, b.height)
    white = Image.new('RGBA', (w, h), 'white')
    fa, fb = (Image.alpha_composite(white, i.crop((0, 0, w, h))).convert('RGB') for i in (a, b))
    diff = ImageChops.difference(fa, fb)
    r, g, bl = diff.split(); m = ImageChops.lighter(ImageChops.lighter(r, g), bl)
    hist = m.histogram(); visible = sum(hist[9:]) / (w * h) * 100
    peak = max(i for i, v in enumerate(hist) if v)
    ok = visible < 0.05; bad += not ok
    print(f"{'OK ' if ok else 'DIF'} {before.name} {a.size}->{b.size} pico={peak} visivel={visible:.3f}% area={m.point(lambda v: 255 if v > 8 else 0).getbbox()}")
sys.exit(bool(bad))
