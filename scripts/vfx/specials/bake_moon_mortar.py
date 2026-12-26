"""Bakes the mortar of the moon-shadow feather hare's special (MA63, move 292) into the pixel part pack `moon-mortar`.

    python scripts/vfx/specials/bake_moon_mortar.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mortar            a mortar of jade with golden moons, as wide as two foes, the foe in it: comes out of the floor (4), empty
                    (1), its dust glows a little (1), more (1), white (1), breaks (5); 13. The pivot is where the foe stands
  lip               the front of its rim, before the foe's feet: stands (1), breaks (3); 4
  pestle            the pestle of jade between two feathered wings, a crescent on its head: takes shape (2), stands (1), glows
                    (1), falls (2), breaks (4); 10. Its lower end is 96 below the pivot
  dust              moon dust thrown up round the foe, a hole in the middle (7)
  burst             the blow: moons and stars in all directions (7)
  crescent, star, chip     small moons that turn, stars, bits of jade (4 each)
"""
import math
import random

import numpy as np
from PIL import Image

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, PLUM, VIOLET, LILAC, MIST = rgb('1a1026', '35234c', '54397a', '8764ae', 'bb9bd8', 'e2d2f2')
DEEP, PINE, JADE, MINT, FROST, WHITE = rgb('14403e', '23695c', '43a07c', '86d4a4', 'c8f4d2', 'fffbee')
BRONZE, GOLD, STRAW, CREAM = rgb('8a5a24', 'd89e3c', 'f8d27a', 'fff0c4')
RIM, FLAT, WIDE = OY - 26, 0.31, 116


def noise(size, seed):
    grid = (np.random.default_rng(seed).random((440 // size + 2, 440 // size + 2)) * 255).astype(np.uint8)
    return np.array(Image.fromarray(grid).resize((440, 440), Image.BICUBIC)) / 255.0


def moon(c, x, y, r, tones, turn=0.0, bite=0.42):
    """A crescent: a disc with another one taken out of it."""
    for q, tone in tones:
        c.dot(x, y, r + 1, lambda X, Y: (np.hypot(X - x, Y - y) <= r * q) & (np.hypot(X - x - math.cos(turn) * r * bite, Y - y - math.sin(turn) * r * bite) >= r * (1.74 - q) * 0.98), tone)


def half_at(s):
    """How wide the mortar is `s` under its rim."""
    return np.interp(s, [0, 13, 16, 34, 52, 64, 72, 84, 92], [116, 116, 106, 100, 80, 62, 62, 84, 86])


def jade(c, on, light, rough):
    for lo, tone in ((-9, DEEP), (0.1, PINE), (0.34, JADE), (0.62, MINT), (0.86, FROST)):
        c.put(on & (light + 0.2 * (rough - 0.5) > lo), tone)


def body(heat, sunk=0.0):
    c = Canvas()
    top = RIM + sunk
    # Down its wall: `s` under the rim, `u` across.
    s = YY - top
    for _ in range(4):
        u = np.clip((XX - OX) / half_at(np.clip(s, 0, 92)), -1, 1)
        s = YY - top - FLAT * half_at(np.clip(s, 0, 92)) * np.sqrt(1 - u * u)
    on = (np.abs(XX - OX) < half_at(np.clip(s, 0, 92))) & (s > -FLAT * WIDE) & (s < 90) & (YY > top)
    turn = np.arcsin(np.clip(u, -1, 1))
    light = 0.66 - 0.7 * np.abs(u + 0.44) ** 1.3 - 0.0036 * np.abs(s - 24)
    vein = noise(17, 5) + 0.5 * noise(7, 6)
    jade(c, on, light, vein)
    c.put(on & (np.abs(np.sin(vein * 9 + turn * 3) * 1.0) < 0.05) & (light > 0.2), MINT)
    for a, b, tone in ((15, 19, INK), (56, 58, INK), (74, 76, INK)):
        c.put(on & (s > a) & (s < b), tone)
    for a, b in ((19, 24), (58, 64)):  # golden bands
        c.put(on & (s > a) & (s < b), BRONZE)
        c.put(on & (s > a) & (s < b) & (light > 0.2), GOLD)
        c.put(on & (s > a) & (s < b - 2) & (light > 0.5), STRAW)
    c.put(on & (s > 24) & (s < 26), INK)
    # Golden moons and stars round it.
    for k in range(-3, 4):
        at = k * 0.58 + 0.1
        X, Y = (turn - at) * 82, s - 40
        for grow, tone in ((1.8, INK), (0, GOLD), (-1.6, STRAW)):
            r = 11 + grow
            c.put(on & (np.hypot(X, Y) < r) & (np.hypot(X - 5, Y + 1) > 9.4 - grow * 0.6), tone)
        X = (turn - at - 0.29) * 82
        c.put(on & (np.abs(X) + np.abs(Y) + 1.6 * np.minimum(np.abs(X), np.abs(Y)) < 6), INK)
        c.put(on & (np.abs(X) + np.abs(Y) + 1.6 * np.minimum(np.abs(X), np.abs(Y)) < 4), CREAM)
    # The rim: a thick ring, light at the far left; in it the bowl with the dust.
    ring = np.hypot((XX - OX) / WIDE, (YY - top) / (WIDE * FLAT))
    lip = (np.hypot((XX - OX) / WIDE, (YY - top - 13) / (WIDE * FLAT)) < 1) & (YY > top) | (ring < 1)
    c.put(lip & (YY > top) & (ring >= 1) & (np.abs(XX - OX) < WIDE), PINE)
    c.put(lip & (YY > top) & (ring >= 1) & (XX < OX + 40), JADE)
    c.put(lip & (YY > top) & (ring >= 1) & (XX < OX - 20) & (XX > OX - 100), MINT)
    c.put(ring < 1, INK)
    c.put(ring < 0.985, MINT)
    c.put((ring < 0.985) & (XX + YY < OX + top - 20), FROST)
    c.put((ring < 0.985) & (XX > OX + 60), JADE)
    hole = np.hypot((XX - OX) / (WIDE - 15), (YY - top) / ((WIDE - 15) * FLAT))
    c.put(hole < 1, INK)
    c.put(hole < 0.97, (DEEP, DEEP, PLUM, VIOLET)[heat])
    c.put((hole < 0.97) & (YY < top - 4) & (XX > OX - 20), (PINE, PINE, VIOLET, LILAC)[heat])
    fill = np.hypot((XX - OX) / (WIDE - 24), (YY - top - 5) / ((WIDE - 24) * FLAT * 0.86)) + 0.12 * (noise(8, 9) - 0.5)
    for q, tones in ((0.98, (PLUM, VIOLET, GOLD, STRAW)), (0.88, (VIOLET, LILAC, STRAW, CREAM)), (0.66, (LILAC, MIST, CREAM, WHITE)), (0.4, (MIST, CREAM, WHITE, WHITE))):
        c.put((fill < q) & (hole < 0.95), tones[heat])
    rng = random.Random(7)
    for _ in range(26):
        a, q = rng.uniform(0, math.tau), rng.uniform(0.1, 0.8)
        x, y = OX + math.cos(a) * q * 88, top + 5 + math.sin(a) * q * 24
        c.dot(x, y, 3, lambda X, Y: np.abs(X - x) + np.abs(Y - y) < 2.4, rng.choice((WHITE, STRAW, LILAC)))
    return c


def mortar(i):
    if i < 4:
        c = body(0, (84, 54, 24, -5)[i])
        c.on &= YY < OY + 92 - 24 + np.sqrt(np.clip(1 - ((XX - OX) / 124) ** 2, 0, 1)) * 24
        c.ink(INK)
        rng = random.Random(3)
        for n in range(17):  # the floor breaks up round it
            a = n / 16 * math.pi
            x, y, r = OX + math.cos(a) * 116, OY + 66 + math.sin(a) * 26, rng.uniform(8, 13)
            c.poly([(x - r, y + 5), (x - r * 0.6, y - r * 0.6), (x + r * 0.2, y - r), (x + r, y - r * 0.1), (x + r * 0.8, y + 6)], PLUM)
            c.poly([(x - r * 0.9, y + 2), (x - r * 0.5, y - r * 0.5), (x + r * 0.15, y - r * 0.8), (x, y + 1)], LILAC if n % 3 == 0 else VIOLET)
        c.ink(INK)
        return c
    c = body(i - 4 if i < 8 else 3)
    c.ink(INK)
    if i > 7:
        c.on &= shards((0.12, 0.3, 0.48, 0.64, 0.8)[i - 8], 27, 4)
        c.ink(INK)
    return c


def lip(i):
    c = body(0)
    ring = np.hypot((XX - OX) / (WIDE - 15), (YY - RIM) / ((WIDE - 15) * FLAT))
    c.on &= (ring > 1) & (YY > RIM + 16) & (YY < RIM + 22 + FLAT * WIDE * np.sqrt(np.clip(1 - ((XX - OX) / WIDE) ** 2, 0, 1)))
    if i:
        c.on &= shards((0.2, 0.46, 0.7)[i - 1], 20, 9)
        c.ink(INK)
    return c


FOOT = OY + 96  # the lower end of the pestle


def pestle(i):
    c = Canvas()
    glow = i == 3 or i in (4, 5)
    if i in (4, 5):  # what it leaves behind in the air
        for k in range(7):
            x = OX + (k - 3) * 11
            up = 212 - 6 * abs(k - 3) - (10 if (k + i) % 2 else 0)
            tongue(c, x, FOOT - 150, -math.pi / 2, up - 150, 7, 0, (VIOLET, LILAC, CREAM))
    # Two wings of long feathers at its waist, like the ears of the hare.
    lift = -0.42 if i in (4, 5) else 0
    for s in (-1, 1):
        for n, (a, long, wide) in enumerate(((0.5, 74, 11), (0.86, 86, 13), (1.2, 78, 12), (1.56, 58, 10))):
            at = -math.pi / 2 + s * (a + lift * (0.6 + 0.2 * n) + 0.12)
            x, y = OX + s * 13, FOOT - 96 + n * 6
            tongue(c, x, y, at, long, wide, s * 12, (NIGHT, PLUM if n % 2 else VIOLET, LILAC))
            ex, ey = x + math.cos(at) * long * 0.62, y + math.sin(at) * long * 0.62
            tongue(c, ex, ey, at + s * 0.2, long * 0.4, wide * 0.62, s * 4, (GOLD, STRAW, CREAM))
        for n, a in enumerate((0.7, 1.1, 1.5)):
            tongue(c, OX + s * 10, FOOT - 92 + n * 4, -math.pi / 2 + s * (a + lift), 36, 9, s * 5, (LILAC, MIST, WHITE))
    c.ink(INK)
    # The pestle: thick at both ends, thin at the waist, round.
    h = FOOT - YY
    half = np.interp(h, [-3, 4, 14, 50, 78, 106, 134, 164, 174, 180], [14, 24, 29, 26, 14.5, 14.5, 23, 26, 22, 12])
    u = (XX - OX) / half
    on = (np.abs(u) < 1) & (h > -3) & (h < 180)
    light = 0.7 - 0.74 * np.abs(u + 0.4) ** 1.3
    jade(c, on, light, noise(15, 12) + 0.4 * noise(6, 13))
    if glow:
        c.put(on & (h < 40) & (light > 0.0), STRAW)
        c.put(on & (h < 34) & (light > 0.3), CREAM)
        c.put(on & (h < 26) & (light > 0.42), WHITE)
    for a, b in ((44, 54), (76, 83), (101, 108), (132, 141)):
        bend = h + 5 * np.sqrt(np.clip(1 - u * u, 0, 1))
        c.put(on & (bend > a - 1.6) & (bend < b + 1.6), INK)
        c.put(on & (bend > a) & (bend < b), BRONZE)
        c.put(on & (bend > a) & (bend < b) & (light > 0.18), GOLD)
        c.put(on & (bend > a + 2) & (bend < b) & (light > 0.5), STRAW)
    c.ink(INK)
    for r, tones in ((19, ((1, INK), (0.86, BRONZE))), (15, ((1, GOLD),))):  # a round golden cap and the crescent on it
        disc(c, OX, FOOT - 178, r, tones, 0.42)
    top = FOOT - 200
    for grow, tone in ((2, INK), (0, BRONZE), (-2.4, GOLD), (-5, STRAW)):
        r = 22 + grow
        c.dot(OX, top, 26, lambda X, Y: (np.hypot(X - OX, Y - top) <= r) & (np.hypot(X - OX - 1, Y - top + 10) >= 16.5 - grow * 0.8), tone)
    if i < 2:
        c.on &= shards((0.6, 0.26)[i], 18, 8)
        c.ink(LILAC)
    elif i > 5:
        c.on &= shards((0.14, 0.36, 0.58, 0.78)[i - 6], 22, 8)
        c.ink(INK)
    return c


def dust(i):
    """Billows in a ring that opens; they are light above and violet below."""
    c, rng = Canvas(), random.Random(31)
    ring, fat = (56, 74, 88, 100, 110, 118, 124)[i], (19, 27, 29, 25, 18, 11, 5)[i]
    puffs = []
    for k in range(27):
        a = k / 27 * math.tau + rng.uniform(-0.14, 0.14)
        q = rng.uniform(0.85, 1.2) if k % 3 == 0 else rng.uniform(0.42, 0.74)
        far = ring * (1 if k % 3 == 0 else rng.choice((0.88, 1.02, 1.24)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.74, fat * q * (0.72 if math.sin(a) > 0.4 else 1.08)))
    for share, d, dy, tone in ((1.08, 0, 0.09, PLUM), (0.95, -0.04, -0.07, VIOLET), (0.74, -0.13, -0.24, LILAC), (0.48, -0.22, -0.42, MIST), (0.24, -0.3, -0.56, WHITE)):
        for x, y, r in puffs:
            disc(c, x + d * r, y + dy * r, r * share, ((1, tone),), 0.94)
            if 0.3 < share < 0.95:
                disc(c, x + (d + 0.44) * r, y + (dy + 0.12) * r, r * share * 0.6, ((1, tone),), 0.9)
    c.ink(INK)
    for k in range(18):
        a = rng.uniform(0, math.tau)
        x, y = OX + math.cos(a) * ring * rng.uniform(0.9, 1.3), OY + math.sin(a) * ring * 0.74 * rng.uniform(0.9, 1.3)
        c.dot(x, y, 4, lambda X, Y: np.abs(X - x) + np.abs(Y - y) < 2.8, STRAW if k % 2 else WHITE)
    return c


def twinkle(c, x, y, r, tones, turn=0.0):
    """A star of four long points."""
    for q, tone in tones:
        pts = [(x + math.cos(turn + k * math.pi / 4) * r * q * (1 if k % 2 == 0 else 0.3), y + math.sin(turn + k * math.pi / 4) * r * q * (1 if k % 2 == 0 else 0.3)) for k in range(8)]
        c.poly(pts, tone)


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (44, 74, 92, 106, 116, 124, 129)[i]
    thin = (1, 1, 1, 0.84, 0.64, 0.42, 0.24)[i]
    for k in range(16):
        a = k / 16 * math.tau + rng.uniform(-0.07, 0.07)
        start = r * (0.1 if i < 2 else 0.4 + 0.07 * i)
        long = r * (1.2 if k % 2 else 0.9) - start
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.94, a, max(6, long), (18 if k % 2 else 14) * thin, 0, (VIOLET, STRAW, WHITE) if k % 2 else (PLUM, LILAC, MIST))
    if i < 2:
        disc(c, OX, OY, r * 0.62, ((1, STRAW), (0.84, CREAM), (0.6, WHITE)))
    c.ink(INK)
    if i > 1:
        for k in range(8):
            a = k / 8 * math.tau + 0.2
            x, y = OX + math.cos(a) * r * 0.86, OY + math.sin(a) * r * 0.82
            if k % 2:
                twinkle(c, x, y, 17 * thin + 3, ((1.24, INK), (1, STRAW), (0.6, WHITE)))
            else:
                moon(c, x, y, 13 * thin + 2, ((1.16, INK), (1, GOLD), (0.86, CREAM)), a + math.pi)
    return c


def crescent(i):
    c = Canvas()
    moon(c, OX, OY, 11, ((1.18, INK), (1, GOLD), (0.88, CREAM)), i * math.pi / 2 + 0.6)
    return c


def star(i):
    c = Canvas()
    twinkle(c, OX, OY, (12, 9.5, 7, 4.6)[i], ((1.3, PLUM), (1, STRAW), (0.6, WHITE)), 0 if i % 2 == 0 else math.pi / 4)
    return c


def chip(i):
    c, a = Canvas(), i * 1.7 + 0.4
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-12, -5), p(2, -10), p(12, -2), p(6, 8), p(-7, 7)], PINE)
    c.poly([p(-12, -5), p(2, -10), p(8, -3), p(-3, 2)], MINT)
    c.poly([p(-10, -5), p(0, -8), p(-2, -3)], FROST)
    if i % 2:
        c.poly([p(6, 8), p(12, -2), p(8, -3), p(2, 7)], GOLD)
    c.ink(INK)
    return c


def main():
    counts = {'mortar': (mortar, 13), 'lip': (lip, 4), 'pestle': (pestle, 10), 'dust': (dust, 7), 'burst': (burst, 7), 'crescent': (crescent, 4), 'star': (star, 4), 'chip': (chip, 4)}
    bake('moon-mortar', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
