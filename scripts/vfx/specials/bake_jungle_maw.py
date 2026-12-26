"""Bakes the jungle of the leaf lion's special (UL11, move 499) into the pixel part pack `jungle-maw`.

    python scripts/vfx/specials/bake_jungle_maw.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back, front       tall grass behind the foe and low grass before it: grows (4), sways (3), is torn away (4); 11 each
  head              a lion as big as a house, all of leaves, rises behind the foe, whose place is in the open mouth: eyes in
                    the dark (2), comes (3), roars (2), bites (2), falls apart into leaves (5); 14
  fang              one of its two long teeth, root up, tip at the pivot: grows (2), whole (1), bitten through (1), breaks (4)
  claw              three cuts of a claw, thin after two pictures (6)
  leaf, thorn       leaves and thorns that fly (6 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, PINE, FERN, LEAF, LIME = rgb('0e1410', '14281a', '1f4a26', '33702f', '58a03c', '9ed65a')
BRONZE, GOLD, SUN = rgb('8a5a22', 'd99a34', 'f7cf6e')
BONE, IVORY, WHITE, GUM, GLOW, SPARK = rgb('c9b79a', 'f4ead6', 'ffffff', '7a2438', '7dff5a', 'e8ffd0')


def tuft(i, seed, count, tall, spread, wide, tones):
    c, rng = Canvas(), random.Random(seed)
    grow = (0.22, 0.52, 0.84, 1, 1, 1, 1, 0.94, 0.8, 0.56, 0.28)[i]
    sway = (0, 0, 0, 0, 5, 0, -5, 9, 16, 22, 26)[i]
    blades = sorted(((rng.uniform(-1, 1), rng.random(), rng.random()) for _ in range(count)), key=lambda b: -b[1])
    for deep in (0, 1):  # the far row dark, the near row light
        for n, (u, high, lean) in enumerate(blades):
            if n % 2 != deep or i > 7 and (n * 7) % 11 < (i - 7) * 2.6:
                continue
            long = tall * (0.6 + 0.4 * high) * (1 - 0.34 * abs(u)) * grow
            a = -math.pi / 2 + u * 0.34 + (lean - 0.5) * 0.3 + (sway * 0.012) * (1 if i < 7 else math.copysign(1, u))
            tongue(c, OX + u * spread, OY + 8 * (1 - u * u) * (1 if deep else -0.6), a, long, wide if deep else wide + 1, 12 * (lean - 0.5) + sway * 0.5, tones[deep])
            if n % 4 == 1 and grow > 0.8:  # thorns on the blade
                x, y = OX + u * spread + math.cos(a) * long * 0.5, OY + math.sin(a) * long * 0.5
                s = 1 if n % 8 == 1 else -1
                c.poly([(x + s * 4, y - 3), (x + s * 14, y - 9), (x + s * 5, y + 4)], IVORY)
    c.ink(INK)
    return c


def back(i):
    return tuft(i, 3, 40, 132, 112, 7.4, ((NIGHT, PINE, PINE), (PINE, FERN, LEAF)))


def front(i):
    return tuft(i, 8, 44, 52, 118, 4.2, ((PINE, FERN, FERN), (FERN, LEAF, LIME)))


HX, HY = OX, OY - 104


def mane(c, size, seed, ruffle):
    """Leaves round the face in three rows, the outer ones first."""
    rng = random.Random(seed)
    for row, (r0, long, wide, tones) in enumerate(((46, 58, 17, (NIGHT, PINE, FERN)), (38, 48, 15, (PINE, FERN, LEAF)), (30, 36, 12, (FERN, LEAF, LIME)))):
        n = 19 - row * 2
        for k in range(n):
            a = math.pi * (0.96 + 1.08 * k / (n - 1)) + row * 0.05
            if row == 0 and k in (0, n - 1):
                continue
            q = long * rng.uniform(0.86, 1.06) * (1 + ruffle)
            tongue(c, HX + math.cos(a) * r0 * size, HY + math.sin(a) * r0 * size * 0.86, a, q * size, wide * size, 6 * (1 if k * 2 > n else -1), tones)


def face(c, size, jaw, lit):
    """Bony brow, eyes, muzzle; the mouth opens downwards by `jaw` (0 to 1), and the foe stands in front of it."""
    X = lambda x: HX + x * size
    Y = lambda y: HY + y * size
    low = 26 + 62 * jaw
    mouth = np.hypot((XX - HX) / (44 * size), (YY - Y(10 + low * 0.5)) / ((14 + low * 0.56) * size)) <= 1
    if jaw > 0.05:
        c.put(np.hypot((XX - HX) / (53 * size), (YY - Y(10 + low * 0.5)) / ((22 + low * 0.56) * size)) <= 1, BONE)
        c.put(np.hypot((XX - HX) / (50 * size), (YY - Y(8 + low * 0.5)) / ((20 + low * 0.56) * size)) <= 1, IVORY)
        c.put(mouth, GUM)
        c.put(np.hypot((XX - HX) / (38 * size), (YY - Y(13 + low * 0.5)) / ((9 + low * 0.55) * size)) <= 1, NIGHT)
        for s in (-1, 1):
            for x, long in ((14, 13), (6, 9)):  # small teeth between the two long ones
                c.poly([(X(s * x - 5), Y(6)), (X(s * x + 5), Y(6)), (X(s * x), Y(6 + long))], IVORY)
            for x, long in ((22, 20), (10, 12)):  # the lower row
                base = 10 + low * 0.5 + (14 + low * 0.56) * math.sqrt(max(0, 1 - (x / 44) ** 2)) - 1
                c.poly([(X(s * x - 6), Y(base)), (X(s * x + 6), Y(base)), (X(s * x * 0.94), Y(base - long))], IVORY)
    # Upper face over the mouth.
    c.poly([(X(-46), Y(-22)), (X(46), Y(-22)), (X(38), Y(10)), (X(18), Y(16)), (X(0), Y(9)), (X(-18), Y(16)), (X(-38), Y(10))], BONE)
    c.poly([(X(-44), Y(-24)), (X(44), Y(-24)), (X(34), Y(6)), (X(17), Y(11)), (X(0), Y(4)), (X(-17), Y(11)), (X(-34), Y(6))], IVORY)
    c.poly([(X(-11), Y(-12)), (X(11), Y(-12)), (X(6), Y(1)), (X(0), Y(5)), (X(-6), Y(1))], INK)
    c.poly([(X(-7), Y(-11)), (X(3), Y(-11)), (X(-1), Y(-7))], PINE)
    for s in (-1, 1):
        c.poly([(X(s * 10), Y(-16)), (X(s * 42), Y(-33)), (X(s * 39), Y(-15)), (X(s * 20), Y(-8))], INK)
        c.poly([(X(s * 14), Y(-16)), (X(s * 38), Y(-29)), (X(s * 35), Y(-17)), (X(s * 21), Y(-11))], GLOW if lit else FERN)
        c.poly([(X(s * 22), Y(-17)), (X(s * 32), Y(-23)), (X(s * 30), Y(-16))], SPARK if lit else LEAF)
        # Golden brow with a horn that sweeps back.
        c.poly([(X(0), Y(-14)), (X(s * 14), Y(-26)), (X(s * 46), Y(-44)), (X(s * 68), Y(-66)), (X(s * 56), Y(-38)), (X(s * 40), Y(-26)), (X(s * 14), Y(-15))], BRONZE)
        c.poly([(X(0), Y(-17)), (X(s * 13), Y(-28)), (X(s * 45), Y(-46)), (X(s * 66), Y(-65)), (X(s * 52), Y(-41)), (X(s * 14), Y(-19))], GOLD)
        c.poly([(X(s * 6), Y(-23)), (X(s * 30), Y(-39)), (X(s * 60), Y(-61)), (X(s * 34), Y(-35))], SUN)
    c.poly([(X(-8), Y(-22)), (X(0), Y(-46)), (X(8), Y(-22)), (X(0), Y(-10))], GOLD)
    c.poly([(X(-6), Y(-23)), (X(0), Y(-44)), (X(0), Y(-13))], SUN)


def head(i):
    c = Canvas()
    if i < 2:  # only eyes in the dark
        for s in (-1, 1):
            x, y, h = OX + s * 30, HY - 18, (0.35, 1)[i]
            c.poly([(x - s * 17, y + 6), (x + s * 17, y - 10 * h - 2), (x + s * 14, y + 5), (x - s * 4, y + 8)], FERN)
            c.poly([(x - s * 13, y + 5), (x + s * 13, y - 7 * h - 1), (x + s * 11, y + 3), (x - s * 3, y + 6)], GLOW)
            c.poly([(x - s * 4, y + 3), (x + s * 7, y - 3 * h), (x + s * 5, y + 3)], WHITE)
        c.ink(INK)
        return c
    size = (0.72, 0.88, 0.97, 1, 1, 0.99, 0.97)[min(i - 2, 6)]
    jaw = (0, 0.16, 0.5, 0.96, 1, 0.5, 0.4)[min(i - 2, 6)]
    mane(c, size, 4, (0, 0, 0.03, 0.08, 0.05, -0.02, -0.04)[min(i - 2, 6)])
    face(c, size, jaw, i < 11)
    if i > 8:
        c.on &= shards((i - 8) * 0.19, 25, 7)
    c.ink(INK)
    return c


def fang(i):
    c = Canvas()
    long = (56, 96, 124, 124)[min(i, 3)]
    for w, shift, tone in ((1, 0, BONE), (0.8, -1.6, IVORY), (0.36, -4, WHITE)):
        c.poly([(OX + shift + 10 * math.sin(math.pi * k / 10) - 13 * w * (1 - (k / 10) ** 1.7), OY - long * (1 - k / 10)) for k in range(11)]
               + [(OX + shift + 10 * math.sin(math.pi * k / 10) + 13 * w * (1 - (k / 10) ** 1.7), OY - long * (1 - k / 10)) for k in range(10, -1, -1)], tone)
    c.poly([(OX - 17, OY - long - 3), (OX + 17, OY - long - 3), (OX + 14, OY - long + 9), (OX, OY - long + 14), (OX - 14, OY - long + 9)], GOLD)
    c.poly([(OX - 15, OY - long - 2), (OX + 4, OY - long - 2), (OX, OY - long + 5), (OX - 12, OY - long + 6)], SUN)
    if i > 3:
        c.on &= shards((i - 3) * 0.23, 16, 4)
    c.ink(INK)
    return c


def claw(i):
    c = Canvas()
    long, wide = (62, 96, 102, 106, 108, 110)[i], (11, 11, 6.6, 4, 2.6, 1.4)[i]
    a = math.radians(118)
    for k in (-1, 0, 1):
        x, y = XX - OX - k * 31, YY - OY - k * 7
        u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
        v = v + (u / long) ** 2 * 15 - 6
        q = np.clip(1 - (u / long) ** 2, 0, 1)
        gap = np.ones_like(q, bool) if i < 3 else np.sin(u * 0.12 + k + i) > -0.86 + 0.44 * (i - 3)
        for share, tone in ((1, FERN), (0.68, LIME), (0.34, WHITE)):
            c.put((np.abs(u) < long) & (np.abs(v) < wide * q * share) & gap, tone)
    c.ink(PINE)
    return c


def leaf(i):
    c = Canvas()
    a, w = i * 1.05, (7, 5, 2.4, 5, 7, 3)[i]
    tongue(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a, 23, w, 2, (FERN, LEAF, LIME))
    c.ink(INK)
    return c


def thorn(i):
    c, a = Canvas(), i * 0.9
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-7, -4), p(11, 0), p(-7, 4)], BONE)
    c.poly([p(-7, -4), p(9, 0), p(-6, 0)], WHITE)
    c.ink(INK)
    return c


def main():
    counts = {'back': (back, 11), 'front': (front, 11), 'head': (head, 14), 'fang': (fang, 8), 'claw': (claw, 6), 'leaf': (leaf, 6), 'thorn': (thorn, 4)}
    bake('jungle-maw', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
