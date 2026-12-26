"""Bakes the golden needle of the sharp-beaked dawn falcon's special (MA53, move 253) into the pixel part pack `sky-needle`.

    python scripts/vfx/specials/bake_sky_needle.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  needle            a giant golden needle with a tip of beak horn and two feathers at its eye, turned from straight up (first) to
                    straight down by 15 degrees a picture (13); the pivot is its middle, the eye 86 behind that
  thrust            the needle as it runs along a stitch, light behind it (2)
  stitch            a thread of dawn light from (-128, -18) to (128, 18): grows (3), is whole (2), tight (1), bursts (3); 9
  strand            a short piece of that thread, turned by 15 degrees a picture (12)
  burst             the blow: feathers and gold, hollow (7)
  feather, spark    a feather that turns over, a star of gold (5 and 4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NIGHT, PETROL, TEAL, LAGOON = rgb('14222e', '123a48', '17606a', '2a8a8c', '7cc8bc')
RUST, EMBER, ORANGE, APRICOT, CREAM, WHITE = rgb('8a3a18', 'd05a1c', 'fb8a2c', 'ffbe78', 'fff0d2', 'ffffff')
UMBER, BRASS, GOLD, SUN, PALE = rgb('7c4a14', 'c4861c', 'f6bc34', 'ffe07c', 'fff8d0')
SLATE, STONE, ASH = rgb('40464e', '6c727a', 'a4a8ac')
METAL, HORN = (UMBER, BRASS, GOLD, SUN, PALE), (INK, SLATE, STONE, ASH, CREAM)
PLUMES = ((NIGHT, PETROL, TEAL, LAGOON), (RUST, EMBER, ORANGE, APRICOT), (EMBER, APRICOT, CREAM, WHITE))
LONG, SLOPE = 204, math.atan2(36, 256)


def plume(c, x, y, a, long, wide, tones, curl=0.0):
    """A feather with its quill and a notch or two."""
    tongue(c, x, y, a, long, wide + 1.8, curl, (INK,))
    tongue(c, x, y, a, long, wide, curl, (tones[1],))
    ux, uy = math.cos(a), math.sin(a)
    side = -1 if ux > 0 else 1
    tongue(c, x - uy * wide * .3 * side, y + ux * wide * .3 * side, a, long * .9, wide * .56, curl, (tones[2],))
    tongue(c, x - uy * wide * .42 * side, y + ux * wide * .42 * side, a, long * .7, wide * .24, curl, (tones[3],))
    for k in range(7):
        q = k / 6 * .84
        near_line(c, x + ux * long * q - uy * curl * q * q, y + uy * long * q + ux * curl * q * q, x + ux * long * (q + .1) - uy * curl * (q + .1) ** 2, y + uy * long * (q + .1) + ux * curl * (q + .1) ** 2, .8, tones[0])


def needle(a, fast=None):
    """`a`: the way of its tip on the screen, in radians."""
    s = Scene(INK, 0)
    d = np.array((math.cos(a), -math.sin(a), 0))
    n = np.array((-d[1], d[0], 0))
    n = n if n[1] > 0 else -n
    at = lambda k, w=0, z=0: d * k + n * w + np.array((0, 0, z))
    tip, end = LONG / 2, -LONG / 2
    s.limb([at(end + 42), at(end + 90), at(tip - 56)], (8, 8.2, 5), 1, METAL)
    s.limb([at(tip - 56), at(tip - 24), at(tip)], (5.2, 3.2, 1.1), 2, HORN)
    s.limb([at(tip - 60), at(tip - 55)], (6.6, 6.6), 3, METAL)
    for k in (48, 56, 64):
        s.limb([at(end + k), at(end + k + 2)], (9.8, 9.8), 4 + k, (NIGHT, NIGHT, PETROL, TEAL, LAGOON) if k == 56 else METAL)
    # The eye: a long loop, open to the light.
    loop = [at(end + 26 - math.cos(q) * 24, math.sin(q) * 9.4) for q in np.linspace(0, math.tau, 40)]
    s.limb(loop, [4.4] * 40, 5, METAL)
    c = s.canvas()
    plumes = Canvas()
    x, y = s.flat(at(end + 46))
    for b, wide, long, tones in ((1, 8.5, 58, PLUMES[0]), (-1, 8.5, 58, PLUMES[1]), (1, 6, 38, PLUMES[2])):
        plume(plumes, x + n[0] * b * 7, y - n[1] * b * 7, a + math.pi + b * (.5 if long > 40 else .95) * (1 if n[1] * math.cos(a) >= 0 else -1), long, wide, tones, 0)
    under = plumes.on & ~c.on
    c.rgb[under], c.on[under] = plumes.rgb[under], True
    if fast is not None:  # light that stays behind as it runs
        back, rng = Canvas(), random.Random(fast)
        for k in range(6):
            w, start = (k - 2.5) * 9, rng.uniform(-30, 40)
            tongue(back, *s.flat(at(start, w)), a + math.pi, rng.uniform(90, 128), 4.4 - abs(k - 2.5) * .7, 0, (EMBER, APRICOT, WHITE) if k % 2 else (BRASS, SUN, WHITE))
        for b in (-1, 1):  # the air parts before its tip
            tongue(back, *s.flat(at(tip + 12, b * 3)), a + math.pi + b * .42, 74, 6, b * 8, (EMBER, SUN, WHITE))
        back.ink(INK)
        take = back.on & ~c.on
        c.rgb[take], c.on[take] = back.rgb[take], True
    return c


def turned(i):
    return needle(math.radians(-90 + 15 * i))


def thrust(i):
    return needle(SLOPE, i)


def thread(c, x0, y0, x1, y1, phase=0.0, wide=5.0, hot=False):
    """Two plies of light round each other, orange and cream, with a glint of teal."""
    long, ux, uy = math.hypot(x1 - x0, y1 - y0), 0, 0
    ux, uy = (x1 - x0) / long, (y1 - y0) / long
    k, w = (XX - x0) * ux + (YY - y0) * uy, -(XX - x0) * uy + (YY - y0) * ux
    on = (k >= 0) & (k <= long) & (np.abs(w) <= wide + .8 * np.sin(k * .5 + phase))
    turn = ((k + w * 1.7) / 15 + phase) % 1
    c.put(on, ORANGE if not hot else SUN)
    c.put(on & (turn < .5), CREAM if not hot else WHITE)
    c.put(on & (turn > .9), EMBER if not hot else APRICOT)
    c.put(on & (turn > .5) & (turn < .62), TEAL if not hot else WHITE)
    c.put(on & (w > wide * .45) & (turn >= .62) & (turn < .9), EMBER if not hot else GOLD)


def cross(c, x, y, r, tones=(BRASS, SUN, WHITE)):
    """A star with four points: where the needle went through the air."""
    for share, tone in zip((1, .7, .4), tones):
        c.put(np.sqrt(np.abs(XX - x)) + np.sqrt(np.abs(YY - y)) < math.sqrt(r * share), tone)


def stitch(i):
    c = Canvas()
    x0, y0, x1, y1 = OX - 128, OY - 18, OX + 128, OY + 18
    k = (.3, .55, .8, 1, 1, 1, 1, 1, 1)[i]
    at = lambda q: (x0 + (x1 - x0) * q, y0 + (y1 - y0) * q)
    if i < 6:
        thread(c, x0, y0, *at(k), (0, 0, 0, 0, .5, .2)[i], (5, 5, 5, 5, 5, 3.6)[i], i == 5)
        c.ink(INK)
        cross(c, x0, y0, 24)
        if k == 1:
            cross(c, x1, y1, 24)
        c.ink(INK)
        return c
    rng, gone = random.Random(6), i - 6
    for j in range(9):  # it bursts: short ends that curl away
        q = (j + .5) / 9
        x, y = at(q)
        off, a = rng.uniform(-1, 1) * (10 + 16 * gone), SLOPE + rng.uniform(-.5, .5) * (1 + gone)
        long, w = (22, 16, 9)[gone] * rng.uniform(.7, 1.2), (5, 4, 2.6)[gone]
        thread(c, x - math.cos(a) * long / 2, y + off - math.sin(a) * long / 2, x + math.cos(a) * long / 2, y + off + math.sin(a) * long / 2, j * .3, w, gone == 0)
    c.ink(INK)
    return c


def strand(i):
    c, a = Canvas(), math.radians(i * 15)
    thread(c, OX - math.cos(a) * 17, OY - math.sin(a) * 17, OX + math.cos(a) * 17, OY + math.sin(a) * 17)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(3)
    r = (54, 88, 100, 110, 118, 124, 128)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.05, .05)
        start, wide = r * (.2 if i < 2 else .5 + .078 * i), (15, 17, 14, 11, 8, 5.4, 3.6)[i]
        if k % 3 == 2:
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, r * (.62 if i < 5 else .4), wide * .62, 0, (BRASS, SUN, WHITE))
        else:
            plume(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, r * (.8 if k % 3 else .68) * rng.uniform(.9, 1.1) * (1 if i < 5 else .66), wide * .8, PLUMES[k % 3], 8)
    if i < 2:
        for share, tone in ((1.9, ORANGE), (1.5, SUN), (1, WHITE)):
            cross(c, OX, OY, r * share, (tone,))
        for share, tone in ((.62, ORANGE), (.5, SUN), (.36, WHITE)):
            c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def feather(i):
    c = Canvas()
    a = (-2.5, -1.7, -.6, .4, 1.3)[i]
    plume(c, OX - math.cos(a) * 17, OY - math.sin(a) * 17, a, 36, (8, 6, 3.6, 6.4, 8)[i], PLUMES[(0, 1, 2, 1, 0)[i]], (6, -6, 5, -5, 6)[i])
    c.ink(INK)
    return c


def spark(i):
    c = Canvas()
    cross(c, OX, OY, (30, 22, 15, 9)[i])
    c.ink(INK)
    return c


def main():
    counts = {'needle': (turned, 13), 'thrust': (thrust, 2), 'stitch': (stitch, 9), 'strand': (strand, 12), 'burst': (burst, 7), 'feather': (feather, 5), 'spark': (spark, 4)}
    bake('sky-needle', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
