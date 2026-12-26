"""Bakes the shield of dawn of the halo paladin's special (AW22, move 370) into the pixel part pack `dawn-shield`.

    python scripts/vfx/specials/bake_dawn_shield.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  shield            a giant kite shield with white wings, its point 112 below the pivot: shut (1), a shine runs over it (2), the
                    shutters of its cross turn open (3), dawn pours out (3), white (1), to pieces (3); 13
  back, front       the far and the near half of a spiked halo that lies flat: a line of light (1), gold (1), shines (1), lit (1),
                    white (1), to pieces (3); 8 each
  rays              the light out of the cross, a fan of hard beams (6)
  curtain           blades of light that stand up from the halo (6)
  burst             the blow: a sun of long and short rays, hollow (7)
  plume, glint, chip   white feathers, sparks, splinters (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, UMBER, BRONZE, GOLD, STRAW, CREAM = rgb('1d1113', '6e4620', 'b07a30', 'e8ae46', 'fad265', 'fff0b8')
NIGHT, NAVY, ROYAL, AZURE = rgb('141a4c', '20296f', '2c44b4', '5a7ae6')
SHADE, MIST, PEARL, WHITE = rgb('8f89ac', 'c6c0d6', 'f4ecea', 'fffef6')
ROSE, CORAL, APRICOT, LIGHT = rgb('d8506a', 'fa8a58', 'ffbe62', 'ffe48c')
GOLDS = (UMBER, BRONZE, GOLD, STRAW, CREAM)
X, Y = XX - OX, YY - OY


def depth(mask, n):
    """How many pixels deep inside `mask` each pixel lies, up to `n`."""
    out, m = np.zeros(mask.shape), mask.copy()
    for k in range(n):
        out += m
        less = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
        if k % 2:
            less &= np.roll(m, (1, 1), (0, 1)) & np.roll(m, (1, -1), (0, 1)) & np.roll(m, (-1, 1), (0, 1)) & np.roll(m, (-1, -1), (0, 1))
        m = less
    return out


def frame(c, mask, wide, tones, d=None):
    """A round bar of metal along the inner edge of `mask`, lit from the upper left. Returns what lies inside of it."""
    d = depth(mask, wide + 12) if d is None else d
    soft = d.copy()
    for _ in range(3):
        soft = (soft * 2 + np.roll(soft, 1, 0) + np.roll(soft, -1, 0) + np.roll(soft, 1, 1) + np.roll(soft, -1, 1)) / 6
    gy, gx = np.gradient(soft)
    lit = (gx * 0.6 + gy * 0.8) * np.where(d <= wide * 0.55, 1, -0.85) + 0.1
    step = np.clip(np.floor((lit + 0.72) / 1.44 * len(tones)), 0, len(tones) - 1).astype(int)
    for k, tone in enumerate(tones):
        c.put(mask & (d <= wide) & (step == k), tone)
    return mask & (d > wide)


def onto(c, s, ink=INK):
    """Lays a drawing with a dark line round it on another."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def feather(c, x, y, a, long, wide, curl, tones, ink=INK):
    s = Canvas()
    tongue(s, x, y, a, long, wide, curl, tones)
    onto(c, s, ink)


def kite(x, y):
    x = np.abs(x)
    top = -106 + 19 * np.sin(np.clip(x / 46, 0, 1) * math.pi / 2) - 13 * np.clip((x - 44) / 32, 0, 1) ** 1.4
    q = np.clip((y + 100) / 212, 0, 1)
    wide = np.where(q < 0.26, 74 + 5 * np.sin(q / 0.26 * math.pi / 2), 79 * (1 - np.clip((q - 0.26) / 0.74, 0, 1) ** 1.8))
    return (y > top) & (x < wide) & (y < 112)


def cross(x, y, grow=0.0):
    """The opening: a cross whose arms widen to their ends, its middle at (0, -34)."""
    ax, ay = np.abs(x), y + 34
    up = (ax < 9 + np.abs(ay) * np.where(ay < 0, 0.13, 0.05) + grow) & (ay > -47 - grow) & (ay < 82 + grow)
    side = (np.abs(ay) < 9 + ax * 0.13 + grow) & (ax < 43 + grow)
    return up | side


def shield(i):
    c = Canvas()
    turn, glow, white = (0, 0, 0, .35, .7, 1, 1, 1, 1, 1, 1, 1, 1)[i], (0, 0, 0, 1, 2, 3, 4, 3, 5, 3, 2, 1, 1)[i], i == 8
    # Wings: three feathers at each side of the shoulders, and the crest.
    for side in (-1, 1):
        for a, long, wide in ((-24, 74, 12), (-41, 84, 13), (-58, 82, 12)):
            b = math.radians(a)
            feather(c, OX + side * 50, OY - 56, math.pi - b if side < 0 else b, long, wide, -10 * side, (SHADE if side > 0 else MIST, MIST if side > 0 else PEARL, WHITE))
            tip = (OX + side * (50 + math.cos(b) * long * 0.86), OY - 56 + math.sin(b) * long * 0.86)
            feather(c, *tip, (math.pi - b if side < 0 else b), long * 0.3, wide * 0.5, -3 * side, (BRONZE, GOLD, STRAW))
    feather(c, OX, OY - 92, -math.pi / 2, 62, 13, 0, (BRONZE, GOLD, STRAW))
    for side in (-1, 1):
        feather(c, OX + side * 9, OY - 90, -math.pi / 2 + side * 0.42, 42, 9, 4 * side, (BRONZE, GOLD, STRAW))
    body = kite(X, Y)
    c.put(grown(grown(body)), INK)
    inside = frame(c, body, 13, GOLDS)
    c.put(inside, INK)
    d = depth(inside, 14)
    c.put(d > 2, MIST)
    c.put((d > 2) & (X < Y * 0.18 + 6), PEARL)
    c.put((d > 2) & (d < 5) & (X < 0), WHITE)
    c.put((d > 6), INK)
    field = d > 8
    c.put(field, NAVY)
    c.put(field & (X < 0) & (Y > -34) | field & (X > 0) & (Y < -34), NIGHT)
    c.put(field & (X < 0) & (Y < -34), ROYAL)
    turnby = np.degrees(np.arctan2(Y + 34, X)) % 30
    c.put(field & (np.abs(turnby - 15) < 2.6) & (np.hypot(X, Y + 34) > 40), ROYAL)
    if glow > 1:
        c.put(field & (np.abs(turnby - 15) < 3.4 + glow * .6) & (np.hypot(X, Y + 34) > 34), AZURE if glow > 2 else ROYAL)
    # Rivets on the frame.
    for px, py in ((-66, -80), (66, -80), (-70, -30), (70, -30), (-55, 34), (55, 34), (-26, 78), (26, 78)):
        for r, tone in ((6.4, INK), (5, BRONZE), (3.6, STRAW), (1.8, WHITE)):
            c.dot(OX + px - (0.8 if r < 4 else 0), OY + py - (0.8 if r < 4 else 0), r + 1, lambda A, B: np.hypot(A - OX - px + (0.8 if r < 4 else 0), B - OY - py + (0.8 if r < 4 else 0)) < r, tone)
    # The cross: a golden frame, and in it shutters or the dawn.
    c.put(cross(X, Y, 10), INK)
    hole = frame(c, cross(X, Y, 8), 7, GOLDS)
    c.put(hole, INK)
    hole = depth(hole, 3) > 1
    if turn < 1:
        slat = (Y + 200) % 11
        c.put(hole, BRONZE if turn == 0 else (CORAL if turn < .5 else LIGHT))
        thick = 9.4 * (1 - turn)
        c.put(hole & (slat < thick), MIST)
        c.put(hole & (slat < min(5, thick * .6)), WHITE)
        c.put(hole & (slat >= thick) & (slat < thick + 1.6), NIGHT if turn == 0 else UMBER)
    else:
        q = np.hypot(X, (Y + 34) * 0.8)
        for reach, tone in ((999, CORAL), (56 + glow * 5, APRICOT), (38 + glow * 5, LIGHT), (24 + glow * 5, CREAM), (12 + glow * 5, WHITE)):
            c.put(hole & (q < reach), tone)
    if i in (1, 2):  # a shine that runs over it
        s = X + Y * 0.6 - (-46, 34)[i - 1]
        c.put(body & (s > 0) & (s < 13) & (depth(body, 4) > 2), WHITE)
        c.put(body & (s > 18) & (s < 23) & (depth(body, 4) > 2), CREAM)
    if white:
        e = depth(c.on, 9)
        c.put(e > 0, LIGHT); c.put(e > 3, CREAM); c.put((e > 6) & ~cross(X, Y, 9), CREAM); c.put(field, LIGHT); c.put(field & (np.abs(turnby - 15) < 5), CREAM); c.put(cross(X, Y, 7), WHITE)
        c.put(cross(X, Y, 10) & ~cross(X, Y, 7), APRICOT)
    if i > 9:
        c.on &= shards((i - 9) * 0.24, 25, 4)
    c.ink(INK if not white else APRICOT)
    return c


FLAT = 0.4


def half(near, i):
    c = Canvas()
    p = lambda a, r, z=0: (OX + math.cos(a) * r, OY + math.sin(a) * r * FLAT - z)
    span = [k / 60 * math.pi + (0 if near else math.pi) for k in range(61)]
    band = lambda r0, r1, z0, z1: [p(a, r0, z0) for a in span] + [p(a, r1, z1) for a in reversed(span)]
    if i == 0:
        c.poly(band(98, 94, 0, 0), STRAW)
        c.poly(band(97, 95.5, 0, 0), WHITE)
        for k in range(4):
            a = (k + .5) / 4 * math.pi + (0 if near else math.pi)
            c.poly([p(a - .05, 98), p(a, 118), p(a + .05, 98)], CREAM)
        c.ink(BRONZE)
        return c
    dark, mid, light, top = ((UMBER, BRONZE, GOLD, STRAW), (UMBER, BRONZE, GOLD, STRAW), (BRONZE, GOLD, STRAW, CREAM), (CORAL, APRICOT, LIGHT, WHITE), (UMBER, BRONZE, GOLD, STRAW), (UMBER, BRONZE, GOLD, STRAW), (UMBER, BRONZE, GOLD, STRAW))[i - 1]
    walls = (106, 106) if near else (86, 86)
    c.poly(band(*walls, -5, 6), dark)
    c.poly(band(*walls, 1, 6), mid)
    for k in range(9):
        a = k / 8 * math.pi + (0 if near else math.pi)
        if k in (0, 8):
            if near:
                continue
        big = k % 2 == 1
        w, long = (.15, 152 if near else 142) if big else (.1, 130)
        c.poly([p(a - w, 101), p(a, long), p(a + w, 101), p(a, 96)], INK)
        for z, tones in ((0, (dark, dark)), (6, (mid, top))):
            c.poly([p(a - w * .8, 102, z), p(a, long - 5, z), p(a, 100, z)], tones[1] if math.cos(a) < .4 else tones[0])
            c.poly([p(a + w * .8, 102, z), p(a, long - 5, z), p(a, 100, z)], tones[0] if math.cos(a) < .4 else tones[1])
    c.poly(band(106, 86, 6, 6), mid)
    c.poly(band(104, 88, 6, 6), light)
    c.poly(band(103, 98, 6, 6), top)
    c.poly(band(92, 90.5, 6, 6), mid)
    if i in (2, 4):
        for k in range(5):
            a = (k + .35) / 5 * math.pi + (0 if near else math.pi)
            c.poly([p(a, 104, 6), p(a + .17, 104, 6), p(a + .1, 88, 6), p(a - .07, 88, 6)], WHITE)
    if i > 4:
        c.on &= shards((i - 4) * 0.25, 17, 6 + near)
    c.ink(INK if i != 4 else BRONZE)
    return c


def rays(i):
    """Beams out of the cross: wide below, where they fall on the floor, and short above."""
    c, rng = Canvas(), random.Random(3)
    r = (52, 92, 128, 140, 134, 142)[i]
    for k in range(18):
        a = k / 18 * math.tau + .05 * (i % 2) + rng.uniform(-.05, .05)
        long = r * (1 if k % 3 == 0 else .72 if k % 3 == 1 else .56) * (1.1 if math.sin(a) > .2 else 1)
        w = .085 if k % 3 == 0 else .05
        q = lambda b, d: (OX + math.cos(b) * d, OY + math.sin(b) * d)
        for s, e, tone in ((1, 1, APRICOT), (.72, .95, LIGHT), (.36, .9, WHITE)):
            c.poly([q(a - w * .4 * s, 18), q(a - w * s, long * .8 * e), q(a, long * e), q(a + w * s, long * .8 * e), q(a + w * .4 * s, 18)], tone)
    c.ink(CORAL)
    return c


def curtain(i):
    """Blades of light on the ring, the ones at the back higher; seen from the front as a crown."""
    c, rng = Canvas(), random.Random(12)
    tall = (46, 118, 168, 172, 140, 84)[i]
    lift = (0, 0, 0, 14, 44, 92)[i]
    thin = (1, 1, 1, .8, .55, .32)[i]
    for k in sorted(range(17), key=lambda n: abs(n - 8), reverse=True):
        a = math.pi + k / 16 * math.pi
        x, y = OX + math.cos(a) * 98, OY + math.sin(a) * 98 * FLAT - lift
        h = tall * (.55 + .45 * abs(math.sin(a))) * (1 if k % 2 == 0 else .72) * rng.uniform(.88, 1.08)
        w = (9.5 if k % 2 == 0 else 6.5) * thin
        s = Canvas()
        for share, e, tone in ((1, 1, APRICOT if k % 2 else GOLD), (.7, .95, LIGHT), (.36, .9, WHITE)):
            s.poly([(x - w * share, y - 5), (x - w * share * .8, y - h * .72 * e), (x, y - h * e), (x + w * share * .8, y - h * .72 * e), (x + w * share, y - 5), (x, y)], tone)
        onto(c, s, BRONZE)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(5)
    r = (56, 88, 94, 102, 110, 117, 122)[i]
    for k in range(32):
        arm, mid = k % 8 == 0, k % 4 == 0
        a = k / 32 * math.tau + (0 if mid else rng.uniform(-.05, .05))
        start = r * (.2 if i < 2 else .5 + .07 * i)
        long = r * ((1.2 if arm else .86 if mid else rng.uniform(.34, .52)) - (.1 * i if mid else .04 * i))
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, a, long, (17, 17, 14, 11, 8, 6, 4)[i] * (1.2 if arm else .95 if mid else .7), 0, (CORAL, LIGHT, WHITE) if mid else (BRONZE, STRAW, WHITE) if k % 2 else (ROYAL, AZURE, WHITE))
    if i < 2:
        q = np.abs(X) ** 1.5 + np.abs(Y / .92) ** 1.5
        for share, tone in ((.86, APRICOT), (.72, LIGHT), (.54, WHITE)):
            c.put(q < (r * share) ** 1.5, tone)
    c.ink(INK if i > 1 else BRONZE)
    return c


def plume(i):
    c = Canvas()
    a = (.3, .9, 2.2, 2.8)[i]
    tongue(c, OX - math.cos(a) * 14, OY - math.sin(a) * 9, math.atan2(math.sin(a) * 9, math.cos(a) * 14), 30, 6, (5, -5, 5, -5)[i], (MIST, PEARL, WHITE))
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (14, 11, 8, 5)[i]
    for share, tone in ((1, APRICOT), (.7, LIGHT), (.42, WHITE)):
        c.put((np.abs(X) / (r * share)) ** .62 + (np.abs(Y) / (r * share)) ** .62 < 1, tone)
    c.ink(BRONZE)
    return c


def chip(i):
    c, a = Canvas(), i * 1.1 + .3
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r)
    dark, light = ((BRONZE, STRAW), (NAVY, AZURE), (MIST, WHITE), (GOLD, CREAM))[i]
    c.poly([p(0, 12), p(1.7, 6), p(3.1, 9), p(4.6, 7)], dark)
    c.poly([p(0, 10), p(3.1, 7), p(4.6, 6)], light)
    c.ink(INK)
    return c


def main():
    clips = {'shield': [(shield, i) for i in range(13)], 'back': [(half, 0, i) for i in range(8)], 'front': [(half, 1, i) for i in range(8)]}
    for name, maker, n in (('rays', rays, 6), ('curtain', curtain, 6), ('burst', burst, 7), ('plume', plume, 4), ('glint', glint, 4), ('chip', chip, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('dawn-shield', clips)


if __name__ == '__main__':
    main()
