"""Bakes the lances of the knight's special (UL18, move 595) into the pixel part pack `lance-parade`.

    python scripts/vfx/specials/bake_lance_parade.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  lance             a white lance with a blue pennant, as high as a house, its foot at the pivot: comes out of the floor (3),
                    stands (3), lit (2), goes to pieces (4); 12
  great             the knight's own lance, as long as three men, points right, its point at the pivot: comes out of the light
                    (2), whole (3), goes to pieces (5); 10
  star              the star of its shield on the floor, seen from above (4)
  burst             white, gold and blue, hollow after two pictures (7)
  chip, spark       pieces of white and gold (4) and sparks (4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb

INK, NAVY, BLUE, SKY = rgb('121a3a', '1f3c94', '2f7cf0', '86dcff')
BRONZE, GOLD, SUN, PALE = rgb('95631a', 'eab038', 'ffe07a', 'fff8d4')
WHITE, SILVER, STEEL = rgb('ffffff', 'd6e2f6', '8fa4cc')


def lance(i):
    c = Canvas()
    P = lambda x, y: (OX + x, OY - y)
    near_line(c, *P(0, 0), *P(0, 112), 5, STEEL)
    near_line(c, *P(-1, 0), *P(-1, 112), 2.6, WHITE)
    for y in (18, 46, 74):
        c.poly([P(-4, y), P(4, y), P(4, y + 5), P(-4, y + 5)], GOLD)
    wave = math.sin(i * 1.7) * 3
    c.poly([P(3, 106), P(20, 104 + wave), P(39, 108 - wave), P(31, 98), P(40, 87 - wave), P(20, 84 + wave), P(3, 86)], NAVY)
    c.poly([P(3, 104), P(20, 102 + wave), P(35, 105 - wave), P(28, 98), P(20, 95), P(3, 96)], BLUE)
    c.dot(OX + 14, OY - 95, 6, lambda X, Y: np.abs(X - OX - 14) + np.abs(Y - OY + 95) <= 4.4, SUN)
    c.poly([P(-11, 110), P(0, 104), P(11, 110), P(6, 117), P(-6, 117)], GOLD)
    c.poly([P(-11, 110), P(0, 104), P(0, 112), P(-6, 117)], SUN)
    c.poly([P(-7, 116), P(7, 116), P(11, 130), P(0, 168), P(-11, 130)], SILVER)
    c.poly([P(-7, 116), P(0, 116), P(0, 168), P(-11, 130)], WHITE)
    c.poly([P(3, 118), P(7, 116), P(11, 130), P(0, 168)], STEEL)
    c.poly([P(0, 122), P(4, 133), P(0, 146), P(-4, 133)], SKY if i in (6, 7) else BLUE)
    if i in (6, 7):
        c.put((np.abs(XX - OX) < 15) & (np.abs(np.hypot(XX - OX, (YY - OY + 134) * 0.55) - 16) < 1.6), PALE)
    if i < 2:
        moved = (118, 54)[i]
        c.on, c.rgb = np.roll(c.on, moved, 0), np.roll(c.rgb, moved, 0)
        c.on[:moved] = False
        c.on &= YY <= OY + 2
    if i > 7:
        c.on &= shards((i - 7) * 0.23, 17, 3)
    c.ink(INK)
    return c


def great(i):
    c = Canvas()
    P = lambda u, v: (OX - u, OY + v)
    # shaft and guard
    c.poly([P(120, -5), P(208, -4), P(208, 4), P(120, 5)], STEEL)
    c.poly([P(120, -5), P(208, -4), P(208, -1), P(120, -1)], WHITE)
    for u in (146, 172, 200):
        c.poly([P(u, -7), P(u + 8, -7), P(u + 8, 7), P(u, 7)], GOLD)
    for s in (-1, 1):  # two wings behind the guard
        for k in range(4):
            c.poly([P(112 + k * 9, s * 12), P(150 + k * 14, s * (50 - k * 8)), P(134 + k * 11, s * (18 - k * 2))], (WHITE, SILVER, SKY, BLUE)[k])
    c.poly([P(108, -30), P(124, -22), P(128, 0), P(124, 22), P(108, 30), P(101, 0)], BRONZE)
    c.poly([P(108, -27), P(121, -20), P(125, 0), P(104, 0)], SUN)
    c.poly([P(108, 27), P(121, 20), P(125, 0), P(104, 0)], GOLD)
    c.poly([P(0, 0), P(66, -17), P(106, -24), P(106, 24), P(66, 17)], SILVER)
    c.poly([P(0, 0), P(66, -17), P(106, -24), P(106, -6), P(40, -3)], WHITE)
    c.poly([P(0, 0), P(66, 17), P(106, 24), P(106, 12), P(40, 5)], STEEL)
    c.poly([P(36, 0), P(70, -8), P(98, 0), P(70, 8)], BLUE)
    c.poly([P(42, 0), P(70, -5), P(84, -2), P(60, 1)], SKY)
    disc(c, OX - 114, OY, 10, ((1, NAVY), (0.8, BLUE), (0.42, WHITE)))
    if i == 0:
        c.put(c.on.copy(), PALE)
        c.on &= XX < OX - 80
    if i == 1:
        c.put(c.on & ((XX + YY) % 5 < 2), PALE)
    if 2 <= i < 5:
        for k in range(4):  # light runs along it
            u = (i * 22 + k * 52) % 176
            v = 26 if u < 106 else 11
            near_line(c, *P(u, -v - 3), *P(u + 30, -v - 7), 1.4, SKY)
            near_line(c, *P(u, v + 3), *P(u + 30, v + 7), 1.4, PALE)
    if i > 4:
        c.on &= shards((i - 4) * 0.19, 21, 9)
    c.ink(INK)
    return c


def star(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / 0.42
    r, a = np.hypot(x, y), np.arctan2(y, x) + i * 0.1
    grow = (0.45, 0.8, 1, 1)[i]
    c.put(np.abs(r - 86 * grow) < 5, GOLD)
    c.put(np.abs(r - 86 * grow) < 2.4, PALE)
    c.put(np.abs(r - 68 * grow) < 2.6, BLUE)
    edge = 62 * grow * (0.36 + 0.64 * np.abs(np.cos(a * 4)) ** 6)
    c.put(r < edge, BLUE)
    c.put(r < edge * 0.8, SKY)
    c.put(r < edge * 0.46, WHITE)
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 66, 78, 87, 94, 99, 102)[i]
    thick = (44, 66, 24, 15, 9, 5, 2.4)[i]
    for k in range(16):
        if i > 3 and k % 3 == i % 3:
            continue
        ray(c, OX, OY, k * math.tau / 16, r1 - 5, r1 + (30, 46, 40, 31, 21, 13, 7)[i] * (1 if k % 4 == 0 else 0.45), 0.11, (GOLD, WHITE) if k % 2 == 0 else (BLUE, SKY))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, BLUE), (0.74, SKY), (0.5, SUN), (0.28, WHITE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, PALE)
        c.put(r <= r1 * 0.56, WHITE)
    return c


def chip(i):
    c, a = Canvas(), i * 0.8 + 0.2
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-12, 0), p(2, -6), p(13, 0), p(1, 5)], SILVER if i % 2 else GOLD)
    c.poly([p(-12, 0), p(2, -6), p(13, 0)], WHITE if i % 2 else SUN)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (5, 7.4, 5, 2.4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    c.put(np.minimum(x * 4 + y, x + y * 4) <= r * 1.6, SKY if i % 2 else GOLD)
    c.put(np.minimum(x * 6 + y, x + y * 6) <= r * 1.2, WHITE)
    return c


def main():
    counts = {'lance': (lance, 12), 'great': (great, 10), 'star': (star, 4), 'burst': (burst, 7), 'chip': (chip, 4), 'spark': (spark, 4)}
    bake('lance-parade', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
