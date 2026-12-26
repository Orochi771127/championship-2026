"""Bakes the cloak, the fire and the fist of the fire boxer's special (UL20, move 515) into the pixel part pack `cloak-fist`.

    python scripts/vfx/specials/bake_cloak_fist.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back, front       a red cloth that flies round the foe, the half behind it and the half before it: cloth (4), catches fire
                    (3), a pillar of fire that turns (4), is blown apart (4); 15 each
  fist              a fist of fire as big as the foe in a boxer's bandage, points right, its knuckles at the pivot: comes (2),
                    whole (2), goes to pieces (4); 8
  flash             one clean cut of light from left to right (6)
  burst             the blow: solid for two pictures, hollow after them (7)
  flame, rag        tongues of fire (6) and burning rags (4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, WINE, RED, ROSE = rgb('1c0a10', '7d1020', 'd42a2a', 'ff6a4a')
FIRE, SUN, PALE = rgb('ff8420', 'ffcb3c', 'fff6c4')
SKIN, SHADE, BAND, DIM, GOLD, BRONZE = rgb('ff9a3c', 'c84a1c', 'f6e6cc', 'c0a084', 'f0b43c', '94601c')


def band(i, near):
    """Three turns of the cloth on an ellipse, one above the other; `near` = the half before the foe."""
    c = Canvas()
    fire = i >= 4
    turn, whirl = i * 0.9, i >= 7
    grow = min(1, (i + 1) / 4)
    rows = 5 if whirl else 3
    for row in range(rows):
        if near and whirl and row % 2 == 0:
            continue  # the foe is seen between the turns
        lift = (row + 0.5) / rows
        y0 = OY - 12 - lift * (150 if whirl else 104) * grow
        rx = (70 + 22 * lift) if whirl else 78 - 8 * abs(row - 1)
        ry = rx * 0.3
        high = (17 if whirl else 15) * (0.56 if near else 1)
        a0 = turn + row * 2.1
        length = math.tau * (0.92 if i > 1 else 0.5 + 0.2 * i)
        n = 70
        for k in range(n):
            t = k / n
            a = a0 + length * t
            if (math.sin(a) > 0) != near:
                continue
            x, y = OX + math.cos(a) * rx, y0 + math.sin(a) * ry + 7 * math.cos(a + 0.8)
            h = high * min(1, 5 * t + 0.25, 5 * (1 - t) + 0.12) * (1 + 0.16 * math.sin(a * 5 + i))
            shade = math.cos(a * 2.5 + row + i * 0.4)
            if whirl:
                tones = (RED, FIRE, SUN if shade > -0.2 else FIRE)
            elif fire:
                tones = (WINE, RED, FIRE if shade > 0 else ROSE)
            else:
                tones = (WINE, RED if shade > -0.4 else WINE, ROSE if shade > 0.5 else RED)
            w = 4.6
            for q, (share, tone) in enumerate(zip((1, 0.76, 0.4), tones)):
                c.dot(x, y, h + 6, lambda X, Y: (np.abs(X - x) <= w) & (np.abs(Y - y + (1 - share) * h * 0.4) <= h * share), tone)
            if whirl and shade > 0.75:
                c.dot(x, y - 2, h, lambda X, Y: (np.abs(X - x) <= w) & (np.abs(Y - y + 2) <= h * 0.18), PALE)
        if fire:  # tongues along its upper edge
            for k in range(11):
                a = a0 + length * (k + 0.5) / 11
                if (math.sin(a) > 0) != near:
                    continue
                x, y = OX + math.cos(a) * rx, y0 + math.sin(a) * ry + 7 * math.cos(a + 0.8) - high * 0.6
                tongue(c, x, y, -math.pi / 2 + 0.4 * math.cos(a), (16 if whirl else 9 + 3 * (i - 4)) + 7 * math.sin(k * 2.3 + i), 6, 5 * math.sin(k + i), (RED, FIRE, SUN))
    if i > 10:
        c.on &= shards((i - 10) * 0.23, 22, 5)
    c.ink(INK)
    return c


def fist(i):
    c = Canvas()
    size = (0.5, 0.84, 1, 1, 1, 1, 1, 1)[i]
    P = lambda x, y: (OX + x * size, OY + y * size)
    for k in range(9):  # fire streams off behind it
        u = (k - 4) / 4
        x, y = P(-88 + 10 * abs(u), u * 38)
        tongue(c, x, y, math.pi + u * 0.24, (58 + 18 * ((k * 5 + i * 3) % 4)) * size * (1.1 - 0.4 * abs(u)), 15 * size, 8 * math.sin(k * 2 + i * 1.7), (RED, FIRE, SUN))
    c.poly([P(-96, -30), P(-60, -34), P(-60, 34), P(-96, 32)], BAND)  # bandaged wrist
    for k in range(4):
        c.poly([P(-96 + k * 10, -31), P(-92 + k * 10, -31), P(-84 + k * 10, 33), P(-89 + k * 10, 33)], DIM)
    c.poly([P(-68, -39), P(-57, -40), P(-57, 40), P(-68, 39)], BRONZE)
    c.poly([P(-67, -38), P(-58, -39), P(-58, 20), P(-67, 19)], GOLD)
    disc(c, *P(-32, 0), 45 * size, ((1, SHADE), (0.92, SKIN)))
    for k in range(4):  # four fingers, seen from the side of the back of the hand
        y = -33 + k * 21
        x0, y0 = P(-26, y)
        x1, y1 = P(-13 + (3 if k in (1, 2) else 0), y)
        near_line(c, x0, y0, x1, y1, 12.6 * size, INK)
        near_line(c, x0, y0, x1, y1, 11.4 * size, SHADE)
        near_line(c, x0, y0 - 1.5, x1 - 1, y1 - 1.5, 9.4 * size, SKIN)
        near_line(c, x0 + 6, y0 - 5 * size, x1 - 2, y1 - 5 * size, 3.4 * size, SUN)
        gx, gy = P(-3 + (3 if k in (1, 2) else 0), y - 1)
        c.dot(gx, gy, 8, lambda X, Y: np.hypot((X - gx) / 0.7, Y - gy) <= 6.4 * size, GOLD)
        c.dot(gx, gy, 8, lambda X, Y: np.hypot((X - gx + 1) / 0.7, Y - gy + 2) <= 2.8 * size, PALE)
    tx, ty = P(-48, 26)
    ex, ey = P(-14, 32)
    near_line(c, tx, ty, ex, ey, 12 * size, INK)  # the thumb lies over them
    near_line(c, tx, ty, ex, ey, 10.8 * size, SHADE)
    near_line(c, tx, ty - 2, ex - 1, ey - 2, 8.6 * size, SKIN)
    near_line(c, tx + 6, ty - 5 * size, ex - 6, ey - 5 * size, 2.8 * size, SUN)
    for k in range(3):  # bandage across the back of the hand
        x, y = P(-58 + k * 11, -32 + k * 2)
        x2, y2 = P(-50 + k * 9, 20 - k * 5)
        near_line(c, x, y, x2, y2, 3.6 * size, BAND)
    if i > 3:
        c.on &= shards((i - 3) * 0.24, 22, 9)
    c.ink(INK)
    return c


def flash(i):
    c = Canvas()
    long, w = (90, 150, 158, 162, 164, 166)[i], (5, 9, 7, 4.6, 2.8, 1.3)[i]
    u, v = XX - OX, YY - OY
    v = v + 0.0007 * u * u - 6
    q = np.clip(1 - (u / long) ** 2, 0, 1)
    gap = np.ones_like(q, bool) if i < 3 else np.sin(u * 0.11 + i) > -0.85 + 0.35 * (i - 3)
    for share, tone in ((1.5, RED), (1.1, SUN), (0.6, PALE)):
        c.put((np.abs(v) < w * q * share) & (np.abs(u) < long) & gap, tone)
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 66, 78, 87, 94, 99, 102)[i]
    thick = (44, 66, 25, 16, 10, 6, 3)[i]
    n = 14
    for k in range(n):
        if i > 3 and k % 3 == i % 3:
            continue
        ray(c, OX, OY, k / n * math.tau + 0.12, r1 - 6, r1 + (40, 52, 44, 34, 24, 15, 8)[i] * (1 if k % 2 else 0.56), 0.15, (RED, SUN))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, RED), (0.74, FIRE), (0.46, SUN), (0.2, PALE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.72, SUN)
        c.put(r <= r1 * 0.54, PALE)
    return c


def flame(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2 + 0.3 * math.sin(i * 1.4), (18, 28, 32, 27, 19, 10)[i], (7, 10, 9, 7, 5, 3)[i], 9 * math.sin(i * 1.4), (RED, FIRE, SUN))
    return c


def rag(i):
    c, a = Canvas(), i * 0.8 + 0.2
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-13, -3), p(-3, -8), p(6, -3), p(14, -6), p(9, 5), p(-1, 3), p(-9, 7)], RED)
    c.poly([p(-13, -3), p(-3, -8), p(6, -3), p(-2, -1)], ROSE)
    c.ink(INK)
    return c


def back(i):
    return band(i, False)


def front(i):
    return band(i, True)


def main():
    counts = {'back': (back, 15), 'front': (front, 15), 'fist': (fist, 8), 'flash': (flash, 6), 'burst': (burst, 7), 'flame': (flame, 6), 'rag': (rag, 4)}
    bake('cloak-fist', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
