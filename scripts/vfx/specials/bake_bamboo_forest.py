"""Bakes the bamboo grove of the kung-fu panda's special (move 380) into the pixel part pack `bamboo-grove`.

    python scripts/vfx/specials/bake_bamboo_forest.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

One culm at a time, so the show can plant as many as it needs around any body, from any side. Everything is computed in
space and drawn as hard pixels with a dark outline, lit from above left like the partners. Clips:
  shoot-a/b       a bamboo shoot breaks out of the floor
  grow-a/b/c      a culm shoots up to its full height; its last frame is the standing culm
  sway-a/b/c      four frames of a standing culm in the wind
  fall-<heading>  a culm comes down like a staff, hits, and breaks into pieces that hop away (R, DR, D, UR, U; the
                  other three are mirrored)
  leaf-a/b/c      one leaf, turning as it falls
  sweep-<heading> the arc of the panda's own staff
Frames: [x, y, w, h, pivotX, pivotY]; the pivot is the foot of the culm on the floor.
"""
import json
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[3] / 'assets/production/data-arena/pb-pixel-parts'
W, H, OX, OY = 540, 430, 270, 262
DEPTH, UP = 0.6, 0.96  # how much of a step towards the viewer and of a step up is seen
GREEN = np.array([[16, 50, 34], [34, 98, 52], [66, 150, 62], [128, 200, 82], [222, 246, 158]], np.uint8)
LEAF = np.array([[14, 46, 36], [30, 104, 60], [70, 164, 72], [150, 218, 96]], np.uint8)
EARTH = np.array([[58, 40, 34], [120, 86, 62], [186, 148, 108]], np.uint8)
SHEATH = np.array([[50, 36, 30], [116, 82, 48], [176, 134, 74], [226, 196, 122], [150, 206, 96]], np.uint8)
AIR = np.array([[20, 74, 48], [62, 176, 92], [164, 240, 140], [250, 255, 226]], np.uint8)
HEADINGS = {'R': 0, 'DR': 45, 'D': 90, 'UR': -45, 'U': -90}  # degrees on the floor; 90 = towards the viewer
YY, XX = np.mgrid[0:H, 0:W]
YY, XX = YY + 0.5, XX + 0.5


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def ease(t):
    return 1 - (1 - clamp(t)) ** 3


class Canvas:
    def __init__(self):
        self.rgb, self.on = np.zeros((H, W, 3), np.uint8), np.zeros((H, W), bool)

    def put(self, mask, colour):
        self.rgb[mask], self.on[mask] = colour, True

    def image(self):
        return np.dstack([self.rgb, self.on.astype(np.uint8) * 255])


def project(x, y, z):
    return OX + x, OY + y * DEPTH - z * UP


def near(mask):
    grown = mask.copy()
    for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
        grown |= np.roll(mask, step, axis)
    return grown


def tube(canvas, a, b, ra, rb, s0, s1, node, top=True):
    """A stretch of culm from screen point a to b; s0..s1 is where it lies along the culm, a ring every `node`."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    long = math.hypot(dx, dy)
    if long < 0.5:
        return
    ux, uy = dx / long, dy / long
    along = (XX - a[0]) * ux + (YY - a[1]) * uy
    across = -(XX - a[0]) * uy + (YY - a[1]) * ux
    k = np.clip(along / long, 0, 1)
    r = ra + (rb - ra) * k
    s = s0 + (s1 - s0) * k
    ring = np.abs(((s + node / 2) % node) - node / 2)
    r = r + (ring < 1.2) * 0.9
    body = (along >= -0.4) & (along <= long + 0.4) & (np.abs(across) <= r)
    # Which side of the tube looks at the light (up and to the left).
    side = 1 if (-uy * -0.62 + ux * -0.78) >= 0 else -1
    lit = across / np.maximum(r, 0.1) * side
    tone = np.select([lit > 0.62, lit > 0.12, lit > -0.42], [3, 4, 3], 2)
    tone = np.where(lit < -0.72, 1, tone)
    tone = np.where((ring >= 1.2) & (ring < 2.4), 1, tone)
    tone = np.where(ring < 1.2, np.maximum(tone, 3), tone)
    rim = near(body) & ~body
    canvas.put(rim, GREEN[0])
    canvas.put(body, GREEN[tone[body]])


def leaf(canvas, x, y, angle, long, wide, light=0):
    """One pointed leaf from its stalk at (x, y)."""
    ux, uy = math.cos(angle), math.sin(angle)
    along, across = (XX - x) * ux + (YY - y) * uy, -(XX - x) * uy + (YY - y) * ux
    k = along / long
    half = wide * np.sin(np.clip(k, 0, 1) ** 0.75 * math.pi)
    body = (k >= 0) & (k <= 1) & (np.abs(across) <= half)
    if not body.any():
        return
    canvas.put(near(body) & ~body, LEAF[0])
    upper = across * (1 if ux >= 0 else -1) < 0
    canvas.put(body, LEAF[1 + (light > 0)])
    canvas.put(body & upper, LEAF[2 + (light > 0)])


KINDS = {'a': dict(long=158, r=5.0, seed=3), 'b': dict(long=188, r=5.6, seed=8), 'c': dict(long=134, r=4.4, seed=21)}
NODE = 25


def twigs(kind):
    """Leaves of one culm: where on it, to which side, how long."""
    rng, rows = random.Random(KINDS[kind]['seed']), []
    for i, s in enumerate((0.5, 0.62, 0.72, 0.8, 0.87, 0.93, 0.98)):
        side = -1 if i % 2 else 1
        for n in range(3 if i > 1 else 2):
            rows.append((s + rng.uniform(-0.015, 0.015), side * (-1 if n == 2 else 1), rng.uniform(0.05, 0.95), rng.uniform(17, 25), rng.uniform(2.2, 3.1), rng.random() > 0.5))
    return rows


def shape(kind, grown, tilt, heading, bend=0.0, cut=None):
    """Screen points of the culm: `tilt` degrees towards `heading`; `bend` leaves the tip behind (positive) or ahead."""
    long, a = KINDS[kind]['long'] * grown, math.radians(heading)
    points, x, y, z, steps = [], 0.0, 0.0, 0.0, 14
    for i in range(steps + 1):
        points.append((*project(x, y, z), i / steps * long))
        t = math.radians(tilt - bend * (i / steps) ** 1.4)
        x, y, z = x + math.sin(t) * math.cos(a) * long / steps, y + math.sin(t) * math.sin(a) * long / steps, z + math.cos(t) * long / steps
    return points


def culm(canvas, kind, grown=1.0, tilt=0.0, heading=0, bend=0.0, leaves=1.0, droop=0.0):
    points, long, r = shape(kind, grown, tilt, heading, bend), KINDS[kind]['long'] * grown, KINDS[kind]['r']
    at = lambda s: points[min(len(points) - 1, max(0, round(s * (len(points) - 1))))]
    rows = twigs(kind) if leaves > 0.05 else []
    ahead = math.atan2(points[-1][1] - points[-3][1], points[-1][0] - points[-3][0])
    def spray(part):
        for i, (s, side, open_, size, wide, light) in enumerate(rows):
            if (i % 3 == 0) != (part == 'back'):
                continue
            x, y, _ = at(s)
            angle = ahead + side * (0.55 + 1.5 * open_) + droop * side
            leaf(canvas, x, y, angle, size * leaves, wide * (0.6 + 0.4 * leaves), light)
    spray('back')
    for (x0, y0, s0), (x1, y1, s1) in zip(points, points[1:]):
        tube(canvas, (x0, y0), (x1, y1), r * (1 - 0.5 * s0 / KINDS[kind]['long']), r * (1 - 0.5 * s1 / KINDS[kind]['long']), s0 + long * 0, s1, NODE)
    spray('front')


def clods(canvas, t, seed, reach=1.0, count=9):
    """Earth thrown up where something breaks through the floor."""
    if t >= 1:
        return
    rng = random.Random(seed)
    for i in range(count):
        a, v, h = rng.uniform(0, math.tau), rng.uniform(10, 24) * reach, rng.uniform(26, 52) * reach
        x, y, z = math.cos(a) * (4 + v * t), math.sin(a) * (4 + v * t), h * t * 2.2 - h * 2.6 * t * t
        if z < 0:
            continue
        px, py = project(x, y, z)
        px, py, k = round(px), round(py), rng.choice((2, 3, 3, 4)) if t < 0.7 else 2
        canvas.put((XX > px - 1) & (XX < px + k + 1) & (YY > py - 1) & (YY < py + k + 1), EARTH[0])
        canvas.put((XX > px) & (XX < px + k) & (YY > py) & (YY < py + k), EARTH[1])
        canvas.put((XX > px) & (XX < px + k - 1) & (YY > py) & (YY < py + 1.4), EARTH[2])


def mound(canvas, size):
    """The broken floor around the foot."""
    if size <= 0:
        return
    for k, (dx, dy, r) in enumerate(((-7, 0.5, 5), (6.5, 1, 5.4), (0, 3, 5.6), (-2, -2, 4.2))):
        q = ((XX - OX - dx * size) / (r * size)) ** 2 + ((YY - OY - dy * size) / (r * 0.62 * size)) ** 2
        canvas.put(q < 1, EARTH[0])
        canvas.put(q < 0.55, EARTH[1])
        canvas.put((q < 0.4) & (YY < OY + dy * size), EARTH[2])


def shoot(t, kind):
    c = Canvas()
    big = {'a': 30, 'b': 22}[kind] * (ease(t / 0.4) * (1.12 if 0.3 < t < 0.5 else 1))
    mound(c, clamp(t * 4) * 0.9)
    if big > 3:
        k = (OY - YY) / big
        half = big * 0.27 * np.sqrt(np.clip(1 - np.clip(k, 0, 1) ** 1.5, 0, 1))
        body = (k > -0.02) & (k < 1) & (np.abs(XX - OX) <= half)
        c.put(near(body) & ~body, SHEATH[0])
        lit = (XX - OX) / np.maximum(half, 0.5)
        c.put(body, SHEATH[1])
        c.put(body & (lit < 0.45), SHEATH[2])
        c.put(body & (lit < -0.1) & (lit > -0.75), SHEATH[3])
        for i in range(1, 4):  # overlapping sheaths
            edge = np.abs(k - 0.24 * i - 0.1 * np.abs(lit)) < 0.03
            c.put(body & edge, SHEATH[0])
        c.put(body & (k > 0.82), SHEATH[4])
    clods(c, t / 0.7, 5 if kind == 'a' else 9, 0.7, 7)
    return c


def grow(t, kind):
    c = Canvas()
    up = ease(t / 0.62)
    grown = up * (1 + 0.07 * math.sin(clamp((t - 0.45) / 0.55) * math.pi))
    mound(c, clamp(t * 5))
    if grown > 0.06:
        culm(c, kind, grown, 0, 0, leaves=clamp((t - 0.42) / 0.5), droop=0.5 * (1 - clamp((t - 0.4) / 0.6)))
    clods(c, t / 0.75, KINDS[kind]['seed'], 1.0, 10)
    return c


def sway(t, kind):
    c = Canvas()
    mound(c, 1)
    culm(c, kind, 1, 2.2 * math.sin(t * math.tau), 0, bend=-3.2 * math.sin(t * math.tau - 0.5), leaves=1)
    return c


FALL = (3, 9, 24, 50, 74, 79, 77)  # degrees; the fifth frame is the blow
def fall(i, heading):
    c, a = Canvas(), HEADINGS[heading]
    if i < len(FALL):
        if i in (2, 3, 4):  # the air it cuts through
            for n, back in enumerate((26, 17, 9) if i > 2 else (12, 6)):
                ghost = shape('a', 1, FALL[i] - back, a, 10)
                part = [p for p in ghost if p[2] > KINDS['a']['long'] * (0.42 + 0.1 * (2 - n))]
                for (x0, y0, _), (x1, y1, _) in zip(part, part[1:]):
                    dx, dy = x1 - x0, y1 - y0
                    long = math.hypot(dx, dy)
                    if long < 2.5:  # seen end-on
                        continue
                    along, across = ((XX - x0) * dx + (YY - y0) * dy) / long, (-(XX - x0) * dy + (YY - y0) * dx) / long
                    c.put((along > -1) & (along < long + 1) & (np.abs(across) < 1.2 + n * 0.9), AIR[1 + min(2, n)])
        mound(c, 1)
        culm(c, 'a', 1, FALL[i], a, bend=(4, 9, 16, 15, -5, -3, 0)[i], leaves=1, droop=(0.1, 0.2, 0.5, 0.7, -0.3, 0, 0.1)[i])
        return c
    # It breaks at its rings: four pieces hop, turn and shrink away.
    t = (i - len(FALL) + 0.5) / 6
    rng = random.Random(HEADINGS[heading] + 400)
    line = shape('a', 1, 77, a)
    mound(c, clamp(1.6 - t * 2.2))
    for n in range(5):
        x, y, s = line[2 + n * 3 - (n > 3)]
        spin = rng.choice((-1, 1)) * rng.uniform(1.6, 3.4) * t
        dx, dy = line[-1][0] - line[0][0], line[-1][1] - line[0][1]
        angle = math.atan2(dy, dx) + spin
        half = 15 * clamp(1.25 - t * 1.25)
        if half < 2.5:
            continue
        cx, cy = x + rng.uniform(-24, 24) * t, y - (rng.uniform(70, 110) * t - 118 * t * t) + 8 * t
        ends = (cx - math.cos(angle) * half, cy - math.sin(angle) * half), (cx + math.cos(angle) * half, cy + math.sin(angle) * half)
        tube(c, *ends, 4.8 * clamp(1.5 - t), 4.4 * clamp(1.5 - t), NODE / 2 - half, NODE / 2 + half, NODE)
    return c


def one_leaf(i, kind):
    c = Canvas()
    long, wide = {'a': (21, 4.0), 'b': (17, 3.4), 'c': (13, 2.8)}[kind]
    turn = i / 8 * math.tau
    a = 0.5 * math.sin(turn) + (0.25 if kind == 'b' else -0.2)
    leaf(c, OX - math.cos(a) * long / 2, OY - math.sin(a) * long / 2, a, long, max(0.9, wide * abs(math.cos(turn / 2 + 0.4))), i % 4 < 2)
    return c


PLANE = {'R': 0, 'DR': 42, 'D': 64, 'UR': -42, 'U': -64}  # a swing straight at or away from the viewer is seen a little from the side
def sweep(i, heading):
    """The way of the staff's end, from over the head down to the front, in the upright plane of the heading."""
    c, a = Canvas(), math.radians(PLANE[heading])
    first, last = [(-128, -52), (-122, 8), (-84, 34), (-34, 40), (4, 42), (26, 42)][i]
    thick = (12, 24, 26, 18, 10, 5)[i]
    def edge(share):
        rows = []
        for k in range(49):
            u = k / 48
            deg = math.radians(first + (last - first) * u)
            radius = 108 - thick * share * math.sin(math.pi * min(1, u ** 1.5 * 0.86)) ** 0.8
            fx, z = radius * math.cos(deg), 62 - radius * math.sin(deg)
            rows.append(project(fx * math.cos(a), fx * math.sin(a), max(2, z)))
        return rows
    outer = edge(0)
    for tone, share in ((1, 1.0), (2, 0.66), (3, 0.34)):
        im = Image.new('1', (W, H))
        ImageDraw.Draw(im).polygon(outer + edge(share)[::-1], fill=1)
        on = np.array(im)
        if tone == 1:
            c.put(near(on) & ~on, AIR[0])
        c.put(on, AIR[tone])
    return c


def main():
    clips = {}
    for k in 'ab':
        clips[f'shoot-{k}'] = [shoot((i + 0.5) / 7, k) for i in range(7)]
    for k in 'abc':
        clips[f'grow-{k}'] = [grow((i + 0.6) / 9 if i < 8 else 1, k) for i in range(9)]
        clips[f'sway-{k}'] = [sway(i / 4, k) for i in range(4)]
        clips[f'leaf-{k}'] = [one_leaf(i, k) for i in range(8)]
    for h in HEADINGS:
        clips[f'fall-{h}'] = [fall(i, h) for i in range(len(FALL) + 5)]
        clips[f'sweep-{h}'] = [sweep(i, h) for i in range(6)]
    frames, index = [], {}
    for name, rows in clips.items():
        index[name] = []
        for canvas in rows:
            rgba = canvas.image()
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
    Image.fromarray(sheet, 'RGBA').save(OUT / 'bamboo-grove.png', optimize=True)
    (OUT / 'bamboo-grove.json').write_text(json.dumps({'frames': rows, 'clips': index}, separators=(',', ':')), encoding='utf-8', newline='\n')
    print(len(rows), 'frames', sheet.shape[1], 'x', sheet.shape[0], 'highest', max(r[3] for r in rows))


if __name__ == '__main__':
    main()
