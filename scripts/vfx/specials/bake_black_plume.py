"""Bakes the great feather of the dark-feather familiar's special (GR20, move 149) into the pixel part pack `black-plume`.

    python scripts/vfx/specials/bake_black_plume.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  grow              the black feather comes out of the dark, lying down, pivot in its middle (3)
  float             the same whole, rocking from one side to the other as it sinks (9)
  turn              it stands up, its quill downwards (4)
  lance             upright, pivot at the point of its quill: straight (1), its marks burn (2), stuck and trembling (2),
                    goes to pieces (5); 10
  mark              the familiar's own star, pink on the floor (4)
  crack             the floor breaks round the quill: tears (2), glows (3), cools (3); 8
  burst             the blow: black blades with pink edges (6)
  small             little feathers that whirl (6)
  glint             pink sparks (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, COAL, SLATE, MAUVE, ASH = rgb('0c0814', '1b1526', '30263e', '4c405c', '74648a', 'a996bc')
WINE, MAGENTA, PINK, ROSE, WHITE = rgb('6e1850', 'b52c86', 'ff6cb4', 'ffb4dc', 'ffffff')
LONG = 196


def star(c, x, y, r, a, tones):
    """The four points of the mark on its wings."""
    u, v = (XX - x) * math.cos(a) + (YY - y) * math.sin(a), -(XX - x) * math.sin(a) + (YY - y) * math.cos(a)
    d = np.sqrt(np.abs(u) / r) + np.sqrt(np.abs(v) / r)
    for share, tone in zip((1, 0.8, 0.52), tones):
        c.put(d < math.sqrt(share), tone)


def plume(x0, y0, angle, bend, size=1.0, lit=0, gone=0.0):
    """A feather whose middle is at (x0, y0); `angle`: where its quill points; `bend`: how far its two ends hang."""
    c, n, long = Canvas(), 40, LONG * size
    # From the quill's point (k = 0) to the tip of the vane.
    pts, x, y = [], 0.0, 0.0
    for k in range(n + 1):
        a = angle + math.pi + bend * (k / n - 0.5) * 2
        pts.append((x, y, a))
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
    mx, my = pts[n // 2][0], pts[n // 2][1]
    pts = [(x - mx + x0, y - my + y0, a) for x, y, a in pts]
    wide = lambda t: (36 * math.sin(math.pi * min(1, max(0, (t - 0.17) / 0.86)) ** 0.8) ** 0.62 if t > 0.17 else 0) * size
    for row, tones in enumerate(((NIGHT, NIGHT, COAL), (NIGHT, COAL, SLATE), (SLATE, MAUVE, ASH))):
        for k in range(n - 1, 7, -1):
            x, y, a = pts[k]
            for s in (-1, 1):
                nx, ny = math.cos(a + s * 0.72), math.sin(a + s * 0.72)
                light = -(math.cos(a + s * math.pi / 2) * 0.6 + math.sin(a + s * math.pi / 2) * 0.8) > 0
                if row == 2 and (not light or k % 3 == 0):
                    continue
                w = wide(k / n) * (1, 0.76, 0.5)[row] * (1.12 if s > 0 else 0.84)  # one half is broader than the other
                if (k + (4 if s > 0 else 0)) % 11 in (3, 4):  # the vane is split here and there
                    w *= 0.5
                tongue(c, x, y, a + s * (0.74 if k < n - 4 else 0.4), w * 1.34 + 2, (6, 4.4, 2.3)[row] * (0.6 + 0.4 * size), -s * w * 0.16, tones if light else (NIGHT, NIGHT, COAL) if row else (WINE, NIGHT, NIGHT))
    tongue(c, *pts[n - 5][:2], pts[n - 3][2], 34 * size, 11 * size, 0, (NIGHT, COAL, SLATE))
    # Three marks on the vane, and pink on its edge.
    for k, r in ((16, 15), (24, 18), (32, 13)):
        x, y, a = pts[k]
        star(c, x, y, r * size * (1.22 if lit else 1), a, (MAGENTA, PINK, WHITE) if lit else (WINE, MAGENTA, PINK))
    for k in range(8, n - 2):  # the shaft
        near_line(c, *pts[k][:2], *pts[k + 1][:2], max(0.9, 2.6 * size * (1 - 0.6 * k / n)), PINK if lit else MAGENTA)
    for k in range(9, n - 6):
        near_line(c, *pts[k][:2], *pts[k + 1][:2], 0.8, WHITE if lit else PINK if k % 5 < 3 else ROSE)
    for grow, tone in ((0, WINE), (0.62, PINK if lit else MAGENTA), (0.26, WHITE if lit else ROSE)):  # the quill: a point of its own
        share = 1 - grow
        p = []
        for s in (-1, 1):
            side = [(pts[k][0] - math.sin(pts[k][2]) * s * (1.4 + 7.4 * min(1, k / 5) * (1 - max(0, k - 6) / 8)) * size * share, pts[k][1] + math.cos(pts[k][2]) * s * (1.4 + 7.4 * min(1, k / 5) * (1 - max(0, k - 6) / 8)) * size * share) for k in range(0, 13)]
            p += side if s < 0 else side[::-1]
        c.poly(p, tone)
    for s in (-1, 1):  # down at the foot of the vane
        for k in (8, 10, 12):
            x, y, a = pts[k]
            tongue(c, x, y, a + s * 1.35, 21 * size, 5 * size, s * 8, (NIGHT, SLATE, MAUVE))
    if gone:
        c.on &= shards(gone, 18, 13)
    c.ink(INK)
    return c


def grow(i):
    return plume(OX, OY, math.radians(20 - 14 * i), 0.34, (0.3, 0.56, 0.82)[i])


def float_(i):
    u = i / 4 - 1  # -1 to 1: from one side of its swing to the other
    return plume(OX, OY, math.radians(4 + 34 * u), 0.42 - 0.16 * abs(u), 1, i % 4 == 2)


def turn(i):
    return plume(OX, OY, math.radians((30, 52, 74, 88)[i]), (0.3, 0.2, 0.1, 0.02)[i], 1, i > 1)


def lance(i):
    bend = (0, 0, 0, 0.09, -0.09, 0.06, 0.02, 0, 0, 0)[i]
    return plume(OX, OY - LONG / 2, math.pi / 2, bend, 1, i in (1, 2, 3, 4), max(0, i - 4) * 0.165)


def mark(i):
    c = Canvas()
    r, flat = (52, 92, 104, 98)[i], 0.44
    x, y = XX - OX, (YY - OY) / flat
    d = np.sqrt(np.abs(x) / r) + np.sqrt(np.abs(y) / r)
    far = np.hypot(x, y)
    for share, tone in ((1, WINE), (0.84, MAGENTA), (0.56, PINK if i % 2 else MAGENTA)):
        c.put(d < math.sqrt(share), tone)
    a = np.arctan2(y, x)
    if i:
        c.put((np.abs(far - r * 0.62) < 7) & (np.abs(np.sin(2 * a)) > 0.5), WINE)
        c.put((np.abs(far - r * 0.62) < 3.6) & (np.abs(np.sin(2 * a)) > 0.56), PINK)
        c.put((np.abs(x) + np.abs(y) < 15), INK)
        c.put((np.abs(x) + np.abs(y) < 9), ROSE)
    c.ink(INK)
    return c


def crack(i):
    c = Canvas()
    out, w = (0.5, 0.9, 1, 1, 1, 1, 0.96, 0.9)[i], (6, 8.4, 8.6, 8, 7, 5.4, 3.8, 2.2)[i]
    tones = (INK, MAGENTA, PINK, WHITE) if i < 3 else (INK, MAGENTA, PINK, ROSE) if i < 5 else (INK, WINE, MAGENTA, MAGENTA)
    rng = random.Random(4)
    lines = []
    for k in range(9):
        a = k / 9 * math.tau + rng.uniform(-0.2, 0.2)
        long = rng.uniform(70, 124) * out
        pts = [(OX, OY)]
        for q in range(1, 6):
            b = a + rng.uniform(-0.3, 0.3)
            pts.append((OX + math.cos(b) * long * q / 5, OY + math.sin(b) * long * q / 5 * 0.44))
        lines.append((pts, 1))
        x, y = pts[3]
        b = a + rng.choice((-0.8, 0.8))
        lines.append(([(x, y), (x + math.cos(b) * 16 * out, y + math.sin(b) * 8 * out), (x + math.cos(b) * 34 * out, y + math.sin(b) * 14 * out)], 0.6))
    for share, tone in zip((1, 0.62, 0.36, 0.16), tones):
        for pts, thick in lines:
            for q in range(len(pts) - 1):
                r = w * share * thick * (1 - q / len(pts))
                if r > 0.5:
                    near_line(c, *pts[q], *pts[q + 1], r, tone)
    if i < 6:  # slabs of the floor stand up round the hole
        for k in range(8):
            a = k / 8 * math.tau + 0.35
            x, y, h = OX + math.cos(a) * 26, OY + math.sin(a) * 12, (8, 16, 18, 17, 15, 11)[i] * (1 if k % 2 else 0.7)
            c.poly([(x - 9, y + 4), (x - 4 + math.cos(a) * 9, y - h), (x + 6 + math.cos(a) * 9, y - h + 4), (x + 9, y + 5)], NIGHT)
            c.poly([(x - 6, y + 2), (x - 3 + math.cos(a) * 9, y - h + 2), (x + 1 + math.cos(a) * 8, y - h + 4), (x, y + 3)], SLATE if k % 2 else COAL)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (66, 88, 88, 98, 106, 112)[i]
    for k in range(17):
        a = k / 17 * math.tau + rng.uniform(-0.16, 0.16)
        start = r * (0.12 if i < 2 else 0.54 + 0.08 * i)
        long = r * rng.choice((0.42, 0.6, 0.84, 1.02)) * (1 if i < 3 else 0.86 - 0.12 * (i - 3))
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9, a, min(long, 206 - start), (15, 14, 12, 9, 6, 4)[i], 12 * (1 if k % 2 else -1), (MAGENTA, NIGHT, COAL) if k % 3 else (WINE, PINK, WHITE))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((0.7, MAGENTA), (0.56, PINK), (0.38, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / 0.9) < r * share * (0.74 + 0.42 * np.abs(np.sin(a * 4 + 0.4)) ** 3), tone)
    c.ink(INK)
    return c


def small(i):
    c, a = Canvas(), i * math.pi / 3 + 0.4
    w = (6.5, 5, 3, 6, 6.5, 4)[i]
    x, y = OX - math.cos(a) * 14, OY - math.sin(a) * 14
    tongue(c, x, y, a, 30, w, 4, (NIGHT, COAL, SLATE))
    near_line(c, x - math.cos(a) * 5, y - math.sin(a) * 5, x + math.cos(a) * 20, y + math.sin(a) * 20, 0.9, PINK)
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (8, 11, 7, 4)[i]
    star(c, OX, OY, r, 0, (MAGENTA, PINK, WHITE))
    c.put(np.hypot(XX - OX, YY - OY) < r * 0.24, WHITE)
    c.ink(WINE)
    return c


def main():
    counts = {'grow': (grow, 3), 'float': (float_, 9), 'turn': (turn, 4), 'lance': (lance, 10), 'mark': (mark, 4), 'crack': (crack, 8), 'burst': (burst, 6), 'small': (small, 6), 'glint': (glint, 4)}
    bake('black-plume', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
