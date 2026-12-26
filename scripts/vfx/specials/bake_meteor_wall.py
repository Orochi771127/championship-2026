"""Bakes the wall of the meteor-armour boar's special (MA65, move 600) into the pixel part pack `meteor-wall`.

    python scripts/vfx/specials/bake_meteor_wall.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wall-R, -DR, -D, -UR   a wall of five meteor rocks with plates of amber on top, across the way that leads to the right, down
                    to the right, down (or up), up to the right: comes out of the floor (3), stands (1), its cracks light up
                    (2), its blocks fly apart (5); 11 each. The middle of its foot is 70 below the pivot
  rock              a piece of it with a crater and a glowing crack, in four turns
  stone             small stones (4)
  burst             the blow: splinters of rock and light (7), a hole in the middle from the third on
  dust              violet dust with a hole where the foe stands (7)
  mote              light that gravity pulls up (4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, PLUM, MAUVE, DUSK, PALE = rgb('150c1e', '2c1f3c', '49325c', '6e4d80', '9c739c', 'd2aec0')
WINE, BERRY, PINK, BLUSH = rgb('6c1c48', 'b8326e', 'ea5f98', 'ffb4cc')
RUST, AMBER, SAND, CREAM = rgb('a85a28', 'e89c44', 'fccc82', 'fff0cc')
SEA, SKY, ICE = rgb('2474c0', '56c2f6', 'd2f8ff')
FOOT = OY + 70
WAYS = {'R': (0.0, 0.6), 'DR': (0.72, -0.42), 'D': (1.0, 0.0), 'UR': (0.72, 0.42)}  # where the wall runs on the screen
SLABS = [(-92, 116, 30), (-47, 150, 32), (0, 172, 34), (47, 144, 32), (92, 110, 30)]  # along it, height, half width


def cells(size, seed):
    """Blocks: for each pixel the number and the middle of its block, how far the next one is, and its luck."""
    rng = np.random.default_rng(seed)
    cols, rows = 440 // size + 3, 440 // size + 3
    px, py = 0.16 + 0.68 * rng.random((rows, cols)), 0.16 + 0.68 * rng.random((rows, cols))
    gx, gy = (XX // size).astype(int), (YY // size).astype(int)
    near, nxt, who = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, cols - 1), np.clip(gy + dy, 0, rows - 1)
            d = np.hypot(XX - (gx + dx + px[iy, ix]) * size, YY - (gy + dy + py[iy, ix]) * size)
            closer = d < near
            nxt = np.where(closer, near, np.minimum(nxt, d))
            who = np.where(closer, iy * cols + ix, who)
            near = np.where(closer, d, near)
    ids = np.arange(rows * cols)
    mx, my = (ids % cols + px.ravel()) * size, (ids // cols + py.ravel()) * size
    return who, mx[who], my[who], nxt - near, np.random.default_rng(seed + 1).random(rows * cols)[who]


def crater(c, x, y, r):
    disc(c, x, y, r + 1.6, ((1, DUSK),), 0.86)
    disc(c, x + 1, y + 1, r + 1, ((1, PALE),), 0.86)
    disc(c, x, y, r, ((1, NIGHT), (0.86, PLUM)), 0.86)
    disc(c, x + r * 0.16, y + r * 0.2, r * 0.6, ((1, MAUVE),), 0.8)


def plate(c, x, y, a, long, wide):
    """A plate of amber like those on its back."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: (x + ux * k - uy * w, y + uy * k + ux * w)
    c.poly([p(-6, -wide - 2), p(long * 0.5, -wide - 1.6), p(long + 4, 0), p(long * 0.5, wide + 1.6), p(-6, wide + 2)], INK)
    c.poly([p(-4, -wide), p(long * 0.5, -wide), p(long, 0), p(long * 0.5, wide), p(-4, wide)], RUST)
    c.poly([p(-4, -wide), p(long * 0.5, -wide), p(long, 0), p(-4, wide * 0.3)], AMBER)
    c.poly([p(0, -wide * 0.8), p(long * 0.5, -wide * 0.8), p(long * 0.86, 0), p(long * 0.3, -wide * 0.1)], SAND)
    near_line(c, *p(3, -wide * 0.6), *p(long * 0.55, -wide * 0.55), 1, CREAM)


def slab(c, n, x, foot, high, half, up, heat):
    """One rock of the wall, `up` of it out of the floor. Gives back its pixels and the number and middle of their blocks."""
    rng = random.Random(40 + n)
    sunk = (1 - up) * high
    wob = [rng.uniform(-0.12, 0.12) for _ in range(8)]
    p = lambda u, k: (x + u * half, foot - k * high + sunk)
    shape = [p(-0.96, -0.02), p(-1.06 + wob[0], 0.3), p(-0.98 + wob[1], 0.66), p(-0.62 + wob[2], 0.92), p(-0.1 + wob[3], 1.0), p(0.5 + wob[4], 0.94), p(0.94 + wob[5], 0.68), p(1.06 + wob[6], 0.32), p(1.0, -0.02)]
    if up > 0.4:
        for a, long, wide, q in ((-0.62, 30, 9, -0.5), (0.5, 27, 9, 0.52), (-0.06, 42, 12, 0.02)):
            plate(c, *p(q, 0.9), -math.pi / 2 + a + wob[7], long, wide)
    m = Canvas()
    m.poly(shape, INK)
    on = m.on & (YY < foot + 5 + 2 * np.sin(XX * 0.5))
    c.put(on, INK)
    m2 = Canvas()
    m2.poly([(x + (a - x) * 0.93, foot + sunk + (b - foot - sunk) * 0.985) for a, b in shape], INK)
    inner = m2.on & on
    who, mx, my, gap, luck = cells(23, 60 + n)
    u, k = (mx - x) / half, np.clip((foot + sunk - my) / high, 0, 1)
    facet = np.clip(((XX - mx) * 0.6 + (YY - my) * 0.8) / 11, -1, 1)
    # Three big faces, to the left in the light, and each block with a light and a dark edge.
    face = np.where((XX - x) / half < -0.3 + 0.12 * np.sin(YY * 0.06 + n), 0.24, np.where((XX - x) / half < 0.45 + 0.1 * np.sin(YY * 0.05), 0.02, -0.26))
    light = 0.46 + face + 0.2 * (k - 0.5) + 0.26 * (luck - 0.5) - 0.24 * np.where(np.abs(facet) > 0.42, np.sign(facet), 0)
    for lo, tone in ((-9, NIGHT), (0.2, PLUM), (0.43, MAUVE), (0.68, DUSK), (0.9, PALE)):
        c.put(inner & (light > lo), tone)
    wide = (1.5, 3.2, 5.6)[heat]
    if heat:
        c.put(inner & (gap < wide + 2.6), WINE)
    for q, tone in (((1, NIGHT),), ((1, BERRY), (0.5, PINK)), ((1, PINK), (0.72, BLUSH), (0.4, ICE)))[heat]:
        c.put(inner & (gap < wide * q), tone)
    if up > 0.9:
        crater(c, *p(-0.28 + 0.4 * (n % 2), 0.66), 9 + 2 * (n % 3 == 0))
        crater(c, *p(0.4 - 0.7 * (n % 2), 0.34), 6)
        crater(c, *p(0.1 - 0.3 * (n % 2), 0.13), 5)
        # A mark of gravity, blue like its brows: arcs that close in on a point.
        gx, gy = p(0.12 - 0.25 * (n % 2), 0.48)
        for r, tones in ((13, (INK, SEA, SKY)), (7, (INK, SEA, ICE))):
            for w, tone in zip((3.6, 2.4, 1.1), tones):
                for s in range(9):
                    a0, a1 = 0.5 + n + s * 0.42, 0.5 + n + (s + 1) * 0.42
                    near_line(c, gx + math.cos(a0) * r, gy + math.sin(a0) * r, gx + math.cos(a1) * r, gy + math.sin(a1) * r, w * r / 13, tone)
        disc(c, gx, gy, 2.4, ((1, SKY), (0.5, ICE)))
    return on, who + n * 10000, mx, my, gap, luck


def wall(i, way):
    ax, ay = WAYS[way]
    c = Canvas()
    owner, midx, midy = np.full(XX.shape, -1), np.zeros(XX.shape), np.zeros(XX.shape)
    edge, chance = np.zeros(XX.shape), np.zeros(XX.shape)
    heat = 0 if i < 4 else 1 if i == 4 else 2
    order = sorted(range(5), key=lambda n: SLABS[n][0] * ay)
    for n in order:
        s, high, half = SLABS[n]
        if way == 'R':
            half *= 1.08
        up = 1.0
        if i < 3:  # the middle one first
            up = min(1.04, max(0.0, ((0.42, 0.8, 1.2)[i] - 0.12 * abs(n - 2))))
        if up < 0.1:
            continue
        x, foot = OX + s * ax, FOOT + s * ay * (1.05 if way == 'R' else 1)
        before = c.on.copy(), c.rgb.copy()
        part = slab(c, n, x, foot, high, half, up, heat)
        new = (c.on != before[0]) | np.any(c.rgb != before[1], axis=2)
        owner[new], midx[new], midy[new] = part[1][new], part[2][new], part[3][new]
        edge[new], chance[new] = part[4][new], part[5][new]
        if i < 6:  # broken floor at its foot
            rng = random.Random(n * 7 + 2)
            for k in range(6):
                bx, by, r = x + (k - 2.5) * half * 0.42, foot + rng.uniform(2, 8), rng.uniform(6, 10) * min(1, 0.5 + up * 0.5)
                c.poly([(bx - r - 1, by + 4), (bx - r * 0.6, by - r * 0.8), (bx + r * 0.3, by - r - 1), (bx + r + 1, by - r * 0.1), (bx + r * 0.8, by + 5)], INK)
                c.poly([(bx - r, by + 3), (bx - r * 0.6, by - r * 0.6), (bx + r * 0.3, by - r + 1), (bx + r, by), (bx + r * 0.7, by + 4)], PLUM)
                c.poly([(bx - r, by + 3), (bx - r * 0.6, by - r * 0.6), (bx + r * 0.3, by - r + 1), (bx, by)], DUSK if k % 2 else MAUVE)
    c.ink(INK)
    if i < 6:
        return c
    # Its blocks fly apart from where it was struck, each on its own way, and get smaller.
    k = i - 6
    q = (0.1, 0.32, 0.56, 0.78, 1)[k]
    out = Canvas()
    solid = c.on & (owner >= 0) & (edge > (0.6, 2, 3.6, 5.6, 7.6)[k])
    for n in np.unique(owner[solid]):
        at = solid & (owner == n)
        x, y, own = midx[at][0] - OX, midy[at][0] - (FOOT - 78), chance[at][0]
        far = math.hypot(x, y) or 1
        if own < q * 0.5 - 0.08 or far < 34 and k:
            continue
        push = (0.5 + 0.7 * own) * (1.3 - min(1, far / 150) * 0.7)
        dx, dy = x / far * 96 * q * push, y / far * 74 * q * push + 74 * q * q - 26 * q
        ys, xs = np.nonzero(at)
        tx, ty = np.round(xs + dx).astype(int), np.round(ys + dy).astype(int)
        ok = (tx > 2) & (tx < 437) & (ty > 2) & (ty < 437)
        out.rgb[ty[ok], tx[ok]], out.on[ty[ok], tx[ok]] = c.rgb[ys[ok], xs[ok]], True
    out.ink(INK)
    return out


def rock(i):
    c, a, rng = Canvas(), i * math.pi / 2 + 0.3, random.Random(9)
    rs = [27 * rng.uniform(0.82, 1.1) for _ in range(9)]
    pts = [(OX + math.cos(a + k * math.tau / 9) * r, OY + math.sin(a + k * math.tau / 9) * r) for k, r in enumerate(rs)]
    c.poly(pts, PLUM)
    who, mx, my, gap, luck = cells(17, 80 + i)
    facet = np.clip(((XX - mx) * 0.6 + (YY - my) * 0.8) / 9, -1, 1)
    light = 0.5 - ((XX - OX) * 0.6 + (YY - OY) * 0.8) / 27 * 0.42 + 0.2 * (luck - 0.5) - 0.18 * np.where(np.abs(facet) > 0.4, np.sign(facet), 0)
    on = c.on.copy()
    for lo, tone in ((-9, NIGHT), (0.16, PLUM), (0.38, MAUVE), (0.62, DUSK), (0.84, PALE)):
        c.put(on & (light > lo), tone)
    c.put(on & (gap < 3), WINE)
    c.put(on & (gap < 1.8), PINK)
    crater(c, OX + math.cos(a + 0.8) * 10, OY + math.sin(a + 0.8) * 10, 7)
    crater(c, OX + math.cos(a + 3.4) * 14, OY + math.sin(a + 3.4) * 14, 4)
    c.ink(INK)
    return c


def stone(i):
    c, a = Canvas(), i * 1.7 + 0.4
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    if i == 3:
        plate(c, *p(-9, 0), a, 21, 6)
        return c
    c.poly([p(-11, -5), p(1, -10), p(11, -3), p(7, 8), p(-6, 8)], PLUM)
    c.poly([p(-11, -5), p(1, -10), p(7, -3), p(-3, 3)], DUSK)
    c.poly([p(-9, -5), p(0, -8), p(-2, -3)], PALE)
    near_line(c, *p(-3, 3), *p(5, 7), 1.2, PINK)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(17)
    r = (46, 78, 94, 106, 116, 124, 129)[i]
    thin = (1, 1, 1, 0.84, 0.64, 0.42, 0.24)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.09, 0.09)
        start, end = r * (0.1 if i < 2 else 0.4 + 0.07 * i), r * (1.12 if k % 2 else 0.86)
        w = (15 if k % 2 else 11) * thin
        ux, uy = math.cos(a), math.sin(a)
        p = lambda t, v: (OX + ux * t - uy * v, OY + (uy * t + ux * v) * 0.94)
        end = max(end, start + 8)
        mid = start + (end - start) * 0.3
        lit = 1 if ux * 0.8 - uy * 0.6 > 0 else -1  # which side of it looks up to the left
        tones = (MAUVE, DUSK, PALE) if k % 3 == 0 else (BERRY, PINK, BLUSH) if k % 3 == 1 else (RUST, SAND, CREAM)
        c.poly([p(start, 0), p(mid, w), p(end, 0), p(mid, -w)], tones[0])
        c.poly([p(start, 0), p(mid, -w * lit), p(end, 0)], tones[1])
        c.poly([p(start + 3, -1 * lit), p(mid, -w * 0.62 * lit), p(end * 0.94, 0), p(mid, -w * 0.2 * lit)], tones[2])
    if i < 2:
        for q, tone in ((0.66, PINK), (0.56, BLUSH), (0.42, ICE), (0.26, CREAM)):
            c.poly([(OX + math.cos(k / 14 * math.tau + 0.2) * r * q * (1 if k % 2 else 0.78), OY + math.sin(k / 14 * math.tau + 0.2) * r * q * (1 if k % 2 else 0.78)) for k in range(14)], tone)
    c.ink(INK)
    return c


def dust(i):
    c, rng = Canvas(), random.Random(27)
    ring, fat = (60, 78, 92, 103, 112, 119, 125)[i], (20, 28, 30, 26, 19, 12, 6)[i]
    puffs = []
    for k in range(42):
        a = k / 42 * math.tau + rng.uniform(-0.1, 0.1)
        q = rng.uniform(0.72, 1.0) if k % 3 == 0 else rng.uniform(0.34, 0.6)
        far = ring + fat * (rng.uniform(-0.25, 0.2) if k % 3 == 0 else rng.choice((-0.5, 0.35, 0.85)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.74, fat * q * (0.76 if math.sin(a) > 0.3 else 1.04)))
    for share, d, dy, tone in ((1.08, 0, 0.09, NIGHT), (0.95, -0.04, -0.07, PLUM), (0.76, -0.1, -0.22, MAUVE), (0.46, -0.16, -0.44, DUSK), (0.2, -0.24, -0.6, PALE)):
        for x, y, r in puffs:
            disc(c, x + d * r, y + dy * r, r * share, ((1, tone),), 0.86)
            if 0.3 < share < 0.95:
                disc(c, x + (d + 0.5) * r, y + (dy + 0.1) * r, r * share * 0.62, ((1, tone),), 0.8)
                disc(c, x + (d - 0.5) * r, y + (dy + 0.14) * r, r * share * 0.6, ((1, tone),), 0.8)
    c.ink(INK)
    return c


def mote(i):
    c, r = Canvas(), (6.4, 5.2, 3.8, 2.4)[i]
    for q, tone in ((1, SEA), (0.74, SKY), (0.4, ICE)):
        c.put(np.abs(XX - OX) * 1.5 + np.abs(YY - OY) * 0.8 < r * q * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {f'wall-{way}': [(wall, i, way) for i in range(11)] for way in WAYS}
    clips |= {name: [(maker, i) for i in range(n)] for name, (maker, n) in {'rock': (rock, 4), 'stone': (stone, 4), 'burst': (burst, 7), 'dust': (dust, 7), 'mote': (mote, 4)}.items()}
    bake('meteor-wall', clips)


if __name__ == '__main__':
    main()
