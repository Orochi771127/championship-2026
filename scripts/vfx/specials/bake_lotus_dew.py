"""Bakes the lotus leaf and its dew of the light-wing dumpling's special (GR27, move 110) into the pixel part pack `lotus-dew`.

    python scripts/vfx/specials/bake_lotus_dew.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  leaf              a lotus leaf on its stalk: sprouts and unrolls (4), open (2), heavy (2), bends to the front (2), springs back
                    (1), goes to pieces (3); 14. The floor is 100 below the pivot, the middle of the open leaf 85 above it
  pearl             the dew on it: bigger and bigger (5), full (1), rolls (1), falls (2); 9
  back, front       the two halves of a crown of light and water round the foe (7 each); the pivot is on the floor
  splash            the blow: jets of light, hollow (7)
  drop, glint, petal    dew, golden stars, white petals (4 each)
  ripple            rings of light on the floor (5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb, tongue

INK, DEEP, TEAL, JADE, AQUA, FOAM = rgb('10203c', '0f4a62', '16798a', '35b4ac', '7fe2c4', 'd0fbe2')
NAVY, AZURE, SKY, PALE, WHITE = rgb('234a9c', '3c86ea', '72c8fc', 'c6eeff', 'fffefa')
BRONZE, GOLD, HONEY, SHINE = rgb('9a6a26', 'e0aa3e', 'fcd76e', 'fff6c6')


def stamp(c, s, ink=INK):
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def star(c, x, y, r, tone, core):
    for share, t in ((1, tone), (0.62, core)):
        c.poly([(x + math.cos(k * math.pi / 4) * r * share * (1 if k % 2 == 0 else 0.26), y + math.sin(k * math.pi / 4) * r * share * (1 if k % 2 == 0 else 0.26)) for k in range(8)], t)


def stalk(c, x, y, bend=0.0):
    """From the floor to (x, y), in a soft bow, with a few thorns."""
    p = [(OX - 6, OY + 100), (OX - 22 - bend, OY + 40), (OX - 4 - bend, y + (OY + 100 - y) * 0.36), (x, y)]
    line = []
    for k in range(97):
        t = k / 96
        a = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]
        line.append((sum(w * q[0] for w, q in zip(a, p)), sum(w * q[1] for w, q in zip(a, p)), 8.6 - 2.4 * t))
    s = Canvas()
    for k in range(12, 90, 15):
        qx, qy, r = line[k]
        side = 1 if k % 2 else -1
        s.poly([(qx + side * r * 0.5, qy - 4), (qx + side * (r + 6), qy - 5), (qx + side * r * 0.5, qy + 4)], HONEY)
    for share, d, tone in ((1, 0, DEEP), (0.8, -0.1, TEAL), (0.5, -0.32, JADE), (0.18, -0.5, FOAM)):
        for qx, qy, r in line:
            disc(s, qx + d * r, qy, r * share, ((1, tone),))
    stamp(c, s)
    # At its foot a small whorl of leaves and a ring of gold.
    for a in (-2.7, -0.45, -2.1, -1.05):
        s = Canvas()
        tongue(s, OX - 6, OY + 102, a, 40, 9, 8 if a < -1.6 else -8, (TEAL, JADE, AQUA))
        stamp(c, s)
    s = Canvas()
    disc(s, OX - 6, OY + 99, 14, ((1, BRONZE), (0.86, GOLD), (0.5, SHINE)), 0.45)
    stamp(c, s)


def blade(c, cx, cy, rx, ry, cup=10, seed=0.0):
    """The leaf as one sees it from before and a little above: its hollow top, veins of gold, a pale curled rim."""
    t = np.arctan2((YY - cy) / ry, (XX - cx) / rx)
    wave = 1 + 0.045 * np.sin(t * 7 + 0.6 + seed) + 0.03 * np.sin(t * 12 + 2)
    r = np.hypot((XX - cx) / rx, (YY - cy) / ry) / wave
    under = Canvas()
    for d in range(cup, -1, -1):  # the lip that hangs down before it
        rr = np.hypot((XX - cx) / (rx - d * 1.1), (YY - cy - d) / ry) / wave
        under.put(rr < 1, DEEP if d > cup * 0.45 else TEAL)
    folds = under.on & (np.abs(np.mod(t * 9 + 0.3, math.pi * 0.62) - 0.3) < 0.16) & (r >= 1)
    under.put(folds, JADE)
    stamp(c, under)
    on = r < 1
    u, v = (XX - cx) / rx, (YY - cy) / ry
    # A bowl: the far and the right side turn to the light, the near left lies in the shade; between the veins it bulges.
    veins = 16
    bulge = np.abs(np.mod(t / math.tau * veins + 0.25, 1) - 0.5) * 2  # 0 on the middle of a field, 1 on a vein
    light = 0.52 + 0.24 * u * r - 0.26 * v * r + 0.2 * (0.5 - bulge) * np.clip(r * 1.5, 0, 1) + 0.1 * (r > 0.8) - 0.16 * np.exp(-(r / 0.3) ** 2)
    for cut, tone in ((-9, TEAL), (0.36, JADE), (0.62, AQUA), (0.84, FOAM)):
        c.put(on & (light > cut), tone)
    for k in range(veins):
        a = (k + 0.25) / veins * math.tau
        w = 1 + 0.045 * math.sin(a * 7 + 0.6 + seed) + 0.03 * math.sin(a * 12 + 2)
        p = lambda q, b=0.0: (cx + math.cos(a + b) * rx * q * w, cy + math.sin(a + b) * ry * q * w)
        near_line(c, *p(0.12), *p(0.7), 1.5, TEAL)
        near_line(c, *p(0.12), *p(0.62), 0.8, HONEY)
        for b in (-0.09, 0.09):
            near_line(c, *p(0.62), *p(0.9, b), 0.7, TEAL)
    c.put(on & (r > 0.955), SHINE)
    c.put(on & (r > 0.955) & (v > 0.1), HONEY)
    c.put(on & (r > 0.92) & (r <= 0.955), TEAL)
    for share, tone in ((1, TEAL), (0.8, GOLD), (0.6, HONEY), (0.3, SHINE)):
        c.dot(cx, cy, 40, lambda X, Y: np.hypot((X - cx) / rx, (Y - cy) / ry) < 0.13 * share, tone)


#        middle of the leaf, its half width and half height, how deep, how far the stalk leans
POSE = {3: (-78, 92, 34, 14, 0), 4: (-85, 124, 44, 12, 0), 5: (-83, 123, 45, 12, 3), 6: (-76, 121, 47, 16, 6), 7: (-73, 120, 48, 17, 9), 8: (-58, 118, 62, 12, 16), 9: (-40, 114, 76, 7, 24), 10: (-98, 122, 34, 14, -8)}


def leaf(i):
    c = Canvas()
    if i < 3:  # a rolled leaf that grows out of the floor and opens
        top = (OY + 44, OY - 40, OY - 70)[i]
        stalk(c, OX, top)
        s = Canvas()
        if i < 2:
            long = (66, 92)[i]
            tongue(s, OX + 2, top + 14, -math.pi / 2 + 0.05, long, 19, 0, (TEAL, JADE, AQUA))
            for k in range(3):
                tongue(s, OX - 5 + k * 5, top + 8, -math.pi / 2 - 0.05 + k * 0.05, long * (0.82 - 0.1 * k), 4, 4, (DEEP if k == 1 else FOAM,))
            near_line(s, OX + 4, top - long * 0.6, OX + 6, top - long * 0.8, 1.6, HONEY)
            stamp(c, s)
        else:
            blade(c, OX, top - 12, 58, 34, 30)
    else:
        cy, rx, ry, cup, bend = POSE[i if i < 11 else 10]
        stalk(c, OX, OY + cy + 4, bend)
        blade(c, OX, OY + cy, rx, ry, cup, i * 0.12)
    if i > 10:
        c.on &= shards((i - 10) * 0.25, 28, 7)
    c.ink(INK)
    return c


def pearl(i):
    c = Canvas()
    r = (9, 15, 22, 29, 35, 37, 37, 35, 33)[i]
    sx, sy = (1, 1, 1.03, 1.04, 1.05, 1.1, 0.96, 0.92, 0.86)[i], (0.94, 0.92, 0.92, 0.92, 0.92, 0.86, 1.03, 1.06, 1.1)[i]
    tail = (0, 0, 0, 0, 0, 0, 0, 0.62, 1.2)[i]
    s = Canvas()
    def ball(share, dx, dy, tone):
        x, y, w, h = OX + dx * r, OY + dy * r, r * sx * share, r * sy * share
        s.dot(x, y, r * 3, lambda X, Y: np.hypot((X - x) / w, (Y - y) / np.where(Y < y, h * (1 + tail), h)) < 1, tone)
    ball(1, 0, 0, NAVY)
    ball(0.93, -0.01, -0.02, AZURE)
    ball(0.8, 0.04, 0.07, SKY)
    ball(0.62, 0.12, 0.17, PALE)  # the light that has gone through it, down to the right
    ball(0.4, 0.2, 0.27, SHINE if i > 2 else WHITE)
    ball(0.6, -0.1, -0.12, SKY)
    ball(0.42, -0.2, -0.24, AZURE)
    if i > 1:
        ball(0.2, -0.36, -0.42, WHITE)
        ball(0.09, -0.12, -0.62, WHITE)
    else:
        ball(0.3, -0.3, -0.36, WHITE)
    stamp(c, s)
    if i > 2:
        star(c, OX + r * 0.36, OY + r * 0.38, r * 0.36, HONEY, WHITE)
    c.ink(INK)
    return c


def crown(half, i):
    """Half a crown: a wall of water that flares out, with a high point at every pearl; gold along its edge."""
    c = Canvas()
    high = (0.42, 0.86, 1, 0.94, 0.72, 0.42, 0.2)[i] * (112 if half == 'back' else 50)
    rx = (58, 76, 87, 95, 102, 109, 115)[i]
    ry, flare, points = rx * 0.33, (10, 20, 27, 31, 34, 36, 38)[i], 8
    lo, hi = (math.pi, math.tau) if half == 'back' else (0, math.pi)
    angles = np.linspace(lo, hi, 161)
    def edge(t, share):
        k = (t - lo) / (hi - lo) * points
        peak = abs(math.cos(k * math.pi)) ** 2.6  # 1 at every point
        tall = high * (0.42 + 0.58 * peak) * share * (0.86 + 0.14 * math.sin(k * 2.4 + 1))
        out = 1 + flare / rx * share * (0.5 + 0.5 * peak)
        return OX + math.cos(t) * rx * out, OY + math.sin(t) * ry * out - tall
    base = [(OX + math.cos(t) * rx, OY + math.sin(t) * ry) for t in angles[::-1]]
    c.poly([*[edge(t, 1) for t in angles], *base], WHITE)
    c.poly([*[edge(t, 0.93) for t in angles], *base], HONEY)
    c.poly([*[edge(t, 0.86) for t in angles], *base], PALE)
    c.poly([*[edge(t, 0.62) for t in angles], *base], SKY)
    c.poly([*[edge(t, 0.32) for t in angles], *base], AZURE)
    for k in range(points):  # streaks that run up in it, and folds between
        t = lo + (k + 0.5) / points * (hi - lo)
        near_line(c, *edge(t, 0.12), *edge(t, 0.8), 1.7, AZURE)
        for d, share in ((-0.055, 0.72), (0.05, 0.6)):
            q = lo + (min(points, max(0, k + 0.5 + 0.5 * (1 if d > 0 else -1)))) / points * (hi - lo) + d
            near_line(c, *edge(q, 0.1), *edge(q, share), 1.8, PALE if d < 0 else WHITE)
    c.ink(INK)
    for k in range(points + 1):
        t = lo + k / points * (hi - lo)
        x, y = edge(t, 1.0)
        r = (4, 6, 7.4, 7.6, 7, 6, 4)[i] * (1 if half == 'back' else 0.8)
        y -= r * 1.1 + (0, 0, 2, 6, 11, 14, 14)[i]
        s = Canvas()
        for share, d, tone in ((1, 0, AZURE), (0.8, -0.06, SKY), (0.5, 0.16, PALE), (0.36, -0.3, WHITE)):
            disc(s, x + d * r, y + d * r, r * share, ((1, tone),))
        stamp(c, s)
    if i > 3:
        c.on &= shards((i - 3) * 0.23, 22, 5)
    c.ink(INK)
    return c


def splash(i):
    c, rng = Canvas(), random.Random(16)
    r = (54, 88, 88, 98, 107, 114, 119)[i]
    if i < 2:
        for share, tone in ((1.12, AZURE), (1, SKY), (0.84, SHINE), (0.6, WHITE)):
            c.poly([(OX + math.cos(k / 32 * math.tau) * r * share * ((1.4 if k % 8 == 0 else 1.0 + 0.14 * (k % 4 == 0)) if k % 2 == 0 else 0.7), OY + math.sin(k / 32 * math.tau) * r * share * ((1.4 if k % 8 == 0 else 1.0 + 0.14 * (k % 4 == 0)) if k % 2 == 0 else 0.7)) for k in range(32)], tone)
        c.ink(NAVY)
        return c
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.56 + 0.06 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.42, 0.8) * (1 if i < 5 else 0.55), (0, 0, 14, 12, 9.5, 7, 4.4)[i], 6 * (1 if k % 2 else -1), (AZURE, SKY, WHITE) if k % 3 else (GOLD, HONEY, WHITE))
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (8, 6.6, 5, 3.4)[i]
    for share, dx, dy, tone in ((1, 0, 0, AZURE), (0.8, 0.04, 0.06, SKY), (0.5, 0.18, 0.22, PALE), (0.32, -0.34, -0.36, WHITE)):
        disc(c, OX + dx * r, OY + dy * r, r * share, ((1, tone),))
    c.poly([(OX - r * 0.72, OY - r * 0.6), (OX, OY - r * 1.8), (OX + r * 0.72, OY - r * 0.6)], SKY)
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (17, 13, 9, 5.5)[i]
    star(c, OX, OY, r, HONEY, WHITE)
    c.ink(BRONZE)
    return c


def petal(i):
    c, a = Canvas(), i * 1.3 + 0.4
    w = (9, 6, 9, 5)[i]
    tongue(c, OX - math.cos(a) * 18, OY - math.sin(a) * 18, a, 38, w, 7, (SKY, PALE, WHITE))
    x, y = OX - math.cos(a) * 14, OY - math.sin(a) * 14
    disc(c, x, y, 3.6, ((1, GOLD), (0.6, SHINE)))
    c.ink(INK)
    return c


def ripple(i):
    c, r = Canvas(), (26, 46, 66, 84, 98)[i]
    t = np.arctan2((YY - OY) / 0.38, XX - OX)
    for rr, wide, off in ((r, (7, 7, 6, 4.4, 3)[i], 0), (r * 0.6, (5, 5, 4, 3, 1.6)[i], 1.3)):
        d = np.abs(np.hypot(XX - OX, (YY - OY) / 0.38) - rr)
        w = wide * np.clip(1.2 + 0.7 * np.sin(t * 5 + off) - (0, 0, 0.3, 0.7, 1)[i], 0, 1.4)
        c.put(d < w, AZURE)
        c.put(d < w * 0.72, SKY)
        c.put(d < w * 0.36, WHITE)
    c.ink(NAVY)
    return c


def main():
    clips = {'leaf': [(leaf, i) for i in range(14)], 'pearl': [(pearl, i) for i in range(9)], 'back': [(crown, 'back', i) for i in range(7)], 'front': [(crown, 'front', i) for i in range(7)]}
    for name, maker, n in (('splash', splash, 7), ('drop', drop, 4), ('glint', glint, 4), ('petal', petal, 4), ('ripple', ripple, 5)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('lotus-dew', clips)


if __name__ == '__main__':
    main()
