"""Key out the flat cream background of generated 3D icons -> transparent WebP.

Usage (from admin/): python3 art-src/cutout.py art-src public/art   (needs Pillow)
Alpha comes from colour distance to the background (sampled from the corners),
flood-filled from the edges so cream-coloured areas inside the object stay opaque.
"""
import sys
from pathlib import Path
from collections import deque
from PIL import Image, ImageFilter

raw, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)

LO, HI = 10, 34  # distance band: <=LO fully transparent, >=HI fully opaque

for f in sorted(raw.glob('*.png')):
    im = Image.open(f).convert('RGB')
    w, h = im.size
    px = im.load()
    corners = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))

    def dist(p):
        return ((p[0] - bg[0]) ** 2 + (p[1] - bg[1]) ** 2 + (p[2] - bg[2]) ** 2) ** 0.5

    blum = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]

    def shadowish(p):
        """True if p is the backdrop colour at some brightness (backdrop or its cast shadow)."""
        lum = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]
        k = lum / blum
        if k < 0.45:
            return False
        sc = (bg[0] * k, bg[1] * k, bg[2] * k)
        return ((p[0] - sc[0]) ** 2 + (p[1] - sc[1]) ** 2 + (p[2] - sc[2]) ** 2) ** 0.5 < 16

    # flood from the border through background-ish pixels
    bgmask = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if not (0 <= x < w and 0 <= y < h) or bgmask[y][x]:
            continue
        if not shadowish(px[x, y]):
            continue
        bgmask[y][x] = True
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

    rgba = im.convert('RGBA')
    out_px = rgba.load()
    blum = 0.299 * bg[0] + 0.587 * bg[1] + 0.114 * bg[2]
    for y in range(h):
        for x in range(w):
            if bgmask[y][x]:
                r, g, b = px[x, y]
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                drop = max(0.0, (blum - lum) / blum)  # how much darker than the backdrop = shadow strength
                a = 0.0 if drop < 0.03 else min(0.55, (drop - 0.03) * 2.2)
                out_px[x, y] = (16, 40, 28, int(255 * a))
    alpha = rgba.getchannel('A').filter(ImageFilter.GaussianBlur(0.5))
    rgba.putalpha(alpha)
    bbox = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:  # trim, then pad to a square so every icon sits the same way
        rgba = rgba.crop(bbox)
        side = max(rgba.size) + 8
        sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        sq.paste(rgba, ((side - rgba.size[0]) // 2, (side - rgba.size[1]) // 2))
        rgba = sq
    rgba.save(out / (f.stem + '.webp'), 'WEBP', quality=92, method=6)
    print(f.stem, rgba.size, 'bg', bg)
