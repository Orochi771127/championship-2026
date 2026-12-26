"""Bakes the falcon's foot out of the sky of the blue-wind falcon's special (GR31, move 119) into the pixel part pack `sky-talon`.

    python scripts/vfx/specials/bake_sky_talon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  shade, turn       a falcon of wind that glides to the right, and one that comes to the viewer (4 each: a beat of the wings)
  gust              wind that whirls over the floor: goes round (3), blows out (3)
  rift              three rifts in the sky, torn one after the other (3), open (3), they close (5); 11
  leg, toes         the foot, its pivot is the heart of the foe: leg and hind toe behind it, the three other toes before it: open (3),
                    closes (2), white (1), holds (2), to pieces (4); 12 each
  burst             the blow: wind and feathers thrown out, hollow (7)
  plume             a loose feather that turns (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, NAVY, BLUE, STEEL = rgb('0c0e24', '161a40', '232b62', '35458e', '5a76c0')
TEAL, CYAN, AQUA, FOAM, WHITE = rgb('1c7f9e', '32bcd6', '7ce6ee', 'd2f8fa', 'ffffff')
UMBER, OCHRE, GOLD, YOLK, PALE = rgb('7a4614', 'c07c22', 'f2b440', 'ffdc7c', 'fff6cc')
DARK, SEA, SNOW = (NIGHT, NAVY, BLUE, STEEL, FOAM), (NAVY, TEAL, CYAN, AQUA, WHITE), (BLUE, STEEL, FOAM, WHITE, STEEL)


def feather(c, x, y, a, long, wide, tones, bend=0.3, seed=1, notch=1, ink=False):
    """A feather from the foot of its quill along `a`: a vane with torn barbs, light on its upper left half."""
    rng, n = random.Random(seed), 20
    pts = []
    for k in range(n + 1):
        pts.append((x, y, a))
        a += bend / n
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
    cuts = {rng.randrange(8, n - 2): rng.choice((-1, 1)) for _ in range(notch)}
    def side(sign, share, more=0.0):
        out = []
        for k, (px, py, b) in enumerate(pts):
            t = k / n
            w = wide * share * math.sin(min(1, t) ** 0.62 * math.pi) ** 0.66 + more
            if cuts.get(k) == sign:
                w *= 0.45
            out.append((px - math.sin(b) * w * sign + math.cos(b) * 0.3 * w, py + math.cos(b) * w * sign + math.sin(b) * 0.3 * w))
        return out
    if ink:
        c.poly(side(-1, 1.1, 1.6) + side(1, 1.1, 1.6)[::-1], INK)
    c.poly(side(-1, 1.08) + side(1, 1.08)[::-1], tones[0])
    c.poly(side(-1, 0.9) + side(1, 0.9)[::-1], tones[1])
    mid = [(px, py) for px, py, _ in pts]
    b = pts[n // 2][2]
    lit = -1 if (math.sin(b) * -0.6 - math.cos(b) * -0.8) < 0 else 1
    c.poly(side(lit, 0.88) + mid[::-1], tones[2])
    c.poly(side(lit, 0.5)[:n - 3] + mid[:n - 3][::-1], tones[3])
    for (x0, y0, _), (x1, y1, _) in zip(pts[:-3], pts[1:-2]):
        near_line(c, x0, y0, x1, y1, max(0.7, wide * 0.05), tones[4])


def shade(i):
    """A falcon of wind from the side: sickle wings swept back, a hooked beak, a crest."""
    c = Canvas()
    lift = (1, 0.35, -0.6, 0.2)[i]
    x, y, up = OX + 14, OY + (3, 0, -4, -1)[i], lift > 0
    reach = 0.6 + 0.4 * abs(lift)
    def pinion(px, py, back, n, long, first):
        for k in range(n - 1, -1, -1):  # the longest feather in front, the others fall back behind it
            a = -math.pi / 2 - back - 0.17 * k if up else math.pi / 2 + back + 0.17 * k
            tones = (NAVY, BLUE, STEEL) if (k + first) % 2 else (NAVY, CYAN, FOAM)
            tongue(c, px - k * 4.5, py, a, (long - 9.5 * k) * reach, 7.5, (-17 if up else 17), tones)
    pinion(x + 8, y - 5, -0.06, 6, 84, 0)
    for k, (a, long, tones) in enumerate(((2.98, 66, (NAVY, BLUE, STEEL)), (3.12, 72, (NAVY, CYAN, FOAM)), (3.26, 60, (NAVY, BLUE, STEEL)))):
        tongue(c, x - 20, y + 2, a, long, 6, -4 + 4 * k, tones)
    tongue(c, x + 34, y - 3, math.pi - 0.04, 72, 11, 2, (NAVY, BLUE, STEEL))
    for k in range(4):
        tongue(c, x + 24 - k * 9, y + 4, math.pi - 0.25, 18, 4.5, 2, (STEEL, WHITE))
    pinion(x + 14, y - 1, 0.24, 8, 112, 1)
    for k, tones in enumerate(((NAVY, CYAN), (NAVY, STEEL), (UMBER, GOLD))):
        tongue(c, x + 34, y - 9 + 3 * k, math.pi + 0.5 - 0.26 * k, 26 - 3 * k, 4.6, -4, tones)
    c.poly([(x + 24, y - 10), (x + 32, y - 15), (x + 42, y - 12), (x + 46, y - 5), (x + 40, y + 3), (x + 28, y + 4)], NAVY)
    c.poly([(x + 28, y - 2), (x + 44, y - 4), (x + 39, y + 2), (x + 29, y + 3)], FOAM)
    c.poly([(x + 40, y - 11), (x + 48, y - 9), (x + 52, y - 3), (x + 50, y + 4), (x + 46, y - 2), (x + 41, y - 3)], GOLD)
    c.poly([(x + 40, y - 11), (x + 47, y - 8), (x + 41, y - 7)], PALE)
    c.poly([(x + 33, y - 9), (x + 40, y - 7), (x + 35, y - 5)], AQUA)
    # Wind blows through it: thin gaps along its flight.
    c.on &= ~((np.abs((YY * 0.1 + 0.35 * np.sin(XX * 0.05 + i)) % 1 - 0.5) < 0.06) & (XX < x - 2 + 10 * np.sin(YY)))
    c.ink(INK)
    return c


def turn(i):
    c = Canvas()
    lift = (0.75, 0.2, -0.5, 0.1)[i]
    y = OY + (3, 0, -4, -1)[i]
    for s in (-1, 1):
        for k in range(8):
            a = -lift * (0.95 - 0.02 * k) + 0.16 * k - 0.1
            tones = (NAVY, BLUE, STEEL) if k % 2 else (NAVY, CYAN, FOAM)
            tongue(c, OX + s * (8 + k), y + k, math.atan2(math.sin(a), s * math.cos(a)), 92 - 8 * k, 7, -s * 9, tones)
    for k in (-1, 0, 1):
        tongue(c, OX + k * 3, y + 6, math.pi / 2 + k * 0.26, 40, 6, 0, (NAVY, TEAL, AQUA))
    tongue(c, OX, y - 16, math.pi / 2, 44, 14, 0, (NAVY, STEEL, FOAM))
    c.dot(OX, y - 12, 14, lambda X, Y: np.hypot(X - OX, (Y - y + 12)) < 11.5, NAVY)
    c.dot(OX, y - 12, 14, lambda X, Y: (np.hypot(X - OX, (Y - y + 8)) < 8.5) & (Y > y - 10), FOAM)
    c.poly([(OX - 5, y - 13), (OX + 5, y - 13), (OX, y + 2)], GOLD)
    c.poly([(OX - 5, y - 13), (OX, y - 13), (OX, y - 2)], PALE)
    for s in (-1, 1):
        c.poly([(OX + s * 4, y - 13), (OX + s * 11, y - 18), (OX + s * 9, y - 10)], AQUA)
    c.on &= ~((np.abs((XX * 0.09 + 0.3 * np.sin(YY * 0.09 + i)) % 1 - 0.5) < 0.06) & (np.abs(XX - OX) > 26))
    c.ink(INK)
    return c


def gust(i):
    """Streaks of wind that run round over the floor."""
    c, rng = Canvas(), random.Random(2)
    thin = (0, 0, 0, 0.3, 0.6, 0.85)[i]
    grow = (0.94, 1, 1, 1.08, 1.16, 1.22)[i]
    rows = [(rng.uniform(0.5, 1), k * 0.698 + rng.uniform(-0.1, 0.1), rng.uniform(1.1, 1.9)) for k in range(9)]
    for r, a0, arc in rows:
        for share, tone in ((1, BLUE), (0.66, CYAN), (0.3, WHITE)):
            for k in range(22):
                t = k / 21
                if t < thin * 0.7:
                    continue
                a = a0 + i * 0.42 + arc * t
                w = 5.4 * share * math.sin(t ** 1.6 * math.pi) * (1 - 0.6 * thin)
                if w < 0.5:
                    continue
                x, y = OX + math.cos(a) * 172 * r * grow, OY + math.sin(a) * 58 * r * grow
                x1, y1 = OX + math.cos(a + arc / 21) * 172 * r * grow, OY + math.sin(a + arc / 21) * 58 * r * grow
                near_line(c, x, y, x1, y1, w, tone)
    c.ink(NAVY)
    return c


def rift(i):
    c = Canvas()
    opens = [(0.5, 0, 0), (1, 0.55, 0), (1, 1, 0.6), (1, 1, 1), (1.08, 0.96, 1.06), (0.98, 1.06, 1), (0.84, 0.86, 0.8), (0.62, 0.6, 0.6), (0.4, 0.42, 0.36), (0.22, 0.24, 0.2), (0.09, 0.1, 0.09)][i]
    for n, (cx, cy, long, wide, seed) in enumerate(((-96, 6, 150, 21, 1), (4, -18, 176, 25, 2), (102, 4, 146, 21, 3))):
        o = opens[n]
        if o <= 0:
            continue
        a = math.radians(108)
        ux, uy = math.cos(a), math.sin(a)
        x, y = XX - OX - cx, YY - OY - cy
        u, v = x * ux + y * uy, -x * uy + y * ux
        v = v + (u / long) ** 2 * 22 - 8
        reach = long * min(1, 0.55 + 0.45 * o) if i < 6 else long * (0.7 + 0.3 * o)
        q = np.clip(1 - (u / reach) ** 2, 0, 1) ** 0.8
        torn = random.Random(seed)
        marks = [torn.uniform(-long, long) for _ in range(26)]
        marks.sort()
        edge = [np.interp(u, marks, [torn.choice((-0.42, -0.2, 0.05, 0.3, 0.55)) for _ in marks]) for _ in (0, 1)]
        w = wide * o * q * (1 + np.where(v < 0, *edge)) * 0.94
        on = np.abs(u) < reach
        for more, tone in ((9, BLUE), (6, CYAN), (3, WHITE)):
            c.put(on & (np.abs(v) < w + more * q * min(1, o + 0.3)) & (w + more * q > 0.6), tone)
        deep = on & (np.abs(v) < w)
        c.put(deep, NIGHT)
        flow = np.sin(u * 0.05 - i * 0.7 + 1.6 * np.sin(v * 0.1 + seed)) + 0.6 * np.sin(u * 0.11 + v * 0.16 + seed)
        c.put(deep & (flow > 0.5) & (np.abs(v) < w - 3), NAVY)
        c.put(deep & (flow > 1.05) & (np.abs(v) < w - 4), TEAL)
        c.put(deep & (v < -w + 5), INK)
        rng = random.Random(seed + 20)
        for k in range(16):  # stars in there
            su, sv, big = rng.uniform(-0.8, 0.8) * long, rng.uniform(-0.6, 0.6) * wide, (k + i) % 5 == 0
            r = 2.8 if big else 1.3
            c.put(deep & (np.abs(u - su) + np.abs(v - sv) < r), WHITE if k % 2 else AQUA)
    c.ink(NIGHT)
    return c


def bez(p, n=26):
    out = []
    for k in range(n + 1):
        t = k / n
        q = [np.array(v, float) for v in p]
        while len(q) > 1:
            q = [a + (b - a) * t for a, b in zip(q, q[1:])]
        out.append(q[0])
    return out


def toe(c, points, wide, lit, far, sgn, step=2):
    """A toe with scutes over its back; a long claw of gold at its end, bent inwards."""
    pts = bez(points)
    cut = 15
    s = Canvas()
    tones = (CYAN, AQUA, FOAM, WHITE) if lit else (NIGHT, NAVY, BLUE, STEEL) if far else (NAVY, BLUE, STEEL, AQUA)
    def band(rows, width, off, tone):
        left, right = [], []
        for k, p in rows:
            a = pts[min(k + 1, len(pts) - 1)] - pts[max(0, k - 1)]
            a = a / (np.linalg.norm(a) or 1)
            m = np.array((-a[1], a[0]))
            w = width(k)
            left.append(tuple(p + m * sgn * (w * off + w * (1 - abs(off)))))
            right.append(tuple(p + m * sgn * (w * off - w * (1 - abs(off)))))
        s.poly(left + right[::-1], tone)
    fleshy = [(k, p) for k, p in enumerate(pts[:cut + 1])]
    swell = lambda k: wide * (1 - 0.018 * k) * (1 + 0.16 * math.cos(k * math.tau / 5.6))
    band(fleshy, swell, 0, tones[0])
    band(fleshy, swell, 0.12, tones[1])
    band(fleshy, swell, 0.36, tones[2])
    for k in range(1 + step // 3, cut, step):  # scutes
        p, a = pts[k], pts[k + 1] - pts[k - 1]
        a = a / np.linalg.norm(a)
        m = np.array((-a[1], a[0]))
        w = swell(k)
        near_line(s, *(p + m * sgn * w * 0.9), *(p + m * sgn * w * 0.05 + a * 3), 1.0, tones[0])
        near_line(s, *(p + m * sgn * w * 0.8 + a * 2.4), *(p + m * sgn * w * 0.3 + a * 4), 1.1, tones[3])
    claw = [(k, p) for k, p in enumerate(pts) if k >= cut - 1]
    n = len(pts) - 1
    point = lambda k: wide * 0.98 * (1 - ((k - cut + 1) / (n - cut + 1)) ** 1.5) + 0.4
    gold = (GOLD, YOLK, PALE, WHITE) if lit else (UMBER, OCHRE, GOLD, PALE)
    for off, tone in ((0, gold[0]), (0.14, gold[1]), (0.4, gold[2]), (0.72, gold[3])):
        band(claw, point, off, tone)
    s.ink(INK)
    c.put(s.on, INK)
    c.rgb[s.on] = s.rgb[s.on]


def mixed(a, b, g):
    return [(OX + p[0] + (q[0] - p[0]) * g, OY + p[1] + (q[1] - p[1]) * g) for p, q in zip(a, b)]


NEAR = ([(-12, -92), (-84, -146), (-158, -70), (-142, 6), (-108, 36)], [(-12, -90), (-86, -132), (-124, -36), (-94, 56), (-14, 54)])
NEAR2 = ([(14, -92), (88, -146), (160, -74), (146, 2), (114, 30)], [(14, -90), (88, -132), (126, -42), (98, 46), (24, 36)])
MIDDLE = ([(0, -94), (-4, -78), (-2, -62), (4, -40), (8, -6)], [(0, -94), (-6, -82), (-6, -68), (0, -52), (6, -30)])
HIND = ([(10, -92), (52, -140), (104, -90), (98, -30), (70, -8)], [(10, -90), (56, -124), (92, -66), (76, 0), (26, 12)])
GRIP = (0, 0.05, -0.05, 0.42, 0.84, 1, 1, 1.05, 1.02, 1.02, 1.02, 1.02)


def foot(front, i):
    c = Canvas()
    g, lit = GRIP[i], i == 5
    if front:
        toe(c, mixed(*NEAR2, g), 18, lit, False, 1)
        toe(c, mixed(*NEAR, g), 19, lit, False, -1)
        # The ball of the foot, a plate of scales over the roots of the toes; then the toe that points at the viewer.
        for more, tone in ((3, INK), (0, NAVY if not lit else FOAM), (-4, BLUE if not lit else WHITE)):
            c.poly([(OX - 34 - more, OY - 100), (OX - 22 - more, OY - 116 - more), (OX + 22 + more, OY - 116 - more), (OX + 34 + more, OY - 100), (OX + 20 + more, OY - 76 + more), (OX - 20 - more, OY - 76 + more)], tone)
        for row in range(3):
            for k in range(4 - row % 2):
                x, y = OX + (k - (3 - row % 2) / 2) * 14, OY - 109 + row * 11
                c.poly([(x - 6, y - 4), (x + 5, y - 4), (x + 6, y + 2), (x, y + 6), (x - 6, y + 2)], STEEL if not lit else WHITE)
                c.poly([(x - 5, y - 4), (x + 1, y - 4), (x - 3, y + 2)], AQUA if not lit else WHITE)
        toe(c, mixed(*MIDDLE, g), 17, lit, False, 1, 5)
    else:
        toe(c, mixed(*HIND, g), 15, lit, True, 1)
        # The shank, then trousers of feathers that hang over each other; on top they blow off into wind.
        for w, dx, tone in ((17, 0, INK), (15, 0, NAVY), (10, -3, BLUE), (5, -6, STEEL)):
            near_line(c, OX + dx, OY - 128, OX + dx, OY - 92, w, tone if not lit else WHITE if w < 17 else INK)
        rng = random.Random(8)
        for row in range(6):
            y, n = -128 - row * 15, 5 + row
            for k in sorted(range(n), key=lambda k: -abs(k - (n - 1) / 2)):
                u = (k / (n - 1) - 0.5) * 2
                x = u * (22 + row * 8.5)
                sway = 0.09 * math.sin(i * 2.1 + row + k)
                tones = (SEA, SNOW, DARK, SNOW, DARK, SEA)[row] if row else SEA
                feather(c, OX + x, OY + y, math.pi / 2 - u * (0.42 + 0.05 * row) + sway, 38 + 2 * row, 11, tones if not lit else (AQUA, FOAM, WHITE, WHITE, WHITE), 0.1 * -u, row * 9 + k, 1, True)
        for k in range(9):  # wind
            u = (k / 8 - 0.5) * 2
            tongue(c, OX + u * 60, OY - 188 + 8 * u * u, -math.pi / 2 + u * 0.7 + 0.1 * math.sin(i * 2 + k), rng.uniform(12, 24), 8, 4 * (1 if (k + i) % 2 else -1), (NAVY, CYAN, FOAM) if k % 2 else (NAVY, BLUE, STEEL))
    if i > 7:
        c.on &= shards((i - 7) * 0.21, 23, 3 + front)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (44, 74, 74, 84, 93, 101, 107)[i]
    for k in range(16 if i > 1 else 22):
        a = k / (16 if i > 1 else 22) * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.2 if i < 2 else 0.54 + 0.07 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.5, 1) * (1 if i < 4 else 0.6), (13, 14, 11, 9, 7, 5, 3)[i], 16, (BLUE, CYAN, WHITE) if k % 2 else (NAVY, BLUE, AQUA))
    if i > 1:
        for k in range(6):
            a = (k + 0.5) / 6 * math.tau + rng.uniform(-0.14, 0.14)
            start = r * (0.6 + 0.09 * i)
            feather(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, (50, 52, 48, 42, 34)[i - 2], (12, 11, 9, 7, 5)[i - 2], (DARK, SEA, SNOW)[k % 3], 0.4, k, 2, True)
    else:
        a = np.arctan2(YY - OY, XX - OX)
        d = np.hypot(XX - OX, (YY - OY) / 0.9) / r / (1 + 0.24 * np.abs(np.sin(4.5 * a)))
        for share, tone in ((0.76, CYAN), (0.62, AQUA), (0.48, FOAM), (0.34, WHITE)):
            c.put(d < share, tone)
    c.ink(INK)
    return c


def plume(i):
    c, a = Canvas(), (-0.5, -0.05, 0.4, 0.05)[i]
    feather(c, OX - math.cos(a) * 17, OY - math.sin(a) * 17, a, 36, (9, 6, 9, 5)[i], (DARK, SEA, SNOW, SEA)[i], 0.6, 3, 1)
    c.ink(INK)
    return c


def main():
    clips = {name: [(maker, i) for i in range(n)] for name, maker, n in (('shade', shade, 4), ('turn', turn, 4), ('gust', gust, 6), ('rift', rift, 11), ('burst', burst, 7), ('plume', plume, 4))}
    bake('sky-talon', clips | {'leg': [(foot, False, i) for i in range(12)], 'toes': [(foot, True, i) for i in range(12)]})


if __name__ == '__main__':
    main()
