"""Bakes the pylons and the shell of the thunder wolf's special (UL13, move 567) into the pixel part pack `wolf-shell`.

    python scripts/vfx/specials/bake_wolf_shell.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pylon             a steel pylon with coils and a golden ball: comes out of the floor (3), stands (1), charged (3), goes to
                    pieces (4); 11
  shell             a steel shell as big as a cart with a wolf's head for its nose, points down to the right, its nose at the
                    pivot: whole (3), goes to pieces (5); 8
  arc               thunder from the ball of one pylon to the other, 200 wide, hangs a little (4)
  bolt              thunder from above down to the pivot (5)
  burst             thunder and light, hollow after two pictures (7)
  bit, spark        pieces of steel (4) and sparks (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, IRON, STEEL, SILVER, WHITE = rgb('0e1426', '2c3a5c', '5c7098', 'b4c4e0', 'ffffff')
NAVY, BLUE, SKY = rgb('17398a', '2a72e8', '7cd0ff')
BRONZE, GOLD, VOLT, PALE = rgb('946214', 'f0b22e', 'ffe640', 'fffbc0')


def pylon(i):
    c = Canvas()
    up = (0.35, 0.7, 1)[min(i, 2)]
    lit = 4 <= i < 7
    c.poly([(OX - 24, OY + 4), (OX + 24, OY + 4), (OX + 17, OY - 10), (OX - 17, OY - 10)], IRON)
    c.poly([(OX - 22, OY + 2), (OX + 8, OY + 2), (OX + 6, OY - 9), (OX - 16, OY - 9)], STEEL)
    c.poly([(OX - 13, OY - 9), (OX + 13, OY - 9), (OX + 7, OY - 118), (OX - 7, OY - 118)], IRON)
    c.poly([(OX - 11, OY - 9), (OX - 1, OY - 9), (OX - 1, OY - 118), (OX - 6, OY - 118)], STEEL)
    for k in range(7):  # coils
        y, w = OY - 24 - k * 13, 19 - k * 1.4
        near_line(c, OX - w, y + 2, OX + w, y - 2, 4.6, BRONZE)
        near_line(c, OX - w, y + 1, OX + w * 0.7, y - 2, 3, VOLT if lit and (k + i) % 3 == 0 else GOLD)
        near_line(c, OX - w + 2, y, OX - w * 0.2, y - 1, 1.2, PALE)
    disc(c, OX, OY - 128, 15, ((1, BRONZE), (0.86, GOLD)))
    disc(c, OX - 4, OY - 132, 7, ((1, VOLT), (0.5, WHITE)))
    if lit:
        rng = random.Random(i)
        for k in range(5):
            a = k * math.tau / 5 + i
            x, y = OX + math.cos(a) * 14, OY - 128 + math.sin(a) * 14
            for q in range(2):
                nx, ny = x + math.cos(a) * 9 + rng.uniform(-6, 6), y + math.sin(a) * 9 + rng.uniform(-6, 6)
                near_line(c, x, y, nx, ny, 1.8 - q * 0.6, WHITE if q else VOLT)
                x, y = nx, ny
    if i < 2:
        moved = round(140 * (1 - up))
        c.on, c.rgb = np.roll(c.on, moved, 0), np.roll(c.rgb, moved, 0)
        c.on[:moved] = False
        c.on &= YY <= OY + 5
    if i > 6:
        c.on &= shards((i - 6) * 0.23, 17, 4)
    c.ink(INK)
    return c


def shell(i):
    """Drawn along its own axis: u back from the nose, v across."""
    c = Canvas()
    a = math.radians(48)
    ux, uy = math.cos(a), math.sin(a)
    P = lambda u, v: (OX - ux * u - uy * v, OY - uy * u + ux * v)
    for k in range(9):  # its fire: thunder yellow and blue
        v = (k - 4) * 8.5
        x, y = P(148, v)
        tongue(c, x, y, a + math.pi + (k - 4) * 0.05, 40 + 13 * ((k * 5 + i * 3) % 4) - 5 * abs(k - 4), 9, 5 * math.sin(k + i * 2), (NAVY, BLUE, VOLT if k % 2 else SKY))
    c.poly([P(150, -30), P(182, -58), P(150, -58), P(112, -36)], IRON)  # fins
    c.poly([P(150, 30), P(182, 58), P(150, 58), P(112, 36)], IRON)
    c.poly([P(148, -32), P(172, -53), P(150, -53), P(118, -36)], GOLD)
    c.poly([P(148, 32), P(172, 53), P(150, 53), P(118, 36)], BRONZE)
    c.poly([P(56, -37), P(152, -37), P(158, -28), P(158, 28), P(152, 37), P(56, 37)], IRON)
    c.poly([P(56, -35), P(151, -35), P(156, -27), P(156, 8), P(56, 8)], STEEL)
    c.poly([P(56, -31), P(151, -31), P(153, -26), P(153, -17), P(56, -17)], SILVER)
    for u in (76, 112, 144):  # hoops
        c.poly([P(u, -40), P(u + 9, -40), P(u + 9, 40), P(u, 40)], BRONZE)
        c.poly([P(u + 1, -39), P(u + 8, -39), P(u + 8, 14), P(u + 1, 14)], GOLD)
        c.poly([P(u + 1, -34), P(u + 8, -34), P(u + 8, -24), P(u + 1, -24)], PALE)
    c.poly([P(94, -8), P(104, 4), P(100, 5), P(110, 20), P(90, 6), P(95, 5), P(86, -8)], VOLT)
    # The head: brow, cheeks, muzzle; ears lie back.
    for s in (-1, 1):
        c.poly([P(44, s * 26), P(92, s * 52), P(72, s * 20)], INK)
        c.poly([P(47, s * 27), P(86, s * 48), P(68, s * 22)], STEEL if s < 0 else IRON)
        c.poly([P(54, s * 29), P(78, s * 43), P(66, s * 26)], VOLT)
    c.poly([P(72, -36), P(50, -39), P(28, -26), P(4, -13), P(-2, 0), P(4, 13), P(28, 26), P(50, 39), P(72, 36)], INK)
    c.poly([P(72, -33), P(50, -36), P(29, -23), P(6, -11), P(1, 0), P(6, 11), P(29, 23), P(50, 36), P(72, 33)], STEEL)
    c.poly([P(72, -33), P(50, -36), P(29, -23), P(6, -11), P(2, 0), P(40, -2), P(72, -4)], SILVER)
    c.poly([P(60, -8), P(34, -8), P(12, -4), P(12, 4), P(34, 8), P(60, 8)], WHITE)
    c.poly([P(12, -7), P(-1, -4), P(-1, 4), P(12, 7)], INK)
    for s in (-1, 1):
        c.poly([P(52, s * 11), P(33, s * 14), P(42, s * 24)], INK)  # eyes
        c.poly([P(49, s * 13), P(37, s * 15), P(42, s * 21)], VOLT)
        for k in range(3):  # fangs along the jaw
            c.poly([P(30 - k * 8, s * (24 - k * 4)), P(24 - k * 8, s * (21 - k * 4)), P(24 - k * 8, s * (28 - k * 4))], WHITE)
    if i in (1, 2):
        rng = random.Random(i)
        for s in (-1, 1):
            x, y = P(150, s * 34)
            for u in range(130, 10, -20):
                nx, ny = P(u, s * (38 if u > 60 else 30) + rng.uniform(-9, 9))
                near_line(c, x, y, nx, ny, 2.4, VOLT)
                near_line(c, x, y, nx, ny, 1, WHITE)
                x, y = nx, ny
    if i > 2:
        c.on &= shards((i - 2) * 0.19, 23, 10)
    c.ink(INK)
    return c


def thunder(c, points, w):
    for share, tone in ((1.5, BLUE), (1, VOLT), (0.44, WHITE)):
        for k in range(len(points) - 1):
            near_line(c, *points[k], *points[k + 1], max(0.8, w * share), tone)


def arc(i):
    c, rng = Canvas(), random.Random(i * 3 + 1)
    for row in range(2):
        pts = [(OX - 100 + k * 20, OY + 16 * math.sin(math.pi * k / 10) * (1 if row else -1) + (rng.uniform(5, 13) * (1 if (k + i) % 2 else -1) if 0 < k < 10 else 0)) for k in range(11)]
        thunder(c, pts, 3 if row else 2.2)
    return c


def bolt(i):
    c, rng = Canvas(), random.Random(5 + i // 2)
    w = (7, 9, 5.4, 3, 1.4)[i]
    pts = [(OX + (rng.uniform(10, 20) * (1 if k % 2 else -1) if 0 < k < 7 else 0), OY - 175 + k * 25) for k in range(8)]
    thunder(c, pts, w)
    for k in (2, 4):
        s = 1 if k == 2 else -1
        thunder(c, [pts[k], (pts[k][0] + s * 22, pts[k][1] + 18), (pts[k][0] + s * 19, pts[k][1] + 37)], w * 0.45)
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 66, 78, 87, 94, 99, 102)[i]
    thick = (44, 66, 24, 15, 9, 5, 2.4)[i]
    rng = random.Random(8)
    for k in range(12):
        if i > 3 and k % 3 == i % 3:
            continue
        a, long = k / 12 * math.tau + 0.1, (26, 40, 42, 36, 28, 18, 10)[i] * (1 if k % 2 else 0.65)
        b = a + rng.uniform(-0.12, 0.12)
        thunder(c, [(OX + math.cos(a) * (r1 - 4), OY + math.sin(a) * (r1 - 4)), (OX + math.cos(b + 0.08) * (r1 + long * 0.5), OY + math.sin(b + 0.08) * (r1 + long * 0.5)), (OX + math.cos(b - 0.05) * (r1 + long), OY + math.sin(b - 0.05) * (r1 + long))], (5, 6, 5, 3.6, 2.6, 1.8, 1)[i])
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, NAVY), (0.78, BLUE), (0.5, VOLT), (0.22, WHITE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, VOLT)
        c.put(r <= r1 * 0.56, WHITE)
    return c


def bit(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-10, -4), p(2, -8), p(11, -1), p(4, 7), p(-7, 5)], STEEL if i % 2 else GOLD)
    c.poly([p(-10, -4), p(2, -8), p(7, -3), p(-4, 0)], SILVER if i % 2 else PALE)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (5, 7, 5, 2.6)[i]
    for k in range(2):
        b = i * 0.7 + k * math.pi / 2
        near_line(c, OX - math.cos(b) * r, OY - math.sin(b) * r, OX + math.cos(b) * r, OY + math.sin(b) * r, 1.6, VOLT if k else SKY)
    c.put(np.hypot(XX - OX, YY - OY) <= r * 0.36, WHITE)
    return c


def main():
    counts = {'pylon': (pylon, 11), 'shell': (shell, 8), 'arc': (arc, 4), 'bolt': (bolt, 5), 'burst': (burst, 7), 'bit': (bit, 4), 'spark': (spark, 4)}
    bake('wolf-shell', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
