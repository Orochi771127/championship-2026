"""Bakes the blades of the feathered lancer's special (UL05, move 481) into the pixel part pack `feather-blade`.

    python scripts/vfx/specials/bake_feather_blade.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  blade             a sword made of a feather, gold guard, frost on its edge, for every 15 degrees it can point to (24)
  great             the same sword as high as a tower, point down, its tip at the pivot: whole (2), rime runs over it (2),
                    goes to pieces (5); 9
  rime              a star of frost on the floor: spreads (5), lies there (1), melts (4)
  burst             feathers of ice thrown up to both sides, open in the middle (7)
  plume             a golden feather that floats down (6)
  flake, chip       frost and pieces of the sword (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, BRONZE, GOLD, SUN, PALE = rgb('1c1420', '9a5b1c', 'e6a526', 'ffd355', 'fff0b0')
SHADE, CREAM, WHITE, NAVY, BLUE = rgb('b9b2c9', 'f3ece4', 'ffffff', '12309c', '2f6bff')
FROST, ICE, GLOW = rgb('58b8f2', 'a8e6ff', 'e6fbff')


def sword(c, tip, angle, long, wide, rime=0.0):
    """A feather for a blade: its quill is the ridge, its vanes the edges."""
    ux, uy = math.cos(angle), math.sin(angle)
    P = lambda k, s: (tip[0] - ux * long * k - uy * wide * s, tip[1] - uy * long * k + ux * wide * s)
    edge = [(0, 0), (0.1, 0.42), (0.26, 0.84), (0.46, 1), (0.62, 0.86), (0.7, 0.5)]
    for s, tones in ((-1, (CREAM, WHITE)), (1, (SHADE, CREAM))):
        c.poly([P(k, s * w) for k, w in edge] + [P(0.7, 0), P(0, 0)], tones[0])
        c.poly([P(k + 0.03, s * w * 0.72) for k, w in edge[:-1]] + [P(0.68, 0), P(0.04, 0)], tones[1])
        for k in (0.3, 0.44, 0.58):  # splits in the vane
            c.poly([P(k, s * 1.06), P(k + 0.035, s * 1.06), P(k + 0.09, s * 0.3)], BLUE if s > 0 else FROST)
        c.poly([P(0.02, 0), P(0.12, s * 0.42), P(0.26, s * 0.84), P(0.3, s * 0.62), P(0.14, s * 0.22)], ICE)
    near_line(c, *P(0.03, 0), *P(0.72, 0), max(1.2, wide * 0.1), GOLD)
    if rime:
        for k in range(9):
            t = 0.06 + k * 0.075
            if t < rime * 0.75:
                s = 1 if k % 2 else -1
                c.poly([P(t, s * 0.2), P(t + 0.05, s * (1.25 if k % 3 else 1.6)), P(t + 0.09, s * 0.3)], ICE)
                c.poly([P(t + 0.01, s * 0.3), P(t + 0.05, s * 1.1), P(t + 0.06, s * 0.35)], WHITE)
    # Guard of two small wings, grip and a blue stone.
    for s in (-1, 1):
        c.poly([P(0.68, 0), P(0.6, s * 1.5), P(0.7, s * 1.9), P(0.76, s * 0.9), P(0.77, 0)], BRONZE)
        c.poly([P(0.685, 0), P(0.61, s * 1.45), P(0.68, s * 1.7), P(0.73, s * 0.7), P(0.74, 0)], GOLD)
        c.poly([P(0.69, s * 0.2), P(0.625, s * 1.4), P(0.655, s * 1.5), P(0.7, s * 0.6)], PALE)
    near_line(c, *P(0.76, 0), *P(0.94, 0), max(1.8, wide * 0.2), BRONZE)
    near_line(c, *P(0.77, -0.05), *P(0.93, -0.05), max(1, wide * 0.1), SUN)
    for r, tone in ((0.42, BRONZE), (0.32, NAVY), (0.2, BLUE), (0.09, GLOW)):
        x, y = P(0.72, 0)
        c.dot(x, y, wide * r + 1, lambda X, Y, r=r: np.hypot(X - x, Y - y) <= wide * r, tone)
    x, y = P(0.97, 0)
    c.dot(x, y, wide * 0.3 + 1, lambda X, Y: np.hypot(X - x, Y - y) <= max(2.4, wide * 0.27), GOLD)


def blade(i):
    c, a = Canvas(), math.radians(i * 15)
    sword(c, (OX + math.cos(a) * 38, OY + math.sin(a) * 38), a, 76, 10.5)
    c.ink(INK)
    return c


def great(i):
    c = Canvas()
    sword(c, (OX, OY - 2), math.pi / 2, 208, 27, (0, 0, 0.5, 1, 1, 1, 1, 1, 1)[i])
    if i == 1:  # a light runs along the ridge
        near_line(c, OX, OY - 12, OX, OY - 146, 5, GLOW)
        near_line(c, OX, OY - 20, OX, OY - 140, 2.2, WHITE)
    if i > 3:
        c.on &= shards((i - 3) * 0.19, 20, 6)
    c.ink(INK)
    return c


def rime(i):
    c, rng = Canvas(), random.Random(5)
    grow = (0.24, 0.5, 0.76, 0.94, 1, 1, 1, 1, 1, 1)[i]
    for k in range(12):
        a = k / 12 * math.tau + 0.13
        far = (104 if k % 2 == 0 else 74) * grow * rng.uniform(0.9, 1.08)
        tip = OX + math.cos(a) * far, OY + math.sin(a) * far * 0.46
        for w, tone in ((6.4, FROST), (4, ICE), (1.6, WHITE)):
            near_line(c, OX, OY, *tip, w * (1 if k % 2 == 0 else 0.7), tone)
        for q in (0.45, 0.68):  # little side twigs
            for s in (-0.6, 0.6):
                x, y, r = OX + math.cos(a) * far * q, OY + math.sin(a) * far * q * 0.46, far * 0.2
                near_line(c, x, y, x + math.cos(a + s) * r, y + math.sin(a + s) * r * 0.46, 3, FROST)
                near_line(c, x, y, x + math.cos(a + s) * r, y + math.sin(a + s) * r * 0.46, 1.3, GLOW)
    r = np.hypot(XX - OX, (YY - OY) / 0.46)
    c.put(r < 34 * grow, ICE)
    c.put(r < 26 * grow, GLOW)
    if i > 5:
        c.on &= shards((i - 5) * 0.21, 16, 3)
    c.ink(NAVY)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(9)
    high, out = (0.62, 1, 1.05, 1, 0.84, 0.58, 0.32)[i], (0.5, 0.8, 1, 1.16, 1.3, 1.42, 1.5)[i]
    for k in range(15):
        u = k / 14 * 2 - 1
        if i > 1 and abs(u) < (0.34, 0.44, 0.54, 0.62, 0.7)[i - 2]:
            continue
        long = (46 + 50 * rng.random()) * high * (1.12 - 0.3 * abs(u))
        gold = k % 3 == 1
        tongue(c, OX + u * 60 * out, OY + 9 * (1 - u * u), -math.pi / 2 + u * 1.1, long, 11 - 1.1 * i, (3 if u > 0 else -3), (GOLD, SUN, PALE) if gold else (FROST, ICE, WHITE))
    c.ink(NAVY)
    return c


def plume(i):
    c = Canvas()
    a, w = (0.5, 0.9, 1.4, 1.9, 1.4, 0.9)[i], (5, 7, 6, 3.4, 6, 7)[i]
    x, y = OX - math.cos(a) * 14, OY - math.sin(a) * 14
    tongue(c, x, y, a, 30, w, 3, (GOLD, SUN, PALE))
    near_line(c, x - math.cos(a) * 6, y - math.sin(a) * 6, x + math.cos(a) * 20, y + math.sin(a) * 20, 1, WHITE)
    c.ink(INK)
    return c


def flake(i):
    c, r = Canvas(), (4.6, 6.4, 4.8, 2.6)[i]
    for k in range(3):
        a = k * math.pi / 3 + i * 0.35
        near_line(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, 1, ICE if k else WHITE)
    return c


def chip(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-10, 1), p(-1, -6), p(10, -1), p(2, 6)], CREAM)
    c.poly([p(-10, 1), p(-1, -6), p(1, 0)], ICE)
    c.poly([p(3, -3), p(10, -1), p(3, 2)], GOLD)
    c.ink(INK)
    return c


def main():
    counts = {'blade': (blade, 24), 'great': (great, 9), 'rime': (rime, 10), 'burst': (burst, 7), 'plume': (plume, 6), 'flake': (flake, 4), 'chip': (chip, 4)}
    bake('feather-blade', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
