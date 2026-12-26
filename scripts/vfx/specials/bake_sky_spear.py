"""Bakes the falling spear of the sky dragon's special (AW04, move 455) into the pixel part pack `sky-spear`.

    python scripts/vfx/specials/bake_sky_spear.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  shadow            the mark on the floor that grows while it falls (6)
  spear             his own spear, taller than a house, point down; the pivot is its point: falling (3), stuck and humming (2),
                    breaking up (5)
  wind              the air it drags along, over the shaft (3)
  crown             plumes of air and gold that open round the point (7), hollow so the foe is seen
  feather-a, -b     a teal and a gold feather, rocking (6 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, DEEP, TEAL, MINT = rgb('10222a', '08636c', '0a979c', '7fe6d8')
BRONZE, AMBER, GOLD, SUN = rgb('8a5a18', 'd99a2b', 'ffc94a', 'fff0b0')
GREY, WHITE = rgb('c9ced6', 'fdf6ee')


def shadow(i):
    c, r = Canvas(), (12, 22, 34, 46, 58, 70)[i]
    d = np.hypot((XX - OX) / r, (YY - OY) / (r * 0.42))
    c.put(d < 1, INK)
    c.put(d < 0.82, DEEP)
    a = np.degrees(np.arctan2((YY - OY) / 0.42, XX - OX))
    c.put((d > 1.12) & (d < 1.12 + 5 / r) & ((a + i * 14) % 45 < 30), GOLD)
    for k in range(4):  # four points turned to where it comes down
        t = k * math.pi / 2 + math.pi / 4
        x, y = OX + math.cos(t) * r * 1.34, OY + math.sin(t) * r * 1.34 * 0.42
        c.poly([(x + math.cos(t) * 7, y + math.sin(t) * 5), (x - math.sin(t) * 5, y + math.cos(t) * 3.4), (x - math.cos(t) * 9, y - math.sin(t) * 5), (x + math.sin(t) * 5, y - math.cos(t) * 3.4)], SUN)
    return c


def spear(i):
    c, gone = Canvas(), max(0, i - 4) / 5.6
    sway = (0, 1, -1, 2, -2, 0, 0, 0, 0, 0)[i]
    rng = random.Random(4)
    x = lambda up: OX + sway * (up / 200) ** 2 * 2
    # Plumes under the head and at the end, blown upwards.
    for n, (up, side, long, tone) in enumerate([(84, s, l, t) for s in (-1, 1) for l, t in ((62, (DEEP, TEAL, MINT)), (48, (BRONZE, AMBER, GOLD)), (34, (GREY, WHITE)))]):
        if gone and rng.random() < gone * 1.3:
            continue
        tongue(c, x(up) + side * 6, OY - up + 30 * gone * gone, -math.pi / 2 + side * (0.62 - 0.17 * (n % 3)) + 0.05 * sway, long, 8, side * 7, tone)
    shaft = []
    for n in range(9):
        u0, u1 = 80 + n * 13, 80 + (n + 1) * 13 - 4 * gone
        if gone and rng.random() < gone:
            continue
        r = random.Random(n + 9)
        dx, dy = r.uniform(-24, 24) * gone, 70 * gone * gone
        p, q = (x(u0) + dx, OY - u0 + dy), (x(u1) + dx * 1.2, OY - u1 + dy)
        shaft.append((n, p, q))
    for off, w, tone in ((0, 6, BRONZE), (-0.8, 4.4, AMBER), (-1.8, 2, GOLD)):
        for n, p, q in shaft:
            near_line(c, p[0] + off, p[1], q[0] + off, q[1], w, tone)
    for n, p, q in shaft:
        if n in (1, 6):
            near_line(c, p[0] - 6, p[1], p[0] + 6, p[1], 3.4, TEAL)
            near_line(c, p[0] - 6, p[1] - 1, p[0] + 4, p[1] - 1, 1.2, MINT)
    if gone < 0.3:  # the end of the shaft: a small diamond
        k = 12
        c.poly([(x(203), OY - 204 - k), (x(203) + k * 0.7, OY - 200), (x(203), OY - 186), (x(203) - k * 0.7, OY - 200)], GOLD)
    # The head: gold edge, white blade, a teal heart.
    lift = 0
    for size, tone in ((1, AMBER), (0.86, GOLD), (0.68, GREY), (0.6, WHITE), (0.34, DEEP), (0.27, TEAL), (0.12, MINT)):
        if gone > 0.75:
            break
        mid, half, tall = OY - 52, 26 * size, 1
        top, low = 34 * size, 52 * size
        shape = [(OX, mid + low), (OX + half, mid), (OX + half * 0.36, mid - top * 0.7), (OX, mid - top), (OX - half * 0.36, mid - top * 0.7), (OX - half, mid)]
        before = c.on.copy()
        keep = Canvas()
        keep.poly(shape, tone)
        on = keep.on
        if gone:
            on = on & shards(gone, 17, 2)
        c.put(on, tone)
    shade = c.on & (XX > OX) & (YY > OY - 86) & np.all(c.rgb == WHITE, axis=2)
    c.put(shade, GREY)
    if not c.on.any():
        c.dot(OX, OY - 20, 4, lambda X, Y: np.hypot(X - OX, Y - OY + 20) < 3, GOLD)
    c.ink(INK)
    return c


def wind(i):
    c, rng = Canvas(), random.Random(i + 20)
    for k in range(11):
        x, up, long = OX + rng.uniform(-40, 40), rng.uniform(30, 130), rng.uniform(26, 70)
        near = 1 - abs(x - OX) / 60
        near_line(c, x, OY - up, x + (x - OX) * 0.12, OY - up - long * near, 1.6 * near + 0.5, WHITE if k % 3 else MINT)
    # Two bow waves from the point.
    for s in (-1, 1):
        last = (OX, OY + 2)
        for n in range(1, 15):
            k = n / 14
            spot = (OX + s * (8 + 44 * k), OY - 2 - 92 * k ** 0.8 * (1 + 0.04 * i))
            near_line(c, *last, *spot, 3.6 * (1 - k) + 0.6, WHITE if n < 9 else MINT)
            last = spot
    return c


def crown(i):
    c, t = Canvas(), i / 6
    rng = random.Random(2)
    r = 20 + 70 * ease(t * 1.15)
    order = sorted(range(18), key=lambda k: math.sin(k / 18 * math.tau))
    for k in order:
        a = k / 18 * math.tau + 0.1
        x, y = OX + math.cos(a) * r, OY + math.sin(a) * r * 0.42
        long = (58, 74, 66, 50, 36, 22, 10)[i] * rng.uniform(0.7, 1.15)
        lean = -math.pi / 2 + math.cos(a) * (0.5 + 0.5 * t)
        tones = (AMBER, GOLD, SUN) if k % 3 == 0 else (TEAL, MINT, WHITE)
        tongue(c, x, y, lean, long, 11 * (1 - 0.6 * t), math.cos(a) * 9, tones)
    c.ink(INK if i < 5 else DEEP)
    return c


def feather(kind, i):
    c = Canvas()
    a = math.radians((20, 0, -22, -36, -18, 6)[i]) + (0 if kind == 0 else math.pi)
    long = 24
    tones = (DEEP, TEAL, MINT) if kind == 0 else (BRONZE, AMBER, SUN)
    tongue(c, OX - math.cos(a) * long / 2, OY - math.sin(a) * long / 2, a, long, (5.4, 6, 5, 3.4, 5, 6)[i], (4, 0, -4, -6, -3, 1)[i], tones)
    c.ink(INK)
    return c


def main():
    counts = {'shadow': (shadow, 6), 'spear': (spear, 10), 'wind': (wind, 3), 'crown': (crown, 7)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('sky-spear', {**clips, 'feather-a': [(feather, 0, i) for i in range(6)], 'feather-b': [(feather, 1, i) for i in range(6)]})


if __name__ == '__main__':
    main()
