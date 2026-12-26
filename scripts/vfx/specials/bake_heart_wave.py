"""Bakes the heart of water of the frog king's special (AW20, move 365) into the pixel part pack `heart-wave`.

    python scripts/vfx/specials/bake_heart_wave.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  heart             a big heart of water with a golden crown: swells (3), wobbles (2), leans over (1), flops down (1); 7
  wave-<way>        a wave whose crest is that heart, rolling to R, DR, D, UR, U: gets up (1), rolls (3); 4 each
  clap              the same behind the foe, seen from before: gets up (2), towers (1), its two halves clap down left and right
                    of the foe (2), run out (3); 8
  pool              what is left on the floor: spreads (2), ripples (2), dries (3); 7
  burst             the blow: water and small hearts, hollow (7)
  pad               a lily pad with a flower: comes up (1), floats (2), sinks (2); 5
  heartlet, drop    what flies (4 each)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, rgb, tongue

INK, NAVY, BLUE, AZURE, AQUA, ICE, WHITE = rgb('0c1230', '1b3a92', '1470e0', '10a4ff', '66e6ff', 'c6fbff', 'ffffff')
UMBER, BRONZE, GOLD, SUN, PALE = rgb('74461a', 'bf8426', 'fcc048', 'ffdc7a', 'fff6cc')
MOSS, FERN, LEAF, LIME = rgb('1f4a44', '34705e', '5ca684', '9cdcaa')
ROSE, PINK, CREAM = rgb('d05a86', 'ff9cbc', 'fff0e2')
WATER, BRIGHT, FOAM, TRIM = (NAVY, BLUE, AZURE, AZURE, AQUA), (BLUE, AZURE, AQUA, ICE, WHITE), (AZURE, AQUA, ICE, WHITE, WHITE), (UMBER, BRONZE, GOLD, SUN, PALE)
UP = np.array((0, 1.0, 0))
WAYS = {'R': 38, 'DR': 60, 'D': 86, 'UR': -46, 'U': -80}  # it shows its face a little even when it goes straight to the side

_t = np.linspace(0, math.tau, 1441)
_x, _y = np.sin(_t) ** 3, (13 * np.cos(_t) - 5 * np.cos(2 * _t) - 2 * np.cos(3 * _t) - np.cos(4 * _t)) / 16 + .1
_a, _r = np.arctan2(_y, _x), np.hypot(_x, _y)
_o = np.argsort(_a)


def in_heart(x, y):
    """How far out a point is in a heart from -1 to 1 (y up): 1 is its edge."""
    return np.hypot(x, y) / np.interp(np.arctan2(y, x), _a[_o], _r[_o], period=math.tau)


def crown_flat(c, x, y, w, turn=0):
    p = lambda u, v: (x + (u * math.cos(turn) - v * math.sin(turn)) * w, y + (u * math.sin(turn) + v * math.cos(turn)) * w)
    k = Canvas()
    k.poly([p(-1, .3), p(-1.2, -.8), p(-.55, -.25), p(0, -1.15), p(.55, -.25), p(1.2, -.8), p(1, .3), p(0, .5)], BRONZE)
    k.poly([p(-.94, .2), p(-1.1, -.62), p(-.55, -.12), p(0, -.95), p(.3, -.5), p(.1, .4)], GOLD)
    k.poly([p(-.9, .02), p(-1.02, -.5), p(-.6, -.04), p(-.5, .14)], SUN)
    for u, v in ((-1.2, -.86), (0, -1.22), (1.2, -.86)):
        q = p(u, v)
        disc(k, *q, w * .19, ((1, GOLD), (.6, PALE)))
    disc(k, *p(0, .06), w * .24, ((1.2, UMBER), (1, AZURE), (.5, ICE)))
    k.ink(INK)
    c.put(k.on, INK)
    c.rgb[k.on] = k.rgb[k.on]


def heart(i):
    c = Canvas()
    w, h, turn = ((20, 18, 0), (46, 42, -.05), (76, 70, .04), (82, 73, -.05), (76, 79, .05), (84, 66, .34), (98, 40, .5))[i]
    x, y = XX - OX, OY - YY
    a = np.arctan2(y, x)
    x, y = (x * math.cos(turn) - y * math.sin(turn)) / w, (x * math.sin(turn) + y * math.cos(turn)) / h
    k = in_heart(x, y) / (1 + .022 * np.sin(a * 6 + i * 1.9) + .014 * np.sin(a * 11 - i))
    c.put(k < 1, ICE)
    c.put(k < .955, NAVY)
    # Rounder and lighter to the upper left.
    for off, lim, tone in ((.05, .9, BLUE), (.09, .78, AZURE), (.2, .5, AQUA)):
        c.put((in_heart(x + off, y - off) < lim) & (k < .92), tone)
    ring = in_heart(x + .04, y + .03)
    c.put((np.abs(ring - .74 - .02 * np.sin(a * 8 + i)) < .025) & (a < -.1) & (a > -2.2), AQUA)  # light that comes through it below
    c.put((np.abs(ring - .55 - .02 * np.sin(a * 7 - i)) < .018) & (a < -.5) & (a > -1.9), AZURE)
    glint = np.hypot((x + .5) / .24, (y - .5) / .15)
    c.put((glint < 1) & (k < .84), WHITE)
    c.put(np.hypot((x + .7) / .08, (y - .2) / .09) < 1, WHITE)
    c.put((np.hypot((x - .36) / .15, (y - .56) / .08) < 1) & (k < .84), ICE)
    rng = random.Random(2)
    for q in range(9):  # bubbles in it
        bx, by, r = rng.uniform(-.5, .5), rng.uniform(-.6, .3), rng.uniform(2, 4.4)
        px, py = OX + (bx * w * math.cos(turn) + by * h * math.sin(turn)), OY - (-bx * w * math.sin(turn) + by * h * math.cos(turn)) - (i * 4) % 9
        if w > 40:
            disc(c, px, py, r, ((1, AQUA), (.6, WHITE)))
    c.ink(INK)
    if i > 0:
        crown_flat(c, OX + math.sin(turn) * h * .82, OY - math.cos(turn) * h * .74 - (3 if i < 5 else 0), w * .27, turn)
    if i > 4:  # it begins to run
        for q in range(7):
            u = q / 3 - 1
            tongue(c, OX + u * w * .8 + 16, OY + h * .45 + 8 - 8 * abs(u), 1.2 - u * .5, 26 + 6 * (q % 3), 7, 5, (BLUE, AQUA, WHITE))
        c.ink(INK)
    return c


def wave(way, i, tall=1.0, lean=1.0, split=0.0, wide=1.0):
    """A bank of water; out of it a round heart that leans the way it goes. `split`: its two halves fall apart, left and right."""
    a = math.radians(WAYS[way])
    s = Scene(INK, .4, 0)
    A, S = np.array((math.cos(a), 0, math.sin(a))), np.array((-math.sin(a), 0, math.cos(a)))
    if way == 'D':
        S = -S
    W, Hh, base = 92 * wide, 82 * tall, 74 * tall
    rng = random.Random(i * 5 + 1)
    # The heart: two skins over the same outline, full in the middle.
    x, y = [q.ravel() for q in np.meshgrid(np.linspace(-1.02, 1.02, 520), np.linspace(-1.02, 1.02, 520))]
    k = in_heart(x, y)
    on = k < 1
    x, y, k = x[on], y[on], k[on]

    def skin(x, y, side):
        k = np.clip(in_heart(x, y), 0, 1)
        u, z = base + y * Hh, x * W
        f = lean * (30 * np.clip(u / 150, 0, 1.3) ** 2.2 - 6) + side * 25 * np.sqrt(np.maximum(0, 1 - k ** 2.6))
        if split:  # each half turns outwards round the point of the heart
            b, h = split * np.where(x < 0, -1, 1), u - base + Hh * .9
            z, u = z * np.cos(b) + h * np.sin(b), base - Hh * .9 + np.maximum(4, h * np.cos(b) - z * np.sin(b)) + 14
        return z[:, None] * S + u[:, None] * UP + f[:, None] * A

    for side in (1, -1):
        p, e = skin(x, y, side), 1e-3
        inner = np.where(k > .985, .985 / np.maximum(k, 1e-6), 1)
        px, py = x * inner, y * inner
        n = np.cross(skin(px + e, py, side) - skin(px, py, side), skin(px, py + e, side) - skin(px, py, side))
        n *= np.where((n @ A) * side < 0, -1, 1)[:, None]
        n[k > .93] += (np.sign(x)[:, None] * S * .4 + UP * .5)[k > .93] * np.linalg.norm(n[k > .93], axis=1, keepdims=True)
        run = np.arctan2(y, x)
        rows = np.where(k > .9 + .03 * np.sin(run * 9 + i * 2), 2, np.where(np.abs(k - .7 - .03 * np.sin(run * 7 - i * 2)) < .035, 1, np.where((np.abs(k - .46 - .04 * np.sin(run * 5 + i * 2)) < .03), 1, 0)))
        if side > 0:
            rows = np.where((np.hypot((x + .45) / .2, (y - .42) / .13) < 1), 3, rows)
        s.sheet(p, n, (WATER, BRIGHT, FOAM, (WHITE,) * 5), 1, rows=rows)
    q = np.linspace(-math.pi / 2, math.pi * 1.5, 150)
    edge = np.interp(q, _a[_o], _r[_o], period=math.tau) * .985
    rim = skin(np.cos(q) * edge, np.sin(q) * edge, 0)
    for j, at in enumerate(rim):  # foam runs round its edge
        if j < 149 and np.linalg.norm(rim[j + 1] - at) < 30:
            s.limb([at, rim[j + 1]], [6.4 + 1.6 * math.sin(j * .8 + i * 2)] * 2, 1, FOAM)
    if split:
        for side in (-1, 1):
            cut = skin(np.full(24, side * 1e-3), np.linspace(-1, .42, 24), 0)
            s.limb(list(cut), [7.5] * 24, 1, FOAM)
    # The bank it grows out of, foam before and behind.
    for z, r, h in ((0, 58, 44), (-50, 40, 30), (50, 40, 30), (-84, 28, 18), (84, 28, 18)):
        z, h = z * wide * (1 + .3 * split), h * min(1, tall) * (1 - .3 * split)
        s.egg(S * z - A * 8, (S * r * 1.1, UP * h, A * 38), WATER, 2, lambda q: ((np.abs(np.sin(q[0] * 3 + q[1] * 5 + i)) < .16, BRIGHT),))
    for j in range(26):
        z = (j / 25 * 2 - 1) * 102 * wide * (1 + .3 * split)
        edge = math.sqrt(max(.05, 1 - (z / (116 * wide * (1 + .3 * split))) ** 2))
        for side in (1, -1):
            s.egg(S * z + A * (side * 38 * edge + (6 if side > 0 else -6)) + UP * rng.uniform(2, 7), rng.uniform(6.5, 11) * (1.15 if side > 0 else .9), FOAM if rng.random() < .55 else BRIGHT, 3)
    for j in range(5):  # tongues of foam that lick forward
        z = (j / 2 - 1) * 70 * wide
        s.spike(S * z + A * 34 + UP * 6, A + UP * .75 + S * rng.uniform(-.2, .2), rng.uniform(28, 42), 10, 4 + j, FOAM, bend=-UP * 14)
    if not split:  # the crown sits in the dip of the heart
        top = base + .6 * Hh
        q = UP * (top + 12) + A * lean * (30 * (top / 150) ** 2.2 - 4)
        s.limb([q + (S * math.cos(b) + A * math.sin(b)) * 21 for b in np.linspace(0, math.tau, 26)], [4.6] * 26, 20, TRIM)
        for j in range(6):
            b = j * math.tau / 6 + .3
            out = S * math.cos(b) + A * math.sin(b)
            s.spike(q + out * 21, UP + out * .25, 29, 7, 21 + j, TRIM, fat=.7)
            s.egg(q + out * 25 + UP * 3, 4, BRIGHT, 27)
    return s.canvas()


def clap(i):
    if i < 5:
        c = wave('D', i, (.6, .92, 1.08, 1.0, .68)[i], (.5, .6, 1, .6, .4)[i], (0, 0, .07, .82, 1.12)[i], (.92, 1, 1.04, .92, .84)[i])
        if i > 2:  # what it throws up when it claps
            rng = random.Random(i)
            for k in range(14):
                side = 1 if k % 2 else -1
                x, y = OX + side * rng.uniform(100, 166), OY - rng.uniform(4, 40)
                tongue(c, x, y, -math.pi / 2 + side * rng.uniform(-.2, .35), rng.uniform(40, 84) * (1 if i == 3 else .7), rng.uniform(8, 13), side * 12, (BLUE, AQUA, WHITE) if k % 3 else (NAVY, AZURE, ICE))
            c.ink(INK)
        return c
    c, rng = Canvas(), random.Random(4)
    for k in range(18):
        u = k / 17 * 2 - 1
        x, y = OX + u * 158, OY - 8 + 16 * (k % 2)
        r = (22, 15, 8)[i - 5] * rng.uniform(.7, 1.2) * (.6 + .4 * abs(u))
        disc(c, x, y, r, ((1, NAVY), (.86, BLUE), (.62, AZURE)), .7)
        disc(c, x - r * .2, y - r * .3, r * .5, ((1, ICE), (.6, WHITE)), .7)
        if k % 2:
            tongue(c, x, y - r * .4, -math.pi / 2 + u * .5, (44, 26, 12)[i - 5] * rng.uniform(.6, 1.1), (9, 6, 4)[i - 5], u * 10, (BLUE, AQUA, WHITE))
    c.ink(INK)
    return c


def pool(i):
    c = Canvas()
    r = (96, 138, 146, 148, 132, 98, 52)[i]
    a, d = np.arctan2((YY - OY) / .48, XX - OX), np.hypot(XX - OX, (YY - OY) / .48)
    edge = r * (1 + .05 * np.sin(a * 5 + 2) + .04 * np.sin(a * 8 - i * .8) + .025 * np.sin(a * 14 + i * 1.3))
    for share, tone in ((1, WHITE), (.95, AQUA), (.9, AZURE), (.8, BLUE)):
        c.put(d < edge * share, tone)
    x, y = (XX - OX) / edge, -(YY - OY) / .48 / edge
    k = in_heart(x, y)  # hearts for ripples
    for lim, half, tone in ((.62, .03, AQUA), (.42, .035, AZURE), (.2, .05, AQUA)):
        c.put(np.abs(k - lim - .03 * (i % 2)) < half, tone)
    c.put((np.abs(d / edge - .84) < .02) & (a < -1.7) & (a > -2.8), WHITE)
    c.ink(INK)
    return c


def small_heart(c, x, y, r, turn=0.0, tones=(BLUE, AZURE, AQUA)):
    px, py = (XX - x) / r, (y - YY) / r
    px, py = px * math.cos(turn) - py * math.sin(turn), px * math.sin(turn) + py * math.cos(turn)
    k = in_heart(px, py)
    c.put(k < 1, tones[0])
    c.put(in_heart(px + .06, py - .06) < .82, tones[1])
    c.put(in_heart(px + .2, py - .2) < .5, tones[2])
    c.put(np.hypot(px + .42, py - .42) < .2, WHITE)


def burst(i):
    c, rng = Canvas(), random.Random(31)
    r = (62, 98, 110, 119, 126, 131, 134)[i]
    start = r * ((.12, .2)[i] if i < 2 else .47 + .07 * i)
    for k in range(16):
        a = k / 16 * math.tau + rng.uniform(-.09, .09)
        long = (r * rng.uniform(.9, 1.2) - start * .5) * (1 if i < 3 else 1 - .14 * (i - 2))
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, long * .9, (19, 21, 18, 14, 10, 7, 4)[i], rng.choice((-14, 14)), (ROSE, PINK, CREAM) if k % 4 == 1 else (AZURE, AQUA, WHITE) if k % 2 else (BLUE, ICE, WHITE))
    c.ink(INK)
    if i:
        for k in range(8):
            a = (k + .5) / 8 * math.tau
            small_heart(c, OX + math.cos(a) * r * 1.12, OY + math.sin(a) * r * .98, (12, 17, 17, 15, 13, 10, 7)[i] * (1 if k % 2 else .74), (k - 4) * .12, (ROSE, PINK, CREAM) if k % 2 else (BLUE, AZURE, AQUA))
    if i < 2:
        k = in_heart((XX - OX) / (r * .8), (OY - YY) / (r * .76))
        for share, tone in ((1, AQUA), (.84, ICE), (.62, WHITE)):
            c.put(k < share, tone)
    c.ink(INK)
    return c


def pad(i):
    c = Canvas()
    r, sink = (20, 31, 31, 24, 12)[i], (0, 0, 2, 3, 4)[i]
    x, y = XX - OX, (YY - OY - sink) / .5
    a, d = np.arctan2(y, x), np.hypot(x, y)
    c.put(np.abs(d - r * 1.25) < 2.2, AQUA)
    on = (d < r) & ~((np.abs(a - .7) < .24) & (d > r * .16))
    low = (np.hypot(x, y - 6) < r) & ~((np.abs(np.arctan2(y - 6, x) - .7) < .24) & (np.hypot(x, y - 6) > r * .16))
    c.put(low, MOSS)
    c.put(on, FERN)
    c.put(on & (d < r * .92) & (np.hypot(x + 3, y + 4) < r * .9), LEAF)
    c.put(on & (np.abs(((a / math.tau * 9) % 1) - .5) < .06) & (d > r * .2) & (d < r * .86), LIME)
    if i < 4:  # its flower
        big = (.6, 1, 1.05, .7)[i]
        for turn in (-1.15, 1.15, -.62, .62, 0):
            tongue(c, OX - 5, OY + sink - 2, -math.pi / 2 + turn, 25 * big * (1 - .2 * abs(turn)), 7.4 * big, 0, (ROSE, PINK, CREAM))
        disc(c, OX - 5, OY + sink - 5, 4 * big, ((1, BRONZE), (.7, SUN)))
    c.ink(INK)
    return c


def heartlet(i):
    c = Canvas()
    small_heart(c, OX, OY, (15, 13, 10, 6.4)[i], (-.2, .15, -.1, .2)[i], (BLUE, AZURE, AQUA) if i % 2 == 0 else (ROSE, PINK, CREAM))
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (10, 8.4, 6.6, 4.6)[i]
    a = (.9, 1.2, 1.6, 2)[i]
    tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a + math.pi, r * 3.1, r, 2, (BLUE, AZURE, AQUA))
    disc(c, OX + math.cos(a) * r * .3, OY + math.sin(a) * r * .3, r, ((1, BLUE), (.8, AZURE), (.5, AQUA)))
    disc(c, OX - r * .2, OY - r * .14, r * .32, ((1, WHITE),))
    c.ink(INK)
    return c


def main():
    clips = {f'wave-{way}': [(wave, way, 0, .7, .4)] + [(wave, way, i, 1 + .05 * (i == 2), 1 + .15 * (i - 2)) for i in (1, 2, 3)] for way in WAYS}
    clips.update({name: [(maker, i) for i in range(n)] for name, maker, n in (('heart', heart, 7), ('clap', clap, 8), ('pool', pool, 7), ('burst', burst, 7), ('pad', pad, 5), ('heartlet', heartlet, 4), ('drop', drop, 4))})
    bake('heart-wave', clips)


if __name__ == '__main__':
    main()
