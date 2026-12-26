"""Bakes the knife act of the jester's special (UL21, move 518) into the pixel part pack `knife-wheel`.

    python scripts/vfx/specials/bake_knife_wheel.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wheel             the round board of the circus on its golden stand, the foe before it: folds open (3), turns by 15 degrees
                    (6), turns so fast that it blurs (3), goes to pieces (5); 17
  knife             the jester's knife for every 15 degrees it can point to (24)
  card              the last card: its back (1), turns over (3), the joker (2), burns up (4); 10
  burst             a night in eclipse: black disc, red ring, rays; hollow after two pictures (7)
  bit               playing cards in the air (6)
  spark             red and gold confetti (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, ray, rgb

INK, COAL, SOOT, WINE, RED, ROSE = rgb('140c16', '261b2b', '43324a', '7d1030', 'd81e44', 'ff6a7e')
BRONZE, GOLD, SUN, CREAM, WHITE = rgb('8a5516', 'e0a02c', 'ffdc6e', 'fff0d6', 'ffffff')
R, CY = 92, OY - 100


def turned(deg, x0=OX, y0=OY):
    a = math.radians(deg)
    return (XX - x0) * math.cos(a) + (YY - y0) * math.sin(a), -(XX - x0) * math.sin(a) + (YY - y0) * math.cos(a)


def diamond(c, x, y, r, tone):
    c.dot(x, y, r + 2, lambda X, Y: np.abs(X - x) / 0.72 + np.abs(Y - y) <= r, tone)


def heart(c, x, y, r, tone):
    def inside(X, Y):
        u, v = (X - x) / r, (Y - y) / r
        lobe = np.minimum(np.hypot(u - 0.46, v + 0.3), np.hypot(u + 0.46, v + 0.3)) <= 0.54
        return lobe | ((v > -0.3) & (np.abs(u) <= (1 - v) * 0.77) & (v <= 1))
    c.dot(x, y, r * 1.2 + 2, inside, tone)


def wheel(i):
    c = Canvas()
    wide = (0.16, 0.5, 0.84)[i] if i < 3 else 1
    # The stand.
    for s in (-1, 1):
        near_line(c, OX + s * 26 * wide, CY + 34, OX + s * 66 * wide, OY - 3, 5.4, BRONZE)
        near_line(c, OX + s * 26 * wide - 1.4, CY + 33, OX + s * 66 * wide - 1.4, OY - 4, 3, GOLD)
        c.poly([(OX + s * 66 * wide - 13, OY + 3), (OX + s * 66 * wide + 13, OY + 3), (OX + s * 66 * wide + 8, OY - 6), (OX + s * 66 * wide - 8, OY - 6)], GOLD)
    x, y = (XX - OX) / wide, YY - CY
    r, a = np.hypot(x, y), np.degrees(np.arctan2(y, x)) % 360
    turn = (i - 3) * 15 if 3 <= i < 9 else 0
    c.put(r <= R + 6, BRONZE)
    c.put((r <= R + 5) & (y + x * 0.4 < 40), GOLD)
    c.put((r <= R + 3) & (y + x * 0.6 < -30), SUN)
    c.put(r <= R - 4, INK)
    if 9 <= i < 12:  # only rings of colour and streaks
        for q, tone in ((R - 6, WINE), (R - 20, RED), (R - 34, WINE), (R - 50, SOOT), (R - 62, RED)):
            c.put(r <= q, tone)
        for k in range(9):
            s = (a - k * 40 - i * 13) % 360
            c.put((s < 54) & (np.abs(r - (26 + (k * 17) % 58)) < 2.2 * (1 - s / 54) + 0.6), (SUN, ROSE, CREAM)[k % 3])
    else:
        k = ((a - turn) // 45).astype(int) % 2
        near = (a - turn) % 45
        board = r <= R - 6
        c.put(board & (k == 0), RED)
        c.put(board & (k == 1), COAL)
        c.put(board & (r > R - 22) & (k == 0), WINE)
        c.put(board & (r > R - 22) & (k == 1), SOOT)
        c.put(board & (np.minimum(near, 45 - near) * r * math.pi / 180 < 1.3), GOLD)
        for q in range(8):
            b = math.radians(q * 45 + 22.5 + turn)
            px, py = OX + math.cos(b) * 54 * wide, CY + math.sin(b) * 54
            if wide > 0.6:
                diamond(c, px, py, 12, CREAM if q % 2 else INK) if q % 2 else heart(c, px, py, 9, CREAM)
    for r0, tone in ((25, BRONZE), (22, GOLD), (18, INK), (15, WINE), (9, RED)):
        c.put(r <= r0, tone)
    c.put((np.abs(x) / 0.5 + np.abs(y) <= 12), SUN)
    for q in range(12):  # bulbs on the rim, every other one lit
        b = math.radians(q * 30 + 15)
        px, py = OX + math.cos(b) * (R + 1) * wide, CY + math.sin(b) * (R + 1)
        lit = (q + i) % 2 == 0
        c.dot(px, py, 6, lambda X, Y: np.hypot(X - px, Y - py) <= 4.4, SUN if lit else BRONZE)
        c.dot(px, py, 6, lambda X, Y: np.hypot(X - px, Y - py) <= 2.4, WHITE if lit else GOLD)
    if i >= 12:
        c.on &= shards((i - 11) * 0.19, 25, 11)
    c.ink(INK)
    return c


def knife(i):
    c, a = Canvas(), math.radians(i * 15)
    ux, uy = math.cos(a), math.sin(a)
    P = lambda k, s: (OX + ux * k - uy * s, OY + uy * k + ux * s)
    c.poly([P(22, 0), P(8, -6), P(-6, -6), P(-6, 6), P(8, 6)], SOOT)
    c.poly([P(22, 0), P(8, -6), P(-6, -6), P(-6, 0)], CREAM)
    c.poly([P(20, 0), P(8, -2), P(-6, -2), P(-6, 1)], WHITE)
    c.poly([P(-6, -9), P(-10, -9), P(-10, 9), P(-6, 9)], GOLD)
    c.poly([P(-10, -3.6), P(-23, -3.6), P(-23, 3.6), P(-10, 3.6)], RED)
    c.poly([P(-10, -3.6), P(-23, -3.6), P(-23, -1), P(-10, -1)], ROSE)
    x, y = P(-25, 0)
    c.dot(x, y, 5, lambda X, Y: np.hypot(X - x, Y - y) <= 4, GOLD)
    c.ink(INK)
    return c


def card(i):
    c = Canvas()
    wide = (1, 0.62, 0.14, 0.62, 1, 1, 1, 1, 1, 1)[i]
    w, h = 37 * wide, 54
    x, y = XX - OX, YY - OY
    on = (np.abs(x) <= w) & (np.abs(y) <= h) & ((np.abs(x) - w + 8 * wide) / max(wide, 0.2) + np.abs(y) - h + 8 <= 8)
    c.put(on, CREAM)
    inner = on & (np.abs(x) <= w - 5 * wide) & (np.abs(y) <= h - 5)
    if i < 2:  # harlequin back
        c.put(inner, RED)
        c.put(inner & (((x / wide + y * 0.72) // 11 + (x / wide - y * 0.72) // 11) % 2 == 0), COAL)
        c.put(np.abs(x) / wide / 0.72 + np.abs(y) <= 20, GOLD)
        c.put(np.abs(x) / wide / 0.72 + np.abs(y) <= 14, WINE)
    elif i > 2:  # the joker
        c.put(inner, SOOT)
        c.put(inner & (np.hypot(x / wide, y + 4) < 34), COAL)
        q = lambda px, py: (OX + px * wide, OY + py)
        for s in (-1, 1):
            c.poly([q(0, -14), q(s * 6, -34), q(s * 26, -30), q(s * 30, -4), q(s * 20, -14), q(s * 13, -2)], RED if s < 0 else WINE)
            bx, by = q(s * 30, 0)
            c.dot(bx, by, 6, lambda X, Y: np.hypot((X - bx) / wide, Y - by) <= 4.6, GOLD)
        c.put((np.abs(x) / wide <= 17 - np.clip(y - 4, 0, 99) * 0.62) & (y > -14) & (y < 27), CREAM)
        c.put((np.abs(x) / wide <= 19) & (np.abs(y + 14 - np.abs(x) / wide * 0.12) < 4), GOLD)
        for s in (-1, 1):
            c.poly([q(s * 3, -2), q(s * 14, -8), q(s * 12, 2)], INK)
            c.poly([q(s * 6, -2), q(s * 12, -5), q(s * 10, 0)], RED)
        c.poly([q(-14, 7), q(14, 7), q(8, 17), q(0, 20), q(-8, 17)], INK)
        for k in range(-2, 3):
            c.poly([q(k * 5 - 2.4, 7), q(k * 5 + 2.4, 7), q(k * 5, 13)], WHITE)
        c.poly([q(-14, 7), q(-19, 1), q(-13, 5)], INK)
        c.poly([q(14, 7), q(19, 1), q(13, 5)], INK)
        for px, py in ((-25, -42), (25, 42)):
            diamond(c, OX + px * wide, OY + py, 6 * max(wide, 0.5), RED)
    if i > 5:  # burns from below
        t = (i - 5) / 4.4
        line = OY + h - (2 * h + 10) * t + 8 * np.sin(XX * 0.24 + i) + 5 * np.sin(XX * 0.61)
        burnt = c.on & (YY > line)
        c.put(c.on & (np.abs(YY - line) < 10), RED)
        c.put(c.on & (np.abs(YY - line) < 5), SUN)
        c.on &= ~burnt
    c.ink(INK)
    return c


def burst(i):
    c = Canvas()
    r1 = (42, 66, 76, 84, 90, 95, 98)[i]
    thick = (42, 66, 24, 15, 9, 5, 2.4)[i]
    r, a = np.hypot(XX - OX, YY - OY), np.degrees(np.arctan2(YY - OY, XX - OX))
    n = 16
    for k in range(n):
        if i > 3 and k % 3 == i % 3:
            continue
        ray(c, OX, OY, k / n * math.tau + 0.1, r1 - 5, r1 + (30, 40, 34, 26, 18, 11, 6)[i] * (1 if k % 2 else 0.6), 0.11, (RED, SUN) if k % 2 else (WINE, ROSE))
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(np.radians(a) * 7 + i) > -0.9 + 0.4 * (i - 3)
    c.put(on, WINE)
    c.put(on & (r > r1 - thick * 0.5), RED)
    c.put(on & (r > r1 - thick * 0.24), SUN)
    if i < 2:
        c.put(r <= r1 * 0.72, INK)
        c.put((r <= r1 * 0.72) & (np.hypot(XX - OX + 9, YY - OY + 9) > r1 * 0.7), RED)
    c.ink(INK)
    return c


def bit(i):
    c = Canvas()
    wide, a = (1, 0.6, 0.16, 0.6, 1, 0.4)[i], i * 0.5 + 0.2
    p = lambda x, y: (OX + x * wide * math.cos(a) - y * math.sin(a), OY + x * wide * math.sin(a) + y * math.cos(a))
    c.poly([p(-7, -10), p(7, -10), p(7, 10), p(-7, 10)], CREAM if i in (0, 4, 5) else RED)
    if i in (0, 4):
        (diamond if i else heart)(c, OX, OY, 5, RED)
    elif i in (1, 3):
        c.poly([p(0, -7), p(4.6, 0), p(0, 7), p(-4.6, 0)], INK)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (4, 5.6, 4, 2.2)[i]
    c.put(np.abs(XX - OX) / 0.7 + np.abs(YY - OY) <= r, SUN if i % 2 else ROSE)
    c.put(np.abs(XX - OX) / 0.7 + np.abs(YY - OY) <= r * 0.45, WHITE)
    return c


def main():
    counts = {'wheel': (wheel, 17), 'knife': (knife, 24), 'card': (card, 10), 'burst': (burst, 7), 'bit': (bit, 6), 'spark': (spark, 4)}
    bake('knife-wheel', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
