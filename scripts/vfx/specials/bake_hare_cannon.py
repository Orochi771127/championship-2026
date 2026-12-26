"""Bakes the ear cannon of the blast-wind hare's special (MA14, move 180) into the pixel part pack `hare-cannon`.

    python scripts/vfx/specials/bake_hare_cannon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ears              two giant barrels like the ears of a rabbit on a golden drum with a cyan eye: come up out of the floor (3), stand (1)
  gun-<way>         the same, laid over to R, DR, D, UR, U: half way (1), aimed (1), the one and the other thrown back by its shot (2),
                    to pieces (3); 7 each. The pivot is on the floor under the drum
  hare-<way>        a shell in the shape of a running hare: stretched, gathered (2 each)
  muzzle            wind and light out of a barrel (4)
  pop               a small burst (5)
  burst             the first blow: wind that whirls outwards, hollow (7)
  tuft, spark       bits of white fur (4), cyan and golden sparks (4)
"""
import math
import random

import numpy as np

from bake_thunder_paw import unit
from bake_toy_fortress import Works
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, rgb, tongue

INK, PITCH, COAL, SLATE, STEEL, ASH = rgb('12101a', '1d1b27', '2f2d3b', '4a4859', '706d82', 'a4a1b4')
DUSK, SHADE, MILK, SNOW, WHITE = rgb('8e7c98', 'c3b2cb', 'e6dcea', 'f8f4f8', 'ffffff')
UMBER, BRONZE, GOLD, SUN, CREAM = rgb('704414', 'b67c1c', 'f4b832', 'ffdc6e', 'fff7d0')
DEEP, TEAL, SEA, CYAN, SKY = rgb('0f4a55', '178490', '2cb4c0', '54e2f6', 'c4faff')
FUR, IRON, BRASS, GLASS = (DUSK, SHADE, MILK, SNOW, WHITE), (PITCH, COAL, SLATE, STEEL, ASH), (UMBER, BRONZE, GOLD, SUN, CREAM), (DEEP, TEAL, SEA, CYAN, SKY)
LOOK = {'R': 14, 'DR': 46, 'D': 90, 'UR': -44, 'U': -90}
LIFT = {'R': 40, 'DR': 36, 'D': 24, 'UR': 26, 'U': 6}
UP, HUB, LONG = np.array((0, 1.0, 0)), 46, 150


def barrel(w, root, way, side, who, lit):
    """One ear: thin at its root, broad in the middle, with a black collar and a golden mouth with light in it."""
    def coat(low, high):
        def paint(end, s, turn, r):
            k = low + s
            for n, (at, tall, wide, tone) in enumerate(((46, 17, .62, TEAL), (84, 15, .5, GOLD), (112, 13, .52, TEAL))):
                for shift in (0, 2.1, 4.2):
                    b = np.abs((turn - shift - n * .9 + math.pi) % math.tau - math.pi)
                    yield (end == 0) & (np.abs(k - at) / tall + b / wide < 1), tone
        return paint
    rows = ((0, 13), (22, 20), (56, 25), (96, 23), (128, 18.5))
    for (a, r0), (b, r1) in zip(rows, rows[1:]):
        w.tube(root + way * a, way, b - a + .6, r0, r1, FUR, who, coat(a, b))
    w.tube(root + way * 126, way, 12, 20, 21, IRON, who + 1)
    w.tube(root + way * 136, way, LONG - 136, 25, 25, BRASS, who + 2, lambda end, s, turn, r: (
        ((end == 2) & (r < 19), INK), ((end == 2) & (r < 17), GLASS[1 + lit]), ((end == 2) & (r < 12), GLASS[2 + lit]), ((end == 2) & (r < 6.5), WHITE if lit else SKY)))
    w.tube(root + way * 20, way, 7, 21.5, 22.5, BRASS, who + 3)


def works(front, lift, spread, sunk=0, back=(0, 0), lit=0):
    """The whole thing: `front` degrees on the floor, `lift` degrees up, how far the ears lean apart, how far each is thrown back."""
    a, e = math.radians(front), math.radians(lift)
    f = np.array((math.cos(a), 0, math.sin(a)))
    s = np.array((-f[2], 0, f[0]))
    w = Works(0)
    hub = UP * (HUB - sunk)
    # The drum: black, with golden rims and a cyan eye on both ends, on two paws.
    for k, side in enumerate((-1, 1)):
        w.tube(hub + s * side * 4, s * side, 28, 30, 30, IRON, 1 + k)
        w.tube(hub + s * side * 30, s * side, 8, 34, 31, BRASS, 3 + k, lambda end, q, turn, r: (((end == 2) & (r < 22), INK), ((end == 2) & (r < 20), GLASS[1]), ((end == 2) & (r < 15), GLASS[3]), ((end == 2) & (r < 7), WHITE)))
    # An eye on the front and back as well, so that it looks the same from everywhere.
    for k, side in enumerate((-1, 1)):
        w.tube(hub + f * side * 24, f * side, 9, 19, 17, BRASS, 5 + k, lambda end, q, turn, r: (((end == 2) & (r < 13), INK), ((end == 2) & (r < 11.4), GLASS[1]), ((end == 2) & (r < 8), GLASS[3]), ((end == 2) & (r < 3.6), WHITE)))
    for k, side in enumerate((-1, 1)):
        foot = s * side * 34 - UP * sunk
        w.egg(foot + UP * 12, np.stack([s * 17, UP * 16, f * 30]), FUR, 8 + k)
        for t in (-1, 0, 1):
            w.egg(foot + UP * 8 + f * 25 + s * t * 10, np.stack([s * 7.5, UP * 9, f * 11]), IRON, 10 + k * 3 + t + 1)
    for k, side in enumerate((-1, 1)):
        way = unit(f * math.cos(e) + UP * math.sin(e) + s * side * spread)
        barrel(w, hub + s * side * 19 + way * (16 - back[k]), way, side, 20 + k * 10, lit)
    return w.canvas()


def ears(i):
    return works(90, 88, .2, (190, 118, 46, 0)[i], lit=i % 2)


def gun(way, i):
    if i < 4:
        c = works(LOOK[way], (64 if way != 'U' else 44, LIFT[way], LIFT[way] + 2, LIFT[way] + 2)[i], .14, 0, ((0, 0), (0, 0), (17, 0), (0, 17))[i], int(i > 0))
        return c
    c = works(LOOK[way], LIFT[way], .14)
    c.on &= shards((i - 3) * .25, 30, 6)
    c.ink(INK)
    return c


def hare(way, i):
    """A running hare, made to fly: ears back, legs stretched or gathered under it."""
    a = math.radians({'R': 0, 'DR': 42, 'D': 80, 'UR': -42, 'U': -84}[way])
    f = np.array((math.cos(a), -.06, math.sin(a)))
    s = np.array((-math.sin(a), 0, math.cos(a)))
    u = unit(np.cross(s, f)) * (1 if np.cross(s, f)[1] > 0 else -1)
    w, long = Works(), (1.12, .9)[i]
    at = lambda x, y, z: f * x + u * y + s * z
    axes = lambda x, y, z: np.stack([f * x, u * y, s * z])
    w.egg(at(-3, 0, 0), axes(25 * long, 14 / long ** .5, 13), FUR, 1)
    w.egg(at(-15 * long, 1, 0), axes(15, 15, 14), FUR, 1)
    w.egg(at(25 * long, 9, 0), axes(14, 11.5, 11), FUR, 2)
    w.egg(at(37 * long, 6, 0), axes(6, 5.6, 6), FUR, 2)
    w.egg(at(-33 * long, 5, 0), axes(8.5, 8.5, 8.5), FUR, 3)
    w.tube(at(11 * long, 3, 0), f, 6, 13, 13, BRASS, 4)
    for z in (-1, 1):
        w.egg(at(30 * long, 12, z * 9), axes(3.6, 4.2, 2.6), (INK, TEAL, CYAN, CYAN, WHITE), 5)
        w.spike(at(20 * long, 18, z * 5), -f + u * (.42 if i else .16) + s * z * .16, 40, 6.4, 6 + (z > 0), lambda k: FUR if k < .7 else BRASS, fat=.5)
        reach = 1 if i == 0 else -.5
        w.spike(at(13 * long, -8, z * 8), f * reach - u * (.35 if i == 0 else .9), 24, 5.6, 8 + (z > 0), lambda k: FUR if k < .55 else IRON, fat=.36)
        w.spike(at(-17 * long, -7, z * 9), -f * reach - u * (.35 if i == 0 else .7), 27, 7, 10 + (z > 0), lambda k: FUR if k < .6 else IRON, fat=.36)
    return w.canvas()


def curl(c, a, r, long, wide, bend, tones):
    tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r * .88, a + bend * .012, long, wide, bend, tones)


def muzzle(i):
    c, r = Canvas(), (24, 40, 44, 34)[i]
    for k in range(9):
        a = k / 9 * math.tau + .25 * i
        curl(c, a, r * (.1 + .24 * i), r * (1.05 if k % 2 else .78), (11, 12, 9, 5)[i], 9, (TEAL, CYAN, WHITE) if k % 3 else (BRONZE, SUN, WHITE))
    if i < 2:
        disc(c, OX, OY, r * .5, ((1, CYAN), (.78, SKY), (.5, WHITE)))
    c.ink(INK)
    return c


def pop(i):
    c, r = Canvas(), (30, 44, 50, 55, 58)[i]
    for k in range(10):
        a = k / 10 * math.tau + .2
        curl(c, a, r * (.12, .4, .62, .8, .94)[i], r * (.95, .84, .62, .42, .26)[i], (12, 12, 10, 7, 4)[i], 10, (TEAL, CYAN, WHITE) if k % 2 else (BRONZE, SUN, WHITE))
    if i == 0:
        disc(c, OX, OY, r * .6, ((1, SUN), (.7, WHITE)))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(4)
    r = (54, 86, 94, 102, 109, 115, 119)[i]
    for k in range(17):
        a = k / 17 * math.tau + rng.uniform(-.1, .1) + i * .09
        curl(c, a, r * (.2 if i < 2 else .5 + .07 * i), r * rng.uniform(.66, .95) * (1 if i < 4 else .72), (19, 21, 18, 15, 11, 7, 4)[i], 22, ((TEAL, CYAN, WHITE), (SHADE, SNOW, WHITE), (BRONZE, GOLD, CREAM))[k % 3])
    if i < 2:
        disc(c, OX, OY, r * .76, ((1, GOLD), (.86, SUN), (.62, WHITE)), .92)
    c.ink(INK)
    return c


def tuft(i):
    c = Canvas()
    for k in range(4 - i // 2):
        tongue(c, OX, OY + 4, -math.pi / 2 + (k - 1.4) * .62 + i * .8, (17, 15, 12, 9)[i], 5, 4, (SHADE, WHITE))
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (8, 6.4, 4.8, 3.2)[i]
    for rr, tone in ((r, CYAN if i % 2 else GOLD), (r * .5, WHITE)):
        c.put((np.abs(XX - OX) ** .7 + np.abs(YY - OY) ** .7) < rr ** .7 * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'ears': (ears, 4), 'muzzle': (muzzle, 4), 'pop': (pop, 5), 'burst': (burst, 7), 'tuft': (tuft, 4), 'spark': (spark, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('hare-cannon', {**clips, **{f'gun-{way}': [(gun, way, i) for i in range(7)] for way in LOOK}, **{f'hare-{way}': [(hare, way, i) for i in range(2)] for way in LOOK}})


if __name__ == '__main__':
    main()
