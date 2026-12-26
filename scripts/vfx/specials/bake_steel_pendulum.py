"""Bakes the pendulum of the clock knight's special (UL19, move 512) into the pixel part pack `steel-pendulum`.

    python scripts/vfx/specials/bake_steel_pendulum.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  swing             rod and blade at 11 places from 60 degrees left to 60 right; the pivot is the axle they hang on
  hanger            the wheelwork above it: comes down (3), its cogs turning (2), going up again (3); the pivot is the axle
  blade             the blade let go; the pivot is its lowest edge: falling (2), stuck in the floor (2), breaking up (5)
  count             a ring on the floor with three parts: none lit, one, two, all three, thrown open (3)
  beam              the light the cut leaves, from the floor up (6), hollow after two
  bolt, chip        (4 each)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, ray, rgb

INK, COAL, STEEL, GREY, PALE = rgb('12101c', '2b2a3c', '6f7488', 'b9bccb', 'f2eef0')
BRONZE, GOLD, SUN = rgb('b4822c', 'f7c95a', 'ffe9ac')
TEAL, CYAN, ICE, WHITE = rgb('117d9c', '34d3f4', 'a6f3ff', 'ffffff')
ROD, TOP = 128, 176


def blade(c, x0, y0, deg):
    """The blade with its middle at (x0, y0), turned by deg; at 0 the edge is below."""
    a = math.radians(deg)
    u = (XX - x0) * math.cos(a) + (YY - y0) * math.sin(a)
    v = -(XX - x0) * math.sin(a) + (YY - y0) * math.cos(a)
    outer, bite = np.hypot(u / 66, (v + 14) / 58) < 1, np.hypot(u / 60, (v + 44) / 46) < 1
    moon = outer & ~bite & (v > -26)
    c.put(moon, STEEL)
    c.put(moon & (np.hypot(u / 66, (v + 14) / 58) > 0.8), PALE)
    c.put(moon & (np.hypot(u / 66, (v + 14) / 58) > 0.93), CYAN)
    c.put(moon & (np.hypot(u / 66, (v + 14) / 58) > 0.965), WHITE)
    c.put(moon & (np.hypot(u / 66, (v + 14) / 58) <= 0.8) & (u < 0), GREY)
    for s in (-1, 1):  # gold plates on its horns
        c.put(moon & (np.abs(u - s * 47) < 5), GOLD)
        c.put(moon & (np.abs(u - s * 47 + 2) < 1.6), SUN)
    d = np.hypot(u, v)
    for r, tone in ((27, INK), (25, BRONZE), (23, GOLD), (17.5, COAL), (15.5, TEAL), (12.5, CYAN)):
        c.put(d < r, tone)
    c.put((d < 23) & (d > 18) & (u + v < -8), SUN)
    c.put((d < 12.5) & (np.hypot(u + 3, v + 3) < 6.4), ICE)
    # Two short hands that stand at the last hour.
    c.put((np.abs(u) < 1.6) & (v > -11) & (v < 1), INK)
    c.put((np.abs(u + v * 0.6) < 1.7) & (v > -7) & (v < 1), INK)


def swing(i):
    c = Canvas()
    deg = 60 - i * 12  # clockwise is minus: the first picture hangs to the left
    a = math.radians(deg)
    at = lambda r: (OX - math.sin(a) * r, OY - TOP + 0 + math.cos(a) * r)
    x1, y1 = at(ROD)
    x0, y0 = at(4)
    for off, w, tone in ((0, 6.4, COAL), (-0.8, 4.6, STEEL), (-1.6, 2, PALE)):
        near_line(c, x0 + off, y0, x1 + off, y1, w, tone)
    for r in (34, 78):
        p, q = at(r - 5), at(r + 5)
        near_line(c, *p, *q, 8, BRONZE)
        near_line(c, p[0] - 1.4, p[1], q[0] - 1.4, q[1], 5.4, GOLD)
        near_line(c, p[0] - 2.6, p[1], q[0] - 2.6, q[1], 1.6, SUN)
    blade(c, x1, y1, deg)
    c.ink(INK)
    return c


def wheel(c, x, y, r, teeth, turn, tones):
    d, a = np.hypot(XX - x, YY - y), np.arctan2(YY - y, XX - x) + turn
    edge = r + 3.4 * (np.sin(a * teeth) > 0)
    c.put(d < edge + 1.8, INK)
    c.put(d < edge, tones[0])
    c.put((d < edge - 2) & (XX - x + YY - y < 0), tones[1])
    c.put(d < r * 0.62, INK)
    c.put(d < r * 0.52, tones[0])
    c.put(d < r * 0.24, CYAN)


def hanger(i):
    c = Canvas()
    lift = (76, 34, 8, 0, 0, 14, 48, 96)[i]
    y = OY - lift
    turn = i * 0.21
    for s in (-1, 1):
        near_line(c, OX + s * 34, y - 6, OX + s * 34, y - 72, 5, COAL)
        near_line(c, OX + s * 34 - 1.4, y - 6, OX + s * 34 - 1.4, y - 72, 2.2, STEEL)
    c.poly([(OX - 62, y - 22), (OX + 62, y - 22), (OX + 50, y + 6), (OX - 50, y + 6)], PALE)
    c.poly([(OX - 62, y - 22), (OX + 62, y - 22), (OX + 58, y - 13), (OX - 58, y - 13)], GOLD)
    c.poly([(OX - 52, y + 1), (OX + 52, y + 1), (OX + 50, y + 6), (OX - 50, y + 6)], GREY)
    wheel(c, OX - 33, y - 8, 17, 9, turn, (GOLD, SUN))
    wheel(c, OX + 33, y - 8, 17, 9, -turn, (GOLD, SUN))
    wheel(c, OX, y, 13, 7, -turn * 1.3, (GREY, PALE))
    c.ink(INK)
    if i in (0, 7):
        c.on &= YY > OY - 118
    return c


def falling(i):
    c, gone = Canvas(), max(0, i - 3) / 5.6
    y = OY - 44
    if i < 2:
        near_line(c, OX, y - 30, OX, y - 62, 5, STEEL)
        near_line(c, OX - 1.4, y - 30, OX - 1.4, y - 62, 2, PALE)
        for dx, h in ((-52, 58), (-30, 86), (30, 80), (52, 62)):
            near_line(c, OX + dx, y - 26 - 8 * i, OX + dx, y - 26 - h - 10 * i, 1.8, ICE)
    else:
        near_line(c, OX, y - 26, OX + (2 if i == 3 else 0), y - 58, 5, STEEL)
        near_line(c, OX - 1.4, y - 26, OX - 1.4, y - 58, 2, PALE)
    blade(c, OX, y, 0)
    if i > 1:
        c.on &= YY < OY - 5 + 2 * np.sin(XX * 0.4)
    c.ink(INK)
    if gone:
        c.on &= shards(gone, 22, 14)
        c.ink(INK)
    if not c.on.any():
        c.dot(OX, OY - 12, 4, lambda X, Y: np.hypot(X - OX, Y - OY + 12) < 3, CYAN)
    return c


def count(i):
    c = Canvas()
    far = 0 if i < 4 else (14, 34, 52)[i - 4]
    d, a = np.hypot(XX - OX, (YY - OY) / 0.42), np.degrees(np.arctan2((YY - OY) / 0.42, XX - OX)) % 360
    r = 84 + far
    for k in range(3):
        here = np.abs((a - (150 + k * 120) + 180) % 360 - 180) < (54 if i < 4 else 48 - 12 * (i - 4))
        lit = k < i
        wide = 9 if i < 4 else (8, 5, 2.4)[i - 4]
        c.put(here & (np.abs(d - r) < wide), COAL if not lit else TEAL)
        c.put(here & (np.abs(d - r) < wide - 2.4), STEEL if not lit else CYAN)
        if lit:
            c.put(here & (np.abs(d - r) < wide - 5), WHITE)
    if i < 4:
        for k in range(12):
            t = math.radians(k * 30)
            x, y = OX + math.cos(t) * 66, OY + math.sin(t) * 66 * 0.42
            c.dot(x, y, 4, lambda X, Y: np.abs(X - x) + np.abs(Y - y) * 1.6 < 3.4, GOLD)
    c.ink(INK)
    return c


def beam(i):
    c = Canvas()
    up, x = OY - YY, np.abs(XX - OX)
    if i < 2:
        half = (9, 17)[i] * np.clip(1 - up / 215, 0, 1) ** 0.4
        on = (up > -4) & (up < 205)
        for w, tone in ((1, TEAL), (0.8, CYAN), (0.52, ICE), (0.3, WHITE)):
            c.put(on & (x < half * w), tone)
    else:
        t = (i - 1) / 4.6
        gap = 30 + 40 * ease(t)
        for off, w in ((0, 7 * (1 - 0.8 * t)), (15, 3.4 * (1 - 0.8 * t))):
            high = (190 - off * 3) * (1 - 0.25 * t)
            low = 150 * t * t
            on = (up > low) & (up < high)
            k = np.sin(np.clip((up - low) / max(1, high - low), 0, 1) * math.pi) ** 0.5
            for m, tone in ((1, TEAL), (0.7, CYAN), (0.36, WHITE)):
                c.put(on & (np.abs(x - gap - off) < w * m * k), tone)
    if not c.on.any():
        c.dot(OX, OY - 100, 3, lambda X, Y: np.hypot(X - OX, Y - OY + 100) < 2, CYAN)
    c.ink(COAL)
    return c


def bit(kind, i):
    c, t = Canvas(), i * math.pi / 4 + 0.2
    if kind == 0:
        wheel(c, OX, OY, 6.4, 6, t, (GOLD, SUN))
    else:
        c.poly([(OX + math.cos(t + b) * r, OY + math.sin(t + b) * r) for b, r in ((0, 11), (2, 4.6), (3.3, 8), (4.8, 4))], GREY)
        c.poly([(OX + math.cos(t + b) * r, OY + math.sin(t + b) * r) for b, r in ((0, 10), (2, 3.4), (3.3, 6))], ICE)
    c.ink(INK)
    return c


def main():
    counts = {'swing': (swing, 11), 'hanger': (hanger, 8), 'blade': (falling, 9), 'count': (count, 7), 'beam': (beam, 6)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('steel-pendulum', {**clips, 'bolt': [(bit, 0, i) for i in range(4)], 'chip': [(bit, 1, i) for i in range(4)]})


if __name__ == '__main__':
    main()
