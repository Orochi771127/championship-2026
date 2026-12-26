"""Bakes the ball of tide water of the tide-mane seal's special (GR17, move 92) into the pixel part pack `water-ball`.

    python scripts/vfx/specials/bake_water_ball.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ball              a ball of sea as big as a house, a current winding round in it and a mane of water on its back: grows (3),
                    turns (4), is flattened by the slap (1); 8
  tail              a tail fluke of water with the seal's own mark, root at the pivot: draws back (2), swings (2), slaps (1),
                    runs off (3); 8
  crown-back        the crown of water it becomes, the far side, tall: shoots up (3), stands (2), falls (4); 9
  crown-front       the near side, low: the same; 9
  burst             the blow: water thrown out all round (6)
  ripple            rings on the floor (6)
  drop, bubble      spray (4 and 3)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NAVY, BLUE, AZURE, CYAN, PALE, WHITE = rgb('0c1434', '1a2c6e', '2358b8', '3a92e6', '66d8fa', 'b8f3ff', 'ffffff')
SILVER = rgb('dfe6f2')[0]


def ball(i):
    c = Canvas()
    R, turn = (24, 44, 62, 74, 74, 74, 74, 74)[i], i * math.tau / 12
    wx, wy = (1, 1, 1, 1.02, 0.98, 1.01, 0.98, 0.74)[i], (1, 1, 1, 0.98, 1.02, 0.99, 1.02, 1.14)[i]
    # A mane of water on its back, as the seal has one: long at the top, short below.
    for row, (long, wide, tones) in enumerate(((0.62, 0.17, (NAVY, BLUE, AZURE)), (0.42, 0.13, (BLUE, AZURE, CYAN)))):
        for k in range(9):
            a = math.radians(-62 - k * 22 - row * 9 + 7 * math.sin(i * 1.57 + k))
            q = R * long * (1 - 0.07 * k) * (1.1 if k % 2 else 0.84)
            tongue(c, OX + math.cos(a) * R * 0.86 * wx, OY + math.sin(a) * R * 0.86 * wy, a - 0.55, q + R * 0.2, R * wide, -R * 0.12, tones)
    x, y = (XX - OX) / (R * wx), (YY - OY) / (R * wy)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    inside = r <= 1 + 0.025 * np.sin(a * 7 + turn * 6)
    shade = np.sqrt(np.clip(1 - r * r, 0, 1)) * 0.42 - x * 0.36 - y * 0.5
    # The current: two arms that wind into the ball.
    arm = np.sin(2 * a - 7.5 * np.sqrt(np.clip(r, 0.02, 1)) - turn * 6 + 0.35 * np.sin(5 * a + turn * 6))
    level = shade + 0.2 * arm * np.clip(r * 1.6, 0.3, 1)
    c.put(inside, NAVY)
    for low, tone in ((-0.34, BLUE), (-0.04, AZURE), (0.3, CYAN), (0.62, PALE)):
        c.put(inside & (level > low) & (r < 0.96), tone)
    c.put(inside & (arm > 0.86) & (r > 0.2) & (r < 0.93) & (shade > -0.3), PALE)
    c.put(inside & (arm > 0.955) & (r > 0.24) & (r < 0.9) & (shade > -0.12), WHITE)
    # Light: a bright window on the upper left, a thin edge below.
    c.put(np.abs(np.hypot(x + 0.03, y + 0.03) - 0.83) < 0.045 * np.clip(1.5 - np.abs(a + 2.3) * 1.5, 0, 1), WHITE)
    c.put((np.abs(r - 0.9) < 0.03) & (a > 0.35) & (a < 1.35), CYAN)
    for k in range(5):
        b = turn * 1.5 + k * 1.31
        disc(c, OX + math.cos(b) * R * (0.3 + 0.1 * k), OY + math.sin(b) * R * (0.3 + 0.1 * k), max(1.6, R * 0.05), ((1, PALE), (0.5, WHITE)))
    c.ink(INK)
    return c


def tail(i):
    """The seal's own tail: a stem that bends like a whip, two white side leaves and the great blue one with the mark."""
    c = Canvas()
    a = math.radians((-64, -78, -40, 6, 40, 47, 52, 56)[i] - 90)
    bend, long = (-0.3, -0.5, -0.8, -0.5, 0.4, 0.3, 0.2, 0.2)[i], (0.74, 1, 1.05, 1.08, 1, 1, 1, 1)[i]
    pts, x, y = [], OX, OY
    for k in range(13):
        d = a - bend * (0.5 - k / 12) - bend * 0.5
        pts.append((x, y, d))
        x, y = x + math.cos(d) * 6.4 * long, y + math.sin(d) * 6.4 * long
    for share, off, tone in ((1, 0, NAVY), (0.76, -2, BLUE), (0.4, -5, AZURE), (0.14, -8, PALE)):
        for k in range(12):
            w, (px, py, d) = 19 - 0.75 * k, pts[k]
            o = off * w / 19
            near_line(c, px - math.sin(d) * o, py + math.cos(d) * o, pts[k + 1][0] - math.sin(d) * o, pts[k + 1][1] + math.cos(d) * o, w * share, tone)
    x, y, d = pts[11]
    for s in (-1, 1):
        tongue(c, x, y, d + s * 0.98, 78 * long, 21, s * 26, (NAVY, SILVER, WHITE))
        tongue(c, x + math.cos(d + s * 0.8) * 40 * long, y + math.sin(d + s * 0.8) * 40 * long, d + s * 0.72, 42 * long, 11, s * 4, (NAVY, BLUE, CYAN))
    tongue(c, x - math.cos(d) * 14, y - math.sin(d) * 14, d, 116 * long, 31, 0, (NAVY, BLUE, AZURE))
    mx, my = x + math.cos(d) * 40 * long, y + math.sin(d) * 40 * long
    u, v = (XX - mx) * math.cos(d) + (YY - my) * math.sin(d), -(XX - mx) * math.sin(d) + (YY - my) * math.cos(d)
    for share, tone in ((1, NAVY), (0.82, CYAN), (0.5, NAVY), (0.24, PALE)):
        c.put(np.abs(v) / 15 + np.abs(u) / 21 < share, tone)
    if i > 4:
        c.on &= shards((i - 4) * 0.25, 19, 3)
    c.ink(INK)
    return c


def crown(c, near, i):
    """One half of the crown's wall: an open cup of water with points, white along the edge."""
    grow, broken = (0.42, 0.8, 1.04, 1, 0.97, 0.86, 0.7, 0.5, 0.3)[i], (0, 0, 0, 0, 0, 0.13, 0.32, 0.54, 0.76)[i]
    rx, ry, tall = (54, 66, 72, 75, 77, 80, 83, 86, 88)[i], 27, (34 if near else 112) * grow
    s = 1 if near else -1
    X, Y = XX - OX, YY - OY
    for _ in range(2):  # the base follows the ellipse, the wall leans outwards
        v = np.clip((ry * s * np.sqrt(np.clip(1 - (X / (rx + 34)) ** 2, 0, 1)) - Y) / tall, 0, 1.3)
    u = X / (rx * (1 + 0.4 * v ** 1.3))
    on = np.abs(u) <= 1
    phi = np.arcsin(np.clip(u, -1, 1))
    base = ry * s * np.cos(phi)
    v = (base - Y) / tall
    n = 7 if near else 6
    wave = np.abs(np.sin(phi * n / 2 + (0.5 if near else math.pi / 2)))
    top = 0.44 + 0.56 * wave ** 2.6 + 0.05 * np.sin(phi * 9 + i)
    wall = on & (v >= -0.03) & (v <= top)
    streak = np.sin(phi * 23 + 2.4 * v + 0.6 * i)
    c.put(wall, BLUE)
    c.put(wall & (v < 0.34 + 0.12 * streak), NAVY if not near else BLUE)
    c.put(wall & (streak > 0.1) & (v > 0.14), AZURE)
    c.put(wall & (streak > 0.62) & (v > 0.2), CYAN)
    c.put(wall & (v > top - 0.2) & (streak > -0.7), CYAN)
    c.put(wall & (v > top - (0.24 if near else 0.12)), PALE)
    c.put(wall & (v > top - (0.12 if near else 0.055)), WHITE)
    # A bead of water on each point.
    if i > 0:
        for k in range(-4, 5):
            p = (math.pi * (k + 0.5) - (0.5 if near else math.pi / 2)) * 2 / n
            if abs(p) < 1.4 and (k * 5 + i) % 7 > (i - 5):
                x = OX + math.sin(p) * rx * 1.42
                y = OY + ry * s * math.cos(p) - tall * 1.06 - (6 if near else 9) - max(0, i - 3) * 3
                disc(c, x, y, 4.4 if near else 6.6, ((1, AZURE), (0.72, CYAN)))
                disc(c, x - 1.4, y - 1.6, 2.4, ((1, WHITE),))
    if broken:
        c.on &= shards(broken, 18, 4 + near)


def crown_back(i):
    c = Canvas()
    crown(c, False, i)
    c.ink(INK)
    return c


def crown_front(i):
    c = Canvas()
    crown(c, True, i)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (58, 82, 80, 90, 98, 106)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.2, 0.2)
        start = r * (0.2 if i < 2 else 0.6 + 0.06 * i)
        long = r * rng.choice((0.34, 0.5, 0.7, 1.05)) * (1 if i < 3 else 0.8 - 0.12 * (i - 3))
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, long, (17, 15, 11, 8, 6, 4)[i], 14 * (1 if k % 2 else -1), (BLUE, AZURE, PALE) if k % 3 else (AZURE, CYAN, WHITE))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((0.86, CYAN), (0.68, PALE), (0.5, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / 0.9) < r * share * (1 + 0.09 * np.sin(a * 9)), tone)
    c.ink(INK)
    return c


def ripple(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / 0.42
    r, a = np.hypot(x, y), np.arctan2(y, x)
    for n, at in enumerate((0, -34)):
        R, w = (22, 46, 68, 88, 104, 116)[i] + at, (9, 10, 9, 7, 5, 3)[i]
        if R < 12:
            continue
        band = np.abs(r - R - 3 * np.sin(a * 6 + i)) < w
        gap = np.sin(a * 5 + i * 0.9 + n) > (-2, -2, -0.9, -0.6, -0.25, 0.1)[i]
        c.put(band & gap, BLUE)
        c.put(band & gap & (np.abs(r - R - 3 * np.sin(a * 6 + i) + w * 0.3) < w * 0.6), CYAN)
        c.put(band & gap & (np.abs(r - R - 3 * np.sin(a * 6 + i) + w * 0.4) < w * 0.24), WHITE)
    c.ink(NAVY)
    return c


def drop(i):
    c = Canvas()
    tongue(c, OX, OY + 9, -math.pi / 2, (20, 17, 13, 9)[i], (7, 6, 5, 3.6)[i], 0, (BLUE, AZURE, CYAN))
    disc(c, OX - 1, OY + 4, (5, 4.4, 3.4, 2.4)[i], ((1, CYAN), (0.5, WHITE)))
    c.ink(INK)
    return c


def bubble(i):
    c, r = Canvas(), (5, 8, 11)[i]
    disc(c, OX, OY, r, ((1, AZURE), (0.8, CYAN)))
    disc(c, OX + 1, OY + 1, r * 0.62, ((1, AZURE),))
    disc(c, OX - r * 0.36, OY - r * 0.4, r * 0.3, ((1, WHITE),))
    c.ink(INK)
    return c


def main():
    counts = {'ball': (ball, 8), 'tail': (tail, 8), 'crown-back': (crown_back, 9), 'crown-front': (crown_front, 9), 'burst': (burst, 6), 'ripple': (ripple, 6), 'drop': (drop, 4), 'bubble': (bubble, 3)}
    bake('water-ball', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
