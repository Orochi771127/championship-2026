"""Bakes the dawn of the song chick's special (GR30, move 116) into the pixel part pack `dawn-feathers`.

    python scripts/vfx/specials/bake_dawn_feathers.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  sun               half a sun with rays of feathers, the pivot is 100 above the floor: rises (5), glows (3), white (1), goes
                    out in pieces (4); 13
  staff             five glowing lines with a clef, wide as three foes: stretch out (4), wave (3), blaze (1), break (4); 12
  note, gold        a burning feather whose quill ends in the head of a note, the pivot is the head: falls (2), stands (2),
                    burns up from the tip (4); 8 each
  plume             the last feather, tall as a house, its point is 90 below the pivot: falls (2), white (1), burns up
                    (4); 7
  burst             the blow: feathers and fire thrown out, hollow (7)
  down, ember       what flies (4 each)
  twinkle           where a note lands (5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, WINE, BRICK, RED, CORAL = rgb('3a0f18', '7c1426', 'b8202f', 'ef3a48', 'ff7a62')
RUST, ORANGE, AMBER, GOLD, YOLK, CREAM, WHITE = rgb('b8501a', 'f07a20', 'ffa034', 'ffc84a', 'ffe88a', 'fff4d0', 'ffffff')
FLOOR = OY + 100
REDS, GOLDS, HOT = (WINE, BRICK, RED, CORAL, CREAM), (RUST, ORANGE, AMBER, GOLD, CREAM), (AMBER, GOLD, YOLK, CREAM, WHITE)


def feather(c, x, y, a, long, wide, tones, bend=0.3, seed=1, notch=3):
    """A feather from the foot of its quill along `a`: a vane with torn barbs, light on its upper left half, a pale quill."""
    rng, n = random.Random(seed), 26
    pts = []
    for k in range(n + 1):
        pts.append((x, y, a))
        a += bend / n
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
    cuts = {rng.randrange(6, n - 3): rng.choice((-1, 1)) for _ in range(notch)}
    def side(sign, share):
        out = []
        for k, (px, py, b) in enumerate(pts):
            t = k / n
            w = 0 if t < 0.13 else wide * share * math.sin(min(1, (t - 0.13) / 0.87) ** 0.62 * math.pi) ** 0.72
            if cuts.get(k) == sign:
                w *= 0.35
            s = 0.3 * w  # barbs sweep towards the tip
            out.append((px - math.sin(b) * w * sign + math.cos(b) * s, py + math.cos(b) * w * sign + math.sin(b) * s))
        return out
    c.poly(side(-1, 1.12) + side(1, 1.12)[::-1], tones[0])
    c.poly(side(-1, 0.96) + side(1, 0.96)[::-1], tones[1])
    mid = [(px, py) for px, py, _ in pts]
    b = pts[n // 2][2]
    lit = -1 if (math.sin(b) * -0.6 - math.cos(b) * -0.8) < 0 else 1
    c.poly(side(lit, 0.94) + mid[::-1], tones[2])
    c.poly(side(lit, 0.6)[:n - 3] + mid[:n - 3][::-1], tones[3])
    for k in range(7, n - 3, 4):  # barbs
        px, py, q = pts[k]
        for sign in (-1, 1):
            w = wide * 0.62 * math.sin(((k / n) - 0.13) / 0.87 * math.pi)
            near_line(c, px, py, px - math.sin(q) * w * sign + math.cos(q) * w * 0.8, py + math.cos(q) * w * sign + math.sin(q) * w * 0.8, 0.7, tones[1] if sign == lit else tones[0])
    for (x0, y0, _), (x1, y1, _) in zip(pts[:-3], pts[1:-2]):
        near_line(c, x0, y0, x1, y1, max(0.9, wide * 0.055), tones[4])
    return pts


def sun(i):
    c = Canvas()
    up = (0.12, 0.36, 0.62, 0.84, 1, 1, 1, 1, 1, 1, 1, 1, 1)[i]
    hot = i == 8
    r = 104
    y0 = FLOOR + (1 - up) * r * 0.95
    beat = (0, 0, 0, 0, 0, 1, 2, 1, 3, 1, 0, 0, 0)[i]
    rays = 17
    for layer, (long, wide, tones) in enumerate(((54, 14, REDS), (34, 14, GOLDS))):
        for k in range(rays - layer):
            a = math.pi + math.pi * (k + layer * 0.5) / (rays - 1) + 0.02 * math.sin(i * 1.7 + k)
            size = long * (0.8 + 0.2 * (k % 2)) * (0.6 + 0.4 * up) + 5 * beat * (k % 2)
            feather(c, OX + math.cos(a) * r * 0.82, y0 + math.sin(a) * r * 0.82, a, size + r * 0.18, wide, HOT if hot else tones, 0.12 * (1 if k % 2 else -1), k + 1, 1)
    a, d = np.arctan2(YY - y0, XX - OX), np.hypot(XX - OX, YY - y0) / r
    scallop = 0.035 * np.abs(np.sin(a * 13))
    for n, (share, tone) in enumerate(((1, RUST), (0.965, AMBER if not hot else YOLK), (0.8, GOLD if not hot else CREAM), (0.62, YOLK if not hot else WHITE), (0.42, CREAM if not hot else WHITE))):
        c.put(d + scallop * (n > 1) * 1.3 + 0.012 * beat * (n > 2) * -1 < share, tone)
    # Fine feather hems across the disc.
    for ring, tone in ((0.88, ORANGE), (0.71, AMBER), (0.52, GOLD)):
        if not hot:
            q = ring + 0.05 * np.abs(np.sin(a * 13 + ring * 9))
            c.put((np.abs(d - q) < 0.011), tone)
    c.on &= YY < FLOOR
    # The edge of the land: small fire and light along it.
    rng = random.Random(4)
    for k in range(27):
        u = (k / 26 - 0.5) * 2
        if abs(u) < 0.4 + 0.6 * up:
            tongue(c, OX + u * 128, FLOOR + 5, -math.pi / 2 + u * 0.5 + rng.uniform(-0.3, 0.3), (rng.uniform(12, 24) + 5 * math.sin(i * 1.5 + k)) * (1 - 0.3 * abs(u)), 7, 3, (BRICK, ORANGE, GOLD) if k % 2 else (RUST, AMBER, YOLK))
    for share, tone in ((1, BRICK), (0.86, ORANGE), (0.6, YOLK)):
        c.put(np.hypot((XX - OX) / (136 * (0.4 + 0.6 * up)), (YY - FLOOR - 5) / 7) < share, tone)
    if i > 8:
        c.on &= shards((i - 8) * 0.21, 24, 5)
    c.ink(INK)
    return c


CLEF = [(-3, 9), (-7, 0), (1, -9), (13, -5), (16, 8), (6, 20), (-10, 18), (-20, 4), (-14, -14), (2, -32), (11, -50), (6, -66), (-3, -56), (-2, -34), (4, 4), (9, 34), (3, 46), (-8, 41)]


def smooth(points, step=8):
    p, out = [points[0]] + points + [points[-1]], []
    for k in range(1, len(p) - 2):
        for s in range(step):
            t = s / step
            out.append(tuple(0.5 * (2 * p[k][j] + (p[k + 1][j] - p[k - 1][j]) * t + (2 * p[k - 1][j] - 5 * p[k][j] + 4 * p[k + 1][j] - p[k + 2][j]) * t * t + (3 * p[k][j] - p[k - 1][j] - 3 * p[k + 1][j] + p[k + 2][j]) * t ** 3) for j in (0, 1)))
    return out + [points[-1]]


def line_y(n, x, wave):
    """The height of line n (0 on top) at x, from the staff's middle."""
    return (n - 2) * 23 + 9 * math.sin(x / 62 + wave) * (0.4 + 0.6 * abs(x) / 190) - 0.0007 * x * x


def staff(i):
    c = Canvas()
    grow = (0.2, 0.5, 0.8, 1)[min(i, 3)]
    wave = (0, 0, 0, 0, 0.5, 1.0, 0.5, 0, 0, 0, 0, 0)[i]
    hot = i == 7
    end = -196 + 392 * grow
    for n in range(5):
        for r, tone in ((3.8, BRICK), (2.6, GOLD if not hot else YOLK), (1.4, CREAM if not hot else WHITE)):
            for k in range(49):
                x0, x1 = -196 + k * 8, -196 + (k + 1) * 8
                if x1 > end:
                    break
                w = r * min(1, (k + 1) / 5, (end - x0) / 26 + 0.3)
                near_line(c, OX + x0, OY + line_y(n, x0, wave), OX + x1, OY + line_y(n, x1, wave), w, tone)
    # The clef.
    pts = smooth([(x * 1.16 - 150, y * 1.16 + 23 + line_y(2, -150, wave)) for x, y in CLEF])
    pts = pts[:max(12, int(len(pts) * min(1, grow * 1.4)))]
    s = Canvas()
    for r, dx, tone in ((5.2, 0, BRICK), (4, 0, RED if not hot else GOLD), (2.4, -0.9, AMBER if not hot else CREAM), (1, -1.3, YOLK)):
        for k, ((x0, y0), (x1, y1)) in enumerate(zip(pts, pts[1:])):
            t = k / len(pts)
            near_line(s, OX + x0 + dx, OY + y0 + dx, OX + x1 + dx, OY + y1 + dx, r * (0.6 + 0.5 * math.sin(min(1, t * 1.1) * math.pi)), tone)
    x, y = pts[-1]
    if len(pts) > 100:
        s.dot(OX + x, OY + y, 9, lambda X, Y: np.hypot(X - OX - x, Y - OY - y) < 7, RED)
        s.dot(OX + x, OY + y, 9, lambda X, Y: np.hypot(X - OX - x + 1.5, Y - OY - y + 1.5) < 4, AMBER)
    s.ink(INK)
    c.put(s.on, INK)
    c.rgb[s.on] = s.rgb[s.on]
    if i > 7:
        c.on &= shards((i - 7) * 0.2, 19, 7)
    c.ink(INK)
    return c


def note(tones, i):
    c = Canvas()
    tilt = (-0.36, -0.2, 0, 0.03, 0, 0, 0, 0)[i]
    left = (1, 1, 1, 1, 0.8, 0.56, 0.32, 0.1)[i]
    x, y = OX + 8, OY - 2
    rng = random.Random(i + 2)
    long = 74
    if left > 0.2:
        pts = feather(c, x, y, -math.pi / 2 + 0.2 + tilt, long, 14, tones, 0.42, 5, 2)
        top = OY - 2 - long * left
        if left < 1:
            c.on &= YY > top + 4 * np.sin(XX * 0.7)
        k = min(26, int(26 * left))
        for n in range(4 if i > 1 else 6):  # it burns: at the tip, falling along its back
            px, py, a = pts[max(4, k - n * (2 if i > 1 else 4))]
            tongue(c, px + rng.uniform(-5, 5), py + 5, -math.pi / 2 + rng.uniform(-0.4, 0.4), rng.uniform(12, 24), 5.5, rng.uniform(-4, 4), (RED, AMBER, CREAM) if n % 2 else (ORANGE, GOLD, CREAM))
    # The head of the note, laid aslant on its line.
    for r, off, tone in ((1, 0, BRICK), (0.84, 0, ORANGE), (0.62, -1.6, GOLD), (0.34, -3, CREAM)):
        u, v = (XX - OX - off) * 0.92 - (YY - OY - off) * 0.38, (XX - OX - off) * 0.38 + (YY - OY - off) * 0.92
        c.put(np.hypot(u / 13.5, v / 9.4) < r * (1 if i < 6 else 0.8 if i == 6 else 0.6), tone)
    c.ink(INK)
    return c


def plume(i):
    c, TIP = Canvas(), OY + 90
    left, hot = (1, 1, 1, 0.82, 0.6, 0.36, 0.14)[i], i == 2
    long, rng = 205, random.Random(i + 5)
    s = Canvas()
    pts = feather(s, OX, TIP, -math.pi / 2 - 0.12, long, 40, HOT if hot else REDS, 0.36, 9, 5)
    inner = Canvas()
    feather(inner, *pts[4][:2], pts[4][2], long * 0.7, 24, HOT[1:] + (WHITE,) if hot else GOLDS, 0.24, 11, 3)
    edge = YY > TIP - long * left + 7 * np.sin(XX * 0.32) if left < 1 else np.ones_like(XX, bool)
    # Fire along its back, under the vane.
    n = int(26 * left)
    for k in range(5, n, 1):
        px, py, a = pts[k]
        for sign in (-1, 1):
            w = 34 * math.sin(((k / 26) - 0.13) / 0.87 * math.pi) if k > 4 else 0
            tongue(c, px - math.sin(a) * w * sign, py + math.cos(a) * w * sign, -math.pi / 2 + sign * 0.5 + rng.uniform(-0.3, 0.3), rng.uniform(16, 32), 7, rng.uniform(-6, 6), (RED, ORANGE, YOLK) if k % 2 else (ORANGE, GOLD, CREAM))
    for part in (s, inner):
        on = part.on & edge
        rim = on & ~(np.roll(on, 1, 1) & np.roll(on, -1, 1) & np.roll(on, 1, 0) & np.roll(on, -1, 0))
        c.put(on, INK)
        show = on & ~rim if part is s else on
        c.rgb[show] = part.rgb[show]
    if left < 1 and n > 4:
        for k in range(9):  # the burning edge that eats it
            px, py, a = pts[n]
            u = (k / 8 - 0.5) * 2
            tongue(c, px + u * 34 * math.sin(max(0.1, left) * math.pi) ** 0.6, py + 9, -math.pi / 2 + u * 0.3, rng.uniform(20, 38), 8, rng.uniform(-6, 6), (RED, AMBER, CREAM))
    near_line(c, OX, TIP, *pts[4][:2], 3.4, GOLD)
    near_line(c, OX, TIP, *pts[4][:2], 1.6, WHITE)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (44, 74, 74, 84, 93, 101, 107)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.2 if i < 2 else 0.54 + 0.07 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.5, 0.95) * (1 if i < 4 else 0.6), (15, 16, 13, 11, 8, 6, 4)[i], 9 * (1 if k % 2 else -1), (RED, AMBER, CREAM) if k % 2 else (BRICK, ORANGE, GOLD))
    if i > 1:
        for k in range(10):
            a = (k + 0.5) / 10 * math.tau + rng.uniform(-0.14, 0.14)
            start = r * (0.6 + 0.09 * i)
            feather(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, (52, 54, 50, 44, 36)[i - 2], (13, 12, 10, 8, 5)[i - 2], REDS if k % 2 else GOLDS, 0.3, k, 2)
    else:
        a = np.arctan2(YY - OY, XX - OX)
        d = np.hypot(XX - OX, (YY - OY) / 0.9) / r / (1 + 0.2 * np.abs(np.sin(6 * a)))
        for share, tone in ((0.76, ORANGE), (0.62, GOLD), (0.48, YOLK), (0.32, WHITE)):
            c.put(d < share, tone)
    c.ink(INK)
    return c


def down(i):
    c, a = Canvas(), (-0.5, -0.05, 0.4, 0.05)[i]
    feather(c, OX - math.cos(a) * 15, OY - math.sin(a) * 15, a, 32, (8, 6, 8, 5)[i], REDS if i % 2 else GOLDS, 0.6, 3, 1)
    c.ink(INK)
    return c


def ember(i):
    c = Canvas()
    tongue(c, OX, OY + 9, -math.pi / 2, (16, 21, 18, 11)[i], (6, 7, 5, 3)[i], (4, -4, 5, -3)[i], (RED, AMBER, CREAM) if i < 2 else (BRICK, RED, AMBER))
    c.ink(INK)
    return c


def twinkle(i):
    c, r = Canvas(), (12, 24, 32, 30, 24)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    hole = np.hypot(x, y) > (0, 0, 0, 13, 17)[i]
    for share, tone in ((1, AMBER), (0.74, YOLK), (0.44, WHITE)):
        s = r * share
        c.put(hole & ((x / s) ** 0.6 + (y / s) ** 0.6 < 1), tone)
        u, v = np.abs(XX - OX + YY - OY) / 1.41, np.abs(XX - OX - YY + OY) / 1.41
        c.put(hole & ((u / s / 0.62) ** 0.6 + (v / s / 0.62) ** 0.6 < 1), tone)
    c.ink(BRICK)
    return c


def main():
    clips = {name: [(maker, i) for i in range(n)] for name, maker, n in (('sun', sun, 13), ('staff', staff, 12), ('plume', plume, 7), ('burst', burst, 7), ('down', down, 4), ('ember', ember, 4), ('twinkle', twinkle, 5))}
    bake('dawn-feathers', clips | {'note': [(note, REDS, i) for i in range(8)], 'gold': [(note, GOLDS, i) for i in range(8)]})


if __name__ == '__main__':
    main()
