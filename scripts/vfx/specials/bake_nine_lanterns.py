"""Bakes the lanterns and the fire tails of the nine-tailed fox's special (MA18, move 191) into the pixel part pack `nine-lanterns`.

    python scripts/vfx/specials/bake_nine_lanterns.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  lantern           a paper lantern with a fox's face, ears and a tassel: dark (1), lights up (2), burns (4), goes out with a
                    thread of smoke (4); 11
  tails             nine tails of fire, the pivot is 100 above the floor behind the foe: a fan that grows (4), sways (3), draws
                    together (2), one twisted pillar (4), which thins out into tongues of fire (5); 18
  hearth            the fire on the floor round their root: catches (2), burns (3), dies (4); 9
  burst             the blow, a ring of fire with a hollow middle (7)
  flame, ember      what flies (5 and 4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, WINE, BLOOD, RED, FLAME, ORANGE = rgb('2a0c14', '6a1420', '9c1a26', 'dc2430', 'f4502a', 'ff8a2a')
AMBER, GOLD, YOLK, CREAM, WHITE = rgb('e8a020', 'ffc23a', 'ffe27a', 'fff2cc', 'ffffff')
SHADE, PAPER, SNOW, GREY, DUSK = rgb('b89a9c', 'e6d6d4', 'fff8f2', '7c6870', '54424c')
FLOOR = OY + 100


def spine(x, y, a, long, bend, n=22):
    """A line that bends more and more towards its end."""
    pts = []
    for k in range(n + 1):
        pts.append((x, y, a))
        a += bend * (0.25 + 1.5 * (k / n) ** 1.6) / n
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
    return pts


def fat(pts, wide, end=1.0, off=0.0, start=0):
    """The outline of a brush of hair along `pts`: slim root, full in the middle, a pointed end."""
    n, left, right = len(pts) - 1, [], []
    for k in range(start, n + 1):
        x, y, a = pts[k]
        q = k / n
        w = wide * (0.3 + 0.7 * math.sin(min(1, q / 0.62) * math.pi / 2)) * (1 if q < 0.62 else max(0, 1 - ((q - 0.62) / 0.38) ** 1.7)) * end
        nx, ny = -math.sin(a), math.cos(a)
        left.append((x + nx * (off - w), y + ny * (off - w)))
        right.append((x + nx * (off + w), y + ny * (off + w)))
    return left + right[::-1]


def tail(c, x, y, a, long, wide, bend, seed):
    """One tail of fire: a white root, a golden band, a red end with licks of flame, as on the fox itself."""
    pts, rng = spine(x, y, a, long, bend), random.Random(seed)
    n = len(pts) - 1
    licks = [(k, s, rng.uniform(0.75, 1.1)) for k, s in ((13, 1), (15, -1), (18, 1))]
    for grow, tones in ((2.2, (INK,) * 3), (0, (BLOOD, RED, FLAME))):
        for k, s, q in licks:
            px, py, b = pts[k]
            w = wide * 0.55
            tongue(c, px - math.sin(b) * s * w, py + math.cos(b) * s * w, b + s * 0.6, long * 0.19 * q + grow * 1.6, wide * 0.36 + grow, s * -5, tones)
        c.poly(fat(pts, wide + grow), tones[0])
    own = Canvas()
    own.poly(fat(pts, wide), RED)
    u = np.full(XX.shape, 9.0)  # how far along the tail each pixel is
    near = np.full(XX.shape, 1e9)
    for k, (px, py, b) in enumerate(pts):
        d = np.hypot(XX - px, YY - py)
        closer = d < near
        near[closer], u[closer] = d[closer], (k + ((XX - px) * math.cos(b) + (YY - py) * math.sin(b))[closer] / (long / n)) / n
    across = near / wide
    jag = 0.05 * np.sin(across * 9 + seed) - 0.13 * across  # the bands run out in points
    for lim, tone in ((0.86, FLAME), (0.72, ORANGE), (0.6, GOLD), (0.48, YOLK), (0.38, CREAM)):
        c.put(own.on & (u + jag < lim), tone)
    lit = Canvas()
    lit.poly(fat(pts, wide, 0.36, -wide * 0.28 if math.cos(a) > -0.1 else wide * 0.28), RED)
    c.put(lit.on & own.on & (u > 0.66) & (u < 0.93), ORANGE)
    c.put(lit.on & own.on & (u + jag < 0.72) & (u > 0.5), YOLK)
    c.put(lit.on & own.on & (u + jag < 0.5), WHITE)
    dark = Canvas()
    dark.poly(fat(pts, wide, 0.3, wide * 0.7 if math.cos(a) > -0.1 else -wide * 0.7), RED)
    c.put(dark.on & own.on & (u + jag < 0.5), PAPER)
    c.put(dark.on & own.on & (u > 0.76), BLOOD)


def pillar(c, i):
    """Nine tails wound into one: bands that climb round it, and their red ends open at the top."""
    turn, thin = i * 0.7, (1.12, 1, 1.04, 0.98)[i]
    tall = (236, 262, 258, 262)[i]
    top = FLOOR - tall
    mid = lambda h: 9 * np.sin(h * 5.4 - i * 1.57) * np.clip(h * 2, 0, 1)
    rng = random.Random(3)
    for k in range(12):  # licks that leave its sides
        s, g = 1 if k % 2 else -1, (k / 12 + i * 0.13) % 1
        y = FLOOR - 4 - g * (tall - 96)
        x = OX + mid(np.float64(g)) + s * (22 + 22 * max(0, 1 - g * 3)) * thin
        for grow, tones in ((2.2, (INK,) * 3), (0, (BLOOD, RED, ORANGE) if s > 0 else (RED, FLAME, GOLD))):
            tongue(c, x, y, -math.pi / 2 + s * 0.72, 62 + 16 * rng.random() + grow, 17 + grow, s * -16, tones)
    for back in (True, False):
        for k in range(9):
            b = k / 9 * math.tau + turn
            if (math.sin(b) < 0) != back:
                continue
            x = OX + mid(np.float64(1)) + math.cos(b) * 34 * thin
            for grow, tones in ((2.4, (INK,) * 3), (0, (BLOOD, RED, ORANGE) if back else (RED, FLAME, GOLD))):
                tongue(c, x, top + 78 + 8 * math.sin(b), -math.pi / 2 + math.cos(b) * 0.6, (72 if back else 64) + 12 * math.sin(k * 2.3 + i) + grow, 15 + grow, math.cos(b) * -22, tones)
        if back:
            continue
    h = (FLOOR - YY) / (tall - 60)
    x, up = XX - OX - mid(np.clip(h, 0, 1)), FLOOR - YY
    wide = (41 + 22 * np.clip(1 - h * 3, 0, 1) ** 2 + 5 * np.sin(h * 7 - i * 1.6)) * thin
    on = (np.abs(x) < wide) & (up > -10 * np.sqrt(np.clip(1 - (x / wide) ** 2, 0, 1))) & (h < 1 + 0.03 * np.sin(x * 0.4))
    u = np.clip(x / wide, -1, 1)
    band = (np.arcsin(u) * 1.15 + h * 6.4 - turn * 1.4) / (math.tau / 5)
    q = band % 1
    c.put(on, INK)
    hot = 1 - h + 0.12 * np.sin(q * math.pi)
    for low, high, rows in ((0.07, 0.95, (RED, ORANGE, GOLD, CREAM)), (0.2, 0.84, (FLAME, GOLD, YOLK, WHITE)), (0.36, 0.64, (ORANGE, YOLK, CREAM, WHITE))):
        tone = np.digitize(hot - 0.1 * np.abs(q - 0.5), (0.2, 0.46, 0.74))
        c.put(on & (q > low) & (q < high), np.array(rows)[tone][on & (q > low) & (q < high)])
    edge = on & (u > 0.8)
    c.put(edge & (q > 0.07) & (q < 0.95), np.array((BLOOD, RED, ORANGE, GOLD))[np.digitize(hot, (0.2, 0.46, 0.74))][edge & (q > 0.07) & (q < 0.95)])


def tails(i):
    c = Canvas()
    if i < 9:
        grow = (0.3, 0.62, 0.9, 1, 1, 1, 1, 1.04, 1.1)[i]
        spread = (0.62, 0.86, 1, 1.03, 1, 0.98, 1, 0.66, 0.3)[i]
        for k in (0, 8, 1, 7, 2, 6, 3, 5, 4):
            u = (k - 4) / 4
            sway = 0.09 * math.sin(k * 1.3 + i * 2.1)
            a = -math.pi / 2 + u * 1.34 * spread + sway * 0.4
            long = (196 - 44 * abs(u) ** 1.5) * grow
            tail(c, OX + u * 13, FLOOR - 4, a, long, (16.5 if i > 1 else 13), (1.5 * (1 if u > 0 else -1) * (0.75 + 0.25 * abs(u)) + sway * 3) * (1 if i < 7 else 0.5 if i == 7 else -0.35), k)
    elif i < 13:
        pillar(c, i - 9)
    else:
        n, rng = i - 13, random.Random(12)
        for k in range(26 - n * 2):
            g, s = rng.random(), rng.uniform(-1, 1)
            y = FLOOR - 6 - g * 210 - n * 7
            long, wide = (62, 52, 42, 30, 19)[n] * rng.uniform(0.7, 1.1), (15, 12, 9, 6.4, 4)[n]
            tongue(c, OX + s * (40 + n * 9), y, -math.pi / 2 + s * 0.4, long, wide, 12 * (1 if k % 2 else -1), ((RED, ORANGE, YOLK), (RED, FLAME, GOLD), (BLOOD, RED, ORANGE), (WINE, BLOOD, FLAME), (WINE, BLOOD, RED))[n])
    c.ink(INK)
    return c


def lantern(i):
    """Its middle is the pivot; 56 wide."""
    c = Canvas()
    lit = (0, 1, 2, 3, 3, 3, 3, 1, 0, 0, 0)[i]
    skin = ((DUSK, GREY, SHADE, SHADE), (GREY, SHADE, PAPER, GOLD), (SHADE, GOLD, YOLK, CREAM), (AMBER, YOLK, CREAM, WHITE))[lit]
    mark, dark = (BLOOD if lit < 1 else RED), (WINE if lit < 2 else BLOOD)
    gone = i - 7 if i > 6 else 0
    # Ears.
    for s in (-1, 1):
        c.poly([(OX + s * 5, OY - 20), (OX + s * 25, OY - 43), (OX + s * 26, OY - 12)], dark if s > 0 else mark)
        c.poly([(OX + s * 13, OY - 21), (OX + s * 22.5, OY - 34), (OX + s * 22.5, OY - 14)], skin[2])
    # The hook and the tassel.
    near_line(c, OX, OY - 26, OX, OY - 40, 1.6, AMBER)
    sway = (0, 1, 0, 2, 0, -2, 0, 1, 2, 3, 4)[i]
    for k in (-1, 0, 1):
        near_line(c, OX + k * 2.4, OY + 34, OX + k * 4 + sway, OY + 50 - abs(k) * 2, 2, mark if k < 1 else dark)
    c.poly([(OX - 5, OY + 29), (OX + 5, OY + 29), (OX + 3, OY + 37), (OX - 3, OY + 37)], GOLD)
    # The paper body with its ribs, light inside.
    x, y = (XX - OX) / 28, (YY - OY) / 25
    on = np.abs(x) ** 2.4 + np.abs(y) ** 2.4 < 1
    c.put(on, skin[0])
    flick = (0, 0, 0, 0, 0.09, 0.02, -0.07, 0, 0, 0, 0)[i]
    d = np.hypot((x + (0.18 if lit < 2 else 0)) * 1.05, y + (0.2 if lit < 2 else -0.12))
    for r, tone in ((0.88, skin[1]), (0.66 + flick, skin[2]), (0.4 + flick, skin[3])):
        c.put(on & (d < r), tone)
    ribs = on & (np.abs((YY - OY + 2 * (1 - x * x)) % 9 - 4.5) > 3.9)
    c.put(ribs & (np.abs(x) > 0.5), skin[0])
    # The fox's face: slit eyes, a brow mark, cheeks, a nose.
    for s in (-1, 1):
        c.poly([(OX + s * 5, OY + 1), (OX + s * 20, OY - 9), (OX + s * 18, OY + 0), (OX + s * 10, OY + 4)], INK)
        c.poly([(OX + s * 9, OY + 0), (OX + s * 17, OY - 5), (OX + s * 15, OY - 0.5)], WHITE if lit > 1 else mark)
        c.poly([(OX + s * 27, OY + 3), (OX + s * 12, OY + 9), (OX + s * 25, OY + 10)], mark)
        c.poly([(OX + s * 23, OY + 13), (OX + s * 11, OY + 13), (OX + s * 19, OY + 18)], mark)
    c.poly([(OX, OY - 5), (OX - 5, OY - 15), (OX, OY - 22), (OX + 5, OY - 15)], mark)
    c.poly([(OX - 4, OY + 11), (OX + 4, OY + 11), (OX, OY + 16)], INK)
    for s, w in ((-1, 15), (1, 13)):  # golden caps
        yy = OY + s * 25
        c.poly([(OX - w, yy - 3.5), (OX + w, yy - 3.5), (OX + w - 2, yy + 3.5), (OX - w + 2, yy + 3.5)], AMBER)
        c.poly([(OX - w + 1, yy - 3), (OX + w * 0.4, yy - 3), (OX + w * 0.3, yy), (OX - w + 2, yy)], YOLK)
    c.ink(INK)
    if gone:  # the thread of smoke
        for k in range(9):
            t = k / 8
            near_line(c, OX + 7 * math.sin(t * 6 + gone), OY - 44 - t * 12 * (gone + 1), OX + 7 * math.sin(t * 6 + 0.75 + gone), OY - 44 - (t + 0.12) * 12 * (gone + 1), (3.4 - gone * 0.6) * (1 - t * 0.6), GREY if k % 2 else SHADE)
    if 0 < lit < 3 and i < 3:  # it catches: rays
        for k in range(8):
            a = k / 8 * math.tau + 0.39
            near_line(c, OX + math.cos(a) * 40, OY + math.sin(a) * 40, OX + math.cos(a) * (46 + 8 * i), OY + math.sin(a) * (46 + 8 * i), 1.8, YOLK)
    c.ink(INK)
    return c


def hearth(i):
    c, rng = Canvas(), random.Random(21)
    size, long = (0.5, 0.86, 1, 1, 1, 1.05, 1.1, 1.14, 1.18)[i], (22, 34, 40, 40, 40, 32, 24, 16, 9)[i]
    for k in range(26):
        a = k / 26 * math.tau
        x, y = OX + math.cos(a) * 92 * size * rng.uniform(0.86, 1.08), OY + math.sin(a) * 34 * size
        q = (0.7 + 0.5 * abs(math.sin(k * 1.9 + i * 1.2)))
        for grow, tones in ((2, (INK,) * 3), (0, (RED, ORANGE, YOLK) if i < 6 else (BLOOD, RED, ORANGE))):
            tongue(c, x, y + 4, -math.pi / 2 + math.cos(a) * 0.35, long * q + grow, (9 if i < 5 else 11 - i * 0.8) + grow, 7 * (1 if k % 2 else -1), tones)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (40, 70, 88, 100, 110, 118, 124)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.08, 0.08)
        start = r * (0.2 if i < 2 else 0.58 + 0.06 * i)
        big = k % 2 == 0
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * (0.95 if big else 0.6) * (1 if i < 4 else 0.7), (22, 24, 20, 16, 12, 8, 5)[i] * (1 if big else 0.7), 14 * (1 if k % 4 < 2 else -1), ((RED, GOLD, CREAM) if big else (RED, ORANGE, YOLK)) if i < 4 else (BLOOD, RED, ORANGE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.88)
        jag = 0.8 + 0.2 * np.abs((a / math.tau * 9 + 0.3 * i) % 1 - 0.5) * 2
        for share, tone in ((0.86, GOLD), (0.68, YOLK), (0.48, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def flame(i):
    """A small fox fire: round below, its end curled."""
    c = Canvas()
    long, wide = (22, 32, 34, 27, 16)[i], (8, 11, 10, 7, 4)[i]
    tongue(c, OX, OY + 14, -math.pi / 2, long, wide, (8, -8, 9, -9, 7)[i], (RED, GOLD, CREAM) if i < 3 else (BLOOD, RED, ORANGE))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.4, 4.4, 3.4, 2.4)[i]
    for share, tone in ((1, RED), (0.72, GOLD), (0.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'lantern': (lantern, 11), 'tails': (tails, 18), 'hearth': (hearth, 9), 'burst': (burst, 7), 'flame': (flame, 5), 'ember': (ember, 4)}
    bake('nine-lanterns', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
