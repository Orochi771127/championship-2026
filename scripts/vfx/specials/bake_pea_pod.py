"""Bakes the pea pod of the leaf-horn caterpillar's special (GR13, move 86) into the pixel part pack `pea-pod`.

    python scripts/vfx/specials/bake_pea_pod.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pod               a pod half as tall again as its master, bent to the right like its horn, foot at the pivot: a sprout (2),
                    swells (3), shut (1), opens (3), open (1), breaks (5); 15. Where its peas lie: SLOTS below.
  pea, boss         an electric pea and the great one (4 flickers each)
  pop               a small hit (5)
  net               lightning round the foe (6, the last two thin)
  burst             the blow: leaves and forks of lightning from a round hole (7)
  leaf, spark       leaves and sparks (6 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, PINE, FERN, LEAF, LIME, PALE = rgb('12201a', '1f4a2c', '33752f', '5fa63a', 'a3d84c', 'dcf28a')
OCHRE, SUN, LEMON, WHITE = rgb('b8961e', 'f2dc3c', 'fff48c', 'fffff0')
MOSS, DEEP = rgb('2a5a34', '17342a')
PLUM, PINK, BLUSH = rgb('a83a5e', 'ee7c98', 'ffc0c8')
CREAM = rgb('f4ead0')[0]

LONG = 186
SLOTS = (0.28, 0.4, 0.525, 0.65, 0.76)  # along the pod, from its foot


def spine(long, bend=1.0, n=60):
    """The middle line: leans back a little, then over to the right; the tip hooks."""
    pts, x, y = [], OX - 6.0, OY - 4.0
    for k in range(n + 1):
        q = k / n
        a = -math.pi / 2 - 0.3 + bend * (0.55 * q + 0.95 * q ** 4)
        pts.append((x, y, a, q))
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
    return pts


def strip(c, pts, lo, hi, tone, q0=0.0, q1=1.0):
    """What lies between lo(q) and hi(q) across the middle line (to the right of it is more)."""
    left, right = [], []
    for x, y, a, q in pts:
        if q0 <= q <= q1:
            nx, ny = -math.sin(a), math.cos(a)
            left.append((x + nx * lo(q), y + ny * lo(q)))
            right.append((x + nx * hi(q), y + ny * hi(q)))
    c.poly(left + right[::-1], tone)


def blade(c, x, y, angle, long, wide, curl, tones=(PINE, FERN, LEAF), rib=LIME):
    """A leaf with its rib."""
    tongue(c, x, y, angle, long, wide, curl, tones)
    p = None
    for k in range(9):
        q = 0.08 + 0.74 * k / 8
        at = (x + math.cos(angle) * long * q - math.sin(angle) * curl * q * q, y + math.sin(angle) * long * q + math.cos(angle) * curl * q * q)
        if p:
            near_line(c, *p, *at, 0.9, rib)
        p = at


def pod(i):
    c = Canvas()
    long = (0.2, 0.36, 0.6, 0.84, 1.05)[i] * LONG if i < 5 else LONG
    fat = (0.2, 0.3, 0.62, 0.84, 0.96)[i] if i < 5 else 1
    gape = 0 if i < 6 else (0.34, 0.72, 1, 1)[min(i - 6, 3)]
    pts = spine(long, (0.5, 0.7, 0.9, 1, 1.04)[i] if i < 5 else 1)
    bump = lambda q: 1.6 * math.cos((q - SLOTS[2]) * math.tau / 0.12) * (0.2 < q < 0.84)
    w = lambda q: fat * (39 * max(0, math.sin(math.pi * min(1, q * 1.02 + 0.02) ** 0.86)) ** 0.72 * (1 - 0.18 * q) + bump(q)) + 2.4 * (1 - q)
    # Leaves at its foot, behind it.
    if i > 0:
        g = min(1, 0.3 + i * 0.18)
        blade(c, OX - 6, OY + 2, -math.pi + 0.35, 58 * g, 14 * g, 16)
        blade(c, OX - 6, OY + 2, -0.42, 60 * g, 14 * g, -14)
        blade(c, OX - 8, OY, -math.pi + 0.95, 44 * g, 12 * g, 8, (PINE, MOSS, FERN), LEAF)
        blade(c, OX - 4, OY, -0.98, 42 * g, 11 * g, -8, (PINE, MOSS, FERN), LEAF)
    # The shell, light from the upper left.
    strip(c, pts, lambda q: -w(q), lambda q: w(q), PINE)
    strip(c, pts, lambda q: -w(q) * 0.93, lambda q: w(q) * 0.74, FERN, 0.02, 0.97)
    strip(c, pts, lambda q: -w(q) * 0.84, lambda q: w(q) * 0.2, LEAF, 0.06, 0.94)
    strip(c, pts, lambda q: -w(q) * 0.74, lambda q: -w(q) * 0.42, LIME, 0.14, 0.88)
    strip(c, pts, lambda q: -w(q) * 0.7, lambda q: -w(q) * 0.55, PALE, 0.3, 0.6)
    # The tip is yellow like its horn.
    strip(c, pts, lambda q: -w(q), lambda q: w(q), OCHRE, 0.85)
    strip(c, pts, lambda q: -w(q) * 0.94, lambda q: w(q) * 0.5, SUN, 0.865, 0.99)
    strip(c, pts, lambda q: -w(q) * 0.7, lambda q: -w(q) * 0.1, LEMON, 0.88, 0.96)
    if i > 1:  # the seam, or the open mouth of the pod
        off = lambda q: w(q) * 0.2
        if not gape:
            strip(c, pts, lambda q: off(q) - 1.6, lambda q: off(q) + 1.6, PINE, 0.08, 0.88)
            strip(c, pts, lambda q: off(q) - 3.6, lambda q: off(q) - 1.6, LIME, 0.12, 0.84)
        else:
            lens = lambda q, more=0: max(0, math.sin(math.pi * min(1, max(0, (q - 0.13) / 0.74)))) ** 0.55 * 25 * gape + more * (0.12 < q < 0.88)
            strip(c, pts, lambda q: off(q) - lens(q, 5), lambda q: off(q) + lens(q, 5), PINE, 0.1, 0.9)
            strip(c, pts, lambda q: off(q) - lens(q, 4), lambda q: off(q) + lens(q, 3.4), LIME, 0.115, 0.885)
            strip(c, pts, lambda q: off(q) - lens(q, 4), lambda q: off(q) - lens(q, 1.6), PALE, 0.16, 0.84)
            strip(c, pts, lambda q: off(q) - lens(q), lambda q: off(q) + lens(q), DEEP, 0.13, 0.87)
            strip(c, pts, lambda q: off(q) - lens(q) * 0.5, lambda q: off(q) + lens(q) * 0.94, MOSS, 0.17, 0.84)
            for s in SLOTS:  # a hollow for each pea
                x, y, a, q = min(pts, key=lambda p: abs(p[3] - s))
                x, y = x - math.sin(a) * off(q), y + math.cos(a) * off(q)
                if gape > 0.5:
                    disc(c, x, y, 13.5 * gape, ((1, DEEP),))
    # The calyx: green points and a pink bud, as it wears them.
    if i > 2:
        g = min(1, 0.5 + (i - 2) * 0.2)
        x, y, a, q = pts[4]
        for lean, long_, tones in ((-0.95, 34, (PINE, FERN, LEAF)), (0.95, 34, (PINE, FERN, LEAF)), (-0.42, 40, (FERN, LEAF, LIME)), (0.42, 38, (PINE, FERN, LEAF))):
            tongue(c, x, y + 9, a + lean, long_ * g, 9 * g, -lean * 6, tones)
        for lean, tones in ((-0.62, (PLUM, PINK)), (0.62, (PLUM, PINK)), (0, (PLUM, PINK, BLUSH))):
            tongue(c, x + 1, y + 13, -math.pi / 2 + lean, 25 * g, 8 * g, 0, tones)
    # A tendril that curls from its foot.
    if i > 3:
        for r, tone in ((2.8, FERN), (1.4, LIME)):
            p = None
            for k in range(22):
                q = k / 21
                b, d = 2.6 - q * 6.6, 17 * (1 - q * 0.8)
                at = (OX + 50 + math.cos(b) * d, OY - 26 + math.sin(b) * d) if k else (OX + 6, OY - 6)
                if p:
                    near_line(c, *p, *at, r, tone)
                p = at
    # Torn earth.
    for k in range(7):
        u = (k / 6 - 0.5) * 2
        disc(c, OX - 4 + u * 30, OY + 5 - 3 * abs(u), 7 - 2 * abs(u), ((1, rgb('4a3226')[0]), (0.6, rgb('7a5638')[0])), 0.7)
    if i > 9:
        c.on &= shards((i - 9) * 0.19, 24, 6)
    c.ink(INK)
    return c


def jag(c, x0, y0, x1, y1, seed, w, tones=(OCHRE, SUN, WHITE), n=5, throw=0.2):
    """A bolt from one point to the other, pointed at its end."""
    rng, dx, dy = random.Random(seed), x1 - x0, y1 - y0
    pts = [(x0, y0)]
    for k in range(1, n):
        q, off = k / n, (1 if (k + seed) % 2 else -1) * rng.uniform(0.5, 1) * throw
        pts.append((x0 + dx * q - dy * off, y0 + dy * q + dx * off))
    pts.append((x1, y1))
    far = math.hypot(dx, dy) or 1
    nx, ny = -dy / far, dx / far
    for share, tone in zip((1.25, 0.72, 0.32), tones):  # cut square to its way, so that its corners are sharp
        for k in range(n):
            r0, r1 = (max(0.5, w * share * (1 - 0.8 * j / n)) for j in (k, k + 1))
            (ax, ay), (bx, by) = pts[k], pts[k + 1]
            c.poly([(ax + nx * r0, ay + ny * r0), (bx + nx * r1, by + ny * r1), (bx - nx * r1, by - ny * r1), (ax - nx * r0, ay - ny * r0)], tone)
            near_line(c, *pts[k], *pts[k + 1], r1 * 0.7, tone)


def ball(i, r, forks, cap):
    c = Canvas()
    for k in range(forks):  # little bolts that leap from it
        a = k * math.tau / forks + i * 1.9
        long = r * (1.75 if (k + i) % 2 else 1.45)
        jag(c, OX + math.cos(a) * r * 0.8, OY + math.sin(a) * r * 0.8, OX + math.cos(a + 0.3) * long, OY + math.sin(a + 0.3) * long, k + i * 7, r * 0.2, (OCHRE, LEMON, WHITE), 3, 0.3)
    disc(c, OX, OY, r, ((1, PINE), (0.93, FERN)))
    disc(c, OX - r * 0.07, OY - r * 0.07, r * 0.84, ((1, LEAF),))
    disc(c, OX - r * 0.14, OY - r * 0.14, r * 0.66, ((1, LIME), (0.72, LEMON if i % 2 else PALE)))
    disc(c, OX - r * 0.36, OY - r * 0.38, r * 0.24, ((1, WHITE),))
    # A bolt that runs across it.
    a = i * 1.25 + 0.5
    jag(c, OX + math.cos(a) * r * 0.86, OY + math.sin(a) * r * 0.86, OX - math.cos(a) * r * 0.8, OY - math.sin(a) * r * 0.8, i + 3, r * 0.15, (SUN, WHITE, WHITE), 4, 0.24)
    if cap:
        for lean in (-0.9, 0.9, 0):
            tongue(c, OX + 2, OY - r + 4, -math.pi / 2 + lean, 20, 6, lean * 6, (PINE, LEAF, LIME) if lean else (OCHRE, SUN, LEMON))
    c.ink(INK)
    return c


def pea(i):
    return ball(i, 12, 4, False)


def boss(i):
    return ball(i, 22, 7, True)


def pop(i):
    c, r = Canvas(), (16, 26, 34, 40, 44)[i]
    for k in range(8):
        a = k * math.tau / 8 + 0.2
        start = r * (0.1, 0.36, 0.56, 0.7, 0.8)[i]
        if k % 2:
            jag(c, OX + math.cos(a) * start, OY + math.sin(a) * start, OX + math.cos(a) * r * 1.2, OY + math.sin(a) * r * 1.2, k + i, (5, 5, 4, 3, 1.8)[i], n=4)
        else:
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start, a, r * 0.62, (7, 7, 6, 4, 2.4)[i], 3, (FERN, LIME, PALE))
    if i == 0:
        disc(c, OX, OY, 12, ((1, SUN), (0.7, WHITE)))
    c.ink(INK)
    return c


def net(i):
    c, w = Canvas(), (4.6, 4.2, 4.8, 4.2, 2.8, 1.7)[i]
    for n in range(5):
        a = n * math.tau / 5 + i * 0.83
        p = None
        for k in range(8):
            b, r = a + k * 0.15, (1.0 if (k + n + i) % 2 else 1.2) + 0.05 * math.sin(k * 3 + n)
            at = (OX + math.cos(b) * 50 * r, OY + math.sin(b) * 52 * r)
            if p:
                for share, tone in ((1, FERN), (0.68, SUN), (0.32, WHITE)):
                    near_line(c, *p, *at, max(0.7, w * share * math.sin(math.pi * (k + 0.5) / 8.4)), tone)
            p = at
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (36, 62, 78, 90, 100, 108, 114)[i]
    for k in range(14):  # leaves below, bolts over them
        a = k / 14 * math.tau + 0.12
        start = r * (0.2 if i < 2 else 0.54 + 0.06 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9, a, r * rng.uniform(0.5, 0.74) * (1 if i < 5 else 0.6), (15, 16, 15, 13, 10, 7, 4)[i], 9 * (1 if k % 2 else -1), (PINE, LEAF, LIME) if i < 5 else (PINE, FERN, LEAF))
    for k in range(9):
        a = k / 9 * math.tau + 0.3 + i * 0.1
        start = r * (0.2 if i < 2 else 0.5 + 0.05 * i)
        jag(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9, OX + math.cos(a) * r * 1.34, OY + math.sin(a) * r * 1.2, k * 3 + i, (9, 10, 9, 8, 6, 4, 2.4)[i], n=5, throw=0.17)
    if i < 2:
        disc(c, OX, OY, r * 0.76, ((1, LIME), (0.84, SUN), (0.66, LEMON), (0.46, WHITE)))
    c.ink(INK)
    return c


def leaf(i):
    c = Canvas()
    a, w = i * 1.05, (7, 5, 2.4, 5, 7, 3)[i]
    tongue(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a, 24, w, 2, (FERN, LEAF, LIME) if i % 3 else (PLUM, PINK, BLUSH))
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (13, 11, 8.6, 6)[i]
    a = i * 0.7 + 0.4
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, i, r * 0.3, n=3, throw=0.3)
    c.ink(INK)
    return c


def main():
    pts = spine(LONG)
    wide = lambda q: 39 * math.sin(math.pi * min(1, q * 1.02 + 0.02) ** 0.86) ** 0.72 * (1 - 0.18 * q)
    print([(round(x - math.sin(a) * wide(q) * 0.2 - OX), round(y + math.cos(a) * wide(q) * 0.2 - OY)) for s in SLOTS for x, y, a, q in [min(pts, key=lambda p: abs(p[3] - s))]])
    counts = {'pod': (pod, 15), 'pea': (pea, 4), 'boss': (boss, 4), 'pop': (pop, 5), 'net': (net, 6), 'burst': (burst, 7), 'leaf': (leaf, 6), 'spark': (spark, 4)}
    bake('pea-pod', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
