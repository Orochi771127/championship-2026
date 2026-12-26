"""Bakes the ears and the whirlwind of the cloud-ear beast's special (GR21, move 94) into the pixel part pack `cloud-twister`.

    python scripts/vfx/specials/bake_cloud_twister.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ear               one of the beast's own ears as tall as a house, standing on its cloud, the inner side to the right: comes up
                    (3), sways (2), leans back (1), claps over to the right (2), goes to pieces (3); 11
  clap              the air they clap out between them (4)
  twister-back      a whirlwind of cloud, the far side: curls up (3), turns (4), springs apart (4); 11
  twister-front     the near side: thin bands with room between them; the same 11
  burst             the blow: hooks of wind that fly out all round (6)
  puff              a little cloud: whole (3), melts (2); 5
  wisp              curls of wind, blue and gold (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, STEEL, SHADE, MIST, MILK, WHITE = rgb('1c2646', '5c86c4', '92b8ea', 'c6dcf8', 'f6f2f0', 'ffffff')
DEEP, BLUE, SKY, BRONZE, GOLD, SUN = rgb('1b539c', '2f92dc', '74c8f6', 'b87820', 'f2b234', 'ffde7a')


def cloud(c, puffs, tones=((1, 0, STEEL), (0.9, 0.1, SHADE), (0.76, 0.22, MIST), (0.56, 0.36, MILK), (0.26, 0.5, WHITE))):
    """Round heaps, tone by tone over the whole cloud, so that it is one body with light from the upper left."""
    for share, off, tone in tones:
        for x, y, r in puffs:
            if r * share > 0.8:
                c.dot(x - r * off * 0.7, y - r * off, r * share + 1, lambda X, Y: np.hypot(X - x + r * off * 0.7, Y - y + r * off) <= r * share, tone)


def ear(i):
    c, n = Canvas(), 30
    size = (0.3, 0.64, 0.92, 1, 1, 1, 1, 1, 1, 1, 1)[i]
    lean, bend = (-0.3, -0.34, -0.34, -0.32, -0.38, -0.5, 0.0, 0.1, 0.1, 0.1, 0.1)[i], (0.5, 0.66, 0.8, 0.86, 0.72, 0.1, 0.9, 1.1, 1.1, 1.1, 1.1)[i]
    pts, x, y = [], OX, OY - 6
    for k in range(n + 1):
        a = -math.pi / 2 + lean + bend * (k / n) ** 1.4
        pts.append((x, y, a))
        x, y = x + math.cos(a) * 182 * size / n, y + math.sin(a) * 182 * size / n
    wide = lambda t: (13 + 37 * math.sin(math.pi * min(1, t * 0.76)) ** 2) * max(0, 1 - max(0, (t - 0.66) / 0.34) ** 1.9) ** 0.62 * size
    def band(t0, t1, share, off, tone):
        left, right = [], []
        for k in range(int(t0 * n), int(t1 * n) + 1):
            x, y, a = pts[k]
            w, o = wide(k / n) * share, wide(k / n) * off
            nx, ny = -math.sin(a), math.cos(a)
            left.append((x + nx * (o - w), y + ny * (o - w)))
            right.append((x + nx * (o + w), y + ny * (o + w)))
        if len(left) > 1:
            c.poly(left + right[::-1], tone)
    # Its back is cloud, heap upon heap; the inner side blue, the tip gold.
    back = []
    for k in range(1, n - 5):
        x, y, a = pts[k]
        for s in (-1, 1):
            r = (8.5 + 3.4 * math.sin(k * 1.9 + s) + 3 * math.sin(k * 0.7)) * size * (1.15 if s < 0 else 0.8)
            back.append((x + math.sin(a) * -s * wide(k / n) * 0.9, y + math.cos(a) * s * wide(k / n) * 0.9, max(2, r)))
    cloud(c, back)
    band(0, 0.8, 0.86, 0, MILK)
    band(0.2, 1, 0.8, 0.06, DEEP)
    band(0.22, 0.98, 0.7, 0.02, BLUE)
    band(0.3, 0.8, 0.2, -0.36, SKY)
    band(0.74, 1, 0.96, 0, BRONZE)
    band(0.77, 0.985, 0.84, -0.03, GOLD)
    band(0.8, 0.95, 0.24, -0.42, SUN)
    for k in range(5):  # the gold runs down into the blue in points
        q, o = pts[int(n * 0.77)], (k - 2) * wide(0.76) * 0.4
        for w, tone in ((7, BRONZE), (4.6, GOLD)):
            tongue(c, q[0] - math.sin(q[2]) * o, q[1] + math.cos(q[2]) * o, q[2] + math.pi, 17 * size, w * size, 0, (tone,))
    # The ring on it, scalloped as on the beast.
    x, y, a = pts[int(n * 0.54)]
    r, b = np.hypot(XX - x, YY - y) / size, np.arctan2(YY - y, XX - x) - a
    edge = 21 + 2.2 * np.cos(b * 8)
    for reach, tone in ((edge + 3, DEEP), (edge, WHITE), (13.5 + 0 * b, BLUE), (9.4 + 0 * b, WHITE), (5.4 + 0 * b, DEEP)):
        c.put(r < reach, tone)
    for k in range(4):  # the end of the blue runs out in points on the white
        q = pts[int(n * 0.24)]
        o = (k - 1.5) * 9 * size
        nx, ny = -math.sin(q[2]), math.cos(q[2])
        tongue(c, q[0] + nx * o, q[1] + ny * o, q[2] + math.pi, 17 * size, 5 * size, 0, (BLUE, BLUE, SKY))
    # The cloud it stands on.
    rng = random.Random(3)
    puffs = [(OX + (k - 3) * 13 * size, OY - 2 - (9 - abs(k - 3) * 3) * size + 2 * math.sin(i * 1.6 + k), (17 - abs(k - 3) * 2 + rng.uniform(-1.5, 1.5)) * size) for k in range(7)]
    cloud(c, puffs)
    if i > 7:
        c.on &= shards((i - 7) * 0.24, 25, 6)
    c.ink(INK)
    return c


def clap(i):
    """Air pressed out upwards and to both sides, in curved blades, and little heaps of cloud between them."""
    c = Canvas()
    r = (44, 74, 94, 108)[i]
    for k in range(12):
        a = k / 12 * math.tau + 0.13
        start = r * (0.2, 0.42, 0.62, 0.8)[i]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start, a + 0.2, r * (0.86, 0.72, 0.5, 0.3)[i] * (1 if k % 2 else 0.7), (13, 12, 8, 4)[i], 12, (BLUE, SKY, WHITE) if k % 3 else (BRONZE, GOLD, SUN))
    if i < 3:
        cloud(c, [(OX + math.cos(k // 3 * 1.2566 + (k % 3 - 1) * 0.24) * r * 0.3 * (i + 0.6), OY + math.sin(k // 3 * 1.2566 + (k % 3 - 1) * 0.24) * r * 0.26 * (i + 0.6), (16, 15, 9)[i] * (1.2 if k % 3 == 1 else 0.8)) for k in range(15)])
    c.ink(INK)
    return c


def twister(i, near):
    c = Canvas()
    tall = (62, 108, 148, 158, 158, 158, 158, 154, 142, 126, 108)[i]
    phase = i / 4 if i < 7 else 0.5
    loose = (0, 0, 0, 0, 0, 0, 0, 0.2, 0.44, 0.66, 0.86)[i]
    thin = 1 - 0.78 * min(1, loose / 1.2)
    turns, step = 3.7, 54  # so many turns of the band, so many heaps in one turn
    puffs, lines = [], []
    for k in range(int(turns * step) + 1):
        u = k / step - phase % 1  # which turn, sinking into the next with the phase: the band climbs
        t = u / turns
        if t < 0 or t > 0.97:
            continue
        a = -(k / step) * math.tau
        if (math.sin(a) > 0.02) != bool(near):
            continue
        h, rx = tall * t, (30 + 74 * t ** 1.15) * (1 + loose) * (0.7 + 0.3 * min(1, tall / 158))
        sway = 9 * math.sin(t * 5 + i * math.pi / 2)
        x, y = OX + sway + math.cos(a) * rx, OY - 8 - h + math.sin(a) * rx * 0.27 - loose * 20 * t
        ends = min(1, t * 8 + 0.35) * min(1, (0.99 - t) * 7 + 0.3)
        # The near side is thin where the foe looks through.
        r = ((8.5 + 6 * t) * (0.6 + 0.4 * min(1, abs(t - 0.36) / 0.3) ** 2) if near else (15 + 9 * t)) * thin * ends * (0.94 + 0.13 * math.sin(k * 1.27) + 0.1 * math.sin(k * 0.61 + 1))
        if loose and (k // 4 * 7) % 11 < 1 + loose * 10:  # torn apart
            continue
        puffs.append((x, y, r))
        if k % 27 > 2:
            lines.append((k, x, y, r))
    cloud(c, puffs)
    for (k, x, y, r), (k1, x1, y1, r1) in zip(lines, lines[1:]):  # veins of blue and gold run in the band
        if k1 == k + 1 and not loose:
            tone = (GOLD if (k // 27) % 4 == 1 else BLUE) if (k + i * 7) % 27 < 15 else None
            if tone is not None:
                near_line(c, x, y + r * 0.42, x1, y1 + r1 * 0.42, max(1, r * 0.17), tone)
    c.ink(INK)
    return c


def twister_back(i):
    return twister(i, 0)


def twister_front(i):
    return twister(i, 1)


def burst(i):
    c, rng = Canvas(), random.Random(14)
    r = (64, 88, 90, 100, 107, 112)[i]
    for k in range(14):  # hooks of wind, all turning the same way
        a = k / 14 * math.tau + rng.uniform(-0.12, 0.12) + 0.09 * i
        start = r * (0.16 if i < 2 else 0.5 + 0.075 * i)
        long = r * rng.choice((0.5, 0.7, 0.92)) * (1 if i < 3 else 0.86 - 0.1 * (i - 3))
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9, a + 0.5, long, (15, 15, 12, 9, 6, 3.6)[i], -long * 0.34, (DEEP, SKY, WHITE) if k % 3 else (BRONZE, GOLD, SUN))
    if i < 2:
        cloud(c, [(OX + math.cos(k * 0.483) * r * (0.4 + 0.07 * math.sin(k * 2.1)), OY + math.sin(k * 0.483) * r * 0.36, r * (0.24 + 0.06 * math.sin(k * 1.7))) for k in range(13)] + [(OX, OY, r * 0.42)])
    c.ink(INK)
    return c


def puff(i):
    c = Canvas()
    if i < 3:
        cloud(c, [(OX - 13, OY + 3, 10), (OX + 1 + i, OY - 4, 14), (OX + 15, OY + 3, 9.5), (OX + 1, OY + 6, 10)])
        if i == 1:
            near_line(c, OX - 14, OY + 8, OX + 10, OY + 9, 1.4, BLUE)
    else:
        s = (0, 0, 0, 0.7, 0.4)[i]
        cloud(c, [(OX - 15, OY + 2, 9 * s), (OX, OY - 7, 11 * s), (OX + 15, OY + 1, 8 * s)])
    c.ink(INK)
    return c


def wisp(i):
    c = Canvas()
    long = (18, 27, 24, 13)[i]
    tongue(c, OX - long / 2, OY + 3, -0.15, long, (5, 5, 4, 2.6)[i], -12, (DEEP, SKY, WHITE) if i % 2 else (BRONZE, GOLD, SUN))
    c.ink(INK)
    return c


def main():
    counts = {'ear': (ear, 11), 'clap': (clap, 4), 'twister-back': (twister_back, 11), 'twister-front': (twister_front, 11), 'burst': (burst, 6), 'puff': (puff, 5), 'wisp': (wisp, 4)}
    bake('cloud-twister', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
