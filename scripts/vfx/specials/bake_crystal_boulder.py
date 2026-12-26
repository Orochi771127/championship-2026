"""Bakes the boulder of the rock-armoured digger's special (GR02, move 64) into the pixel part pack `crystal-boulder`.

    python scripts/vfx/specials/bake_crystal_boulder.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  small-<way>       the first stones and crystals that hold together, rolling to R, DR and D (4 each: a quarter turn)
  boulder-<way>     a ball as big as a house of rock, golden plates and crystals, rolling (6 each: a quarter turn)
  crush             the blow: stone and light burst out, hollow after two pictures (7)
  spray             where it goes to pieces: crystals shoot out of the ground like a crown (7)
  rut               the torn floor it leaves: torn, settled, thin (3)
  stone, crystal    loose pieces that turn (4 each)
  dust              (5)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, SOOT, ROCK, STONE, PALE, CHALK = rgb('16121a', '33292e', '51444a', '716067', '95827f', 'c4b0a4')
UMBER, OCHRE, GOLD, STRAW = rgb('8a4f22', 'c67a2e', 'f0a848', 'ffd68c')
DEEP, TEAL, MINT, ICE, WHITE = rgb('0f5560', '229a9c', '58d6c2', 'aef8de', 'f6fffa')
ROCKS, PLATES, GEMS = (SOOT, ROCK, STONE, PALE, CHALK), (UMBER, OCHRE, OCHRE, GOLD, STRAW), (DEEP, TEAL, MINT, ICE, WHITE)
WAYS = {'R': 0, 'DR': 50, 'D': 90}
VIEW, LIGHT = np.array((0, 0.6, 0.8)), np.array((-0.58, 0.66, 0.48))
unit = lambda v: v / (np.linalg.norm(v) or 1)
flat = lambda p: (OX + p[0], OY - p[1] * 0.8 + p[2] * 0.6)  # x right, y up, z towards the viewer


def solid(c, faces):
    s = Canvas()
    for points, tone in faces:
        s.poly([flat(p) for p in points], tone)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


def shade(n, tones, more=0.0):
    return tones[min(4, max(0, int(1.0 + more + 3.2 * (n @ LIGHT))))]


def lump(c, p, o, r, tones, seed):
    """A stone with cut faces that sits on the ball at `p` and looks to `o`."""
    rng = random.Random(seed)
    a = unit(np.cross(o, (0.3, 0.9, 0.2)))
    b = np.cross(o, a)
    n = 7
    turn = rng.uniform(0, 1)
    foot = [p + (a * math.cos(q) + b * math.sin(q)) * r * rng.uniform(.86, 1.12) - o * r * .3 for q in (math.tau * (k + turn) / n for k in range(n))]
    top = [p + (f - p + o * r * .3) * .52 + o * r * .34 for f in foot]
    faces = [(foot, tones[0])]
    for k in range(n):
        m = (k + 1) % n
        look = unit(np.cross(foot[m] - foot[k], top[k] - foot[k]))
        look = look if look @ o > 0 or look @ (foot[k] - p) > 0 else -look
        if look @ VIEW > -.1:
            faces.append(([foot[k], foot[m], top[m], top[k]], shade(look, tones)))
    if o @ VIEW > 0:
        faces.append((top, shade(o, tones, .5)))
    solid(c, faces)


def gem(c, p, d, long, wide):
    """A crystal: a prism with a point, three faces to be seen, a glint along one edge."""
    s = unit(np.cross(d, VIEW))
    f = np.cross(s, d)
    f = f if f @ VIEW > 0 else -f
    at = lambda k, w, h=0.0: p + d * long * k + s * wide * w + f * wide * h
    left = -1 if s[0] * .58 - s[1] * .66 > 0 else 1
    faces = [([at(0, -.8), at(.66, -1), at(1, 0), at(.66, 1), at(0, .8)], TEAL),
             ([at(0, left * .8), at(.66, left), at(1, 0), at(.6, left * .2, .8), at(0, left * .2, .7)], ICE),
             ([at(0, left * .2, .7), at(.6, left * .2, .8), at(1, 0), at(.62, -left * .5, .5), at(0, -left * .4, .5)], MINT),
             ([at(.08, left * .62), at(.6, left * .78), at(.74, left * .5), at(.2, left * .4)], WHITE)]
    if long > 30:
        faces.append(([at(.1, -left * .5), at(.4, -left * .55), at(.5, -left * .9), at(.1, -left * .8)], DEEP))
    solid(c, faces)


def ball(way, turn, r, lumps, gems):
    """A quarter of it is set, the other three are the same: after 90 degrees it is itself again."""
    c, a = Canvas(), math.radians(WAYS[way])
    go = np.array((math.cos(a), 0, math.sin(a)))
    axle = np.cross((0, 1, 0), go)
    up = np.array((0.0, 1, 0))
    c.put(np.hypot(XX - OX, YY - OY) < r * .93, SOOT)
    jobs = []
    for kind, rows in (('lump', lumps), ('gem', gems)):
        for n, (along, round_, size, seed) in enumerate(rows):
            for q in range(4):
                b = math.radians(round_ + q * 90 + turn * 90)
                side = math.sqrt(1 - along * along)
                o = axle * along + (up * math.cos(b) + go * math.sin(b)) * side
                jobs.append(((o * r) @ VIEW + (6 if kind == 'gem' else 0), kind, o, size, seed))
    for depth, kind, o, size, seed in sorted(jobs, key=lambda j: j[0]):
        if depth < -r * .45:
            continue
        if kind == 'lump':
            lump(c, o * r * .86, o, size, PLATES if seed % 3 == 0 else ROCKS, seed)
        else:
            lean = unit(o + axle * .22 * (1 if seed % 2 else -1))
            gem(c, o * r * .8, lean, size, size * .27)
            gem(c, o * r * .82 + np.cross(o, axle) * size * .26, unit(o + np.cross(o, axle) * .5), size * .62, size * .2)
    c.ink(INK)
    return c


BIG = ([(0, 0, 30, 1), (.02, 45, 31, 2), (.36, 20, 28, 3), (.38, 66, 29, 4), (-.36, 24, 29, 5), (-.38, 68, 27, 6), (.7, 0, 26, 7), (.7, 45, 25, 8), (-.7, 5, 26, 9), (-.7, 50, 25, 10), (.93, 20, 22, 12), (-.93, 20, 22, 14)],
       [(.18, 34, 54, 1), (-.2, 78, 48, 2), (.56, 80, 42, 3), (-.56, 36, 46, 4), (.86, 40, 40, 5), (-.86, 0, 40, 6)])
SMALL = ([(0, 0, 21, 1), (.1, 48, 20, 3), (.62, 20, 18, 4), (-.6, 26, 19, 5), (-.6, 70, 17, 6)], [(.3, 70, 32, 1), (-.3, 30, 28, 2)])


def small(way, i):
    return ball(way, i / 4, 36, *SMALL)


def boulder(way, i):
    return ball(way, i / 6, 88, *BIG)


def crush(i):
    c, rng = Canvas(), random.Random(12)
    r = (56, 80, 84, 94, 103, 110, 116)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.1, .1)
        start, long = r * (.2 if i < 2 else .5 + .07 * i), r * rng.uniform(.5, .9) * (1 if i < 4 else .6)
        w = (15, 15, 12, 10, 7, 5, 3)[i]
        p = lambda k, q: (OX + math.cos(a) * (start + long * k) - math.sin(a) * q, OY + (math.sin(a) * (start + long * k) + math.cos(a) * q) * .9)
        c.poly([p(0, -w * .5), p(.4, -w), p(1, 0), p(.4, w), p(0, w * .5)], (OCHRE if k % 2 else TEAL))
        c.poly([p(.05, -w * .4), p(.4, -w * .72), p(.92, 0), p(.3, 0)], (STRAW if k % 2 else ICE))
    if i < 2:
        for share, tone in ((.8, GOLD), (.62, STRAW), (.42, WHITE)):
            c.poly([(OX + math.cos(k / 12 * math.tau) * r * share * (1 if k % 2 else .78), OY + math.sin(k / 12 * math.tau) * r * share * .9 * (1 if k % 2 else .78)) for k in range(12)], tone)
    c.ink(INK)
    return c


def spray(i):
    """Crystals out of the ground, leaning outwards; they grow, stand, and sink into splinters."""
    c, rng = Canvas(), random.Random(4)
    grow, fall = (.4, .8, 1, 1.04, .9, .6, .3)[i], (0, 0, 0, 0, .2, .5, .8)[i]
    rows = sorted(((k / 12 * math.tau, rng.uniform(.7, 1.15)) for k in range(13)), key=lambda q: math.sin(q[0]))
    for n, (a, high) in enumerate(rows):
        if (n * 5) % 13 < fall * 13:
            continue
        o = np.array((math.cos(a), 0, math.sin(a)))
        d = unit(o * (.75 + .2 * (n % 2)) + np.array((0, 1.0, 0)))
        gem(c, o * (30 + 34 * fall) + d * 26 * fall, d, 112 * high * grow, 15 * (1 - .4 * fall))
    for n in range(12):
        a = n / 12 * math.tau
        if n / 12 >= fall - .2:
            o = np.array((math.cos(a), .25, math.sin(a)))
            lump(c, o * (44 + 10 * i), unit(o + (0, .6, 0)), 15 * (1 - fall * .5), ROCKS if n % 3 else PLATES, n)
    c.ink(INK)
    return c


def rut(i):
    c, rng = Canvas(), random.Random(3)
    for k in range(9):
        a = k / 9 * math.tau
        x, y, w = OX + math.cos(a) * 34, OY + math.sin(a) * 17, rng.uniform(13, 19) * (1, .84, .5)[i]
        pts = [(x + math.cos(q) * w * rng.uniform(.8, 1.1), y + math.sin(q) * w * .5) for q in (math.tau * j / 6 for j in range(6))]
        c.poly(pts, ROCK)
        c.poly([(px * .8 + x * .2 - 2, py * .7 + y * .3 - (3, 1.5, 1)[i]) for px, py in pts], (STONE, PALE)[k % 2] if i < 2 else STONE)
    c.put(np.hypot((XX - OX) / (30, 26, 16)[i], (YY - OY) / (13, 11, 6)[i]) < 1, SOOT)
    c.ink(INK)
    return c


def stone(i):
    c, a = Canvas(), i * 1.4
    lump(c, np.zeros(3), unit(np.array((math.cos(a) * .7, .5 + .3 * math.sin(a), .7))), 15, PLATES if i == 2 else ROCKS, 20 + i % 2)
    return c


def crystal(i):
    c, a = Canvas(), i * math.pi / 4 + .3
    d = np.array((math.cos(a), math.sin(a), .1))
    gem(c, -d * 17, d, 36, 9)
    return c


def dust(i):
    c, rng = Canvas(), random.Random(8)
    for k in range(6):
        a, r = rng.uniform(0, math.tau), (8, 13, 18, 22, 25)[i]
        x, y, w = OX + math.cos(a) * r, OY + math.sin(a) * r * .5, (9, 11, 10, 7, 4)[i] * rng.uniform(.7, 1.1)
        for s, tone in ((1, STONE), (.74, PALE), (.4, CHALK)):
            c.dot(x - (1 - s) * 3, y - (1 - s) * 4, w + 1, lambda X, Y: np.hypot(X - x + (1 - s) * 3, Y - y + (1 - s) * 4) < w * s, tone)
    c.ink(ROCK)
    return c


def main():
    clips = {f'small-{way}': [(small, way, i) for i in range(4)] for way in WAYS} | {f'boulder-{way}': [(boulder, way, i) for i in range(6)] for way in WAYS}
    for name, maker, n in (('crush', crush, 7), ('spray', spray, 7), ('rut', rut, 3), ('stone', stone, 4), ('crystal', crystal, 4), ('dust', dust, 5)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('crystal-boulder', clips)


if __name__ == '__main__':
    main()
