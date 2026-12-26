"""Bakes the three burning claws of the split-flame dragon's special (GR12, move 155) into the pixel part pack `flame-talon`.

    python scripts/vfx/specials/bake_flame_talon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  crack             three glowing gashes in the floor under the foe: tear open (3), glow (3), cool (4); 10
  talon             one claw as tall as a house, root at the pivot, its tip bent to the right: comes up (3), burns (3), lit
                    white (1), breaks (5); 12
  gash              three cuts of fire side by side, thin after two pictures (6)
  burst             the blow: a ball of fire that opens (7)
  flame, ember      loose flames and sparks (5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, COAL, ROCK, RUST = rgb('240c10', '3c161a', '64262a', '96382c')
RED, ORANGE, AMBER, YOLK, WHITE = rgb('c83220', 'f06a1e', 'ffa42c', 'ffdc64', 'fffbe0')


def crack(i):
    c = Canvas()
    grow, wide = (0.4, 0.75, 1, 1, 1, 1, 1, 0.94, 0.86, 0.7)[i], (5, 8, 11, 12, 13, 12, 9, 6, 4, 2)[i]
    tones = ((COAL, RED, ORANGE, YOLK), (COAL, RED, AMBER, WHITE), (COAL, RUST, RED, ORANGE))[0 if i < 3 else 1 if i < 6 else 2]
    for n in (-1, 0, 1):
        rng, pts = random.Random(n + 9), []
        for k in range(8):
            u = (k / 7 - 0.5) * 2 * grow
            pts.append((OX + n * 40 + u * 30 + rng.uniform(-6, 6), OY - u * 40 + rng.uniform(-3, 3)))
        for s, tone in enumerate(tones):
            for k in range(7):
                w = wide * (1 - abs(k / 6 - 0.5) * 1.5) * (1 - s * 0.26)
                if w > 0.6:
                    near_line(c, *pts[k], *pts[k + 1], w * 0.8, tone)
    c.ink(INK)
    return c


def spine(long, bend, n=22):
    """The middle line of a claw: straight up out of the floor, then over to the right."""
    pts, a, x, y = [], -math.pi / 2 - 0.34, OX, OY + 10
    for k in range(n + 1):
        pts.append((x, y, a))
        a += bend * (0.4 + 1.2 * k / n) / n
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
    return pts


def talon(i):
    c = Canvas()
    long, bend = (64, 118, 160, 168, 168, 168, 168)[min(i, 6)], (0.9, 1.15, 1.35, 1.4, 1.44, 1.38, 1.5)[min(i, 6)]
    pts, lit = spine(long, bend), i == 6
    n = len(pts) - 1
    # Flames that run up its back.
    rng = random.Random(40 + i)
    if i < 7:
        for k in range(2, n - 1, 2):
            x, y, a = pts[k]
            w = 24 * (1 - (k / n) ** 1.5)
            tongue(c, x + math.sin(a) * w * 0.6, y - math.cos(a) * w * 0.6, a - 0.75 + rng.uniform(-0.2, 0.2), rng.uniform(22, 38) * (1 - 0.3 * k / n), 9, rng.uniform(-6, 6), (RED, ORANGE, YOLK))
    for share, off, tone in ((1, 0, COAL), (0.84, 1.5, YOLK if lit else ROCK), (0.56, 5, WHITE if lit else RUST), (0.22, 9, WHITE if lit else ORANGE)):
        left, right = [], []
        for k, (x, y, a) in enumerate(pts):
            w, o = 25 * (1 - (k / n) ** 1.6) * share, off * (1 - k / n)
            nx, ny = -math.sin(a), math.cos(a)
            left.append((x + nx * (o - w), y + ny * (o - w)))
            right.append((x + nx * (o + w), y + ny * (o + w)))
        c.poly(left + right[::-1], tone)
    # Veins of fire across the horn, and a glowing point.
    for k in (4, 8, 12, 15):
        x, y, a = pts[k]
        w = 21 * (1 - (k / n) ** 1.6)
        nx, ny = -math.sin(a), math.cos(a)
        for r, tone in ((3.4, RED), (1.9, YOLK if (k + i) % 3 else WHITE)):
            near_line(c, x - nx * w, y - ny * w, x + nx * w * 0.5 + math.cos(a) * 9, y + ny * w * 0.5 + math.sin(a) * 9, r, tone)
    a, b = pts[n - 6], pts[n]
    near_line(c, a[0], a[1], b[0], b[1], 3, AMBER)
    near_line(c, pts[n - 3][0], pts[n - 3][1], b[0], b[1], 2, WHITE)
    # The torn floor round its root.
    for k in range(9):
        u = (k / 8 - 0.5) * 2
        c.poly([(OX + u * 38 - 9, OY + 13 - 5 * u * u), (OX + u * 42 + 2, OY - 7 - 9 * ((k * 5) % 3) * (1 - abs(u))), (OX + u * 38 + 9, OY + 13 - 5 * u * u)], ROCK if k % 2 else COAL)
    if i > 6:
        c.on &= shards((i - 6) * 0.18, 20, 5)
    c.ink(INK)
    return c


def gash(i):
    c = Canvas()
    long, wide, a = (66, 104, 110, 114, 116, 118)[i], (13, 13, 8, 5, 3, 1.6)[i], math.radians(118)
    for k in (-1, 0, 1):
        x, y = XX - OX - k * 34, YY - OY - k * 8
        u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
        v = v + (u / long) ** 2 * 16 - 6
        q = np.clip(1 - (u / long) ** 2, 0, 1)
        gap = np.ones_like(q, bool) if i < 3 else np.sin(u * 0.13 + k + i) > -0.86 + 0.44 * (i - 3)
        for share, tone in ((1, RED), (0.7, AMBER), (0.36, WHITE)):
            c.put((np.abs(u) < long) & (np.abs(v) < wide * q * share) & gap, tone)
    c.ink(COAL)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(3)
    r = (30, 52, 66, 78, 88, 96, 102)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.12, 0.12)
        start = r * (0.2 if i < 2 else 0.56 + 0.06 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.6, 1) * (1 if i < 5 else 0.6), (17, 16, 14, 12, 9, 6, 4)[i], 8 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (COAL, RED, ORANGE))
    if i < 2:
        for share, tone in ((0.8, AMBER), (0.6, YOLK), (0.42, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / 0.9) < r * share, tone)
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    tongue(c, OX, OY + 14, -math.pi / 2, (20, 30, 34, 28, 18)[i], (8, 10, 9, 7, 4)[i], (6, -6, 8, -8, 6)[i], (RED, ORANGE, YOLK) if i < 3 else (COAL, RED, ORANGE))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5, 4.2, 3.2, 2.2)[i]
    for share, tone in ((1, RED), (0.72, AMBER), (0.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(COAL)
    return c


def main():
    counts = {'crack': (crack, 10), 'talon': (talon, 12), 'gash': (gash, 6), 'burst': (burst, 7), 'flame': (flame, 5), 'ember': (ember, 4)}
    bake('flame-talon', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
