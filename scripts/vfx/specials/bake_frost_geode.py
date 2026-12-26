"""Bakes the giant geode of the ice-core stone spirit's special (MA02, move 310) into the pixel part pack `frost-geode`.

    python scripts/vfx/specials/bake_frost_geode.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  left, right       the two halves of a geode as big as a house, where they meet on the floor is 90 inwards of
                    and 100 below the pivot: come out of the floor rolled back (2), open (1), half shut (2), shut (1), glow (3), white hot (1), fly to pieces (5); 15 each
  core              the ice core in its middle: cold (1), glows (3), white (1); 5
  lip               the near edge of the shell before the foe: comes up (2), stands (1), lit (1), breaks (3); 7
  burst             the blow: long points of ice all round, hollow (7)
  shard, stone      what flies (4 each)
  dust              grains and dust of stone on the floor (5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, rgb

INK, SOOT, SLATE, STONE, SAND, CHALK = rgb('17151c', '3a3742', '676370', '938d95', 'c4b8b6', 'e8dedb')
NAVY, DEEP, BLUE, AZURE, ICE, FROST, WHITE = rgb('142448', '1c4a9c', '2f86ec', '56b4ff', '9fe0ff', 'd6f6ff', 'ffffff')
COLD, CLEAR, GLOW, HOT = (DEEP, BLUE, AZURE, ICE, WHITE), (BLUE, AZURE, ICE, FROST, WHITE), (AZURE, ICE, FROST, WHITE, WHITE), (ICE, FROST, WHITE, WHITE, WHITE)
RX, RY = 104, 110
TURN = (62, 62, 62, 40, 15, 0, 0, 0, 0, 0, 6, 11, 16, 20, 24)  # how far a half is rolled back
SUNK = (128, 58)
HEAT = (0, 0, 0, 0, 0, 0, 1, 2, 2, 3, 3, 3, 2, 1, 1)


def prism(c, x, y, a, long, wide, tones=COLD, tip=.36, root=.8):
    """A crystal from its root at (x, y): three long faces and a cut point, lit from the upper left."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, v: (x + ux * long * k - uy * wide * v, y + uy * long * k + ux * wide * v)
    lit = 1 if uy * .6 - ux * .8 > 0 else -1
    s, top, e, r = 1 - tip, (1, -.1 * lit), .36 * lit, -.42 * lit
    m = 1.6 / max(wide, 1)
    c.poly([p(-.02, -root - m), p(s, -1 - m), p(1 + 2.4 / max(long, 8), 0), p(s, 1 + m), p(-.02, root + m)], INK)
    c.poly([p(0, -root), p(s, -1), p(*top), p(s, 1), p(0, root)], tones[0])
    c.poly([p(0, r * root), p(s, r), p(*top), p(s + tip * .1, lit), p(0, lit * root)], tones[1])
    c.poly([p(0, e * root), p(s - tip * .06, e), p(s, lit), p(0, lit * root)], tones[2])
    c.poly([p(s - tip * .06, e), p(*top), p(s, lit)], tones[3])
    c.poly([p(s, r), p(*top), p(s - tip * .06, e)], tones[2])
    if wide > 4:
        c.poly([p(.08, .84 * lit * root), p(s - .06, .86 * lit), p(s - .1, .56 * lit), p(.14, .56 * lit * root)], tones[4])


def cells(X, Y, size, seed):
    """Facets: for each pixel the number and the middle of its cell, and how far the next one is."""
    n = 440 // size + 9
    rng = np.random.default_rng(seed)
    px, py = .15 + .7 * rng.random((n, n)), .15 + .7 * rng.random((n, n))
    gx, gy = np.floor(X / size).astype(int) + n // 2, np.floor(Y / size).astype(int) + n // 2
    near, nxt, who = np.full(X.shape, 1e9), np.full(X.shape, 1e9), np.zeros(X.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, n - 1), np.clip(gy + dy, 0, n - 1)
            d = np.hypot(X - (ix - n // 2 + px[iy, ix]) * size, Y - (iy - n // 2 + py[iy, ix]) * size)
            closer = d < near
            nxt = np.where(closer, near, np.minimum(nxt, d))
            who, near = np.where(closer, iy * n + ix, who), np.where(closer, d, near)
    ids = np.arange(n * n)
    mx, my = (ids % n - n // 2 + px.ravel()) * size, (ids // n - n // 2 + py.ravel()) * size
    return who, mx[who], my[who], nxt - near, np.random.default_rng(seed + 1).random(n * n)[who]


def half(s, i):
    """One half; s = -1 the left one, 1 the right one."""
    c, rng = Canvas(), random.Random(7 + s)
    turn, heat = math.radians(TURN[i]) * s, HEAT[i]
    cy, floor = RY - 6, OY + 100
    mid, high = OX - s * 90 + RX * turn, floor - cy + (SUNK[i] if i < 2 else 0)  # it rolls on its round back
    X, H = XX - mid, high - YY
    x, h = X * math.cos(turn) - H * math.sin(turn), X * math.sin(turn) + H * math.cos(turn) + cy
    put = lambda lx, lh: (mid + lx * math.cos(turn) + (lh - cy) * math.sin(turn), high - (-lx * math.sin(turn) + (lh - cy) * math.cos(turn)))
    who, mx, my, gap, luck = cells(x, h, 25, 4)
    a, d = np.arctan2(h - cy, x), np.hypot(x / RX, (h - cy) / RY)
    knob = .035 * np.sign(luck - .5) * np.clip(gap / 5, 0, 1) - .03 * (gap < 1.6)
    own = s * x > 0
    # Crystals on the back of the shell, as on its own back.
    ways = (1.02, .52, .05, -.42)
    for k, b in enumerate(ways):
        px, ph = s * math.cos(b) * RX * .93, cy + math.sin(b) * RY * .93
        X0, Y0 = put(px, ph)
        X1, Y1 = put(s * math.cos(b + .22) * RX * 2, cy + math.sin(b + .22) * RY * 2)
        prism(c, X0, Y0, math.atan2(Y1 - Y0, X1 - X0), (42, 54, 46, 32)[k], (11, 14, 12, 9)[k], (COLD, CLEAR, GLOW, HOT)[heat])
    shell = own & (d < 1 + knob)
    c.put(shell, SOOT)
    # The facets of the skin, lit where they look up and to the left on the screen.
    nx, ny = mx / RX, (my - cy) / RY
    long = np.maximum(np.hypot(nx, ny), .01)
    sx, sy = (nx * math.cos(turn) + ny * math.sin(turn)) / long, -(-nx * math.sin(turn) + ny * math.cos(turn)) / long
    light = .54 - .3 * sx - .4 * sy + .4 * (luck - .5)
    for lo, tone in ((.14, SLATE), (.4, STONE), (.66, SAND), (.92, CHALK)):
        c.put(shell & (gap > 1.5) & (light > lo), tone)
    # The bands under the skin, wavy.
    wave = .014 * np.sin(a * 17) + .01 * np.sin(a * 31 + 1)
    for r, tone in ((.83, INK), (.81, DEEP if heat < 3 else AZURE), (.775, FROST), (.75, BLUE if heat < 3 else ICE), (.715, NAVY if heat < 2 else DEEP)):
        c.put(own & (d + wave < r), tone)
    if heat:  # light from the core
        ray = .06 * np.sin(a * 11) + .05 * np.sin(a * 23 + i)
        for r, tone in (((.44, DEEP), (.3, BLUE)), ((.62, BLUE), (.46, AZURE), (.32, ICE)), ((.7, AZURE), (.58, ICE), (.44, FROST), (.32, WHITE)))[heat - 1]:
            c.put(own & (d + ray < r), tone)
    # Its inside is full of points that look to the core.
    for row, (n, r0, deep, w) in enumerate(((9, .74, .3, 9), (7, .78, .44, 14))):
        for k in sorted(range(n), key=lambda k: -math.sin((k + .5) / n * math.pi - math.pi / 2)):
            b = ((k + .5) / n - .5) * (math.pi - .12) + rng.uniform(-.05, .05)
            X0, Y0 = put(s * math.cos(b) * RX * r0, cy + math.sin(b) * RY * r0)
            X1, Y1 = put(s * 3, cy + rng.uniform(-10, 10))
            tones = (COLD, CLEAR, GLOW, HOT)[heat] if row else ((DEEP, DEEP, BLUE, AZURE, ICE), COLD, CLEAR, GLOW)[heat]
            prism(c, X0, Y0, math.atan2(Y1 - Y0, X1 - X0), RX * deep * rng.uniform(.8, 1.12), w * rng.uniform(.8, 1.1), tones)
    c.ink(INK)
    c.on &= (YY < floor + 5) & (YY > 4)
    c.ink(INK)
    if i > 9:  # in shards, that go outwards
        q = (i - 9) / 5
        src = c
        c = Canvas()
        block, bx, by, gap2, luck2 = cells(XX - mid, YY - high, 30, 9)
        solid = src.on & (gap2 > q * 15)
        for n in np.unique(block[solid]):
            at = solid & (block == n)
            if luck2[at][0] < q * .8 - .22:
                continue
            gx, gy = bx[at][0], by[at][0]
            away = math.hypot(gx, gy) or 1
            dx, dy = gx / away * 74 * q, gy / away * 60 * q + 70 * q * q - 26 * q
            ys, xs = np.nonzero(at)
            tx, ty = np.round(xs + dx).astype(int), np.round(ys + dy).astype(int)
            ok = (tx > 2) & (tx < 437) & (ty > 2) & (ty < 437)
            c.rgb[ty[ok], tx[ok]], c.on[ty[ok], tx[ok]] = src.rgb[ys[ok], xs[ok]], True
        c.ink(INK)
    return c


def core(i):
    """A cut stone of ice, that lights up."""
    c = Canvas()
    if i:
        n = 12
        for k in range(n):
            a = k / n * math.tau + .13 * i
            r = (0, 52, 66, 82, 100)[i] * (1 if k % 2 else .66)
            c.poly([(OX + math.cos(a - .13) * 20, OY + math.sin(a - .13) * 20), (OX + math.cos(a) * r, OY + math.sin(a) * r), (OX + math.cos(a + .13) * 20, OY + math.sin(a + .13) * 20)], (BLUE, AZURE, ICE, FROST, WHITE)[i])
    w, h = 27, 35
    p = lambda x, y: (OX + x * w, OY + y * h)
    ring = [p(0, -1), p(.86, -.46), p(.86, .46), p(0, 1), p(-.86, .46), p(-.86, -.46)]
    c.poly([(OX + (x - OX) * 1.1, OY + (y - OY) * 1.08) for x, y in ring], INK)
    t = (COLD, CLEAR, GLOW, HOT, HOT)[i]
    inner = [p(0, -.55), p(.46, -.26), p(.46, .26), p(0, .55), p(-.46, .26), p(-.46, -.26)]
    for k, tone in enumerate((2, 0, 0, 1, 2, 3)):
        c.poly([ring[k], ring[(k + 1) % 6], inner[(k + 1) % 6], inner[k]], t[tone])
    c.poly(inner, t[2])
    c.poly([inner[5], inner[0], inner[1], p(-.1, 0)], t[3])
    c.poly([inner[4], inner[5], p(-.1, 0)], t[4])
    c.poly([p(-.7, -.36), p(-.1, -.74), p(-.16, -.6), p(-.62, -.3)], WHITE)
    return c


def lip(i):
    """The edge of the shell before the foe: low in the middle, high at the sides."""
    c, rng = Canvas(), random.Random(5)
    up = (.35, .72, 1, 1, 1, 1, 1)[i]
    for k in sorted(range(13), key=lambda k: -abs(k - 6)):
        u = (k / 12 - .5) * 2
        x, y = OX + u * 106, OY + 16 - 20 * u * u
        w, t = 13 + 3 * abs(u), (12 + 24 * abs(u) ** 1.8 + 4 * (k % 2)) * up
        if k % 3 != 1:
            prism(c, x + u * 3, y - t * .6, -math.pi / 2 + u * .5, (20 + 16 * abs(u)) * up, 6.4, HOT if i == 3 else CLEAR)
        j = [rng.uniform(-2, 2) for _ in range(4)]
        poly = [(x - w, y + 3), (x - w * .8, y - t * .7 + j[0]), (x - w * .1, y - t + j[1]), (x + w * .8, y - t * .74 + j[2]), (x + w, y + 3), (x + w * .4, y + 8), (x - w * .5, y + 8)]
        c.poly([(x + (px - x) * 1.13, y - 3 + (py - y + 3) * 1.16) for px, py in poly], INK)
        c.poly(poly, SLATE if u < .5 else SOOT)
        c.poly(poly[:3] + [(x + w * .1, y - t * .35), (x - w * .5, y + 6)], STONE if u > .3 else SAND)
        c.poly([poly[1], poly[2], poly[3], (x + w * .1, y - t * .4)], SAND if u > .3 else CHALK)
    if i > 3:
        c.on &= shards((i - 3) * .3, 18, 3)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(21)
    r = (60, 100, 116, 126, 133, 139, 143)[i]
    n = 17
    for k in sorted(range(n), key=lambda k: math.sin(k / n * math.tau)):
        a = k / n * math.tau + rng.uniform(-.09, .09)
        r0, far = r * (.06 if i < 2 else .46 + .07 * i), r * (rng.uniform(1.06, 1.3) if k % 2 else rng.uniform(.8, .98))
        prism(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .86, math.atan2(math.sin(a) * .86, math.cos(a)), max(9, far - r0), (17, 19, 17, 13, 10, 7, 4)[i] * rng.uniform(.75, 1.15), HOT if i < 2 else GLOW if i < 4 else CLEAR, .4, .5)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jags = .7 + .3 * np.abs((a / math.tau * 12) % 1 - .5) * 2
        for share, tone in ((.76, AZURE), (.64, ICE), (.48, WHITE)):
            c.put(d < r * share * jags, tone)
    return c


def shard(i):
    c, a = Canvas(), i * 1.5 + .5
    prism(c, OX - math.cos(a) * 14, OY - math.sin(a) * 14, a, 29, 7.4, GLOW if i % 2 else CLEAR, .42, .55)
    return c


def stone(i):
    c, a = Canvas(), i * math.pi / 2 + .3
    pts = [(OX + math.cos(a + k * math.tau / 6) * r, OY + math.sin(a + k * math.tau / 6) * r) for k, r in enumerate((14, 10, 14, 11, 13, 9))]
    c.poly(pts, SLATE)
    c.poly([pts[3], pts[4], pts[5], (OX, OY)], AZURE)
    c.poly([pts[4], pts[5], (OX, OY)], ICE)
    lit = sorted(pts, key=lambda p: p[0] + p[1])[:3]
    c.poly([*lit, (OX, OY)], SAND)
    c.poly([lit[0], lit[1], (OX - 2, OY - 2)], CHALK)
    c.ink(INK)
    return c


def dust(i):
    c, rng = Canvas(), random.Random(13)
    far, fat = (62, 90, 112, 128, 140)[i], (17, 19, 16, 11, 6)[i]
    puffs = [(OX + math.cos(a) * far * k, OY + math.sin(a) * far * .4 * k, fat * (rng.uniform(.9, 1.2) if n % 3 == 0 else rng.uniform(.3, .7))) for n, a, k in ((n, n / 36 * math.tau + rng.uniform(-.16, .16), rng.uniform(.8, 1.16)) for n in range(36))]
    puffs.sort(key=lambda p: p[1])
    for share, dx, dy, tone in ((1, 0, 0, STONE), (.78, -.12, -.2, SAND), (.46, -.24, -.4, CHALK)):
        for x, y, r in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), .8)
    c.ink(SOOT)
    return c


def main():
    counts = {'core': (core, 5), 'lip': (lip, 7), 'burst': (burst, 7), 'shard': (shard, 4), 'stone': (stone, 4), 'dust': (dust, 5)}
    bake('frost-geode', {'left': [(half, -1, i) for i in range(15)], 'right': [(half, 1, i) for i in range(15)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
