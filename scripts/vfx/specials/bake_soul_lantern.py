"""Bakes the soul lantern of the eclipse ghost's special (MA49, move 245) into the pixel part pack `soul-lantern`.

    python scripts/vfx/specials/bake_soul_lantern.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  lantern           an old lantern as big as a house on a chain, horns on its cap like the mask of its master; the pivot is the
                    middle of its glass when it hangs straight: dark (1), lit and swung from left to right (5), with a face in
                    its flame (2), white (1), goes to pieces (5); 14
  light             shafts of violet light, the pivot is their upper end (3)
  pool              the lit floor: spreads (2), shimmers (2), goes (2); 6
  shade             the shadow on the floor, away from the lantern, the pivot is at the feet: gets longer (3), has eyes and claws
                    and struggles (3); 6
  soul              the same shadow torn off the floor, pulled upwards (4)
  burst             the blow: violet fire, hollow (7)
  wisp, glass, ember    small ghosts, broken panes, sparks (4 each)
"""
import math
import random

import numpy as np

from bake_falling_castle import apart
from bake_thunder_paw import VIEW, unit
from bake_toy_fortress import Works
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb, tongue

INK = rgb('120c1e')[0]
VIOLET = rgb('2a1c4c', '44307a', '644aa8', '8e70d4', 'c0a6f6')
NIGHT = rgb('171026', '241a3c', '352856', '4c3c76', '6c5a9c')
CREAM = rgb('8c7c80', 'c4b6ac', 'ece2d2', 'fff8ea', 'ffffff')
GLASS = rgb('5a2cae', '7e44dc', 'a468f8', 'cc9cff', 'f2dcff')
DIM = rgb('1c1434', '2a1e4c', '3a2c64', '54428a', '7a66b0')
GLOW = rgb('6a28c8', 'a24cf4', 'd690ff', 'f8d4ff', 'ffffff')
SIDE, UP, DEEP = np.eye(3)
HANG = 150  # so far above the middle of its glass it hangs, in its own measure


def lantern(i):
    w = Works()
    swing = math.radians((0, -20, -10, 0, 10, 20, 0, 0, 0, 0, 0, 0, 0, 0)[i])
    lit, face, white = i > 0, i in (6, 7), i == 8
    up = np.array((math.sin(-swing), math.cos(swing), 0))
    right = np.array((up[1], -up[0], 0))
    hook = np.array((0, HANG, 0), float)
    at = lambda h, x=0.0, z=0.0: hook + up * (h - HANG) + right * x + np.array((0, 0, z))
    glass = (GLOW[2], GLOW[3], GLOW[4], GLOW[4], GLOW[4]) if white else GLASS if lit else DIM
    def six(end, s, turn, r, bars=.1):
        return np.abs((turn / math.tau * 6 + .5) % 1 - .5) < bars
    def panes(end, s, turn, r):
        k = np.floor(turn / math.tau * 6).astype(int)
        for n in range(-3, 4):
            yield (end == 0) & (k == n), glass[(1, 2, 3)[n % 3]]
        yield (end == 0) & (six(end, s, turn, r) | (np.abs(s - 48) > 44)), VIOLET
        yield (end == 0) & six(end, s, turn, r, .035), VIOLET[3]
    def roof(end, s, turn, r):
        yield (end == 0) & six(end, s, turn, r, .07), VIOLET[4]
        yield (end == 0) & (s < 7), CREAM
        yield (end == 0) & (s < 7) & (np.abs((turn / math.tau * 18) % 1 - .5) < .17), NIGHT[1]
    w.tube(at(-60), up, 96, 37, 44, VIOLET, 1, panes)
    w.tube(at(-70), up, 11, 41, 50, VIOLET, 2, lambda end, s, turn, r: (((np.abs((turn / math.tau * 12) % 1 - .5) < .12) & (end == 0), CREAM[2]),))
    w.tube(at(-96), up, 26, 11, 40, NIGHT, 3, lambda end, s, turn, r: (((end == 0) & six(end, s, turn, r, .06), VIOLET[2]),))
    w.egg(at(-102), np.eye(3) * 9, VIOLET, 4)
    w.spike(at(-106), -up, 24, 6, 4, VIOLET)
    # The cap: a wide hem with cream points, a hood that ends in a knob.
    w.tube(at(34), up, 9, 52, 56, NIGHT, 5)
    w.tube(at(43), up, 36, 53, 20, VIOLET, 6, roof)
    w.tube(at(79), up, 20, 20, 13, VIOLET, 7)
    w.egg(at(103), np.eye(3) * 13, NIGHT, 8)
    for k in range(12):  # points of cloth that hang from the hem
        b = (k + .5) / 12 * math.tau
        o = right * math.cos(b) + np.array((0, 0, 1.0)) * math.sin(b)
        w.spike(at(36) + o * 53, -up + o * .12, 11 + 6 * (k % 2), 6.4, 9 + k % 2, CREAM)
    for s in (-1, 1):  # the horns: a crescent like that of its master's mask
        w.spike(at(62, s * 34), right * s * .9 + up * .35, 74, 11, 11 + (s > 0), CREAM, bend=up * 52 - right * s * 34, fat=.7)
        w.egg(at(61, s * 35), np.eye(3) * 13, NIGHT, 13 + (s > 0))
    for s in (-1, 1):  # chains of the frame with little weights
        for k in range(4):
            w.egg(at(24 - k * 11, s * 57), np.eye(3) * (4 if k < 3 else 7), VIOLET if k < 3 else CREAM, 15 + k)
    # The chain it hangs on.
    for k in range(14):  # it comes out of nowhere: its upper links get smaller
        h, small = 118 + k * 9, min(1, (15 - k) / 6)
        q, u, r = (at(h), up, right) if h < HANG else (hook + UP * (h - HANG), UP, SIDE)
        for a in np.arange(0, math.tau, .35):
            w.egg(q + u * math.cos(a) * 6.4 * small + (DEEP if k % 2 else r) * math.sin(a) * 4.4 * small, np.eye(3) * 2.5 * small, NIGHT if k % 2 else VIOLET, 20 + k)
    c = w.canvas()
    # The flame behind the glass, in the lantern's own measure.
    a = VIEW @ at(-55, 0, 34)
    ux, uy = math.sin(-swing), -math.cos(swing)
    f = (XX - OX - a[0]) * ux + (YY - OY - a[1]) * uy
    x = (XX - OX - a[0]) * -uy + (YY - OY - a[1]) * ux
    pane = (w.who == 1) & np.isin(c.rgb.astype(int) @ (65536, 256, 1), [int(t.astype(int) @ (65536, 256, 1)) for t in glass])
    if lit and not white and i < 9:
        flick = 2.4 * math.sin(i * 2.2)
        for g, tone in ((1, GLOW[1]), (.78, GLOW[2]), (.54, GLOW[3]), (.3, GLOW[4])):
            wide = (30 if face else 21) * g
            q = np.clip(f / ((60 if face else 52) * (.5 + .5 * g)), 0, 1)
            c.put(pane & (f > 1) & (q < 1) & (np.abs(x - flick * q * q * 2) < wide * np.sin(np.clip(q, 0, 1) ** .55 * math.pi) ** .85), tone)
    if face:
        for s in (-1, 1):
            c.put((w.who == 1) & (np.abs(x - s * 13) < 9) & (np.abs(f - 36 - (x * s - 13) * .5) < 4.4 - .3 * np.abs(x - s * 13)), INK)
        jag = 3.4 * np.abs((x / 7 + .5) % 1 - .5) * 2
        c.put((w.who == 1) & (np.abs(x) < 20) & (f > 12 + x * x * .02 + jag) & (f < 22 + x * x * .016 - 3.4 + jag + (2 if i == 7 else 0)), INK)
    if 0 < i < 9:  # a rim of light round the glass
        c.put(grown(pane) & ~pane & (w.who == 1), GLOW[2] if not white else GLOW[4])
    if i > 8:
        c = apart(c, w.who, (.16, .36, .56, .76, .93)[i - 9], 12, 104, 60, 120, 10)
    return c


def light(i):
    """Shafts: they start narrow under the lantern and get wider to the floor."""
    c = Canvas()
    y = YY - OY
    q = np.clip(y / 128, 0, 1)
    u = (XX - OX) / (30 + 74 * q)
    on = (y > 0) & (y < 128 + 22 * np.sqrt(np.clip(1 - u * u, 0, 1))) & (np.abs(u) < 1)
    for lo, hi, tone in ((-.96, -.66, GLASS[0]), (-.5, -.12, GLASS[1]), (.04, .24, GLASS[0]), (.36, .78, GLASS[1]), (.86, .97, GLASS[0])):
        m = (lo + hi) / 2 + .05 * math.sin(i * 2.1 + lo * 5)
        h = (hi - lo) / 2 * (1 + .16 * math.sin(i * 2.1 + lo * 9))
        c.put(on & (np.abs(u - m) < h), tone)
        c.put(on & (np.abs(u - m + h * .3) < h * .36) & (q < .84), GLASS[2])
    return c


def pool(i):
    c = Canvas()
    r = (58, 98, 118, 118, 104, 70)[i]
    x, y = XX - OX, (YY - OY) / .5
    d, a = np.hypot(x, y), np.arctan2(y, x)
    edge = r * (1 + .05 * np.sin(a * 9 + i * 1.6) + .04 * np.sin(a * 14 - i))
    for share, tone in ((1, INK), (.975, GLASS[2]), (.92, GLASS[0]), (.8, VIOLET[2]), (.62, GLASS[0]), (.55, GLASS[1])):
        c.put(d < edge * share, tone)
    for k in range(8):  # small moons round it
        b = k / 8 * math.tau + .2
        px, py = OX + math.cos(b) * r * .71, OY + math.sin(b) * r * .71 * .5
        c.dot(px, py, 9, lambda X, Y: (np.hypot(X - px, (Y - py) / .6) < 6.4) & (np.hypot(X - px - 3, (Y - py) / .6) > 5), GLASS[3])
    return c


def phantom(c, row, wide, arms, eye, rim, body=NIGHT, reach=1.0):
    """A shadow along a bent line of points, from its tail to its head: horns, arms with claws, eyes."""
    s = Canvas()
    n = len(row)
    def line(m, p0, p1, r0, r1, bend, steps=12):
        for k in range(steps):
            t0, t1 = k / steps, (k + 1) / steps
            q = lambda t: (p0[0] + (p1[0] - p0[0]) * t - (p1[1] - p0[1]) * bend * math.sin(t * math.pi), p0[1] + (p1[1] - p0[1]) * t + (p1[0] - p0[0]) * bend * math.sin(t * math.pi))
            near_line(m, *q(t0), *q(t1), max(.8, r0 + (r1 - r0) * t0), INK)
    for k, (p, q) in enumerate(zip(row, row[1:])):
        near_line(s, *p, *q, max(.8, wide(k / (n - 1))), INK)
    hx, hy = row[-1]
    bx, by = row[-3]
    a = math.atan2(hy - by, hx - bx)
    f, g = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    at = lambda u, v: (hx + f[0] * u + g[0] * v, hy + f[1] * u + g[1] * v)
    r = wide(1)
    for side in (-1, 1):
        line(s, at(r * .2, side * r * .7), at(r * 2.1, side * r * 1.5), r * .46, .8, -side * .22)
    if arms:
        sx, sy = row[int(n * .74)]
        for side in (-1, 1):
            elbow = (sx + g[0] * side * r * 2.3 * reach - f[0] * r * .4, sy + g[1] * side * r * 2.3 * reach - f[1] * r * .4)
            hand = (elbow[0] + g[0] * side * r * .7 + f[0] * r * 1.5 * arms, elbow[1] + g[1] * side * r * .7 + f[1] * r * 1.5 * arms)
            line(s, (sx, sy), elbow, r * .5, r * .3, 0)
            line(s, elbow, hand, r * .32, r * .3, .1 * side)
            for k in (-1, 0, 1):
                b = a + side * .3 + k * .5 if arms > 0 else a + math.pi - side * .3 + k * .5
                line(s, hand, (hand[0] + math.cos(b) * r * 1.0, hand[1] + math.sin(b) * r * 1.0), r * .2, .7, 0, 5)
    out = grown(grown(s.on))
    c.put(grown(out), INK)
    c.put(out, rim)
    c.put(s.on, body[1])
    inner = s.on & np.roll(np.roll(s.on, 3, 1), 3, 0) & np.roll(np.roll(s.on, -2, 1), -2, 0)
    c.put(inner, body[0])
    lit = s.on & ~np.roll(np.roll(s.on, 3, 1), 3, 0)
    c.put(lit, body[2])
    if eye:
        for side in (-1, 1):
            for g2, tone in ((1, GLOW[1]), (.62, GLOW[4])):
                p0, p1 = at(r * -.1, side * r * .16), at(r * .34, side * r * .62)
                near_line(c, *p0, *p1, r * .17 * g2 * eye, tone)


def shade(i):
    """It lies on the floor and falls towards the viewer."""
    c = Canvas()
    long, sway = (44, 84, 122, 128, 124, 130)[i], (0, 3, -4, 12, -10, 5)[i]
    row = [(OX + sway * math.sin(k / 15 * math.pi * 1.4) + 1.5 * math.sin(k * .8 + i * 2), OY - 4 + long * k / 15) for k in range(16)]
    phantom(c, row, lambda t: (25 - 5 * math.sin(t * math.pi * .9)) * (1 if i else .8) * (.5 + .5 * min(1, t * 4 + .4)), (0, .5, .8, 1, 1, 1)[i], (0, 0, .5, 1, 1, 1)[i], GLASS[0] if i < 2 else GLASS[2], reach=(1, 1, 1, 1.05, 1.2, .95)[i])
    return c


def soul(i):
    """Head up, tail down on the floor; it claws at the floor while it is pulled up. The pivot is its middle."""
    c = Canvas()
    row = [(OX + (6 + 16 * (1 - k / 19)) * math.sin(k * .42 + i * math.pi / 2), OY + 84 - 150 * k / 19) for k in range(20)]
    phantom(c, row, lambda t: 1.5 + 23 * min(1, t * 1.25) ** 1.3, -1, 1, GLASS[2], reach=.92 + .1 * (i % 2))
    return c


def burst(i):
    c, rng = Canvas(), random.Random(13)
    r = (54, 90, 90, 99, 107, 114, 120)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.1, .1)
        start = r * (.2 if i < 2 else .58 + .06 * i)
        pale = k % 3 == 0
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a - .25, r * rng.uniform(.54, .8) * (1.2 if pale else 1) * (1 if i < 4 else .66), (19, 21, 17, 14, 10.5, 7, 4)[i], -14, (GLASS[1], CREAM[2], CREAM[4]) if pale else (GLASS[0], GLOW[1], GLOW[3]))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        lobes = .84 + .16 * np.cos(a * 7 + i)
        for share, tone in ((.8, GLOW[1]), (.66, GLOW[3]), (.48, GLOW[4])):
            c.put(d < r * share * lobes, tone)
    c.ink(INK)
    return c


def wisp(i):
    """A small ghost: a round head, a tail that waves, hollow eyes."""
    s = Canvas()
    row = [(OX - 26 + 26 * k / 9, OY + (9 - k) * .9 * math.sin(k * .8 + i * math.pi / 2)) for k in range(10)]
    for grow, tones in ((0, GLOW[1]), (-3, GLOW[3]), (-5.6, GLOW[4])):
        for k, (p, q) in enumerate(zip(row, row[1:])):
            r = 1.4 + 10.4 * (k / 8) ** 1.3 + grow
            if r > .6:
                near_line(s, *p, *q, r, tones)
    for y in (-3.6, 3.6):
        disc(s, OX + 3, OY + y, 2.6, ((1, INK),), 1.3 if i % 2 else 1)
    disc(s, OX + 8, OY, 1.8, ((1, INK),))
    s.ink(INK)
    return s


def glass(i):
    c, a = Canvas(), i * 1.3 + .3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    w = (8, 4.6, 7, 3)[i]
    c.poly([p(-11, -w * .4), p(3, -w), p(12, w * .3), p(-4, w)], GLASS[2])
    c.poly([p(-11, -w * .4), p(3, -w), p(2, 0), p(-4, w)], GLASS[3])
    c.poly([p(-9, -w * .4), p(2, -w * .8), p(0, -w * .2)], GLASS[4])
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 5, 3.8, 2.6)[i]
    for share, tone in ((1, GLOW[0]), (.74, GLOW[2]), (.4, GLOW[4])):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'lantern': (lantern, 14), 'light': (light, 3), 'pool': (pool, 6), 'shade': (shade, 6), 'soul': (soul, 4), 'burst': (burst, 7), 'wisp': (wisp, 4), 'glass': (glass, 4), 'ember': (ember, 4)}
    bake('soul-lantern', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
