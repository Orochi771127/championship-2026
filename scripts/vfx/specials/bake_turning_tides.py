"""Bakes the water of three 3v3 moves, 大漩渦 (pb-316), 泥水巨浪 (pb-187) and 翻身回轉 (pb-103), into the pixel part pack `turning-tides`.

    python scripts/vfx/specials/bake_turning_tides.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  whirlpool         a funnel of water in the floor round the foe: opens (4), turns (8), closes (4); 16, pivot in its middle
  whirlpool-lip     the front edge of the same water, which stands before the foe; the same 16
  mud-wave          a wave of mud that curls over to the right, never still; 6, pivot at the floor under its crest
  flip-wheel        the water that goes round with a somersault to the right; 6, pivot in its middle
  flip-heel         the blow at its end, from over the head down in front; 7, pivot in the middle of the body
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, rgb

SEA, NAVY, BLUE, SKY, AQUA, FOAM = rgb('0a1e48', '123c92', '1f74d0', '44aef0', '8ee0fa', 'effcff')
MIRE, UMBER, BROWN, CLAY, SAND, CREAM = rgb('2a170d', '56321a', '855228', 'b57a40', 'dcae70', 'f8e6c0')


def pool(i, lip=False):
    c = Canvas()
    size = (0.34, 0.62, 0.86, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.92, 0.74, 0.5, 0.26)[i]
    far, deep, turn = 128 * size, 34 * size, i * 0.62
    x, y = XX - OX, YY - OY
    d = np.hypot(x, y / 0.5)
    for _ in range(7):  # the rings of a funnel lie the deeper the smaller they are
        d = np.hypot(x, (y - deep * np.clip(1 - d / far, 0, 1) ** 1.6) / 0.5)
    a = np.arctan2((y - deep * np.clip(1 - d / far, 0, 1) ** 1.6) / 0.5, x)
    q = d / far
    swirl = np.mod((a - turn + 2.6 * np.log(np.clip(q, 0.05, 2))) / math.tau * 3, 1)
    edge = 1 + 0.05 * np.sin(3 * (a - turn)) + 0.025 * np.sin(8 * a + i)
    if lip:
        crest = 11 * size * (0.7 + 0.3 * np.sin(3 * (a - turn) + 1))
        rim = np.clip(np.hypot(x, (y + 2) / 0.5) / far, 0, 9)
        front = y > far * 0.16
        up = np.abs(np.hypot(x, y / 0.5) - far * edge)
        c.put(front & (up < crest * 1.5), NAVY)
        c.put(front & (up < crest * 1.15), BLUE)
        c.put(front & (np.hypot(x, (y + 3) / 0.5) - far * edge < crest * 0.5) & (rim > 0.9) & (up < crest * 1.1), SKY)
        c.put(front & (np.abs(np.hypot(x, (y + 4) / 0.5) - far * edge) < crest * 0.45), FOAM)
    else:
        c.put(q < edge * 1.03, NAVY)
        c.put(q < edge, BLUE)
        c.put((q < 0.72), NAVY)
        c.put((q < 0.36), SEA)
        for lo, hi, tone in ((0.0, 0.46, SKY), (0.06, 0.3, AQUA), (0.1, 0.2, FOAM)):
            wide = np.clip(0.35 + 0.75 * q, 0, 1)
            c.put((q < edge * 0.97) & (q > 0.17) & (swirl > lo) & (swirl < lo + (hi - lo) * wide), tone)
        c.put((q < 0.17), SEA)
        c.put((np.abs(q - edge) < 0.045) & (y < far * 0.2), FOAM)
    rng = random.Random(5 if lip else 9)
    for k in range(9 if lip else 14):  # foam torn off the edge
        b = rng.uniform(0.25, 2.9) if lip else rng.uniform(0, math.tau) + turn * 0.9
        r = far * (rng.uniform(0.98, 1.1) if lip else rng.uniform(0.5, 1.02))
        hop = (6 + 10 * abs(math.sin(i * 0.9 + k * 2.1))) * size if lip else 0
        disc(c, OX + math.cos(b) * r, OY + math.sin(b) * r * 0.5 - hop, rng.uniform(1.8, 4.6) * (0.5 + 0.5 * size), ((1, AQUA), (0.6, FOAM)))
    c.ink(SEA)
    return c


def froth(c, blobs, tones):
    """Blobs that run into one another: every tone goes over all of them before the next."""
    for n, tone in enumerate(tones):
        for x, y, r in blobs:
            size = r * (1, 0.74, 0.4)[n]
            if size > 1:
                disc(c, x - n * r * 0.1, y - n * r * 0.14, size, ((1, tone),))


def bow(points, n=26):
    """A smooth way through the points."""
    p = np.array([points[0], *points, points[-1]], float)
    out = []
    for s in range(1, len(p) - 2):
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * p[s] + (p[s + 1] - p[s - 1]) * t + (2 * p[s - 1] - 5 * p[s] + 4 * p[s + 1] - p[s + 2]) * t * t + (3 * p[s] - p[s - 1] - 3 * p[s + 1] + p[s + 2]) * t ** 3))
    return np.array(out + [p[-2]])


def mud(i):
    c, w = Canvas(), i / 6 * math.tau
    lift, nod = 4 * math.sin(w), 4 * math.cos(w)
    tip = (74 + nod, -92 + lift)
    back = bow(((-112, 0), (-74, -22 + lift), (-44, -76), (-14, -128 + lift), (26, -150), (62, -134 + lift), tip))
    face = bow(((62, 0), (30, -10), (8, -34), (4, -66), (20, -92), (46, -102 + lift), tip))
    at = lambda s: [(OX + p[0], OY + p[1]) for p in back + (face - back) * s]
    cuts = [0, 0.13, 0.26, 0.42, 0.56, 0.7, 0.84, 1]
    tones = [UMBER, BROWN, CLAY, BROWN, CLAY, BROWN, UMBER]
    for lo, hi, tone in zip(cuts, cuts[1:], tones):
        s0, s1 = (v if v in (0, 1) else v + 0.035 * math.sin(w + v * 20) for v in (lo, hi))
        c.poly(at(s0) + at(s1)[::-1], tone)
    for s, a, b in ((0.2, 0.2, 0.86), (0.48, 0.1, 0.7), (0.64, 0.3, 0.94)):  # light runs up its back
        way = at(s + 0.02 * math.sin(w + s * 9))
        n = len(way)
        for k in range(int(n * a), int(n * b)):
            if (k / n * 5 - i / 6 + s * 3) % 1 < 0.55:
                disc(c, *way[k], 2.6 * math.sin(math.pi * (k / n - a) / (b - a)) + 0.5, ((1, SAND),))
    rng = random.Random(3)
    crest = at(0)
    foam = []
    for k in range(22):  # foam on the crest and in front of the foot
        x, y = crest[int(len(crest) * (0.46 + 0.54 * k / 22))]
        foam.append((x + rng.uniform(-4, 4), y + rng.uniform(-2, 5), rng.uniform(4, 10.5) * (1 + 0.2 * math.sin(w + k * 2))))
    for k in range(17):
        foam.append((OX - 78 + k * 9.4 + 3 * math.sin(w + k), OY - 3 + rng.uniform(-4, 3), rng.uniform(4, 9)))
    froth(c, foam, (CLAY, SAND, CREAM))
    for k in range(9):  # clods thrown off it
        u = (i / 6 + rng.random()) % 1
        x, y = OX + rng.uniform(-10, 60) + u * 44, OY - rng.uniform(112, 150) - 34 * math.sin(math.pi * u) + 50 * u * u
        disc(c, x, y, rng.uniform(2.4, 5.2) * (1 - 0.5 * u), ((1, BROWN), (0.6, SAND)))
    c.ink(MIRE)
    return c


def crescent(c, middle, long, r, thick, tones, x0=OX, y0=OY):
    """A blade of water on a circle; its head is at `middle` + `long`, its tail thin behind."""
    a, d = np.arctan2(YY - y0, XX - x0), np.hypot(XX - x0, YY - y0)
    q = 1 - np.mod(middle + long - a, math.tau) / long
    on = q > 0
    w = thick * np.sin(np.clip(np.clip(q, 0, 1) ** 1.5, 0, 1) * math.pi * 0.95)
    for share, shift, tone in tones:
        c.put(on & (np.abs(d - r + shift * w) < w * share * 0.5), tone)


WATER = ((1.24, 0, SEA), (1.06, 0, NAVY), (0.9, 0, BLUE), (0.62, -0.1, SKY), (0.34, -0.2, AQUA), (0.17, -0.27, FOAM))


def torn(c, ends, seed, spray):
    """White water where a blade ends."""
    rng, blobs = random.Random(seed), []
    for b, r, thick in ends:
        for k in range(11):
            u = rng.uniform(-0.5, 0.18)
            blobs.append((OX + math.cos(b + u) * (r + rng.uniform(-0.5, 0.6) * thick), OY + math.sin(b + u) * (r + rng.uniform(-0.5, 0.6) * thick), rng.uniform(2.6, 7.4) * (thick / 30) ** 0.6))
        for k in range(spray):
            u, far = rng.uniform(-1.2, 0.5), rng.uniform(1.16, 1.5)
            blobs.append((OX + math.cos(b + u) * r * far, OY + math.sin(b + u) * r * far, rng.uniform(1.6, 4)))
    froth(c, blobs, (SKY, AQUA, FOAM))


def wheel(i):
    c, turn = Canvas(), i / 6 * math.pi
    for r, thick, late in ((70, 34, 0), (50, 17, 0.9)):
        for k in range(2):
            crescent(c, turn + k * math.pi - late, 2.75, r, thick, WATER)
    torn(c, [(turn + k * math.pi + 2.75, 70, 30) for k in range(2)], 8, 6)
    c.ink(SEA)
    return c


def heel(i):
    c = Canvas()
    head = (-1.0, -0.2, 0.42, 0.7, 0.82, 0.9, 0.95)[i]
    long = (1.2, 2.1, 2.5, 2.2, 1.6, 1.0, 0.5)[i]
    thick = (34, 50, 56, 46, 32, 19, 9)[i]
    crescent(c, head - long, long, 104, thick, WATER)
    crescent(c, head - long * 0.9, long * 0.8, 72, thick * 0.4, WATER)
    torn(c, [(head, 104, thick * 0.9)], 12, 9)
    c.ink(SEA)
    return c


if __name__ == '__main__':
    bake('turning-tides', {
        'whirlpool': [(pool, i) for i in range(16)], 'whirlpool-lip': [(pool, i, True) for i in range(16)],
        'mud-wave': [(mud, i) for i in range(6)],
        'flip-wheel': [(wheel, i) for i in range(6)], 'flip-heel': [(heel, i) for i in range(7)],
    })
