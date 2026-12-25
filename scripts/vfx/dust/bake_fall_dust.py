"""Bakes the dust a beaten body kicks up as it hits the floor into the pixel part pack `fall-dust`.

    python scripts/vfx/dust/bake_fall_dust.py             then: python scripts/vfx/encode_pb_pixel_parts_webp.py

Every puff is a lit ball in space (light from above left), so the cloud has a bright top, a dark belly and puffs that
stand in front of each other. Two halves with the same timing: `back` is drawn under the fighters, `front` over them, and
the body lies between. Three clouds: for a small (-s), a middle-sized (-m) and a large body (-l). Puffs shrink away instead of fading, as the other pixel parts do. Frames: [x, y, w, h, pivotX,
pivotY]; the pivot is the floor under the body.
"""
import json
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[3] / 'assets/production/data-arena/pb-pixel-parts'
FRAMES, W, H, OX, OY = 14, 230, 190, 115, 145
SIN, COS = math.sin(math.radians(36)), math.cos(math.radians(36))
TONES = np.array([[128, 108, 92], [158, 137, 118], [191, 171, 149], [220, 204, 181], [246, 237, 220]], np.uint8)
LIGHT = np.array([-0.46, -0.72, 0.52]); LIGHT = LIGHT / np.linalg.norm(LIGHT)  # screen x, screen y (down), towards the viewer


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def out(t):
    return 1 - (1 - clamp(t)) ** 3


def swell(t, top, end):
    """Radius of a puff: up to its full size at `top`, then away until `end`."""
    return out(t / top) if t < top else clamp(1 - ((t - top) / (end - top)) ** 1.6)


# name: reach against a middle-sized body, puffs in a heap, puffs of the pop, stones
SIZES = {'s': (0.55, 5, 6, 4), 'm': (1.0, 7, 11, 8), 'l': (1.45, 10, 18, 13)}
POP = ((-7, 24, 10.5), (8, 21, 10), (-16, 11, 10), (18, 9, 9.5), (1, 12, 12), (1, 27, 11), (-24, 7, 8), (-11, 20, 10.5), (15, 17, 10.5), (22, 8, 8.5), (0, 8, 12), (7, 30, 9.5),
       (-15, 30, 8.5), (-26, 5, 8), (27, 4, 8), (17, 27, 8.5), (-6, 36, 8.5), (-19, 18, 9), (22, 18, 8.5))


def cloud(name):
    """A bigger body throws up more dust, not the same dust drawn larger: more puffs, farther out and higher."""
    reach, heap, pop, chips = SIZES[name]
    rng, puffs, bulk = random.Random(1225), [], reach ** 0.85
    # The ring pressed out along the floor: heaps at both ends of the body, thin before and behind it.
    for side in (-1, 1):
        for i in range(heap):
            far = i / (heap - 1) * 2 - 1
            a = (0 if side > 0 else math.pi) + side * far * 1.02 + rng.uniform(-0.1, 0.1)
            end = 1 - abs(far)
            puffs.append(dict(a=a, r0=22 * reach, r1=(rng.uniform(40, 50) + 4 * end) * reach, up=(rng.uniform(2, 6) + 6 * end) * reach, size=(rng.uniform(5.4, 7.4) + 5 * end) * bulk, top=0.17, end=rng.uniform(0.66, 1.0)))
    # The pop: one round cloud behind the body, high in the middle.
    for x, z, size in POP[:pop]:
        puffs.append(dict(x=x * 0.4 * reach, dx=(x * 1.05 + rng.uniform(-2, 2)) * reach, y=(-9 - rng.uniform(0, 5)) * reach, z=6 * reach, up=(z * 1.85 + rng.uniform(-2, 2)) * reach, size=size * 1.28 * bulk, top=0.2, end=rng.uniform(0.62, 0.96)))
    stones = [dict(vx=rng.uniform(26, 58) * (-1 if i % 2 else 1) * reach, vz=rng.uniform(84, 134) * reach, fall=128 * reach, y=(-8 if i < chips * 0.6 else 10) * reach, size=rng.choice([2, 3, 3]) if reach >= 1 else 2) for i in range(chips)]
    return puffs, stones


def place(p, t):
    """Where a puff is in frame time t: x, y (towards the viewer), z (up), radius."""
    size = p['size'] * swell(t, p['top'], p['end'])
    if 'a' in p:
        r = p['r0'] + (p['r1'] - p['r0']) * out(t / 0.8)
        return math.cos(p['a']) * r, math.sin(p['a']) * r * 0.74, size * 0.62 + p['up'] * out(t), size
    return p['x'] + p['dx'] * out(t / 0.9), p['y'], p['z'] + p['up'] * out(t / 0.42) + 6 * t, size


def draw(puffs, stones, t, front, name):
    depth, tone = np.full((H, W), -1e9), np.full((H, W), -1, int)
    owner = np.full((H, W), -1, int)
    yy, xx = np.mgrid[0:H, 0:W]
    for n, p in enumerate(puffs):
        x, y, z, r = place(p, t)
        if (y > 6 * SIZES[name][0]) != front or r < 1.1:
            continue
        cx, cy = OX + x, OY + y * SIN - z * COS
        dx, dy = (xx + 0.5 - cx) / r, (yy + 0.5 - cy) / (r * 0.92)
        lump = 1 + 0.035 * np.sin(np.arctan2(dy, dx) * 4 + n * 2.1 + t * 2)
        q = (dx * dx + dy * dy) / lump ** 2
        inside = q < 1
        nz = np.sqrt(np.clip(1 - q, 0, 1))
        far = y * COS + z * SIN + nz * r
        lit = dx * LIGHT[0] + dy * LIGHT[1] + nz * LIGHT[2]
        lit = lit - 0.24 * np.clip(1 - (z + dy * -r) / 16, 0, 1)  # darker near the floor
        level = np.select([lit > 0.84, lit > 0.36, lit > -0.08], [4, 3, 2], 1)
        take = inside & (far > depth)
        depth[take], tone[take], owner[take] = far[take], level[take], n
    solid = tone >= 0
    rim = np.zeros_like(solid)
    for sy, sx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        other, od, oo = np.roll(solid, (sy, sx), (0, 1)), np.roll(depth, (sy, sx), (0, 1)), np.roll(owner, (sy, sx), (0, 1))
        rim |= solid & ~other & ((sy, sx) != (1, 0))  # the outline, open at the lit top
        tone[solid & other & (oo != owner) & (od - depth > 3.2) & (tone > 1)] -= 1  # a puff behind darkens where one stands before it
    tone[rim] = 0
    rgba = np.zeros((H, W, 4), np.uint8)
    rgba[solid, :3], rgba[solid, 3] = TONES[tone[solid]], 255
    if stones:
        for s in stones:
            if (s['y'] > 0) != front:
                continue
            u = t * 1.35
            z = s['vz'] * u - s['fall'] * u * u
            if z < 0 or t > 0.92:
                continue
            cx, cy, k = round(OX + s['vx'] * u), round(OY + s['y'] * SIN - z * COS), s['size']
            rgba[cy:cy + k, cx:cx + k] = (*TONES[1], 255)
            rgba[cy, cx:cx + k - 1] = (*TONES[3], 255)
            rgba[cy + k - 1, cx:cx + k] = (*TONES[0], 255)
    return rgba


def main():
    frames, clips = [], {}
    for size, half in ((s, h) for s in SIZES for h in ('back', 'front')):
        name, front, (puffs, stones) = f'{half}-{size}', half == 'front', cloud(size)
        clips[name] = []
        for i in range(FRAMES):
            rgba = draw(puffs, stones, (i + 0.6) / FRAMES, front, size)
            ys, xs = np.nonzero(rgba[..., 3])
            box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if len(xs) else (OX, OY, OX + 1, OY + 1)
            clips[name].append(len(frames))
            frames.append((rgba[box[1]:box[3], box[0]:box[2]], OX - int(box[0]), OY - int(box[1])))
    width, x, y, shelf, at = 1024, 0, 0, 0, {}
    for i in sorted(range(len(frames)), key=lambda k: -frames[k][0].shape[0]):
        h, w = frames[i][0].shape[:2]
        if x + w > width:
            x, y, shelf = 0, y + shelf + 1, 0
        at[i] = (x, y)
        x, shelf = x + w + 1, max(shelf, h)
    sheet = np.zeros((y + shelf, width, 4), np.uint8)
    rows = []
    for i, (art, px, py) in enumerate(frames):
        (fx, fy), (h, w) = at[i], art.shape[:2]
        sheet[fy:fy + h, fx:fx + w] = art
        rows.append([fx, fy, w, h, px, py])
    Image.fromarray(sheet, 'RGBA').save(OUT / 'fall-dust.png', optimize=True)
    (OUT / 'fall-dust.json').write_text(json.dumps({'frames': rows, 'clips': clips}, separators=(',', ':')), encoding='utf-8', newline='\n')
    print({c: max(rows[i][2] for i in v) for c, v in clips.items()})
    print(len(rows), 'frames', sheet.shape[1], 'x', sheet.shape[0], 'widest', max(r[2] for r in rows), 'highest', max(r[3] for r in rows))


if __name__ == '__main__':
    main()
