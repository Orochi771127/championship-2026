"""Bakes the boulder and the flower of the crystal gravel soldier's special (GR15, move 88) into the pixel part pack `crystal-bloom`.

    python scripts/vfx/specials/bake_crystal_bloom.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  boulder           a rock full of crystals, bigger than its master, the pivot in its middle: comes out of the floor (3; the
                    floor is CUTS below the pivot), then turns (8 steps of 45 degrees); 11
  bloom             the flower it becomes, behind the foe, its root at the pivot: bud and opens (4), light runs over it (4),
                    breaks (5); 13
  sepal             its low petals before the foe, the same 13
  burst             the blow: a star of splinters, hollow after two pictures (6)
  hole              the torn floor (6)
  dust              stones and dust that roll outwards (6)
  shard             splinters, amber (4 turns) and cyan (4 turns); 8
  stone             gravel (4 turns)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb

INK, SOOT, DARK, ROCK, GREY, LIGHT, PALE = rgb('1c1416', '3a2e30', '5c4a48', '86706a', 'aa948a', 'cdb9aa', 'eadccd')
AMBER = rgb('9a5210', 'dd8c18', 'ffc434', 'ffe98a')
CYAN = rgb('0c6a90', '14aede', '56ecff', 'd2feff')
WHITE = rgb('ffffff')[0]
CUTS = (-26, 6, 34)


def crystal(c, x, y, angle, long, wide, tones, gleam=None, neck=0.68):
    """A pointed prism from its root at (x, y): two long sides and two at the tip, each as light as it is turned. Widest at `neck`."""
    if long < 5:
        return
    ux, uy = math.cos(angle), math.sin(angle)
    p = lambda u, v: (x + ux * u * long - uy * v * wide, y + uy * u * long + ux * v * wide)
    # The side on the left of its way looks towards (uy, -ux); the light comes from the upper left.
    left_lit = (-0.6 * uy + 0.8 * ux) > 0
    dark, mid, light, shine = tones
    if wide > 8:  # a dark line parts it from what is behind it
        shape = [p(0, -0.72), p(neck, -1), p(1, 0), p(neck, 1), p(0, 0.72)]
        for q, w in zip(shape, shape[1:]):
            near_line(c, *q, *w, 1.6, INK)
    ridge = 0.22 if left_lit else -0.22
    a, b = (mid, dark) if left_lit else (dark, mid)
    c.poly([p(0, -0.72), p(neck, -1), p(neck - 0.02, ridge), p(0, ridge)], a)
    c.poly([p(0, 0.72), p(neck, 1), p(neck - 0.02, ridge), p(0, ridge)], b)
    a, b = (light, mid) if left_lit else (mid, light)
    c.poly([p(neck, -1), p(1, 0), p(neck - 0.02, ridge)], a)
    c.poly([p(neck, 1), p(1, 0), p(neck - 0.02, ridge)], b)
    s = -1 if left_lit else 1
    c.poly([p(0.1, s * 0.62), p(neck - 0.02, s * 0.86), p(neck - 0.04, s * 0.4), p(0.12, s * 0.3)], light)
    near_line(c, *p(0.2, s * 0.62), *p(neck - 0.08, s * 0.76), max(0.8, wide * 0.09), shine)
    near_line(c, *p(neck + 0.03, s * 0.62), *p(0.9, s * 0.2), max(0.8, wide * 0.09), WHITE)
    if gleam is not None:  # a band of light that runs along it
        lo, hi = max(0, gleam - 0.05), min(0.98, gleam + 0.05)
        if hi > lo:
            half = lambda u: 0.72 + 0.28 * u / neck if u < neck else 1 - (u - neck) / (1 - neck)
            c.poly([p(lo, -half(lo)), p(hi, -half(hi)), p(hi, half(hi)), p(lo, half(lo))], WHITE)
            c.poly([p(lo, -half(lo)), p(lo + 0.03, -half(lo + 0.03)), p(lo + 0.03, half(lo + 0.03)), p(lo, half(lo))], shine)


def gravel(c, x, y, r, seed):
    """One stone: a dark shape with a side in half light and a lit top."""
    rng = random.Random(seed)
    pts = [(x + math.cos(k * math.tau / 7 + seed) * r * rng.uniform(0.8, 1.2), y + math.sin(k * math.tau / 7 + seed) * r * 0.76 * rng.uniform(0.8, 1.2)) for k in range(7)]
    near_line(c, x - r * 0.7, y + r * 0.3, x + r * 0.7, y + r * 0.3, r * 0.5, INK)
    c.poly([(px + (px - x) * 0.16, py + (py - y) * 0.16) for px, py in pts], INK)
    c.poly(pts, DARK)
    for share, dx, dy, tone in ((0.78, -0.14, -0.16, ROCK), (0.5, -0.24, -0.3, GREY if seed % 2 else LIGHT)):
        c.poly([(x + (px - x) * share + dx * r, y + (py - y) * share + dy * r) for px, py in pts], tone)


# Angle, how far out its root is, length, width, colour: those behind the rock, then those before it.
BEHIND = [(-98, 24, 62, 15, AMBER), (-62, 26, 58, 14, CYAN), (-136, 26, 54, 13, CYAN), (-24, 28, 46, 13, AMBER), (172, 28, 44, 12, AMBER), (60, 26, 34, 11, CYAN), (128, 26, 34, 11, AMBER)]
BEFORE = [(-80, 14, 46, 13, CYAN), (-118, 12, 44, 13, AMBER), (-40, 14, 42, 12, AMBER), (20, 12, 36, 10, CYAN), (150, 14, 34, 10, CYAN)]
CORE = (46, 43, 48, 42, 47, 44, 49, 42, 46, 41, 47)


def rock(c, turn, x=OX, y=OY):
    t = math.radians(turn)
    at = lambda deg, r: (x + math.cos(math.radians(deg) + t) * r, y + math.sin(math.radians(deg) + t) * r)
    for deg, r, long, wide, tones in BEHIND:
        crystal(c, *at(deg, r), math.radians(deg) + t, long, wide, tones)
    pts = [at(k * 360 / 11, r) for k, r in enumerate(CORE)]
    c.poly(pts, DARK)
    # Facets of the rock: an inner ring of corners, each facet as light as it is turned.
    inner = [at(k * 360 / 7 + 14, r) for k, r in enumerate((25, 21, 26, 22, 24, 27, 21))]
    tone = lambda *q: (SOOT, DARK, ROCK, GREY, LIGHT, PALE)[max(0, min(5, round(2.5 - ((sum(p[0] for p in q) / len(q) - x) * 0.6 + (sum(p[1] for p in q) / len(q) - y) * 0.8) / 15)))]
    for k in range(11):
        a, b = pts[k], pts[(k + 1) % 11]
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        near = min(inner, key=lambda q: math.hypot(q[0] - mid[0], q[1] - mid[1]))
        c.poly([a, b, near], tone(a, b))
    for k in range(7):
        a, b = inner[k], inner[(k + 1) % 7]
        mid = ((a[0] + b[0]) * 0.9 - x * 0.8, (a[1] + b[1]) * 0.9 - y * 0.8)
        far = min(pts, key=lambda q: math.hypot(q[0] - mid[0], q[1] - mid[1]))
        c.poly([a, b, far], tone(a, b, far))
        c.poly([a, b, (x, y)], tone(a, b, (x, y)))
    for k in range(0, 7, 2):  # cracks
        near_line(c, *inner[k], *inner[(k + 1) % 7], 1, SOOT)
    for deg, r, long, wide, tones in BEFORE:
        q = at(deg, r)
        disc(c, *q, wide * 0.95, ((1, SOOT), (0.8, DARK)))
        crystal(c, *q, math.radians(deg) + t, long, wide, tones)


def boulder(i):
    c = Canvas()
    if i > 2:
        rock(c, (i - 3) * 45)
        c.ink(INK)
        return c
    rock(c, 0)
    line = OY + CUTS[i]
    c.on &= YY < line + 2 * np.sin(XX * 0.3)
    xs = np.nonzero(c.on.any(axis=0))[0]
    rng = random.Random(i)
    for n in range(12):  # clods round the place where it comes out
        x = xs.min() - 8 + (xs.max() - xs.min() + 16) * n / 11
        r = rng.uniform(6, 11)
        gravel(c, x, line + 1 + 6 * math.sin(n / 11 * math.pi) + 3 * (n % 2), r * (0.8 if n % 3 else 1.3), n)
    c.ink(INK)
    return c


#      angle, length, width, colour, how far to the side its root is
BACK = [(-90, 172, 23, AMBER, 0), (-66, 158, 22, AMBER, 12), (-114, 158, 22, AMBER, -12), (-42, 140, 21, AMBER, 24), (-138, 140, 21, AMBER, -24), (-18, 120, 19, AMBER, 34), (-162, 120, 19, AMBER, -34),
        (-78, 118, 18, CYAN, 8), (-102, 118, 18, CYAN, -8), (-54, 110, 18, CYAN, 20), (-126, 110, 18, CYAN, -20), (-29, 98, 16, CYAN, 32), (-151, 98, 16, CYAN, -32), (-5, 84, 14, CYAN, 40), (-175, 84, 14, CYAN, -40)]
FRONT = [(8, 70, 14, AMBER, 34), (172, 70, 14, AMBER, -34), (24, 52, 12, CYAN, 26), (156, 52, 12, CYAN, -26), (-26, 40, 10, CYAN, 46), (-154, 40, 10, CYAN, -46), (46, 34, 11, AMBER, 13), (134, 34, 11, AMBER, -13)]


def flower(i, petals, up):
    c = Canvas()
    if i < 4:
        wide, long = (0.26, 0.62, 0.92, 1.06)[i], (0.5, 0.84, 1.04, 1.06)[i]
    else:
        wide, long = 1, 1
    for n, (deg, far, half, tones, side) in enumerate(petals):
        a = -90 + (deg + 90 if deg < 100 else deg - 270) * wide
        run = None if not 4 <= i < 8 else (i - 4) * 0.34 - 0.05 + 0.1 * math.cos(math.radians(deg)) - (0.12 if tones is CYAN else 0)
        crystal(c, OX + side * (0.4 + 0.6 * wide), OY + (6 if up else 0) - (4 if tones is CYAN and not up else 0), math.radians(a), far * long * (0.98 + 0.04 * math.sin(n * 2.2)), half * (0.8 + 0.2 * long) * (1.12 if not up else 1), tones, run if run is not None and 0 < run < 1 else None, 0.56 if not up else 0.68)
    if not up:  # grey rock it grows from
        for n in (0, 8, 1, 7, 2, 6, 3, 5, 4):
            u = (n / 8 - 0.5) * 2
            gravel(c, OX + u * 66, OY + 5 - 5 * u * u - 3 * (n % 2), (12, 17, 11, 19, 13, 16, 12, 18, 10)[n], n)
    if i > 7:
        c.on &= shards((i - 7) * 0.19, 24 if not up else 15, 8)
    c.ink(INK)
    return c


def bloom(i):
    return flower(i, BACK, False)


def sepal(i):
    return flower(i, FRONT, True)


def burst(i):
    c, rng = Canvas(), random.Random(4)
    r = (56, 86, 98, 108, 116, 122)[i]
    for k in range(22):
        a = k / 22 * math.tau + rng.uniform(-0.08, 0.08)
        start = r * (0.1, 0.16, 0.5, 0.64, 0.76, 0.86)[i]
        crystal(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.92, a, (r * rng.uniform(0.8, 1.2) - start) * (1 if i < 4 else 0.8), (9, 10, 9, 7, 5, 3)[i], (CYAN if k % 3 == 1 else AMBER) if i > 1 else (AMBER[2], AMBER[3], WHITE, WHITE) if k % 2 else (CYAN[2], CYAN[3], WHITE, WHITE))
    if i < 2:
        disc(c, OX, OY, r * 0.5, ((1, AMBER[3]), (0.8, WHITE)))
    c.ink(INK)
    return c


def hole(i):
    c = Canvas()
    g, w = (0.55, 1, 1, 0.96, 0.9, 0.8)[i], (6, 7, 7, 6, 4, 2.4)[i]
    for k in range(9):  # cracks that run out from it
        a = k * math.tau / 9 + 0.3
        p = (OX + math.cos(a) * 34 * g, OY + math.sin(a) * 13 * g)
        for n in range(1, 4):
            b = a + (0.22 if (n + k) % 2 else -0.2)
            q = (OX + math.cos(b) * (34 + 17 * n) * g, OY + math.sin(b) * (13 + 7 * n) * g)
            near_line(c, *p, *q, max(0.7, w * (1 - n * 0.28) * 0.7), SOOT)
            p = q
    for share, tone in ((1.12, DARK), (1, SOOT), (0.8, INK)):
        c.put(np.hypot((XX - OX) / (44 * g * share), (YY - OY) / (17 * g * share)) < 1 + 0.08 * np.sin(np.arctan2(YY - OY, XX - OX) * 9), tone)
    if i > 2:
        c.on &= shards((i - 2) * 0.24, 13, 3)
    c.ink(INK)
    return c


def dust(i):
    c, rng = Canvas(), random.Random(17)
    ring, fat = (50, 72, 90, 104, 114, 122)[i], (13, 16, 15, 12, 8, 4.4)[i]
    puffs = sorted(((k, k / 20 * math.tau + rng.uniform(-0.1, 0.1), rng.uniform(0.6, 1.15)) for k in range(20)), key=lambda q: math.sin(q[1]))
    for share, dx, dy, tone in ((1.12, 0, 0.1, DARK), (0.92, -0.06, -0.08, GREY), (0.6, -0.18, -0.3, LIGHT), (0.3, -0.3, -0.5, PALE)):
        for k, a, s in puffs:
            r = fat * s
            disc(c, OX + math.cos(a) * ring + dx * r, OY + math.sin(a) * ring * 0.4 + dy * r - 3, r * share, ((1, tone),), 0.8)
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), (i % 4) * math.pi / 4 + 0.35
    crystal(c, OX - math.cos(a) * 13, OY - math.sin(a) * 13, a, 27, 6.4, AMBER if i < 4 else CYAN)
    c.ink(INK)
    return c


def stone(i):
    c, a = Canvas(), i * math.pi / 2 + 0.4
    pts = [(OX + math.cos(a + k * math.tau / 6) * r, OY + math.sin(a + k * math.tau / 6) * r) for k, r in enumerate((10, 8, 11, 8, 10, 7))]
    c.poly(pts, DARK)
    lit = sorted(pts, key=lambda p: p[0] * 0.6 + p[1] * 0.8)
    c.poly([*sorted(lit[:4], key=lambda p: math.atan2(p[1] - OY, p[0] - OX) % math.tau), (OX + 2, OY + 2)], ROCK)
    c.poly([*lit[:3], (OX - 1, OY - 1)], LIGHT)
    c.ink(INK)
    return c


def main():
    counts = {'boulder': (boulder, 11), 'bloom': (bloom, 13), 'sepal': (sepal, 13), 'burst': (burst, 6), 'hole': (hole, 6), 'dust': (dust, 6), 'shard': (shard, 8), 'stone': (stone, 4)}
    bake('crystal-bloom', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
