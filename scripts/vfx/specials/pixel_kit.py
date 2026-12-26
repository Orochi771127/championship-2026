"""The pixel tools every partner's special is drawn with: a canvas of hard pixels with one dark outline, flames, discs, bars,
rays, and `bake`, which packs the clips of a special into a part pack.

A script lists its clips as {name: [(function, argument, ...), ...]}, one entry per picture; each function returns a Canvas.
The pivot is (OX, OY). Frames: [x, y, w, h, pivotX, pivotY]. Measures are for a partner 120 units high.
"""
import json
import math
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[3] / 'assets/production/data-arena/pb-pixel-parts'
W, H, OX, OY = 440, 440, 220, 220
INK = np.array((74, 26, 22), np.uint8)
ANGLES = range(-90, 91, 15)  # on the screen: -90 away from the viewer, 90 towards; the left half is mirrored
YY, XX = np.mgrid[0:H, 0:W]
YY, XX = YY + 0.5, XX + 0.5


def rgb(*rows):
    """Colours from hex words: rgb('4a1a16', 'ffbe32')."""
    return [np.array([int(row[i:i + 2], 16) for i in (0, 2, 4)], np.uint8) for row in rows]


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def ease(t):
    return 1 - (1 - clamp(t)) ** 3


def grown(mask):
    out = mask.copy()
    for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
        out |= np.roll(mask, step, axis)
    return out


class Canvas:
    def __init__(self):
        self.rgb, self.on = np.zeros((H, W, 3), np.uint8), np.zeros((H, W), bool)

    def put(self, mask, colour):
        self.rgb[mask], self.on[mask] = colour, True

    def dot(self, x, y, reach, test, colour):
        """Paints where `test(X, Y)` holds, looking only `reach` pixels round (x, y)."""
        x0, x1, y0, y1 = max(0, int(x - reach)), min(W, int(x + reach) + 2), max(0, int(y - reach)), min(H, int(y + reach) + 2)
        if x0 >= x1 or y0 >= y1:
            return
        at = np.s_[y0:y1, x0:x1]
        on = test(XX[at], YY[at])
        self.rgb[at][on], self.on[at][on] = colour, True

    def ink(self, colour=INK):
        """One outline round everything drawn so far."""
        self.put(grown(self.on) & ~self.on, colour)

    def poly(self, points, colour):
        im = Image.new('1', (W, H))
        ImageDraw.Draw(im).polygon([(x, y) for x, y in points], fill=1)
        self.put(np.array(im), colour)

    def image(self):
        return np.dstack([self.rgb, self.on.astype(np.uint8) * 255])


def tongue(c, x, y, angle, long, wide, curl, tones):
    """A flame or a feather from its root at (x, y): bands of `tones` from the edge to the heart."""
    if long < 3:
        return
    ux, uy = math.cos(angle), math.sin(angle)
    for i, colour in enumerate(tones):
        def inside(X, Y, share=1 - i * 0.3, end=1 - i * 0.16):
            k = ((X - x) * ux + (Y - y) * uy) / long
            q = np.clip(k, 0, 1)
            across = -(X - x) * uy + (Y - y) * ux - curl * q * q
            return (k >= 0) & (k <= end) & (np.abs(across) <= wide * share * np.sin(np.clip(q / end, 0, 1) ** 0.62 * math.pi) ** 0.9)
        c.dot(x + ux * long / 2, y + uy * long / 2, long / 2 + wide + abs(curl), inside, colour)


def disc(c, x, y, r, tones, flat=1.0):
    for share, colour in tones:
        c.dot(x, y, r + 1, lambda X, Y: np.hypot(X - x, (Y - y) / flat) <= r * share, colour)


def near_line(c, x0, y0, x1, y1, r, colour):
    """Everything within `r` of the line from one point to the other."""
    dx, dy = x1 - x0, y1 - y0
    long = dx * dx + dy * dy or 1
    def inside(X, Y):
        k = np.clip(((X - x0) * dx + (Y - y0) * dy) / long, 0, 1)
        return np.hypot(X - x0 - k * dx, Y - y0 - k * dy) <= r
    c.dot((x0 + x1) / 2, (y0 + y1) / 2, math.sqrt(long) / 2 + r + 1, inside, colour)


def ray(c, x, y, angle, r0, r1, half, tones, flat=1.0):
    """One pointed ray of a sun, lit on its upper left side."""
    p = lambda r, a: (x + math.cos(a) * r, y + math.sin(a) * r * flat)
    c.poly([p(r0, angle - half), p(r1, angle), p(r0, angle + half)], tones[0])
    left = math.cos(angle - math.pi / 2) * -0.6 + math.sin(angle - math.pi / 2) * -0.8 > 0
    c.poly([p(r0, angle - half if left else angle + half), p(r1 * 0.96, angle), p(r0, angle)], tones[1])


def seen_length(angle):
    """How long a unit along the floor looks when it points that way on the screen."""
    a = math.radians(angle)
    return max(0.72, 1 / math.sqrt(math.cos(a) ** 2 + (math.sin(a) / 0.6) ** 2))


def one(job):
    maker, *args = job
    return maker(*args).image()


def bake(pack, clips):
    with ProcessPoolExecutor(4) as pool:
        made = iter(list(pool.map(one, [job for rows in clips.values() for job in rows], chunksize=8)))
    frames, index = [], {}
    for name, rows in clips.items():
        index[name] = []
        for _ in rows:
            rgba = next(made)
            ys, xs = np.nonzero(rgba[..., 3])
            assert len(xs) and xs.min() > 0 and ys.min() > 0 and xs.max() < W - 1 and ys.max() < H - 1, name
            box = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
            index[name].append(len(frames))
            frames.append((rgba[box[1]:box[3], box[0]:box[2]], OX - int(box[0]), OY - int(box[1])))
    width, x, y, shelf, at = 2048, 0, 0, 0, {}
    for i in sorted(range(len(frames)), key=lambda k: -frames[k][0].shape[0]):
        h, w = frames[i][0].shape[:2]
        if x + w > width:
            x, y, shelf = 0, y + shelf + 1, 0
        at[i] = (x, y)
        x, shelf = x + w + 1, max(shelf, h)
    sheet, rows = np.zeros((y + shelf, width, 4), np.uint8), []
    for i, (art, px, py) in enumerate(frames):
        (fx, fy), (h, w) = at[i], art.shape[:2]
        sheet[fy:fy + h, fx:fx + w] = art
        rows.append([fx, fy, w, h, px, py])
    Image.fromarray(sheet, 'RGBA').save(OUT / f'{pack}.png', optimize=True)
    (OUT / f'{pack}.json').write_text(json.dumps({'frames': rows, 'clips': index}, separators=(',', ':')), encoding='utf-8', newline='\n')
    print(len(rows), 'frames', sheet.shape[1], 'x', sheet.shape[0], 'highest', max(r[3] for r in rows))
