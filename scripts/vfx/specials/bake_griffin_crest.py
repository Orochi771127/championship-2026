"""Bakes the crest and the feather blades of the griffin's special (UL09, move 494) into the pixel part pack `griffin-crest`.

    python scripts/vfx/specials/bake_griffin_crest.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  crest             a round shield as high as a house, a griffin's head on it, a wing on either side: feathers come together
                    (4), whole (1), lit (2), goes to pieces (5); 12
  blade             a feather as long as a lance, its edge steel, point down at the pivot: whole (2), stuck and quivering (2),
                    goes to pieces (4); 8
  cut               the short bright line where one goes in (5)
  burst             gold and blue, hollow after two pictures (7)
  plume, spark      feathers (6) and sparks (4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb

INK, NAVY, BLUE, SKY = rgb('101a36', '1d3f8c', '2f7fe0', '7cc8fa')
BRONZE, GOLD, SUN, PALE = rgb('8f5c16', 'e6a932', 'ffdc70', 'fff6cf')
WHITE, SILVER, STEEL = rgb('ffffff', 'dbe6f6', '93a7c8')
CY = OY - 96


def feather(c, x, y, a, long, wide, tones):
    """From its root at x, y."""
    ux, uy = math.cos(a), math.sin(a)
    P = lambda k, s: (x + ux * k - uy * s, y + uy * k + ux * s)
    dark, body, light, tip = tones
    c.poly([P(0, -wide * 0.5), P(long * 0.7, -wide), P(long, 0), P(long * 0.7, wide), P(0, wide * 0.5)], INK)
    c.poly([P(1, -wide * 0.4), P(long * 0.69, -wide * 0.8), P(long - 3, 0), P(long * 0.69, wide * 0.8), P(1, wide * 0.4)], body)
    c.poly([P(1, 0), P(long * 0.69, 0), P(long - 3, 0), P(long * 0.69, wide * 0.8), P(1, wide * 0.4)], dark)
    c.poly([P(long * 0.66, -wide * 0.78), P(long - 3, 0), P(long * 0.66, wide * 0.78), P(long * 0.76, 0)], tip)
    near_line(c, *P(2, -0.6), *P(long * 0.72, -0.6), 1, light)


def crest(i):
    c = Canvas()
    come = (0.3, 0.6, 0.86, 1)[min(i, 3)]
    lit = i in (5, 6)
    for s in (-1, 1):  # wings, three rows
        for row, (n, long, r0, tones) in enumerate(((7, 78, 46, (BLUE, BLUE, SKY, GOLD)), (6, 60, 44, (STEEL, SILVER, WHITE, SKY)), (5, 42, 40, (SILVER, WHITE, WHITE, SUN)))):
            for k in range(n):
                if k / n > come + 0.15:
                    continue
                a = math.radians(-68 + k * (96 / n))
                a = a if s > 0 else math.pi - a
                root = r0 + (1 - come) * 26
                feather(c, OX + math.cos(a) * root, CY + math.sin(a) * root * 0.9, a, long * (0.55 + 0.45 * come), 8.4, tones)
    R = 62 * (0.55 + 0.45 * come)
    r = np.hypot(XX - OX, YY - CY)
    a = np.degrees(np.arctan2(YY - CY, XX - OX))
    c.put(r <= R, BRONZE)
    c.put(r <= R - 2, GOLD)
    c.put((r <= R - 2) & (YY < CY - 14 - (XX - OX) * 0.4), SUN)
    c.put(r <= R - 10, NAVY)
    c.put(r <= R - 12, BLUE)
    c.put((r <= R - 12) & ((a // 22.5).astype(int) % 2 == 0), NAVY)
    if come > 0.8:
        for k in range(16):  # rivets
            b = k * math.pi / 8
            px, py = OX + math.cos(b) * (R - 6), CY + math.sin(b) * (R - 6)
            c.dot(px, py, 4, lambda X, Y: np.hypot(X - px, Y - py) <= 2.6, PALE if lit else BRONZE)
        P = lambda x, y: (OX + x, CY + y)
        # The griffin's head, looking left.
        c.poly([P(26, 40), P(30, 8), P(24, -20), P(30, -42), P(10, -30), P(-8, -30), P(-22, -18), P(-24, -6), P(-38, 2), P(-42, 16), P(-32, 12), P(-22, 14), P(-14, 22), P(-20, 44)], INK)
        c.poly([P(22, 40), P(26, 8), P(20, -20), P(26, -36), P(9, -26), P(-8, -26), P(-19, -16), P(-20, -5), P(-10, 10), P(-9, 22), P(-14, 42)], WHITE)
        c.poly([P(22, 40), P(26, 8), P(20, -20), P(26, -36), P(14, -26), P(14, 4), P(4, 24), P(4, 42)], SILVER)
        for k in range(4):  # neck feathers
            c.poly([P(4 + (k % 2) * 6, 6 + k * 9), P(20, 4 + k * 9), P(10, 16 + k * 9)], STEEL)
        c.poly([P(-20, -7), P(-36, 3), P(-40, 14), P(-31, 10), P(-20, 11), P(-10, 8)], GOLD)
        c.poly([P(-20, -7), P(-36, 3), P(-26, 2), P(-14, 0)], SUN)
        c.poly([P(-15, -12), P(-2, -15), P(-6, -6)], INK)
        c.poly([P(-12, -12), P(-4, -13), P(-7, -8)], PALE if lit else SKY)
        c.poly([P(-19, -17), P(2, -21), P(0, -16), P(-16, -12)], GOLD)
    if lit:
        c.put(np.abs(r - (R + 3)) < (3 if i == 5 else 1.8), PALE)
        c.put((r <= R - 10) & (r > R - 15), SKY)
    if i > 6:
        c.on &= shards((i - 6) * 0.19, 25, 12)
    c.ink(INK)
    return c


def blade(i):
    c = Canvas()
    long, lean = 176, (0, 0, 3, -3)[i] if i < 4 else 0
    P = lambda k, s: (OX + s + lean * (k / long) ** 2, OY - k)
    left = [P(k, -15 * math.sin(math.pi * min(1, (k / 150) ** 0.7)) ** 0.8 - 0.5) for k in range(0, 151, 10)]
    right = [P(k, 15 * math.sin(math.pi * min(1, (k / 150) ** 0.7)) ** 0.8 + 0.5) for k in range(0, 151, 10)]
    c.poly(left + right[::-1], SILVER)
    c.poly(right + [P(k, 1) for k in range(150, -1, -10)], STEEL)
    c.poly([P(0, 0)] + left[1:9] + [P(80, -8), P(30, -5)], WHITE)
    for k in range(40, 146, 15):  # the vane is cut like a feather's
        for s in (-1, 1):
            c.poly([P(k, s * 2), P(k + 15, s * 17), P(k + 9, s * 17), P(k - 2, s * 2)], BLUE if s > 0 else SKY)
    near_line(c, *P(8, 0), *P(150, 0), 2, GOLD)
    near_line(c, *P(20, -0.6), *P(148, -0.6), 0.8, PALE)
    c.poly([P(142, -13), P(154, -9), P(154, 9), P(142, 13), P(148, 0)], GOLD)
    near_line(c, *P(152, 0), *P(long - 6, 0), 4, BRONZE)
    near_line(c, *P(152, -1), *P(long - 6, -1), 2.2, GOLD)
    x, y = P(long - 4, 0)
    c.dot(x, y, 9, lambda X, Y: np.abs(X - x) + np.abs(Y - y) <= 8, BLUE)
    c.dot(x, y, 9, lambda X, Y: np.abs(X - x + 1) + np.abs(Y - y + 1) <= 3.6, SKY)
    if i > 3:
        c.on &= shards((i - 3) * 0.24, 17, 5)
    c.ink(INK)
    return c


def cut(i):
    c = Canvas()
    long, w = (40, 72, 78, 80, 82)[i], (6, 9, 6, 3.4, 1.4)[i]
    for a, share in ((-0.35, 1), (math.pi / 2 - 0.35, 0.5)):
        u = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a)
        v = -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
        q = np.clip(1 - np.abs(u / (long * share)), 0, 1)
        for part, tone in ((1.3, BLUE), (0.9, SUN), (0.45, WHITE)):
            c.put((np.abs(v) < w * q * part) & (np.abs(u) < long * share), tone)
    return c


def burst(i):
    c = Canvas()
    r1 = (42, 64, 76, 85, 92, 97, 100)[i]
    thick = (42, 64, 23, 15, 9, 5, 2.4)[i]
    n = 16
    for k in range(n):
        if i > 3 and k % 3 == i % 3:
            continue
        ray(c, OX, OY, k / n * math.tau + 0.1, r1 - 5, r1 + (30, 42, 36, 27, 18, 11, 6)[i] * (1 if k % 2 else 0.6), 0.12, (BLUE, SKY) if k % 2 else (GOLD, PALE))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, NAVY), (0.78, BLUE), (0.5, SUN), (0.24, WHITE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, SUN)
        c.put(r <= r1 * 0.56, WHITE)
    return c


def plume(i):
    c = Canvas()
    a = -0.8 + i * 0.36
    feather(c, OX - math.cos(a) * 17, OY - math.sin(a) * 17, a, 34, (7, 5.4, 3.2, 5.4, 7, 4.2)[i], (STEEL, WHITE, WHITE, SKY) if i % 2 else (BLUE, SKY, WHITE, GOLD))
    return c


def spark(i):
    c, r = Canvas(), (5, 7.4, 5, 2.4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    c.put(np.minimum(x * 4 + y, x + y * 4) <= r * 1.6, GOLD)
    c.put(np.minimum(x * 6 + y, x + y * 6) <= r * 1.2, PALE)
    return c


def main():
    counts = {'crest': (crest, 12), 'blade': (blade, 8), 'cut': (cut, 5), 'burst': (burst, 7), 'plume': (plume, 6), 'spark': (spark, 4)}
    bake('griffin-crest', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
