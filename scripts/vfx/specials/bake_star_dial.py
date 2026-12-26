"""Bakes the clock of the star bird's special (MA22, move 197) into the pixel part pack `star-dial`.

    python scripts/vfx/specials/bake_star_dial.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  dial              a clock face of the night sky, flat on the floor round the foe: opens (4), its hands at each hour, to be
                    played backwards (12), stopped and lit (2), breaking up (6)
  strike            a pillar of light with a star on it, out of one hour mark (7), narrow, so the foe is seen
  toll              a ring of light along the floor (5)
  star, cog         what flies up (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, ray, rgb

INK, NIGHT, NAVY, INDIGO, BLUE = rgb('10122a', '1b2148', '2a3270', '46529c', '3aa0ff')
BRONZE, GOLD, SUN, WHITE = rgb('b87c28', 'f8c850', 'ffe9a6', 'fffaf0')
R, FLAT = 150, 0.46


def on_floor(deg, r):
    a = math.radians(deg - 90)
    return OX + math.cos(a) * r, OY + math.sin(a) * r * FLAT


def hand(c, deg, long, wide, tones):
    tip, left, right, tail = on_floor(deg, long), on_floor(deg - 90, wide), on_floor(deg + 90, wide), on_floor(deg + 180, long * 0.22)
    mid = on_floor(deg, long * 0.3)
    side = [(mid[0] + p[0] - OX, mid[1] + p[1] - OY) for p in (left, right)]
    c.poly([tip, side[0], tail, side[1]], tones[0])
    c.poly([tip, side[0], tail], tones[1])


def dial(i):
    c = Canvas()
    size = (0.3, 0.62, 0.9, 1)[i] if i < 4 else 1
    gone = max(0, i - 17) / 6.6
    lit = i in (16, 17)
    x, y = (XX - OX) / size, (YY - OY) / size / FLAT
    r, a = np.hypot(x, y), np.degrees(np.arctan2(x, -y)) % 360
    for q, tone in ((R, BRONZE), (R - 4, GOLD), (R - 10, NIGHT), (R - 13, NAVY), (R - 42, GOLD), (R - 45, NIGHT), (54, INDIGO), (51, NAVY), (30, NIGHT)):
        c.put(r < q, tone)
    c.put((r < R) & (r > R - 4) & (a > 200) & (a < 330), SUN)
    # Sixty strokes, and a sky with a few stars joined by lines.
    c.put((r < R - 14) & (r > R - 20) & (np.abs((a + 3) % 6 - 3) * r < 90), INDIGO)
    if i > 1:
        sky = [(24, 78), (52, 92), (81, 70), (128, 88), (156, 70), (206, 90), (238, 74), (262, 92), (301, 82), (334, 94)]
        points = [on_floor(d, q * size) for d, q in sky]
        for (x0, y0), (x1, y1) in [(points[k], points[k + 1]) for k in (0, 1, 3, 5, 6, 8)]:
            near_line(c, x0, y0, x1, y1, 0.8, INDIGO)
        for k, (px, py) in enumerate(points):
            ray(c, px, py, 0, 0, 4, 0.5, (WHITE, WHITE))
            c.dot(px, py, 3, lambda X, Y: np.abs(X - px) + np.abs(Y - py) < 2.6, WHITE if k % 3 else SUN)
    for h in range(12):  # the hour marks: a gold lozenge each, the quarters larger
        long, wide = (13, 7) if h % 3 == 0 else (10, 4.4)
        d = h * 30
        p = [on_floor(d, (R - 27 + long) * size), on_floor(d + wide * 0.55, (R - 27) * size), on_floor(d, (R - 27 - long) * size), on_floor(d - wide * 0.55, (R - 27) * size)]
        c.poly(p, WHITE if lit else GOLD)
        c.poly([p[0], p[3], p[2]], WHITE if lit else SUN)
    if i > 2:
        turn = (i - 4) if 4 <= i < 16 else 0
        hand(c, 300 + turn * 2.5, 62, 7, (BRONZE, GOLD))
        hand(c, turn * 30, 98, 6, (SUN if lit else GOLD, WHITE if lit else SUN))
        for q, tone in ((9, BRONZE), (7, GOLD), (4, BLUE), (1.8, WHITE)):
            c.put(r < q, tone)
    if lit:
        c.put((r < R - 10) & (r > R - 13), WHITE)
        c.put((r < 54) & (r > 51), WHITE)
    c.ink(INK)
    if gone:
        c.on &= shards(gone, 30, 21)
        c.ink(INK)
    if not c.on.any():
        c.dot(OX, OY, 4, lambda X, Y: np.hypot(X - OX, Y - OY) < 3, GOLD)
    return c


def strike(i):
    c = Canvas()
    tall = (34, 92, 138, 146, 146, 146, 146)[i]
    wide = (7, 11, 11, 8, 5.4, 3, 1.4)[i]
    up = OY - YY
    gone = (0, 0, 0, 0.04, 0.3, 0.56, 0.78)[i] * tall  # it leaves the floor and thins out upwards
    k = np.clip((up - gone) / (tall - gone), 0, 1)
    shape = np.sin(np.clip(k * 1.02, 0, 1) ** 0.62 * math.pi) ** 0.6
    on = (up > gone) & (up < tall)
    for w, tone in ((1, NAVY), (0.82, BLUE), (0.56, SUN), (0.3, WHITE)):
        c.put(on & (np.abs(XX - OX) < wide * w * shape), tone)
    if 0 < i < 6:
        y, big = OY - tall * 0.86, (0, 20, 30, 27, 21, 13)[i]
        for n in range(4):
            ray(c, OX, y, n * math.pi / 2 - math.pi / 2, 0, big * (1 if n % 2 == 0 else 0.72), 0.36, (GOLD, WHITE))
        for n in range(4):
            ray(c, OX, y, n * math.pi / 2 + math.pi / 4, 0, big * 0.5, 0.34, (BRONZE, SUN))
    if i < 4:
        r = (12, 18, 23, 27)[i]
        d = np.hypot((XX - OX) / r, (YY - OY) / (r * FLAT))
        c.put((d < 1) & (d > (0, 0.45, 0.66, 0.82)[i]), SUN)
    c.ink(INK)
    return c


def toll(i):
    c = Canvas()
    r, w = 60 + 122 * ease((i + 1) / 5), (13, 10, 7, 4.4, 2.2)[i]
    d = np.hypot(XX - OX, (YY - OY) / FLAT)
    c.put(np.abs(d - r) < w, BLUE)
    c.put(np.abs(d - r) < w * 0.66, SUN)
    c.put(np.abs(d - r) < w * 0.34, WHITE)
    if i > 2:
        c.on &= np.sin(np.arctan2(YY - OY, XX - OX) * 12) > -1.4 + (i - 2) * 0.7
    c.ink(NAVY)
    return c


def bit(kind, i):
    c = Canvas()
    if kind == 0:
        for n in range(4):
            ray(c, OX, OY, n * math.pi / 2 + i * 0.36, 0, (11, 10, 9, 10)[i], 0.42, (GOLD, WHITE))
    else:
        t, flat = i * 0.35, (1, 0.8, 0.45, 0.8)[i]
        x, y = (XX - OX) / flat, YY - OY
        d, a = np.hypot(x, y), np.arctan2(y, x) + t
        edge = 9.4 + 2.2 * (np.sin(a * 7) > 0)
        c.put(d < edge, GOLD)
        c.put((d < edge - 2) & (x + y < 0), SUN)
        c.put(d < 4.6, BRONZE)
        c.put(d < 3, NAVY)
    c.ink(INK)
    return c


def main():
    bake('star-dial', {'dial': [(dial, i) for i in range(24)], 'strike': [(strike, i) for i in range(7)], 'toll': [(toll, i) for i in range(5)], 'star': [(bit, 0, i) for i in range(4)], 'cog': [(bit, 1, i) for i in range(4)]})


if __name__ == '__main__':
    main()
