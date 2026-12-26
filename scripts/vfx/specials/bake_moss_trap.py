"""Bakes the flytrap under the moss of the moss-core guard's special (MA52, move 249) into the pixel part pack `moss-trap`.

    python scripts/vfx/specials/bake_moss_trap.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  carpet            a harmless carpet of moss with white flowers, the pivot is its middle: spreads (3), heaves (2)
  open              its two halves are flung to both sides, a giant flytrap lies under it (3), breathes (1), draws back (1)
  back, front       the trap as it shuts, what is behind the foe and what is before it: rises (1), shut (1), ajar (1), to
                    pieces (2); 5 each
  puff              a cloud of poison spores, hollow in its middle (6)
  bite              the blow: teeth and drops of poison thrown out, hollow (7)
  spore, tuft       a spiky spore and a piece of moss that turn over themselves (4 and 4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, Canvas, bake, rgb, tongue

INK, PINE, FERN, MOSS, LEAF, LIME = rgb('1e2412', '35491a', '55702a', '7f9a34', 'a6bd48', 'd2dc78')
BARK, EARTH, CLAY = rgb('3e2a1e', '64452e', '8c6644')
WINE, FLESH, ROSE, PEACH, SHELL = rgb('6a2c2c', '9c4a3c', 'cf7a58', 'eca67e', 'fbd6b0')
BONE, IVORY, CREAM, WHITE = rgb('b08a68', 'e2bd96', 'fbe6cc', 'ffffff')
ACID, VENOM, YELLOW, GLOW = rgb('6c8a10', 'a8cc18', 'e6f02c', 'fbff9c')
GREENS = ((INK, PINE, FERN, MOSS, LEAF), (PINE, FERN, MOSS, LEAF, LIME), (PINE, PINE, FERN, FERN, MOSS))
SOIL, INSIDE, TOOTH = (BARK, BARK, EARTH, CLAY, CLAY), (WINE, FLESH, ROSE, PEACH, SHELL), (BONE, IVORY, CREAM, CREAM, WHITE)
VEIN, EYES, POISON = (WINE, WINE, FLESH, ROSE, PEACH), (VENOM, YELLOW, YELLOW, YELLOW, GLOW), (ACID, VENOM, VENOM, YELLOW, GLOW)
DOWN, REACH, DEEP = .5, 104, 84  # seen from above; half the width of carpet and trap, and half the depth


def cushions():
    """Where the cushions of moss lie, always the same: x, z, size, colour."""
    rng, rows = random.Random(4), []
    while len(rows) < 210:
        x, z = rng.uniform(-1, 1), rng.uniform(-1, 1)
        if x * x + z * z < 1:
            rows.append((x * REACH, z * DEEP, rng.uniform(9, 15), rng.choice((0, 0, 1, 1, 2))))
    return rows


FLOWERS = ((-62, -26), (38, -52), (70, 14), (-30, 46), (12, 62), (-84, 18), (-8, -66))


def flower(s, p, who):
    for k in range(5):
        a = k / 5 * math.tau
        s.egg(p + (math.cos(a) * 5.4, 1, math.sin(a) * 5.4), ((4.6, 0, 0), (0, 2.6, 0), (0, 0, 4.6)), (IVORY, CREAM, WHITE, WHITE, WHITE), who)
    s.egg(p + (0, 2.4, 0), 3, EYES, who + 1)


def carpet(i):
    s, size, heave = Scene(INK, DOWN), (.4, .74, 1, 1, 1)[i], (0, 0, 0, 7, 13)[i]
    for k, (x, z, r, tone) in enumerate(cushions()):
        far = math.hypot(x / REACH, z / DEEP)
        if far > size:
            continue
        up = heave * max(0, 1 - far * 1.1) * (1 + .5 * math.sin(k * 2.4 + i))
        r *= .7 + .3 * min(1, (size - far) * 4)
        s.egg((x, up, z), ((r, 0, 0), (0, r * .62, 0), (0, 0, r)), GREENS[tone], 1 + tone)
        for j in range(2):  # little leaves
            a = k * 2.1 + j * 2.6
            s.spike((x, up + r * .4, z), (math.cos(a), .9, math.sin(a)), r * .8, 3, 4, GREENS[(tone + 1) % 2])
    for k, (x, z) in enumerate(FLOWERS):
        if math.hypot(x / REACH, z / DEEP) < size - .1:
            flower(s, np.array((x, 9 + heave * .5, z)), 10 + k * 2)
    if i == 4:  # something looks out of it
        for b in (-1, 1):
            s.egg((b * 17, 16, 30), ((9, 0, 0), (0, 5, 0), (0, 0, 5)), (YELLOW,) * 5, 40)
            s.egg((b * 15, 16, 35), ((2.6, 0, 0), (0, 4, 0), (0, 0, 3)), (INK,) * 5, 41)
    c = s.canvas()
    return c


def flaps(s, turn):
    """The two halves of the carpet, turned round their outer edges; 0: they lie shut, 180: on their backs outside."""
    a = math.radians(turn)
    for k, (x, z, r, tone) in enumerate(cushions()):
        b, e = (1 if x > 0 else -1), REACH + 2 - abs(x)
        up = np.array((b * math.sin(a), math.cos(a), 0))
        at = np.array((b * (REACH + 2 - e * math.cos(a)), 4 + e * math.sin(a), z))
        if turn > 150 and at[0] * b > 196:
            continue
        s.egg(at + up * 5, np.array((np.cross(up, (0, 0, 1)) * r, up * r * .55, (0, 0, r))), GREENS[tone], 1 + tone)
        s.egg(at - up * 2, np.array((np.cross(up, (0, 0, 1)) * r * .96, up * r * .4, (0, 0, r * .96))), SOIL, 5)
        if k % 6 == 0:  # roots hang out of it
            s.spike(at - up * 4, -up + (0, -.3, .3 * math.sin(k)), 20, 2.6, 6, SOIL)


def trap(s, turn, half=0, teeth=1.0, bowl=26):
    """The two lobes, `turn` degrees up from the floor; half -1: only what is behind the foe, 1: before it."""
    a = math.radians(turn)
    p, r = np.meshgrid(np.linspace(-math.pi / 2, math.pi / 2, 420), np.linspace(0, 1, 260) ** .6)
    p, r = p.ravel(), r.ravel()
    soft = lambda v, k: np.sign(v) * np.abs(v) ** k
    def lobe(b, p, r, out=0.0):
        o, h = REACH * soft(np.cos(p), .72) * r, DEEP * soft(np.sin(p), .86) * r
        d = (bowl * np.sin(np.pi * np.clip(r, 0, 1) ** .72) + 12 * (1 - r)) * np.cos(p * .86) + out
        return np.stack([b * (o * math.cos(a) + d * math.sin(a)), 22 + o * math.sin(a) - d * math.cos(a), h], -1)
    for b in (-1, 1):
        q = lobe(b, p, r)
        # The normal, from the neighbours on the surface.
        n = np.cross(lobe(b, p + .01, r) - lobe(b, p - .01, r), lobe(b, p, r + .01) - lobe(b, p, r - .01))
        n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
        out = np.array((b * math.sin(a), -math.cos(a), 0))
        n *= np.where((n @ out)[:, None] < 0, -1, 1)
        keep = np.ones(len(q), bool) if half == 0 else (q[:, 2] >= 0) == (half > 0)
        # Outside moss; inside flesh with veins, a bright hem and two eyes of poison.
        fur = np.sin(p * 23 + 5 * np.sin(r * 17)) * np.sin(r * 31 + 3 * np.sin(p * 11))
        s.sheet(q[keep] + out * 1.5, n[keep], GREENS, 20 + b, rows=np.where(fur > .35, 1, np.where(fur < -.5, 2, 0))[keep])
        vein = (np.abs(((p / math.pi + .5) * 9 + .25 * np.sin(r * 9)) % 1 - .5) < .09) & (r > .3)
        mark = np.minimum(np.hypot((p - .5) * 1.5, (r - .62) * 3.4), np.hypot((p + .5) * 1.5, (r - .62) * 3.4))
        kind = np.where(r > .9, 3, np.where(vein, 1, 0))
        kind = np.where(mark < .5, 4, kind)
        kind = np.where(mark < .38, 2, kind)
        kind = np.where((mark < .38) & (np.abs(np.abs(p) - .5) < .05), 4, kind)
        s.sheet(q[keep], -n[keep], (INSIDE, VEIN, EYES, GREENS[1], (WINE,) * 5), 24 + b, rows=kind[keep])
        for k in range(12):  # the teeth stand between each other when it is shut
            t = -1.38 + (k + (.25 if b > 0 else .75)) / 12 * 2.76
            root = lobe(b, np.array([t]), np.array([1.0]))[0]
            if half and (root[2] >= 0) != (half > 0):
                continue
            along = np.array((b * math.cos(a), math.sin(a), 0)) * math.cos(t) ** .5 + np.array((0, 0, 1)) * math.sin(t) * .55
            s.spike(root - along * 3, along - out * .25, (46 - 12 * abs(t)) * teeth, 6.4, 30 + k % 2, TOOTH, bend=-out * 17 * teeth, fat=.7)
            s.egg(root, 7, GREENS[1], 33)


def collar(s, half=0):
    """The moss that is left round it, and the hollow it grows in."""
    if half < 1:
        a, r = np.meshgrid(np.linspace(0, math.tau, 900), np.linspace(0, 1, 120))
        a, r = a.ravel(), r.ravel()
        s.sheet(np.stack([np.cos(a) * r * (REACH - 6), a * 0 - 2, np.sin(a) * r * (DEEP - 5)], 1), np.tile((0, 1.0, 0), (len(a), 1)), ((BARK,) * 5, (EARTH,) * 5), 6, rows=(np.sin(a * 13 + r * 9) * np.sin(r * 21 + 2 * np.sin(a * 7)) > .45).astype(int))
    for k in range(64):
        a = k / 64 * math.tau
        x, z, r = math.cos(a) * (REACH - 8 + 9 * math.sin(k * 2.3)), math.sin(a) * (DEEP - 6 + 8 * math.sin(k * 1.7)), 10 + 3.4 * math.sin(k * 3.1)
        if not half or (z >= 0) == (half > 0):
            s.egg((x, 3, z), ((r, 0, 0), (0, r * .7, 0), (0, 0, r)), GREENS[k % 3 % 2], 7 + k % 2)
            s.spike((x, 6, z), (math.cos(a), 1, math.sin(a)), 13, 3.6, 9, GREENS[1])


def wide(i):
    s = Scene(INK, DOWN)
    trap(s, (5, 10, 18, 24, 6)[i], teeth=(.5, .8, 1, 1, 1.1)[i])
    collar(s)
    if i < 2:
        flaps(s, (52, 116)[i])
    return s.canvas()


def shut(half, i):
    s = Scene(INK, DOWN)
    trap(s, (52, 84, 66, 66, 66)[i], half, bowl=(34, 56, 50, 50, 50)[i])
    collar(s, half)
    c = s.canvas()
    if i > 2:
        c.on &= shards((i - 2) * .34, 30, 6 + half)
        c.ink(INK)
    return c


def puff(i):
    s, rng = Scene(INK, .2), random.Random(2)
    r = (34, 60, 80, 96, 108, 116)[i]
    for k in range(64):
        a, far = rng.uniform(0, math.tau), rng.uniform(.74, 1.16)
        big = (17, 24, 23, 19, 13, 7)[i] * rng.uniform(.5, 1.1)
        s.egg((math.cos(a) * r * far, math.sin(a) * r * far * .78, rng.uniform(-12, 12)), big, (ACID, ACID, VENOM, YELLOW, GLOW) if k % 5 else (FERN, MOSS, LEAF, LIME, LIME), 1)
    return s.canvas()


def bite(i):
    c, rng = Canvas(), random.Random(8)
    r = (52, 86, 98, 107, 115, 121, 125)[i]
    for k in range(20):
        a, kind = k / 20 * math.tau + rng.uniform(-.06, .06), k % 2
        start, long = r * (.2 if i < 2 else .5 + .075 * i), r * (.8 if kind else .56) * rng.uniform(.86, 1.1) * (1 if i < 5 else .6)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, long, (16, 18, 14, 11, 8, 5, 3.6)[i] * (.72 if kind else 1), 6 * (1 if k % 4 < 2 else -1), (BONE, IVORY, WHITE) if kind else (ACID, VENOM, GLOW))
    if i < 2:
        for share, tone in ((.78, VENOM), (.62, YELLOW), (.44, WHITE)):
            c.poly([(OX + math.cos(k / 18 * math.tau) * r * share * (1.1 if k % 2 else .84), OY + math.sin(k / 18 * math.tau) * r * share * (1 if k % 2 else .76)) for k in range(18)], tone)
    c.ink(INK)
    return c


def spore(i):
    s, a, r = Scene(INK, .2), i * .5, (8, 7.4, 6.4, 5)[i]
    s.egg((0, 0, 0), r, POISON, 1)
    for k in range(9):
        b, up = k * 2.4 + a, math.cos(k * 1.3 + a)
        s.spike((0, 0, 0), (math.cos(b), up, math.sin(b)), r * 2.1, r * .36, 2, (FERN, MOSS, LEAF, LIME, LIME))
    return s.canvas()


def tuft(i):
    s, a = Scene(INK, .3), i * math.pi / 2 + .5
    e, u = np.array((math.cos(a), math.sin(a), 0)), np.array((-math.sin(a), math.cos(a), 0))
    for k, (x, y, r) in enumerate(((-9, 1, 9), (8, 2, 10), (0, 6, 9), (15, -3, 6), (-15, -4, 5))):
        s.egg(e * x + u * y + (0, 0, 3), r, GREENS[k % 2], 1)
        s.egg(e * x * .85 + u * (y - 7), r * .8, SOIL, 2)
        s.spike(e * x + u * (y + 4), u + e * x * .06, r + 6, 3.4, 3, GREENS[1])
    s.spike(e * 4 - u * 8, -u + e * .3, 17, 2.4, 4, SOIL)
    return s.canvas()


def main():
    clips = {'carpet': [(carpet, i) for i in range(5)], 'open': [(wide, i) for i in range(5)], 'back': [(shut, -1, i) for i in range(5)], 'front': [(shut, 1, i) for i in range(5)]}
    for name, maker, n in (('puff', puff, 6), ('bite', bite, 7), ('spore', spore, 4), ('tuft', tuft, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('moss-trap', clips)


if __name__ == '__main__':
    main()
