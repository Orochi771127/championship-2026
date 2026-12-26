"""Bakes the bouquet of the flower-tassel princess' special (GR34, move 124) into the pixel part pack `ribbon-bouquet`.

    python scripts/vfx/specials/bake_ribbon_bouquet.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  toss              the bouquet turning over in the air, the pivot is its middle (6)
  bunch             it stands, twice as tall as a partner, the pivot is 90 above the floor: tied (2), the bow comes loose (2),
                    it opens (2), wide open and shining (2), its flowers fly apart (6); 14
  band-b, band-f    the loose ribbon winding round the foe, its back and front half (6 each)
  petals            the blow: great petals thrown out, hollow (7)
  mist              perfumed mist with a hole where the foe stands (8)
  flower, petal, puff    what flies (4, 4 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, WINE, RED, CORAL, ORANGE, PEACH = rgb('220e26', '8c1838', 'e62c44', 'ff5c50', 'ffa03c', 'ffd29a')
PLUM, PURPLE, MAGENTA, PINK, BLUSH = rgb('46145a', '8a2494', 'd83cae', 'ff7ccc', 'ffc8ea')
DEEP, PINE, TEAL, MINT, YOLK, WHITE = rgb('0e3a4a', '16666a', '2ea89c', '7ce0c0', 'ffe23c', 'fffbe4')


def petal(c, x, y, a, long, wide, tones, curl=0):
    tongue(c, x - math.cos(a) * 1.4, y - math.sin(a) * 1.4, a, long + 3, wide + 1.8, curl, (INK,))
    tongue(c, x, y, a, long, wide, curl, tones)


def lily(c, x, y, r, turn, hot=False):
    """A red flower with six petals and long stamens with yellow tips, like the tassels of her hair."""
    if r < 4:
        return
    tones = (RED, CORAL, ORANGE) if not hot else (CORAL, ORANGE, YOLK)
    for ring in (1, 0):
        for k in range(3):
            a = turn + (k + ring * 0.5) * math.tau / 3
            petal(c, x, y, a, r * (1.06 if ring else 1), r * 0.36, (WINE, *tones[:2]) if ring and not hot else tones, r * 0.12)
    disc(c, x, y, r * 0.2, ((1, INK), (0.7, YOLK)))
    if r > 13:
        for k in range(3):
            a = turn + 0.5 + k * math.tau / 3
            ex, ey = x + math.cos(a) * r * 0.55, y + math.sin(a) * r * 0.55
            near_line(c, x, y, ex, ey, 1.2, PEACH)
            disc(c, ex, ey, max(2.4, r * 0.1), ((1, INK), (0.7, YOLK)))


def rose(c, x, y, r, turn, hot=False, violet=False):
    """A round full flower, petal over petal."""
    if r < 3:
        return
    dark, mid, pale, top = (PLUM, PURPLE, MAGENTA, PINK) if violet else (PURPLE, MAGENTA, PINK, BLUSH)
    if hot:
        dark, mid, pale, top = mid, pale, top, WHITE
    for n, (far, size, count) in enumerate(((0.62, 0.52, 6), (0.36, 0.42, 5), (0.1, 0.3, 3))):
        for k in range(count):
            a = turn + (k + n * 0.5) * math.tau / count
            px, py = x + math.cos(a) * r * far, y + math.sin(a) * r * far
            disc(c, px, py, r * size + 1.4, ((1, INK if n == 0 else dark),))
            disc(c, px, py, r * size, ((1, (dark, mid, pale)[n]),))
            disc(c, px - r * 0.07, py - r * 0.09, r * size * 0.74, ((1, (mid, pale, top)[n]),))
    disc(c, x, y, r * 0.16, ((1, dark),))


def tassel(c, pts, w, tone=RED, lit=CORAL):
    """A curved stalk with a yellow tip."""
    path = []
    (x0, y0), (x1, y1), (x2, y2) = pts
    for k in range(13):
        t = k / 12
        path.append(((1 - t) ** 2 * x0 + 2 * t * (1 - t) * x1 + t * t * x2, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * y1 + t * t * y2))
    for r, off, colour in ((w + 1.8, 0, INK), (w, 0, tone), (w * 0.4, -w * 0.4, lit)):
        for p, q in zip(path, path[1:]):
            near_line(c, p[0] + off, p[1] + off, q[0] + off, q[1] + off, r, colour)
    disc(c, x2, y2, w * 2.3, ((1, INK), (0.74, ORANGE)))
    disc(c, x2 - w * 0.3, y2 - w * 0.3, w * 1.2, ((1, YOLK),))
    disc(c, x2 - w * 0.6, y2 - w * 0.6, w * 0.5, ((1, WHITE),))


# x, height, size, kind (0 lily, 1 rose, 2 violet rose); the first are the furthest back.
FLOWERS = ((-60, 178, 27, 2), (62, 176, 27, 2), (-31, 202, 25, 1), (34, 204, 25, 1), (-86, 144, 24, 1), (87, 142, 24, 1), (0, 220, 24, 2), (-50, 146, 34, 0), (51, 145, 34, 0), (0, 178, 44, 0), (-20, 128, 24, 2), (22, 128, 24, 1))
STALKS = ((-44, 190, -62, 236, -92, 226), (44, 190, 60, 240, 94, 224), (-18, 212, -30, 262, -48, 256), (18, 212, 34, 264, 46, 258), (0, 226, 4, 262, 0, 274))


def bouquet(c, at, turn, s, open_=0.0, loose=0, away=0.0, hot=False, breath=0.0):
    """Drawn through `at` (its own upright measures -> the picture), `s` its size. `open_`: how far it has opened."""
    a = lambda b: b + turn
    size = max(0.0, 1 - away * 1.05)
    spread = lambda x, h: (x * (1 + 0.42 * open_ + 0.72 * away), 96 + (h - 96) * (1 + 0.06 * open_ + 0.16 * away) - 34 * open_ * abs(x) / 90 - 46 * away * away + breath * (1 if x > 0 else -1))
    line = lambda x0, h0, x1, h1, r, tone: near_line(c, *at(x0, h0), *at(x1, h1), r * s, tone)
    # Stems, in a bundle, cut at their ends.
    if away < 0.4:
        for r, off, tone in ((6 * size, 0, INK), (4 * size, 0, PINE), (1.6 * size, -1.4, MINT)):
            for x in (-26, -13, 0, 13, 26):
                line(x * 0.3 + off, 74, x * 1.15 + off, 6 + abs(x) * 0.2, r, tone)
    # Stalks and leaves behind.
    for x0, h0, x1, h1, x2, h2 in STALKS:
        if size > 0.2:
            tassel(c, [at(*spread(x0, h0)), at(*spread(x1, h1)), at(*spread(x2, h2))], 4.2 * s * size)
    for x, h, b, long in ((-66, 118, -2.76, 52), (66, 118, -0.38, 52), (-60, 160, -2.3, 46), (60, 160, -0.84, 46), (-92, 122, 2.9, 38), (92, 122, 0.24, 38)):
        px, ph = spread(x, h)
        petal(c, *at(px, ph), a(b), long * s * size, 13 * s * size, (PINE, TEAL, MINT), (6 if x < 0 else -6) * s)
    # The paper behind the flowers, then the flowers, then the paper before them.
    def paper(front):
        w, h = 74 + 44 * open_, 134 - 34 * open_
        for side in (-1, 1) if not front else (1, -1):
            if front:
                shut = ((14, 66), (70, 128), (46, 104), (22, 114), (-7, 94), (-12, 66))  # opened, it folds over and hangs down
                wide = ((12, 78), (78, 104), (122, 78), (104, 58), (74, 66), (2, 62))
                pts = [(side * (p[0] + (q[0] - p[0]) * open_), p[1] + (q[1] - p[1]) * open_) for p, q in zip(shut, wide)]
            else:
                pts = [(side * 10, 66), (side * (w + 12), h - 4), (side * (w - 2), h + 16), (side * w * 0.66, h + 4), (side * w * 0.3, h + 22), (0, h + 8), (0, 66)]
            shape = [at(*p) for p in pts]
            mx, my = sum(p[0] for p in shape) / len(shape), sum(p[1] for p in shape) / len(shape)
            grow = lambda k: [(mx + (p[0] - mx) * k, my + (p[1] - my) * k) for p in shape]
            c.poly(grow(1.05), INK)
            c.poly(shape, YOLK)
            c.poly(grow(0.92), (TEAL if side < 0 else PINE) if front else DEEP)
            if front and open_ < 0.3:
                for q in (0.28, 0.62):  # folds
                    line(side * 6, 74, side * 70 * q, 98 + 6 * q, 1.4, MINT if side < 0 else TEAL)
    gone = away > 0
    if not gone:
        paper(False)
    for x, h, r, kind in FLOWERS:
        px, ph = spread(x, h)
        spot, big = at(px, ph), r * s * size * (1 + 0.2 * open_)
        if kind == 0:
            lily(c, *spot, big, a(x * 0.02 - 1.57 + away * 2), hot)
        else:
            rose(c, *spot, big, a(x * 0.05 + away * 2), hot, kind == 2)
    if not gone:
        paper(True)
        # The skirt of the paper under the bow.
        for side in (-1, 1):
            c.poly([at(side * -2, 70), at(side * 17, 70), at(side * 46, 22), at(side * 30, 28), at(side * 18, 16), at(side * 2, 26)], INK)
            c.poly([at(0, 68), at(side * 15, 68), at(side * 42, 25), at(side * 30, 31), at(side * 18, 20), at(side * 1, 29)], TEAL if side < 0 else PINE)
    # The bow.
    if loose < 3 and not gone:
        for side in (-1, 1):
            long = (64, 52, 34)[loose]
            loop = [(side * 8, 68), (side * long * 0.62, 96 - 6 * loose), (side * long, 88 - 14 * loose), (side * (long + 4), 62 - 14 * loose), (side * long * 0.66, 54 - 8 * loose)]
            tail = [(side * 6, 64), (side * 40, 38), (side * (80 + 8 * loose), 34 - 9 * loose), (side * (98 + 10 * loose), 18 - 5 * loose), (side * (84 + 8 * loose), 14 - 4 * loose), (side * 34, 20)]
            for pts, tones in ((tail, (PURPLE, MAGENTA)), (loop, (MAGENTA, PINK))):
                shape = [at(*p) for p in pts]
                mx, my = sum(p[0] for p in shape) / len(shape), sum(p[1] for p in shape) / len(shape)
                for k, tone in ((1.16, INK), (1.06, YOLK), (0.9, tones[0])):
                    c.poly([(mx + (p[0] - mx) * k, my + (p[1] - my) * k) for p in shape], tone)
                c.poly([(mx + (p[0] - mx) * 0.62 - 2 * s, my + (p[1] - my) * 0.5 - 4 * s) for p in shape], tones[1])
        for r, tone in ((15, INK), (12.6, YOLK), (10.6, MAGENTA)):
            disc(c, *at(0, 67), r * s, ((1, tone),))
        disc(c, *at(-3, 70), 5 * s, ((1, BLUSH),))


def bunch(i):
    c = Canvas()
    open_ = (0, 0, 0, 0.12, 0.42, 0.8, 1, 1, 1, 1, 1, 1, 1, 1)[i]
    away = 0 if i < 8 else (0.12, 0.3, 0.48, 0.64, 0.78, 0.88)[i - 8]
    at = lambda x, h: (OX + x, OY + 90 - h)
    bouquet(c, at, 0, 1, open_, (0, 0, 1, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3)[i], away, i in (7, 8), (0, 2.4, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0)[i])
    c.ink(INK)
    return c


def toss(i):
    c, a, s = Canvas(), i * math.pi / 3, 0.7
    def at(x, h):
        px, py = x * s, -(h - 128) * s
        return OX + px * math.cos(a) - py * math.sin(a), OY + px * math.sin(a) + py * math.cos(a)
    bouquet(c, at, a, s)
    c.ink(INK)
    return c


def band(front, i):
    """The ribbon in the air: one and a half turns round the foe, wide where it comes to the front."""
    c = Canvas()
    whole = (0.35, 0.7, 1, 1, 0.7, 0.35)[i]
    n, turn = 90, i * 0.8
    for r, off, tone in ((9, 0, INK), (7.2, 0, YOLK), (5.4, 0, MAGENTA), (2.4, -1.8, PINK)):
        last = None
        for k in range(n + 1):
            t = k / n
            a = turn + t * math.tau * 1.6
            if (math.sin(a) >= -0.02) != front or not (0.5 - whole / 2 <= t <= 0.5 + whole / 2):
                last = None
                continue
            far = 88 + 14 * math.sin(t * 9 + i)
            x, y = OX + math.cos(a) * far, OY + math.sin(a) * far * 0.34 + 46 - 92 * t + 5 * math.sin(t * 21 + i * 1.3)
            fat = (0.55 + 0.45 * abs(math.sin(a * 1.5 + 0.6))) * min(1, 6 * (t - 0.5 + whole / 2) + 0.3, 6 * (0.5 + whole / 2 - t) + 0.3)
            if last:
                near_line(c, last[0], last[1] + off, x, y + off, max(0.8, r * fat), tone)
            last = x, y
    c.ink(INK)
    return c


def petals(i):
    c = Canvas()
    r = (40, 72, 88, 100, 110, 118, 124)[i]
    for ring, count, tones in ((1, 12, (PURPLE, MAGENTA, PINK)), (0, 12, (RED, CORAL, ORANGE))):
        for k in range(count):
            a = (k + ring * 0.5) / count * math.tau + 0.12 * math.sin(k * 2.7)
            start = r * (0.14 if i < 2 else 0.52 + 0.055 * i) * (1.1 if ring else 1)
            petal(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9, a + 0.05 * i, r * (0.78 if ring else 0.62) * (1, 1, 0.9, 0.74, 0.56, 0.4, 0.24)[i], (17, 19, 17, 14, 10.5, 7, 4)[i], tones, 5 * (1 if k % 2 else -1))
    if i < 2:
        disc(c, OX, OY, r * 0.5, ((1, YOLK), (0.72, WHITE)))
    c.ink(INK)
    return c


def puffs_of(i):
    rng, out = random.Random(8), []
    ring, fat = (62, 76, 88, 97, 105, 111, 116, 120)[i], (24, 32, 34, 32, 26, 19, 12, 6)[i]
    for k in range(28):
        a = k / 28 * math.tau + rng.uniform(-0.12, 0.12)
        s = (rng.uniform(0.9, 1.22) if k % 3 == 0 else rng.uniform(0.44, 0.76)) * (0.78 if math.sin(a) > 0.3 else 1.04)
        far = ring * (1 if k % 3 == 0 else rng.choice((0.9, 1.0, 1.2)))
        out.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.8 - 6, fat * s, k))
    return out, fat


def mist(i):
    """Billows of scent in a ring, a curl in each great one, small flowers carried in them."""
    c = Canvas()
    puffs, fat = puffs_of(i)
    for share, dx, dy, tone in ((1.08, 0, 0.08, PURPLE), (0.95, -0.03, -0.06, MAGENTA), (0.74, -0.13, -0.24, PINK), (0.46, -0.24, -0.44, BLUSH)):
        for x, y, r, k in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), 0.94)
            if share < 0.9:
                disc(c, x + (dx + 0.42) * r, y + (dy + 0.1) * r, r * share * 0.62, ((1, tone),), 0.9)
    for x, y, r, k in puffs:
        if k % 3 == 0 and r > 12:  # curls
            for n in range(22):
                a, far = 0.6 + n * 0.27 + k, r * (0.62 - n * 0.024)
                disc(c, x + math.cos(a) * far + r * 0.1, y + math.sin(a) * far * 0.9 + r * 0.12, max(1, r * 0.055), ((1, MAGENTA),))
        elif k % 7 == 1 and r > 6:
            small(c, x, y - r * 0.3, min(10, r * 0.8), k)
    c.ink(PLUM)
    return c


def small(c, x, y, r, k):
    tones = ((WINE, RED, CORAL), (PURPLE, MAGENTA, PINK), (PINE, TEAL, MINT))[k % 3]
    for n in range(5):
        a = k + n * math.tau / 5
        disc(c, x + math.cos(a) * r * 0.58, y + math.sin(a) * r * 0.58, r * 0.5 + 1.4, ((1, INK),))
    for n in range(5):
        a = k + n * math.tau / 5
        disc(c, x + math.cos(a) * r * 0.58, y + math.sin(a) * r * 0.58, r * 0.5, ((1, tones[1]), (0.55, tones[2])))
    disc(c, x, y, r * 0.3, ((1, YOLK),))


def flower(i):
    c = Canvas()
    small(c, OX, OY, 13, (0, 1, 3, 4)[i])
    c.ink(INK)
    return c


def leaf(i):
    c, a = Canvas(), i * 0.8 + 0.3
    tongue(c, OX - math.cos(a) * 9, OY - math.sin(a) * 9, a, 20, (7, 4.4, 6.4, 3.4)[i], 4, ((RED, CORAL, PEACH), (MAGENTA, PINK, BLUSH))[i % 2])
    c.ink(INK)
    return c


def puff(i):
    c = Canvas()
    for dx, dy, r, tone in ((0, 0, 1, MAGENTA), (-0.7, 0.24, 0.66, MAGENTA), (0.74, 0.22, 0.6, MAGENTA), (-0.12, -0.2, 0.74, PINK), (-0.74, 0.1, 0.42, PINK), (0.66, 0.08, 0.4, PINK), (-0.24, -0.36, 0.42, BLUSH)):
        disc(c, OX + dx * 14, OY + dy * 14, r * (8, 12, 13, 10, 6)[i], ((1, tone),), 0.9)
    if i > 2:
        c.on &= shards((i - 2) * 0.24, 9, 3)
    c.ink(PLUM)
    return c


def main():
    counts = {'toss': (toss, 6), 'bunch': (bunch, 14), 'petals': (petals, 7), 'mist': (mist, 8), 'flower': (flower, 4), 'petal': (leaf, 4), 'puff': (puff, 5)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('ribbon-bouquet', {**clips, 'band-b': [(band, False, i) for i in range(6)], 'band-f': [(band, True, i) for i in range(6)]})


if __name__ == '__main__':
    main()
