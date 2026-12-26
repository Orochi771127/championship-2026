"""Bakes the coffin of the blood-thorn flower guard's special (MA64, move 276) into the pixel part pack `thorn-coffin`.

    python scripts/vfx/specials/bake_thorn_coffin.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  coffin            a coffin woven of red brambles, twice as high as the foe: canes rise from both sides (4), its doors stand
                    open (1), turn inwards (3), it glows (2), falls to pieces (6); 16. The floor is 118 below the pivot
  briar             low brambles before the foe's feet: grow (2), stand (1), fall apart (2); 5
  bloom             a poison flower: bud, opens (4), pulses (1), its petals fall (2); 7
  burst             the blow: petals and thorns (7)
  mist              red mist with a hole where the foe stands (8)
  petal, thorn, spore       (4 each)
"""
import math
import random

import numpy as np
from PIL import Image

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, clamp, disc, near_line, rgb, tongue

INK, NIGHT, WINE, BLOOD, RED, ROSE, PINK = rgb('1c0812', '3a0c1e', '661228', '9c182e', 'd2263a', 'f25a56', 'ffa898')
MOSS, LEAF, SAGE, LIME = rgb('2c3a16', '55701e', '86a032', 'c2d45a')
TAN, BONE, CREAM = rgb('a8805e', 'e6caa0', 'fff2d8')
FLOOR, TALL = OY + 118, 226
EDGE = [(0, 38), (0.72, 80), (1, 34)]  # its shape: how high, how wide to each side


def noise(size, seed):
    grid = (np.random.default_rng(seed).random((440 // size + 2, 440 // size + 2)) * 255).astype(np.uint8)
    return np.array(Image.fromarray(grid).resize((440, 440), Image.BICUBIC)) / 255.0


def half(k):
    return float(np.interp(k, [e[0] for e in EDGE], [e[1] for e in EDGE]))


def cane(c, pts, r, seed=0, every=23, green=False, thin=False):
    """A round cane along the points, light on its upper left, with thorns of bone by turns on both sides."""
    dark, base, mid, light = (MOSS, LEAF, SAGE, LIME) if green else (WINE, BLOOD, RED, ROSE)
    walk, run = [], 0.0
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        long = math.hypot(x1 - x0, y1 - y0)
        n = max(1, int(long / 3))
        for k in range(n):
            q = k / n
            walk.append((x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, math.atan2(y1 - y0, x1 - x0), run + long * q))
        run += long
    if not walk:
        return
    if not thin:  # thorns first: they grow out from under the bark
        at, side = every * (0.4 + 0.1 * (seed % 5)), 1 if seed % 2 else -1
        for x, y, a, d in walk:
            if d >= at:
                n = a + side * 1.25
                tip = (x + math.cos(n) * r * 2.9, y + math.sin(n) * r * 2.9)
                p = [(x + math.cos(a) * r * 0.85, y + math.sin(a) * r * 0.85), tip, (x - math.cos(a) * r * 0.85, y - math.sin(a) * r * 0.85)]
                for (px, py), (qx, qy) in zip(p, p[1:]):
                    near_line(c, px, py, qx, qy, 1.5, INK)
                c.poly(p, BONE)
                c.poly([p[0], tip, (x, y)] if math.sin(n) < 0.3 else [p[2], tip, (x, y)], CREAM)
                near_line(c, (x + tip[0] * 3) / 4, (y + tip[1] * 3) / 4, *tip, 0.7, RED)
                at, side = at + every, -side
    for q, off, tone in ((1, 0, INK), (0, 0, dark), (0, -0.16, base), (0, -0.34, mid), (0, -0.5, light)):
        size = r + 1.5 if q else r * {0: 1, -0.16: 0.8, -0.34: 0.46, -0.5: 0.2}[off]
        for k, (x, y, a, d) in enumerate(walk):
            if off == -0.5 and int(d / 9) % 3 == 0:  # the light on the bark is broken
                continue
            c.dot(x + off * r, y + off * r, size + 1, lambda X, Y: np.hypot(X - x - off * r, Y - y - off * r) <= size, tone)


def leaf(c, x, y, a, long):
    tongue(c, x, y, a, long + 3, long * 0.36 + 2, 3, (INK,))
    tongue(c, x + math.cos(a), y + math.sin(a), a, long, long * 0.34, 3, (LEAF, SAGE, LIME))


def flower(c, x, y, r, open_, glow=0, pale=False):
    """A poison flower: pointed outer petals, a coiled heart, an eye like a drop of blood."""
    for count, far, wide, tones, turn in ((9, 1, 0.3, (INK,), 0), (9, 0.94, 0.25, (RED, PINK, CREAM) if pale else (BLOOD, RED, ROSE), 0), (7, 0.7, 0.24, (BLOOD, ROSE, PINK) if pale else (WINE, RED, ROSE), 0.4), (6, 0.48, 0.2, (WINE, RED, ROSE) if pale else (BLOOD, ROSE, PINK), 0.1)):
        for k in range(count):
            a = k / count * math.tau + turn - 0.3
            tongue(c, x, y, a, r * far * (0.36 + 0.64 * open_), r * wide * (0.6 + 0.4 * open_), r * 0.12, tones)
    disc(c, x, y, r * 0.3, ((1, INK), (0.84, BONE), (0.66, WINE), (0.54, (RED, ROSE, PINK)[glow])))
    disc(c, x - r * 0.08, y - r * 0.09, r * 0.08, ((1, CREAM),))


def door(c, side, angle, glow):
    """One wing of the door, hinged on the outer edge; `angle` 0 is shut, 180 folded outwards."""
    a = math.radians(angle)
    def at(q, k):
        d = q * half(k)
        return OX + side * (half(k) - d * math.cos(a)), FLOOR - k * TALL + d * math.sin(a) * 0.3 * (1.15 - k)
    rows = [n / 16 for n in range(17)]
    outer, inner = [at(0, k) for k in rows], [at(1, k) for k in rows]
    c.poly(outer + inner[::-1], INK)
    c.poly([at(0.05, k) for k in rows] + [at(0.95, k) for k in rows[::-1]], NIGHT)
    c.poly([at(0.12, k) for k in rows[1:-1]] + [at(0.6, k) for k in rows[1:-1][::-1]], WINE)
    for n in range(5):  # a lattice of thin canes
        k = 0.06 + n * 0.17
        cane(c, [at(0.06, k), at(0.5, k + 0.11), at(0.94, k + 0.16)], 3.2, n, thin=True)
        cane(c, [at(0.94, k), at(0.5, k + 0.09), at(0.06, k + 0.17)], 3.2, n, green=n % 2 == 0, thin=True)
    cane(c, inner, 5.2, 3 + side, 30)
    cane(c, [at(0, 0), at(1, 0)], 4.6, 1, thin=True)
    cane(c, [at(0, 1), at(1, 1)], 4.6, 1, thin=True)


def coffin(i):
    c = Canvas()
    grow = (0.22, 0.5, 0.8, 1)[i] if i < 4 else 1
    glow = i - 7 if i in (8, 9) else 2 if i > 9 else 0
    sway = 2.0 * math.sin(i * 1.7)
    rim = lambda s, k: (OX + s * half(k), FLOOR - k * TALL)
    if i > 2:  # what is inside: dark, a lining of petals, red light
        rows = [n / 20 for n in range(21)]
        shape = [rim(-1, k) for k in rows] + [rim(1, k) for k in rows[::-1]]
        c.poly(shape, INK)
        for q, tone in ((0.88, NIGHT), (0.72, (NIGHT, WINE, BLOOD)[glow]), (0.52, (NIGHT, BLOOD, RED)[glow]), (0.3, (WINE, RED, ROSE)[glow])):
            c.poly([(OX + (x - OX) * q, FLOOR - TALL * 0.55 + (y - FLOOR + TALL * 0.55) * (q * 0.94 + 0.03)) for x, y in shape], tone)
        for n in range(8):  # padded with big dark petals
            for s in (-1, 1):
                k = 0.07 + n * 0.115
                tongue(c, OX + s * half(k) * 0.98, FLOOR - k * TALL, math.pi / 2 * (1 + s) - s * 0.5 + (math.pi if s > 0 else 0) * 0, 30, 11, s * 6, (WINE, BLOOD) if not glow else (BLOOD, RED))
    if 3 < i:
        turn = (126, 100, 72, 57)[min(i - 4, 3)]
        for s in (-1, 1):
            door(c, s, turn, glow)
    # The frame: two canes to each side, wound round one another, up to the top and together there.
    for s in (-1, 1):
        for w, (r, off, green) in enumerate(((6.4, 3.4, False), (7.4, -3.4, False), (3.6, 7, True))):
            pts = [(OX + s * (96 - 14 * w), FLOOR + 5 + 2 * w), (OX + s * (66 - 5 * w), FLOOR - 4)]
            for n in range(1, 27):
                k = n / 26
                x, y = rim(s, k)
                wave = off * math.sin(k * 15 + w * 2.1)
                pts.append((x + wave + sway * k * (1 - clamp((i - 3) / 2)), y))
            pts.append((OX + s * 8, FLOOR - TALL - 9 + 4 * w))
            keep = max(3, round(len(pts) * grow))
            cane(c, pts[:keep], r, w + (s > 0), 25, green)
            if keep < len(pts):  # its young tip, curled inwards
                x, y = pts[keep - 1]
                cane(c, [(x, y), (x - s * 3, y - 12), (x - s * 12, y - 19), (x - s * 19, y - 14)], r * 0.72, w, green=True, thin=True)
    for s in (-1, 1):
        for n, k in enumerate((0.1, 0.3, 0.52, 0.7, 0.86)):
            if k < grow - 0.05:
                x, y = rim(s, k)
                leaf(c, x + s * 5, y, (0.3 if s > 0 else math.pi - 0.3) - s * (0.9 - n * 0.25), 24)
    if i > 3:
        for a in (-2.5, -2.0, -1.1, -0.6):
            leaf(c, OX, FLOOR - TALL - 4, a, 38)
        flower(c, OX, FLOOR - TALL - 4, 33, 1, min(glow, 2))
    c.on &= YY < FLOOR + 14
    c.ink(INK)
    if i > 9:
        c.on &= shards((0.1, 0.26, 0.42, 0.57, 0.7, 0.82)[i - 10], 25, 11)
        c.ink(INK)
    return c


def briar(i):
    c = Canvas()
    g = (0.45, 0.8, 1, 1, 1)[i]
    for w, (r, high, green) in enumerate(((3.6, 20, True), (5, 15, False), (5.6, 10, False))):
        for s in (-1, 1):
            pts = [(OX + s * (112 - n * 6.4), OY + 9 + w * 2 - high * g * abs(math.sin(n * 0.42 + w * 1.1 + (s > 0) * 0.7)) * (0.42 + 0.58 * abs(1 - n / 17))) for n in range(int(18 * g) + 1)]
            cane(c, pts, r * (0.7 + 0.3 * g), w + (s > 0), 21, green)
    c.ink(INK)
    if i > 2:
        c.on &= shards((0.3, 0.62)[i - 3], 19, 3)
        c.ink(INK)
    return c


def bloom(i):
    c = Canvas()
    if i < 6:
        flower(c, OX, OY, (13, 20, 27, 30, 32, 33)[i], (0, 0.35, 0.8, 1, 1, 1)[i], 0 if i < 3 else 1 + i % 2, True)
        if i > 2:
            for k in range(3):  # its poison drips
                x, long = OX - 9 + k * 9, 6 + 5 * ((k + i) % 3)
                near_line(c, x, OY + 8, x, OY + 11 + long, 2.6, INK)
                near_line(c, x, OY + 8, x, OY + 10 + long, 1.5, LIME)
    else:
        for k in range(7):
            a = k / 7 * math.tau
            tongue(c, OX + math.cos(a) * 24, OY + math.sin(a) * 22 + 4, a, 17, 6, 2, (RED, PINK, CREAM))
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(5)
    r = (44, 74, 94, 106, 116, 124, 129)[i]
    thin = (1, 1, 1, 0.86, 0.66, 0.44, 0.26)[i]
    for row, count in ((0, 13), (1, 12)):
        for k in range(count):
            a = (k + 0.5 * row) / count * math.tau + rng.uniform(-0.08, 0.08)
            start = r * (0.1 if i < 2 else 0.42 + 0.065 * i)
            long = r * (1.16 if k % 2 else 0.94) - start
            if row and k % 2 == 0 and i > 1:  # a thorn of bone
                ux, uy = math.cos(a), math.sin(a)
                x0, y0, x1, y1, w = OX + ux * start, OY + uy * start, OX + ux * r * 1.12, OY + uy * r * 1.12, 7 * thin + 1
                c.poly([(x0 - uy * w, y0 + ux * w), (x1, y1), (x0 + uy * w, y0 - ux * w)], BONE)
                c.poly([(x0 - uy * w, y0 + ux * w), (x1, y1), (x0, y0)], CREAM)
                near_line(c, x0 + (x1 - x0) * 0.72, y0 + (y1 - y0) * 0.72, x1, y1, 1.4 * thin, RED)
            else:
                tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start, a, max(7, long), (20 - 4 * row) * thin, 12 * thin * (1 if row else -1), (BLOOD, RED, ROSE) if row == 0 else (RED, ROSE, PINK))
    if i < 2:
        disc(c, OX, OY, r * 0.56, ((1, ROSE), (0.82, PINK), (0.58, CREAM)))
    c.ink(INK)
    return c


def mist(i):
    c, rng = Canvas(), random.Random(23)
    ring, fat = (66, 80, 91, 100, 108, 115, 121, 126)[i], (22, 30, 32, 30, 24, 17, 10, 5)[i]
    puffs = []
    for k in range(46):
        a = k / 46 * math.tau + rng.uniform(-0.1, 0.1)
        q = rng.uniform(0.7, 0.96) if k % 3 == 0 else rng.uniform(0.34, 0.6)
        far = ring + fat * (rng.uniform(-0.3, 0.2) if k % 3 == 0 else rng.choice((-0.55, 0.3, 0.8)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.82 - 4, fat * q * (0.76 if math.sin(a) > 0.3 else 1.04)))
    for share, d, dy, tone in ((1.08, 0, 0.09, NIGHT), (0.95, -0.04, -0.07, WINE), (0.76, -0.1, -0.22, BLOOD), (0.4, -0.16, -0.46, RED)):
        for x, y, r in puffs:
            disc(c, x + d * r, y + dy * r, r * share, ((1, tone),), 0.86)
            if 0.3 < share < 0.95:
                disc(c, x + (d + 0.5) * r, y + (dy + 0.1) * r, r * share * 0.62, ((1, tone),), 0.8)
                disc(c, x + (d - 0.5) * r, y + (dy + 0.14) * r, r * share * 0.6, ((1, tone),), 0.8)
    c.ink(INK)
    return c


def petal(i):
    c = Canvas()
    a = i * 1.45 + 0.4
    tongue(c, OX - math.cos(a) * 10, OY - math.sin(a) * 10, a, 21, (7, 4.6, 6.6, 3.4)[i], 4, (BLOOD, RED, ROSE))
    c.ink(INK)
    return c


def thorn(i):
    c, a = Canvas(), i * math.pi / 2 + 0.5
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: (OX + ux * k - uy * w, OY + uy * k + ux * w)
    c.poly([p(-9, -5), p(12, 1), p(-9, 5)], BONE)
    c.poly([p(-9, -5), p(12, 1), p(-9, 0)], CREAM)
    near_line(c, *p(6, 0.6), *p(11, 1), 1, RED)
    c.poly([p(-11, -6), p(-7, -6), p(-7, 6), p(-11, 6)], BLOOD)
    c.ink(INK)
    return c


def spore(i):
    c, r = Canvas(), (6, 4.8, 3.6, 2.4)[i]
    disc(c, OX, OY, r, ((1, LEAF), (0.76, SAGE), (0.44, LIME)))
    c.ink(INK)
    return c


def main():
    counts = {'coffin': (coffin, 16), 'briar': (briar, 5), 'bloom': (bloom, 7), 'burst': (burst, 7), 'mist': (mist, 8), 'petal': (petal, 4), 'thorn': (thorn, 4), 'spore': (spore, 4)}
    bake('thorn-coffin', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
