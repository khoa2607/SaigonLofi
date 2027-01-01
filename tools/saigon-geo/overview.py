#!/usr/bin/env python3
"""Shrinks the city painted at zoom 4 (overview.mjs) into the pictures of zoom 0 to 3.

  for i in 0 1 2 3; do node tools/saigon-geo/overview.mjs /tmp/ov $i 4 & done; wait
  python tools/saigon-geo/overview.py /tmp/ov saigon/geo/o

Each picture is 384 x 768: above the colours, below four half-size planes: sun, glowing windows, lamplight, water. Needs numpy and pillow."""
import sys, os, numpy as np
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1:3]; N = 384; os.makedirs(OUT, exist_ok=True)
lev = {tuple(map(int, f[:-4].split('_'))): np.fromfile(SRC + '/' + f, np.uint8).reshape(N, N, 7) for f in os.listdir(SRC) if f.endswith('.raw')}
for f in os.listdir(OUT): os.remove(OUT + '/' + f)
tot = 0
for z in (3, 2, 1, 0):
    up = {}
    for tx, ty in {(x // 2, y // 2) for x, y in lev}:
        big = np.zeros((2 * N, 2 * N, 7), np.float32); have = np.zeros((2 * N, 2 * N), bool)
        for a in (0, 1):
            for b in (0, 1):
                t = lev.get((tx * 2 + a, ty * 2 + b))
                if t is not None: big[b * N:b * N + N, a * N:a * N + N] = t; have[b * N:b * N + N, a * N:a * N + N] = 1
        big[~have, :3] = (182, 169, 143); big[~have, 3] = 205
        q = big.reshape(N, 2, N, 2, 7); m = q.mean((1, 3)); e = q[..., 4].max((1, 3)); m[..., 4] = m[..., 4] * .45 + e * .55      # a lit window stays a point of light
        up[tx, ty] = m.clip(0, 255).astype(np.uint8)
    lev = up
    for (tx, ty), t in lev.items():
        c = t[..., :3].astype(np.float32); l = c @ np.array([.3, .59, .11], np.float32); g = (1.13, 1.17, 1.2, 1.22)[3 - z]; c = ((c - l[..., None]) * 1.14 + l[..., None]) * np.where(t[..., 6:7] > 127, 1, g)      # fine shading sums up to grey: give the colours back their strength
        im = Image.fromarray(c.clip(0, 255).astype(np.uint8), 'RGB').filter(ImageFilter.UnsharpMask(1, 55, 0)); o = Image.new('RGB', (N, 2 * N)); o.paste(im, (0, 0))
        for i, k in enumerate((3, 4, 5, 6)): o.paste(Image.fromarray(t[..., k]).resize((N // 2, N // 2), Image.BOX).convert('RGB'), (i % 2 * N // 2, N + i // 2 * N // 2))
        f = '%s/%d_%d_%d.webp' % (OUT, z, tx, ty); o.save(f, quality=80, method=6); tot += os.path.getsize(f)
print(len(os.listdir(OUT)), 'pictures', tot)
