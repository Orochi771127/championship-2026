"""Bakes the crown of the star king's special (UL27, move 534) into the pixel part pack `crown-hoard`.

    python scripts/vfx/specials/bake_crown_hoard.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  crown             his own crown, as wide as a house: upside down, a bowl full of coins (2), tips over (4), shaken out (2), and
                    in violet fire (3); the pivot is its middle
  pour              the coins that run out of it, a column 150 px long under the pivot (4)
  heap              the coins on the floor round the foe, higher and higher (6), glowing (2); the front half is `heap-front`
  fire              a violet flame (6)
  blast             the heap goes up: tongues of violet fire all round (7), hollow after one
  coin              (6), star (4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, rgb, tongue

INK, NAVY, ROYAL, BLUE = rgb('120e24', '14205e', '2036a8', '4a78f0')
BRONZE, GOLD, SUN, WHITE = rgb('b8731a', 'ffc02e', 'ffe884', 'fffaf0')
PLUM, VIOLET, ORCHID, LILAC = rgb('3c1466', '7a26d4', 'b95cff', 'ecc4ff')


def star(c, x, y, r, turn, tones):
    for share, tone in zip((1, 0.72), tones):
        c.poly([(x + math.cos(turn - math.pi / 2 + k * math.pi / 5) * r * share * (1 if k % 2 == 0 else 0.46), y + math.sin(turn - math.pi / 2 + k * math.pi / 5) * r * share * (1 if k % 2 == 0 else 0.46)) for k in range(10)], tone)


def crown(i):
    c = Canvas()
    deg = (180, 180, 158, 122, 84, 52, 36, 46, 40, 40, 40)[i]
    size = (0.6, 1)[i] if i < 2 else 1
    a = math.radians(deg)
    x = ((XX - OX) * math.cos(a) + (YY - OY) * math.sin(a)) / size
    y = (-(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)) / size
    at = lambda px, py: (OX + size * (px * math.cos(a) - py * math.sin(a)), OY + size * (px * math.sin(a) + py * math.cos(a)))
    for px, py, r in ((0, -66, 25), (-50, -44, 16), (50, -44, 16)):
        star(c, *at(px, py), r * size, a, (GOLD, SUN))
    # Puffs of blue cloth between gold bands.
    dome = np.hypot(x / 68, (y + 4) / 46) < 1
    body = dome & (y < 22)
    c.put(body, NAVY)
    for m, w in ((-44, 23), (0, 24), (44, 23)):
        puff = np.hypot((x - m) / w, (y + 6) / 42) < 1
        c.put(body & puff, ROYAL)
        c.put(body & (np.hypot((x - m + 5) / (w * 0.5), (y + 16) / 22) < 1), BLUE)
    for m, bow in ((-23, -8), (23, 8)):
        band = np.abs(x - m - bow * (1 - ((y + 4) / 46) ** 2)) < 6.4
        c.put(body & band, BRONZE)
        c.put(body & (np.abs(x - m - bow * (1 - ((y + 4) / 46) ** 2) + 1) < 4.6), GOLD)
        c.put(body & (np.abs(x - m - bow * (1 - ((y + 4) / 46) ** 2) + 2.4) < 1.6), SUN)
    rim = (np.abs(x) < 70) & (np.abs(y - 26 - 5 * (1 - (x / 70) ** 2)) < 12)
    c.put(rim, BRONZE)
    c.put(rim & (y - 26 - 5 * (1 - (x / 70) ** 2) < 7), GOLD)
    c.put(rim & (np.abs(y - 26 - 5 * (1 - (x / 70) ** 2) + 7) < 2), SUN)
    for m in (-46, 0, 46):
        g = np.hypot((x - m) / 9, (y - 29) / 9) < 1
        c.put(np.hypot(x - m, y - 29) < 11.4, INK)
        c.put(g, BLUE if m == 0 else VIOLET)
        c.put(np.hypot(x - m + 3, y - 26) < 3.2, WHITE)
    if deg > 100:  # the coins in it, heaped over the rim
        rng = random.Random(5)
        left = 1 if i < 2 else (0.9, 0.6)[i - 2]
        for n in range(int(44 * left)):
            u = rng.uniform(-1, 1)
            money(c, *at(u * 54, 40 + rng.random() * 26 * (1 - u * u) * left), rng.choice((7, 8, 9)) * size, rng.choice((0.5, 0.7, 0.9)), int(rng.random() < 0.3))
        front = rim & (y < 37)
        c.put(front, GOLD)
        c.put(front & (y < 24), SUN)
        c.put(front & (y > 33), BRONZE)
        for m in (-46, 0, 46):
            c.put(np.hypot(x - m, y - 28) < 9.6, INK)
            c.put(np.hypot(x - m, y - 28) < 7.6, BLUE if m == 0 else VIOLET)
            c.put(np.hypot(x - m + 2, y - 30) < 2.6, WHITE)
    elif deg > 60:  # tipped over, one looks into it
        mouth = np.hypot(x / 62, (y - 37) / 8) < 1
        c.put(mouth, INK)
        c.put(mouth & (np.hypot(x / 54, (y - 37) / 5) < 1), GOLD)
        c.put(mouth & (np.hypot((x - 12) / 26, (y - 37) / 3) < 1), SUN)
    c.ink(INK)
    if i > 7:
        k = (i - 7) / 3.4
        rng = random.Random(i)
        for n in range(15):
            u = -66 + n * 9.4
            tongue(c, OX + u, OY + 46 - 74 * k * (0.7 + 0.3 * rng.random()), -math.pi / 2 + rng.uniform(-0.2, 0.2), 58 * (1.2 - k), 10, rng.uniform(-7, 7), (PLUM, VIOLET, ORCHID, LILAC))
        c.on &= ~((YY > OY + 50 - 84 * k) & (YY > OY - 60))
        for n in range(15):
            u = -66 + n * 9.4
            tongue(c, OX + u, OY + 52 - 84 * k, -math.pi / 2 + rng.uniform(-0.2, 0.2), 34 * (1.3 - k), 9, rng.uniform(-5, 5), (PLUM, VIOLET, ORCHID, LILAC))
        c.ink(INK)
    return c


def money(c, x, y, r, flat, shade=0):
    """One coin lying or turning, with a star on it."""
    c.dot(x, y, r + 3, lambda X, Y: np.hypot((X - x) / (r + 1.4), (Y - y - 1.2) / ((r + 0.6) * flat + 1.6)) < 1, INK)
    c.dot(x, y, r + 2, lambda X, Y: np.hypot((X - x) / r, (Y - y - 1.4) / (r * flat + 0.8)) < 1, BRONZE)
    c.dot(x, y, r + 2, lambda X, Y: np.hypot((X - x) / r, (Y - y) / (r * flat)) < 1, (GOLD, SUN)[shade])
    if flat > 0.3:
        c.dot(x, y, r, lambda X, Y: np.hypot((X - x + r * 0.2) / (r * 0.56), (Y - y + r * flat * 0.24) / (r * flat * 0.5)) < 1, (SUN, WHITE)[shade])


def pour(i):
    c, rng = Canvas(), random.Random(12)
    for n in range(46):
        u = rng.uniform(-1, 1)
        y = (rng.uniform(0, 150) + i * 37.5) % 150
        x = u * (30 + 9 * (y / 150))
        money(c, OX + x, OY + y, rng.choice((7, 8, 9)), (1, 0.7, 0.35, 0.2)[(n + i) % 4], int(rng.random() < 0.3))
    return c


def heap(front, i):
    c, rng = Canvas(), random.Random(40 + front)
    high = (10, 24, 42, 58, 72, 82, 82, 82)[i]
    wide = (54, 76, 94, 106, 114, 120, 120, 120)[i]
    coins = []
    for n in range(210):
        u = rng.uniform(-1, 1)
        k = rng.random() ** 0.8
        top = (1 - abs(u) ** 1.6) * high * (0.5 if front else 1)
        foot = math.sqrt(max(0, 1 - u * u)) * wide * 0.36 * (1 if front else -0.5)
        coins.append((OY + foot * (1 - 0.6 * k) - top * k, OX + u * wide, rng.choice((7, 8, 9)), rng.choice((0.5, 0.62, 0.8, 0.4)), rng.random()))
    glow = i > 5
    for y, x, r, flat, q in sorted(coins):
        money(c, x, y, r, flat, int(q < (0.55 if glow and (int(q * 90) + i) % 2 else 0.22)))
    return c


def fire(i):
    c, rng = Canvas(), random.Random(i * 5 + 2)
    k = (0.5, 0.85, 1, 1, 0.75, 0.4)[i]
    for dx, long, w in ((-12, 46, 11), (12, 52, 11), (0, 78, 15)):
        tongue(c, OX + dx, OY + 6, -math.pi / 2 + rng.uniform(-0.14, 0.14), long * k * rng.uniform(0.9, 1.1), w * (0.5 + 0.5 * k), rng.uniform(-10, 10), (PLUM, VIOLET, ORCHID, LILAC))
    c.ink(INK)
    return c


def blast(i):
    c, rng = Canvas(), random.Random(19)
    t = i / 6
    r = 14 + 62 * ease(t)
    if i == 0:
        c.put(np.hypot((XX - OX) / 62, (YY - OY) / 52) < 1, VIOLET)
        c.put(np.hypot((XX - OX) / 50, (YY - OY) / 42) < 1, LILAC)
        c.put(np.hypot((XX - OX) / 36, (YY - OY) / 30) < 1, WHITE)
    for n in range(20):
        a = n / 20 * math.tau + rng.uniform(-0.08, 0.08)
        long = (52, 78, 76, 62, 44, 28, 14)[i] * rng.uniform(0.75, 1.25)
        tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r * 0.86, a, long, 13 * (1 - 0.62 * t), rng.uniform(-9, 9), (PLUM, VIOLET, ORCHID, LILAC) if i < 5 else (PLUM, VIOLET))
    c.ink(INK)
    return c


def coin(i):
    c = Canvas()
    money(c, OX, OY, 11, (1, 0.8, 0.45, 0.16, 0.45, 0.8)[i], 0)
    if i in (0, 1, 5):
        star(c, OX, OY, 6.4, 0, (BRONZE, SUN))
    return c


def spark(i):
    c = Canvas()
    star(c, OX, OY, (12, 11, 9, 7)[i], i * 0.5, (GOLD, WHITE))
    c.ink(INK)
    return c


def main():
    counts = {'crown': (crown, 11), 'pour': (pour, 4), 'fire': (fire, 6), 'blast': (blast, 7), 'coin': (coin, 6), 'star': (spark, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('crown-hoard', {**clips, 'heap': [(heap, 0, i) for i in range(8)], 'heap-front': [(heap, 1, i) for i in range(8)]})


if __name__ == '__main__':
    main()
