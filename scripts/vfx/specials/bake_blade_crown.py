"""Bakes the crown of rocket blades of the red mech wyvern's special (AW42, move 422) into the pixel part pack `blade-crown`.

    python scripts/vfx/specials/bake_blade_crown.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  blade             a blade of its wing that points from -90 (up) to 90 degrees (down), on the screen: cold (13), with its jet lit (13)
  band-back         the far half of the golden ring that holds them: whole (1), glows (1), to pieces (3); 5
  band-front        its near half with the red stones; 5
  aim               a red mark on the floor where one comes down: (2), goes out (1); 3
  stuck             a blade that stands in the broken floor, to pieces (2 more); 3
  burst             the blow: red blades and fire, hollow (7)
  smoke, flame, chip     (5, 4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, PITCH, COAL, IRON, STEEL = rgb('150a10', '261a24', '3a2c38', '5c4c58', '8a7a86')
SILVER, PEARL, WHITE = rgb('b8acb0', 'e8e0e0', 'ffffff')
WINE, CRIMSON, RED, SCARLET, CORAL = rgb('5a0c18', '94182a', 'c82638', 'f03c40', 'ff8874')
UMBER, BRASS, GOLD, SUN, PALE = rgb('7a4410', 'c47c1c', 'f8b434', 'ffd872', 'fff4c4')
FLAME, ORANGE, YOLK = rgb('e03c14', 'fb7c1c', 'ffdc5c')
SMOKE, FOG = rgb('6c5e68', '9c8e96')


def lay(c, part, ink=INK):
    """One solid thing over all before it, with its own dark line."""
    c.put(grown(part.on), ink)
    c.put(part.on, ink)
    c.rgb[part.on] = part.rgb[part.on]


def wing_blade(c, x, y, a, size=1.0, lit=False, cut=None):
    """The blade: black steel with a red point, a white fin on one side and a red window; its pivot is its middle."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: (x + (ux * k - uy * w) * size, y + (uy * k + ux * w) * size)
    up = -1 if ux * .8 - uy * -.6 > 0 else 1  # the side to the upper left
    if lit:
        rng = random.Random(int(a * 10) + 3)
        for w, long, wide in ((0, 74, 13), (-9, 46, 8), (9, 46, 8)):
            tongue(c, *p(-46, w), a + math.pi, long * size * rng.uniform(.9, 1.1), wide * size, rng.uniform(-6, 6), (FLAME, ORANGE, YOLK, WHITE))
        c.ink(WINE)
    s = Canvas()  # white fins, as between the bones of the wing
    for side in (-1, 1):
        for k, long in ((-30, 34), (-12, 30)):
            s.poly([p(k, 8 * side), p(k + 16, 12 * side), p(k - long * .5, 27 * side), p(k - long * .8, 24 * side)], PEARL if side == up else SILVER)
            s.poly([p(k + 4, 10 * side), p(k + 13, 13 * side), p(k - long * .5, 26 * side)], WHITE if side == up else PEARL)
    lay(c, s)
    s = Canvas()  # the jet's mouth
    s.poly([p(-54, -9), p(-54, 9), p(-38, 12), p(-38, -12)], IRON)
    s.poly([p(-54, 9 * up), p(-54, 3 * up), p(-38, 4 * up), p(-38, 12 * up)], STEEL)
    lay(c, s)
    s = Canvas()
    for side, dark, light in ((-up, PITCH, COAL), (up, COAL, IRON)):
        s.poly([p(-44, 0), p(-44, 10 * side), p(-8, 17 * side), p(34, 13 * side), p(66, 2), p(30, 0)], dark)
        s.poly([p(-40, 5 * side), p(-40, 9 * side), p(-8, 15 * side), p(24, 12 * side), p(-6, 9 * side)], light)
    s.poly([p(4, 0), p(16, 19 * up), p(50, 14 * up), p(84, 9 * up), p(46, 2 * up)], SCARLET)
    s.poly([p(4, 0), p(16, -19 * up), p(48, -11 * up), p(84, 9 * up), p(46, 2 * up)], CRIMSON)
    s.poly([p(20, 8 * up), p(22, 15 * up), p(50, 11 * up), p(74, 8 * up), p(48, 6 * up)], CORAL)
    s.poly([p(-2, 0), p(10, 20 * up), p(17, 19 * up), p(5, 0)], GOLD)
    s.poly([p(-2, 0), p(10, -20 * up), p(17, -19 * up), p(5, 0)], BRASS)
    lay(c, s)
    s = Canvas()
    s.poly([p(-32, -5), p(-20, -7), p(-6, -4), p(-3, 0), p(-6, 4), p(-20, 7), p(-32, 5)], CRIMSON if not lit else SCARLET)
    s.poly([p(-29, -2.6), p(-19, -4), p(-8, -2), p(-6, 0), p(-19, 4), p(-29, 3)], SCARLET if not lit else YOLK)
    s.poly([p(-26, 1.6 * up), p(-19, 2.6 * up), p(-12, 2 * up), p(-19, 0)], CORAL if not lit else WHITE)
    lay(c, s)


def blade(degrees, lit):
    c = Canvas()
    wing_blade(c, OX, OY, math.radians(degrees), 1.0, lit)
    c.ink(INK)
    return c


RX, RY = 104, 27  # the ring


def band(i, near):
    c, glow = Canvas(), i == 1
    turn = [a for a in np.linspace(0 if near else math.pi, math.pi if near else math.tau, 61)]
    at = lambda a, y, r=1.0: (OX + math.cos(a) * RX * r, OY + math.sin(a) * RY * r + y)
    s = Canvas()
    if near:
        s.poly([at(a, -10) for a in turn] + [at(a, 13) for a in turn[::-1]], BRASS)
        s.poly([at(a, -10) for a in turn[18:]] + [at(a, 10) for a in turn[18:][::-1]], GOLD)
        s.poly([at(a, -10) for a in turn[30:52]] + [at(a, 6) for a in turn[30:52][::-1]], SUN)
        s.poly([at(a, 7) for a in turn] + [at(a, 13) for a in turn[::-1]], UMBER)
        s.poly([at(a, -10) for a in turn] + [at(a, -7) for a in turn[::-1]], PALE)
        s.poly([at(a, 1) for a in turn] + [at(a, 5) for a in turn[::-1]], COAL)
        s.poly([at(a, 2) for a in turn] + [at(a, 4) for a in turn[::-1]], YOLK if glow else CRIMSON)
    else:
        s.poly([at(a, -10) for a in turn] + [at(a, 9) for a in turn[::-1]], UMBER)
        s.poly([at(a, -10) for a in turn] + [at(a, -6) for a in turn[::-1]], SUN)
        s.poly([at(a, 1) for a in turn] + [at(a, 4) for a in turn[::-1]], ORANGE if glow else WINE)
    lay(c, s)
    if near:
        for k in range(5):  # stones, the middle one the biggest; claws of steel between them
            a = math.pi * (.5 + (k - 2) * .205)
            (x, y), r = at(a, 2), (9, 11, 15, 11, 9)[k]
            q = lambda b, f, x=x, y=y: (x + math.cos(b) * f, y + math.sin(b) * f)
            s = Canvas()
            s.poly([q(-math.pi / 2 + n * math.pi / 3, r * 1.25) for n in range(6)], PEARL if k != 2 else GOLD)
            s.poly([q(-math.pi / 2 + n * math.pi / 3, r * .9) for n in range(6)], CRIMSON)
            s.poly([q(-math.pi / 2 + n * math.pi / 3, r * .9) for n in range(-2, 2)], YOLK if glow else SCARLET)
            s.poly([(x - r * .5, y - r * .1), (x, y - r * .7), (x + r * .3, y - r * .3)], WHITE if glow else CORAL)
            lay(c, s)
        for k in range(4):
            a = math.pi * (.5 + (k - 1.5) * .205)
            x, y = at(a, 10)
            s = Canvas()
            s.poly([(x - 9, y - 4), (x + 9, y - 4), (x + 3, y + 10), (x, y + 17), (x - 3, y + 10)], CRIMSON)
            s.poly([(x - 9, y - 4), (x, y - 4), (x, y + 17), (x - 3, y + 10)], SCARLET)
            lay(c, s)
    c.ink(INK)
    if i > 1:
        c.on &= shards((i - 1) * .26, 22, 4 + near)
        c.ink(INK)
    return c


def aim(i):
    c = Canvas()
    d, a = np.hypot(XX - OX, (YY - OY) / .45), np.arctan2((YY - OY) / .45, XX - OX) / math.tau
    r = 24 if i == 0 else 30
    c.put((d > r - 7) & (d < r) & ((a * 4 + .125) % 1 > .22), SCARLET if i else YOLK)
    c.put((d < 9) | ((np.abs(XX - OX) < 2) & (d < r + 9) & (d > r - 14)) | ((np.abs(YY - OY) < 1.5) & (d < r + 9) & (d > r - 14)), CORAL if i == 1 else RED)
    c.ink(WINE)
    if i == 2:
        c.on &= shards(.4, 10, 2)
        c.ink(WINE)
    return c


def stuck(i):
    c, rng = Canvas(), random.Random(3)
    wing_blade(c, OX, OY - 44, math.pi / 2 - .1, .92)
    c.on &= YY < OY + 7
    rows = sorted((rng.uniform(-30, 30), rng.uniform(-7, 9)) for _ in range(10))
    for x, y in sorted(rows, key=lambda q: q[1]):
        s, w, h = Canvas(), rng.uniform(7, 11), rng.uniform(8, 17)
        s.poly([(OX + x - w, OY + y + 5), (OX + x + w, OY + y + 5), (OX + x + x * .25, OY + y - h)], IRON)
        s.poly([(OX + x - w, OY + y + 5), (OX + x, OY + y + 5), (OX + x + x * .25, OY + y - h)], STEEL if y < 4 else FOG)
        lay(c, s)
    c.ink(INK)
    if i:
        c.on &= shards(i * .32, 20, 6)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(4)
    r = (62, 104, 114, 122, 128, 134, 138)[i]
    for k in range(20):  # fire between the blades
        a = k / 20 * math.tau + rng.uniform(-.1, .1)
        start, long = r * (.3 if i < 2 else .5 + .07 * i), r * rng.uniform(.36, .56) * (1 if i < 5 else .7)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .9, a, long, (17, 20, 17, 13, 9, 6, 3.6)[i], rng.uniform(-8, 8), (FLAME, ORANGE, YOLK) if i < 5 else (WINE, FLAME, ORANGE))
    c.ink(WINE)
    for k in range(9):
        a = k / 9 * math.tau - math.pi / 2
        r0, r1, w = r * (.2 if i < 2 else .56 + .07 * i), r * (1.28 if k % 3 == 0 else 1.04), (17, 18, 16, 13, 10, 6, 4)[i]
        if r1 - r0 < 6:
            continue
        p = lambda q, s: (OX + math.cos(a) * q - math.sin(a) * s, OY + (math.sin(a) * q + math.cos(a) * s) * .92)
        s, m = Canvas(), r0 + (r1 - r0) * .35
        s.poly([p(r0, 0), p(m, w), p(r1, 0)], CRIMSON)
        s.poly([p(r0, 0), p(m, -w), p(r1, 0)], SCARLET)
        s.poly([p(r0, 0), p(m * .97, w), p(m * 1.05, 0), p(m * .97, -w)], COAL)
        s.poly([p(m * 1.06, -w * .3), p(m, -w * .8), p(r1 * .94, 0)], CORAL)
        lay(c, s)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .92)
        jag = .78 + .22 * np.abs((a / math.tau * 10 + .25 * i) % 1 - .5) * 2
        for share, tone in ((.84, FLAME), (.72, ORANGE), (.58, YOLK), (.42, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def smoke(i):
    c, rng = Canvas(), random.Random(5)
    r = (10, 14, 15, 11, 6)[i]
    puffs = [(OX + rng.uniform(-.7, .7) * r, OY + rng.uniform(-.5, .5) * r - i * 2, r * rng.uniform(.6, .9)) for _ in range(5)]
    for share, tone, off in ((1, SMOKE if i else ORANGE, 0), (.76, FOG if i else YOLK, -1.6), (.4, SILVER if i else WHITE, -3)):
        for x, y, q in puffs:
            c.dot(x + off, y + off, q + 1, lambda X, Y: np.hypot(X - x - off, Y - y - off) < q * share, tone)
    c.ink(COAL)
    return c


def flame(i):
    c = Canvas()
    for s, tall in ((-6, .6), (6, .7), (0, 1)):
        tongue(c, OX + s, OY + 9, -math.pi / 2 + s * .03, (22, 30, 26, 15)[i] * tall, (9, 10, 8, 5)[i], (6, -6, 7, -5)[i], (FLAME, ORANGE, YOLK))
    c.ink(WINE)
    return c


def chip(i):
    c, a = Canvas(), i * .8 + .3
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r * (.75 if i % 2 else 1))
    dark, mid, light = (CRIMSON, SCARLET, CORAL) if i % 2 else (PITCH, IRON, STEEL)
    c.poly([p(0, 16), p(1.4, 9), p(2.6, 12), p(3.8, 9), p(5, 8)], dark)
    c.poly([p(0, 14), p(1.4, 7), p(2.6, 6), p(4.6, 5)], mid)
    c.poly([p(3.6, 7), p(5.4, 7), p(0, 9)], light)
    c.ink(INK)
    return c


def main():
    counts = {'aim': (aim, 3), 'stuck': (stuck, 3), 'burst': (burst, 7), 'smoke': (smoke, 5), 'flame': (flame, 4), 'chip': (chip, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bands = {f"band-{'front' if near else 'back'}": [(band, i, near) for i in range(5)] for near in (False, True)}
    bake('blade-crown', {'blade': [(blade, a, lit) for lit in (False, True) for a in ANGLES], **bands, **clips})


if __name__ == '__main__':
    main()
