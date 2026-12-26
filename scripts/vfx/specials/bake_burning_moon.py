"""Bakes the burning moon of the blazing-moon wolf's special (MA16, move 185) into the pixel part pack `burning-moon`.

    python scripts/vfx/specials/bake_burning_moon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ring              a circle that is drawn with fire in the air (4), closed (1), and fills with fire from below (3); 8
  moon              the moon with a wolf's head of dark seas and craters, in flames: burns (4), glows white (2), cracks (2), its
                    pieces fly apart (6); 14. Its pivot is its middle, it is 104 from there to its edge
  scorch            the floor under it: glows (3), broken and glowing (2), goes out (3); 8
  burst             the blow: fire, hollow (7)
  flame, lump, ember    a flame that stays behind it, pieces of moon, sparks (4 each)
"""
import math
import random

import numpy as np

from bake_charcoal_kiln import cells
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, PITCH, PLUM, MAUVE, LILAC = rgb('150c18', '261826', '3f2a40', '654a66', '94789a')
WINE, BLOOD, RED, FIRE, ORANGE = rgb('5a1420', '9c1c20', 'dc2a1e', 'f8481c', 'ff7a20')
AMBER, YOLK, CREAM, WHITE = rgb('ffa632', 'ffd84e', 'fff0a8', 'fffdf0')
R = 104


def corona(c, i, r=R, long=1.0, tones=(RED, ORANGE, YOLK), level=None):
    """Flames all round it, that are drawn upwards."""
    for k in range(26):
        a = k / 26 * math.tau
        x, y = OX + math.cos(a) * r * .95, OY + math.sin(a) * r * .95
        if level is not None and y < level - 6:
            continue
        up = -math.pi / 2
        turn = a + math.atan2(math.sin(up - a), math.cos(up - a)) * .42
        size = (34 + 16 * math.sin(k * 2.4 + i * 1.7) + 26 * max(0, -math.sin(a))) * long
        tongue(c, x, y, turn, size, 14, 11 * math.sin(k * 1.3 + i * 1.57), tones)


def crater(c, x, y, r, dark, floor, light):
    """A crater: a dark hole, its far wall lit."""
    disc(c, x + 1.2, y + 1.2, r + 2, ((1, light),), .92)
    disc(c, x, y, r + .6, ((1, dark),), .92)
    disc(c, x + r * .22, y + r * .24, r * .68, ((1, floor),), .92)


def wolf(c, tones, eyes, seed=5):
    """The head of a wolf, seen from before, in dark seas; its rim is ragged like the shore of one."""
    dark, sea, shore, pale = tones
    half = [(0, -30), (14, -40), (24, -50), (36, -82), (48, -58), (54, -34), (58, -14), (76, 2), (64, 8), (70, 22), (52, 26), (50, 42), (34, 40), (24, 56), (12, 68), (0, 70)]
    rng = random.Random(seed)
    def side(s, share=1.0, dx=0.0, dy=0.0):
        r = random.Random(seed)
        out = []
        for (x0, y0), (x1, y1) in zip(half, half[1:]):
            for q in (0, .5):
                jag = r.uniform(-1.8, 1.8)
                out.append((OX + s * ((x0 + (x1 - x0) * q) * share + jag * (q > 0)) + dx, OY + (y0 + (y1 - y0) * q) * share + jag * (q > 0) + dy))
        return out + [(OX + dx, OY + half[-1][1] * share + dy)]
    whole = lambda *a: side(1, *a) + side(-1, *a)[::-1]
    c.poly(whole(1.07), shore)
    c.poly(whole(), dark)
    c.poly(whole(.93, -1.5, -2), sea)
    for s in (-1, 1):
        at = lambda x, y: (OX + s * x, OY + y)
        c.poly([at(34, -68), at(43, -48), at(41, -34), at(27, -46)], shore if s < 0 else dark)  # inside the ears
        c.poly([at(9, 2), at(26, -8), at(46, -16), at(42, -3), at(26, 6), at(14, 9)], INK)  # the eyes
        for share, tone in zip((1, .55), eyes):
            c.poly([at(27 + (x - 27) * share, -3 + (y + 3) * share) for x, y in ((13, 3), (27, -6), (42, -12), (39, -3), (26, 4), (16, 6))], tone)
        c.poly([at(4, 14), at(20, 20), at(24, 38), at(12, 54), at(0, 58), at(0, 14)], pale if s < 0 else shore)  # the muzzle
        near_line(c, *at(1, 48), *at(15, 40), 1.6, INK)
        c.poly([at(16, 41), at(11, 43), at(12, 52)], WHITE)  # a fang
    c.poly([(OX - 11, OY + 22), (OX + 11, OY + 22), (OX + 5, OY + 33), (OX, OY + 36), (OX - 5, OY + 33)], INK)
    near_line(c, OX, OY + 34, OX, OY + 47, 1.4, INK)
    # A crescent on its brow, like the one on its master's chest.
    m = (np.hypot(XX - OX, YY - OY + 24) < 13) & (np.hypot(XX - OX, YY - OY + 30) > 11.4)
    c.put(m, eyes[0])


def globe(i, hot=0, cracked=0):
    """The moon itself: rock in four tones, seas and craters."""
    c = Canvas()
    tones = ((BLOOD, RED, FIRE, ORANGE, AMBER), (RED, ORANGE, AMBER, YOLK, CREAM))[hot]
    n = lambda x, y: np.sin(x * .11 + 1) + np.sin(y * .13 + x * .05 + 2) + .6 * np.sin(x * .23 - y * .19)
    d = np.hypot(XX - OX, YY - OY)
    lit = -(XX - OX) / R * .5 - (YY - OY) / R * .62 + .75 * np.sqrt(np.clip(1 - (d / R) ** 2, 0, 1)) + .05 * n(XX, YY)
    for lo, tone in zip((-9, .02, .38, .74, 1.02), tones):
        c.put((d < R) & (lit > lo), tone)
    for x, y, r in ((-66, -44, 11), (-80, -8, 7), (-52, -72, 6), (70, -52, 12), (52, -80, 6), (84, -14, 6), (-70, 42, 9), (-44, 74, 12), (-14, 90, 6), (66, 52, 13), (38, 80, 8), (86, 26, 5), (2, -82, 9), (18, -92, 4)):
        crater(c, OX + x, OY + y, r, tones[0], tones[1], tones[4] if x < 20 else tones[3])
    wolf(c, (PITCH, PLUM, MAUVE, LILAC) if not hot else (WINE, BLOOD, RED, FIRE), (YOLK, WHITE) if not hot else (WHITE, WHITE))
    if cracked:
        rng, row = random.Random(9), []
        for k in range(9):
            a, x, y = k / 9 * math.tau + rng.uniform(-.2, .2), OX, OY + 6
            for _ in range(6):
                nx, ny = x + math.cos(a) * 19, y + math.sin(a) * 19
                if math.hypot(nx - OX, ny - OY) > R - 2:
                    break
                row.append((x, y, nx, ny, 1.3 - .13 * _))
                x, y, a = nx, ny, a + rng.uniform(-.8, .8)
        for w, tone in ((4.4 + cracked, WINE), (1.8 + cracked, YOLK), (.4 + cracked * .7, WHITE)):
            for x, y, nx, ny, thin in row:
                near_line(c, x, y, nx, ny, w * thin, tone)
    c.on &= d < R
    return c


def moon(i):
    out = Canvas()
    if i < 8:
        hot = int(i in (4, 5, 7))
        corona(out, i, long=1 if i < 4 else 1.25, tones=(RED, ORANGE, YOLK) if not hot else (ORANGE, YOLK, WHITE))
        out.ink(INK)
        body = globe(i, hot, i - 5 if i > 5 else 0)
        out.put(np.hypot(XX - OX, YY - OY) < R + 2, INK)
        out.rgb[body.on], out.on[body.on] = body.rgb[body.on], True
        return out
    # Its pieces fly apart, each on its own way, and get smaller.
    q, src = (.1, .28, .48, .68, .85, 1)[i - 8], globe(i, int(i < 10), 2 if i < 10 else 0)
    who, mx, my, gap, luck = cells(42, 11)
    solid = src.on & (gap > (1.5, 3, 5, 8, 12, 16)[i - 8])
    for n in np.unique(who[solid]):
        at = solid & (who == n)
        x, y, own = mx[at][0] - OX, my[at][0] - OY, luck[at][0]
        if own < q * .5 - .12:
            continue
        away = math.hypot(x, y) or 1
        far = 74 * q * (.7 + .6 * own)
        dx, dy = x / away * far * 1.15, y / away * far * .8 + 70 * q * q - 26 * q
        ys, xs = np.nonzero(at)
        tx, ty = np.round(xs + dx).astype(int), np.round(ys + dy).astype(int)
        ok = (tx > 3) & (tx < 436) & (ty > 3) & (ty < 436)
        out.rgb[ty[ok] + 0, tx[ok]], out.on[ty[ok], tx[ok]] = src.rgb[ys[ok], xs[ok]], True
    edge = out.on & ~np.roll(out.on, (-2, -2), (0, 1))  # what was inside still glows
    out.put(edge, (WHITE, YOLK, AMBER, ORANGE, RED, BLOOD)[i - 8])
    out.ink(INK)
    return out


def ring(i):
    c = Canvas()
    share = (.24, .5, .78, 1)[i] if i < 4 else 1
    level = (OY + 200, OY + 48, OY - 6, OY - 66)[i - 4] if i > 3 else None
    if level is not None:  # fire rises in it
        d = np.hypot(XX - OX, YY - OY)
        for down, tone in ((0, FIRE), (9, ORANGE), (24, AMBER), (52, YOLK)):
            c.put((d < R - 3) & (YY > level + down + 6 * np.sin(XX * .06 + i * 2) + 3 * np.sin(XX * .17 + i)), tone)
        for k in range(9):
            x = OX + (k - 4) * 21
            if abs(x - OX) < math.sqrt(max(0, R * R - (level - OY) ** 2)) - 8:
                tongue(c, x, level + 12, -math.pi / 2, 32 + 8 * math.sin(k * 2 + i), 12, 6 * (-1) ** k, (FIRE, ORANGE, YOLK))
    n = int(44 * share)
    at = lambda k: (OX + math.cos(-math.pi / 2 + k / 44 * math.tau) * R, OY + math.sin(-math.pi / 2 + k / 44 * math.tau) * R)
    for k in range(n):
        a, fresh = -math.pi / 2 + k / 44 * math.tau, 1 - (n - k) / 60
        if k % 2 == 0:
            tongue(c, *at(k), a + .5 * math.atan2(math.sin(-math.pi / 2 - a), math.cos(-math.pi / 2 - a)), (24 + 12 * math.sin(k * 1.9 + i * 2)) * fresh, 9, 8, (RED, ORANGE, YOLK))
    for w, tone in ((7, RED), (5.2, ORANGE), (3.2, YOLK), (1.4, WHITE)):
        for k in range(n):
            near_line(c, *at(k), *at(k + 1), w * (.6 + .4 * k / n if share < 1 else 1), tone)
    if share < 1:  # the head of the stroke
        x, y = at(n)
        for k in range(8):
            tongue(c, x, y, k * math.pi / 4 + i * .3, 30 if k % 2 else 20, 7, 0, (ORANGE, YOLK, WHITE))
        disc(c, x, y, 13, ((1, YOLK), (.7, WHITE)))
    c.ink(INK)
    return c


def scorch(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / .56
    a, d = np.arctan2(y, x), np.hypot(x, y)
    ragged = 1 + .09 * np.sin(a * 7 + 1) + .06 * np.sin(a * 13 + 2)
    r = (46, 74, 98)[i] if i < 3 else 118
    if i < 3:
        for share, tone in ((1, BLOOD), (.84, RED), (.62, FIRE), (.36, ORANGE)):
            c.put(d < r * ragged * share, tone)
        c.on &= (d > r * .3) & (np.abs(np.sin(d * .16 - i)) > .24)  # rings of glow
    else:
        cool = i > 4
        for share, tone in ((1, PITCH), (.92, PLUM), (.7, PITCH)):
            c.put(d < r * ragged * share, tone)
        rng, row = random.Random(3), []
        for k in range(13):  # cracks full of fire, plates between them
            b, px, py = k / 13 * math.tau + rng.uniform(-.1, .1), 0.0, 0.0
            for s in range(7):
                nx, ny = px + math.cos(b) * 18, py + math.sin(b) * 18
                if math.hypot(nx, ny) > r:
                    break
                row.append((OX + px, OY + py * .56, OX + nx, OY + ny * .56, 4.4 - s * .46))
                px, py, b = nx, ny, b + rng.uniform(-.7, .7)
        for share, tone in ((1, RED if cool else FIRE), (.5, ORANGE if cool else YOLK)):
            for px, py, nx, ny, w in row:
                near_line(c, px, py, nx, ny, w * share, tone)
        for k in range(19):  # broken edges that stand up
            b = k / 19 * math.tau
            px, py, h = OX + math.cos(b) * r * .98, OY + math.sin(b) * r * .55, 9 + 8 * ((k * 5) % 3)
            c.poly([(px - 11, py + 5), (px - 2 + math.cos(b) * 8, py - h), (px + 11, py + 5)], PLUM)
            c.poly([(px - 11, py + 5), (px - 2 + math.cos(b) * 8, py - h), (px - 1, py + 5)], MAUVE)
        if cool:
            c.on &= shards((i - 4) * .26, 26, 8)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(19)
    r = (58, 90, 98, 107, 114, 120, 124)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.12, .12)
        start = r * (.2 if i < 2 else .54 + .055 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a - .22 * math.cos(a), r * rng.uniform(.56, .95) * (1 if i < 5 else .66), (20, 22, 19, 16, 12, 8, 4)[i], 14 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (BLOOD, FIRE, ORANGE))
    if i < 2:
        disc(c, OX, OY, r * .8, ((1, ORANGE), (.86, YOLK), (.6, WHITE)), .9)
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    tongue(c, OX, OY + 12, -math.pi / 2, (52, 46, 34, 20)[i], (16, 15, 11, 7)[i], 12 * (-1) ** i, (RED, ORANGE, YOLK) if i < 3 else (BLOOD, FIRE))
    c.ink(INK)
    return c


def lump(i):
    c, a = Canvas(), i * math.pi / 2 + .5
    pts = [(OX + math.cos(a + k * math.tau / 7) * r, OY + math.sin(a + k * math.tau / 7) * r) for k, r in enumerate((14, 11, 15, 11, 14, 10, 12))]
    c.poly(pts, PLUM)
    lit = sorted(pts, key=lambda p: p[0] + p[1])
    c.poly(sorted(lit[:4], key=lambda p: math.atan2(p[1] - OY, p[0] - OX)) + [(OX, OY)], RED)
    c.poly([pts[0], pts[1], pts[2], (OX, OY)], ORANGE)
    c.poly([pts[1], pts[2], (OX + 1, OY + 1)], YOLK)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 4.8, 3.6, 2.4)[i]
    for share, tone in ((1, RED), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'ring': (ring, 8), 'moon': (moon, 14), 'scorch': (scorch, 8), 'burst': (burst, 7), 'flame': (flame, 4), 'lump': (lump, 4), 'ember': (ember, 4)}
    bake('burning-moon', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
