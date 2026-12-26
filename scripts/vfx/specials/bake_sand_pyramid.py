"""Bakes the pyramid of the jackal's special (UL24, move 524) into the pixel part pack `sand-pyramid`.

    python scripts/vfx/specials/bake_sand_pyramid.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pyramid           a stepped pyramid of sand with a dark gate the foe stands in: piles up course by course (6), stands (1), its eye
                    opens (3), glares (2), sinks (6); the pivot is the floor under the gate
  front             the lowest course before the foe's feet: comes (2), stands (1), sinks (3)
  swirl             the quicksand round it, on the floor, turning (6), closing (4)
  geyser            sand shoots up where it sank: a column, then falling to both sides (7); the pivot is the floor
  gaze              the red look of the eye, a cone that ends on the floor 120 px below its pivot (4)
  sign              signs of the curse: ankh, eye, feather, beetle (1 each, in one clip of 4); grain (4); puff (5); brick (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, UMBER, BROWN, OCHRE, SAND = rgb('22141c', '6a3a22', 'a0642c', 'd6973c', 'f2c262')
CREAM, GOLD, WINE, RED, ROSE = rgb('ffe8a8', 'ffcf40', '6e1024', 'd8203c', 'ff6a70')
TEAL, BLACK, WHITE = rgb('1f7c88', '140c18', 'fff6e0')

COURSES = 7
STEP = 25


def course(c, k, rng, shift=0.0, drop=0.0):
    """One course of blocks, k from the floor: light from the left, joints, sand running over its edge."""
    half = 142 - k * 19
    y0, y1 = OY - k * STEP + drop, OY - (k + 1) * STEP + drop
    c.poly([(OX - half + shift, y1), (OX + half + shift, y1), (OX + half + shift, y0), (OX - half + shift, y0)], OCHRE)
    c.poly([(OX + half * 0.34 + shift, y1), (OX + half + shift, y1), (OX + half + shift, y0), (OX + half * 0.34 + shift, y0)], BROWN)
    c.poly([(OX - half + shift, y1), (OX + half + shift, y1), (OX + half + shift, y1 + 6), (OX - half + shift, y1 + 6)], SAND)
    c.poly([(OX - half + shift, y1), (OX + half * 0.3 + shift, y1), (OX + half * 0.3 + shift, y1 + 2.4), (OX - half + shift, y1 + 2.4)], CREAM)
    n = max(2, int(half // 17))
    for j in range(1, n):
        x = OX - half + shift + (j + (0.5 if k % 2 else 0)) * 2 * half / n
        if x < OX + half + shift - 4:
            near_line(c, x, y1 + 7, x, y0 - 1, 1.1, UMBER)
    near_line(c, OX - half + shift, y0 - 0.5, OX + half + shift, y0 - 0.5, 1.2, UMBER)


def gate(c, grown):
    h = 104 * grown
    for w, up, tone in ((46, h + 9, UMBER), (42, h + 5, GOLD), (37, h, INK), (33, h - 4, BLACK)):
        c.poly([(OX - w, OY + 1), (OX - w * 0.8, OY - up), (OX + w * 0.8, OY - up), (OX + w, OY + 1)], tone)
    if grown > 0.9:  # bands of lapis on the lintel
        for k in range(-3, 4):
            c.poly([(OX + k * 11 - 3.4, OY - h - 8), (OX + k * 11 + 3.4, OY - h - 8), (OX + k * 11 + 3.4, OY - h - 1), (OX + k * 11 - 3.4, OY - h - 1)], TEAL if k % 2 else RED)


def eye(c, open_, glare):
    x, y = OX, OY - 134
    for k, tone in ((1, INK), (0.86, GOLD), (0.7, INK)):
        c.dot(x, y, 60, lambda X, Y: np.abs(Y - y) < 21 * k * max(0.12, open_) * (1 - ((X - x) / (43 * (0.7 + 0.3 * k))) ** 2), tone)
    if open_ > 0.3:
        c.dot(x, y, 60, lambda X, Y: np.abs(Y - y) < 17 * open_ * (1 - ((X - x) / 34) ** 2) - 1, ROSE if glare else WHITE)
        for r, tone in ((12, WINE), (9.4, RED), (4.6, BLACK if not glare else WHITE)):
            c.dot(x, y, 60, lambda X, Y: (np.hypot(X - x, Y - y) < r) & (np.abs(Y - y) < 17 * open_ * (1 - ((X - x) / 34) ** 2) - 1), tone)
    # the paint under it: the falcon's tear and curl
    for w, tone in ((3.6, INK), (1.8, GOLD)):
        near_line(c, x - 8, y + 16, x - 13, y + 33, w, tone)
        near_line(c, x + 16, y + 13, x + 33, y + 28, w, tone)
        near_line(c, x - 40, y - 15, x + 38, y - 19, w, tone)


def pyramid(i):
    c = Canvas()
    rng = random.Random(4)
    up = i + 1 if i < 6 else COURSES
    sink = max(0, i - 11) / 6 * 1.06
    drop = 196 * ease(sink) if sink else 0
    lean = 5 * math.sin(i * 2.4) if sink else 0
    for k in range(min(up, COURSES)):
        course(c, k, rng, lean, drop + (12 if i < 6 and k == up - 1 else 0))
    if i >= 5:
        tip = OY - COURSES * STEP + drop
        c.poly([(OX - 15 + lean, tip), (OX + lean, tip - 24), (OX + 15 + lean, tip)], GOLD)
        c.poly([(OX + 3 + lean, tip), (OX + lean, tip - 24), (OX + 15 + lean, tip)], BROWN)
    if i < 6:  # sand pours over the course that is being laid
        k = up - 1
        half = 142 - k * 19
        for m in range(9):
            tongue(c, OX + (m - 4) / 4 * half * 0.9, OY - (k + 1) * STEP + 8, math.pi / 2 + (m - 4) * 0.03, rng.uniform(14, 34), 7, 3, (OCHRE, SAND, CREAM))
    if not sink:
        if i > 2:
            gate(c, min(1, (i - 2) / 3))
        if i >= 5:
            eye(c, 0 if i < 7 else (0.35, 0.75, 1)[i - 7] if i < 10 else 1, i >= 10)
    else:
        eye_y = drop
        c.dot(OX + lean, OY - 134 + eye_y, 60, lambda X, Y: np.abs(Y - OY + 134 - eye_y) < 14 * (1 - ((X - OX - lean) / 40) ** 2), RED)
    c.on &= YY < OY + 2 + 5 * np.sin(XX * 0.06)
    c.ink(INK)
    if not c.on.any():
        c.dot(OX, OY, 5, lambda X, Y: np.hypot(X - OX, Y - OY) < 4, SAND)
    return c


def front(i):
    c = Canvas()
    t = (0.4, 0.8, 1, 0.8, 0.5, 0.2)[i]
    for s in (-1, 1):
        for k in range(3):
            x = OX + s * (58 + k * 34)
            h = (22 - 4 * k) * t
            c.poly([(x - 17, OY + 14), (x - 16, OY + 14 - h), (x + 16, OY + 14 - h), (x + 17, OY + 14)], OCHRE if s < 0 else BROWN)
            c.poly([(x - 16, OY + 14 - h), (x + 16, OY + 14 - h), (x + 16, OY + 18 - h), (x - 16, OY + 18 - h)], SAND)
    edge = (3 * np.sin(XX * 0.11) + 2 * np.sin(XX * 0.27)) * t
    hill = (np.abs(XX - OX) < 148) & (YY < OY + 25) & (YY > OY + 25 - (15 * t + edge) * np.sqrt(np.clip(1 - ((XX - OX) / 148) ** 2, 0, 1)))
    c.put(hill, OCHRE)
    c.put(hill & (YY < OY + 21 - 6 * t), SAND)
    c.ink(INK)
    return c


def swirl(i):
    c = Canvas()
    t = 1 if i < 6 else (0.8, 0.58, 0.36, 0.16)[i - 6]
    x, y = (XX - OX) / (178 * t), (YY - OY - 4) / (52 * t)
    d, a = np.hypot(x, y), np.arctan2(y, x)
    arm = np.sin(a * 4 + d * 11 - i * math.pi / 3)
    for r, tone in ((1, UMBER), (0.96, BROWN)):
        c.put(d < r + 0.03 * np.sin(a * 7 + i), tone)
    c.put((d < 0.94) & (arm > -0.1), OCHRE)
    c.put((d < 0.92) & (arm > 0.62), SAND)
    c.put((d < 0.9) & (arm > 0.94), CREAM)
    c.put(d < 0.2, UMBER)
    c.put(d < 0.13, INK)
    c.ink(INK)
    return c


def geyser(i):
    c = Canvas()
    rng = random.Random(6)
    high = (110, 184, 172, 146, 110, 70, 34)[i]
    part = (0, 0, 0.34, 0.5, 0.64, 0.78, 0.9)[i]
    for row, (share, lean, wide, tones) in enumerate(((1, 0.36, 24, (UMBER, BROWN, OCHRE)), (0.8, 0.3, 20, (BROWN, OCHRE, SAND)), (0.52, 0.24, 15, (OCHRE, SAND, WHITE)))):
        for k in range(11):
            u = k / 5 - 1 + 0.06 * row
            if abs(u) < part or abs(u) > 1.05:
                continue
            tongue(c, OX + u * (52 + 15 * i), OY + 8 * (1 - u * u) + row * 3, -math.pi / 2 + u * lean * (1 + 0.3 * i), high * share * rng.uniform(0.7, 1.08) * (1 - 0.25 * abs(u)), wide * (1 - 0.09 * i), 22 * u, tones)
    for k in range(13):
        u = k / 6 - 1
        q = rng.uniform(9, 15) * (1 - 0.07 * i)
        x, y = OX + u * (70 + 14 * i), OY + 9
        if abs(u) >= part - 0.2:
            c.dot(x, y, q + 2, lambda X, Y: np.hypot(X - x, Y - y) < q, OCHRE)
            c.dot(x, y, q + 2, lambda X, Y: np.hypot(X - x + 2, Y - y + 3) < q * 0.7, SAND)
    c.ink(INK)
    return c


def gaze(i):
    c = Canvas()
    t = (0.4, 0.8, 1, 1)[i]
    up = (YY - OY) / 120
    for share, tone in ((1, WINE), (0.8, RED), (0.44, ROSE)):
        c.put((up > 0) & (up < t) & (np.abs(XX - OX) < (6 + 40 * up) * share) & ((YY + i * 2) % 4 != 0), tone)
    if i > 1:
        c.put(np.hypot((XX - OX) / 50, (YY - OY - 120) / 13) < 1, RED)
        c.put(np.hypot((XX - OX) / 36, (YY - OY - 120) / 8) < 1, ROSE)
    return c


def sign(i):
    c = Canvas()
    def ink_line(*p, w=3.4):
        near_line(c, *p, w, RED)
        near_line(c, *p, w * 0.45, ROSE)
    if i == 0:
        c.put(np.abs(np.hypot((XX - OX) / 0.75, YY - OY + 10) - 9) < 3, RED)
        ink_line(OX, OY - 1, OX, OY + 17)
        ink_line(OX - 11, OY + 4, OX + 11, OY + 4)
    elif i == 1:
        c.put(np.abs(YY - OY) < 9 * (1 - ((XX - OX) / 17) ** 2), RED)
        c.put(np.abs(YY - OY) < 6 * (1 - ((XX - OX) / 13) ** 2), WINE)
        c.put(np.hypot(XX - OX, YY - OY) < 4, ROSE)
        ink_line(OX - 3, OY + 8, OX - 7, OY + 17, w=2.4)
    elif i == 2:
        tongue(c, OX - 2, OY + 14, -math.pi / 2 + 0.15, 32, 8, 7, (WINE, RED, ROSE))
    else:
        c.put(np.hypot((XX - OX) / 8.4, (YY - OY - 2) / 11) < 1, RED)
        c.put(np.hypot((XX - OX) / 5, (YY - OY + 9) / 4) < 1, ROSE)
        near_line(c, OX, OY - 5, OX, OY + 12, 1, WINE)
        for s in (-1, 1):
            for k in (-1, 0, 1):
                near_line(c, OX + s * 7, OY + 2 + k * 5, OX + s * 14, OY + k * 8, 1.7, RED)
    c.ink(INK)
    return c


def bit(kind, i):
    c = Canvas()
    if kind == 0:
        r = (4.6, 4, 3.2, 2)[i]
        c.put(np.hypot(XX - OX, YY - OY) < r, OCHRE)
        c.put(np.hypot(XX - OX + 1, YY - OY + 1) < r * 0.56, CREAM)
    elif kind == 1:
        r = (9, 14, 16, 14, 8)[i]
        for dx, dy, q in ((-r * 0.75, 2, 0.62), (r * 0.75, 2, 0.58), (0, -r * 0.24, 0.86)):
            c.put(np.hypot(XX - OX - dx, YY - OY - dy) < r * q, OCHRE)
            c.put(np.hypot(XX - OX - dx + 2, YY - OY - dy + 3) < r * q * 0.66, SAND)
    else:
        a = i * math.pi / 4
        P = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
        c.poly([P(-13, -8), P(13, -8), P(13, 8), P(-13, 8)], BROWN)
        c.poly([P(-13, -8), P(13, -8), P(13, 3), P(-13, 3)], OCHRE)
        c.poly([P(-13, -8), P(13, -8), P(13, -4), P(-13, -4)], SAND)
        c.ink(INK)
    return c


def main():
    counts = {'pyramid': (pyramid, 18), 'front': (front, 6), 'swirl': (swirl, 10), 'geyser': (geyser, 7), 'gaze': (gaze, 4), 'sign': (sign, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('sand-pyramid', {**clips, 'grain': [(bit, 0, i) for i in range(4)], 'puff': [(bit, 1, i) for i in range(5)], 'brick': [(bit, 2, i) for i in range(4)]})


if __name__ == '__main__':
    main()
