"""Bakes the two crossing gashes of the frost-fur dragon's special (GR08, move 77) into the pixel part pack `frostfire-cross`.

    python scripts/vfx/specials/bake_frostfire_cross.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  rime              ice flowers on the floor: grow (3), stand (1), melt (2); 6
  ice               a claw stroke as high as a house that stands in the air as solid crystal, from the upper right to the lower
                    left, with a thinner one on each side: torn open (3), a glint runs down it (3), lit through (1), breaks (5); 12
  fire              the same stroke the other way, of living fire, violet outside and orange within: torn open (3), burns (4),
                    lit through (1), goes out (4); 12
  slit              the two strokes as a flash of light before the foe, thin after two pictures (5)
  burst             ice splinters and flames thrown out by turns, hollow after two pictures (7)
  steam             a cloud that swells and thins out (6)
  splinter, flame   (4 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, PLUM, GRAPE, VIOLET, LILAC = rgb('1a1028', '43205c', '6c2f8e', '9a4fd0', 'cf9af2')
DEEP, STEEL, AQUA, FROST, WHITE = rgb('23527e', '4a92bc', '8bd0e4', 'cdf2f6', 'ffffff')
RED, ORANGE, AMBER, YOLK, CREAM = rgb('c23a2a', 'f5742a', 'ffac3c', 'ffe07a', 'f7ead6')
FOG, MIST, CLOUD = rgb('8d86a8', 'bdb6d2', 'e6e2f0')
TURN = math.radians(124)  # the way the ice stroke runs on the screen; the fire runs the other way
LONG = 168


def line(turn, side=0.0, share=1.0, bow=24.0):
    """A bent stroke: k from -1 (its upper end) to 1 -> the point, and the way it runs there."""
    ux, uy = math.cos(turn), math.sin(turn)
    def at(k):
        u, v = k * LONG * share, side + bow * (1 - k * k) - bow * .6
        slope = -2 * bow * k / (LONG * share)
        a = turn + math.atan(slope)
        return OX + u * ux - v * uy, OY + u * uy + v * ux, a
    return at


def gem(c, x, y, a, long, wide, lit=False):
    p = lambda k, w: (x + math.cos(a) * long * k - math.sin(a) * wide * w, y + math.sin(a) * long * k + math.cos(a) * wide * w)
    s = 1 if math.sin(a) * .58 - math.cos(a) * .8 > 0 else -1  # the side the light is on
    c.poly([p(0, -1.2), p(.62, -1.3), p(1.08, 0), p(.62, 1.3), p(0, 1.2)], INK)
    c.poly([p(0, -.85), p(.6, -1), p(1, 0), p(.6, 1), p(0, .85)], AQUA if lit else STEEL)
    c.poly([p(0, s * .85), p(.6, s), p(1, 0), p(.56, s * .1), p(0, s * .1)], WHITE if lit else FROST)
    c.poly([p(0, s * .1), p(.56, s * .1), p(1, 0), p(.56, -s * .45), p(0, -s * .4)], FROST if lit else AQUA)


def ice(i):
    c, rng = Canvas(), random.Random(5)
    reach, lit = (-.3, .45, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)[i], i == 6
    glint = (9, 9, 9, -.55, 0, .55)[i] if i < 6 else 9
    for side, share, wide, n in ((-50, .56, 11, 7), (50, .56, 11, 7), (0, 1, 27, 12)):
        at = line(TURN, side, share)
        thick = lambda k: wide * max(0, 1 - k * k) ** .62
        # Crystals along its back, leaning the way it was torn.
        for k in range(n + 2):
            u = -.86 + 1.72 * k / (n + 1)
            if u > reach:
                continue
            x, y, a = at(u)
            for s in (-1, 1):
                if side and s * side < 0:
                    continue
                q = rng.uniform(.75, 1.25)
                gem(c, x - math.sin(a) * s * thick(u) * .5, y + math.cos(a) * s * thick(u) * .5, a + s * rng.uniform(.62, .95), (54 if not side else 26) * q * (1 - .45 * abs(u)), (10 if not side else 6) * q, lit)
        # The body: blocks of ice with a light edge, a clear middle and a dark edge.
        cuts = [-1 + 2 * k / n + (rng.uniform(-.045, .045) if 0 < k < n else 0) for k in range(n + 1)]
        cuts = [k for k in cuts if k <= reach] + ([reach] if reach < 1 else [])
        edge = lambda k, w: (lambda p: (p[0] - math.sin(p[2]) * thick(k) * w, p[1] + math.cos(p[2]) * thick(k) * w))(at(k))
        c.poly([edge(k, -1.16) for k in cuts] + [edge(k, 1.16) for k in cuts[::-1]], INK)
        for j, (a, b) in enumerate(zip(cuts, cuts[1:])):
            m = (a + b) / 2
            shine = abs(m - glint) < .2 or lit
            tones = (WHITE, FROST, AQUA, STEEL) if shine else (FROST, AQUA, STEEL, DEEP)
            mid = -.18 + (.24 if j % 2 else -.1)
            c.poly([edge(a, -1), edge(b, -1), edge(b, 1), edge(a, 1)], tones[2])
            c.poly([edge(a, -1), edge(b, -1), edge(b, mid), edge(m, mid + .2), edge(a, mid - .16)], tones[1])
            c.poly([edge(a, .42), edge(m, .3), edge(b, .5), edge(b, 1), edge(a, 1)], tones[3])
            c.poly([edge(a, -.94), edge(b, -.94), edge(m, -.5)], tones[0])
            if not side and j % 3 == 1:
                x0, y0 = edge(a, .1)
                x1, y1 = edge(b, .34)
                near_line(c, x0, y0, x1, y1, 1.1, WHITE)
    if i > 6:
        c.on &= shards((i - 6) * .185, 25, 8)
    c.ink(INK)
    return c


def fire(i):
    c = Canvas()
    reach, lit = (-.3, .45, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)[i], i == 7
    left = (1, 1, 1, 1, 1, 1, 1, 1, .8, .58, .36, .18)[i]
    strokes = ((-50, .56, 12, 8), (50, .56, 12, 8), (0, 1, 27, 17))
    # From the outside in: a coat of violet flames, orange ones over it, then the glowing heart.
    for coat, (size, tones) in enumerate(((1, (PLUM, GRAPE, VIOLET)), (.72, (RED, ORANGE, AMBER)))):
        for side, share, wide, n in strokes:
            at = line(math.pi - TURN, side, share, -24.0)
            rng = random.Random(i * 7 + coat + int(side))
            for k in range(n * 2):
                u = -.94 + 1.88 * (k // 2) / (n - 1)
                if u > reach:
                    continue
                x, y, a = at(u)
                w = wide * max(0, 1 - u * u) ** .5 * left
                s = 1 if k % 2 else -1
                lick = a + math.pi + s * rng.uniform(.5, 1.0)  # they lie back along the stroke and lick upwards
                lick += .7 * math.sin(-math.pi / 2 - lick)
                x, y = x - math.sin(a) * s * w * .24, y + math.cos(a) * s * w * .24
                tongue(c, x, y, lick, (w * 3.1 + 10) * size * rng.uniform(.8, 1.2), (w * .5 + 3) * size, rng.uniform(-9, 9) * size, (LILAC, YOLK, WHITE) if lit and coat else (VIOLET, LILAC, WHITE) if lit else tones)
        if coat == 0:
            c.ink(INK)
    for side, share, wide, n in strokes:
        at = line(math.pi - TURN, side, share, -24.0)
        for r, tone in ((.52, ORANGE), (.4, AMBER), (.27, YOLK), (.13, WHITE)):
            for k in range(170):
                u = -.96 + 1.92 * k / 169
                if u > reach or i > 7 and math.sin(k * .26 + i) > left * 1.8 - .7:
                    continue
                x, y, a = at(u)
                w = wide * (1.25 if lit else 1) * max(0, 1 - u * u) ** .6 * r * left * (1 + .26 * math.sin(k * .2 - i * 1.57) + .12 * math.sin(k * .47 + i * 2.1))
                if w > .5:
                    c.dot(x, y, w + 1, lambda X, Y: np.hypot(X - x, Y - y) <= w, tone)
    c.ink(INK)
    return c


def slit(i):
    c = Canvas()
    wide = (11, 13, 7, 4, 1.8)[i]
    for turn, bow, tones in ((TURN, 24.0, (STEEL, FROST, WHITE)), (math.pi - TURN, -24.0, (VIOLET, AMBER, WHITE))):
        at = line(turn, 0, (.62, .86, .9, .94, .97)[i], bow)
        for r, tone in zip((1, .66, .34), tones):
            for k in range(90):
                u = -1 + 2 * k / 89
                if i > 1 and abs(math.sin(k * .21 + i)) < .2 * (i - 1):
                    continue
                x, y, a = at(u)
                w = wide * r * max(0, 1 - u * u)
                if w > .4:
                    c.dot(x, y, w + 1, lambda X, Y: np.hypot(X - x, Y - y) <= w, tone)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(17)
    r = (56, 84, 90, 98, 106, 113, 118)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.1, .1)
        start, long = r * (.24 if i < 2 else .54 + .06 * i), r * rng.uniform(.62, 1) * (1 if i < 4 else .62)
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .92
        if k % 2:
            gem(c, x, y, a, long * .9, (11, 12, 11, 9, 6.5, 4.4, 2.6)[i])
        else:
            tongue(c, x, y, a, long, (17, 18, 15, 12, 9, 6, 3.6)[i], 8 * (1 if k % 4 else -1), (GRAPE, ORANGE, YOLK) if i < 5 else (PLUM, VIOLET, ORANGE))
    if i < 2:
        for s, tone in ((.8, LILAC), (.64, FROST), (.46, WHITE)):
            c.poly([(OX + math.cos(k / 16 * math.tau) * r * s * (1 if k % 2 else .76), OY + math.sin(k / 16 * math.tau) * r * s * .92 * (1 if k % 2 else .76)) for k in range(16)], tone)
    c.ink(INK)
    return c


def steam(i):
    c, rng = Canvas(), random.Random(23)
    balls = [(rng.uniform(0, math.tau), math.sqrt(rng.random()), rng.uniform(.7, 1.15)) for _ in range(12)]
    r, size = (14, 22, 29, 34, 38, 41)[i], (13, 17, 18, 15, 10, 5)[i]
    for share, off, tone in ((1, 0, FOG), (.82, 2, MIST), (.56, 5, CLOUD), (.26, 7, WHITE)):
        for a, far, big in balls:
            x, y, w = OX + math.cos(a) * r * far, OY + math.sin(a) * r * far * .75, size * big
            c.dot(x - off * .6, y - off, w + 1, lambda X, Y: np.hypot(X - x + off * .6, Y - y + off) < w * share, tone)
    c.ink(GRAPE)
    return c


def rime(i):
    c, rng = Canvas(), random.Random(31)
    grow = (.4, .75, 1, 1, .8, .45)[i]
    rows = sorted(((k / 15 * math.tau + rng.uniform(-.1, .1), rng.uniform(.5, 1)) for k in range(16)), key=lambda q: math.sin(q[0]))
    for a, far in rows:
        x, y = OX + math.cos(a) * 74 * far, OY + math.sin(a) * 26 * far
        for k in (-1, 1, 0):
            gem(c, x, y, -math.pi / 2 + math.cos(a) * .5 + k * .6, (30 - 10 * abs(k)) * grow * rng.uniform(.8, 1.15), 6.4 * grow + 1)
    c.ink(INK)
    return c


def splinter(i):
    c, a = Canvas(), i * math.pi / 4 + .4
    gem(c, OX - math.cos(a) * 14, OY - math.sin(a) * 14, a, 30, 6.4)
    return c


def flame(i):
    c = Canvas()
    tongue(c, OX, OY + 15, -math.pi / 2, (24, 35, 39, 31, 19)[i], (9, 12, 11, 8, 4.6)[i], (7, -7, 9, -9, 7)[i], (GRAPE, VIOLET, LILAC) if i > 3 else (GRAPE, ORANGE, YOLK))
    c.ink(INK)
    return c


def main():
    counts = {'rime': (rime, 6), 'ice': (ice, 12), 'fire': (fire, 12), 'slit': (slit, 5), 'burst': (burst, 7), 'steam': (steam, 6), 'splinter': (splinter, 4), 'flame': (flame, 5)}
    bake('frostfire-cross', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
