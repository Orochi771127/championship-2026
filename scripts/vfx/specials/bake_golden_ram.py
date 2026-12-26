"""Bakes the gate and the ram of the beetle's special (UL08, move 491) into the pixel part pack `golden-ram`.

    python scripts/vfx/specials/bake_golden_ram.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  gate              a castle gate of violet stone, its iron doors shut, as high as a house: comes out of the floor (4), stands (1),
                    bulges (2), goes to pieces (5); 12
  ram               a golden ram on wheels with the beetle's beaked head, points right, its beak at the pivot: rolls (4), goes to
                    pieces (5); 9
  rut               the two ruts it leaves in the floor, seen from above (3)
  burst             gold and violet, hollow after two pictures (7)
  stone, bolt       stones of the gate (4) and golden bolts (4)
  dust              (5)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb

INK, NIGHT, PLUM, VIOLET, LILAC = rgb('160c22', '2c1a48', '4e2c7c', '7c46b8', 'b88ae8')
BRONZE, AMBER, GOLD, SUN, PALE = rgb('6e4210', 'a8701a', 'eab030', 'ffdc6a', 'fff6cc')
IRON, STEEL, SILVER, RED = rgb('2a3048', '56607e', 'a8b4d0', 'ff4a5c')


def gate(i):
    c = Canvas()
    P = lambda x, y: (OX + x, OY - y)
    for s in (-1, 1):  # towers
        c.poly([P(s * 58, -4), P(s * 100, -4), P(s * 97, 142), P(s * 60, 142)], PLUM)
        c.poly([P(s * 58, -4), P(s * 72, -4), P(s * 72, 142), P(s * 60, 142)] if s < 0 else [P(s * 86, -4), P(s * 100, -4), P(s * 97, 142), P(s * 85, 142)], NIGHT)
        c.poly([P(s * 54, 138), P(s * 104, 138), P(s * 104, 152), P(s * 54, 152)], VIOLET)
        for k in range(3):
            x = s * (60 + k * 19)
            c.poly([P(x - 6, 150), P(x + 6, 150), P(x + 6, 166), P(x - 6, 166)], VIOLET)
            c.poly([P(x - 6, 162), P(x + 6, 162), P(x + 6, 166), P(x - 6, 166)], LILAC)
        for row in range(7):  # courses
            y = 8 + row * 19
            near_line(c, *P(s * 60, y), *P(s * 98, y), 1.6, NIGHT)
            x = s * (70 + 12 * (row % 2))
            near_line(c, *P(x, y), *P(x, y + 19), 1.6, NIGHT)
            near_line(c, *P(s * 74, y + 14), *P(s * 84, y + 14), 2.4, VIOLET)
        c.poly([P(s * 74, 92), P(s * 84, 92), P(s * 84, 110), P(s * 79, 118), P(s * 74, 110)], SUN)
    c.poly([P(-62, 112), P(62, 112), P(62, 140), P(-62, 140)], VIOLET)
    c.poly([P(-62, 134), P(62, 134), P(62, 140), P(-62, 140)], LILAC)
    c.poly([P(-15, 110), P(15, 110), P(20, 146), P(0, 158), P(-20, 146)], BRONZE)
    c.poly([P(-12, 113), P(12, 113), P(16, 144), P(0, 153), P(-16, 144)], GOLD)
    c.poly([P(-12, 113), P(0, 113), P(0, 153), P(-16, 144)], SUN)
    c.dot(OX, OY - 132, 9, lambda X, Y: np.abs(X - OX) + np.abs(Y - OY + 132) <= 8, RED)
    bulge = (0, 5, 9)[max(0, i - 4)] if i < 7 else 9
    arch = (np.abs(XX - OX) <= 58) & (YY <= OY + 4) & (np.where(YY < OY - 74, np.hypot((XX - OX) / 58, (YY - OY + 74) / 40) <= 1, True))
    c.put(arch, INK)
    door = arch & (np.abs(XX - OX) <= 54) & (YY <= OY + 2) & (np.where(YY < OY - 72, np.hypot((XX - OX) / 54, (YY - OY + 74) / 36) <= 1, True)) & (np.abs(XX - OX) > 1 + bulge * 0.8)
    c.put(door, STEEL)
    c.put(door & (((XX - OX) // 13).astype(int) % 2 == 0), IRON)
    for y in (18, 48, 78):
        band = door & (np.abs(YY - OY + y + bulge * np.sin((XX - OX) / 54 * 1.5) * 0.5) < 5)
        c.put(band, AMBER)
        c.put(band & (YY < OY - y - 1), GOLD)
        for k in range(8):
            x = OX - 47 + k * 13.4
            if abs(x - OX) > 7:
                c.dot(x, OY - y, 4, lambda X, Y: np.hypot(X - x, Y - OY + y) <= 2.6, PALE)
    if i in (5, 6):
        c.put(arch & (np.abs(XX - OX) < 1 + bulge * 0.8), SUN)  # light through the gap
        c.put(arch & (np.abs(XX - OX) < bulge * 0.5), PALE)
        for k in range(5):
            y = 14 + k * 21
            for s in (-1, 1):
                c.poly([P(s * bulge * 0.6, y - 4), P(s * (bulge + 17 + 5 * (k % 2)), y + s * 2), P(s * bulge * 0.6, y + 4)], PALE)
    if i < 4:
        moved = (138, 86, 40, 10)[i]
        c.on, c.rgb = np.roll(c.on, moved, 0), np.roll(c.rgb, moved, 0)
        c.on[:moved] = False
        c.on &= YY <= OY + 4
    if i > 6:
        c.on &= shards((i - 6) * 0.19, 29, 14)
    c.ink(INK)
    return c


def ram(i):
    c = Canvas()
    P = lambda u, v: (OX - u, OY + v)
    turn = i % 4
    # frame and beam
    c.poly([P(70, 26), P(204, 26), P(204, 38), P(70, 38)], BRONZE)
    c.poly([P(70, 26), P(204, 26), P(204, 31), P(70, 31)], AMBER)
    for u in (92, 182):
        c.poly([P(u - 5, 28), P(u + 5, 28), P(u + 4, -46), P(u - 4, -46)], BRONZE)
        near_line(c, *P(u - 2, 26), *P(u - 2, -44), 2, AMBER)
    c.poly([P(76, -42), P(198, -42), P(188, -60), P(88, -60)], PLUM)
    c.poly([P(80, -46), P(194, -46), P(188, -58), P(88, -58)], VIOLET)
    for k in range(5):
        c.poly([P(86 + k * 22, -58), P(97 + k * 22, -78), P(106 + k * 22, -58)], GOLD if k % 2 else SUN)
    c.poly([P(58, -20), P(208, -16), P(208, 14), P(58, 18)], AMBER)
    c.poly([P(58, -20), P(208, -16), P(208, 2), P(58, 4)], GOLD)
    c.poly([P(58, -17), P(208, -13), P(208, -8), P(58, -11)], PALE)
    for u in (98, 132, 166, 198):
        c.poly([P(u, -20), P(u + 9, -20), P(u + 9, 17), P(u, 17)], PLUM)
        c.poly([P(u + 1, -19), P(u + 7, -19), P(u + 7, -4), P(u + 1, -4)], LILAC)
    # the head
    for k in range(4):  # mane of golden plates
        c.poly([P(46 + k * 9, -18 - k * 3), P(70 + k * 15, -54 + k * 4), P(66 + k * 9, -14)], SUN if k % 2 else GOLD)
        c.poly([P(46 + k * 9, 16 + k * 2), P(66 + k * 13, 40 - k * 3), P(66 + k * 9, 12)], AMBER)
    c.poly([P(74, -26), P(44, -34), P(22, -24), P(4, -4), P(0, 14), P(12, 8), P(26, 10), P(34, 26), P(60, 30), P(76, 22)], BRONZE)
    c.poly([P(74, -23), P(45, -31), P(24, -21), P(7, -3), P(3, 9), P(14, 5), P(28, 7), P(37, 22), P(60, 26), P(74, 19)], GOLD)
    c.poly([P(74, -23), P(45, -31), P(24, -21), P(7, -3), P(5, 3), P(28, -6), P(52, -14), P(74, -12)], SUN)
    c.poly([P(48, -14), P(28, -7), P(40, 2), P(52, -2)], INK)
    c.poly([P(46, -11), P(32, -6), P(41, -1), P(49, -4)], RED)
    c.poly([P(58, -26), P(30, -17), P(34, -12), P(56, -18)], VIOLET)
    for u in (92, 182):  # wheels
        x, y = P(u, 44)
        disc(c, x, y, 25, ((1, BRONZE), (0.86, AMBER), (0.66, NIGHT)))
        for k in range(4):
            a = k * math.pi / 4 + turn * math.pi / 16
            near_line(c, x - math.cos(a) * 20, y - math.sin(a) * 20, x + math.cos(a) * 20, y + math.sin(a) * 20, 3.4, GOLD)
        disc(c, x, y, 7, ((1, BRONZE), (0.7, PALE)))
    if i > 3:
        c.on &= shards((i - 3) * 0.19, 23, 10)
    c.ink(INK)
    return c


def rut(i):
    c = Canvas()
    long = (60, 100, 100)[i]
    for s in (-1, 1):
        for width, tone in ((7, NIGHT), (4, PLUM), (1.4, VIOLET)):
            near_line(c, OX - long, OY + s * 13, OX + long, OY + s * 13, width, tone)
        for k in range(9):
            x = OX - long + k * long / 4
            c.poly([(x - 6, OY + s * 13 - 3), (x, OY + s * 13 - 10), (x + 6, OY + s * 13 - 3)], PLUM)
    if i > 1:
        c.on &= np.sin(XX * 0.4) + np.sin(XX * 0.13 + YY) > -0.4
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 66, 78, 87, 94, 99, 102)[i]
    thick = (44, 66, 26, 17, 10, 6, 3)[i]
    for k in range(16):
        if i > 3 and k % 3 == i % 3:
            continue
        ray(c, OX, OY, k * math.tau / 16 + 0.1, r1 - 6, r1 + (30, 46, 41, 31, 21, 13, 7)[i] * (1 if k % 2 else 0.6), 0.14, (AMBER, SUN) if k % 2 else (VIOLET, LILAC))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, PLUM), (0.8, AMBER), (0.54, SUN), (0.24, PALE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, SUN)
        c.put(r <= r1 * 0.56, PALE)
    return c


def stone(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-12, -7), p(10, -8), p(12, 6), p(-9, 8)], PLUM)
    c.poly([p(-12, -7), p(10, -8), p(8, -2), p(-10, -1)], VIOLET if i % 2 else LILAC)
    c.ink(INK)
    return c


def bolt(i):
    c, a = Canvas(), i * 0.8
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    near_line(c, *p(-8, 0), *p(7, 0), 3.4, AMBER)
    x, y = p(-8, 0)
    c.dot(x, y, 7, lambda X, Y: np.hypot(X - x, Y - y) <= 5, GOLD)
    c.dot(x, y, 7, lambda X, Y: np.hypot(X - x + 1, Y - y + 1) <= 2.4, PALE)
    c.ink(INK)
    return c


def dust(i):
    c, r = Canvas(), (8, 13, 16, 14, 10)[i]
    for k in range(4):
        a = k * 1.7 + i
        disc(c, OX + math.cos(a) * r * 0.7, OY + math.sin(a) * r * 0.4, r * (0.8 - 0.1 * k), ((1, PLUM), (0.76, VIOLET), (0.44, LILAC)))
    if i > 2:
        c.on &= np.sin(XX * 0.6 + i) + np.sin(YY * 0.7 + XX * 0.2) > -1 + 0.8 * (i - 2)
    return c


def main():
    counts = {'gate': (gate, 12), 'ram': (ram, 9), 'rut': (rut, 3), 'burst': (burst, 7), 'stone': (stone, 4), 'bolt': (bolt, 4), 'dust': (dust, 5)}
    bake('golden-ram', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
