#!/usr/bin/env python3
"""Render the mark: three frames of different sizes sharing the top-left corner. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[1]
ACCENT, GRAY, TILE = (255, 122, 69), (125, 125, 130), (28, 28, 30)
# Keep in sync with mark() in make-docs.py and Mark in installer/main.swift. Units: 17 x 17.
WIDE, TALL, FRONT, LINE, RADIUS = (17, 10), (9, 17), (12.4, 13), 1.5, 2
def mark(image, x, y, size, front, rest, line=LINE):
    u = size / 17
    def box(w, h, inset=0):
        mask = Image.new('L', image.size)
        ImageDraw.Draw(mask).rounded_rectangle((x + inset * u, y + inset * u, x + (w - inset) * u - 1, y + (h - inset) * u - 1), radius=max(0, RADIUS - inset) * u, fill=255)
        return mask
    layer = Image.new('RGBA', image.size); clear = Image.new('RGBA', image.size)
    for dims, color in ((TALL, rest), (WIDE, rest), (FRONT, front)):
        # The frame in front hides the lines behind it, so the mark stays legible when small.
        layer.paste((*color, 255), mask=box(*dims)); layer.paste(clear, mask=box(*dims, line))
    image.alpha_composite(layer)
def render(path, size, front, rest, tile=None, margin=0, line=LINE):
    big = size * (8 if size < 200 else 2)
    im = Image.new('RGBA', (big, big)); m = margin * big; side = big - 2 * m
    if tile: ImageDraw.Draw(im).rounded_rectangle((m, m, big - m - 1, big - m - 1), radius=side * .22, fill=tile)
    g = side * (.54 if tile else .84)
    mark(im, m + (side - g) / 2, m + (side - g) / 2, g, front, rest, line)
    im.resize((size, size), Image.LANCZOS).save(ROOT / path)
if __name__ == '__main__':
    # Photoshop only finds icons whose files carry the scale suffix, @1x included.
    for scale, suffix in ((1, '@1x'), (2, '@2x')):
        render(f'uxp/icons/panel-dark{suffix}.png', 23 * scale, (235,) * 3, (150,) * 3, line=1.7)
        render(f'uxp/icons/panel-light{suffix}.png', 23 * scale, (45,) * 3, (130,) * 3, line=1.7)
        render(f'uxp/icons/plugin{suffix}.png', 48 * scale, ACCENT, GRAY, TILE)
    render('installer/icon.png', 1024, ACCENT, GRAY, TILE, margin=100 / 1024)  # standard macOS margin
