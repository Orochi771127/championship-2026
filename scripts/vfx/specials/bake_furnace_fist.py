"""Bakes the stove door and the iron fist of the flame-core spirit's special (MA54, move 255) into the pixel part pack
`furnace-fist`.

    python scripts/vfx/specials/bake_furnace_fist.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  door-<way>        an arched stove door of black iron with brass trim and a chimney, the pivot is its middle. It looks to R, DR, D,
                    UR and U (seen from behind): shut (1), ajar (1), open (1), it blazes (1), goes to pieces (2); 6 each
  fist-<way>        a gauntlet of furnace iron, fire behind it: flies (2), strikes white-hot (1), goes to pieces (2); 5 each
  burst             the blow: fire and splinters of iron, hollow (7)
  scrap, flame, ember     a hot piece of iron that turns over, a loose flame, a spark (4, 5, 4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, PITCH, COAL, IRON, STEEL, PALE = rgb('120c14', '221a26', '352b3a', '4e4254', '716274', 'a6949c')
BLOOD, RED, ORANGE, AMBER, YOLK, WHITE = rgb('7c1820', 'd6301c', 'fb6a1c', 'ffa42a', 'ffe06a', 'fffbe0')
UMBER, BRONZE, SAND, BRASS, CREAM = rgb('6e4422', 'a87238', 'd8a45c', 'f2ca86', 'fff0cc')
DARK, TRIM = (PITCH, COAL, IRON, STEEL, PALE), (UMBER, BRONZE, SAND, BRASS, CREAM)
GLOW, HEAT, BLAZE = (RED, ORANGE, ORANGE, AMBER, YOLK), (BLOOD, RED, ORANGE, AMBER, YOLK), (AMBER, YOLK, YOLK, WHITE, WHITE)
UP = np.array((0, 1.0, 0))
DOOR = {'R': 48, 'DR': 24, 'D': 0, 'UR': 156, 'U': 180}
FIST = {'R': 13, 'DR': 45, 'D': 80, 'UR': -36, 'U': -74}


def arc(w, h, n=700):
    """The outline of an arched door, half width w, from -h up to the top of its arch at +h."""
    t = np.linspace(0, math.pi, n // 2)
    top = np.stack([np.cos(t) * w, h - w + np.sin(t) * w], 1)
    side = np.linspace(h - w, -h, n // 5)
    foot = np.linspace(-w, w, n // 5)
    return np.concatenate([top, np.stack([side * 0 - w, side], 1), np.stack([foot, foot * 0 - h], 1), np.stack([side * 0 + w, side[::-1]], 1)])


def slab(s, e, n, mid, w, h, thick, face, rim, who):
    """A thick arched plate: `face(x, y)` picks the row of its tones; `rim`: tones of its edge."""
    x, y = np.meshgrid(np.arange(-w, w, .55), np.arange(-h, h, .55))
    x, y = x.ravel(), y.ravel()
    on = (y < h - w) | (np.hypot(x, y - h + w) < w)
    x, y = x[on], y[on]
    tones, rows, bump = face(x, y)
    p = mid + x[:, None] * e + y[:, None] * UP
    for side in (1, -1):
        s.sheet(p + n * side * thick, n * side + bump[:, :1] * e + bump[:, 1:] * UP, tones, who, rows=rows)
    o = arc(w, h)
    out = np.gradient(o, axis=0)
    out = np.stack([-out[:, 1], out[:, 0]], 1)
    out *= np.sign((out * (o - (0, h * .1))).sum(1))[:, None]
    for z in np.arange(-thick, thick + .1, .6):
        s.sheet(mid + o[:, :1] * e + o[:, 1:] * UP + n * z, out[:, :1] * e + out[:, 1:] * UP, rim, who + 1)


def door(way, i):
    s, yaw = Scene(INK, .26), math.radians(DOOR[way])
    n, e = np.array((math.sin(yaw), 0, math.cos(yaw))), np.array((math.cos(yaw), 0, -math.sin(yaw)))
    w, h = 58, 76
    # The frame: brass outside and inside, iron between, with rivets.
    o = arc(1, 1, 1400)
    ring = lambda k: arc(w + 13 - k * 15, h + 13 - k * 15, 1400)
    for k in np.linspace(0, 1, 34):
        q, gold = ring(k), k < .24 or k > .8
        lean = (.5 - k) * 1.5
        out = q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-9) * lean
        for side in (1, -1):
            s.sheet(q[:, :1] * e + q[:, 1:] * UP + n * side * (11 + (2.5 if gold else 0)), n * side + out[:, :1] * e + out[:, 1:] * UP, TRIM if gold else DARK, 1 if gold else 2)
    for k, facing in ((0, 1), (1, -1)):
        q = ring(k)
        out = q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-9) * facing
        for z in np.arange(-12, 12.1, .6):
            s.sheet(q[:, :1] * e + q[:, 1:] * UP + n * z, out[:, :1] * e + out[:, 1:] * UP, TRIM if abs(z) > 9 else DARK, 3)
    q = ring(.52)
    for j in range(0, len(q), len(q) // 18):
        for side in (1, -1):
            s.egg(q[j, 0] * e + q[j, 1] * UP + n * side * 13, 3.4, TRIM, 4)
    # The chimney.
    s.limb([UP * (h + 12), UP * (h + 40)], (11, 11), 5, DARK)
    s.limb([UP * (h + 38), UP * (h + 45)], (14.5, 14.5), 6, TRIM)
    s.egg(UP * (h + 54), (e * 9, UP * 5, n * 9), (RED, ORANGE, AMBER, YOLK, YOLK), 7)
    # The fire inside: seen from both sides.
    x, y = np.meshgrid(np.arange(-w, w, .5), np.arange(-h, h, .5))
    x, y = x.ravel(), y.ravel()
    on = (y < h - w) | (np.hypot(x, y - h + w) < w)
    x, y = x[on] * .98, y[on] * .98
    lick = y / h + .34 * np.abs(((x / w * 2.5 + i * .37) % 1) - .5) * 2 + .12 * np.sin(x * .16 + i)
    row = np.digitize(np.hypot(x / w, (y + 14) / h) * .7 + lick * .42, (.22, .44, .68, .92) if i == 3 else (.02, .2, .48, .8))
    hot = [(tone,) * 5 for tone in ((WHITE, YOLK, AMBER, ORANGE, RED) if i == 3 else (YOLK, AMBER, ORANGE, RED, BLOOD))]
    for side in (1, -1):
        s.sheet(x[:, None] * e + y[:, None] * UP - n * 3 * side * -1, np.tile(n * side, (len(x), 1)), hot, 8, rows=row)
    # The leaf, on hinges at its left edge.
    turn = math.radians((0, 34, 112, 128, 128, 128)[i])
    e2, n2 = e * math.cos(turn) + n * math.sin(turn), n * math.cos(turn) - e * math.sin(turn)
    hinge = -e * (w + 2) + n * 14

    def face(x, y):
        row, bump = np.zeros(len(x), int), np.zeros((len(x), 2))
        slot = (np.abs(x) < 34) & (np.abs(((y + 60) / 19) % 1 - .5) < .24) & (y > -44) & (y < 22)
        edge = (np.abs(x) > w - 13) | (y < -h + 10) | (np.hypot(x, np.maximum(0, y - h + w + 5)) > w - 13)
        row = np.where(edge, 1, row)
        row = np.where(slot, 2, row)
        v = np.clip((y - 26) / 28, 0, 1)
        flame = (y > 26) & (y < 54) & (np.abs(x - 5 * v * v + 2) < 11 * np.sin(math.pi * v ** .55) ** .9)
        row = np.where(flame, 2, row)
        bump[:, 1] = np.where(slot | edge, 0, .5 * np.cos((y + 60) / 19 * math.tau))
        return (DARK, TRIM, [(ORANGE, AMBER, AMBER, YOLK, YOLK), (AMBER, YOLK, YOLK, WHITE, WHITE)][i > 1]), row, bump
    slab(s, e2, n2, hinge + e2 * (w + 1), w - 1, h - 2, 4, face, TRIM, 10)
    for y in (-42, 34):
        s.limb([hinge - UP * 9 + UP * y, hinge + UP * (9 + y)], (6.4, 6.4), 13, TRIM)
    grip = hinge + e2 * (w * 2 - 10)
    s.limb([grip + UP * 10 + n2 * 5, grip + UP * 8 + n2 * 13, grip - UP * 12 + n2 * 13, grip - UP * 14 + n2 * 5], (3.6, 4.4, 4.4, 3.6), 14, TRIM)
    c = s.canvas()
    if i > 3:
        c.on &= shards((i - 3) * .35, 32, 9)
        c.ink(INK)
    return c


def fist(way, i):
    s, a, big = Scene(INK, .26), math.radians(FIST[way]), 1.24
    A = np.array((math.cos(a), 0, math.sin(a)))
    S = np.array((-math.sin(a), 0, math.cos(a)))
    if way in ('R', 'UR', 'DR'):  # rolled a little, so that one sees the back of the hand
        roll = math.radians(24)
        U, S = UP * math.cos(roll) + S * math.sin(roll), S * math.cos(roll) - UP * math.sin(roll)
    else:
        U = UP
    at = lambda f, z, u: (A * (f + 26) + S * z + U * u) * big  # the pivot is the middle of all of it
    half = lambda f, z, u: np.array((A * f, S * z, U * u)) * big
    white, rng = i == 2, random.Random(i + 11)
    hot = BLAZE if white else (ORANGE, AMBER, AMBER, YOLK, YOLK)
    cracks = lambda k: lambda u: np.where(np.abs(np.sin(u[:, 0] * 3.1 + k + 1.4 * np.sin(u[:, 1] * 2.7 + k)) + .5 * np.sin(u[:, 2] * 4.3 + k)) < (.2 if white else .1), 1, 0)

    def tube(f0, f1, r0, r1, tones, who, rows=None):
        t, f = np.meshgrid(np.linspace(0, math.tau, 620, endpoint=False), np.linspace(0, 1, int(abs(f1 - f0) * 2.6) + 6))
        t, f = t.ravel(), f.ravel()
        o, r = np.cos(t)[:, None] * S + np.sin(t)[:, None] * U, r0 + (r1 - r0) * f
        s.sheet(at(0, 0, 0) + (A * (f0 + (f1 - f0) * f)[:, None] + o * r[:, None]) * big, o + A * (r0 - r1) / abs(f1 - f0), tones, who, rows=rows(t, f) if rows else None)

    # The back of the hand, with a grate that glows.
    s.block(at(-8, 0, 2), half(30, 37, 23), (DARK, hot), 1, 6, cracks(1))
    s.block(at(-10, 0, 24), half(20, 25, 5), TRIM, 2, 7)
    for k in (-1, 0, 1):
        s.block(at(-10, k * 14, 28), half(15, 4, 3), hot, 3 + k % 2, 6)
    # Four fingers, bent, with studs of brass on the knuckles.
    for k in range(4):
        z = (k - 1.5) * 19
        s.block(at(27, z, 9), half(18, 9.4, 14.5), (DARK, hot), 6 + k * 3, 5, cracks(k))
        s.block(at(27, z, -14), half(17, 9, 12), (DARK, hot), 7 + k * 3, 5, cracks(k + 5))
        s.block(at(43, z, 12), half(6, 7.4, 8.6), (hot, hot) if white else TRIM, 8 + k * 3, 4, (lambda u: np.zeros(len(u), int)) if white else None)
        s.spike(at(46, z, 12), A, 15 * big, 5.6 * big, 20 + k, BLAZE if white else TRIM, fat=.7)
    # The thumb, over the fingers on the near side.
    s.block(at(2, 40, -10), half(17, 9, 11), (DARK, hot), 25, 5, cracks(9))
    T = unit(A * 1 - U * .25)
    s.block(at(25, 42, -16), np.array((T * 15, S * 8.4, np.cross(S, T) * 10)) * big, (DARK, hot), 26, 5, cracks(12))
    s.block(at(34, 43, -18), np.array((T * 5, S * 9.4, np.cross(S, T) * 11)) * big, TRIM, 27, 6)
    # Cuff and arm: rings of iron, brass, slits full of fire.
    tube(-38, -50, 33, 38, TRIM, 30)
    tube(-46, -56, 42, 40, TRIM, 31)
    tube(-56, -92, 33, 37, (DARK, hot), 32, lambda t, f: ((np.abs(((t / math.tau * 9) % 1) - .5) < .17) & (np.abs(f - .5) < .32)).astype(int))
    tube(-92, -102, 42, 45, TRIM, 33)
    for k in range(10):
        t = k / 10 * math.tau
        s.egg(at(-51, 0, 0) + (S * math.cos(t) + U * math.sin(t)) * 41 * big, 4.4, TRIM, 34)
    for f, r, tones in ((-101, 44, HEAT), (-104, 34, GLOW)):  # its open end burns
        g, t = np.meshgrid(np.linspace(0, 1, 90), np.linspace(0, math.tau, 420))
        g, t = g.ravel(), t.ravel()
        s.sheet(at(f, 0, 0) + (np.cos(t)[:, None] * S + np.sin(t)[:, None] * U) * (g * r * big)[:, None], np.tile(-A, (len(g), 1)), tones, 35)
    for k in range(20):
        t, wide = rng.uniform(0, math.tau), rng.uniform(.1, .9)
        o = S * math.cos(t) + U * math.sin(t)
        burns = (lambda q: BLAZE if q < .3 else GLOW if q < .7 else HEAT) if wide < .55 else (lambda q: GLOW if q < .45 else HEAT)
        s.spike(at(-98, 0, 0) + o * wide * 36 * big, (-A * .55 + o * .3 + UP * .8 if way == 'U' else -A + o * .22 + UP * .22), rng.uniform(46, 84) * (1.1 if wide < .5 else .8), 17, 36 + k % 3, burns, bend=UP * rng.uniform(6, 26), fat=.7)
    for k in range(7):  # flames out of the grate and from the knuckles
        s.spike(at(-26 + k * 8, rng.uniform(-24, 24), 26), UP - A * .9, rng.uniform(24, 40), 8, 40, lambda q: GLOW if q < .5 else HEAT, bend=UP * 8 - A * 8)
    c = s.canvas()
    if i > 2:
        c.on &= shards((i - 2) * .34, 34, 12)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(13)
    r = (60, 94, 104, 113, 120, 125, 128)[i]
    for k in range(24):
        a, kind = k / 24 * math.tau + rng.uniform(-.05, .05), k % 3
        start = r * (.2 if i < 2 else .5 + .075 * i)
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .88
        if kind == 2:  # splinters of iron
            long, w = r * (.5 if i < 5 else .34), (9, 10, 9, 8, 6, 5, 3.6)[i]
            p = lambda f, z: (x + math.cos(a) * long * f - math.sin(a) * w * z, y + math.sin(a) * long * f * .9 + math.cos(a) * w * z)
            c.poly([p(0, -.4), p(.4, -1), p(1, 0), p(.5, 1), p(0, .5)], COAL)
            c.poly([p(0, -.4), p(.4, -1), p(1, 0), p(.4, 0)], STEEL)
            c.poly([p(0, -.4), p(.16, -.6), p(.2, .7), p(0, .5)], AMBER)
        else:
            tongue(c, x, y, a, r * ((.94 if kind else .7) if i < 5 else .44) * rng.uniform(.88, 1.1), (21, 23, 19, 15, 11, 7, 4.4)[i] * (.8 if kind else 1), 16 * (1 if k % 2 else -1), (RED, AMBER, WHITE) if kind else (BLOOD, RED, ORANGE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        jag = .72 + .28 * np.abs((a / math.tau * 9 + .2) % 1 - .5) * 2
        for share, tone in ((.94, ORANGE), (.78, YOLK), (.56, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def scrap(i):
    s, a = Scene(INK, .3), i * math.pi / 4 + .3
    A, B = unit((math.cos(a), math.sin(a), .4)), unit((-math.sin(a), math.cos(a), .5))
    C = np.cross(A, B)
    s.block((0, 0, 0), (A * 12, B * 7.4, C * 4.4), (DARK, (ORANGE, AMBER, YOLK, YOLK, WHITE)), 1, 7, lambda u: (u[:, 0] > .62).astype(int))
    s.egg(A * -4 + C * 4, 3, TRIM, 2)
    return s.canvas()


def flame(i):
    c = Canvas()
    for x, tall in ((-9, .6), (9, .7), (0, 1)):
        tongue(c, OX + x, OY + 14, -math.pi / 2 + x * .03, (30, 46, 52, 40, 22)[i] * tall, (12, 15, 14, 10, 5)[i], (9, -10, 11, -10, 7)[i], (RED, ORANGE, YOLK) if i < 3 else (BLOOD, RED, ORANGE))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6.4, 5.2, 4, 2.8)[i]
    for share, tone in ((1, RED), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {f'door-{way}': [(door, way, i) for i in range(6)] for way in DOOR}
    clips.update({f'fist-{way}': [(fist, way, i) for i in range(5)] for way in FIST})
    for name, maker, n in (('burst', burst, 7), ('scrap', scrap, 4), ('flame', flame, 5), ('ember', ember, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('furnace-fist', clips)


if __name__ == '__main__':
    main()
