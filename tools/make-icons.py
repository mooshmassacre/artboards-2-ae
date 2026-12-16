#!/usr/bin/env python3
"""Render the mark (three frames sharing the top-left corner). Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw
OUT = Path(__file__).resolve().parents[1] / 'uxp/icons'
ACCENT = (255, 122, 69, 255)
def frames(draw, origin, unit, line, main, rest):
    # Same proportions as the panel preview: wide, tall, and the frame that wins.
    for (w, h), color in (((17, 10), rest), ((9, 17), rest), ((12, 13), main)):
        x, y = origin
        draw.rounded_rectangle((x, y, x + w * unit, y + h * unit), radius=1.6 * unit, outline=color, width=line)
def render(name, size, main, rest, bg=None):
    big = size * 8; im = Image.new('RGBA', (big, big)); d = ImageDraw.Draw(im)
    if bg: d.rounded_rectangle((0, 0, big - 1, big - 1), radius=big * .22, fill=bg)
    pad = big * (.22 if bg else .1); unit = (big - 2 * pad) / 17
    frames(d, (pad, pad), unit, round(unit * 1.45), main, rest)
    im.resize((size, size), Image.LANCZOS).save(OUT / name)
for scale, suffix in ((1, ''), (2, '@2x')):
    render(f'panel-dark{suffix}.png', 23 * scale, (235, 235, 235, 255), (150, 150, 150, 255))
    render(f'panel-light{suffix}.png', 23 * scale, (45, 45, 45, 255), (130, 130, 130, 255))
    render(f'plugin{suffix}.png', 48 * scale, ACCENT, (125, 125, 130, 255), (28, 28, 30, 255))
# macOS icon: the rounded tile sits inside the standard margin.
render('../../installer/tile.png', 824, ACCENT, (125, 125, 130, 255), (28, 28, 30, 255))
tile = OUT.parents[1] / 'installer/tile.png'
icon = Image.new('RGBA', (1024, 1024)); icon.paste(Image.open(tile), (100, 100)); icon.save(tile.with_name('icon.png')); tile.unlink()
