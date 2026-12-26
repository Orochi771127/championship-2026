"""Bakes the chasm of the abyss-core dragon's special (MA29, move 284) into the pixel part pack `abyss-rift`.

    python scripts/vfx/specials/bake_abyss_rift.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  rift       the floor torn open, broken plates standing up along its rim, a last stump of rock in the middle for the foe:
             opens (5), the light in it breathes (4), white hot (2), it closes (4); 15
  pillar     violet fire out of the depth with a cyan heart, the pivot is 130 above its foot: shoots up (3), stands (4), dies (4); 11
  lick       a small flame at the rim (5)
  burst      the blow: fire thrown outwards, hollow (7)
  slab, ember   what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, PIT, ROCK, STONE, SLATE, ASH, LILAC = rgb('140a20', '20103a', '33284e', '4e4072', '75639e', 'a792c6', 'dcc6ee')
DEEP, VIOLET, PURPLE, ORCHID, PALE, WHITE = rgb('3a1378', '6a22c4', '9c44f2', 'cd7aff', 'f0c4ff', 'ffffff')
TEAL, CYAN, FROST = rgb('1c8cc8', '3ce6ff', 'c4fbff')
FAR = [(-172, -4), (-146, -24), (-120, -19), (-92, -52), (-62, -42), (-32, -70), (6, -58), (40, -76), (70, -52), (100, -56), (128, -26), (174, -10)]
NEAR = [(-172, -4), (-136, 12), (-106, 7), (-76, 38), (-40, 30), (-6, 56), (34, 45), (64, 54), (94, 24), (128, 25), (174, -10)]


def rock(c, points, tones, lit):
    """A broken plate: outline, body, and the side that has the light."""
    mx, my = sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points)
    grow = lambda k: [(mx + (x - mx) * k + math.copysign(1.6, x - mx) * (k > 1), my + (y - my) * k + math.copysign(1.6, y - my) * (k > 1)) for x, y in points]
    c.poly(grow(1.02), INK)
    c.poly(points, tones[0])
    if lit:
        c.poly(lit, tones[1])


def rift(i):
    c, rng = Canvas(), random.Random(11)
    gap = (0.1, 0.3, 0.58, 0.86, 1, 1, 1, 1, 1, 1.03, 1.03, 0.8, 0.5, 0.2, 0.06)[i]
    wide = (0.55, 0.8, 0.95, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.98, 0.9, 0.74)[i]
    heat = (0.1, 0.25, 0.4, 0.5, 0.55, 0.62, 0.82, 1, 0.8, 1.5, 1.7, 1, 0.6, 0.3, 0.1)[i]
    lay = lambda row: [(OX + x * wide, OY + y * (gap if abs(x) < 170 else 1)) for x, y in row]
    far, near = lay(FAR), lay(NEAR)
    top = np.interp(XX, *zip(*far), left=0, right=0)
    low = np.interp(XX, *zip(*near), left=0, right=0)
    jag = 2.4 * np.sin(XX * 0.55) + 2 * np.sin(XX * 0.23 + 1)
    inside = (XX > far[0][0]) & (XX < far[-1][0])
    hole = inside & (YY > top + jag * 0.5 * gap) & (YY < low + jag * 0.5 * gap)
    # Cracks that run on over the floor from the two ends and from the rim.
    for x, y, a, n in ((far[0][0] + 6, OY - 4, 3.0, 3), (far[-1][0] - 6, OY - 10, -0.1, 3), (OX - 96 * wide, OY + 22 * gap, 2.5, 4), (OX + 98 * wide, OY + 20 * gap, 0.6, 4), (OX - 100 * wide, OY - 42 * gap, 3.7, 3), (OX + 92 * wide, OY - 46 * gap, -0.5, 3)):
        for k in range(n):
            b = a + rng.uniform(-0.6, 0.6)
            q = min(max(x + math.cos(b) * 12, 14), 426), y + math.sin(b) * 7
            near_line(c, x, y, *q, 3.4 * (1 - k / n) * (0.4 + 0.6 * gap) + 0.7, INK if heat < 0.7 else VIOLET)
            x, y = q
    # The plates of the far rim stand up behind it.
    up = 0.35 + 0.65 * gap
    for (x0, y0), (x1, y1) in zip(far, far[1:]):
        for s in (0,):
            ax, bx, ay, by = x0, x1, y0, y1
            h, lean = rng.uniform(15, 40) * up * (1 - 0.5 * abs((ax + bx) / 2 - OX) / 175), rng.uniform(-4, 4) + (ax + bx - 2 * OX) * 0.03
            peak = (ax + (bx - ax) * rng.uniform(0.25, 0.6) + lean, min(ay, by) - h)
            side = (bx + lean * 0.7, by - h * rng.uniform(0.3, 0.6))
            rock(c, [(ax - 2, ay + 3), peak, side, (bx + 2, by + 3)], (STONE, ASH if heat < 1.2 else LILAC), [(ax - 1, ay + 2), peak, (peak[0] + 3, min(ay, by) + 2)])
    # Its wall goes down in broken layers to the light.
    c.put(hole, PIT)
    d = (YY - top) / max(gap, 0.25)
    slope = np.gradient(top, axis=1)
    fold = np.sin(XX * 0.34 + 3 * np.sin(XX * 0.05)) + 0.5 * np.sin(XX * 0.9)
    for depth, dark, light in ((52, PIT, ROCK), (42, ROCK, STONE), (28, STONE, SLATE), (13, SLATE, ASH)):
        edge = depth + 4 * np.sin(XX * 0.21 + depth) + 3 * np.sin(XX * 0.6)
        c.put(hole & (d < edge), dark)
        c.put(hole & (d < edge) & ((fold > 0.5) | (slope > 0.35)), light)
        c.put(hole & (np.abs(d - edge) < 1.6), INK)
    # The light of the depth: tongues of it stand before the wall.
    if i > 1:
        turn = i * 1.9
        flame = low - gap * (14 + 46 * heat * (0.6 + 0.24 * np.sin(XX * 0.11 + turn) + 0.22 * np.abs(np.sin(XX * 0.19 - turn * 1.3)) + 0.1 * np.sin(XX * 0.5 + turn)) * np.clip(1.25 - np.abs(XX - OX) / 160, 0, 1))
        for more, tone in ((0, DEEP), (7, VIOLET), (15, PURPLE), (24, ORCHID), (34, PALE if heat > 0.75 else ORCHID), (43, WHITE if heat > 1.2 else FROST if heat > 0.75 else PALE)):
            c.put(hole & (YY > flame + more * gap * (1.1 if heat < 1.2 else 0.55)), tone)
        for k in range(5):  # veins of it in the wall
            x = OX + (-110, -62, 30, 66, 112)[k] * wide
            y = float(np.interp(x, *zip(*far))) + 6
            for n in range(4):
                q = x + rng.uniform(-7, 7), y + 10 * gap
                near_line(c, x, y, *q, 1.3, ORCHID if heat > 0.7 else PURPLE)
                x, y = q
    # The stump the foe stands on.
    if gap > 0.2:
        head = [(-43, -4), (-31, -13), (-11, -16), (14, -15), (33, -11), (45, -2), (35, 7), (15, 12), (-8, 13), (-30, 8)]
        body = np.interp(XX, [OX + x for x in (-43, -30, -8, 15, 35, 45)], [OY + y for y in (-4, 8, 13, 12, 7, -2)])
        s = (XX - OX) / 43
        col = (np.abs(XX - OX - 1) < 44 - np.clip(YY - OY, 0, 60) * 0.26 + 2 * np.sin(YY * 0.4)) & (YY > body) & (YY < low + jag * 0.5)
        c.put(grown_in(col, 2), INK)
        c.put(col, ROCK)
        c.put(col & (np.sin(XX * 0.3 + 2 * np.sin(XX * 0.09)) > 0.1), STONE)
        c.put(col & (s < -0.45) & (np.sin(XX * 0.3) > -0.4), SLATE)
        c.put(col & (YY > low - 13 * gap), VIOLET if heat < 1.2 else ORCHID)
        c.put(col & (YY > low - 6 * gap), PURPLE if heat < 0.7 else ORCHID if heat < 1.2 else WHITE)
        rock(c, [(OX + x, OY + y) for x, y in head], (SLATE, ASH), [(OX + x, OY + y) for x, y in ((-40, -4), (-30, -11), (-11, -14), (14, -13), (4, -6), (-18, -2))])
        for a, b in (((-25, 3), (-10, 0)), ((-10, 0), (-5, 8)), ((12, -8), (25, -3)), ((25, -3), (21, 5))):
            near_line(c, OX + a[0], OY + a[1], OX + b[0], OY + b[1], 0.9, STONE)
    # The near rim: plates that lean over the hole, seen from outside.
    for (x0, y0), (x1, y1) in zip(near, near[1:]):
        for s in (0,):
            ax, bx, ay, by = x0, x1, y0, y1
            h = rng.uniform(4, 10) * up
            foot = rng.uniform(9, 17) * up
            tip = (ax + (bx - ax) * rng.uniform(0.3, 0.7), min(ay, by) - h)
            rock(c, [(ax - 1, ay), tip, (bx + 1, by), (bx - 1, by + foot * 0.8), ((ax + bx) / 2, max(ay, by) + foot)], (ROCK, STONE), [(ax, ay), tip, ((ax + bx) / 2, max(ay, by) + foot - 1), (ax, ay + foot * 0.5)])
            near_line(c, ax, ay - 1, *tip, 1.5, ASH if heat < 0.9 else ORCHID)
            near_line(c, *tip, bx, by - 1, 1.2, SLATE if heat < 0.9 else PURPLE)
    if i > 12:
        c.on &= shards((i - 12) * 0.28, 24, 5)
    c.ink(INK)
    return c


def grown_in(mask, n):
    for _ in range(n):
        mask = mask | np.roll(mask, 1, 0) | np.roll(mask, -1, 0) | np.roll(mask, 1, 1) | np.roll(mask, -1, 1)
    return mask


FOOT = OY + 130


def pillar(i):
    """A column of fire: many flames that climb and overlap, laid down tone by tone so that they are one body."""
    c, rng = Canvas(), random.Random(6)
    tall = (120, 250, 322, 330, 324, 332, 326, 318, 300, 262, 190)[i]
    fat = (1.05, 1.18, 1.08, 1, 1.04, 0.98, 1.02, 0.84, 0.6, 0.38, 0.2)[i]
    turn, n, fires = i / 4 if i < 7 else i / 4 + (i - 6) * 0.1, 30, []
    for k in range(n):
        h = (k / n + turn / 2.5 + rng.uniform(-0.01, 0.01)) % 1
        u = (k * 0.618 % 1 - 0.5) * 2
        thin = 1 - 0.55 * h ** 2.2
        long = min(rng.uniform(96, 150), max(40, tall * 1.02 - h * tall * 0.86)) * (0.7 + 0.3 * thin)
        y = FOOT + 2 - h * tall * 0.8
        fires.append((OX + u * 47 * fat * thin + 6 * math.sin(h * 7 - turn * 5), y, -math.pi / 2 + u * 0.3, min(long, y - (FOOT - tall * (0.97 - 0.36 * abs(u) ** 1.3))), rng.uniform(23, 33) * fat * (0.62 + 0.38 * thin), rng.uniform(8, 26) * (1 if u > 0 else -1)))
    for u, k in ((-0.42, 0.84), (0.4, 0.9), (0, 1)):  # the tips of its crown
        far = tall * k * 0.5
        fires.append((OX + u * 40 * fat + 6 * math.sin(3 - turn * 5), FOOT - tall * k + far, -math.pi / 2 + u * 0.25, far, 34 * fat * (0.7 + 0.3 * k), 15 * math.sin(turn * math.tau + u * 5)))
    for k in range(9):  # its foot, thrown out over the rim
        u = (k / 8 - 0.5) * 2
        fires.append((OX + u * 58 * fat, FOOT + 4 - 8 * u * u, -math.pi / 2 + u * 1.05, rng.uniform(44, 74) * (0.5 + 0.5 * fat), 15 * (0.4 + 0.6 * fat), 22 * u))
    for share, end, tone in ((1, 1, DEEP), (0.8, 0.9, VIOLET), (0.61, 0.8, PURPLE), (0.43, 0.7, ORCHID), (0.17, 0.5, PALE)):
        q = np.clip((FOOT + 4 - YY) / tall, 0, 1)
        c.put((YY < FOOT + 5) & (q < 0.74 * end) & (np.abs(XX - OX - 6 * np.sin(q * 7 - turn * 5)) < 60 * fat * share * (1 - 0.55 * q ** 2) - 10), tone)
        for x, y, a, long, wide, curl in fires:
            if long > 8:
                tongue(c, x, y, a, long * end, wide * share, curl * end, (tone,))
    q = np.clip((FOOT + 4 - YY) / tall, 0, 1)
    x = XX - OX - 6 * np.sin(q * 7 - turn * 5)
    for wide, reach, tone in ((15, 0.8, CYAN), (11, 0.77, FROST), (6, 0.72, WHITE)):  # the heart
        c.put((YY < FOOT + 3) & (q < reach) & (np.abs(x - 2.4 * np.sin(q * 30 - turn * 9)) < wide * fat * (1 - (q / reach) ** 3)), tone)
    for k in range(2):  # threads of cyan wind round it
        a = q * 9 - turn * math.tau + k * math.pi
        line = np.abs(x - (54 - 20 * q) * fat * np.sin(a))
        on = (YY < FOOT - 10) & (q < 0.8) & (np.cos(a) > -0.1)
        thick = 4.4 * np.clip(np.cos(a) + 0.35, 0, 1) * fat
        c.put(on & (line < thick + 1.8), TEAL)
        c.put(on & (line < thick), CYAN)
        c.put(on & (line < thick * 0.4), WHITE)
    if i > 7:
        c.on &= shards((i - 7) * 0.24, 34, 4)
    c.ink(INK)
    return c


def lick(i):
    c = Canvas()
    tall, bend = (18, 38, 54, 44, 24)[i], (3, -8, 9, -7, 5)[i]
    fires = [(-9, 0.5, 6, -9), (8, 0.66, 7, 10), (0, 1, 9, bend)] if i < 4 else [(0, 1, 6, bend)]
    for share, end, tone in ((1, 1, VIOLET), (0.72, 0.84, PURPLE), (0.44, 0.66, ORCHID), (0.24, 0.5, WHITE)):
        for dx, k, w, curl in fires:
            tongue(c, OX + dx, OY + 4, -math.pi / 2 + dx * 0.02, tall * k * end, w * share, curl * end, (tone,))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(21)
    r = (30, 56, 76, 90, 102, 112, 120)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.2 if i < 2 else 0.58 + 0.055 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.84, a, r * rng.uniform(0.62, 1.02) * (1, 1, 0.96, 0.8, 0.66, 0.5, 0.34)[i], (20, 21, 19, 15, 11, 8, 5)[i], 13 if k % 2 else -13, (VIOLET, PURPLE, ORCHID, PALE) if k % 3 else (TEAL, CYAN, FROST, WHITE))
    if i < 2:
        for share, tone in ((0.8, ORCHID), (0.62, PALE), (0.42, WHITE)):
            for k in range(8):
                tongue(c, OX, OY, k * math.pi / 4 + 0.2, r * share * 1.3, r * share * 0.5, 0, (tone,))
    c.ink(INK)
    return c


def slab(i):
    c, a = Canvas(), i * 1.3 + 0.2
    p = [(OX + math.cos(a + t) * r, OY + math.sin(a + t) * r * 0.86) for t, r in ((0, 17), (1.1, 12), (2.3, 15), (3.6, 13), (4.9, 11))]
    top = min(range(5), key=lambda k: p[k][0] + p[k][1])
    rock(c, p, (STONE, ASH), [p[top - 1], p[top], p[(top + 1) % 5], (OX, OY)])
    near_line(c, OX, OY, *p[(top + 2) % 5], 1.3, PURPLE)
    c.ink(INK)
    return c


def ember(i):
    c = Canvas()
    tongue(c, OX, OY + 7, -math.pi / 2, (20, 17, 13, 9)[i], (6.4, 5.4, 4.2, 3)[i], (3, -3, 2, 0)[i], (PURPLE, ORCHID, WHITE) if i % 2 else (VIOLET, ORCHID, PALE))
    c.ink(INK)
    return c


def main():
    counts = {'rift': (rift, 15), 'pillar': (pillar, 11), 'lick': (lick, 5), 'burst': (burst, 7), 'slab': (slab, 4), 'ember': (ember, 4)}
    bake('abyss-rift', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
