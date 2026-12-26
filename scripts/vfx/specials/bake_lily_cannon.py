"""Bakes the lily that is a cannon of the flower fairy's special (AW47, move 439) into the pixel part pack `lily-cannon`.

    python scripts/vfx/specials/bake_lily_cannon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  grow              a stem with leaves and a bud that points up: 4 sizes; the pivot is the root of the flower, LOW above the floor
  lily-<way>        the flower turned to R, DR, D, UR, U: shut (1), half open (1), open (1), pollen glows in it (1), it fires (1), to
                    pieces (2); 7 each
  beam              a piece of the beam, petals and fire, from 90 degrees up to 90 degrees down (13)
  burst             the blow: petals and fire, hollow (7)
  petal, spark      a petal that turns over, a grain of pollen (4, 4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, MOSS, FERN, LEAF, SPRING, MINT = rgb('2a1a22', '2f4a26', '4e7434', '7ca24a', 'b2cc72', 'e2efb0')
WINE, ROSE, PINK, BLUSH, SHELL, WHITE = rgb('9c2858', 'd84a7c', 'f880a4', 'ffb0c6', 'ffdce4', 'ffffff')
UMBER, BRONZE, GOLD, SUN, CREAM = rgb('8a5418', 'c88a24', 'f4bc40', 'ffe07c', 'fffad4')
RED, ORANGE, AMBER = rgb('e23a4c', 'ff7a3c', 'ffb648')
INNER, EDGE, VEIN, OUTER = (ROSE, PINK, BLUSH, SHELL, WHITE), (PINK, BLUSH, SHELL, WHITE, WHITE), (WINE, ROSE, ROSE, PINK, BLUSH), (WINE, ROSE, PINK, BLUSH, SHELL)
STEM, WING, BAND, GLOW = (MOSS, FERN, LEAF, SPRING, MINT), (FERN, LEAF, SPRING, MINT, MINT), (UMBER, BRONZE, GOLD, SUN, CREAM), (AMBER, SUN, CREAM, WHITE, WHITE)
UP, LOW = np.array((0, 1.0, 0)), 112
WAYS = {'R': (14, -6), 'DR': (46, -8), 'D': (84, -10), 'UR': (-36, 4), 'U': (-80, 8)}
smooth = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))


def flower(s, A, open_, big, ball=0):
    """The six petals round the axis A, from their root at the origin."""
    S = unit(np.cross(A, UP if abs(A[1]) < .9 else (0, 0, 1.0)))
    U = np.cross(S, A)
    long, n = 126 * big, 260
    u = np.linspace(0, 1, n)
    for k in range(6):
        inner = k % 2 == 0
        shut = np.radians(26 - 58 * smooth((u - .1) / .8))
        wide = np.radians(9 + (104 if inner else 116) * smooth((u - .4) / .56))
        lean = shut + (wide - shut) * np.clip(open_ * (1.12 if inner else .95), 0, 1)
        ax = np.cumsum(np.cos(lean)) * long / n
        rad = 9 * big + np.cumsum(np.sin(lean)) * long / n
        rad = np.maximum(rad, 2) - (1.6 if inner else 0)
        half = (36 if inner else 29) * big * np.sin(math.pi * np.clip(u * .93 + .07, 0, 1) ** .86) ** .8 + .4
        v = np.linspace(-1, 1, 170)
        uu, vv = np.meshgrid(np.arange(n), v, indexing='ij')
        turn = k * math.pi / 3 + .3 + np.clip(vv * half[uu] / np.maximum(rad[uu], 9 * big), -.98, .98)
        ruffle = 2.4 * big * np.sin(u[uu] * 21 + k) * np.abs(vv) ** 3 * open_
        out = np.cos(turn)[..., None] * S + np.sin(turn)[..., None] * U
        p = A * (ax[uu] + ruffle)[..., None] + out * rad[uu][..., None]
        du, dv = np.gradient(p, axis=0), np.gradient(p, axis=1)
        m = np.cross(du, dv)
        m *= np.sign((m * out).sum(-1, keepdims=True) + 1e-9) * np.where(np.cos(lean)[uu] < 0, -1, 1)[..., None]  # to the outside
        p, m, a, w = p.reshape(-1, 3), m.reshape(-1, 3), u[uu].ravel(), np.abs(vv).ravel()
        dots = (np.hypot((a * 15 + k) % 1 - .5, ((vv.ravel() * 3.4 + np.floor(a * 15 + k) * .5) % 1 - .5)) < .24) & (a > .3) & (a < .62) & (w < .7)
        s.sheet(p + unit_rows(m) * .8, m, (OUTER, EDGE, WING), 1 + k, rows=np.where((w < .16 * (1.2 - a)) | (a < .1), 2, np.where(w > .84, 1, 0)))
        s.sheet(p - unit_rows(m) * .8, -m, (INNER, EDGE, VEIN), 1 + k, rows=np.where((w < .11 * (1.3 - a)) | dots, 2, np.where(w > .76, 1, 0)))
    if open_ > .3:  # stamens with gold
        for k in range(6):
            t = k * math.pi / 3 + .8
            o, reach = S * math.cos(t) + U * math.sin(t), 98 * big
            tip = A * reach + o * 24 * big * open_
            s.limb([A * 20 * big, A * reach * .7 + o * 10 * big * open_, tip], (1.6, 1.6, 1.6), 8, WING)
            s.egg(tip, (np.cross(o, A) * 7 * big, A * 3.4 * big, o * 3.4 * big), BAND, 9)
    if ball:
        s.egg(A * 98 * big, (19 + 9 * ball) * big, GLOW, 10)
        for k in range(9):
            t = k / 9 * math.tau
            s.spike(A * 100 * big + (S * math.cos(t) + U * math.sin(t)) * (15 + 8 * ball) * big, S * math.cos(t) + U * math.sin(t) + A * .4, (18 + 12 * ball) * big, 5 * big, 11, GLOW, fat=.7)


def unit_rows(m):
    return m / (np.linalg.norm(m, axis=1, keepdims=True) + 1e-9)


def blade(s, root, way, long, wide, who, drop=.5):
    """A leaf like one of the fairy's wings."""
    way = unit(way)
    side = unit(np.cross(way, UP))
    u, v = np.meshgrid(np.linspace(0, 1, 200), np.linspace(-1, 1, 90), indexing='ij')
    half = wide * np.sin(math.pi * np.clip(u * .96 + .02, 0, 1) ** .8) ** .8
    p = root + way * (u * long)[..., None] + side * (v * half)[..., None] + UP * (-long * drop * u ** 2.2 + 5 * np.abs(v) ** 1.5)[..., None]
    m = np.cross(np.gradient(p, axis=0), np.gradient(p, axis=1)).reshape(-1, 3)
    m *= np.sign(m[:, 1:2] + 1e-9)
    rows = np.where(np.abs(v) < .07, 1, np.where((np.abs(((u * 7 + np.abs(v) * 1.1) % 1) - .5) < .07), 1, 0)).ravel()
    p = p.reshape(-1, 3)
    s.sheet(p, m, (WING, STEM), who, rows=rows)
    s.sheet(p - UP, -m, (STEM, STEM), who, rows=rows)


def plant(s, A, big, stem=1.0):
    foot = np.array((A[0] * -4, -LOW * stem, A[2] * -4))
    back = -A * 26 * big if A[1] < .9 else np.array((0, -20.0, 0))
    mid = back + np.array((A[0] * -14, -LOW * stem * .42, A[2] * -14))
    pts = [(1 - t) ** 3 * np.zeros(3) + 3 * (1 - t) ** 2 * t * back * 1.4 + 3 * (1 - t) * t * t * mid + t ** 3 * foot for t in np.linspace(0, 1, 14)]
    s.limb(pts, [6.4 * big + 2 * t for t in np.linspace(0, 1, 14)], 20, STEM)
    s.egg((0, 0, 0), 13 * big, STEM, 21)
    side = unit(np.cross(A, UP)) if A[1] < .9 else np.array((1.0, 0, 0))
    ahead = np.cross(UP, side) if A[1] < .9 else np.array((0, 0, 1.0))
    for k, (o, long) in enumerate(((side + ahead * .3, 74), (-side + ahead * .2, 78), (ahead * -.9 + side * .5, 58), (ahead * .8 - side * .5, 60))):
        blade(s, foot + UP * (10 + 9 * (k % 2)), o + UP * (.9 if k < 2 else .5), long * (.4 + .6 * stem), 17, 22 + k, .7)
    for k in range(7):  # little roots hold the floor
        t = k / 7 * math.tau + .3
        s.spike(foot + UP * 5, (math.cos(t), -.12, math.sin(t)), 26, 5.4, 27, STEM, fat=.6)


def ring(s, A, f, r, tube, who):
    S = unit(np.cross(A, UP if abs(A[1]) < .9 else (0, 0, 1.0)))
    U = np.cross(S, A)
    for k in range(60):
        t = k / 60 * math.tau
        s.egg(A * f + (S * math.cos(t) + U * math.sin(t)) * r, tube, BAND, who)


def grow(i):
    s, A = Scene(INK, .28), UP
    stem, big = ((.3, .24), (.62, .46), (.86, .74), (1, .98))[i]
    if i:
        flower(s, A, 0, big)
        ring(s, A, 9 * big, 15 * big, 3.6 * big + .6, 30)
    # The pivot stays LOW above the floor, however short the stem is: the scene is moved down.
    plant(s, A, big, stem)
    c = s.canvas()
    drop = int(round(LOW * (1 - stem) * abs(s.view[1, 1])))
    c.rgb, c.on = np.roll(c.rgb, drop, 0), np.roll(c.on, drop, 0)
    return c


def lily(way, i):
    s, (turn, up) = Scene(INK, .28), WAYS[way]
    a, p = math.radians(turn), math.radians(up)
    A = np.array((math.cos(a) * math.cos(p), math.sin(p), math.sin(a) * math.cos(p)))
    flower(s, A, (0, .5, 1, 1, .9, 1, 1)[i], 1, (0, 0, 0, .4, 1.3, 0, 0)[i])
    ring(s, A, 9, 16, 4.4, 30)
    ring(s, A, 26, 18.5, 3.4, 31)
    plant(s, A, 1)
    c = s.canvas()
    if i > 4:
        c.on &= shards((i - 4) * .33, 30, 5)
        c.ink(INK)
    return c


def beam(i):
    c, a, rng = Canvas(), math.radians(-90 + i * 15), random.Random(3)
    ux, uy = math.cos(a), math.sin(a)
    for off, back, long, w, tones in ((-13, 26, 66, 13, (WINE, ROSE, PINK)), (13, 26, 66, 13, (WINE, ROSE, PINK)), (-6, 34, 74, 12, (RED, ORANGE, SUN)), (7, 34, 74, 12, (RED, ORANGE, SUN)), (0, 40, 84, 15, (AMBER, SUN, WHITE))):
        x, y = OX - uy * off + ux * back, OY + ux * off + uy * back
        tongue(c, x, y, a + math.pi, long, w, rng.uniform(-5, 5), tones)
    c.ink(WINE)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(11)
    r = (60, 98, 108, 117, 124, 129, 132)[i]
    for k in range(22):
        a, kind = k / 22 * math.tau + rng.uniform(-.05, .05), k % 2
        start = r * (.14 if i < 2 else .44 + .08 * i)
        w = (22, 24, 21, 17, 12.5, 8, 4.6)[i]
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .9
        if kind == 0:
            tongue(c, x, y, a, r * (.88 if i < 5 else .5), w, 12 * (1 if k % 4 else -1), (ROSE, PINK, SHELL))
        else:
            tongue(c, x, y, a, r * (.7 if i < 5 else .4), w * .66, -8, (RED, ORANGE, SUN) if k % 4 == 1 else (BRONZE, SUN, WHITE))
    if i < 2:
        ang, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .92)
        jag = .8 + .2 * np.abs(np.cos(ang * 3 + .4))
        for share, tone in ((.9, PINK), (.74, AMBER), (.6, SUN), (.44, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def petal(i):
    c, a = Canvas(), (-.5, .3, 1.2, 2.2)[i]
    w = (11, 8, 11, 5)[i]
    tongue(c, OX - math.cos(a) * 17, OY - math.sin(a) * 17, a, 34, w, (7, -8, 5, 9)[i], (ROSE, PINK, SHELL))
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (12, 10, 8, 5)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, BRONZE), (.76, SUN), (.42, WHITE)):
        c.put(np.minimum(x + y * 2.6, x * 2.6 + y) < r * share * 1.15, tone)
    c.ink(INK)
    return c


def main():
    clips = {'grow': [(grow, i) for i in range(4)], **{f'lily-{way}': [(lily, way, i) for i in range(7)] for way in WAYS}}
    for name, maker, n in (('beam', beam, 13), ('burst', burst, 7), ('petal', petal, 4), ('spark', spark, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('lily-cannon', clips)


if __name__ == '__main__':
    main()
