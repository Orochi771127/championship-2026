"""Bakes the ring and the horn of the beetle's special (UL30, move 539) into the pixel part pack `thunder-horn`.

    python scripts/vfx/specials/bake_thunder_horn.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ring              a wrestlers' ring of clay with straw rope round it, seen from above: comes up (4), stands (1),
                    lit by thunder (2), goes to pieces (4); 11
  horn              the beetle's own horn, as high as a tower: breaks out of the ring (4),
                    stands (1), thunder runs over it (3), goes to pieces (5); 13
  cloud             a storm cloud turning on itself: gathers (3), rumbles (3), lets go (1), thins out (3); 10
  bolt              the thunderbolt from the cloud to the horn, thick for two pictures (6)
  arc               thunder that jumps off over the floor to both sides (6)
  clod, spark       clay and straw (4), sparks (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, MUD, CLAY, SAND, CREAM = rgb('171018', '7a4a2c', 'b87b48', 'dba972', 'fff1d2')
STRAW, HAY, ROPE = rgb('c99a3a', 'f0cf72', '8a6420')
FOREST, GREEN, MINT, GOLD, SUN, BRONZE = rgb('0b3f2c', '14774b', '4fc487', 'f0b53a', 'ffe28a', '9a6418')
STORM, CLOUD, MIST, BLUE, VOLT, WHITE = rgb('252a44', '454d74', '7a86b4', '4a7cff', 'ffe94a', 'ffffff')
FLAT = 0.46


def ring(i):
    c = Canvas()
    up = (0.3, 0.6, 0.86, 1)[min(i, 3)]
    R, deep = 112, 20 * up
    y0 = OY - 6 * up
    x = XX - OX
    top, low = np.hypot(x, (YY - y0) / FLAT), np.hypot(x, (YY - y0 - deep) / FLAT)
    side = ((low <= R + 6) & (YY > y0)) & (top > R)
    c.put(side, MUD)
    c.put(side & (np.sin(x * 0.22) > 0.7), CLAY)
    c.put(side & (low > R + 2), INK)
    c.put(top <= R, CLAY)
    c.put(top <= R - 4, SAND)
    c.put((top <= R - 18) & (np.sin(x * 0.09 + YY * 0.3) > 0.86), CLAY)
    lit = i in (5, 6)
    # Rope of straw, twist by twist.
    a = np.arctan2((YY - y0) / FLAT, x)
    rope = np.abs(top - 88) < 8
    c.put(rope, ROPE)
    c.put(rope & (np.sin(a * 34 + (top - 88) * 0.32) > -0.35), STRAW)
    c.put(rope & (np.sin(a * 34 + (top - 88) * 0.32) > 0.45) & (top < 91), HAY)
    for k in range(4):  # white tassels at the four corners
        b = k * math.pi / 2 + math.pi / 4
        px, py = OX + math.cos(b) * 88, y0 + math.sin(b) * 88 * FLAT
        c.poly([(px - 8, py - 6), (px + 8, py - 6), (px + 10, py + 7), (px - 10, py + 7)], CREAM)
        for q in (-5, 0, 5):
            near_line(c, px + q, py - 2, px + q * 1.2, py + 6, 0.8, SAND)
    for s in (-1, 1):  # the two lines they start from
        c.poly([(OX + s * 30 - 5, y0 - 9), (OX + s * 30 + 5, y0 - 9), (OX + s * 32 + 5, y0 + 10), (OX + s * 32 - 5, y0 + 10)], CREAM)
    if lit:
        for k in range(6):
            b, px, py = k * math.pi / 3 + i, OX, y0
            for q in range(1, 6):
                nx, ny = OX + math.cos(b) * q * 21 + (8 if q % 2 else -8), y0 + (math.sin(b) * q * 21 + (6 if q % 2 else -6)) * FLAT
                near_line(c, px, py, nx, ny, 2.6, VOLT)
                near_line(c, px, py, nx, ny, 1, WHITE)
                px, py = nx, ny
    if i > 6:
        c.on &= shards((i - 6) * 0.23, 24, 2)
    c.ink(INK)
    return c


def horn(i):
    """The beetle's own horn, as high as a tower: broad at the foot, bent like a sabre, a barb on its back. Pivot = its foot."""
    c = Canvas()
    long, lit, n = (0.24, 0.55, 0.85, 1)[min(i, 3)], 5 <= i < 8, 30
    path = [(OX - 6 + 58 * math.sin(math.pi * t * 0.92) - 74 * t ** 3, OY + 10 - 202 * t) for t in (k / n for k in range(n + 1))]
    wide = [27 * (1 - t) ** 0.62 + 1.4 for t in (k / n for k in range(n + 1))]
    bx, by = path[17]
    barb = [(bx + 2, by + 22), (bx + 40, by - 30), (bx + 4, by - 12)]
    for grow, tone in ((3, BRONZE), (0, GOLD)):
        c.poly([(barb[0][0], barb[0][1] + grow), (barb[1][0] + grow, barb[1][1] - grow * 1.4), (barb[2][0], barb[2][1] - grow)], tone)
        for k in range(n):
            near_line(c, *path[k], *path[k + 1], wide[k] + grow, tone)
    c.poly([(bx + 6, by + 12), (bx + 33, by - 21), (bx + 6, by - 7)], GREEN)
    for share, off, tone in ((0.72, 0, FOREST), (0.54, -0.1, GREEN), (0.12, -0.42, MINT)):
        for k in range(1, n - 3):
            near_line(c, path[k][0] + wide[k] * off, path[k][1], path[k + 1][0] + wide[k + 1] * off, path[k + 1][1], max(0.8, wide[k] * share), tone)
    for k in (4, 9, 14):  # growth rings
        (x, y), w = path[k], wide[k]
        for q in range(-10, 11):
            u = q / 10
            c.dot(x + u * w, y + 5 * (1 - u * u), 3, lambda X, Y: np.hypot(X - x - u * w, Y - y - 5 * (1 - u * u)) <= 2.2, SUN if u < 0.1 else GOLD)
    if i < 3:
        moved = round(200 * (1 - long))
        c.on, c.rgb = np.roll(c.on, moved, 0), np.roll(c.rgb, moved, 0)
        c.on[:moved] = False
    c.on &= YY <= OY + 6
    if i < 8:  # clay it pushes aside
        for k in range(9):
            u = (k - 4) / 4
            tongue(c, OX + u * 34, OY + 9, -math.pi / 2 + u * 0.9, 22 + 9 * ((k * 5) % 3), 8, 0, (MUD, CLAY, SAND))
    if lit:
        rng = random.Random(i)
        pts = [path[k] for k in range(n, 2, -3)]
        pts = [(x + (rng.uniform(5, 12) * (1 if q % 2 else -1) if q else 0), y) for q, (x, y) in enumerate(pts)]
        for w, tone in ((3.4, VOLT), (1.3, WHITE)):
            for q in range(len(pts) - 1):
                near_line(c, *pts[q], *pts[q + 1], w, tone)
    if i > 7:
        c.on &= shards((i - 7) * 0.19, 21, 6)
    c.ink(INK)
    return c


PUFFS = ((-74, 4, 25), (-46, -14, 31), (-12, -22, 36), (26, -17, 33), (58, -6, 28), (80, 6, 20), (-26, 10, 29), (12, 13, 31), (46, 11, 25), (-58, 13, 20))


def cloud(i):
    c = Canvas()
    size = (0.4, 0.74, 0.95, 1, 1, 1, 1.05, 0.95, 0.78, 0.5)[i]
    puffs = [(OX + x * size + 3 * math.sin(i * 1.7 + n), OY + y * size, r * size * (1 + 0.05 * math.sin(i * 2 + n * 1.3))) for n, (x, y, r) in enumerate(PUFFS)]
    hot = i in (4, 6)
    for dx, dy, share, tone in ((0, 0, 1, STORM), (-3, -5, 0.84, CLOUD), (-6, -10, 0.56, MIST)):
        for x, y, r in puffs:
            disc(c, x + dx * size, y + dy * size, r, ((share, tone),))
    if hot:  # a flash runs through it
        pts = [(OX - 82, OY + 2), (OX - 50, OY - 12), (OX - 26, OY + 8), (OX + 6, OY - 8), (OX + 30, OY + 12), (OX + 62, OY - 4), (OX + 84, OY + 6)]
        for w, tone in ((7, BLUE), (4, VOLT), (1.6, WHITE)):
            for q in range(6):
                near_line(c, *pts[q], *pts[q + 1], w, tone)
    if i > 6:
        c.on &= shards((i - 6) * 0.24, 24, 9)
    c.ink(INK)
    return c


def bolt(i):
    """From the cloud (108 above) down to the pivot."""
    c = Canvas()
    w = (11, 13, 7, 4.4, 2.6, 1.2)[i]
    rng = random.Random(3 + i // 2)
    pts = [(OX + (0 if k in (0, 5) else rng.uniform(13, 21) * (1 if k % 2 else -1)), OY - 108 + k * 21.6) for k in range(6)]
    for share, tone in ((1.4, BLUE), (1, VOLT), (0.46, WHITE)):
        for k in range(5):
            near_line(c, *pts[k], *pts[k + 1], w * share * (1.1 - 0.1 * k), tone)
        for k in (1, 3):  # side branches
            s = 1 if k == 1 else -1
            near_line(c, *pts[k], pts[k][0] + s * 26, pts[k][1] + 20, w * share * 0.42, tone)
            near_line(c, pts[k][0] + s * 26, pts[k][1] + 20, pts[k][0] + s * 22, pts[k][1] + 38, w * share * 0.26, tone)
    return c


def arc(i):
    c = Canvas()
    out, w = (34, 62, 84, 98, 108, 114)[i], (6, 5.4, 4.4, 3.2, 2, 1.1)[i]
    rng = random.Random(i)
    lines = []
    for s in (-1, 1):
        for lift in (-0.5, 0.35):
            lines.append([(OX + s * out * (0.4 + 0.12 * k), OY + lift * (8 + 9 * k) + (rng.uniform(5, 11) * (1 if k % 2 else -1) if k else 0)) for k in range(6)])
    for share, tone in ((1.3, BLUE), (0.9, VOLT), (0.4, WHITE)):
        for line in lines:
            for k in range(5):
                near_line(c, *line[k], *line[k + 1], w * share * (1 - 0.13 * k), tone)
    return c


def clod(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    if i % 2:
        near_line(c, *p(-11, 0), *p(11, 2), 2.6, STRAW)
        near_line(c, *p(-10, -1), *p(9, 0), 1.1, HAY)
    else:
        c.poly([p(-9, -4), p(3, -8), p(10, 1), p(2, 8), p(-7, 5)], CLAY)
        c.poly([p(-9, -4), p(3, -8), p(7, -2), p(-4, 0)], SAND)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (5, 7, 5, 2.6)[i]
    a = i * 0.7
    for k in range(2):
        b = a + k * math.pi / 2
        near_line(c, OX - math.cos(b) * r, OY - math.sin(b) * r, OX + math.cos(b) * r, OY + math.sin(b) * r, 1.6, VOLT)
    c.put(np.hypot(XX - OX, YY - OY) <= r * 0.36, WHITE)
    return c


def main():
    counts = {'ring': (ring, 11), 'horn': (horn, 13), 'cloud': (cloud, 10), 'bolt': (bolt, 6), 'arc': (arc, 6), 'clod': (clod, 4), 'spark': (spark, 4)}
    bake('thunder-horn', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
