"""Bakes the wave and the pincers of the sea shrimp's special (AW02, move 323) into the pixel part pack `split-wave`.

    python scripts/vfx/specials/bake_split_wave.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wave              a wall of water as high as a house: rises (4), stands and runs (3), the cut of light down its middle (2); 9
  half              its right half after the cut; the other one is the same, mirrored: leans away (2), comes back over (2),
                    falls to foam (4); 8. The cut is at the pivot
  claw              a pincer of the shrimp, as long as two men, its joint at the bottom, points up: open (1), closing (1),
                    shut (2), goes to drops (4); 8
  cut               the long upright cut (5)
  burst             water and light, hollow after two pictures (7)
  drop, foam        drops (4) and foam (5)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, NIGHT, NAVY, BLUE, SKY, FOAM, WHITE = rgb('0b1534', '132a66', '1b4bb0', '2f8ff0', '7adcff', 'd8f8ff', 'ffffff')


def water(c, high, wide, i, left=True, right=True, bend=0.0):
    """A wall of water: streaks run up it, foam curls over the top."""
    y = OY - YY
    lean = bend * np.clip(y / 170, 0, 1.3) ** 1.7
    x = XX - OX - lean
    top = high * (0.9 + 0.1 * np.cos(x / wide * 2.4)) + 5 * np.sin(x * 0.11 + i * 1.3) + 3 * np.sin(x * 0.23 - i)
    side = wide * (1 - 0.16 * np.clip(y / 170, 0, 1)) + 5 * np.sin(y * 0.09 + i)
    on = (y > -7 + 4 * np.abs(np.sin(x * 0.07))) & (y < top) & (np.abs(x) < side)
    if not left:
        on &= x >= 0
    if not right:
        on &= x <= 0
    c.put(on, NAVY)
    run = np.sin(x * 0.24 + 2.2 * np.sin(y * 0.035 + i * 0.9)) + 0.5 * np.sin(x * 0.09 + 1.1)
    c.put(on & (run > 0.55), BLUE)
    c.put(on & (run > 1.08), SKY)
    c.put(on & (run < -0.95), NIGHT)
    for depth, tone in ((30, BLUE), (21, SKY), (13, FOAM), (6, WHITE)):
        c.put(on & (y > top - depth - 7 * np.sin(x * 0.17 + i * 1.7) ** 2), tone)
    for k in range(9):  # curls of foam on the crest
        px = -wide * 0.9 + k * wide * 0.225
        if (px < 6 and not left) or (px > -6 and not right):
            continue
        h = high * (0.9 + 0.1 * math.cos(px / wide * 2.4)) - 2
        qx = OX + px + bend * min(1.3, h / 170) ** 1.7
        way = 1 if px + bend >= 0 else -1  # they roll over to the side the water leans to
        tongue(c, qx - way * 6, OY - h + 9, -math.pi / 2 + way * 0.75, 20 + 11 * ((k * 2 + i) % 3), 8 + (k + i) % 3, way * 15, (BLUE, SKY, WHITE))
        for q in range(2):
            c.dot(qx + way * (15 + 11 * q), OY - h - 9 + 13 * q + 3 * ((k + i) % 2), 5, lambda X, Y: np.hypot(X - qx - way * (15 + 11 * q), Y - OY + h + 9 - 13 * q - 3 * ((k + i) % 2)) <= 3.4 - q, WHITE)
    for k in range(15):  # it boils at the foot
        px = -wide - 6 + k * (wide * 2 + 12) / 14
        if (px < -2 and not left) or (px > 2 and not right):
            continue
        for q in range(3):  # big and small, never in a row
            u, v = math.sin(k * 12.9 + q * 78.2 + i * 3.1) * 0.5 + 0.5, math.sin(k * 39.3 + q * 11.1 + i * 1.7) * 0.5 + 0.5
            disc(c, OX + px + (u - 0.5) * 22, OY + 3 - v * 15, 3.2 + 6.4 * u * v + (3 if q == 0 else 0), ((1, SKY), (0.8, FOAM), (0.5, WHITE)))


def wave(i):
    c = Canvas()
    water(c, (46, 92, 136, 164, 170, 166, 170, 168, 166)[i], (84, 96, 106, 110, 110, 111, 110, 110, 112)[i], i)
    if i > 6:
        w = (3, 8)[i - 7]
        y = OY - YY
        k = np.clip(1 - np.abs(y - 84) / 104, 0, 1)
        for share, tone in ((1.7, NAVY), (1, SKY), (0.5, WHITE)):
            c.put(np.abs(XX - OX) < w * share * k ** 0.4 * (k > 0), tone)
    c.ink(INK)
    return c


def half(i):
    c = Canvas()
    high = (164, 158, 152, 116, 78, 48, 26, 12)[i]
    water(c, high, (112, 110, 104, 100, 106, 110, 112, 112)[i], i, left=False, bend=(22, 40, -34, -74, -58, -30, -10, 0)[i])
    if i > 4:
        c.on &= np.sin(XX * 0.4 + YY * 0.3 + i) + np.sin(YY * 0.5 - XX * 0.17) > -1.5 + 0.6 * (i - 4)
    c.ink(INK)
    return c


def claw(i):
    c = Canvas()
    gape = (0.52, 0.24, 0.02, 0.05)[min(i, 3)]
    P = lambda x, y: (OX + x, OY - y)
    for k in range(3):  # the arm
        y = 6 + k * 17
        disc(c, *P(0, y), 17 - k * 1.5, ((1, INK), (0.9, NAVY), (0.66, BLUE)))
        c.dot(*P(-5, y + 5), 6, lambda X, Y: np.hypot(X - OX + 5, Y - OY + y + 5) <= 4, SKY)
    for s in (-1, 1):  # the two fingers turn about the joint
        a = s * gape
        ca, sa = math.cos(a), math.sin(a)
        Q = lambda x, y: P(x * ca + (y - 62) * sa, 62 + (y - 62) * ca - x * sa)
        c.poly([Q(s * 1, 52), Q(s * 26, 62), Q(s * 40, 92), Q(s * 34, 132), Q(s * 4, 178), Q(s * 12, 140), Q(s * 10, 108), Q(s * 2, 86)], INK)
        c.poly([Q(s * 2, 56), Q(s * 24, 65), Q(s * 37, 93), Q(s * 31, 130), Q(s * 8, 168), Q(s * 15, 138), Q(s * 13, 108), Q(s * 4, 86)], BLUE if s < 0 else NAVY)
        c.poly([Q(s * 22, 70), Q(s * 34, 94), Q(s * 29, 126), Q(s * 14, 152), Q(s * 23, 122), Q(s * 25, 94)], SKY if s < 0 else BLUE)
        for k in range(4):  # saw teeth inside
            y = 94 + k * 15
            c.poly([Q(s * 14, y - 6), Q(s * 3, y + 2), Q(s * 14, y + 7)], WHITE)
        for k in range(3):  # spines outside
            y = 80 + k * 20
            c.poly([Q(s * 35, y - 7), Q(s * 48, y + 6), Q(s * 34, y + 7)], SKY)
    disc(c, *P(0, 62), 15, ((1, INK), (0.86, BLUE), (0.56, SKY), (0.26, WHITE)))
    if i > 3:
        c.on &= shards((i - 3) * 0.23, 19, 8)
    c.ink(INK)
    return c


def cut(i):
    c = Canvas()
    long, w = (60, 100, 108, 112, 114)[i], (8, 13, 9, 5, 2)[i]
    k = np.clip(1 - np.abs(YY - OY) / long, 0, 1)
    for share, tone in ((1.5, NAVY), (1, SKY), (0.5, WHITE)):
        c.put((np.abs(XX - OX) < w * share * k ** 0.6) & (k > 0), tone)
    q = np.clip(1 - np.abs(XX - OX) / (long * 0.6), 0, 1)
    for share, tone in ((0.7, SKY), (0.34, WHITE)):
        c.put((np.abs(YY - OY) < w * share * q) & (q > 0), tone)
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 66, 78, 87, 94, 99, 102)[i]
    thick = (44, 66, 26, 17, 10, 6, 3)[i]
    for k in range(15):
        if i > 3 and k % 3 == i % 3:
            continue
        a = k * math.tau / 15 + 0.16
        tongue(c, OX + math.cos(a) * (r1 - 8), OY + math.sin(a) * (r1 - 8), a, (28, 46, 42, 32, 22, 13, 7)[i] * (1 if k % 2 else 0.6), (13, 16, 12, 9, 7, 5, 3)[i], 9, (NAVY, BLUE, FOAM) if k % 2 else (BLUE, SKY, WHITE))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    edge = r1 + 3 * np.sin(a * 8 + i)
    on = (r <= edge) & (r > edge - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, NAVY), (0.76, BLUE), (0.5, SKY), (0.24, WHITE)):
        c.put(on & (r > edge - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, SKY)
        c.put(r <= r1 * 0.56, WHITE)
    return c


def drop(i):
    c, r = Canvas(), (7, 5.4, 4, 2.6)[i]
    c.put(np.hypot(XX - OX, YY - OY) <= r, BLUE)
    c.poly([(OX - r * 0.8, OY - r * 0.4), (OX, OY - r * 2.2), (OX + r * 0.8, OY - r * 0.4)], BLUE)
    c.put(np.hypot(XX - OX + r * 0.2, YY - OY - r * 0.1) <= r * 0.56, SKY)
    c.put(np.hypot(XX - OX + r * 0.3, YY - OY + r * 0.2) <= r * 0.28, WHITE)
    return c


def foam(i):
    c, r = Canvas(), (8, 13, 15, 13, 9)[i]
    for k in range(4):
        a = k * 1.7 + i
        disc(c, OX + math.cos(a) * r * 0.7, OY + math.sin(a) * r * 0.4, r * (0.8 - 0.1 * k), ((1, SKY), (0.78, FOAM), (0.46, WHITE)))
    if i > 2:
        c.on &= np.sin(XX * 0.6 + i) + np.sin(YY * 0.7 + XX * 0.2) > -1 + 0.8 * (i - 2)
    return c


def main():
    counts = {'wave': (wave, 9), 'half': (half, 8), 'claw': (claw, 8), 'cut': (cut, 5), 'burst': (burst, 7), 'drop': (drop, 4), 'foam': (foam, 5)}
    bake('split-wave', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
