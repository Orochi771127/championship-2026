"""Bakes the target of cloud and the hare rockets of the running hare's special (AW46, move 435) into the pixel part pack
`cloud-target`.

    python scripts/vfx/specials/bake_cloud_target.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  target            three rings of cloud, white, lime and gold, written into the air one after the other (7: 3 + 3 + 1), stand (2),
                    shot through (1), blown away (4); the pivot is the bull's eye; 14
  rocket            a rocket with the ears of a hare, from 90 degrees up to 90 degrees down (13), and once more, its flame longer (13)
  burst             the blow: cloud and lime rays, hollow (7)
  pop               a smaller one, for the later hits (5)
  puff, spark       a loose piece of cloud, a spark (5, 4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from pixel_kit import OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, NIGHT, COAL, IRON, STEEL = rgb('1c2016', '20241e', '383e34', '586050', '8a9480')
MOSS, FOG, MIST, MILK, WHITE = rgb('8a9a84', 'bccab4', 'e2ebd8', 'f9fdf2', 'ffffff')
FERN, LEAF, LIME, ACID, PALE = rgb('4c7c0c', '7cba12', 'b0f01e', 'dcff6a', 'f8ffd2')
UMBER, BRONZE, GOLD, SUN, CREAM = rgb('8a5a10', 'cc9018', 'fcc42c', 'ffe47a', 'fffbdc')
CLOUD, GREEN, BRASS, DARK = (MOSS, FOG, MIST, MILK, WHITE), (FERN, LEAF, LIME, ACID, PALE), (UMBER, BRONZE, GOLD, SUN, CREAM), (NIGHT, COAL, IRON, STEEL, STEEL)
RINGS = ((106, 15, CLOUD, 78), (66, 13.5, GREEN, 54), (29, 12.5, BRASS, 25))  # radius, thickness, colours, pieces


def target(i):
    s, rng = Scene(INK, .1), random.Random(3)
    drawn = ((.34, 0, 0), (.67, 0, 0), (1, 0, 0), (1, .34, 0), (1, .67, 0), (1, 1, 0), (1, 1, 1))[i] if i < 7 else (1, 1, 1)
    hit = i - 9  # 0: just shot through; then blown away
    for ring, (r, thick, tones, n) in enumerate(RINGS):
        for k in range(n):
            size, own, turn, row = rng.uniform(.62, 1.3), rng.random(), rng.uniform(-1, 1), k % 3
            off = (0, .62, -.62)[row] * thick * rng.uniform(.6, 1.2)
            if row:
                size *= .8
            if k / n > drawn[ring] - 1e-6:
                continue
            a, rr = -math.pi / 2 + (k + .4 * turn) / n * math.tau, r + off + (1.8 * math.sin(k * 1.9 + i * 3) if i in (7, 8) else 0)
            head = 1 + .34 * max(0, 1 - abs(k / n - drawn[ring]) * n / 5) if i < 7 and drawn[ring] < 1 else 1
            if hit >= 0:
                size *= (1.06, 1, .86, .66, .42)[hit]
                rr += ((16, 44, 66, 82, 94), (10, 34, 56, 74, 88), (3, 22, 44, 62, 76))[2 - ring][hit] * (.7 + .5 * own)
                a += turn * .05 * hit
                if hit > 1 and own < (hit - 1) * .24:
                    continue
            s.egg((math.cos(a) * rr, -math.sin(a) * rr, -ring * 2 + 5 * own), thick * size * head, tones, 1 + ring)
    return s.canvas()


def rocket(i, flame):
    s, a = Scene(INK, .1), math.radians(-90 + i * 15)
    A = np.array((math.cos(a), -math.sin(a), 0))
    U = np.array((math.sin(a), math.cos(a), 0))
    N = np.array((0, 0, 1.0))
    # The body, white with a black belt and lime; its nose of gold.
    s.egg(A * -2, (A * 32, U * 14, N * 14), CLOUD, 1, lambda q: ((np.abs(q[0] + .52) < .15, DARK), (np.abs(q[0] + .22) < .1, GREEN), (q[0] > .62, BRASS)))
    s.egg(A * 12 + U * 3 + N * 11, 5.4, DARK, 2)
    s.egg(A * 12.6 + U * 2.6 + N * 14, 3.8, GREEN, 2)
    s.egg(A * 13.4 + U * 4 + N * 17, 1.5, (WHITE,) * 5, 2)
    # Two ears, laid back by the wind, lime inside, with tips of gold; two feet for fins.
    for k, (u, long) in enumerate(((8, 48), (3, 40))):
        w = unit(-A + U * (.62 - k * .3))
        s.spike(A * 10 + U * u + N * (4 - k * 9), w, long, 8.4, 3 + k, lambda v: BRASS if v > .78 else CLOUD, fat=.5)
        if k == 0:
            s.spike(A * 4 + U * (u + 4) + N * 10, w, long * .62, 4, 5, GREEN, fat=.5)
    for b in (-1, 1):
        s.spike(A * -20 - U * 9 + N * b * 5, unit(-A - U * .7), 20, 7, 6 + (b > 0), CLOUD if b > 0 else BRASS, fat=.5)
    long = 46 if flame else 32
    for u, q, r in ((0, 1, 9), (5, .6, 6), (-5, .6, 6)):
        s.spike(A * -31 + U * u, -A + U * u * .03, long * q, r, 9, lambda v: (WHITE,) * 5 if v < .3 else (ACID, ACID, PALE, WHITE, WHITE) if v < .6 else GREEN, fat=.66)
    return s.canvas()


def rays(i, r, n, seed, flash):
    c, rng = Canvas(), random.Random(seed)
    thin = (1, 1, .84, .68, .5, .34, .2)[i]
    for k in range(n):
        a, kind = k / n * math.tau + rng.uniform(-.06, .06), k % 3
        start = r * (.16 if i < flash else .46 + .075 * i)
        tones = ((MOSS, MIST, WHITE), (LEAF, LIME, PALE), (BRONZE, SUN, WHITE))[kind]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .9, a, r * ((.8, .92, .6)[kind] if i < 4 else .46) * rng.uniform(.9, 1.1), r * (.2, .14, .11)[kind] * thin, r * .1 * (1 if k % 2 else -1), tones)
    if i < flash:
        ang, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .92)
        jag = .74 + .26 * np.abs((ang / math.tau * 10 + .2) % 1 - .5) * 2
        for share, tone in ((.92, LIME), (.76, ACID), (.56, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def burst(i):
    return rays(i, (58, 94, 102, 110, 117, 122, 125)[i], 21, 5, 2)


def pop(i):
    return rays((0, 2, 3, 5, 6)[i], (40, 48, 54, 59, 62)[i], 12, 9, 1)


def puff(i):
    s, rng, r = Scene(INK, .3), random.Random(6), (10, 16, 18, 13, 7)[i]
    n, off = (5, 7, 8, 8, 7)[i], (6, 12, 17, 22, 26)[i]
    for k in range(n):
        a = k / n * math.tau + i * .2
        s.egg((math.cos(a) * off, math.sin(a) * off * .72, 0), r * rng.uniform(.62, .95), CLOUD if (k + i) % 4 else GREEN, 1)
    if i < 3:
        s.egg((0, 0, 4), r, CLOUD, 1)
    return s.canvas()


def spark(i):
    c, r = Canvas(), (15, 13, 10, 6)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, LEAF if i % 2 == 0 else BRONZE), (.76, LIME if i % 2 == 0 else SUN), (.42, WHITE)):
        c.put(np.minimum(x + y * 3.2, x * 3.2 + y) < r * share * 1.1, tone)
    c.ink(INK)
    return c


def main():
    clips = {'target': [(target, i) for i in range(14)], 'rocket': [(rocket, i, f) for f in (0, 1) for i in range(13)]}
    for name, maker, n in (('burst', burst, 7), ('pop', pop, 5), ('puff', puff, 5), ('spark', spark, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('cloud-target', clips)


if __name__ == '__main__':
    main()
