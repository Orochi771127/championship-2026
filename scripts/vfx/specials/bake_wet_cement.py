"""Bakes the building site of the rusty mud hopper's special (MA47, move 242) into the pixel part pack `wet-cement`.

    python scripts/vfx/specials/bake_wet_cement.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  bar-f, bar-s      a barrier with black and yellow stripes and two lamps, its board to the viewer and to the side: tips down (1),
                    stands (1), is knocked over (1), goes to pieces (2); 5 each
  drum              a giant mixer drum on a steel frame with wheels, its mouth to the right, the pivot is the foot of the frame:
                    comes up (2), turns (3), pours (3), tips back up (1), knocks (1), stands empty (1), goes to pieces (4); 15
  block-b, block-f  the cement round the foe, the half behind it and the half before it: rises, wet (4), sets (1), is set (1), is
                    cracked (1), crumbles (4); 11 each
  pour              the stream from the drum, the pivot is its upper end: its head falls (1), runs (3), its tail (1); 5
  burst             the blow: broken cement and light, hollow (7)
  lump, drop        bits of cement, drops (4 each)
"""
import math
import random

import numpy as np

from bake_charcoal_kiln import cells
from bake_falling_castle import apart, facets
from bake_thunder_paw import unit
from bake_toy_fortress import Works
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb

INK = rgb('1c1416')[0]
RUST = rgb('6a2410', 'a83c12', 'e8601c', 'ff8a3a', 'ffc08a')
CREAM = rgb('a07c66', 'd2ae90', 'f4d8b8', 'fdeeda', 'ffffff')
STEEL = rgb('2c2830', '4a4450', '726b78', '9c95a2', 'cbc6ce')
YELLOW = rgb('a88410', 'dcb80e', 'fff02a', 'fff87c', 'ffffd8')
BLACK = rgb('100c10', '1c171d', '2c262e', '443c46', '625a66')
WET = rgb('5c2c1a', '86462a', 'b46e40', 'd89a62', 'f6cf9e')
SET = rgb('4c4648', '726a6a', '989088', 'bcb4a6', 'e0d8c8')
UP, WIDE, DEEP = np.array((0, 1.0, 0)), 62, 60


def hazard(u, v, size=22):
    return (u + v) % size < size / 2


def barrier(side, i):
    w = Works()
    lean = (-.42, 0, .7, .7, .7)[i]
    long, thick = (np.array((1.0, 0, 0)), np.array((0, 0, 1.0))) if side == 'f' else (unit((-.46, 0, .89)), unit((.89, 0, .46)))
    up = UP * math.cos(lean) + thick * math.sin(lean)
    out = np.cross(long, up) if side == 'f' else np.cross(up, long)
    frame = np.stack([long, up, out])
    at = lambda l, u, o=0: long * l + up * u + out * o
    def board(axis, q):
        yield (axis == 2) & hazard(q[0], q[1]), BLACK
        yield (axis == 2) & ((np.abs(q[1]) > 9.4) | (np.abs(q[0]) > 56.6)), STEEL[3]
    half = 58 if side == 'f' else 56
    for l in (-40, 40):
        for o in (-1, 1):
            foot = at(l, 0) + thick * o * 13
            top = at(l, 60)
            d = unit(top - foot)
            w.box((foot + top) / 2, (4, np.linalg.norm(top - foot) / 2, 2.6), RUST, 1 + (l > 0) * 2 + (o > 0), np.stack([long, d, np.cross(long, d)]))
    w.box(at(0, 48), (half, 11, 3.4), YELLOW, 6, frame, board)
    w.box(at(0, 23), (half - 6, 6, 3), CREAM, 7, frame, lambda axis, q: (((axis == 2) & hazard(q[0], q[1], 26), RUST),))
    for l in (-40, 40):
        w.box(at(l, 61), (6, 3, 5), STEEL, 8, frame)
        w.egg(at(l, 68), np.eye(3) * 6.4, YELLOW if (l > 0) == (i % 2 == 0) else RUST, 9)
    c = w.canvas()
    return apart(c, w.who, (0, 0, 0, .42, .8)[i], 4, 50, 24, 60, 24) if i > 2 else c


SPIN = (0, .1, .2, .47, .73, 1.0, 1.27, 1.53, 1.7, 1.75, 1.8, 1.8, 1.8, 1.8, 1.8)
TILT = (24, 24, 24, 24, 24, -30, -30, -30, 12, -62, 6, 6, 6, 6, 6)


def drum(i):
    w = Works(0 if i < 2 else -1e9)
    sunk, a = (120, 40)[i] if i < 2 else 0, math.radians(TILT[i])
    knock = i == 9
    mid = np.array(((30 if knock else 0), (146 if knock else 160) - sunk, 0), float)
    d, n = np.array((math.cos(a), math.sin(a), 0)), np.array((-math.sin(a), math.cos(a), 0))
    spin = SPIN[i] * math.tau / 3
    # The drum: a cone at the back, a belt, a longer cone to its mouth, with a spiral of its master's colours.
    def shell(off):
        def paint(end, s, turn, r):
            wind = (turn + (s + off) * .034 + spin) / math.tau * 3 % 1
            yield (end == 0) & (wind < .36), CREAM
            yield (end == 0) & (np.abs(wind - .36) < .035), RUST[0]
            yield (end == 0) & (wind > .965), RUST[0]
        return paint
    def belt(end, s, turn, r):
        yield hazard(turn * 56 + spin * 56, s, math.tau * 56 / 15), BLACK
    w.tube(mid - d * 58, d, 38, 30, 54, RUST, 1, shell(0))
    w.tube(mid - d * 64, d, 7, 20, 26, STEEL, 2)
    w.tube(mid - d * 20, d, 24, 56, 56, YELLOW, 3, belt)
    w.tube(mid + d * 4, d, 58, 54, 31, RUST, 4, shell(62))
    w.tube(mid + d * 60, d, 11, 34, 36, STEEL, 5, lambda end, s, turn, r: (((end == 2) & (r < 29), WET[0]), ((end == 2) & (r < 25), INK if i > 7 or i < 2 else WET[1])))
    for k in range(6):
        b = k / 6 * math.tau + spin
        w.egg(mid + d * 66 + (n * math.cos(b) + np.array((0, 0, 1.0)) * math.sin(b)) * 35, np.eye(3) * 4.6, STEEL, 6 + k)
    # The frame: legs before and behind it, an axle with a cap, a ring with a crank, wheels.
    if not knock:
        base = mid * np.array((1, 0, 1))
    else:
        base = np.zeros(3)
    axle = mid + np.array((0, 0, 62.0))
    for z in (-62, 62):
        hub = mid + np.array((0, 0, z))
        for x in (-52, 52):
            foot = base + np.array((x, 10 - sunk, z * .9))
            v = unit(hub - foot)
            f = np.stack([unit(np.cross(v, (0, 0, 1))), v, np.array((0, 0, 1.0))])
            w.box((hub + foot) / 2, (6.4, np.linalg.norm(hub - foot) / 2, 4), STEEL, 20 + (z > 0) * 4 + (x > 0), f)
        w.box(base + np.array((0, 34 - sunk, z)), (44, 5, 3.4), RUST, 28 + (z > 0))
        for x in (-52, 52):
            w.tube(base + np.array((x, 17 - sunk, z - 6)), (0, 0, 1), 13, 19, 19, BLACK, 30 + (z > 0) * 4 + (x > 0), lambda end, s, turn, r: (((end > 0) & (r < 12), STEEL), ((end > 0) & (r < 6), YELLOW)))
    w.tube(axle - (0, 0, 4), (0, 0, 1), 12, 17, 15, STEEL, 40, lambda end, s, turn, r: (((end == 2) & (r < 9), YELLOW),))
    c = w.canvas()
    if i < 2:  # it breaks out of the floor
        for k in range(11):
            u = (k / 10 - .5) * 2
            x, y, up = OX + u * 82, OY + 40 - 12 * u * u, (14, 26, 19)[k % 3]
            c.poly([(x - 12, y + 6), (x - 3 + u * 8, y - up), (x + 12, y + 6)], WET[1])
            c.poly([(x - 12, y + 6), (x - 3 + u * 8, y - up), (x - 1, y + 6)], WET[3])
        c.ink(INK)
    return apart(c, w.who, (.22, .46, .7, .92)[i - 11], 9, 66, 34, 116, 90) if i > 10 else c


def crumble(c, k, seed, size=23, middle=20, wide=66):
    """It breaks along its cracks: lumps that move apart and get smaller."""
    who, mx, my, gap, luck = cells(size, seed)
    out = Canvas()
    solid = c.on & (gap > 1.2 + 9 * k)
    for n in np.unique(who[solid]):
        at = solid & (who == n)
        own = luck[at][0]
        if own < k * 1.1 - .2 or at.sum() < 8:
            continue
        x, y = mx[at][0] - OX, OY - my[at][0]
        far = math.hypot(x, y - middle) or 1
        dx, dy = x / far * wide * k * (.6 + .8 * own), -(y - middle) / far * 30 * k - 44 * k * own * 1.6 + 96 * k * k
        ys, xs = np.nonzero(at)
        tx, ty = np.round(xs + dx).astype(int), np.round(ys + dy).astype(int)
        ok = (tx > 2) & (tx < 437) & (ty > 2) & (ty < 437)
        out.rgb[ty[ok], tx[ok]], out.on[ty[ok], tx[ok]] = c.rgb[ys[ok], xs[ok]], True
    out.ink(INK)
    return out


def block(half, i):
    """x to both sides, `half` -1 behind the foe, 1 before it."""
    w = Works()
    high = (10, 21, 33, 44)[i] if i < 4 else 44
    tones = WET if i < 4 else [(a.astype(int) + b) // 2 for a, b in zip(WET, SET)] if i == 4 else SET
    tones = [np.array(t, np.uint8) for t in tones]
    z = half * DEEP / 2
    grain = np.random.default_rng(5).random((60, 60))
    def face(axis, q):
        top, front = axis == 1, axis == 2
        gx, gz, up = q[0], q[2] + z, q[1] + high / 2
        far = np.hypot(gx, gz * 1.05)
        if i < 4:  # rings run through it from where the stream falls in, with streaks of rust; its edge hangs over
            wave = far + 5 * np.sin(np.arctan2(gz, gx) * 3 + i * 1.7) + 3 * np.sin(np.arctan2(gz, gx) * 5 - i)
            yield top, tones[2]
            yield top & ((wave - i * 6) % 24 < 9), tones[3]
            yield top & ((wave - i * 6) % 24 < 3), tones[4]
            yield top & ((wave - i * 6 + 9) % 48 < 4.4), RUST[1]
            edge = high - 7 - 5 * np.abs(np.sin(gx * .085 + i * .4)) - 4 * np.sin(gx * .21 + i)
            yield front, tones[0]
            yield front & (up > edge - 3), tones[1]
            yield front & (up > edge), tones[2]
            yield front & (up > high - 5), tones[4]
        else:  # smooth, with pebbles in it; rust runs down its front
            speck = grain[(np.abs(gx + 70) // 5).astype(int) % 60, (np.abs(gz * .7 + up + 80) // 4).astype(int) % 60]
            yield top, tones[3]
            yield top & (gx + gz * .8 < -34 + 5 * np.sin(gz * .2)), tones[4]
            yield top & (np.abs((gx * .3 + gz + 90) % 34 - 5) < .9), tones[2]
            yield front, tones[1]
            yield front & (gx < 14 + 4 * np.sin(up * .3)), tones[2]
            yield (top | front) & (speck > .93), tones[2] if i == 4 else SET[1]
            yield (top | front) & (speck < .05), tones[4]
            yield front & (up > high - 3.4), tones[4]
            for x0, long in ((-44, 26), (-22, 15), (5, 33), (30, 19), (49, 28)):
                run = np.abs(gx - x0 - 2 * np.sin(up * .22)) < 4.6 - 3 * np.clip((high - up) / long, 0, 9)
                yield front & run, RUST[1]
                yield front & run & (gx < x0 - 1 - 2 * np.sin(up * .22)), RUST[2]
    w.box((0, high / 2, z), (WIDE, high / 2, DEEP / 2), tones, 1, np.eye(3), face)
    if i < 4:  # bubbles
        rng = np.random.default_rng(3 + i)
        for k in range(7):
            a, far = rng.uniform(.1, math.pi - .1) * half, rng.uniform(26, 54)
            q = 3 + 4 * rng.random()
            w.egg((math.cos(a) * far, high, math.sin(a) * far), np.diag((q * 1.2, q, q * 1.2)), tones, 2)
    c = w.canvas()
    if i > 3:  # its corners are chipped
        for x, y, r in ((-WIDE, high * .8, 6), (WIDE, high * .3, 7), (WIDE, high * .8 + 9, 5), (-WIDE, high * .12, 5)):
            c.on &= np.abs(XX - OX - x) + np.abs(YY - OY - half * DEEP * .3 - DEEP * .3 * (half > 0) + y) > r + 2 * np.sin(YY * 1.3)
        c.ink(INK)
    if i > 5:  # cracks from the knock
        s, rng = Canvas(), random.Random(7 + half)
        for k in range(7):
            x, y = OX + rng.uniform(-14, 14), OY - high * .8 + (6 if half > 0 else -8)
            a = (math.pi * (k + .5) / 7) * half
            for n in range(5):
                a2 = a + rng.uniform(-.6, .6)
                nx, ny = x + math.cos(a2) * 17, y + math.sin(a2) * (10 if n < 2 else 15)
                near_line(s, x, y, nx, ny, 2.4 - n * .36, INK)
                x, y = nx, ny
        c.put(s.on & c.on, INK)
    if i > 6:
        c = crumble(c, (.2, .44, .68, .92)[i - 7], 11 + half)
    return c


def pour(i):
    c, rng = Canvas(), random.Random(3)
    y0, y1 = ((0, 78), (0, 128), (0, 128), (0, 128), (66, 128))[i]
    y = YY - OY
    x = XX - OX - 3 * np.sin(y * .06 - i * 2.1)
    k = np.clip((y - y0) / (y1 - y0), 0, 1)
    half = 13 + 3 * np.sin(y * .1 - i * 2.1) + 2 * np.sin(y * .23 + i)
    if i in (0, 4):
        half *= np.sqrt(np.clip((1 - k) * 7 if i == 0 else k * 5, 0, 1))
    if i:
        half = half + 15 * np.clip((y - 104) / 24, 0, 1) ** 2
    on = (y >= y0) & (y <= y1) & (np.abs(x) < half)
    u = x / np.maximum(half, 1)
    for lo, tone in ((-9, WET[1]), (-.45, WET[2]), (.02, WET[3])):
        c.put(on & (-u + .24 * np.sin(y * .13 - i * 2.1) > lo), tone)
    c.put(on & (np.abs(u + .5 - .12 * np.sin(y * .1 + i)) < .14) & ((y * 1.0 - i * 13) % 39 < 26), WET[4])
    c.put(on & (np.abs(u - .46) < .1) & ((y + i * 13) % 39 < 17), WET[0])
    for n in range(7):
        t = rng.random()
        px, py = OX + rng.choice((-1, 1)) * (17 + 7 * rng.random()), OY + y0 + ((t * 128 + i * 32) % 128) * (y1 - y0) / 128
        disc(c, px, py, 3.6, ((1, WET[2]), (.5, WET[4])))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(16)
    r = (50, 84, 94, 104, 113, 120, 125)[i]
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        spikes = .66 + .34 * np.abs((a / math.tau * 13 + .3 * i) % 1 - .5) * 2
        for share, tone in ((1.15, RUST[1]), (.98, RUST[3]), (.8, YELLOW[2]), (.56, YELLOW[4])):
            c.put(d < r * share * spikes, tone)
        c.ink(INK)
        return c
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.1, .1)
        x, y = OX + math.cos(a) * r * rng.uniform(.84, 1.08), OY + math.sin(a) * r * .88 * rng.uniform(.84, 1.08)
        s = (0, 0, 20, 18, 15, 10.5, 6)[i] * rng.uniform(.6, 1.15)
        if k % 2:  # a splinter of light
            long, wide = s * 1.9, s * .36
            p = lambda f, q: (x + math.cos(a) * f - math.sin(a) * q, y + (math.sin(a) * f + math.cos(a) * q))
            for g, tone in ((1, RUST[2]), (.6, YELLOW[2])):
                c.poly([p(-long * .5 * g, 0), p(0, -wide * g), p(long * g, 0), p(0, wide * g)], tone)
        else:  # a lump of cement
            pts = [(x + math.cos(b + a) * s * q, y + math.sin(b + a) * s * q * .9) for b, q in ((0, 1), (1.1, .8), (2.1, 1.05), (3.3, .84), (4.3, 1), (5.3, .82))]
            c.poly(pts, SET[1])
            c.poly([(px - s * .1, py - s * .12) if px + py < x + y else (x, y) for px, py in pts], SET[3])
            lit = sorted(pts, key=lambda q: q[0] + q[1])[:2]
            c.poly([*lit, (x - s * .1, y - s * .1)], SET[4])
    c.ink(INK)
    return c


def lump(i):
    w, a = Works(), i * 1.4
    axes = np.array(((15 * math.cos(a), 15 * math.sin(a), 0), (-11 * math.sin(a), 11 * math.cos(a), 0), (0, 0, 12)))
    w.egg((0, 0, 0), axes, SET, 1, facets(axes, SET if i % 2 else [RUST[0], *SET[1:]], 5, 11))
    return w.canvas()


def drop(i):
    c, r = Canvas(), (9, 8, 6.4, 4.4)[i]
    for g, off, tone in ((1, 0, WET[1]), (.74, -.16, WET[2]), (.4, -.34, WET[4])):  # round below, a point above
        disc(c, OX + off * r, OY + off * r, r, ((g, tone),))
    c.poly([(OX - r * .8, OY - r * .6), (OX + r * .1, OY - r * 2), (OX + r * .8, OY - r * .6)], WET[2])
    c.ink(INK)
    return c


def main():
    clips = {f'bar-{s}': [(barrier, s, i) for i in range(5)] for s in 'fs'}
    clips |= {'drum': [(drum, i) for i in range(15)], 'block-b': [(block, -1, i) for i in range(11)], 'block-f': [(block, 1, i) for i in range(11)]}
    for name, maker, n in (('pour', pour, 5), ('burst', burst, 7), ('lump', lump, 4), ('drop', drop, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('wet-cement', clips)


if __name__ == '__main__':
    main()
