"""Bakes the scissors and the cut sky of the sky-splitting pincer lord's special (MA23, move 199) into the pixel part pack
`paper-sky`.

    python scripts/vfx/specials/bake_paper_sky.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  dash              the dashed line in the air, slanting up to the right: runs along it (4), shines (2); 6
  scissors          giant scissors made of its own pincers, the points to the right along the line, the pivot is where they
                    cut: open, half, shut (3), lit (1), break (4); 8
  sky               the piece of the air behind the foe, the pivot is the middle of the cut: the slit grows (4), the paper folds down and shows the stars (4), the
                    stars twinkle (2), it closes up and tears (5); 15
  slash             the cut itself: a white line through everything, then thin (6)
  scrap, star       what flies (6 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, NIGHT, NAVY, INDIGO, SLATE, STEEL = rgb('100c1c', '1c1836', '2c2850', '40386e', '5c5488', '8a84b0')
BLUE, CYAN, ICE = rgb('2c9cd8', '46d4fa', 'b4f4ff')
PLUM, VIOLET, ORCHID, LILAC, WHITE = rgb('4c2a86', '8a48dc', 'bc6cf6', 'dcc4fa', 'ffffff')
PAPER = rgb('6c6a9c', '8f90c0', 'b4b8dc', 'd8dcf2', 'f6f8ff')
TILT = math.radians(-15)  # the line of the cut on the screen
CA, SA = math.cos(TILT), math.sin(TILT)
WIDE = 172
along = lambda u, v: (OX + u * CA - v * SA, OY + u * SA + v * CA)
U, V = (XX - OX) * CA + (YY - OY) * SA, -(XX - OX) * SA + (YY - OY) * CA


def dash(i):
    c = Canvas()
    run = (.3, .55, .8, 1, 1, 1)[i]
    for k in range(11):
        u = (k / 10 - .5) * 2 * WIDE
        if k / 10 > run + .01:
            continue
        head = i < 4 and (k + 1) / 10 > run
        w = 5 if head else 3.8
        lit = head or i > 3 and (k + i * 2) % 4 == 0
        for more, tone in ((2.4, INK), (0, BLUE if not lit else CYAN), (-1.7, ICE if not lit else WHITE)):
            near_line(c, *along(u - 9, 0), *along(u + 9, 0), w + more, tone)
    return c


def curve(points, n=9):
    """A smooth line through the points."""
    p = [points[0], *points, points[-1]]
    out = []
    for k in range(len(points) - 1):
        a, b, d, e = p[k:k + 4]
        for m in range(n):
            t = m / n
            out.append(tuple(.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3) for j in (0, 1)))
    return out + [points[-1]]


def half(c, s, open_, lit):
    """One half of the scissors: a pincer for a blade, a bow of horn for a handle. `s`: -1 the upper blade."""
    a = TILT + s * open_
    ca, sa = math.cos(a), math.sin(a)
    px, py = along(-66, 0)  # the rivet
    # u to the points, v away from the other blade.
    at = lambda u, v: (px + u * ca - s * v * sa, py + u * sa + s * v * ca)
    flat = lambda pts, tone: c.poly([at(*p) for p in pts], tone)
    back = curve([(-12, 10), (20, 30), (62, 40), (104, 32), (136, 14), (152, -5)])
    edge = [(152, -5), (128, 0), (118, -4), (108, 3), (92, 3), (82, -5), (72, 4), (52, 4), (42, -4), (32, 4), (4, -8), (-12, -8)]
    d = Canvas()
    d.poly([at(*p) for p in back + edge], INK)
    # The bow of the handle.
    ring = curve([(-8, -4), (-34, 8), (-62, 26), (-92, 28), (-108, 10), (-98, -8), (-74, -8), (-48, 0), (-14, 12)])
    for p, q in zip(ring, ring[1:]):
        near_line(d, *at(*p), *at(*q), 8, INK)
    for _ in range(2):
        d.on = grown(d.on)
    c.put(d.on, INK)
    for r, dx, dy, tone in ((8, 0, 0, NAVY), (6, -1, -1.4, INDIGO), (3, -2, -2.6, BLUE), (1.4, -2.4, -3.2, CYAN)):
        for p, q in zip(ring, ring[1:]):
            (x0, y0), (x1, y1) = at(*p), at(*q)
            near_line(c, x0 + dx, y0 + dy, x1 + dx, y1 + dy, r, tone)
    # The blade: dark shell, a cyan back, a violet cutting edge with teeth.
    flat(back + edge, NAVY)
    top = s < 0
    flat([(u, v * .84) for u, v in back] + [(120, 6), (60, 14), (0, 2)], INDIGO if top else NAVY)
    flat(curve([(30, 32), (64, 39), (104, 31), (134, 14), (150, -3)]) + [(124, 10), (100, 20), (66, 25), (40, 22)], (CYAN if top else BLUE) if not lit else ICE)
    flat(curve([(44, 34), (70, 37), (104, 29), (130, 13)]) + [(104, 24), (70, 31)], (ICE if top else CYAN) if not lit else WHITE)
    flat([(152, -5), (128, 0), (118, -4), (108, 3), (92, 3), (82, -5), (72, 4), (52, 4), (42, -4), (32, 4), (34, 10), (56, 10), (74, 10), (94, 9), (112, 8), (130, 5)], VIOLET if not lit else LILAC)
    flat([(150, -4), (128, 1), (118, -3), (108, 4), (92, 4), (82, -4), (72, 5), (52, 5), (42, -3), (33, 5), (34, 7), (56, 7), (94, 6.4), (130, 3)], LILAC if not lit else WHITE)
    for u, v in ((14, 14), (26, 16)):
        flat([(u - 5, v), (u + 2, v + 6), (u + 7, v), (u, v - 6)], ORCHID if not lit else WHITE)


def rivet(c, lit):
    x, y = along(-66, 0)
    d = np.abs(XX - x) + np.abs(YY - y)
    star = np.minimum(np.abs(XX - x), np.abs(YY - y)) * 3.4 + np.maximum(np.abs(XX - x), np.abs(YY - y))
    r = np.hypot(XX - x, YY - y)
    for lim, tone in ((18, INK), (15.6, PLUM), (13, NAVY)):
        c.put(r < lim, tone)
    c.put(star < 14, ORCHID if not lit else WHITE)
    c.put(d < 4.4, WHITE)


def scissors(i):
    c = Canvas()
    open_, lit = (.5, .27, .03, .03)[min(i, 3)], i == 3
    half(c, 1, open_, lit)
    half(c, -1, open_, lit)
    rivet(c, lit)
    if i > 3:
        c.on &= shards((i - 3) * .22, 24, 4)
    c.ink(INK)
    return c


def stars(c, m, turn):
    """The deep behind the paper: a drift of violet, and stars in it."""
    c.put(m, NIGHT)
    f = np.sin(U * .021 + V * .016 + 1) + .7 * np.sin(U * .043 - V * .05) + .4 * np.sin(V * .09 + U * .017) + .24 * np.sin(U * .15 + V * .11)
    mist = 1.3 - np.abs(V - 62 + 26 * np.sin(U * .02)) / 40 + .5 * f
    for lim, tone in ((.1, NAVY), (.62, PLUM), (1.2, VIOLET), (1.72, ORCHID)):
        c.put(m & (mist > lim), tone)
    rng = random.Random(12)
    for k in range(84):
        u, v, big = rng.uniform(-WIDE, WIDE), rng.uniform(4, 170), k % 7 == 0
        x, y = along(u, v)
        r = (13 if (k // 7 + turn) % 2 else 9) if big else (1.9 if (k + turn) % 3 else 1.2)
        dx, dy = np.abs(XX - x), np.abs(YY - y)
        s = np.minimum(dx, dy) * 3.2 + np.maximum(dx, dy) if big else np.maximum(dx, dy)
        c.put(m & (s < r), (CYAN if k % 2 else LILAC) if big else (WHITE, ICE, LILAC)[k % 3])
        if big:
            c.put(m & (s < r * .55), WHITE)


TOP = (along(-162, 0), along(162, 0))  # the cut
FOLD = ((OX - 124, OY + 136), (OX + 134, OY + 108))  # where the sheet is bent over


def torn(p, q, seed, n=7, wild=6):
    """The way from p to q as torn paper."""
    rng = random.Random(seed)
    return [(p[0] + (q[0] - p[0]) * k / n + (rng.uniform(-wild, wild) if 0 < k < n else 0), p[1] + (q[1] - p[1]) * k / n + (rng.uniform(-3, 3) if 0 < k < n else 0)) for k in range(n + 1)]


def area(pts):
    d = Canvas()
    d.poly(pts, INK)
    return d.on


def sky(i):
    """Under the cut the air comes loose like a sheet of paper, folds over to the front and hangs down: behind it is deep night."""
    c = Canvas()
    if i < 4:  # only a slit so far
        reach = (U / 162 + 1) / 2
        gap = 6.4 * np.clip(((.3, .56, .82, 1.2)[i] - reach) * 5, 0, 1) * np.clip(reach * 9, 0, 1) * np.clip((1 - reach) * 9, 0, 1) + (4 * np.sin(np.clip(reach, 0, 1) * math.pi) if i == 3 else 0)
        c.put((np.abs(V) < gap + 2.4) & (gap > .3), PAPER[4])
        c.put(np.abs(V) < gap - .4, NIGHT)
        c.put(np.abs(V) < gap * .4, VIOLET)
        c.ink(INK)
        return c
    a = math.radians((36, 66, 122, 162, 166, 156)[min(i - 4, 5)])
    hole = area([*torn(FOLD[0], TOP[0], 3), *torn(TOP[1], FOLD[1], 5)])
    c.put(hole, PAPER[3])
    inner = hole.copy()
    for _ in range(4):  # a pale torn rim
        inner &= np.roll(inner, 1, 0) & np.roll(inner, -1, 0) & np.roll(inner, 1, 1) & np.roll(inner, -1, 1)
    c.put(inner, INK)
    for _ in range(2):
        inner &= np.roll(inner, 1, 0) & np.roll(inner, 1, 1)
    stars(c, inner, i % 2)
    c.ink(INK)
    # The sheet: its free edge swings to the viewer and down.
    k, near = math.cos(a) * (1 if a < math.pi / 2 else .6), math.sin(a)
    free = [(f[0] + (t[0] - f[0]) * k * (1 if k > 0 else -.4) + s * 17 * near, f[1] + (t[1] - f[1]) * k + 26 * near) for f, t, s in zip(FOLD, TOP, (-1, 1))]
    edge = torn(free[0], free[1], 8, 14, 0)
    sheet = area([FOLD[0], *torn(FOLD[0], free[0], 2, 4, 4)[1:-1], *edge, *torn(free[1], FOLD[1], 4, 4, 4)[1:-1], FOLD[1]])
    for _ in range(2):
        c.put(grown(grown(sheet)) & ~sheet, INK)
    x = (XX - FOLD[0][0]) / (FOLD[1][0] - FOLD[0][0])
    base = FOLD[0][1] + (FOLD[1][1] - FOLD[0][1]) * x
    end = free[0][1] + (free[1][1] - free[0][1]) * np.clip((XX - free[0][0]) / (free[1][0] - free[0][0]), 0, 1)
    q = np.clip((YY - base) / np.where(np.abs(end - base) < 1, 1, end - base), 0, 1)
    face = a < math.pi / 2  # one still sees its front, which is the colour of dusk
    row = np.array([SLATE, STEEL, PAPER[1], PAPER[2]] if face else [PAPER[4], PAPER[3], PAPER[2], PAPER[3]])
    c.put(sheet, row[np.digitize(q + .05 * np.sin(XX * .06), (.2, .55, .84))][sheet])
    crease = (x * 4 + q * .5 + .1) % 1  # folds that run through it
    c.put(sheet & (crease < .025), PAPER[0] if face else PAPER[1])
    c.put(sheet & (crease > .025) & (crease < .07), PAPER[2] if face else PAPER[4])
    c.put(sheet & (np.abs(q - .88) < .035 / max(.3, abs(k))) & ((x * 13) % 1 < .6), BLUE)  # half of the dashed line is still on it
    if i > 9:
        c.on &= shards((i - 9) * .175, 34, 9)
    c.ink(INK)
    return c


def slash(i):
    c = Canvas()
    long, wide = (150, 206, 208, 208, 208, 208)[i], (13, 15, 9, 6, 3.6, 2)[i]
    q = np.clip(1 - np.abs(U / long) ** 1.6, 0, 1)
    gap = np.ones_like(q, bool) if i < 2 else np.sin(U * .11 + i) > -.9 + .4 * (i - 2)
    for share, tone in ((1, VIOLET), (.7, CYAN), (.44, WHITE)):
        c.put((np.abs(V) < wide * q * share) & (np.abs(U) < long) & gap, tone)
    c.on[:2] = c.on[-2:] = c.on[:, :2] = c.on[:, -2:] = False
    c.ink(INK)
    return c


def scrap(i):
    """A torn bit of paper that turns over: pale back, night on its face."""
    c, a = Canvas(), i * 1.05 + .3
    thin = (1, .7, .3, .75, 1, .4)[i]
    p = lambda x, y: (OX + x * math.cos(a) - y * thin * math.sin(a), OY + x * math.sin(a) + y * thin * math.cos(a))
    face = i in (0, 1, 5)
    c.poly([p(-12, -7), p(3, -11), p(13, -3), p(8, 9), p(-7, 10)], PAPER[2] if face else NAVY)
    c.poly([p(-12, -7), p(3, -11), p(13, -3), p(-2, 1)], PAPER[4] if face else VIOLET)
    c.poly([p(-2, 1), p(13, -3), p(8, 9)], PAPER[3] if face else PLUM)
    c.ink(INK)
    return c


def star(i):
    c, r = Canvas(), (12, 9, 6.4, 4)[i]
    dx, dy = np.abs(XX - OX), np.abs(YY - OY)
    s = np.minimum(dx, dy) * 3 + np.maximum(dx, dy)
    for share, tone in ((1, ORCHID if i % 2 else CYAN), (.66, ICE), (.36, WHITE)):
        c.put(s < r * share, tone)
    c.ink(INK)
    return c


def main():
    counts = {'dash': (dash, 6), 'scissors': (scissors, 8), 'sky': (sky, 15), 'slash': (slash, 6), 'scrap': (scrap, 6), 'star': (star, 4)}
    bake('paper-sky', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
