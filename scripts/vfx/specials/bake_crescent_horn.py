"""Bakes the crescent horn of the green-gold horned beetle's special (AW01, move 319) into the pixel part pack `crescent-horn`.

    python scripts/vfx/specials/bake_crescent_horn.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  horn              the golden horn with green shell plates on its back, behind the foe, the pivot is 90 above the floor. It comes
                    out of the floor point first along its own curve: the point (2), trembles (2), a hook that trembles (2), shoots up (2),
                    stands, white hot (1), stands (2), sinks as dust (5); 16
  mound             the floor that it breaks open, with leaves: cracks (2), open (2), falls together (3); 7
  burst             the blow: golden light and leaves, hollow (7)
  leaf              a golden leaf that turns over (6)
  dust              gold dust (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, UMBER, BRONZE, OCHRE, GOLD, YOLK, CREAM = rgb('1c1410', '5e3410', '9a5a14', 'd88a20', 'fbbf35', 'ffdf70', 'fffbd8')
PINE, FOREST, LEAF, FRESH, MINT = rgb('0c3420', '16603a', '2f8f3c', '74c442', 'c4f08a')
SOIL, CLAY, STONE, PEBBLE = rgb('2c2420', '54443a', '84705c', 'b8a284')
FLOOR, R, CX, CY = OY + 90, 124, OX, OY + 14
OUT = (22, 40, 62, 67, 98, 93, 140, 178, 206, 203, 201, 201, 198, 192, 184, 174)  # degrees of the horn that are out of the floor


def width(u):
    return np.where(u < 150, 38 * np.clip(u / 150, 0, 1) ** 0.72, 38 - 8 * np.clip((u - 150) / 80, 0, 1))


def horn(i):
    c, hot = Canvas(), i == 8
    x, y = XX - CX, YY - CY
    r, u = np.hypot(x, y), OUT[i] - (np.degrees(np.arctan2(y, x)) - 138) % 360  # u: degrees behind the point
    w = width(u) + 0.01
    lift = 9 * np.clip(1 - u / 70, 0, 1) ** 2  # the point bends outward
    v = (r - R - lift) / w
    a = np.arctan2(y, x)
    on = (u > 0) & (np.abs(v) < 1) & (YY < FLOOR + 6)
    slope = np.clip(v, -1, 1)
    # Light: a round body with a keel along its middle.
    shade = slope * (np.cos(a) * -0.62 + np.sin(a) * -0.78) * 0.78 + np.sqrt(1 - slope ** 2) * 0.42
    c.put(on, UMBER)
    for level, tone in ((-0.36, BRONZE), (-0.02, OCHRE), (0.28, GOLD), (0.62, YOLK), (0.92, CREAM)):
        c.put(on & (shade > level), tone if not hot else {id(BRONZE): OCHRE, id(OCHRE): GOLD, id(GOLD): YOLK}.get(id(tone), CREAM))
    ring = (u + 5 * slope ** 2) % 17
    c.put(on & (ring < 1.7) & (u > 26) & (slope < 0.36), BRONZE if not hot else GOLD)
    c.put(on & (ring > 1.7) & (ring < 3.2) & (u > 26) & (slope < 0.36) & (shade > 0.1), YOLK if not hot else CREAM)
    c.put(on & (np.abs(slope + 0.42) < 0.05) & (u > 14), CREAM)
    # Shell plates on its back, each with a golden rim, the point of each standing off.
    p = ((u - 76) % 27) / 27
    out = r - R - lift - w
    back = (u > 76) & (YY < FLOOR + 6)
    inner = -w * (1.24 - 1.0 * np.sqrt(np.clip(p, 0, 1)) * (1 - 0.35 * p)) + w * 0.02
    plate = back & (out > inner) & (out < 15 * (1 - p) ** 1.4 + 1)
    c.put(plate & (p > 0) & ~on, UMBER)
    c.put(plate, INK)
    inside = plate & (p > 0.05) & (out > inner + 1.6) & (out < 15 * (1 - p) ** 1.4 - 0.6)
    c.put(inside, OCHRE if not hot else YOLK)
    c.put(inside & (shade > 0.1), GOLD if not hot else CREAM)
    green = plate & (p > 0.19) & (p < 0.97) & (out > inner + 6.5) & (out < 15 * (1 - p) ** 1.4 - 5)
    c.put(plate & (p > 0.155) & (p < 0.985) & (out > inner + 5) & (out < 15 * (1 - p) ** 1.4 - 3.6), INK)
    for level, tone in ((-9, PINE), (0.0, FOREST), (0.42, LEAF), (0.84, FRESH), (1.1, MINT)):
        c.put(green & (shade + 0.24 * (1 - p) > level), tone if not hot else {id(PINE): LEAF, id(FOREST): FRESH}.get(id(tone), MINT))
    if i > 10:
        c.on &= shards((i - 10) * 0.18, 17, 6)
    if i in (6, 7):  # the light it draws behind its point
        k = np.clip(1 - u / 90, 0, 1)
        c.put((u > -2) & (u < 90) & (out > 4) & (out < 4 + 26 * k * np.sin(np.clip(u / 90, 0, 1) * math.pi)) & (YY < FLOOR), YOLK)
        c.put((u > 6) & (u < 70) & (out > 4) & (out < 4 + 13 * k * np.sin(np.clip(u / 90, 0, 1) * math.pi)) & (YY < FLOOR), CREAM)
    c.ink(INK)
    return c


def leafed(c, x, y, a, long, wide, tones, fold=1.0):
    """A leaf with a rib: dark half, lit half."""
    ux, uy = math.cos(a), math.sin(a)
    def part(lo, hi, more=0):
        def test(X, Y):
            k = ((X - x) * ux + (Y - y) * uy) / long
            q = np.clip(k, 0, 1)
            across = (-(X - x) * uy + (Y - y) * ux) / wide
            half = np.sin(math.pi * q ** 0.8) ** 0.85
            return (k > -more / long) & (k < 1 + more / long) & (across > lo * half - more / wide) & (across < hi * half + more / wide)
        return test
    reach = long + 5
    c.dot(x, y, reach, part(-1, fold, 1.6), INK)
    c.dot(x, y, reach, part(-1, fold), tones[0])
    lit = (-1, 0) if ux > 0 else (0, fold)
    c.dot(x, y, reach, part(*lit), tones[1])
    c.dot(x, y, reach, part(lit[0] * 0.55, lit[1] * 0.55), tones[2])
    c.dot(x, y, reach, part(-0.09, 0.09), tones[0])


def mound(i):
    c, rng = Canvas(), random.Random(4)
    x0, open_, gone = CX - 79 + 160, (0.35, 0.75, 1, 1, 1, 1, 1)[i], max(0, i - 3)
    y0 = OY + 6
    x0 = OX
    for k in range(9):  # tufts behind
        if gone > 1:
            break
        a = -math.pi / 2 + (k - 4) * 0.33
        leafed(c, x0 + (k - 4) * 12 * open_, y0 - 2, a, (30 + 12 * (k % 3)) * open_, 9 * open_, (FOREST, LEAF, FRESH) if k % 3 else (OCHRE, GOLD, YOLK))
    for k in range(15):
        a = k / 15 * math.tau + rng.uniform(-0.1, 0.1)
        rx, ry = 50 * open_ * rng.uniform(0.75, 1.15), 15 * open_
        x, y = x0 + math.cos(a) * rx, y0 + math.sin(a) * ry
        h, w = rng.uniform(12, 24) * open_ * (1 - gone * 0.22), rng.uniform(11, 19) * open_ * (1 - gone * 0.18)
        if gone and k % 3 == gone % 3:
            continue
        lean = math.cos(a) * 9
        pts = [(x - w * .6, y + 5), (x - w * .5 + lean, y - h * .7), (x + w * .1 + lean, y - h), (x + w * .6 + lean * .6, y - h * .45), (x + w * .7, y + 5)]
        s = Canvas()
        s.poly(pts, CLAY)
        s.poly([pts[1], pts[2], pts[3], (x + lean * .5, y - h * .3)], PEBBLE)
        s.poly([pts[0], pts[1], (x + lean * .5, y - h * .3), (x - w * .1, y + 5)], STONE)
        c.put(grown(s.on), INK)
        c.rgb[s.on] = s.rgb[s.on]
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(5)
    r = (52, 82, 88, 98, 108, 116, 122)[i]
    n = 22
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-0.08, 0.08)
        start = r * (0.24 if i < 2 else 0.5 + 0.07 * i)
        long = r * rng.uniform(0.45, 0.8) * (1.15 if k % 3 == 0 else 0.8) * (1 if i < 4 else 0.62)
        if k % 3 == 1 and i > 1:
            leafed(c, OX + math.cos(a) * start * 1.05, OY + math.sin(a) * start * 0.9, a + 0.3, 34 - 3 * i, 9 - i * 0.8, (FOREST, LEAF, FRESH) if k % 2 else (OCHRE, GOLD, YOLK))
        else:
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9, a, long, (24, 22, 15, 12, 9, 6, 4)[i], 12, (OCHRE, YOLK, CREAM))
    if i < 2:
        for share, tone in ((0.78, GOLD), (0.62, YOLK), (0.44, CREAM)):
            q = np.hypot(XX - OX, (YY - OY) / 0.9)
            c.put(q < r * share * (1 + 0.1 * np.sin(8 * np.arctan2(YY - OY, XX - OX))), tone)
    c.ink(INK)
    return c


def leaf(i):
    c, a = Canvas(), i / 6 * math.tau
    fold = (1, 0.6, 0.15, 1, 0.6, 0.15)[i]
    leafed(c, OX - math.cos(a) * 14, OY - math.sin(a) * 14, a, 29, 9.5, (OCHRE, GOLD, CREAM) if i % 3 < 2 else (BRONZE, OCHRE, YOLK), fold)
    c.ink(INK)
    return c


def dust(i):
    c, r = Canvas(), (5.2, 4.2, 3.2, 2.2)[i]
    q = np.abs(XX - OX) + np.abs(YY - OY)
    for share, tone in ((1.3, OCHRE), (0.95, YOLK), (0.5, CREAM)):
        c.put(q < r * share, tone)
    c.ink(UMBER)
    return c


def main():
    counts = {'horn': (horn, 16), 'mound': (mound, 7), 'burst': (burst, 7), 'leaf': (leaf, 6), 'dust': (dust, 4)}
    bake('crescent-horn', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
