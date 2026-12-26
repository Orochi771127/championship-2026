"""Bakes the wings of the sky-blade core dragon's special (MA28, move 280), that close to a gun sight, into the pixel part pack
`wing-sight`.

    python scripts/vfx/specials/bake_wing_sight.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wing              the left wing of steel blades, the pivot is the middle of the sight: is put together (2), stands open (1),
                    closes (3), closed (1), its blades alight (2), goes to pieces (3); 12
  sight             the ring in it with four marks that point inwards: is put together (2), turns (3), closes in (1), alight
                    (1), goes to pieces (2); 9
  core              the fire at its master's chest, in a claw of steel: is lit (2), full (2), fires (1); 5
  dash              a piece of the thin beam, 32 long, turned by 15 degrees a picture (12)
  beam              the thick beam, laid from discs, each layer over the whole length: its edge, fire, light, heart (4)
  burst             the blow: fire of the core, hollow (7)
  spark, plate      what flies (4 each)
"""
import math
import random

import numpy as np

from bake_root_hands import fling, over
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, clamp, disc, near_line, rgb, tongue

INK, NIGHT, SEA, TEAL, WAVE = rgb('0c1018', '0b2c40', '10485e', '1b6c84', '4aa8bc')
IRON, STEEL, SILVER, SHINE = rgb('444a60', '7c849c', 'b8c0d0', 'eef4fa')
CLAY, SAND, CREAM = rgb('a88c7c', 'd8c4b0', 'f6eadc')
EMBER, FIRE, ORANGE, AMBER, SUN, PALE, WHITE = rgb('8c2e10', 'd4541a', 'f8862a', 'ffb648', 'ffe07a', 'fff6cc', 'ffffff')
R = 92


def blade(c, x, y, a, long, wide, hot):
    """One feather of steel: dark half, light half, an edge of orange, a line of light on it."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: (x + ux * long * k - uy * wide * w, y + uy * long * k + ux * wide * w)
    up = -1 if ux * .8 - uy * .6 > -.1 else 1  # the side that looks to the upper left
    c.poly([p(0, -.7), p(.5, -1), p(.86, -.6), p(1.04, 0), p(.84, .7), p(.5, 1), p(0, .7)], INK)
    c.poly([p(0, -.55), p(.5, -.82), p(.84, -.48), p(1, 0), p(.82, .54), p(.5, .82), p(0, .55)], STEEL if not hot else AMBER)
    c.poly([p(0, .55 * up), p(.5, .82 * up), p(.82, .54 * up), p(1, 0), p(.3, .06 * up), p(0, .06 * up)], SILVER if not hot else SUN)
    c.poly([p(.2, .36 * up), p(.5, .58 * up), p(.76, .4 * up), p(.5, .3 * up)], SHINE if not hot else WHITE)
    c.poly([p(.62, -.75), p(.84, -.5), p(1, 0), p(.82, .54), p(.62, .72), p(.8, 0)], ORANGE if not hot else PALE)
    c.poly([p(.68, .5 * up), p(.84, .4 * up), p(1, 0), p(.84, 0)], AMBER if not hot else WHITE)


def wing(i):
    c = Canvas()
    shut = (0, 0, 0, .2, .52, .84, 1, 1, 1, 1, 1, 1)[i]
    hot = i in (7, 8)
    n = 60
    fi, turn, x, y, bone = math.radians(240 - 32 * shut), math.radians(8 + 136 * shut), OX + R * math.cos(math.radians(118)), OY + R * math.sin(math.radians(118)), []
    long = R * math.radians(144) * (.9 + .1 * shut)
    for j in range(n + 1):
        a = fi + turn * j / n
        bone.append((x, y, a))
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
    at = lambda k: bone[int(round(clamp(k) * n))]
    count = 10
    rows = []
    for k in range(count):
        q = .05 + .93 * k / (count - 1)
        px, py, a = at(q)
        lean = (1.05 - .3 * shut) - .62 * q  # the first lie back, the last stand up
        size = (44 + 48 * math.sin(math.pi * (.16 + .74 * q))) * (1 - .06 * shut)
        rows.append((px, py, a - lean, size))
    # The skin between the bone and the blades.
    outer = [(px + math.cos(b) * s * .6, py + math.sin(b) * s * .6) for px, py, b, s in rows]
    skin = [(px, py) for px, py, *_ in bone[2:]] + outer[::-1]
    for k in range(count):
        px, py, b, s = rows[k]
        blade(c, px + math.cos(b) * s * .3, py + math.sin(b) * s * .3, b, s * .74, 10.5, hot and (i == 7 or k % 2 == 0))
    c.poly(skin, CREAM if not hot else PALE)
    for k in range(count - 1):  # a shadow in each field of it, and a rib of teal
        (ax, ay, ab, as_), (bx, by, bb, bs) = rows[k], rows[k + 1]
        c.poly([(ax, ay), (ax + math.cos(ab) * as_ * .6, ay + math.sin(ab) * as_ * .6), ((outer[k][0] + outer[k + 1][0]) / 2, (outer[k][1] + outer[k + 1][1]) / 2), ((ax + bx) / 2, (ay + by) / 2)], SAND if not hot else SUN)
    for k, (px, py, b, s) in enumerate(rows):
        ex, ey = px + math.cos(b) * s * .66, py + math.sin(b) * s * .66
        near_line(c, px, py, ex, ey, 3.6, INK)
        near_line(c, px, py, ex, ey, 2.2, SEA)
        near_line(c, px - .8, py - .8, ex - .8, ey - .8, .9, WAVE)
    # The bone: plates of teal and steel, a gem of fire at each joint, a claw at its end.
    for j in range(n + 1):
        px, py, _ = bone[j]
        disc(c, px, py, 10.5 - 4 * j / n + 2, ((1, INK),))
    for share, tones in ((1, (NIGHT, IRON)), (.8, (SEA, STEEL)), (.5, (TEAL, SILVER)), (.2, (WAVE, SHINE))):
        for j in range(n + 1):
            px, py, _ = bone[j]
            w = 10.5 - 4 * j / n
            if j % 12 != 11:
                disc(c, px - (1 - share) * w * .4, py - (1 - share) * w * .5, w * share, ((1, tones[(j // 12) % 2]),))
    for j in range(5, n, 12):
        px, py, _ = bone[j]
        w = 7.4 - 2.4 * j / n
        disc(c, px, py, w + 1.6, ((1, INK),))
        disc(c, px, py, w, ((1, FIRE), (.8, ORANGE), (.5, SUN if not hot else WHITE)))
        disc(c, px - w * .3, py - w * .3, w * .3, ((1, WHITE),))
    px, py, a = bone[-1]
    s = Canvas()
    s.poly([(px + math.cos(a + 1.9) * 9, py + math.sin(a + 1.9) * 9), (px + math.cos(a) * 26, py + math.sin(a) * 26), (px + math.cos(a - 1.9) * 9, py + math.sin(a - 1.9) * 9)], ORANGE)
    s.poly([(px + math.cos(a - 1.9) * 9, py + math.sin(a - 1.9) * 9), (px + math.cos(a) * 26, py + math.sin(a) * 26), (px, py)], SUN)
    over(c, s, INK)
    c.ink(INK)
    if i < 2:
        c.on &= shards((.62, .3)[i], 24, 5)
        c.ink(INK)
    return fling(c, (.18, .48, .8)[i - 9], 26, 6, (OX - 90, OY - 10), 50, 80, 430) if i > 8 else c


def sight(i):
    c = Canvas()
    r, turn, hot = (70, 70, 70, 70, 70, 58, 58, 58, 60)[i], (0, .1, .2, .46, .72, .785, .785, .785, .785)[i], i in (5, 6)
    a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, YY - OY)
    q = ((a - turn) / math.tau * 4) % 1
    body = (np.abs(d - r) < 5) & (np.abs(q - .5) < .39)
    c.put(body, FIRE if not hot else ORANGE)
    c.put(body & (d > r - 2.6) & (d < r + 3.6), ORANGE if not hot else SUN)
    c.put(body & (np.abs(d - r) < 1.6) & ((XX - OX) + (YY - OY) < 60), SUN if not hot else WHITE)
    fine = ((a - turn) / math.tau * 48) % 1  # its scale
    c.put((d > r + 6) & (d < r + 12) & (np.abs(fine - .5) < .2) & (np.abs(q - .5) < .3), AMBER if not hot else PALE)
    for k in range(4):  # the marks
        b = turn + k * math.pi / 2
        p = lambda f, w: (OX + math.cos(b) * f - math.sin(b) * w, OY + math.sin(b) * f + math.cos(b) * w)
        tip = r - 28 if i < 5 else r - 22
        c.poly([p(tip, 0), p(r - 4, -11), p(r + 13, -7), p(r + 13, 7), p(r - 4, 11)], STEEL if not hot else AMBER)
        c.poly([p(tip, 0), p(r - 4, -11), p(r + 13, -7), p(r + 13, 0)], SHINE if not hot else WHITE)
        c.poly([p(tip + 9, 0), p(r - 2, -5), p(r + 6, 0), p(r - 2, 5)], ORANGE if not hot else SUN)
    c.ink(INK)
    if i < 2 or i > 6:
        c.on &= shards((.6, .3, 0, 0, 0, 0, 0, .34, .68)[i], 14, 4)
        c.ink(INK)
    return c


def core(i):
    c = Canvas()
    r = (8, 13, 19, 20, 27)[i]
    for k in range(9):
        a = k / 9 * math.tau + i * .35
        tongue(c, OX + math.cos(a) * r * .6, OY + math.sin(a) * r * .6, a, r * (1.3 if (k + i) % 2 else .95), r * .4, r * .4, (FIRE, ORANGE, SUN))
    disc(c, OX, OY, r, ((1, FIRE), (.88, ORANGE), (.7, SUN), (.5, PALE), (.3, WHITE)))
    if 0 < i < 4:  # three claws of steel round it
        for k in range(3):
            a = -math.pi / 2 + k / 3 * math.tau
            p = lambda f, w: (OX + math.cos(a + w) * f, OY + math.sin(a + w) * f)
            s = Canvas()
            s.poly([p(r * 1.5, -.42), p(r * 1.9, 0), p(r * 1.5, .42), p(r * .8, .12), p(r * .74, -.1)], STEEL)
            s.poly([p(r * 1.5, -.42), p(r * 1.9, 0), p(r * .74, -.1)], SHINE)
            over(c, s, INK)
    c.ink(INK)
    return c


def dash(i):
    c, a = Canvas(), math.radians(i * 15)
    x, y = math.cos(a) * 16, math.sin(a) * 16
    for w, tone in ((5, INK), (3.8, ORANGE), (2.4, SUN), (1.2, WHITE)):
        near_line(c, OX - x, OY - y, OX + x, OY + y, w, tone)
    return c


def beam(i):
    c = Canvas()
    r, tone = ((34, INK), (31.6, FIRE), (24, AMBER), (15, PALE))[i]
    disc(c, OX, OY, r, ((1, tone),))
    if i == 1:
        disc(c, OX, OY, 29, ((1, ORANGE),))
    if i == 2:
        disc(c, OX, OY, 21, ((1, SUN),))
    if i == 3:
        disc(c, OX, OY, 12.4, ((1, WHITE),))
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (56, 94, 106, 116, 123, 128, 131)[i]
    for row in (0, 1):
        for k in range(14):
            a = (k + .5 * row) / 14 * math.tau + rng.uniform(-.1, .1)
            start = r * (.1 if i < 2 else .5 + .06 * i)
            long = (r * rng.uniform(.75, 1.25) - start * .5) * (.62 if row else .92) * (1 if i < 3 else 1 - .13 * (i - 2))
            wide = (19, 22, 18, 13, 10, 6.6, 4)[i] * (.74 if row else 1)
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, long, wide, long * rng.choice((-.2, .2)), (ORANGE, SUN, WHITE) if row else (EMBER, FIRE, AMBER))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((.78, ORANGE), (.66, AMBER), (.52, SUN), (.38, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .9) < r * share * (1 + .06 * np.sin(a * 9 + i) + .04 * np.sin(a * 14)), tone)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (13, 10.6, 8, 5.4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, FIRE), (.76, AMBER), (.44, WHITE)):
        c.put(np.sqrt(x / (r * share)) + np.sqrt(y / (r * share)) < 1.14, tone)
        c.put(np.hypot(x, y) < r * .44 * share, tone)
    c.ink(INK)
    return c


def plate(i):
    c, a = Canvas(), i * .8 + .3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    w = (6, 4, 6, 3)[i]
    c.poly([p(-13, 0), p(-3, -w), p(15, -1), p(4, w), p(-9, w * .7)], STEEL if i % 2 else SEA)
    c.poly([p(-13, 0), p(-3, -w), p(15, -1), p(0, 0)], SHINE if i % 2 else WAVE)
    c.poly([p(6, -w * .4), p(15, -1), p(6, w * .6)], ORANGE)
    c.ink(INK)
    return c


def main():
    counts = {'wing': (wing, 12), 'sight': (sight, 9), 'core': (core, 5), 'dash': (dash, 12), 'beam': (beam, 4), 'burst': (burst, 7), 'spark': (spark, 4), 'plate': (plate, 4)}
    bake('wing-sight', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
