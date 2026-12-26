"""Bakes the ball of fur of the thunder badger's special (GR04, move 66) into the pixel part pack `static-fluff`.

    python scripts/vfx/specials/bake_static_fluff.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  stubble           hairs that stand up out of the floor, full of static: grow (3), sway (2), sink (2); 7
  small-<way>       a tuft that rolls itself up, to R, DR and D (4 each: a quarter turn)
  ball-<way>        a ball of black and yellow bristles, bigger than its owner, rolling (6 each: a quarter turn)
  fluff             the same behind the foe: every bristle stands on end (2), longer still (2), lit through (1), bursts into
                    tufts (5); 10
  snap              the blow: one crack of lightning in all directions, hollow after two pictures (7)
  bolt              a spark that jumps from hair to hair (4)
  tuft, spark       (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, PLUM, DUSK, MAUVE = rgb('120e18', '231b2b', '382c40', '54435a', '7d6a80')
OCHRE, AMBER, YELLOW, LEMON, WHITE, CREAM = rgb('9c6410', 'e0a014', 'fdd021', 'ffee7a', 'fffde8', 'f4e4cc')
BLUE = rgb('8fd8ff')[0]
WAYS = {'R': 0, 'DR': 50, 'D': 90}
VIEW, LIGHT = np.array((0, 0.6, 0.8)), np.array((-0.58, 0.66, 0.48))
unit = lambda v: v / (np.linalg.norm(v) or 1)
flat = lambda p: (OX + p[0], OY - p[1] * 0.8 + p[2] * 0.6)  # x right, y up, z towards the viewer


def hair(c, x, y, a, long, wide, curl, tones):
    tongue(c, x - math.cos(a) * 1.5, y - math.sin(a) * 1.5, a, long + 4, wide + 1.7, curl, (INK,))
    tongue(c, x, y, a, long, wide, curl, tones)


def hairs(rows, thick, seed):
    """The hairs of a quarter of the ball: (along the axle, round it, length, curl)."""
    rng, out = random.Random(seed), []
    for k in range(rows):
        along = -0.94 + 1.88 * k / (rows - 1)
        n = max(1, round(thick * math.sqrt(1 - along * along)))
        for j in range(n):
            out.append((along + rng.uniform(-.05, .05), (j + .5 * (k % 2) + rng.uniform(-.2, .2)) / n * 90, rng.uniform(.8, 1.2), rng.uniform(-1, 1)))
    return out


def ball(way, turn, r, long, wide, rows, sweep, stand=0.0, lit=0, seed=2):
    c, a = Canvas(), math.radians(WAYS[way])
    go = np.array((math.cos(a), 0, math.sin(a)))
    axle, up = np.cross((0, 1, 0), go), np.array((0.0, 1, 0))
    c.put(np.hypot(XX - OX, YY - OY) < r * .95, WHITE if lit > 1 else NIGHT)
    jobs = []
    for along, round_, size, curl in rows:
        for q in range(4):
            b = math.radians(round_ + (q + turn) * 90)
            side = math.sqrt(max(0, 1 - along * along))
            o = axle * along + (up * math.cos(b) + go * math.sin(b)) * side
            back = -up * -math.sin(b) - go * math.cos(b)  # against the way it turns
            gold = math.sin(math.radians(round_) * 4 + 2.6 * math.sin(along * 4.2)) > .18
            jobs.append((o @ VIEW, o, unit(o * (.8 + stand) + back * sweep), size, curl, gold, abs(along) > .8))
    for depth, o, d, size, curl, gold, pale in sorted(jobs, key=lambda j: j[0]):
        if depth < -.62:
            continue
        x, y = flat(o * r * .84)
        tx, ty = flat(o * r * .84 + d * long * size * (1 + stand * .5))
        far = math.hypot(tx - x, ty - y)
        light = o @ LIGHT
        if lit > 1:
            tones = (NIGHT, PLUM, DUSK) if gold else (AMBER, LEMON, WHITE)
        elif pale:
            tones = (MAUVE, CREAM, WHITE) if light > 0 else (DUSK, MAUVE, CREAM)
        elif gold:
            tones = (AMBER, YELLOW, WHITE if lit else LEMON) if light > .1 else (OCHRE, AMBER, YELLOW)
        else:
            tones = (PLUM, DUSK, MAUVE) if light > .35 else (NIGHT, PLUM, DUSK) if light > -.3 else (NIGHT, NIGHT, PLUM)
        hair(c, x, y, math.atan2(ty - y, tx - x), max(far, wide * 1.7), wide * (1 - stand * .3), curl * 7 * (1 - stand), tones)
    return c


BIG, SMALL = hairs(14, 9, 4), hairs(8, 5, 9)


def small(way, i):
    return ball(way, i / 4, 34, 27, 5.6, SMALL, .75)


def rolling(way, i):
    return ball(way, i / 6, 76, 47, 7.8, BIG, .8)


def fluff(i):
    if i < 4:
        c = ball('R', (.1, .14, .1, .14)[i], 72, (44, 47, 58, 62)[i], 8, BIG, .12, (.5, .55, .9, .95)[i], 1 if i > 1 else 0)
        zigzags(c, 7 + 2 * i, i, 96, 1.7)
        return c
    c = ball('R', .12, 72, 64 if i == 4 else 56, 8, BIG, .1, .95, 2 if i == 4 else 0)
    if i > 4:
        t = (i - 4) / 5.6
        c.on &= shards(t, 24, 6)
        c.on &= np.hypot(XX - OX, YY - OY) > 116 * t - 6
        c.ink(INK)
    return c


def crack(c, x0, y0, x1, y1, r, rng, tones, bends=5):
    """A line of lightning: jagged, thick in the middle, thin at both ends."""
    pts, dx, dy = [], x1 - x0, y1 - y0
    long = math.hypot(dx, dy) or 1
    for k in range(bends + 1):
        off = 0 if k in (0, bends) else (1 if k % 2 else -1) * long * rng.uniform(.07, .15)
        pts.append((x0 + dx * k / bends - dy / long * off, y0 + dy * k / bends + dx / long * off))
    for s, tone in enumerate(tones):
        for k in range(bends):
            near_line(c, *pts[k], *pts[k + 1], max(.6, r * (1 - s * .3) * (1.1 - abs((k + .5) / bends - .4) * 1.3)), tone)


def zigzags(c, n, seed, reach, r):
    rng = random.Random(seed + 30)
    s = Canvas()
    for _ in range(n):
        a, b = rng.uniform(0, math.tau), rng.uniform(.3, .55)
        crack(s, OX + math.cos(a) * reach, OY + math.sin(a) * reach, OX + math.cos(a + b) * reach * .8, OY + math.sin(a + b) * reach * .8, r + 1.4, rng, (YELLOW, WHITE), 4)
    s.ink(INK)
    c.put(s.on, WHITE)
    c.rgb[s.on] = s.rgb[s.on]


def stubble(i):
    c, rng = Canvas(), random.Random(5)
    grow, sway = (.35, .7, 1, 1, 1, .7, .35)[i], (0, 0, 0, 5, -5, 0, 0)[i]
    rows = sorted(((rng.uniform(0, math.tau), math.sqrt(rng.random()), rng.uniform(.6, 1.1)) for _ in range(46)), key=lambda q: math.sin(q[0]) * q[1])
    for n, (a, r, h) in enumerate(rows):
        hair(c, OX + math.cos(a) * r * 58, OY + math.sin(a) * r * 22, -math.pi / 2 + math.cos(a) * r * .5, 40 * h * grow * (1.2 - .5 * r), 4.6, sway, (AMBER, YELLOW, LEMON) if n % 3 == 0 else (NIGHT, PLUM, DUSK))
    return c


def snap(i):
    c, rng = Canvas(), random.Random(21)
    r = (70, 96, 104, 112, 118, 122, 124)[i]
    if i < 2:
        pts = [(OX + math.cos(k / 28 * math.tau) * q, OY + math.sin(k / 28 * math.tau) * q * .92) for k in range(28) for q in [r * (rng.uniform(.9, 1.1) if k % 2 else .5)]]
        for s, tone in ((1, AMBER), (.86, YELLOW), (.68, LEMON), (.5, WHITE)):
            c.poly([(OX + (x - OX) * s, OY + (y - OY) * s) for x, y in pts], tone)
    for k in range(10):
        a = k / 10 * math.tau + rng.uniform(-.12, .12)
        start, end = r * (.3 if i < 2 else .46 + .05 * i), r * rng.uniform(1.3, 1.62)
        w = (9, 11, 10.5, 8.5, 6.4, 4.4, 2.6)[i]
        local = random.Random(k * 7 + i // 2)
        crack(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, OX + math.cos(a) * end, OY + math.sin(a) * end * .92, w, local, (AMBER, YELLOW, WHITE) if k % 3 else (AMBER, LEMON, BLUE))
        if 1 < i < 5:  # it forks
            m, b = (start + end) / 2, a + (.34 if k % 2 else -.34)
            crack(c, OX + math.cos(a) * m, OY + math.sin(a) * m * .92, OX + math.cos(b) * end, OY + math.sin(b) * end * .92, w * .55, local, (AMBER, YELLOW, WHITE), 3)
    c.ink(INK)
    return c


def bolt(i):
    c = Canvas()
    crack(c, OX - 30, OY + (6, -4, 8, -6)[i], OX + 30, OY + (-8, 6, 4, -2)[i], (4.4, 5, 4, 2.6)[i], random.Random(i + 3), (AMBER, YELLOW, WHITE))
    c.ink(INK)
    return c


def tuft(i):
    c, a = Canvas(), i * .8 - .6
    for k in (-1, 1, 0):
        hair(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a + k * .42, 36 - abs(k) * 7, 5.6, k * 3, (AMBER, YELLOW, LEMON) if (k + i) % 3 == 0 else (NIGHT, PLUM, DUSK))
    return c


def spark(i):
    c, r = Canvas(), (10, 8, 6, 4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for s, tone in ((1, AMBER), (.74, YELLOW), (.46, WHITE)):
        c.put((x * y < r * s * 1.1) & (x + y < r * s * 1.3), tone)
    c.ink(INK)
    return c


def main():
    clips = {'stubble': [(stubble, i) for i in range(7)]}
    clips |= {f'small-{way}': [(small, way, i) for i in range(4)] for way in WAYS} | {f'ball-{way}': [(rolling, way, i) for i in range(6)] for way in WAYS}
    for name, maker, n in (('fluff', fluff, 10), ('snap', snap, 7), ('bolt', bolt, 4), ('tuft', tuft, 4), ('spark', spark, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('static-fluff', clips)


if __name__ == '__main__':
    main()
