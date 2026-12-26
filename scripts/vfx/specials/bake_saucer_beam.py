"""Bakes the flying saucer and the heart bomb of the space invader's special (AW32, move 391) into the pixel part pack `saucer-beam`.

    python scripts/vfx/specials/bake_saucer_beam.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  saucer            black and white with magenta lamps, a glass dome and capsules that hang under it: the lamps run (4), its belly
                    shines (2), the hatch is open (1), to pieces (3); 10
  cone              the light under it, the floor is 85 below the pivot: opens (2), rises in bands (3), goes out (1); 6
  rim               the edge of the light on the floor, before the foe (2)
  lure              a heart on a crooked wire, swinging (3), goes out (1); 4
  bomb              a giant heart of magenta in black bands with a cyan lamp: blinks (2), flat as it lands (1), white-hot (1); 4
  burst             the blow, in the shape of a heart, hollow (7)
  chip, spark       splinters and drops of light (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, BLACK, COAL, SLATE, ASH = rgb('120a18', '221a2c', '3a3046', '5e526c', '8c7e98')
GREY, SNOW, WHITE = rgb('b8a8be', 'ecdfee', 'fffaff')
NIGHT, PLUM, GRAPE, MAGENTA, PINK, ROSE = rgb('32083e', '5c1270', '9018a4', 'd42cdc', 'fa60fa', 'ffb8ff')
TEAL, CYAN, ICE = rgb('0c7ca0', '1ce0f8', 'd0ffff')
FLOOR, HIGH = OY + 85, 172
X, Y = XX - OX, YY - OY


def oval(c, x, y, rx, ry, tone, more=True):
    c.put((((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2 < 1) & more, tone)


def heart(x, y, r):
    """How far inside a heart each pixel is: below 1 inside."""
    u, v = np.abs(X - x) / r, -(Y - y) / r
    return np.where(v > -.05, np.hypot((u - .5) / .56, (v - .12) / .56), np.hypot(np.maximum(u - .02, 0) / np.maximum(1.06 * (1 + v * .93), .02), np.where(v < -1.08, 9, 0)))


def saucer(i):
    c = Canvas()
    shine, hatch = i in (4, 5), i == 6
    # Capsules that hang under the rim, like the ones that float at its shoulder.
    for k, x in enumerate((-86, -50, 50, 86)):
        y = (25 if abs(x) > 60 else 35) + (0, 2, 0, -2)[(i + k) % 4]
        for r, tone in ((9, INK), (7, BLACK)):
            near_line(c, OX + x, OY + y - 15, OX + x, OY + y + 24, r * .55, tone)
        near_line(c, OX + x, OY + y - 2, OX + x, OY + y + 13, 9, INK)
        a, b = (MAGENTA, ROSE) if k in (0, 3) else (CYAN, ICE)
        near_line(c, OX + x, OY + y - 2, OX + x, OY + y + 13, 7, a)
        near_line(c, OX + x - 2.4, OY + y - 3, OX + x - 2.4, OY + y + 8, 2, b)
    # The belly with the lamp or the hatch in it.
    for y, rx, ry, tone in ((22, 66, 24, INK), (20, 64, 23, BLACK), (17, 61, 21, COAL)):
        oval(c, 0, y, rx, ry, tone)
    oval(c, -8, 15, 48, 17, SLATE, (Y > 12) & (X < 20))
    for rx, ry, tone in ((45, 14.5, INK), (43, 13, PLUM if not shine else MAGENTA), (36, 10.5, GRAPE if not shine else PINK), (26, 7.5, MAGENTA if not shine else ROSE), (14, 4, PINK if not shine else WHITE)) if not hatch else ((45, 14.5, INK), (43, 13, MAGENTA), (39, 11, NIGHT), (34, 9, INK)):
        oval(c, 0, 31, rx, ry, tone)
    # The rim: a thick dark edge, then the upper side in curved black and white stripes.
    for k in range(13):
        oval(c, 0, 10 - k, 122 - abs(k - 6) * .7, 29, INK if k < 2 else BLACK if k < 7 else COAL)
    a, r = np.arctan2((Y + 4) / 29, X / 119), np.hypot(X / 119, (Y + 4) / 28)
    top = r < 1
    c.put(top, INK)
    stripe = ((a / math.tau * 14 + r * 1.1) % 1)
    c.put(top & (r < .975), COAL)
    c.put(top & (r < .975) & (a > -2.9) & (a < -.5), SLATE)
    white = top & (r < .955) & (stripe < .5)
    c.put(top & (r < .97) & (stripe < .55), INK)
    c.put(white, GREY)
    c.put(white & ((a > 1.7) | (a < -1.1)), SNOW)
    c.put(white & ((a > 2.3) | (a < -2.2)) & (stripe > .12), WHITE)
    # Lamps round the edge; the light runs from one to the next.
    for k in range(11):
        t = math.pi * (k + .5) / 11
        x, y = math.cos(t) * 113, 5 + math.sin(t) * 26.5
        on = (k + i) % 4 == 0 or shine or hatch and k % 2 == i % 2
        wide = .55 + .45 * math.sin(t)
        for r_, tone in ((8.4, INK), (6.6, GRAPE if not on else MAGENTA), (5, MAGENTA if not on else ROSE), (2.6, PINK if not on else WHITE)):
            oval(c, x, y, r_ * wide, r_ * .92, tone)
    # The collar and the dome of glass, with the pilot's one eye behind it.
    for y, rx, ry, tone in ((-13, 60, 16, INK), (-14, 58, 14.6, GRAPE), (-15, 58, 14, MAGENTA), (-17, 55, 12.6, PINK), (-19, 52, 11.6, INK)):
        oval(c, 0, y, rx, ry, tone)
    dome = lambda g: ((X / (46 + g)) ** 2 + ((Y + 20) / (46 + g)) ** 2 < 1) & (Y < -18) | ((X / (46 + g)) ** 2 + ((Y + 20) / (10 + g * .5)) ** 2 < 1)
    c.put(dome(2), INK)
    c.put(dome(0), NIGHT)
    c.put(dome(-3) & (np.hypot(X + 8, Y + 34) < 42), PLUM)
    c.put(dome(-6) & (np.hypot(X + 14, Y + 42) < 27), GRAPE)
    for grow, tone in ((3, INK), (0, CYAN), (-2.4, ICE)):
        c.put(dome(-8) & (np.abs(Y + 32 - X * .22) < 5.4 + grow - np.abs(X + 2) * .16) & (np.abs(X + 2) < 22 + grow), tone)
    c.put(dome(-4) & ~dome(-9) & (X < -8) & (Y < -34), ROSE)
    c.put(dome(-4) & ~dome(-8) & (X > 14) & (Y < -26) & (Y > -46), MAGENTA)
    # A crooked fin on top, like the one on its head.
    c.poly([(OX - 9, OY - 62), (OX - 3, OY - 84), (OX + 14, OY - 100), (OX + 9, OY - 78), (OX + 11, OY - 60)], INK)
    c.poly([(OX - 6, OY - 63), (OX - 1, OY - 82), (OX + 10, OY - 94), (OX + 6, OY - 78), (OX + 7, OY - 62)], COAL)
    c.poly([(OX + 1, OY - 82), (OX + 10, OY - 94), (OX + 6, OY - 79)], PINK)
    if i > 6:
        c.on &= shards((i - 6) * .24, 30, 6)
    c.ink(INK)
    return c


def cone(i):
    c = Canvas()
    part = (.3, .7, 1, 1, 1, .22)[i]
    k = (YY - FLOOR + HIGH) / HIGH  # 0 at the saucer, 1 on the floor
    half = (30 + 82 * np.clip(k, 0, 1.4)) * part
    pool = (X / (112 * part)) ** 2 + ((YY - FLOOR) / 33) ** 2 < 1
    beam = (k > 0) & (k <= 1) & (np.abs(X) < half) | pool
    c.put(beam, PLUM)
    u = X / np.maximum(half, 1)
    phase = ((YY - 16 * np.sqrt(np.clip(1 - u * u, 0, 1)) * (.4 + k)) / 30 + (i - 2) / 3) % 1
    if i < 5:
        c.put(beam & (phase < .5), GRAPE)
        c.put(beam & (phase < .5) & (np.abs(u + .1) < .62), MAGENTA)
        c.put(beam & (phase < .14) & (np.abs(u + .1) < .8), PINK)
    side = beam & ~pool
    for lo, tone in ((.9, MAGENTA), (.94, PINK), (.975, ROSE)):
        c.put(side & (np.abs(u) > lo), tone)
    d = np.hypot(X / (112 * part), (YY - FLOOR) / 33)
    for lo, tone in ((.86, MAGENTA), (.92, PINK), (.965, ROSE)):
        c.put(pool & (d > lo) & (YY > FLOOR), tone)
    c.ink(NIGHT)
    return c


def rim(i):
    """The front edge of the light, with small tongues that lick up."""
    c = Canvas()
    for k in range(13):
        t = math.pi * (k + .5) / 13
        tongue(c, OX + math.cos(t) * 109, OY + math.sin(t) * 31 + 3, -math.pi / 2, 15 + 7 * ((k + i) % 2), 5, 4 if k % 2 else -4, (GRAPE, MAGENTA, ROSE))
    d = np.hypot(X / 112, Y / 33)
    for lo, hi, tone in ((.9, 1.03, GRAPE), (.92, 1.0, PINK), (.95, .985, WHITE)):
        c.put((d > lo) & (d < hi) & (Y > 1), tone)
    c.ink(NIGHT)
    return c


def shell(c, x, y, r, tones):
    """A heart in layers, light from the upper left."""
    dark, mid, light, high, spot = tones
    c.put(heart(x, y, r + 2.4) < 1, INK)
    c.put(heart(x, y, r) < 1, dark)
    c.put(heart(x - r * .035, y - r * .04, r * .9) < 1, mid)
    c.put(heart(x - r * .1, y - r * .1, r * .7) < 1, light)
    c.put((heart(x - r * .1, y - r * .1, r * .62) < 1) & (np.hypot(X - x + r * .42, Y - y + r * .2) < r * .4), high)
    c.put(np.hypot((X - x + r * .52) * .9 + (Y - y + r * .36) * .5, (Y - y + r * .36) * 1.1) < r * .15, spot)


def lure(i):
    c = Canvas()
    lean = (-5, 0, 5, 0)[i]
    pts = [(lean * .3, -4), (lean * .5 - 2, -16), (lean + 3, -26), (lean - 3, -33), (lean + 2, -41)]
    for r, tone in ((2.8, INK), (1.2, CYAN)):
        for p, q in zip(pts, pts[1:]):
            near_line(c, OX + p[0], OY + p[1], OX + q[0], OY + q[1], r, tone)
    for r, tone in ((5, INK), (3.4, CYAN), (1.6, ICE)):
        oval(c, lean + 2, -43, r, r, tone)
    shell(c, lean * .4, 4, 22, (GRAPE, MAGENTA, PINK, ROSE, WHITE))
    if i == 3:
        c.on &= shards(.45, 14, 4)
    c.ink(INK)
    return c


def bomb(i):
    c = Canvas()
    hot, flat = i == 3, i == 2
    r = 74
    if flat:
        global X, Y
        X, Y = (XX - OX) / 1.16, (YY - OY - 12) / .84
    try:
        # A fuse like its crooked fin, with a spark of cyan.
        pts = [(0, -34), (4, -52), (-5, -64), (6, -78)]
        for rr, tone in ((7, INK), (4.6, COAL), (2, SLATE)):
            for p, q in zip(pts, pts[1:]):
                near_line(c, OX + p[0], OY + p[1], OX + q[0], OY + q[1], rr, tone)
        for k in range(6):
            a = k / 6 * math.tau + i * .5
            tongue(c, OX + 6 + math.cos(a) * 4, OY - 82 + math.sin(a) * 4, a, 17 if (k + i) % 2 else 11, 4, 2, (TEAL, CYAN, WHITE))
        shell(c, 0, 0, r, (GRAPE, MAGENTA, PINK, ROSE, WHITE) if not hot else (PINK, ROSE, WHITE, WHITE, WHITE))
        inside = heart(0, 0, r - 1.5) < 1
        # Bands of black metal that hold it, riveted, and a lamp where they meet.
        for m in (-1, 1):
            s = (Y - 8) - m * X * .62
            for w, tone in ((9.5, INK), (7.4, COAL if not hot else MAGENTA), (3, SLATE if not hot else PINK)):
                c.put(inside & (np.abs(s + (2 if w < 4 else 0)) < w), tone)
            for t in (-46, -28, 28, 46):
                for rr, tone in ((3.4, INK), (2.2, GREY)):
                    c.put(inside & (np.hypot(X - t, Y - 8 - m * t * .62) < rr), tone)
        lit = i % 2 == 1
        for rr, tone in ((19, INK), (16.4, SLATE), (14, INK), (12, TEAL if not lit else CYAN), (8.6, CYAN if not lit else ICE), (4, ICE if not lit else WHITE)):
            oval(c, 0, 8, rr, rr, tone)
    finally:
        X, Y = XX - OX, YY - OY
    c.ink(INK)
    return c


def rimpoint(t, r):
    """A point on the line of a heart and the way straight out of it."""
    f = lambda q: (16 * math.sin(q) ** 3 / 16.5 * r, -(13 * math.cos(q) - 5 * math.cos(2 * q) - 2 * math.cos(3 * q) - math.cos(4 * q)) / 16.5 * r)
    (x, y), (x1, y1), (x2, y2) = f(t), f(t - .02), f(t + .02)
    long = math.hypot(x2 - x1, y2 - y1) or 1
    return x, y, math.atan2(-(x2 - x1) / long, (y2 - y1) / long)


def burst(i):
    c, rng = Canvas(), random.Random(21)
    r = (44, 76, 78, 88, 97, 104, 109)[i]
    n = 30
    for k in range(n):
        t = (k + .5) / n * math.tau
        x, y, a = rimpoint(t, r)
        if math.hypot(x, y) < r * .35:
            continue
        long = r * rng.uniform(.34, .62) * (1 if i < 4 else .66)
        tones = ((GRAPE, PINK, WHITE), (PLUM, MAGENTA, ROSE), (TEAL, CYAN, ICE), (NIGHT, GRAPE, PINK))[k % 4]
        tongue(c, OX + x * (.7 if i < 2 else 1), OY + (y - 4) * (.7 if i < 2 else 1), a, long, (18, 18, 14, 11, 8.5, 6, 4)[i], 6 * (1 if k % 2 else -1), tones)
    if i < 2:
        for share, tone in ((1.06, GRAPE), (.94, MAGENTA), (.8, PINK), (.62, ROSE), (.44, WHITE)):
            c.put(heart(0, -4, r * share) < 1, tone)
    elif i < 5:  # the line of the heart itself stays for a while
        h = heart(0, -r * .02, r * 1.1)
        inner = heart(0, -r * .02, r * (.86, .93, .99)[i - 2]) > 1
        c.put((h < 1) & inner, GRAPE)
        c.put((heart(0, -r * .02, r * 1.05) < 1) & (heart(0, -r * .02, r * (.9, .96, 1.01)[i - 2]) > 1), PINK)
        if i < 4:
            c.put((heart(0, -r * .02, r * 1.0) < 1) & (heart(0, -r * .02, r * (.93, .97)[i - 2]) > 1), WHITE)
    c.ink(INK)
    return c


def chip(i):
    c, a = Canvas(), i * 1.3 + .4
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r)
    dark, light, edge = ((BLACK, SLATE, PINK), (GRAPE, MAGENTA, ROSE), (GREY, SNOW, WHITE), (TEAL, CYAN, ICE))[i]
    c.poly([p(0, 14), p(1.7, 7), p(3.1, 10), p(4.5, 7)], dark)
    c.poly([p(0, 12), p(3.1, 8), p(4.5, 6)], light)
    c.poly([p(0, 14), p(1.7, 7), p(1.4, 4)], edge)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (8, 6.4, 4.8, 3)[i]
    for share, tone in ((1, GRAPE), (.74, PINK), (.42, WHITE)):
        c.put(np.sqrt(np.abs(X) / .8) + np.sqrt(np.abs(Y)) < math.sqrt(r * share * 1.7), tone)
    c.ink(INK)
    return c


def main():
    counts = {'saucer': (saucer, 10), 'cone': (cone, 6), 'rim': (rim, 2), 'lure': (lure, 4), 'bomb': (bomb, 4), 'burst': (burst, 7), 'chip': (chip, 4), 'spark': (spark, 4)}
    bake('saucer-beam', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
