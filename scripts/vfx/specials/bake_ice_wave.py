"""Bakes the frozen breaker of the sea dragon's special (UL29, move 537) into the pixel part pack `ice-wave`.

    python scripts/vfx/specials/bake_ice_wave.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wave              a breaker as high as a house that curls over to the right: rises (5), rolls (3), freezes from its foot to its
                    claws (4), stands as ice (2), cracks (2), falls to pieces (4); the pivot is the floor under its claws
  sea               the water it stands in, on the floor: comes (3), runs (3), frozen (2), breaks (3)
  burst             the ice strikes: spears of ice out of the floor to all sides, hollow after two (7); the pivot is the floor
  chunk             a block of ice, tumbling (6); splinter (4); drop (4); flame   a cold flame (6)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, NAVY, BLUE, SEA, AQUA = rgb('0e1440', '1c3a9c', '2a62d4', '2fa4ec', '58d8fa')
PALE, WHITE = rgb('c2f4ff', 'ffffff')
DEEP, ICE, GLAZE, FROST = rgb('2c62b4', '5cb0ec', '9adcfa', 'dcfaff')


def facets(size, seed):
    """Irregular faces of ice: distance to the nearest and second nearest corner stone, and which tone the face has."""
    rng = random.Random(seed)
    near, second, tone = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for gy in range(-1, int(XX.shape[0] / size) + 2):
        for gx in range(-1, int(XX.shape[1] / size) + 2):
            x, y, t = (gx + rng.random()) * size, (gy + rng.random()) * size * 0.9, rng.randrange(6)
            d = np.abs(XX - x) * 0.8 + np.hypot(XX - x, YY - y) * 0.6
            closer = d < near
            second = np.where(closer, near, np.minimum(second, d))
            tone, near = np.where(closer, t, tone), np.where(closer, d, near)
    return near, second, tone


def curve(t, grown):
    """The back of the wave from its foot on the left, up and over to the hanging tip; t from 0 to 1."""
    pts = [(-138, -4), (-126, 60), (-92, 128), (-26, 168), (40, 150), (74, 112), (66, 78)]
    k = t * (len(pts) - 1)
    i = min(int(k), len(pts) - 2)
    u = k - i
    p = [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]]
    f = lambda a, b, c, d: 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
    x, y = f(*[q[0] for q in p]), f(*[q[1] for q in p])
    return x * (0.72 + 0.28 * grown) - 30 * (1 - grown), y * grown


def wave(i):
    c = Canvas()
    grown = (0.24, 0.46, 0.7, 0.9, 1)[i] if i < 5 else 1
    roll = i if i < 8 else 8
    ice = 0 if i < 8 else (0.3, 0.6, 0.86, 1.2)[min(i - 8, 3)]
    n = 44
    reach = 0.5 + 0.5 * grown
    line = [curve(k / n * reach, grown) for k in range(n + 1)]
    thick = [(66 * (1 - k / n) ** 0.9 + 11 + 26 * max(0, 1 - k / 7)) * (0.5 + 0.5 * grown) for k in range(n + 1)]
    def shape(shift, share):
        out = []
        for k in range(n + 1):
            (x, y), (a, b) = line[k], line[min(n, k + 1)] if k < n else line[k]
            if k == n:
                (a, b) = (2 * x - line[k - 1][0], 2 * y - line[k - 1][1])
            d = math.hypot(a - x, b - y) or 1
            nx, ny = (b - y) / d, -(a - x) / d  # to the hollow side
            out.append(((x + nx * thick[k] * shift, y + ny * thick[k] * shift), (x + nx * thick[k] * share, y + ny * thick[k] * share)))
        return [(OX + p[0], OY - p[1]) for p, _ in out] + [(OX + q[0], OY - q[1]) for _, q in reversed(out)]
    c.poly(shape(0, 1), NAVY)
    for shift, share, tone in ((0.06, 0.34, SEA), (0.34, 0.62, BLUE), (0.44, 0.52, AQUA), (0.7, 0.78, SEA), (0.02, 0.1, PALE)):
        c.poly(shape(shift, share), tone)
    c.ink(INK)
    rng = random.Random(3)
    for k in range(12, n + 1, 2):  # claws of foam along the crest, larger to the tip
        x, y = OX + line[k][0], OY - line[k][1]
        a = math.atan2(-(line[min(n, k + 1)][1] - line[k - 1][1]), line[min(n, k + 1)][0] - line[k - 1][0])
        t = k / n
        if grown < 0.5 and k % 4:
            continue
        tongue(c, x, y, a - 0.75 + 0.2 * math.sin(k + roll * 1.6), (16 + 22 * t) * (0.6 + 0.4 * grown), 8 + 3 * t, 9, (SEA, PALE, WHITE))
    for k in range(int(n * 0.72), n + 1, 2):
        x, y = OX + line[k][0], OY - line[k][1]
        for s in (0, 1):
            tongue(c, x - s * 9, y + s * 9, math.pi / 2 - 0.5 + 0.28 * math.sin(k * 1.3 + roll * 1.6), (22 + 10 * rng.random()) * grown, 8, 7, (SEA, PALE, WHITE))
    for k in range(9):  # foam at its foot
        x, q = OX - 158 + k * 14, rng.uniform(9, 14) * (1.25 if k < 8 else 0.8)
        for share, tone, off in ((1, SEA, 0), (0.72, PALE, 2), (0.4, WHITE, 3)):
            c.dot(x, OY - 2 - off, q + 2, lambda X, Y: np.hypot(X - x, Y - OY + 2 + off) < q * share, tone)
    c.ink(INK)
    if ice:  # it freezes upwards: the same shape in solid facets, icicles under the crest
        up = (OY - YY) / 176
        front = up < ice + 0.05 * np.sin(XX * 0.2) + 0.03 * np.sin(XX * 0.53)
        near, second, tone = facets(26, 11)
        hard = c.on & front
        for m, col in enumerate((ICE, GLAZE, ICE, DEEP, GLAZE, ICE)):
            c.put(hard & (tone == m), col)
        c.put(hard & (second - near < 1.5), FROST)
        edge = c.on & front & ~np.roll(c.on, 5, axis=0)
        c.put(edge, WHITE)
        if ice > 0.7:
            for k in range(16, n + 1, 3):
                x, y = OX + line[k][0] + 6, OY - line[k][1] + thick[k] * 0.8
                tongue(c, x, y, math.pi / 2, (26 + 22 * ((k * 7) % 5) / 4), 7, 0, (DEEP, GLAZE, WHITE))
        c.ink(INK)
    if i in (14, 15):
        g = shards(0.02 if i == 14 else 0.1, 34, 5)
        cut = c.on & ~g
        c.put(cut, WHITE if i == 14 else NAVY)
    if i > 15:
        c.on &= shards((i - 15) / 4.5, 31, 5)
        c.ink(INK)
    return c


def sea(i):
    c = Canvas()
    t = (0.45, 0.8, 1)[i] if i < 3 else 1
    ice = i > 5
    x, y = (XX - OX) / (168 * t), (YY - OY) / (40 * t)
    d = np.hypot(x, y) + 0.05 * np.sin(np.arctan2(y, x) * 9 + i)
    for r, tone in ((1, NAVY), (0.94, DEEP if ice else BLUE), (0.72, ICE if ice else SEA), (0.4, GLAZE if ice else BLUE)):
        c.put(d < r, tone)
    for k in range(3):
        c.put((np.abs(d - (0.3 + 0.24 * k + 0.08 * (i % 3))) < 0.025) & (np.sin(np.arctan2(y, x) * 4 + k * 2 + i) > 0), WHITE if ice else PALE)
    if ice:
        g = shards(0.03, 30, 2)
        c.put(c.on & ~g, FROST)
    if i > 7:
        c.on &= shards((i - 7) / 3.4, 26, 2)
    c.ink(INK)
    return c


def spear(c, x, y, a, long, wide):
    """A crystal: two long facets and a bevelled tip."""
    ux, uy = math.cos(a), math.sin(a)
    P = lambda f, s: (x + ux * long * f - uy * wide * s, y + uy * long * f + ux * wide * s)
    c.poly([P(-0.02, -1), P(0.7, -1.25), P(1.05, 0), P(0.7, 1.25), P(-0.02, 1)], NAVY)
    c.poly([P(0, -0.7), P(0.7, -1), P(1, 0), P(0.7, 1), P(0, 0.7)], DEEP)
    c.poly([P(0, -0.6), P(0.69, -0.84), P(0.96, 0), P(0, 0)], GLAZE)
    c.poly([P(0.02, -0.3), P(0.66, -0.46), P(0.68, -0.2), P(0.02, -0.1)], WHITE)
    c.poly([P(0.69, -0.84), P(0.96, 0), P(0.7, 0.1)], FROST)


def burst(i):
    c = Canvas()
    rng = random.Random(8)
    long = (70, 128, 138, 124, 100, 66, 34)[i]
    part = (0, 0, 0.36, 0.5, 0.62, 0.74, 0.86)[i]
    S = []
    for k in range(17):
        u = k / 16 * 2 - 1
        if abs(u) < part:
            continue
        S.append((u, rng.uniform(0.66, 1.1), rng.uniform(9, 14)))
    for u, l, w in sorted(S, key=lambda s: -abs(s[0]) if i < 2 else abs(s[0])):
        spear(c, OX + u * (62 + 10 * i), OY + 12 * (1 - u * u), -math.pi / 2 + u * 1.05, long * l, w * (1 - 0.07 * i))
    c.ink(INK)
    if i > 3:
        c.on &= shards((i - 3) / 3.8, 22, 4)
        c.ink(INK)
    if not c.on.any():
        spear(c, OX + 90, OY, -0.4, 12, 4)
    return c


def bit(kind, i):
    c = Canvas()
    if kind == 0:
        a = i * math.pi / 6
        pts = [(math.cos(a + b) * r, math.sin(a + b) * r) for b, r in ((0, 17), (1, 13), (2.1, 16), (3.1, 12), (4.2, 17), (5.2, 13))]
        c.poly([(OX + x, OY + y) for x, y in pts], ICE)
        c.poly([(OX, OY)] + [(OX + x, OY + y) for x, y in pts[:3]], GLAZE)
        c.poly([(OX, OY)] + [(OX + x, OY + y) for x, y in pts[4:]], DEEP)
        c.poly([(OX - 7, OY - 8), (OX - 1, OY - 10), (OX - 3, OY - 4)], WHITE)
    elif kind == 1:
        spear(c, OX - 10, OY, i * 0.8 - 1.2, 24 - 3 * i, 5)
    elif kind == 2:
        tongue(c, OX, OY + 4, -math.pi / 2, (20, 17, 12, 7)[i], (6, 5.6, 4.4, 3)[i], 0, (BLUE, AQUA, WHITE))
    else:
        t = (0.5, 0.8, 1, 0.94, 0.7, 0.4)[i]
        for dx, l, w in ((-9, 34, 8), (9, 30, 8), (0, 52, 12)):
            tongue(c, OX + dx * t, OY, -math.pi / 2 + dx * 0.02, l * t, w * t, 6 * math.sin(i * 1.5 + dx), (BLUE, AQUA, WHITE))
    c.ink(INK)
    return c


def main():
    counts = {'wave': (wave, 20), 'sea': (sea, 11), 'burst': (burst, 7)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('ice-wave', {**clips, 'chunk': [(bit, 0, i) for i in range(6)], 'splinter': [(bit, 1, i) for i in range(4)], 'drop': [(bit, 2, i) for i in range(4)], 'flame': [(bit, 3, i) for i in range(6)]})


if __name__ == '__main__':
    main()
