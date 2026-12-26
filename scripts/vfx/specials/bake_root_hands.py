"""Bakes the hands of the forest-core tree spirit's special (MA07, move 165) into the pixel part pack `root-hands`.

    python scripts/vfx/specials/bake_root_hands.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  hand-l, hand-r    a giant hand of twisted roots with a green heart in its palm and a ruff of leaves, left and right of the foe,
                    its palm turned to it: comes out of the floor (3), stands with playing fingers (2), leans back (1), swings (1),
                    has clapped (1), flies to pieces (4); 12 each
  crack             the floor splits (3), stays open with a green glow (2), closes (2); 7
  burst             the blow: leaves and green light, hollow (7)
  leaf, blossom, splinter     (6, 4, 4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, SOIL, UMBER, BARK, WOOD, TAN, PALE = rgb('160f10', '33211f', '553626', '82563a', 'b88056', 'e6b083', 'fbd6ab')
MOSS, FERN, LEAF, LIME, SPRING = rgb('1d3a20', '2f5c2c', '4f8a34', '86b83e', 'c4e468')
JADE, ACID, GLOW, WHITE = rgb('2a8a10', '7ae818', 'c6ff5c', 'fbffe8')
WOODEN, LEAFY, FRESH, HEART, PETAL, TIP = (UMBER, BARK, WOOD, TAN, PALE), (MOSS, FERN, LEAF, LIME, SPRING), (FERN, LEAF, LIME, SPRING, GLOW), (JADE, ACID, ACID, GLOW, WHITE), rgb('8c9a98', 'c8d2cc', 'f2f4ea', 'ffffff', 'ffffff'), (BARK, WOOD, TAN, PALE, PALE)
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.48, -.64, .6))
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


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


class Scene:
    """Round solids, seen from above at a slant, in a few flat tones with a dark line where one ends before another."""

    def __init__(self, floor=-1e9):
        self.floor = floor
        self.deep, self.who, self.rgb = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8)

    def egg(self, at, axes, tones, who, paint=None):
        a, m = VIEW @ np.asarray(at, float), np.linalg.inv(VIEW @ np.asarray(axes, float).T)
        reach = np.abs(VIEW @ np.asarray(axes, float).T).max() * 1.75 + 2
        x0, x1, y0, y1 = (int(np.clip(v, 0, 440)) for v in (OX + a[0] - reach, OX + a[0] + reach, OY + a[1] - reach, OY + a[1] + reach))
        if x1 <= x0 or y1 <= y0:
            return
        box = np.s_[y0:y1, x0:x1]
        dx, dy = XX[box] - OX - a[0], YY[box] - OY - a[1]
        k = m[:, 0, None, None] * dx + m[:, 1, None, None] * dy
        g = m[:, 2]
        qa, qb, qc = g @ g, 2 * np.tensordot(g, k, 1), (k * k).sum(0) - 1
        root = qb * qb - 4 * qa * qc
        on = root > 0
        d = (-qb + np.sqrt(np.maximum(root, 0))) / (2 * qa)
        on &= d + a[2] > self.deep[box]
        on &= (d + a[2]) * .6 - (dy + a[1]) * .8 > self.floor  # what is still in the ground is not seen
        q = k + g[:, None, None] * d
        n = np.tensordot(m.T, q, 1)
        lit = np.tensordot(LIGHT, n / (np.linalg.norm(n, axis=0) + 1e-9), 1)
        tone = np.digitize(lit, (-.12, .3, .66, .9))
        colour = np.array(tones)[tone]
        if paint:
            for mask, other in paint(q):
                colour[mask] = np.array(other)[tone[mask]]
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = (d + a[2])[on], who, colour[on]

    def spike(self, at, way, long, r, who, tones, bend=(0, 0, 0), n=11, fat=.8):
        """Balls that get smaller along a bent line; `tones(k)` or one row of tones."""
        at, way, bend = np.asarray(at, float), unit(way), np.asarray(bend, float)
        steps = max(n, int(long / 1.5))
        for j in range(steps):
            k = j / steps
            rr = max(r * (1 - k) ** fat, 1.2)
            self.egg(at + way * long * k + bend * k * k, np.eye(3) * rr, tones(k) if callable(tones) else tones, who)

    def canvas(self):
        c = Canvas()
        on = self.who > 0
        line = np.zeros_like(on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            other, deep = np.roll(self.who, step, axis), np.roll(self.deep, step, axis)
            line |= on & (other > 0) & (other != self.who) & (deep > self.deep + 1.5)
        c.rgb[on], c.on[on] = self.rgb[on], True
        c.put(line, INK)
        c.ink(INK)
        return c


def grain(q):
    """Grooves in the bark, along the root."""
    turn = np.arctan2(q[2], q[0])
    yield np.sin(turn * 6 + q[1] * 1.4) > .72, (SOIL, SOIL, UMBER, BARK, WOOD)
    yield np.sin(turn * 6 + q[1] * 1.4 + 1.1) > .86, (UMBER, BARK, WOOD, TAN, PALE)


#        sunk, swing to the foe, fingers bent
POSES = ((150, 0, .75), (66, -3, .4), (0, -7, .12), (0, -9, .06), (0, -6, .3), (0, -26, -.1), (0, 2, .1), (0, 15, .5))


def hand(side, i):
    s, (sunk, swing, curl) = Scene(-1), POSES[min(i, 7)]
    M, hot = 1.06, i in (4, 5, 6, 7)
    flip = np.array((1.0 if side == 'l' else -1.0, 1, 1))
    a = math.radians(swing)
    U = np.array((math.sin(a), math.cos(a), 0))
    N = unit(np.array((math.cos(a), -math.sin(a), 0)) * .52 + np.array((0, 0, .85)))
    S = np.cross(U, N)  # away from the viewer and to the foe
    at = lambda u, x=0, n=0: ((U * u + S * x + N * n) * M - np.array((0, sunk, 0))) * flip
    axes = lambda x, u, n: np.array((S * x, U * u, N * n)) * M * flip
    way = lambda v: np.asarray(v) * flip

    def root(points, r0, r1, who, tones=WOODEN, paint=grain, knots=()):
        """Balls along a bent line, thicker at the knots."""
        pts = np.array(points, float)
        steps = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
        for d in np.arange(0, steps[-1], 2.2):
            k = d / steps[-1]
            p = np.array([np.interp(d, steps, pts[:, j]) for j in range(3)])
            r = r0 + (r1 - r0) * k + sum(2.6 * math.exp(-((k - n) / .06) ** 2) for n in knots) * (r0 / 12)
            s.egg(p, np.eye(3) * r * M, tones(k) if callable(tones) else tones, who, paint)

    # The arm: five roots that wind round each other.
    for k in range(5):
        line = []
        for j in range(9):
            u, b = -18 + j * 12.4, k / 5 * math.tau + j * .34
            r = 21 + 11 * max(0, 1 - (u + 18) / 44) - 3 * (j > 5)
            line.append(at(u, math.cos(b) * r, math.sin(b) * r * .8))
        root(line, 13.5, 11, 1 + k)
    for k in range(6):  # it holds on to the ground
        b = (-.5, .15, 2.9, 3.6, 4.3, 5.1)[k]
        line = [at(12 - 20 * q * q, math.cos(b) * (26 + 40 * q), math.sin(b) * (24 + 30 * q)) for q in (0, .3, .6, 1)]
        root(line, 9, 3, 6 + k)
    # A ruff of leaves at the wrist, two rows, and two white flowers in it.
    for row, (u, n, long) in enumerate(((70, 9, 40), (82, 8, 34))):
        for k in range(n):
            b = (k + .5 * row) / n * math.tau
            o = S * math.cos(b) + N * math.sin(b)
            d = unit(o * .95 + U * (.1 + .4 * row) - np.array((0, .3, 0)))
            face = unit(np.cross(np.cross(d, U), d))
            mid = at(u, math.cos(b) * 24, math.sin(b) * 20) + way(d) * long * .5 * M
            s.egg(mid, np.array((np.cross(d, face) * 11, d * long * .56, face * 4)) * M * flip, FRESH if (k + row) % 3 == 0 else LEAFY, 20 + row * 10 + k, lambda q: (((np.abs(q[0]) < .12), (MOSS, MOSS, FERN, LEAF, LIME)),))
    for k, (x, u) in enumerate(((-15, 72), (12, 78))):
        c0 = at(u, x, 30)
        for j in range(5):
            b = j / 5 * math.tau + k
            s.egg(c0 + (S * math.cos(b) + U * math.sin(b)) * 8 * M * flip, axes(6.4, 6.4, 4), PETAL, 40 + k * 6 + j)
        s.egg(c0 + N * 4 * M * flip, axes(4, 4, 4), HEART, 45 + k * 6)
    # The palm: roots side by side, and its green heart.
    for k, x in enumerate((-32, -12, 9, 30)):
        root([at(84, x * .62, 0), at(104, x * .95, 2), at(132, x * 1.12, 0)], 15, 15, 52 + k)
    s.egg(at(108, 0, -4), axes(40, 28, 15), WOODEN, 56, grain)
    s.egg(at(112, -1, 15), axes(16, 19, 6), (SOIL, SOIL, UMBER, BARK, WOOD), 57)
    for x in (-5, 5):
        s.egg(at(115, -1 + x, 19), axes(9, 10, 6), HEART if hot else (JADE, JADE, ACID, ACID, GLOW), 58)
    for j in range(8):
        s.egg(at(110 - j * 2, -1, 19), axes(10 - j * 1.15, 6, 6), HEART if hot else (JADE, JADE, ACID, ACID, GLOW), 58)
    # The fingers: three joints each, a pale point; the thumb on the side of the foe.
    fingers = [(-36, 126, -.56, 76, 12), (-13, 136, -.17, 94, 13), (12, 136, .17, 92, 12.6), (34, 126, .5, 76, 11.6), (38, 92, 1.25, 72, 13)]
    for k, (x, u, lean, long, r) in enumerate(fingers):
        play = .16 * math.sin(k * 1.9 + i * 2.6) if i in (3, 4) else 0
        thumb, bend, p = k == 4, (curl + play) * (.8 if k < 4 else .5), U * u + S * x
        line = [p]
        d0 = unit(U + S * lean + N * (.1 if not thumb else .3))
        for j, share in enumerate((.42, .32, .26)):
            b = bend * (.45 + j * .75)
            d = unit(d0 * math.cos(b) + N * math.sin(b))
            for _ in range(3):
                p = p + d * long * share / 3
                line.append(p)
        pts = [(q * M - np.array((0, sunk, 0))) * flip for q in line]
        root(pts, r, 2.4, 60 + k, lambda t: TIP if t > .82 else WOODEN, grain, (.03, .4, .72))
        j = line[3 if k % 2 else 6]
        d = unit(S * (-1 if k < 2 else 1) + U * .6)
        s.egg((j + d * 14) * M * flip - np.array((0, sunk, 0)), np.array((np.cross(d, N) * 6, d * 11, N * 3)) * M * flip, FRESH, 70 + k)
    c = s.canvas()
    if i < 8:  # broken floor at its foot
        e, rng = Canvas(), random.Random(4)
        for k in range(12):
            u = (k / 11 - .5) * 2
            x, y, up = OX + u * (70 if i else 84), OY + 20 - 12 * u * u, rng.uniform(9, 18) * (1.5 if i < 2 else 1)
            e.poly([(x - 11, y + 6), (x - 3 + u * 9, y - up), (x + 11, y + 6)], SOIL if u > .2 else UMBER)
            e.poly([(x - 11, y + 6), (x - 3 + u * 9, y - up), (x - 1, y + 6)], BARK)
            if k % 3 == 1:
                tongue(e, x, y - 2, -1.57 + u * .7, 20, 5, 4, (FERN, LIME))
        over(c, e)
    c.ink(INK)
    return fling(c, (.16, .4, .66, .9)[i - 8], 26, 7, (OX, OY - 80), 90, 120, OY + 24) if i > 7 else c


def crack(i):
    c = Canvas()
    grow, wide = (.4, .75, 1, 1, 1, .9, .7)[i], (5, 11, 16, 17, 16, 9, 4)[i]
    rng, n = random.Random(3), 9
    pts = [(OX + (k / n - .5) * 2 * 92 * grow, OY + rng.uniform(-9, 9) * (1 if k % 2 else -.6)) for k in range(n + 1)]
    for share, down, tone in ((1.5, 0, BARK), (1.16, 0, UMBER), (.94, 1, INK), (.6, 3, (SOIL, SOIL, JADE, ACID, JADE, SOIL, SOIL)[i]), (.26, 4, (SOIL, SOIL, ACID, GLOW, ACID, SOIL, SOIL)[i])):
        for k in range(n):
            w = wide * share * math.sin((k + .5) / n * math.pi) ** .8
            (x0, y0), (x1, y1) = pts[k], pts[k + 1]
            c.poly([(x0, y0 + down - w * .5), (x1, y1 + down - w * .55), (x1, y1 + down + w * .5), (x0, y0 + down + w * .55)], tone)
    for k in (2, 4, 6):  # it runs on to the sides
        x, y = pts[k]
        near_line(c, x, y, x + 14 * grow, y + (18 if k == 4 else -16) * grow, wide * .16, INK)
    for k in range(1, n):
        x, y = pts[k]
        s = 1 if k % 2 else -1
        h = wide * .75
        c.poly([(x - 8, y + s * wide * .5), (x, y + s * wide * .5 - h), (x + 9, y + s * wide * .5 + 1)], WOOD if s < 0 else BARK)
    c.ink(INK)
    return c


def blade(c, x, y, a, long, wide, tones):
    """A leaf: pointed at both ends, a dark half and a light half, a middle rib."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: (x + ux * long * k - uy * wide * w, y + uy * long * k + ux * wide * w)
    c.poly([p(0, 0), p(.22, -.8), p(.5, -1), p(.8, -.55), p(1, 0), p(.8, .55), p(.5, 1), p(.22, .8)], tones[1])
    s = -1 if ux * .8 - uy * .6 > 0 or uy < -.7 else 1
    c.poly([p(0, 0), p(.22, .8 * s), p(.5, 1 * s), p(.8, .55 * s), p(1, 0)], tones[2])
    c.poly([p(.2, .16 * s), p(.5, .6 * s), p(.78, .2 * s)], tones[3])
    near_line(c, *p(-.16, 0), *p(.86, 0), max(.7, wide * .1), tones[0])


def burst(i):
    c, rng = Canvas(), random.Random(9)
    r = (54, 92, 104, 114, 121, 126, 130)[i]
    for k in range(12):
        a = k / 12 * math.tau
        tongue(c, OX + math.cos(a) * r * (.1 if i < 2 else .46 + .07 * i), OY + math.sin(a) * r * .86 * (.1 if i < 2 else .46 + .07 * i), a, r * (.9 if i < 2 else .62 - .05 * i), (17, 19, 13, 9, 6, 3.6, 2)[i], 0, (JADE, ACID, GLOW))
    if i < 2:
        for share, tone in ((.7, ACID), (.54, GLOW), (.36, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .88) < r * share * (1 + .1 * np.sin(np.arctan2(YY - OY, XX - OX) * 12)), tone)
    c.ink(MOSS)
    s = Canvas()
    for k in range(16):  # leaves that are thrown out, each turned a little more
        a = (k + .5) / 16 * math.tau + rng.uniform(-.1, .1)
        d, long = r * rng.uniform(.74, 1.02), (26, 34, 34, 32, 28, 22, 14)[i]
        t = Canvas()
        blade(t, OX + math.cos(a) * d - math.cos(a + .5 * i) * long * .4, OY + math.sin(a) * d * .86 - math.sin(a + .5 * i) * long * .4, a + .5 * i, long, long * .3, (MOSS, FERN, LEAF, SPRING) if k % 3 else (FERN, LEAF, LIME, GLOW))
        over(s, t)
    over(c, s)
    c.ink(INK)
    return c


def leaf(i):
    c, a = Canvas(), i / 6 * math.tau + .5
    long, wide = 30, (10, 7, 3.4, 9, 6, 3.6)[i]
    blade(c, OX - math.cos(a) * long / 2, OY - math.sin(a) * long / 2, a, long, wide, (MOSS, FERN, LEAF, SPRING) if i % 2 else (FERN, LEAF, LIME, GLOW))
    c.ink(INK)
    return c


def blossom(i):
    c, r = Canvas(), (10, 9, 7.4, 5)[i]
    for k in range(5):
        a = k / 5 * math.tau + i * .4
        x, y = OX + math.cos(a) * r * .7, OY + math.sin(a) * r * .6
        c.dot(x, y, r, lambda X, Y: np.hypot(X - x, Y - y) < r * .56, PETAL[2] if k in (2, 3) else PETAL[1])
        c.dot(x - 1, y - 1, r, lambda X, Y: np.hypot(X - x + 1, Y - y + 1) < r * .36, PETAL[3])
    c.dot(OX, OY, r, lambda X, Y: np.hypot(X - OX, Y - OY) < r * .34, ACID)
    c.ink(INK)
    return c


def splinter(i):
    c, a = Canvas(), i * .8 + .2
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-13, -2), p(-4, -6), p(14, -1), p(3, 5), p(-10, 4)], BARK)
    c.poly([p(-13, -2), p(-4, -6), p(14, -1), p(0, 0)], TAN)
    near_line(c, *p(-9, 2), *p(5, 2), .9, SOIL)
    c.ink(INK)
    return c


def main():
    counts = {'crack': (crack, 7), 'burst': (burst, 7), 'leaf': (leaf, 6), 'blossom': (blossom, 4), 'splinter': (splinter, 4)}
    bake('root-hands', {**{f'hand-{side}': [(hand, side, i) for i in range(12)] for side in 'lr'}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
