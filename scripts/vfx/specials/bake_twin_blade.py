"""Bakes the great sword of the blade drake's special (UL22, move 572) into the pixel part pack `twin-blade`.

    python scripts/vfx/specials/bake_twin_blade.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  half-l, half-r    the two halves of the sword, his own arm blades, burning into being (3) and flying together (1)
  clash             the flash when they meet (4)
  sword             the great sword, for every 15 degrees all the way round (24); the pivot is its grip, 0 points right
  sweep             the burning arc behind it, for the same 24 places
  shot-<angle>      what leaves the blade: a crescent of fire along the floor, for every 15 degrees (3)
  split             the cut through the foe: a tall flame that parts (7), hollow after two
  ember, chip       (4 each)
"""
import math
import random

import numpy as np

from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, near_line, ray, rgb, seen_length, tongue

INK, MAROON, RED, SCARLET, ORANGE = rgb('240e14', '8c1620', 'd8262a', 'ff4a38', 'ff8a2a')
AMBER, GOLD, SUN, WHITE, BONE = rgb('d9912a', 'ffc444', 'ffe99c', 'fffbf0', 'f4e2cc')
LONG = 172


def turned(deg, x0=OX, y0=OY):
    a = math.radians(deg)
    return (XX - x0) * math.cos(a) + (YY - y0) * math.sin(a), -(XX - x0) * math.sin(a) + (YY - y0) * math.cos(a)


def blade(c, u, v, side=0, hot=1.0):
    """The sword along u from the grip. side -1 or 1 draws only that half."""
    half = np.where(u < 40, 15 + (u - 14) * 0.42, 26 - 9 * np.clip((u - 40) / 80, 0, 1)) * np.sqrt(np.clip((LONG - u) / 46, 0, 1))
    keep = np.ones_like(u, bool) if not side else (v * side >= 0)
    on = (u > 14) & (u < LONG) & (np.abs(v) < half) & keep
    c.put(on, GOLD)
    c.put(on & (np.abs(v) < half - 3.4), BONE)
    c.put(on & (np.abs(v) < half - 3.4) & (v < 0), WHITE)
    # The burning core, as on his arms: a pointed flame with a notch.
    core = (half - 9.5) * (1 + 0.16 * np.sin(u * 0.2))
    inner = on & (np.abs(v) < core) & (u > 26) & (u < LONG - 26 + np.abs(v))
    c.put(inner, RED)
    c.put(inner & (np.abs(v) < core * 0.66), SCARLET)
    c.put(inner & (np.abs(v) < core * 0.3) & (u < LONG - 44), ORANGE if hot < 1 else SUN)
    guard = (np.abs(u - 12 - 0.006 * v * v) < 6.4) & (np.abs(v) < 34) & keep
    c.put(guard, AMBER)
    c.put(guard & (u < 12 + 0.006 * v * v), GOLD)
    grip = (u > -26) & (u < 8) & (np.abs(v) < 5.4) & keep
    c.put(grip, MAROON)
    c.put(grip & ((u.astype(int) % 8) < 3), RED)
    knob = (np.hypot(u + 30, v) < 8) & keep
    c.put(knob, AMBER)
    c.put(knob & (np.hypot(u + 31, v + 1.6) < 4.6), SUN)
    gem = (np.abs(u - 13) + np.abs(v) < 10) & keep
    c.put(gem, INK)
    c.put(gem & (np.abs(u - 13) + np.abs(v) < 8), SCARLET)
    c.put(gem & (np.abs(u - 12) + np.abs(v + 1.4) < 3.4), WHITE)


def half(side, i):
    c = Canvas()
    u, v = turned(-90)
    blade(c, u, v, side, 0.5)
    if i < 3:
        shown = (0.3, 0.6, 0.86)[i] * (LONG + 38) - 38
        c.on &= u < shown + 7 * np.sin(v * 0.6)
        for k in range(5):
            tongue(c, OX + side * (4 + 6 * k * 0.8), OY - shown + 6, -math.pi / 2 + side * (k - 1) * 0.16, 34 - 4 * k, 7, side * 4, (SCARLET, ORANGE, SUN))
    c.ink(INK)
    return c


def clash(i):
    c = Canvas()
    for k in range(10):
        a = -math.pi / 2 + k * math.pi / 5
        up = abs(math.sin(a))
        ray(c, OX, OY, a, (3, 22, 44, 66)[i], (56, 92, 108, 112)[i] * (0.5 + 0.55 * up), (0.4, 0.26, 0.15, 0.07)[i], (ORANGE, WHITE))
    if i == 0:
        c.put(np.hypot((XX - OX) / 15, (YY - OY) / 34) < 1, WHITE)
    c.ink(RED)
    return c


def sword(i):
    c = Canvas()
    u, v = turned(i * 15)
    rng = random.Random(i)
    a = math.radians(i * 15)
    for n in range(8):  # fire off the back of the blade
        r = 46 + n * 15
        tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a - 0.9 - 0.5 * rng.random(), 40 + 12 * rng.random(), 8, -7, (SCARLET, ORANGE, GOLD))
    blade(c, u, v)
    c.ink(INK)
    return c


def sweep(i):
    c = Canvas()
    r, a = np.hypot(XX - OX, YY - OY), np.degrees(np.arctan2(YY - OY, XX - OX))
    back = (i * 15 - 4 - a) % 360
    k = 1 - back / 84
    on = (k > 0) & (r < LONG + 2) & (r > LONG - 86 * np.clip(k, 0, 1) ** 0.8)
    c.put(on, RED)
    c.put(on & (r > LONG - 62 * np.clip(k, 0, 1)), SCARLET)
    c.put(on & (r > LONG - 38 * np.clip(k, 0, 1)) & (r < LONG - 1), ORANGE)
    c.put(on & (r > LONG - 18 * np.clip(k, 0, 1)) & (r < LONG - 3), SUN)
    c.ink(MAROON)
    return c


def shot(angle, i):
    c, a, seen = Canvas(), math.radians(angle), seen_length(angle)
    rng = random.Random(i * 3 + 1)
    x, y = turned(angle)
    x = x / seen
    for k in range(9):
        off = (k - 4) * 13
        bx = -20 * (off / 56) ** 2 - 4
        px, py = OX + math.cos(a) * bx * seen - math.sin(a) * off, OY + math.sin(a) * bx * seen + math.cos(a) * off
        tongue(c, px, py, a + math.pi + off * 0.006, (46 + 34 * rng.random()) * seen * (1 - abs(off) / 110), 10, rng.uniform(-6, 6), (RED, SCARLET, ORANGE))
    k = np.sqrt(np.clip(1 - (y / 64) ** 2, 0, 1))
    bow = -30 * (y / 64) ** 2 + 8
    for w, tone in ((15, SCARLET), (11, ORANGE), (7.4, GOLD), (3.6, WHITE)):
        c.put((np.abs(y) < 64) & (np.abs(x - bow) < w * k), tone)
    c.ink(MAROON)
    return c


def split(i):
    c = Canvas()
    if i < 2:
        for s, w, tones in ((1, (15, 24)[i], (SCARLET, ORANGE, SUN)),):
            tongue(c, OX, OY + 58, -math.pi / 2, (170, 205)[i], w, 0, (RED, SCARLET, ORANGE, SUN)[:4])
            tongue(c, OX, OY + 50, -math.pi / 2, (150, 176)[i], w * 0.42, 0, (WHITE,))
    else:
        t = (i - 1) / 5.4
        rng = random.Random(9)
        for s in (-1, 1):  # two walls of fire that lean away from the cut
            for k in range(5):  # single flames along the floor, the highest next to the cut
                x = OX + s * (20 + 40 * t + k * 13)
                y = OY + 57 - (k % 2) * 7
                high = (148, 104, 122, 66, 44)[k] * (1 - 0.74 * t) * rng.uniform(0.9, 1.08)
                tongue(c, x, y, -math.pi / 2 + s * (0.06 + 0.2 * t + k * 0.05), high, (15, 12, 13, 10, 8)[k] * (1 - 0.45 * t), s * (-1) ** k * 11, (RED, SCARLET, ORANGE, GOLD) if i < 5 else (MAROON, RED, SCARLET))
    c.ink(MAROON)
    return c


def bit(kind, i):
    c = Canvas()
    if kind == 0:
        tongue(c, OX, OY + 6, -math.pi / 2 + 0.3 * math.sin(i * 2), (17, 15, 11, 7)[i], (5.4, 5, 4, 2.6)[i], 3 * math.cos(i * 2), (SCARLET, ORANGE, SUN) if i < 3 else (RED, SCARLET))
    else:
        a = i * 0.8
        c.poly([(OX + math.cos(a + b) * r, OY + math.sin(a + b) * r) for b, r in ((0, 10), (2, 4.6), (3.4, 7), (4.8, 4))], GOLD)
        c.poly([(OX + math.cos(a + b) * r, OY + math.sin(a + b) * r) for b, r in ((0, 9), (2, 3), (3.4, 5))], WHITE)
    c.ink(MAROON)
    return c


def main():
    clips = {'half-l': [(half, -1, i) for i in range(4)], 'half-r': [(half, 1, i) for i in range(4)], 'clash': [(clash, i) for i in range(4)],
             'sword': [(sword, i) for i in range(24)], 'sweep': [(sweep, i) for i in range(24)]}
    clips.update({f'shot-{a}': [(shot, a, i) for i in range(3)] for a in ANGLES})
    clips.update({'split': [(split, i) for i in range(7)], 'ember': [(bit, 0, i) for i in range(4)], 'chip': [(bit, 1, i) for i in range(4)]})
    bake('twin-blade', clips)


if __name__ == '__main__':
    main()
