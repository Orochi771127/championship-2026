"""Bakes the parchment ticket of the golden angel's special (AW06, move 331) into the pixel part pack `light-warrant`.

    python scripts/vfx/specials/bake_light_warrant.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ticket            a giant ticket of parchment with bites in its sides, on a golden rod with two small wings, behind the foe, the
                    pivot is its middle: flutters (4), hangs (2), bulges under the stamp (1), white hot (1), tears (4); 12
  seal              the seal of light, a sun that is a target at the same time: falls (1), thump (1), glows (3), white (1),
                    to pieces (3); 9
  arrow             the big arrow of light, one picture per angle from -90 to 90 degrees, its point 84 before the pivot (13)
  burst             the blow: light and feathers, hollow (7)
  slip              a small ticket that turns over (6)
  feather, spark    what flies (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, UMBER, BRONZE, OCHRE, GOLD, YOLK, CREAM, WHITE = rgb('2c1c14', '6a4020', 'a86c28', 'd89a38', 'f8c850', 'ffe488', 'fff6d0', 'ffffff')
SHADE, PAPER, BRIGHT, WRITING = rgb('c8a068', 'ecd09a', 'fbeac0', '9c7448')
NAVY, BLUE, SKY, HAZE, PLUME = rgb('1c3c8c', '2c74e0', '7cc8ff', '9c98c4', 'dcdcf0')
HALF, TALL = 92, 222


def star(X, Y, r, points, deep=0.45, turn=0.0):
    a = (np.arctan2(Y, X) + turn) * points / math.tau % 1
    return np.hypot(X, Y) < r * (deep + (1 - deep) * np.abs(a * 2 - 1) ** 1.2)


def wing(c, x, y, side):
    """A small white wing at the end of the rod."""
    for k, (a, long) in enumerate(((-72, 40), (-52, 46), (-32, 46), (-12, 40), (8, 30))):
        a = math.radians(a)
        tongue(c, x, y, math.atan2(math.sin(a), math.cos(a) * side), long, 9, side * -5, (INK, HAZE, PLUME))
        tongue(c, x, y, math.atan2(math.sin(a), math.cos(a) * side), long - 4, 7, side * -5, (PLUME, WHITE))


def ticket(i):
    c = Canvas()
    amp, phase = (26, 24, 20, 13, 4, 4, 0, 4, 5, 6, 7, 8)[i], (0, 1.6, 3.2, 4.8, 0.6, 2.4, 0, 1.2, 1.2, 1.4, 1.6, 1.8)[i]
    top = OY - 104
    v = YY - top
    h = np.clip(v / TALL, 0, 1)
    bend = amp * np.sin(h * 4.2 + phase) * h ** 0.7
    slope = np.cos(h * 4.2 + phase) * amp / 26  # how the paper leans: light on what looks up
    squeeze = 1 - 0.1 * (amp / 26) * (1 + np.sin(h * 3 + phase * 1.3))
    if i == 6:  # the stamp presses it in, so it bulges
        squeeze = 1 + 0.07 * np.sin(h * math.pi)
    u = (XX - OX - bend) / squeeze
    bite = (np.hypot(np.abs(u) - HALF - 2, v - 58) < 15) | ((np.abs(((v + 4) % 14) - 7) < 3.4) & (np.abs(u) > HALF - 4) & (v > 80))
    zig = TALL - 7 + 5 * np.abs((u / 11) % 2 - 1) * 2
    on = (np.abs(u) < HALF) & (v > 0) & (v < zig) & ~bite
    c.put(on, PAPER)
    c.put(on & (slope > 0.45), BRIGHT)
    c.put(on & (slope < -0.35), SHADE)
    c.put(on & (u < -HALF * 0.72) & (slope > -0.35), BRIGHT)
    c.put(on & (u > HALF * 0.78) & (slope < 0.45), SHADE)
    # A frame of gold, a dotted line to tear along, a blue star at the head, lines of old writing.
    inner = np.maximum(np.abs(u) - (HALF - 14), np.maximum(12 - v, v - (TALL - 20)))
    c.put(on & (inner > -3.2) & (inner < 0) & (np.abs(v - 58) > 17), OCHRE)
    c.put(on & (inner > -1.8) & (inner < 0) & (np.abs(v - 58) > 17), GOLD)
    c.put(on & (np.abs(v - 58) < 1.4) & (np.abs(u) < HALF - 20) & (u % 12 < 7), WRITING)
    for r, tone in ((23, BRONZE), (21, GOLD), (15, NAVY), (12.5, BLUE), (6, SKY)):
        c.put(on & star(u, v - 34, r, 8, 0.6), tone)
    for side in (-1, 1):
        for k in range(3):
            c.put(on & (np.abs(v - 25 - k * 9) < 1.7) & (side * u > 31) & (side * u < 66 - k * 7), WRITING if k else BRONZE)
    rng = random.Random(4)
    for k in range(10):
        y, x = 76 + k * 13, -HALF + 24
        while x < HALF - 26:
            w = rng.choice((6, 9, 13, 17))
            c.put(on & (np.abs(v - y) < 2) & (u > x) & (u < min(x + w, HALF - 24)), WRITING)
            if rng.random() < 0.4:
                c.put(on & (np.abs(u - x - 2) < 1.6) & (v > y - 5) & (v < y + 2), WRITING)
            x += w + 5
    if i == 7:
        far = np.hypot(u, v - 160)
        for r, tone in ((170, YOLK), (128, CREAM), (92, WHITE)):
            c.put(on & (far < r + 9 * np.sin(np.arctan2(v - 160, u) * 9)), tone)
    if i > 7:  # strips tear off: first four rags, then smaller
        c.on &= shards((i - 7) * 0.2, 34, 12)
        paper = c.on.copy()
        edge = paper & ~(np.roll(paper, 2, 0) & np.roll(paper, -2, 0) & np.roll(paper, 2, 1) & np.roll(paper, -2, 1))
        c.put(edge, CREAM)
    c.ink(INK)
    # The rod it hangs on.
    if i < 9:
        wing(c, OX - HALF - 5, top + 2, -1)
        wing(c, OX + HALF + 5, top + 2, 1)
        for r, tone in ((8.5, INK), (6.6, BRONZE), (4.6, GOLD)):
            c.put((np.abs(XX - OX) < HALF + 6) & (np.abs(YY - top + (0 if r > 6 else 1)) < r), tone)
        c.put((np.abs(XX - OX) < HALF + 4) & (np.abs(YY - top + 3) < 1.3), CREAM)
        for x in (-HALF - 6, -40, 40, HALF + 6):
            for r, tone in ((11, INK), (9.4, BRONZE), (7.6, GOLD), (3.4, BLUE if abs(x) > 50 else CREAM)):
                c.put(np.hypot(XX - OX - x, YY - top) < r, tone)
    c.ink(INK)
    return c


def seal(i):
    c = Canvas()
    hot, k = i in (1, 5), min(i, 5)
    x, y = XX - OX, YY - OY
    r, a = np.hypot(x, y), np.arctan2(y, x)
    pulse = (0, 7, 0, 2.5, 1, 6)[k]
    for n in range(16):
        b, long = n / 16 * math.tau, (92 if n % 4 == 0 else 80 if n % 2 == 0 else 72) + pulse * 1.5
        half = 0.13
        p = lambda q, d: (OX + math.cos(b + d) * q, OY + math.sin(b + d) * q)
        c.poly([p(50, -half), p(long, 0), p(50, half)], OCHRE if not hot else YOLK)
        lit = -1 if math.cos(b - math.pi / 2) * -0.6 + math.sin(b - math.pi / 2) * -0.8 > 0 else 1
        c.poly([p(50, lit * half), p(long - 3, 0), p(50, 0)], YOLK if not hot else WHITE)
    c.ink(INK)
    tones = ((64, INK), (62, BRONZE), (60, GOLD), (53, CREAM), (44, INK), (42.5, NAVY), (41, BLUE), (31, INK), (29.5, GOLD), (27, CREAM), (17, BLUE), (10, SKY), (5, WHITE))
    for rad, tone in tones:
        if hot:
            tone = {id(INK): BRONZE, id(BRONZE): GOLD, id(GOLD): CREAM, id(CREAM): WHITE, id(NAVY): SKY, id(BLUE): CREAM, id(SKY): WHITE}.get(id(tone), WHITE)
        c.put(r < rad, tone)
    light = (np.cos(a) * -0.6 + np.sin(a) * -0.8) > 0.35
    c.put((r < 60) & (r > 57) & light, CREAM if not hot else WHITE)
    c.put((r < 41) & (r > 31) & (np.abs((a * 12 / math.tau + i * 0.25) % 1 - 0.5) < 0.17), SKY if not hot else WHITE)  # marks that run round
    c.put((r < 53) & (r > 44) & (np.abs((a * 24 / math.tau) % 1 - 0.5) < 0.14), OCHRE if not hot else YOLK)
    for n in range(4):  # the cross of a target
        b = n * math.pi / 2
        along, across = x * math.cos(b) + y * math.sin(b), -x * math.sin(b) + y * math.cos(b)
        c.put((along > 24) & (along < 62) & (np.abs(across) < 3.6), INK if not hot else GOLD)
        c.put((along > 25) & (along < 61) & (np.abs(across) < 2.1), YOLK if not hot else WHITE)
    if i == 0:
        c.on &= (r > 41) | (r < 17)
    if i > 5:
        c.on &= shards((i - 5) * 0.24, 17, 5)
    c.ink(INK if not hot else BRONZE)
    return c


def arrow(turn):
    c, t = Canvas(), math.radians(turn)
    ux, uy = math.cos(t), math.sin(t)
    a, b = (XX - OX) * ux + (YY - OY) * uy, -(XX - OX) * uy + (YY - OY) * ux
    p = lambda q, s: (OX + ux * q - uy * s, OY + uy * q + ux * s)
    up = 1 if ux * -0.8 - uy * 0.6 > 0 else -1  # the side that has the light
    # Three pairs of feathers of light at its end, white with blue.
    for n in range(4):
        q = -58 - n * 15
        for side in (-1, 1):
            for grow, tone in ((2.4, INK), (0, HAZE if side != up else PLUME), (-2.6, PLUME if side != up else WHITE)):
                c.poly([p(q + 16 + grow, side * 3), p(q - 14 - grow, side * (31 + grow - n * 2)), p(q - 26 - grow, side * (27 + grow - n * 2)), p(q - 10 - grow, side * 3)], tone)
            c.poly([p(q + 8, side * 6), p(q - 13, side * (25 - n * 2)), p(q - 16, side * (24 - n * 2)), p(q + 3, side * 6)], BLUE)
    # The shaft.
    for r, tone in ((8.4, INK), (6.4, OCHRE), (4.4, YOLK), (2.4, WHITE)):
        c.put((a > -112 - r) & (a < 40) & (np.abs(b) < r), tone)
    # The head: a long leaf with two barbs, a sun in its root.
    for grow, dark, light in ((2.6, INK, INK), (0, BRONZE, OCHRE), (-3.4, GOLD, YOLK), (-8, YOLK, CREAM)):
        for side in (-1, 1):
            c.poly([p(84 + grow * 1.8, 0), p(38, side * (22 + grow)), p(8 - grow, side * (34 + grow)), p(20 - grow, side * 9), p(20, 0)], light if side == up * -1 or grow > 0 else dark)
    c.poly([p(74, 0), p(36, 7), p(26, 0), p(36, -7)], WHITE)
    for r, tone in ((17, INK), (15, GOLD), (11, NAVY), (9, BLUE), (4.6, WHITE)):
        c.put(star(XX - OX - ux * 14, YY - OY - uy * 14, r, 8, 0.7), tone)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (52, 84, 90, 99, 108, 115, 121)[i]
    n = 24
    for k in range(n):
        a = k / n * math.tau + (0 if k % 3 == 0 else rng.uniform(-0.06, 0.06))
        start = r * (0.22 if i < 2 else 0.52 + 0.065 * i)
        long = r * (0.86 if k % 3 == 0 else rng.uniform(0.4, 0.6)) * (1 if i < 4 else 0.62)
        plume = k % 3 == 1
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.93, a, long, (20, 20, 15, 12, 9, 6, 4)[i] * (1 if not plume else 0.85), 0 if not plume else 10, (HAZE, PLUME, WHITE) if plume else (OCHRE, YOLK, WHITE))
    if i < 2:
        for r2, tone in ((1.05, GOLD), (0.9, YOLK), (0.7, CREAM), (0.46, WHITE)):
            c.put(star(XX - OX, (YY - OY) / 0.93, r * r2, 12, 0.72), tone)
    c.ink(INK)
    return c


def slip(i):
    """A small ticket in the air: seen flat, tilted, from its edge."""
    c, a = Canvas(), i / 6 * math.tau + 0.4
    wide, lean = 6 + 12 * abs(math.cos(a)), 0.5 * math.sin(a * 0.5 + 0.6)
    ux, uy = math.cos(lean), math.sin(lean)
    x, y = XX - OX, YY - OY
    u, v = (x * ux + y * uy) / wide, (-x * uy + y * ux) / 12.5
    on = (np.abs(u) < 1) & (np.abs(v + 0.18 * np.sin(u * 2)) < 1) & (np.hypot((np.abs(u) - 1) * wide, v * 12.5) > 4)
    back = math.cos(a) < 0
    c.put(on, SHADE if back else PAPER)
    c.put(on & (v < 0.1), PAPER if back else BRIGHT)
    if not back and wide > 9:
        c.put(on & (np.hypot(u * wide + 5, v * 12.5) < 4.6), GOLD)
        c.put(on & (np.hypot(u * wide + 5, v * 12.5) < 2.6), BLUE)
        c.put(on & (np.abs(np.abs(v) - 0.42) < 0.1) & (u > 0.12) & (u < 0.76), WRITING)
    c.ink(INK)
    return c


def feather(i):
    c, a = Canvas(), (0.3, 0.9, 1.6, 2.3)[i]
    tongue(c, OX - math.cos(a) * 14, OY - math.sin(a) * 14, a, 29, 8, 7, (HAZE, PLUME, WHITE))
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (12, 9.5, 7, 4)[i]
    for share, tone in ((1, GOLD), (0.66, CREAM), (0.34, WHITE)):
        c.put(star(XX - OX, YY - OY, r * share, 4, 0.34), tone)
    c.ink(UMBER)
    return c


def main():
    counts = {'ticket': (ticket, 12), 'seal': (seal, 9), 'burst': (burst, 7), 'slip': (slip, 6), 'feather': (feather, 4), 'spark': (spark, 4)}
    bake('light-warrant', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'arrow': [(arrow, a) for a in ANGLES]})


if __name__ == '__main__':
    main()
