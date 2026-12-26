"""Bakes the puppet theatre of the clockwork king's special (UL23, move 521) into the pixel part pack `puppet-mallet`.

    python scripts/vfx/specials/bake_puppet_mallet.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  bar               the golden cross a puppeteer holds, with four strings down to the foe: comes down (3), hangs straight (1),
                    leans left (2) and right (2), snaps (4). The pivot is where the strings end, at the heart of the foe.
  mallet            his own mallet as tall as he is, on the end of its pole: raised (1), coming down (5), struck (1), breaks up (5).
                    The pivot is where the head strikes.
  ring              the ring on the floor (5)
  star              the flash of the blow, hollow so the foe is seen (6)
  gear, spring, key what flies out (4 turns each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, ray, rgb

INK, BROWN, AMBER, GOLD, LIGHT, SHINE = rgb('1c1018', '8a4a1c', 'd98a24', 'ffc23c', 'ffe184', 'fffbe6')
MAROON, RED, TEAL, AQUA = rgb('7c1726', 'c8283a', '1d8f98', '5fe0d8')
HIGH = 150  # from the heart of the foe up to the bar


def turned(x0, y0, deg):
    a = math.radians(deg)
    return (XX - x0) * math.cos(a) + (YY - y0) * math.sin(a), -(XX - x0) * math.sin(a) + (YY - y0) * math.cos(a)


def bar(i):
    c = Canvas()
    lean = (0, 0, 0, 0, -9, -16, 9, 16, 12, 6, 0, 0)[i]
    up = (70, 34, 10, 0, 0, 0, 0, 0, -8, -22, -44, -74)[i]
    cut = max(0, i - 7)
    x0, y0 = OX + lean * 1.5, OY - HIGH + up * (-0.45 if i < 3 else 0.35)
    a = math.radians(lean)
    tips = []
    for sx, sy in ((-66, 6), (66, 6), (-26, -11), (26, -11)):
        tips.append((x0 + sx * math.cos(a) - sy * math.sin(a), y0 + sx * math.sin(a) + sy * math.cos(a)))
    ends = ((-34, -22), (34, -22), (-22, 34), (22, 34))
    if i >= 1:
        for (tx, ty), (ex, ey) in zip(tips, ends):
            share = 0.6 if i == 1 else 1 if not cut else (0.5, 0.36, 0.22, 0.1)[cut - 1]
            px, py = tx, ty
            for n in range(1, 13):
                k = n / 12 * share
                sag = math.sin(k * math.pi) * (0 if not cut else 14 * math.sin(n * 1.1 + cut))
                qx, qy = tx + (OX + ex - tx) * k + sag, ty + (OY + ey - ty) * k
                near_line(c, px, py, qx, qy, 1.5, LIGHT if n % 3 else SHINE)
                px, py = qx, qy
            if share == 1:  # a loop where it holds the foe
                for r, tone in ((5.4, GOLD), (3, INK)):
                    c.dot(px, py, 8, lambda X, Y: np.hypot(X - px, Y - py) <= r, tone)
    for p, q, w in ((tips[2], tips[3], 6), (tips[0], tips[1], 8)):
        near_line(c, *p, *q, w, AMBER)
        near_line(c, p[0], p[1] - 1.6, q[0], q[1] - 1.6, w - 3, GOLD)
        near_line(c, p[0], p[1] - w * 0.55, q[0], q[1] - w * 0.55, 1.2, LIGHT)
    for (x, y) in tips:
        for r, tone in ((8, AMBER), (6, GOLD), (2.6, TEAL)):
            c.dot(x, y, 9, lambda X, Y: np.hypot(X - x, Y - y) <= r, tone)
    # The crown in its middle: a jewel and a small red crown over it.
    for dx in (-12, 0, 12):
        c.poly([(x0 + dx - 6, y0 - 10), (x0 + dx, y0 - 25 - (4 if dx == 0 else 0)), (x0 + dx + 6, y0 - 10)], RED)
        c.dot(x0 + dx, y0 - 26 - (4 if dx == 0 else 0), 4, lambda X, Y: np.hypot(X - x0 - dx, Y - (y0 - 26 - (4 if dx == 0 else 0))) <= 2.6, GOLD)
    for r, tone in ((13, AMBER), (11, GOLD), (7, TEAL), (3, AQUA)):
        c.dot(x0, y0, 14, lambda X, Y: np.abs(X - x0) + np.abs(Y - y0) <= r * 1.3, tone)
    c.ink(INK)
    return c


SWING = [90, 80, 62, 40, 19, 4, 0]


def mallet(i):
    """It comes over from the left and strikes to the right and down; the pole points back to the left at rest."""
    c, gone = Canvas(), max(0, i - 6) / 5.5
    deg = SWING[min(i, 6)]
    # It turns round the far end of the pole.
    long, a0, a = 118, math.radians(-14), math.radians(-14 - deg)
    gx, gy = OX - math.cos(a0) * long, OY - 24 - math.sin(a0) * long
    hx, hy = gx + math.cos(a) * long, gy + math.sin(a) * long
    r = random.Random(5)
    if gone:
        hy += 40 * gone * gone - 16 * gone
    for n in range(6):  # the pole
        k0, k1 = n / 6, (n + 1) / 6
        if gone and r.random() < gone:
            continue
        drop = 60 * gone * gone * r.random()
        p, q = (gx + (hx - gx) * k0, gy + (hy - gy) * k0 + drop), (gx + (hx - gx) * k1, gy + (hy - gy) * k1 + drop)
        near_line(c, *p, *q, 6, AMBER)
        near_line(c, p[0], p[1] - 1.5, q[0], q[1] - 1.5, 3.6, GOLD)
        if n % 2:
            near_line(c, *q, *q, 8, TEAL)
    # The head: a drum that lies across the pole.
    x, y = turned(hx, hy, math.degrees(a))
    half, tall = 32, 47
    bulge = half + 3 * np.sqrt(np.clip(1 - (y / tall) ** 2, 0, 1))
    on = (np.abs(x) <= bulge) & (np.abs(y) <= tall)
    knob = (np.abs(y) <= tall + 10) & (np.abs(x) <= 12)
    tip = (np.abs(y) <= tall + 17) & (np.abs(x) <= 5)
    if gone:
        keep = shards(gone, 24, 7)
        on, knob, tip = on & keep, knob & keep & (gone < 0.5), tip & (gone < 0.3)
    c.put(tip, GOLD)
    c.put(knob, AMBER)
    c.put(knob & (x < 0), GOLD)
    c.put(on, GOLD)
    c.put(on & (x > 14), AMBER)
    c.put(on & (x < -20) & (x > -28), LIGHT)
    band = on & (np.abs(y) < 25)
    c.put(band, RED)
    c.put(band & (x > 14), MAROON)
    lattice = band & ((np.abs((x + y) % 34 - 17) < 3.4) | (np.abs((x - y) % 34 - 17) < 3.4))
    c.put(lattice, GOLD)
    c.put(lattice & (x > 14), AMBER)
    for edge in (25, 34):
        c.put(on & (np.abs(np.abs(y) - edge) < 1.6), BROWN)
    jewel = on & (np.abs(x) + np.abs(y) * 0.8 < 15)
    c.put(jewel, INK)
    c.put(on & (np.abs(x) + np.abs(y) * 0.8 < 12.6), TEAL)
    c.put(on & (np.abs(x + 2) + np.abs(y + 2) * 0.8 < 6.5), AQUA)
    c.ink(INK)
    return c


def ring(i):
    c, r, wide = Canvas(), (28, 50, 68, 80, 88)[i], (8, 8, 6, 4, 2)[i]
    d = np.hypot(XX - OX, (YY - OY) / 0.42)
    a = np.degrees(np.arctan2((YY - OY) / 0.42, XX - OX))
    teeth = np.where(np.abs((a % 30) - 15) < 7, 9, 0) if i < 4 else 0  # the ring is a cog
    on = (d < r + teeth) & (d > r - wide * 1.6)
    if i > 2:
        on &= np.abs((a % 30) - 15) < (11, 6)[i - 3]
    c.put(on, AMBER)
    c.put(on & (d < r + teeth - 2.6) & (d > r - wide * 1.1), LIGHT if i < 2 else GOLD)
    c.ink(BROWN)
    return c


def star(i):
    c = Canvas()
    r0, r1, half = ((4, 52, 0.3), (22, 78, 0.24), (40, 88, 0.18), (54, 94, 0.13), (66, 98, 0.09), (78, 100, 0.05))[i]
    for k in range(12):
        ray(c, OX, OY, k * math.pi / 6 + 0.1, r0, r1 if k % 2 == 0 else r0 + (r1 - r0) * 0.62, half, (GOLD, SHINE if i < 3 else LIGHT))
    if i == 0:
        c.put(np.hypot(XX - OX, YY - OY) < 22, SHINE)
    c.ink(BROWN)
    return c


def gear(i):
    c, (x, y) = Canvas(), turned(OX, OY, i * 11)
    r, a = np.hypot(x, y), np.degrees(np.arctan2(y, x))
    out = 10 + np.where(np.abs((a % 45) - 22.5) < 11, 4, 0)
    c.put((r < out) & (r > 4), AMBER)
    c.put((r < out - 2.4) & (r > 4) & (YY < OY + 2), GOLD)
    c.ink(INK)
    return c


def spring(i):
    c, tall = Canvas(), (12, 17, 13, 19)[i]
    a = math.radians((20, 60, 110, 155)[i])
    last = None
    for n in range(26):
        k = n / 25 * 2 - 1
        u, v = k * tall, math.sin(n * 1.25) * 6
        p = (OX + u * math.cos(a) - v * math.sin(a), OY + u * math.sin(a) + v * math.cos(a))
        if last:
            near_line(c, *last, *p, 1.6, GOLD if n % 4 < 2 else LIGHT)
        last = p
    c.ink(INK)
    return c


def key(i):
    """The key that winds him up."""
    c, (x, y) = Canvas(), turned(OX, OY, i * 45 + 10)
    for s in (1, -1):
        d = np.hypot(x + 7, y - s * 6.4)
        c.put((d < 7) & (d > 2.6), GOLD)
        c.put((d < 5.4) & (d > 3.6), LIGHT)
    c.put((x > -7) & (x < 15) & (np.abs(y) < 2.4), AMBER)
    c.put((x > 9) & (x < 15) & (y > 0) & (y < 7), AMBER)
    c.ink(INK)
    return c


def main():
    counts = {'bar': (bar, 12), 'mallet': (mallet, 12), 'ring': (ring, 5), 'star': (star, 6), 'gear': (gear, 4), 'spring': (spring, 4), 'key': (key, 4)}
    bake('puppet-mallet', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
