"""Bakes the rune stones of the shadow-pattern conjurer's special (MA06, move 163) into the pixel part pack `thunder-triangle`.

    python scripts/vfx/specials/bake_thunder_triangle.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  stone-l, stone-r, stone-b   a leaning rune stone with cream hems and the crescent of its master's staff on top, left, right and
                    behind: comes out of the floor (3), dark (1), its rune burns (2), white hot (1), flies to pieces (4); 11 each
  seal              the triangle on the floor that joins them, shadow in it: is drawn (4), glows (3), goes (3); 10
  pillar            a pillar of lightning 400 high, the pivot in its middle: strikes (2), stands (4), thins out (3); 9
  burst             the blow: forked lightning, hollow (7)
  spark, chip       (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb

INK, NIGHT, PLUM, VIOLET, MAUVE, LILAC = rgb('150e22', '281a3e', '3f2d60', '59427f', '7a62a4', 'a48fc8')
UMBER, SAND, CREAM, SNOW = rgb('7a5c70', 'c8a89c', 'fbe2cc', 'fff8ec')
DEEP, GLOW, PINK, PALE, WHITE = rgb('5a14a4', '9a30ea', 'c86cff', 'ecb8ff', 'ffffff')
CORNERS = ((0, -54), (108, 32), (-108, 32))  # where the stones stand
TALL = 132


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def star(c, x, y, r, tones, thin=0.3):
    for share, tone in tones:
        q = r * share
        c.dot(x, y, r + 1, lambda X, Y: (np.abs(X - x) / q + np.abs(Y - y) / (q * thin) < 1) | (np.abs(Y - y) / q + np.abs(X - x) / (q * thin) < 1) | (np.abs(X - x) + np.abs(Y - y) < q * 0.5), tone)


def fling(src, q, size, seed, mid, out, drop, floor):
    """A solid thing in pieces: every piece flies its own way, falls to the floor and gets smaller."""
    rng = np.random.default_rng(seed)
    n = 440 // size + 3
    px, py, luck = rng.random((n, n)), rng.random((n, n)), rng.random(n * n)
    gx, gy = (XX // size).astype(int), (YY // size).astype(int)
    near, nxt, who = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, n - 1), np.clip(gy + dy, 0, n - 1)
            d = np.hypot(XX - (gx + dx + px[iy, ix]) * size, YY - (gy + dy + py[iy, ix]) * size)
            closer = d < near
            nxt, who, near = np.where(closer, near, np.minimum(nxt, d)), np.where(closer, iy * n + ix, who), np.where(closer, d, near)
    solid, c = src.on & (nxt - near > size * 0.5 * q ** 1.4), Canvas()
    for k in np.unique(who[solid]):
        if luck[k] < q * 0.7 - 0.2:
            continue
        ys, xs = np.nonzero(solid & (who == k))
        x, y = xs.mean() - mid[0], ys.mean() - mid[1]
        far = math.hypot(x, y) or 1
        go, up = out * q * (0.6 + 0.7 * luck[k]), 60 * q * (0.5 + luck[k])
        ty = ys + y / far * go * 0.6 - up + drop * q * q
        ty = np.round(ty - max(0, ty.max() - floor)).astype(int)
        tx = np.round(xs + x / far * go).astype(int)
        ok = (tx > 2) & (tx < 437) & (ty > 2) & (ty < 437)
        c.rgb[ty[ok], tx[ok]], c.on[ty[ok], tx[ok]] = src.rgb[ys[ok], xs[ok]], True
    c.ink(INK)
    return c


def jag(c, x0, y0, x1, y1, r, rng, tones=(DEEP, PINK, WHITE), n=5, wild=.2, taper=False, fork=False):
    """A crooked line of lightning in layers; `fork`: with a shorter arm."""
    long, a = math.hypot(x1 - x0, y1 - y0), math.atan2(y1 - y0, x1 - x0)
    row = [(x0, y0)]
    for k in range(1, n):
        off, t = (1 if k % 2 else -1) * long * wild * rng.uniform(.5, 1), (k + rng.uniform(-.22, .22)) / n
        row.append((x0 + math.cos(a) * long * t - math.sin(a) * off, y0 + math.sin(a) * long * t + math.cos(a) * off))
    row.append((x1, y1))
    for share, tone in zip((1, .62, .3), tones):
        for k, (p, q) in enumerate(zip(row, row[1:])):
            near_line(c, *p, *q, max(r * share * (1 - .8 * k / n if taper else 1), .6), tone)
    if fork:
        x, y = row[n // 2]
        b = a + rng.choice((-.7, .7))
        jag(c, x, y, x + math.cos(b) * long * .42, y + math.sin(b) * long * .42, r * .6, rng, tones, 3, wild, True)


def carved(c, at, rune, tones):
    """The rune of a stone: a moon over a stroke, a star, or a bolt."""
    for r, tone in tones:
        if rune == 'l':
            for k in range(9):
                a = math.radians(50 + k * 32.5)
                b = math.radians(50 + (k + 1) * 32.5)
                if k < 8:
                    near_line(c, *at(-6 + 10 * math.cos(a), 78 + 12 * math.sin(a)), *at(-6 + 10 * math.cos(b), 78 + 12 * math.sin(b)), r, tone)
            near_line(c, *at(-15, 50), *at(-2, 56), r, tone)
            near_line(c, *at(-2, 78), *at(-1, 78), r, tone)
        elif rune == 'r':
            for p, q in (((-1, 96), (-14, 74)), ((-14, 74), (1, 74)), ((1, 74), (-12, 48))):
                near_line(c, *at(*p), *at(*q), r, tone)
            near_line(c, *at(-15, 90), *at(-15, 86), r, tone)
            near_line(c, *at(3, 56), *at(3, 52), r, tone)
        else:
            for p, q in (((-6, 98), (-6, 48)), ((-18, 74), (6, 74)), ((-13, 86), (1, 62)), ((1, 86), (-13, 62))):
                near_line(c, *at(*p), *at(*q), r, tone)


def stone(way, i):
    lean, seed = {'l': 0.13, 'r': -0.13, 'b': 0.0}[way], {'l': 3, 'r': 5, 'b': 8}[way]
    lit = (0, 0, 0, 0, 1, 2, 3, 3, 3, 2, 1)[i]
    sunk = (104, 44, 0)[i] if i < 3 else 0
    c, rng = Canvas(), np.random.default_rng(seed)
    h = OY - YY + sunk
    x = XX - OX - lean * h
    at = lambda px, ph: (OX + px + lean * ph, OY + sunk - ph)
    step = np.clip((h + 20) // 15, 0, 14).astype(int)
    nick = rng.uniform(-3.2, 2.6, (2, 15))
    q = np.clip(h / TALL, 0, 1)
    wide = 31 - 7 * q + 4 * np.clip(1 - q * 5, 0, 1)
    left, right = -wide + nick[0][step], wide + nick[1][step]
    top = TALL + 5 - 0.28 * x - 7 * (x > 12)
    body = (x > left) & (x < right) & (h > -9 + 5 * np.abs(x / 34) ** 2) & (h < top)
    ridge = 0.42 * wide + 3 * np.sin(h * 0.11 + seed) + nick[1][step] * 0.6
    front = x < ridge
    # Broad chips on its front, each with its own tone.
    chip = np.sin(np.floor((h + x * 0.6) / 19) * 2.1 + np.floor((x - h * 0.3) / 15) * 3.7 + seed)
    light = np.where(front, 0.52 - 0.2 * x / wide + 0.22 * (q - 0.5) + 0.13 * chip, 0.02 + 0.12 * q + 0.08 * chip)
    light = light + 0.5 * (x < left + 5) + 0.4 * (h > top - 6) * front - 0.3 * (front & (x > ridge - 2.5))
    for lo, tone in ((-9, NIGHT), (0.12, PLUM), (0.42, VIOLET), (0.72, MAUVE), (0.98, LILAC)):
        c.put(body & (light > lo), tone)
    # Cream hems round it, with points like those of a robe.
    for low, tip in ((12, 1), (106, -1)):
        zig = np.abs(((x + 100) / 13) % 1 - 0.5) * 2 * 9
        band = (h - low + x * 0.08) * tip
        hem = body & (band > -5) & (band < 5 + zig)
        c.put(body & (band > -7.4) & (band < 7.4 + zig), INK)
        c.put(hem, np.array(UMBER))
        c.put(hem & front, SAND)
        c.put(hem & front & (light > 0.46), CREAM)
        c.put(hem & (x < left + 6), SNOW)
    # Cracks.
    for k in range(4):
        y0, side = 34 + k * 22, 1 if k % 2 else -1
        px = side * (24 if side > 0 else 25)
        near_line(c, *at(px, y0), *at(px - side * 9, y0 + 6), 1.3, INK)
        near_line(c, *at(px - side * 9, y0 + 6), *at(px - side * 13, y0 + 1), 1, INK)
    # Its rune.
    carved(c, at, way, (((4.4, INK), (2.6, NIGHT)), ((5, INK), (3.8, DEEP), (2.4, GLOW)), ((5.4, INK), (4.4, GLOW), (2.8, PINK), (1.3, WHITE)), ((6.4, GLOW), (5, PINK), (3.4, WHITE)))[lit])
    # The crescent on top, an orb in it.
    s, (mx, my) = Canvas(), at(-3, TALL + 25)
    s.poly([at(-11, TALL + 1), at(-7, TALL + 10), at(1, TALL + 10), at(5, TALL - 1)], SAND)
    d, hole = np.hypot(XX - mx, YY - my), np.hypot(XX - mx - 1, YY - my + 9)
    moon = (d < 28) & (hole > 21.5)
    shade = -(XX - mx) * 0.6 - (YY - my) * 0.5
    for lo, tone in ((-99, UMBER), (-14, SAND), (-5, CREAM), (12, SNOW)):
        s.put(moon & (shade > lo), tone)
    over(c, s)
    s = Canvas()
    ox, oy = mx + 1, my - 6
    disc(s, ox, oy, 13, ((1, (NIGHT, DEEP, GLOW, PINK)[lit]), (0.74, (PLUM, GLOW, PINK, WHITE)[lit]), (0.4, (VIOLET, PINK, PALE, WHITE)[lit])))
    star(s, ox, oy, 10, ((1, (MAUVE, PALE, WHITE, WHITE)[lit]),), 0.3)
    over(c, s)
    if lit > 1:
        rng2 = random.Random(i * 5 + seed)
        s = Canvas()
        for k in range(4):
            a = rng2.uniform(0, math.tau)
            jag(s, ox + math.cos(a) * 12, oy + math.sin(a) * 12, ox + math.cos(a) * 30, oy + math.sin(a) * 28, 3, rng2, n=3, wild=.3, taper=True)
        over(c, s)
    c.on &= YY < OY + 12 - 5 * np.abs((XX - OX) / 34) ** 2 if sunk else True
    # Torn floor at its foot.
    s, rng2 = Canvas(), random.Random(seed)
    for k in range(9):
        u = (k / 8 - .5) * 2
        px, py, up = OX + u * (44 if i > 2 else 52), OY + 11 - 7 * u * u, rng2.uniform(9, 17) * (1.6 if i < 2 else 1)
        s.poly([(px - 9, py + 5), (px - 2 + u * 7, py - up), (px + 9, py + 5)], PLUM if u > 0 else VIOLET)
        s.poly([(px - 9, py + 5), (px - 2 + u * 7, py - up), (px - 1, py + 5)], MAUVE)
    over(c, s)
    c.ink(INK)
    if i > 6:
        return fling(c, (0.2, 0.45, 0.72, 0.95)[i - 7], 24, seed, (OX, OY - 60), 92, 110, OY + 14)
    return c


def seal(i):
    c = Canvas()
    grow = (0.3, 0.6, 0.85, 1)[i] if i < 4 else 1
    pts = [(OX + x, OY + y) for x, y in CORNERS]
    mx, my = OX, OY + 3
    # Its shadow fills the inside, patterns run through it.
    if i > 2:
        s = 1 if i < 7 else (0.86, 0.66, 0.4)[i - 7]
        c.poly([(mx + (x - mx) * s, my + (y - my) * s) for x, y in pts], NIGHT)
        dx, dy = (XX - OX), (YY - my) / 0.42
        d = np.hypot(dx, dy)
        inside = c.on.copy()
        a = np.arctan2(dy, dx)
        for r, w, tone in ((66, 4.4, DEEP), (66, 2, GLOW), (40, 3, DEEP)):
            c.put(inside & (np.abs(d - r) < w), tone)
        c.put(inside & (np.abs(d - 53) < 6) & (np.abs(((a / math.tau * 12 + i * 0.16) % 1) - 0.5) < 0.16), GLOW)
        c.put(inside & (d < 31) & (np.hypot(dx - 11, dy + 7) > 25), PLUM if i in (3, 9) else GLOW)
        c.put(inside & (d < 27) & (np.hypot(dx - 13, dy + 8) > 27), PINK if i in (4, 5, 6) else VIOLET)
    bright = (WHITE, PALE, WHITE)[i % 3]
    for r, tone in ((6.4, DEEP), (4.6, GLOW), (3, PINK), (1.4, bright)):
        r *= 1 if i < 7 else (0.8, 0.55, 0.3)[i - 7]
        for k in range(3):
            (x0, y0), (x1, y1) = pts[k], pts[(k + 1) % 3]
            if i < 7:
                near_line(c, x0, y0, x0 + (x1 - x0) * grow, y0 + (y1 - y0) * grow, r, tone)
            else:
                for n in range(6):  # it goes out piece by piece
                    a, b = (n + .12 * (i - 6)) / 6, (n + 1 - .16 * (i - 6)) / 6
                    near_line(c, x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, x0 + (x1 - x0) * b, y0 + (y1 - y0) * b, r, tone)
    if i < 4:  # the light that draws the line
        for k in range(3):
            (x0, y0), (x1, y1) = pts[k], pts[(k + 1) % 3]
            star(c, x0 + (x1 - x0) * grow, y0 + (y1 - y0) * grow, 15, ((1, GLOW), (.8, PALE), (.5, WHITE)), .34)
    if i > 7:
        c.on &= shards((i - 7) * 0.28, 24, 3)
    c.ink(INK)
    return c


def pillar(i):
    c, rng = Canvas(), random.Random(i * 11 + 2)
    fat = (0.4, 0.8, 1, 1.08, 1, 1.1, 0.66, 0.4, 0.18)[i]
    y0, y1 = OY - 204, OY + (40 if i == 0 else 190)
    # Side arms first, then the body in layers over its whole length.
    s = Canvas()
    for k in range(7 if i < 6 else 4):
        y, side = y0 + (k + .6) / 8.4 * (y1 - y0), 1 if (k + i) % 2 else -1
        jag(s, OX, y, OX + side * rng.uniform(40, 66), y + rng.uniform(16, 52), 5.4 * (0.5 + fat * 0.5), rng, n=4, wild=.26, taper=True, fork=i in (2, 3, 4, 5))
    over(c, s)
    n = 13
    mid = [0] + [(1 if k % 2 else -1) * rng.uniform(5, 13) for k in range(1, n)] + [0]
    ys = np.linspace(y0, y1, n + 1)
    centre = np.interp(YY, ys, mid)
    k = np.clip((YY - y0) / (y1 - y0), 0, 1)
    saw = np.abs(((YY * 0.052 + i * 0.37) % 1) - 0.5) * 2
    half = (9 + 17 * np.clip(k * 1.7, 0, 1) ** 0.8 + 8 * saw + 10 * np.clip((k - 0.9) / 0.1, 0, 1)) * fat * np.clip(k * 9, 0.1, 1)
    on = (YY > y0) & (YY < y1)
    for share, tone, off in ((1.28, INK, 0), (1.12, DEEP, 0), (0.88, GLOW, 0.05), (0.64, PINK, 0.1), (0.42, PALE, 0.12), (0.26, WHITE, 0.14)):
        c.put(on & (np.abs(XX - OX - centre * (0.7 + share * 0.3) + off * 14 * fat) < half * share), tone)
    # A second, thinner line winds round it.
    s, turns = Canvas(), []
    for j in range(23):
        t = j / 22
        turns.append((OX + math.sin(t * 15 + i * 1.6) * (13 + 22 * t) * fat, y0 + 14 + t * (y1 - y0 - 30), math.cos(t * 15 + i * 1.6)))
    for r, tone in ((3.8, DEEP), (2.6, PINK), (1.3, WHITE)):
        for (ax, ay, az), (bx, by, _) in zip(turns, turns[1:]):
            if az > -0.2:
                near_line(s, ax, ay, bx, by, r * (0.5 + 0.5 * fat), tone)
    over(c, s)
    if i:  # where it stands
        s = Canvas()
        for j in range(11):
            a = math.pi + (j + .5) / 11 * math.pi if j % 2 else (j + .5) / 11 * math.pi
            r = rng.uniform(40, 62) * (0.4 + 0.6 * fat)
            jag(s, OX + math.cos(a) * 14, y1 - 7 + math.sin(a) * 3, OX + math.cos(a) * r, y1 - 7 + math.sin(a) * r * 0.24, 4 * (0.5 + 0.5 * fat), rng, n=3, wild=.2, taper=True)
        over(c, s)
    if i > 6:
        c.on &= shards((i - 6) * 0.2, 26, i)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (58, 98, 110, 118, 124, 128, 131)[i]
    for k in range(15):
        a = k / 15 * math.tau + rng.uniform(-.08, .08)
        r0, r1 = r * (.05 if i < 2 else .42 + .08 * i), r * rng.uniform(.98, 1.24)
        jag(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .86, OX + math.cos(a) * r1, OY + math.sin(a) * r1 * .86, (12, 12, 8.4, 7, 5.4, 4, 2.6)[i], rng, (DEEP, PINK, WHITE) if k % 3 else (GLOW, PALE, WHITE), 5, .13, True, i < 5)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jags = .74 + .26 * np.abs((a / math.tau * 12 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.84, GLOW), (.68, PINK), (.52, PALE), (.38, WHITE)):
            c.put(d < r * share * jags, tone)
    c.ink(INK)
    return c


def spark(i):
    c, rng = Canvas(), random.Random(i + 2)
    a, r = i * 1.1 + .4, (18, 16, 12, 8)[i]
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, (4.4, 3.8, 3, 2.2)[i], rng, n=3, wild=.3)
    c.ink(INK)
    return c


def chip(i):
    c, a = Canvas(), i * math.pi / 2 + 0.4
    pts = [(OX + math.cos(a + k * math.tau / 5) * r, OY + math.sin(a + k * math.tau / 5) * r) for k, r in enumerate((12, 9, 13, 8, 11))]
    c.poly(pts, PLUM)
    lit = sorted(pts, key=lambda p: p[0] + p[1])
    c.poly([lit[0], lit[1], (OX + 1, OY + 1), lit[2]], MAUVE)
    c.poly([lit[0], lit[1], (OX - 1, OY - 1)], LILAC if i % 2 else CREAM)
    near_line(c, OX, OY, *lit[-1], 1.4, GLOW)
    c.ink(INK)
    return c


def main():
    counts = {'seal': (seal, 10), 'pillar': (pillar, 9), 'burst': (burst, 7), 'spark': (spark, 4), 'chip': (chip, 4)}
    bake('thunder-triangle', {**{f'stone-{way}': [(stone, way, i) for i in range(11)] for way in 'lrb'}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
