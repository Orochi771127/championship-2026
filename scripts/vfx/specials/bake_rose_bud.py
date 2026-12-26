"""Bakes the living rose bud of the rose princess's special (GR03, move 146) into the pixel part pack `rose-bud`.

    python scripts/vfx/specials/bake_rose_bud.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back, front       a ring of thorn vines round the foe, its far half with tall tendrils and its low near half: comes up (4),
                    sways (3), is torn away (4); 11 each
  bud               the great petals behind the foe: come up open (4), close over it (3), breathe (2), swell with light (1); 10
  cup               the low petals and green sepals before it: come up (3), close (2), swell (1), fold down and go (4); 10
  rose              the open flower, the foe is its heart, the pivot is the middle: springs open (3), stands (2), loses
                    its petals (5); 10
  petal, leaf       what flies (6 and 4)
"""
import math
import random

import numpy as np
from PIL import Image, ImageDraw

from breakup import shards
from pixel_kit import H, OX, OY, W, Canvas, bake, grown, near_line, rgb, tongue

INK, WINE, BLOOD, ROSE, CORAL, PINK, BLUSH, WHITE = rgb('2a0c18', '6a1230', 'a01c3c', 'd42e50', 'ee5a74', 'ff9cb0', 'ffd2da', 'fff6f4')
MOSS, OLIVE, LEAF, LIME, BONE = rgb('29330f', '55621c', '85922e', 'b9c452', 'f6ead2')
DARK, MID, FAR = (WINE, BLOOD, ROSE, CORAL, PINK), (BLOOD, ROSE, CORAL, PINK, BLUSH), (INK, WINE, BLOOD, ROSE, CORAL)
LIT = (ROSE, CORAL, PINK, BLUSH, WHITE)
GREEN = (MOSS, OLIVE, LEAF, LIME, LIME)


def cut(points):
    im = Image.new('1', (W, H))
    ImageDraw.Draw(im).polygon(points, fill=1)
    return np.array(im)


def petal(c, x, y, a, long, wide, bend, tones, point=0.5):
    """A broad petal from its root: dark hollow at the root, a lit side, and a lip that rolls over. `point`: 0 blunt, 1 sharp."""
    n, spine = 26, []
    for k in range(n + 1):
        spine.append((x, y, a + bend * k / n))
        x, y = x + math.cos(a + bend * k / n) * long / n, y + math.sin(a + bend * k / n) * long / n

    def half(q):
        if q < 0.52:
            t = q / 0.52
            return wide * (0.3 + 0.7 * t * t * (3 - 2 * t))
        return wide * max(0, 1 - ((q - 0.52) / 0.48) ** (2.7 - point)) ** (0.46 + point * 0.4)

    def part(s0, s1, q0=0.0, q1=1.0, thin=1.0):
        left, right = [], []
        for k, (px, py, b) in enumerate(spine):
            q = k / n
            if q0 <= q <= q1:
                w, nx, ny = half(q) * thin, -math.sin(b), math.cos(b)
                left.append((px + nx * w * s0, py + ny * w * s0))
                right.append((px + nx * w * s1, py + ny * w * s1))
        return cut(left + right[::-1]) if len(left) > 1 else np.zeros((H, W), bool)

    b = spine[n // 2][2]
    lit = 1 if -math.sin(b) * -0.6 + math.cos(b) * -0.8 > 0 else -1  # which side looks to the upper left
    side = lambda s0, s1, *rest: part(s0 * lit, s1 * lit, *rest)
    whole = part(-1, 1)
    c.put(grown(whole), INK)
    c.put(whole, tones[1])
    c.put(side(-1, -0.5), tones[0])
    c.put(side(0.05, 0.92, 0.2, 0.9), tones[2])
    c.put(side(0.38, 0.84, 0.4, 0.84), tones[3])
    c.put(part(-1, 1, 0, 0.2), tones[0])
    for s in (-0.3, 0.05, 0.4):  # folds that run out of the root
        c.put(part(s - 0.05, s + 0.06, 0.1, 0.5 + 0.1 * abs(s)), tones[0])
    inner, top = part(-0.84, 0.84, 0, 0.88), part(-1, 1, 0.46, 1)
    c.put(inner & ~part(-0.74, 0.74, 0, 0.84) & top, tones[0])  # the shade under the lip
    c.put(whole & ~inner & top, tones[3])
    c.put(whole & ~inner & side(-0.1, 1, 0.5, 1), tones[4])


def vine(c, pts, r):
    for off, share, tone in ((0, 1, MOSS), (-0.6, 0.74, OLIVE), (-1.3, 0.34, LEAF)):
        for p, q in zip(pts, pts[1:]):
            near_line(c, p[0] + off, p[1] + off, q[0] + off, q[1] + off, r * share, tone)


def spike(c, x, y, a, long):
    p = lambda r, b: (x + math.cos(b) * r, y + math.sin(b) * r)
    c.poly([p(3.6, a - 1.5), p(long, a), p(3.6, a + 1.5)], OLIVE)
    c.poly([p(3.2, a - 1.2), p(long, a), p(1, a)], BONE)


def ring(far, i):
    c, rng = Canvas(), random.Random(6 if far else 9)
    grow = (0.2, 0.5, 0.86, 1, 1, 1, 1, 1, 1, 1, 1)[i]
    sway, gone = (0, 0, 0, 0, 0, 5, -4, 8, 14, 20, 26)[i], max(0, i - 6) * 0.23
    rx, ry = 100, 32
    at = lambda u, high=0.0: (OX + math.cos(math.pi * u) * rx, OY + (-1 if far else 1) * math.sin(math.pi * u) * ry - high)
    count = 9 if far else 8
    for n in range(count):  # tendrils that stand up out of it and curl
        u = (n + 0.5) / count
        x, y = at(u)
        tall = (84 if far else 25) * rng.uniform(0.74, 1.1) * grow
        lean, pts, a = (1 if u < 0.5 else -1), [], -math.pi / 2 + (0.5 - u) * 0.9
        curl = -lean * rng.uniform(1.7, 2.6) * (1 if far else 1.3)
        for k in range(15):
            pts.append((x, y))
            b = a + curl * (k / 14) ** 2.2 + sway * 0.012 * (k / 14)
            x, y = x + math.cos(b) * tall / 12, y + math.sin(b) * tall / 12
        vine(c, pts, 4.4 if far else 3)
        if grow > 0.8:
            for k in (3, 6, 9):
                s = 1 if (k + n) % 2 else -1
                spike(c, *pts[k], -math.pi / 2 + s * 1.35 - 0.2, 11 if far else 8)
            if far:
                tongue(c, *pts[5], a + lean * 1.1, 19, 5, 3 * lean, (OLIVE, LEAF, LIME))
    for phase in (0, math.pi):  # two stems wound round each other on the floor
        pts = [at(0.5 + (k / 36 - 0.5) * (0.3 + 0.7 * grow) * 1.04, 5 + 5 * math.sin(k * 0.8 + phase)) for k in range(37)]
        vine(c, pts, 5)
        for k in range(3, 36, 5):
            spike(c, *pts[k], (-math.pi / 2 if phase else (-0.9 if k > 18 else -2.2)), 11)
    if gone:
        c.on &= shards(gone, 19, 3 + far)
    c.ink(INK)
    return c


# root across, lean of the root, length, width, tones - the far ones first; `open_` (0 closed .. 1) bends them out.
BUD = ((10, 0.06, 200, 60, FAR), (-12, -0.24, 196, 66, DARK), (24, 0.36, 188, 62, DARK), (-34, -0.66, 176, 56, MID), (36, 0.72, 168, 52, MID))


def bud(i):
    c = Canvas()
    grow = (0.3, 0.6, 0.86, 1, 1, 1, 1, 1, 1.02, 1.05)[i]
    open_ = (0.3, 0.5, 0.75, 0.95, 0.6, 0.28, 0, 0.03, 0.08, 0.2)[i]
    for x, lean, long, wide, tones in BUD:
        a = -math.pi / 2 + lean * (1 + 0.42 * open_)
        petal(c, OX + x, OY + 6, a, long * grow * (1 - 0.06 * abs(lean) * open_), wide * (0.7 + 0.3 * grow) * (1 + 0.06 * (i > 7)), -lean * 1.72 * (1 - open_) + lean * 0.55 * open_, LIT if i == 9 and abs(lean) < 0.5 else MID if i == 9 else tones, 0.4)
    c.ink(INK)
    return c


def cup(i):
    c = Canvas()
    grow = (0.4, 0.75, 1, 1, 1, 1.04, 1, 0.92, 0.84, 0.76)[i]
    open_ = (0.5, 0.7, 0.8, 0.35, 0, 0.12, 1.3, 1.7, 2, 2.2)[i]
    tones = LIT if i == 5 else MID
    for s in (-1, 1):  # two petals that take the foe in from the sides, and one low one before each
        petal(c, OX + s * 40, OY + 12, -math.pi / 2 + s * (0.95 + 0.3 * open_), 118 * grow, 36, -s * (1.5 - 1.1 * open_), tones, 0.3)
    for s in (1, -1):
        petal(c, OX + s * 22, OY + 19, -math.pi / 2 + s * (1.02 + 0.2 * open_), 64 * grow, 27, -s * (0.7 - 0.9 * open_), DARK if i != 5 else MID, 0.2)
    for lean, long in ((-1.36, 78), (1.36, 78), (-0.76, 44), (0.76, 44), (0, 32)):  # green sepals
        petal(c, OX + lean * 15, OY + 23, -math.pi / 2 + lean * (1 + 0.1 * open_), long * grow, 11, lean * (0.34 if abs(lean) > 1 else 0.7), GREEN, 1)
    if i > 5:
        c.on &= shards((i - 5) * 0.21, 21, 4)
    c.ink(INK)
    return c


def rose(i):
    """Three rows of petals round a hollow; the inner ones are the darker."""
    c, rng = Canvas(), random.Random(12)
    size = (0.52, 0.84, 1.05, 1, 1.01, 1.03, 1.05, 1.06, 1.07, 1.08)[i]
    lit = i < 2
    for row, (count, root, long, wide, tones) in enumerate(((7, 50, 118, 66, MID), (6, 38, 98, 60, MID), (5, 28, 76, 50, DARK))):
        for k in range(count):
            gone = rng.random()
            a = k / count * math.tau + row * 0.41 + 0.2
            if i > 4 and gone < (i - 4) * 0.17 - 0.06 * row:
                continue
            r = root * size + (7 * (i - 4) if i > 4 else 0)
            squash = 0.8 + 0.2 * abs(math.cos(a))
            petal(c, OX + math.cos(a) * r, OY + math.sin(a) * r * 0.8, math.atan2(math.sin(a) * 0.84, math.cos(a)), long * size * squash * (1 if i < 6 else 1 - 0.07 * (i - 5)), wide * size * (1 if i < 6 else 1 - 0.1 * (i - 5)), 0.36, LIT if lit or i == 2 and row == 2 else tones, 0.12)
    c.ink(INK)
    return c


def flying(i):
    c = Canvas()
    a, w = i * 1.05 + 0.3, (10, 8, 4, 8, 10, 5)[i]
    petal(c, OX - math.cos(a) * 12, OY - math.sin(a) * 12, a, 25, w, 0.5, MID, 0.3)
    c.ink(INK)
    return c


def leaf(i):
    c, a = Canvas(), i * 1.57 + 0.4
    tongue(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a, 23, (6, 3, 6, 4)[i], 2, (OLIVE, LEAF, LIME))
    c.ink(INK)
    return c


def main():
    counts = {'bud': (bud, 10), 'cup': (cup, 10), 'rose': (rose, 10), 'petal': (flying, 6), 'leaf': (leaf, 4)}
    bake('rose-bud', {'back': [(ring, True, i) for i in range(11)], 'front': [(ring, False, i) for i in range(11)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
