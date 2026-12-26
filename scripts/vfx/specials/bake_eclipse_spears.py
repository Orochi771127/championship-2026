"""Bakes the eclipse of the black-red raven's special (AW44, move 428) into the pixel part pack `eclipse-spears`.

    python scripts/vfx/specials/bake_eclipse_spears.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  sun               a sun with petals, like the gem on its breast; the pivot is its middle, 112 over the floor: comes up behind the
                    edge of the floor (2), stands (2), a black disc slides over it (3), covered to a golden rim (2), its light
                    breaks out (1), to pieces (3); 13
  spear             a black feather with a red point that points from -90 to 90 degrees: dark (13), glowing (13)
  burst             the blow: golden light, black feathers and red splinters, hollow (7)
  shade             the long shadow on the floor: comes (2), stands (1), goes out (2); 5
  plume, spark      a loose feather that sails down (4), and sparks (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, PITCH, COAL, SLATE, ASH = rgb('120a14', '231a28', '3a2e40', '55465a', '7c6a80')
WINE, CRIMSON, RED, CORAL = rgb('5c0c1a', 'a41a28', 'e6303a', 'ff7c6c')
UMBER, BRASS, HONEY, GOLD, SUN, PALE, WHITE = rgb('7a3a0c', 'b8681a', 'e8942c', 'fcbc3c', 'ffdc6c', 'fff4b8', 'ffffff')
R = 78  # the disc


def lay(c, part, ink=INK):
    """One solid thing over all before it, with its own dark line."""
    c.put(grown(part.on), ink)
    c.put(part.on, ink)
    c.rgb[part.on] = part.rgb[part.on]


def petal(c, x, y, a, r0, r1, half, tones):
    """A petal of the sun's crown, light on its upper left side."""
    s = Canvas()
    nx, ny = -math.sin(a), math.cos(a)
    lit = 1 if nx * -.6 + ny * -.8 > 0 else -1
    p = lambda k, w: (x + math.cos(a) * (r0 + (r1 - r0) * k) + nx * half * w, y + math.sin(a) * (r0 + (r1 - r0) * k) + ny * half * w)
    for side in (-lit, lit):
        s.poly([p(0, 0), p(0, .8 * side), p(.4, side), p(.76, .55 * side), p(1, 0)], tones[1 if side == lit else 0])
    s.poly([p(.05, .2 * lit), p(.05, .6 * lit), p(.4, .76 * lit), p(.8, .2 * lit), p(.4, .3 * lit)], tones[2])
    lay(c, s)


def orb(c, x, y, r, tones):
    s = Canvas()
    X, Y = (XX - x) / r, (YY - y) / r
    q = X * X + Y * Y
    lit = -.5 * X - .62 * Y + .6 * np.sqrt(np.maximum(1 - q, 0))
    s.put(q < 1, tones[0])
    for lim, tone in zip((-.2, .2, .56, .86), tones[1:]):
        s.put((q < 1) & (lit > lim), tone)
    lay(c, s)


#        how deep it still stands, how far the black disc is away, how long its petals are
STATE = ((88, None, .8), (40, None, .92), (0, None, 1), (0, None, 1.08), (0, 1.16, 1), (0, .66, .8), (0, .24, .6), (0, 0, .42), (0, 0, .5), (0, None, 1.3), (0, None, 1.2), (0, None, 1.15), (0, None, 1.1))


def sun(i):
    c = Canvas()
    deep, away, long = STATE[i]
    x, y, bright = OX, OY + deep, i == 9
    dark = away is not None and away < .3
    for k in range(20):
        a = k / 20 * math.tau + (.08 if i in (3, 8) else 0)
        big = k % 2 == 0
        tones = (UMBER, BRASS, HONEY) if dark and not big else (BRASS, HONEY, GOLD) if dark or not big and not bright else (HONEY, GOLD, SUN) if not bright else (GOLD, SUN, WHITE)
        petal(c, x, y, a, R - 8, R + (46 if big else 28) * long, 11 if big else 9, tones)
    s = Canvas()
    s.dot(x, y, R + 2, lambda X, Y: np.hypot(X - x, Y - y) < R, HONEY if not bright else SUN)
    s.dot(x, y, R + 2, lambda X, Y: (np.hypot(X - x, Y - y) < R) & (X - x + (Y - y) * 1.2 < 20), GOLD if not bright else PALE)
    s.dot(x, y, R + 2, lambda X, Y: np.hypot(X - x, Y - y) < R - 8, BRASS)
    lay(c, s)
    orb(c, x, y, R - 11, (CRIMSON, RED, HONEY, GOLD, SUN) if not bright else (GOLD, SUN, PALE, WHITE, WHITE))
    if not bright and (away is None or away > .5):  # it is a polished gem: two bands of light across it
        d, k = np.hypot(XX - x, YY - y), XX - x + (YY - y) * .9
        c.put((d < R - 17) & (k > -62) & (k < -44), PALE)
        c.put((d < R - 17) & (k > -36) & (k < -30), PALE)
        c.put((np.abs(d - (R - 19)) < 1.4) & (k > 34), CORAL)
    if away is not None:  # the black disc comes from the upper right
        mx, my, r = x + away * R * 1.4, y - away * R * .9, R - 5.5
        s = Canvas()
        on = np.hypot(XX - mx, YY - my) < r
        s.put(on, PITCH)
        X, Y = (XX - mx) / r, (YY - my) / r
        q = np.hypot(X, Y)
        vane = (np.arctan2(Y, X) / math.tau * 13 + .9 * q) % 1  # black feathers that lie round its middle
        s.put(on & (q > .18) & (vane < .5) & (vane > .5 - .42 * np.sin(np.clip(q, 0, 1) * math.pi) ** .5), COAL)
        s.put(on & (q > .22) & (np.abs(vane - .5) < .035 / np.maximum(q, .1)), SLATE)
        s.put(on & (q > .84) & (X + Y < -.2), SLATE)
        s.put(on & (q > .92) & (X + Y < -.5), ASH)
        hold = np.hypot(XX - x, YY - y) < R + 1
        s.on &= hold if away < .5 else on
        lay(c, s)
        if dark:  # the rim burns, and one drop of light is left on it
            d, a = np.hypot(XX - x, YY - y), np.arctan2(YY - y, XX - x) / math.tau
            c.put((d > R - 7) & (d < R), GOLD)
            c.put((d > R - 5.4) & (d < R - 1.6) & ((a * 14 + (.5 if i == 8 else 0)) % 1 < .7), PALE)
            g, big = (x - R * .62, y - R * .74), 17 if i == 7 else 13
            s = Canvas()
            for share, tone in ((1, SUN), (.6, WHITE)):
                s.dot(*g, big + 14, lambda X, Y: np.sqrt(np.abs(X - g[0])) + np.sqrt(np.abs(Y - g[1])) < math.sqrt(big * 1.5 * share), tone)
            lay(c, s, HONEY)
    if deep:
        c.on &= YY < OY + 110 - 3 * np.abs(np.sin(XX / 9))
    c.ink(INK)
    if i > 9:
        c.on &= shards((i - 9) * .25, 32, 6)
        c.ink(INK)
    return c


def feather(c, x, y, a, size=1.0, lit=False, bend=0.0, point=True):
    """A black feather with a golden quill and a red point; its pivot is its middle."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: (x + (ux * k - uy * (w + bend * (k / 60) ** 2)) * size, y + (uy * k + ux * (w + bend * (k / 60) ** 2)) * size)
    up = -1 if ux * .8 + uy * -.6 > 0 else 1  # the side to the upper left
    s = Canvas()
    for side, tones in ((-up, (PITCH, COAL)), (up, (COAL, SLATE))):
        edge = [p(-58, 3 * side)]
        for k in range(5):  # the barbs, notched like a wing
            edge += [p(-54 + k * 15, (12 + 2.4 * min(k, 3)) * side), p(-44 + k * 15, (11 + 2 * min(k, 3)) * side)]
        s.poly([p(-60, 0), *edge, p(26, 9 * side), p(30, 0)], tones[0])
        for k in range(5):
            s.poly([p(-48 + k * 15, 2 * side), p(-54 + k * 15, (10 + 2.2 * min(k, 3)) * side), p(-49 + k * 15, (10 + 2.2 * min(k, 3)) * side), p(-38 + k * 15, 3 * side)], tones[1])
        if side == up:
            for k in range(5):
                s.poly([p(-54 + k * 15, (12 + 2.2 * min(k, 3)) * side), p(-45 + k * 15, (11 + 2 * min(k, 3)) * side), p(-47 + k * 15, (8.4 + 2 * min(k, 3)) * side)], ASH)
    lay(c, s)
    q = Canvas()
    near_line(q, *p(-72, 0), *p(28, 0), 1.8 * size, HONEY)
    near_line(q, *p(-70, .6 * up), *p(26, .6 * up), .8 * size, SUN)
    lay(c, q)
    if point:
        s = Canvas()
        s.poly([p(20, 0), p(30, 13 * up), p(48, 8 * up), p(76, 0), p(44, 0)], RED if not lit else CORAL)
        s.poly([p(20, 0), p(30, -13 * up), p(48, -8 * up), p(76, 0), p(44, 0)], CRIMSON if not lit else RED)
        s.poly([p(30, 4 * up), p(33, 10 * up), p(47, 6 * up), p(66, 1.4 * up)], CORAL if not lit else PALE)
        lay(c, s)
        s = Canvas()
        s.poly([p(18, 0), p(20, 11), p(27, 13), p(26, 0), p(27, -13), p(20, -11)], GOLD)
        s.poly([p(18, 0), p(20, -11 * up), p(27, -13 * up), p(26, 0)], BRASS)
        lay(c, s)


def spear(degrees, lit):
    c = Canvas()
    feather(c, OX, OY, math.radians(degrees), 1.0, lit)
    c.ink(CRIMSON if lit else INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (58, 98, 110, 119, 126, 131, 135)[i]
    for k in range(24):  # light, as in a corona
        a, big = k / 24 * math.tau, k % 3 == 0
        r0, r1 = r * (.2 if i < 2 else .54 + .07 * i), r * (1.34 if big else 1.02)
        w = (11, 13, 11, 8, 6, 4, 2.6)[i] * (1.1 if big else .8)
        if r1 - r0 > 6:
            petal(c, OX, OY, a, r0, r1, w, (HONEY, GOLD, PALE) if k % 2 else (BRASS, SUN, WHITE))
    if i > 0:
        for k in range(8):
            a = k / 8 * math.tau + .2
            d = r * (.78 + .05 * i)
            feather(c, OX + math.cos(a) * d, OY + math.sin(a) * d * .92, a + .5 * (k % 3 - 1), (.4, .5, .5, .46, .4, .32, .24)[i], False, 8, k % 2 == 0)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, YY - OY)
        jag = .84 + .16 * np.cos(a * 12)
        for share, tone in ((.86, HONEY), (.76, SUN), (.62, PALE), (.46, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def shade(i):
    c, r = Canvas(), (62, 112, 134, 130, 124)[i]
    d, a = np.hypot(XX - OX, (YY - OY) / .4), np.arctan2((YY - OY) / .4, XX - OX) / math.tau
    q = np.abs((a * 18) % 1 - .5) * 2
    c.put(d < r * (.7 + .3 * q), PITCH)
    c.put(d < r * (.62 + .26 * q), COAL)
    c.put((d < r * .6) & (d > r * .56), BRASS)
    c.put((d < r * .52) & (d > r * .2) & (np.abs((a * 9) % 1 - .5) < .1 * (1 + d / r)), CRIMSON)
    c.put(d < r * .2, WINE)
    c.ink(INK)
    if i > 2:
        c.on &= shards((i - 2) * .33, 20, 3)
        c.ink(INK)
    return c


def plume(i):
    c = Canvas()
    feather(c, OX, OY, (.5, .15, -.2, .1)[i] + math.pi, .42, False, (14, 6, -10, -4)[i], i % 2 == 0)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (9, 7.4, 5.6, 3.6)[i]
    for share, tone in ((1, CRIMSON if i % 2 else HONEY), (.74, CORAL if i % 2 else SUN), (.4, WHITE)):
        c.put(np.sqrt(np.abs(XX - OX)) + np.sqrt(np.abs(YY - OY)) < math.sqrt(r * share) * 1.28, tone)
    c.ink(INK)
    return c


def main():
    counts = {'sun': (sun, 13), 'burst': (burst, 7), 'shade': (shade, 5), 'plume': (plume, 4), 'spark': (spark, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('eclipse-spears', {**clips, 'spear': [(spear, a, lit) for lit in (False, True) for a in ANGLES]})


if __name__ == '__main__':
    main()
