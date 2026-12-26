"""Bakes the scope and the missile of the cannon hare's special (AW29, move 472) into the pixel part pack `hare-scope`.

    python scripts/vfx/specials/bake_hare_scope.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  far-<way>, near-<way>   a ring of the scope with two hare ears, set across the way to the foe, in a far and a near half so that the
                    missile flies through it. R, DR (mirrored: the way up), D (also for U): comes (1), turns (2), lit (1), to
                    pieces (1); 5 each
  missile           a long black missile with a hare's muzzle and ears for fins, -90 to 90 degrees in steps of 15, two fires; 26
  burst             the blow: violet and green, two long ears in it, hollow (7)
  smoke, chip, spark   its trail, splinters, drops of light (5, 4, 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, BLACK, COAL, SLATE, ASH, GREY, SNOW = rgb('100c14', '1e1926', '342b40', '50445e', '7c708a', 'b8b0c0', 'f0ecf4')
WINE, VIOLET, PURPLE, PINK = rgb('401a5c', '7430a4', 'ae48de', 'e4a0ff')
PINE, LEAF, MINT, PALE, WHITE, RED = rgb('14523e', '2aa470', '62e8a0', 'b4ffcc', 'f4fff6', 'f04434')
WAYS = {'R': 30, 'DR': 54, 'D': 90}


def ring(way, i):
    """The whole ring, and which of its pixels lie nearer to the viewer than the way through it."""
    c, h = Canvas(), math.radians(WAYS[way])
    sx, sz, nx, nz = -math.sin(h), math.cos(h), math.cos(h), math.sin(h)
    near = np.zeros_like(c.on)
    turn, hot = (.2, 0, .26, .13, .13)[i], i == 3
    def plane(d):
        x, y = XX - OX - nx * d, YY - OY - nz * d * .6
        a = x / sx
        b = (a * sz * .6 - y) / .8
        return a, b, np.hypot(a, b), np.arctan2(a, b), (.6 * b + .8 * sz * a) > 0
    def put(on, tone, n):
        c.put(on, tone)
        near[on] = n[on]
    def ears(a, b, grow):
        out = np.zeros_like(c.on)
        for m in (-1, 1):
            u, v = (a - m * 20) * math.cos(.3) - m * (b - 74) * math.sin(.3), (b - 74) * math.cos(.3) + m * (a - m * 20) * math.sin(.3)
            k = np.clip(v / 48, 0, 1)
            out |= (v > -6 - grow) & (v < 48 + grow * 2) & (np.abs(u) < (11 + grow) * np.sin(np.clip(k * .84 + .16, 0, 1) * math.pi) ** .7 + grow * .4)
        return out
    for d in range(-8, 9):  # from its far side to the side that is seen
        a, b, r, t, n = plane(d)
        body = (r > 62) & (r < 80) | ears(a, b, 0)
        put(body, INK if d in (-8, 8) else COAL if d < 6 else SLATE, n)
        if abs(d) < 3:
            put((r > 78) & (r < 81.5), PURPLE if not hot else PINK, n)
            put((r > 60) & (r < 63), LEAF if not hot else PALE, n)
    a, b, r, t, n = plane(8)
    seg = ((t + turn) / math.tau * 12) % 1
    for lo, hi, tone in ((63, 79, INK), (64.5, 77.5, BLACK), (66, 76.5, COAL)):
        put((r > lo) & (r < hi), tone, n)
    put((r > 68) & (r < 76) & (seg > .12) & (seg < .88), VIOLET if not hot else PURPLE, n)
    put((r > 71.5) & (r < 75.4) & (seg > .16) & (seg < .84) & (t < .9), PURPLE if not hot else PINK, n)
    put((r > 73.6) & (r < 75.4) & (seg > .2) & (seg < .6) & (t < .2) & (t > -2), PINK if not hot else WHITE, n)
    for lo, hi, tone in ((58.4, 66, INK), (59.6, 65, PINE if not hot else MINT), (60.6, 64, MINT if not hot else PALE), (62, 63.4, PALE if not hot else WHITE)):
        put((r > lo) & (r < hi), tone, n)
    for k in range(4):  # the four marks that point to the middle
        q = (t + turn * 1.5 - k * math.pi / 2 + math.pi) % math.tau - math.pi
        across = np.abs(q * r)
        for grow, tone in ((1.6, INK), (0, MINT if not hot else PALE), (-1.7, WHITE)):
            put((r > 42 - grow * 2) & (r < 60) & (across < (r - 38) * .2 + grow) & (np.abs(q) < .5), tone, n)
    put(ears(a, b, 0), INK, n)
    put(ears(a, b, -1.6), COAL, n)
    put(ears(a + 1, b, -4.6), VIOLET if not hot else PURPLE, n)
    put(ears(a + 1.6, b - 1, -7), MINT if not hot else WHITE, n)
    if i in (0, 4):
        c.on &= shards(.42 if i else .3, 17, 5)
    near |= False
    old = c.on.copy()
    c.ink(INK)
    for step, axis in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
        edge = c.on & ~old & np.roll(old, step, axis)
        near[edge] = np.roll(near, step, axis)[edge]
    return c, near


def half(front, way, i):
    c, near = ring(way, i)
    c.on &= near if front else ~near
    return c


def missile(angle, j):
    c, a = Canvas(), math.radians(angle)
    long = 1 - .16 * abs(math.sin(a))
    at = lambda x, y: (OX + (x * math.cos(a)) * long - y * math.sin(a), OY + (x * math.sin(a)) * long + y * math.cos(a))
    X, Y = XX - OX, YY - OY
    u, v = (X * math.cos(a) + Y * math.sin(a)) / long, -X * math.sin(a) + Y * math.cos(a)
    up = math.cos(a) * .85 + math.sin(a) * .5  # where the light is, across it
    lit = v * (1 if up > 0 else -1)
    # The fire behind it.
    for s, l, w, tones in ((-6, 40, 10, (WINE, PURPLE, PINK)), (6, 36, 10, (WINE, PURPLE, PINK)), (0, 58, 11, (LEAF, MINT, WHITE))):
        tongue(c, *at(-66, s), a + math.pi + s * .02, l * (1.15 if (j + (s > 0)) % 2 else .86), w, 5 if j else -5, tones)
    c.ink(INK)
    # Hare ears for fins, laid back.
    for m, scale in ((-1, 1), (1, .86)):
        for x0, l in ((12, 104), (-24, 58)):
            for grow, tone in ((2.2, INK), (0, BLACK), (-2.4, COAL), (-5.8, VIOLET), (-8.4, PURPLE)):
                pts, back = [], []
                for k in range(13):
                    t = k / 12
                    cx, cy = x0 - l * t * .93 * scale, m * (14 + (58 if l > 60 else 26) * t ** .75 * scale)
                    w = ((13 if l > 60 else 9) + grow) * math.sin(math.pi * (.2 + .8 * t)) ** .75 + .3
                    if w <= .4 and k < 12:
                        continue
                    pts.append(at(cx - w * .55, cy - m * w * .82))
                    back.append(at(cx + w * .55, cy + m * w * .82))
                if len(pts) > 2:
                    c.poly(pts + back[::-1], tone)
            if l > 60:  # a green light in the ear
                for grow, tone in ((3, INK), (1.4, MINT), (0, PALE)):
                    p, q = (x0 - 42 * scale, m * (14 + 31 * scale)), (x0 - 70 * scale, m * (14 + 44 * scale))
                    c.poly([at(p[0] + 3, p[1] - m * grow), at(q[0], q[1] - m * grow), at(q[0] - 3, q[1] + m * grow), at(p[0], p[1] + m * grow)], tone)
    # The body.
    wide = np.where(u > 18, 19 * np.sqrt(np.clip(1 - np.clip((u - 18) / 58, 0, 1) ** 2.1, 0, 1)), np.where(u > -56, 19, 19 - (-56 - u) * .5))
    body = (u > -68) & (u < 76)
    c.put(body & (np.abs(v) < wide + 1.6), INK)
    inside = body & (np.abs(v) < wide)
    q = lit / np.maximum(wide, 1)
    for lo, tone in ((9, BLACK), (.62, COAL), (.2, SLATE)):
        c.put(inside & (q < lo), tone)
    c.put(inside & (q < -.3) & (q > -.62), ASH)
    c.put(inside & (q < -.8), COAL)
    c.put(inside & (np.abs(u + 28) < 15) & (np.abs(q) < 1), VIOLET)  # a violet band
    c.put(inside & (np.abs(u + 28) < 15) & (q < .1), PURPLE)
    c.put(inside & (np.abs(u + 28) < 15) & (q < -.35) & (q > -.62), PINK)
    for x in (-44, -12, 22):
        c.put(inside & (np.abs(u - x) < 1.4), INK)
    for x0, x1 in ((-8, 16),):  # a green line
        c.put(inside & (u > x0 - 1) & (u < x1 + 1) & (np.abs(v - (u - 4) * .12) < 5), INK)
        c.put(inside & (u > x0) & (u < x1) & (np.abs(v - (u - 4) * .12) < 3.4), MINT)
        c.put(inside & (u > x0 + 2) & (u < x1 - 2) & (np.abs(v - (u - 4) * .12) < 1.3), PALE)
    # The muzzle: grey below, with a violet nose and slanting eyes.
    face = inside & (u > 50 - .012 * v * v)
    c.put(inside & (u > 47 - .012 * v * v), INK)
    c.put(face, GREY)
    c.put(face & (q < .05), SNOW)
    c.put(inside & (u > 69), PURPLE)
    for m in (-1, 1):
        s = v * m
        for grow, tone in ((2, INK), (0, MINT), (-1.6, WHITE)):
            c.put(inside & (np.abs(u - 38 + (s - 9) * .9) < 7 + grow) & (np.abs(s - 8 - (38 - u) * .32) < 2.8 + grow), tone)
    c.put((u > -72) & (u < -62) & (np.abs(v) < 15), INK)
    c.put((u > -70.5) & (u < -64) & (np.abs(v) < 13), LEAF)
    c.put((u > -70.5) & (u < -64) & (np.abs(v) < 8), PALE)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (52, 82, 88, 97, 106, 113, 118)[i]
    n = 22
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-.1, .1)
        if abs(math.sin(a / 2 + math.pi / 4)) < .28:
            continue  # room for the ears
        start, long = r * (.2 if i < 2 else .52 + .07 * i), r * rng.uniform(.42, .72) * (1 if i < 4 else .62)
        tones = ((WINE, PURPLE, PINK), (LEAF, MINT, WHITE), (BLACK, VIOLET, PURPLE))[k % 3]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, a, long, (20, 20, 16, 12, 9, 6, 4)[i], 8 * (1 if k % 2 else -1), tones)
    for m in (-1, 1):  # two long ears
        a = -math.pi / 2 + m * .3
        start = r * (.3 if i < 2 else .5 + .07 * i)
        x, y, l, w = OX + math.cos(a) * start, OY + math.sin(a) * start, r * (.86, 1.1, 1.06, .98, .84, .66, .4)[i], (19, 25, 22, 18, 13, 9, 5)[i]
        tongue(c, x, y, a, l, w, 12 * m, (BLACK, COAL, SLATE))
        tongue(c, x + math.cos(a) * l * .1, y + math.sin(a) * l * .1, a, l * .74, w * .6, 9 * m, (VIOLET, MINT, WHITE) if i < 3 else (VIOLET, PURPLE, MINT))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        q = np.hypot(XX - OX, (YY - OY) / .92) / (1 + .2 * np.abs(((a * 11 / math.tau) % 1) * 2 - 1))
        for share, tone in ((.78, VIOLET), (.68, PURPLE), (.56, MINT), (.44, PALE), (.32, WHITE)):
            c.put(q < r * share, tone)
    c.ink(INK)
    return c


def smoke(i):
    """A ball of violet smoke that swells, hollows out and falls apart."""
    c = Canvas()
    for dx, dy, r in ((-9, 4, 9), (9, 5, 10), (0, -6, 12), (-4, 3, 11), (11, -5, 7)):
        k = (.6, .9, 1.1, 1.1, 1)[i]
        for sh, off, tone in ((1, 0, (PURPLE, WINE, WINE, WINE, WINE)[i]), (.74, -2, (PINK, VIOLET, VIOLET, VIOLET, VIOLET)[i]), (.4, -4, (WHITE, PURPLE, PURPLE, VIOLET, VIOLET)[i])):
            c.dot(OX + dx * k + off * .6, OY + dy * k + off, 16, lambda X, Y: np.hypot(X - OX - dx * k - off * .6, Y - OY - dy * k - off) < r * k * sh, tone)
    if i > 2:
        c.on &= shards((i - 2) * .3, 12, 2)
    c.ink(INK)
    return c


def chip(i):
    c, a = Canvas(), i * 1.3 + .4
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r)
    dark, light, edge = ((BLACK, SLATE, MINT), (VIOLET, PURPLE, PINK), (COAL, ASH, PURPLE), (LEAF, MINT, WHITE))[i]
    c.poly([p(0, 14), p(1.7, 7), p(3.1, 10), p(4.5, 7)], dark)
    c.poly([p(0, 12), p(3.1, 8), p(4.5, 6)], light)
    c.poly([p(0, 14), p(1.7, 7), p(1.4, 4)], edge)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (8, 6.4, 4.8, 3)[i]
    for share, tone in ((1, LEAF), (.74, MINT), (.42, WHITE)):
        c.put(np.sqrt(np.abs(XX - OX) / .8) + np.sqrt(np.abs(YY - OY)) < math.sqrt(r * share * 1.7), tone)
    c.ink(INK)
    return c


def main():
    clips = {}
    for way in WAYS:
        clips[f'far-{way}'] = [(half, False, way, i) for i in range(5)]
        clips[f'near-{way}'] = [(half, True, way, i) for i in range(5)]
    clips['missile'] = [(missile, angle, j) for angle in ANGLES for j in range(2)]
    for name, maker, n in (('burst', burst, 7), ('smoke', smoke, 5), ('chip', chip, 4), ('spark', spark, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('hare-scope', clips)


if __name__ == '__main__':
    main()
