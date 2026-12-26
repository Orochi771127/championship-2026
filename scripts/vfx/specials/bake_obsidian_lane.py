"""Bakes the obsidian lane of the blazing-horn armour dragon's special (MA56, move 260) into the pixel part pack `obsidian-lane`.

    python scripts/vfx/specials/bake_obsidian_lane.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  blade             a clump of black glass blades that leans to the right, embers at its foot: stabs up (3), stands (2), goes to
                    pieces (3); 8. `blade2` is another shape of it
  head              a three-horned head of obsidian, its frill edged with amber; the pivot is 119 above the floor behind the foe:
                    comes out of the floor (3), bowed (1), glows (2), bows deeper (1), tosses (2), high (2), goes to pieces (3); 14
  burst             the blow: splinters of glass and embers thrown up, hollow (7)
  shard, ember      what flies (6 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb

INK, PITCH, COAL, DUSK, SMOKE, FOG, GLINT = rgb('120e14', '1f1a24', '322c3a', '4c4454', '716878', 'a79db0', 'eee6f4')
RUST, UMBER, AMBER, GOLD, YOLK, WHITE = rgb('7a3418', 'b8601c', 'f2932a', 'ffb93e', 'ffe07a', 'fffbe6')
CLAY, BONE, CREAM = rgb('a8744e', 'dcae80', 'f8dcb4')
GLASS, HOT, HORN = (PITCH, COAL, DUSK, DUSK, FOG), (RUST, UMBER, AMBER, GOLD, YOLK), (CLAY, CLAY, BONE, CREAM, CREAM)
WHITEHOT = (UMBER, AMBER, YOLK, YOLK, WHITE)
LIGHT = np.array((-.5, .66, .56)) / np.linalg.norm((-.5, .66, .56))
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)
UP, NEAR = .86, .5  # x right, y up, z to the viewer; how much of the last two is seen


class Glass:
    """Flat faces of black glass with a depth for every pixel; each has a lighter middle, and a dark line parts the pieces."""

    def __init__(self, floor=None):
        self.deep, self.who, self.rgb, self.floor = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8), floor

    def face(self, points, tones, who, out=None, inner=True, tone=None):
        p = np.asarray(points, float)
        n = unit(np.cross(p[1] - p[0], p[2] - p[0]))
        if out is not None and n @ out < 0:
            n = -n
        if n @ np.array((0, NEAR, UP)) <= 0:
            return
        lit = n @ LIGHT
        t = int(np.digitize(lit, (-.1, .3, .6, .84))) if tone is None else tone
        self.fill(p, n, tones[t], who, 0)
        if inner:
            mid = p.mean(0)
            q = mid + (p - mid) * .62 + unit(np.array((-1, 1, 0)) - n * (n @ np.array((-1, 1, 0)))) * np.linalg.norm(p - mid, axis=1).mean() * .1
            self.fill(q, n, tones[min(4, t + 1)], who, .05)

    def fill(self, p, n, colour, who, nearer):
        s = np.stack([OX + p[:, 0], OY - p[:, 1] * UP + p[:, 2] * NEAR], 1)
        x0, y0 = np.clip(np.floor(s.min(0)).astype(int) - 1, 0, 439)
        x1, y1 = np.clip(np.ceil(s.max(0)).astype(int) + 2, 0, 440)
        if x1 <= x0 or y1 <= y0:
            return
        box = np.s_[y0:y1, x0:x1]
        X, Y = XX[box], YY[box]
        turn = np.zeros(X.shape, int)
        for a, b in zip(s, np.roll(s, -1, 0)):
            turn += np.where((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0]) >= 0, 1, -1)
        on = np.abs(turn) == len(s)
        # Where on the face the pixel lies: n . (q - p0) = 0 along the line of sight (0, NEAR, UP).
        dx, dy = X - OX - p[0, 0], -(Y - OY)
        sight = np.array((0, NEAR, UP))
        q0 = np.stack([X - OX, dy * UP, -dy * NEAR]) / np.array((1, UP ** 2 + NEAR ** 2, UP ** 2 + NEAR ** 2))[:, None, None]
        along = np.tensordot(n, p[0][:, None, None] - q0, 1) / (n @ sight)
        if self.floor is not None:
            on &= q0[1] + along * NEAR > self.floor
        deep = along + nearer
        on &= deep > self.deep[box]
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = deep[on], who, colour

    def loft(self, rings, tones, who, caps=True):
        """A body between rings of as many points each; `tones(k)` or one row of tones."""
        mids = [np.mean(r, 0) for r in rings]
        for k in range(len(rings) - 1):
            a, b, mid = rings[k], rings[k + 1], (mids[k] + mids[k + 1]) / 2
            for j in range(len(a)):
                q = [a[j], a[(j + 1) % len(a)], b[(j + 1) % len(a)], b[j]]
                self.face(q, tones(k) if callable(tones) else tones, who, np.mean(q, 0) - mid)
        if caps:
            for r, o in ((rings[0], mids[0] - mids[1]), (rings[-1], mids[-1] - mids[-2])):
                if np.linalg.norm(np.asarray(r[0]) - r[len(r) // 2]) > 3:
                    self.face(r, tones(0) if callable(tones) else tones, who, o)

    def spike(self, root, way, long, wide, tones, who, bend=(0, 0, 0), n=4, sides=5, turn=0.0, flat=1.0, fat=.85):
        """A horn: rings that get smaller along a bent line."""
        way, bend, root = unit(way), np.asarray(bend, float), np.asarray(root, float)
        rings = []
        for k in range(n + 1):
            t = k / n
            at, d = root + way * long * t + bend * t * t, unit(way * long + 2 * bend * t)
            s = unit(np.cross(d, (.13, .21, .97)))
            u, r = np.cross(s, d), max(wide * (1 - t) ** fat, .3)
            rings.append([at + (s * math.cos(a) + u * flat * math.sin(a)) * r for a in (turn + j / sides * math.tau for j in range(sides))])
        self.loft(rings, tones, who)

    def plate(self, root, d, n, long, wide, tones, who, rim=None):
        """A pointed plate from `root` along `d`, its face to `n`, a ridge down its middle."""
        d, n = unit(d), unit(n)
        s = np.cross(d, n)
        at = lambda k, w, h=0: np.asarray(root) + d * long * k + s * wide * w + n * h * wide
        for w in (-1, 1):
            if rim is not None:
                self.face([at(.3, w * 1.2, -.05), at(1.12, 0, -.05), at(.55, 0, .12), at(.24, w * .8, -.05)], rim, who, n)
            self.face([at(0, 0, .3), at(0, w * .62, 0), at(.36, w, 0), at(.36, 0, .46)], tones, who, n)
            self.face([at(.36, w, 0), at(1, 0, 0), at(.36, 0, .46)], tones, who, n)

    def canvas(self):
        c, on = Canvas(), self.who > 0
        line = np.zeros_like(on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            other, deep = np.roll(self.who, step, axis), np.roll(self.deep, step, axis)
            line |= on & (other > 0) & (other != self.who) & (deep > self.deep + 1)
        c.rgb[on], c.on[on] = self.rgb[on], True
        c.put(line, INK)
        c.ink(INK)
        return c


def rubble(c, half, seed, hot, y=0, tall=1.0, n=9):
    """Broken floor round a foot, embers between its slabs."""
    rng = random.Random(seed)
    for k in sorted(range(n), key=lambda k: k % 2 == 0):
        v = (k / (n - 1) - .5) * 2 + rng.uniform(-.05, .05)
        x, by, h, w = OX + v * half, OY + y + (6 if k % 2 == 0 else -2) * (1 - v * v), rng.uniform(7, 16) * tall, rng.uniform(7, 12)
        top = (x + v * 5, by - h)
        c.poly([(x - w - 2, by + 6), (x - w * .7 - 2, by - h * .5), (top[0], top[1] - 2), (x + w + 2, by - h * .4), (x + w + 2, by + 6)], INK)
        c.poly([(x - w, by + 5), (x - w * .7, by - h * .5), top, (x + w, by - h * .3), (x + w, by + 5)], COAL)
        c.poly([(x - w, by + 5), (x - w * .7, by - h * .5), top, (x - w * .1, by + 5)], SMOKE if k % 3 else CLAY)
        if hot and k % 2:
            c.poly([(x + w * .5, by + 5), (x + w, by - 1), (x + w * 1.5, by + 5)], AMBER)
            c.poly([(x + w * .7, by + 5), (x + w, by + 1), (x + w * 1.2, by + 5)], YOLK)
    c.ink(INK)


SHAPES = (((2, 0, 16, 158, 25, 20), (-20, 4, -12, 96, 18, 2), (24, 5, 38, 82, 17, 8), (2, 12, 8, 54, 15, 4)), ((-6, 0, 8, 134, 24, 30), (18, 3, 30, 112, 20, 8), (-24, 6, -20, 68, 16, -2), (8, 13, 14, 46, 14, 6)))


def blade(shape, i):
    grow, hot = (.34, .82, 1.1, 1, 1, 1, 1, 1)[i], i < 4
    g = Glass(0)
    for k, (x, z, lean, long, wide, bend) in enumerate(SHAPES[shape]):
        a = math.radians(lean * .8)
        long *= grow
        edge = lambda n: (HOT if hot or i > 4 else GLASS) if n == 0 else GLASS
        g.spike((x, -4, z), (math.sin(a), math.cos(a), .1), long, wide, edge, 1 + k, (bend * grow, 0, 0), 5, 4, .35 + k * .3, .5, .62)
    c = g.canvas()
    # A long bright streak runs down every blade like light on glass.
    for k, (x, z, lean, long, wide, bend) in enumerate(SHAPES[shape][:3]):
        a, long, at = math.radians(lean * .8), long * grow, (.3, .3, .34, .3, .52, .4, .4, .4)[i]
        p = lambda t, w: (OX + x + math.sin(a) * long * t + bend * grow * t * t + w * wide * (1 - t) ** .85, OY - (math.cos(a) * long * t - 4) * UP + z * NEAR)
        d = Canvas()
        d.poly([p(at, -.5), p(at + .34, -.5), p(at + .42, -.28), p(at + .08, -.28)], GLINT)
        c.put(d.on & c.on & (np.abs(c.rgb.astype(int) - INK).sum(2) > 0), GLINT)
    rubble(c, 46, 3 + shape, hot, 4, 1.3)
    if i > 4:
        c.on &= shards((i - 4) * .26, 20, 5 + shape)
        c.ink(INK)
    return c


#       pitch of the head (degrees, up is more), height over the floor, how hot it glows
HEAD = ((-34, -96, 0), (-32, -28, 0), (-26, 30, 0), (-24, 34, 0), (-26, 34, 1), (-27, 35, 2), (-38, 22, 2), (-2, 54, 2), (24, 72, 2), (29, 74, 1), (27, 72, 0), (27, 72, 0), (27, 72, 0), (27, 72, 0))
TURN = math.radians(54)  # how far it looks to the right


def head(i):
    pitch, high, hot = HEAD[i]
    p, floor = math.radians(pitch), -138
    F0, S = np.array((math.sin(TURN), 0, math.cos(TURN))), np.array((math.cos(TURN), 0, -math.sin(TURN)))
    F, U = F0 * math.cos(p) + np.array((0, math.sin(p), 0)), np.array((0, math.cos(p), 0)) - F0 * math.sin(p)
    K = 1.15
    neck = np.array((-34.0, floor + 40 + high, -58))  # it turns about the back of its head
    at = lambda f, s, u: neck + (F * f + S * s + U * u) * K
    way = lambda f, s, u: F * f + S * s + U * u
    g = Glass(floor)
    glow = (HOT, HOT, WHITEHOT)[hot]
    # The neck out of the floor, in plates that lie over each other.
    for k in range(4):
        base = neck + np.array((0, -36 - 38 * k, 0)) - F0 * (6 + 6 * k)
        for j in range(7):
            a = (j + .5 * (k % 2)) / 7 * math.tau
            o = S * math.cos(a) + F0 * math.sin(a)
            g.plate(base + o * 54 - np.array((0, 14, 0)), np.array((0, 1, 0)) + o * .34, o + np.array((0, -.3, 0)), 66, 30, GLASS, 40 + k * 8 + j, glow if (j + k) % 2 else None)
    # The frill: two fans of pointed plates, the far one with its amber edge.
    for n, (count, r, long, wide, back) in enumerate(((9, 34, 74, 21, -12), (8, 26, 48, 19, 4))):
        for k in range(count):
            a = math.radians(-34 + 248 * k / (count - 1))
            o = way(-.34 + .1 * n, math.cos(a), math.sin(a))
            g.plate(at(back, math.cos(a) * r, math.sin(a) * r + 6), o, way(1, math.cos(a) * .3, math.sin(a) * .3), long * K, wide * K, GLASS, 1 + n * 10 + k, glow if n == 0 or k % 2 == 0 else None)
    ring = lambda f, w, top, low, mid=0: [at(f, w * x, (top if y > 0 else -low) * abs(y) + mid) for x, y in ((.45, 1), (1, .42), (.92, -.42), (.4, -1), (-.4, -1), (-.92, -.42), (-1, .42), (-.45, 1))]
    # The lower jaw, the head with its beak.
    g.loft([ring(8, 30, 0, 20, -26), ring(48, 24, 0, 16, -31), ring(82, 13, 0, 12, -36), ring(98, 3, 2, 4, -34)], GLASS, 30)
    g.loft([ring(-8, 40, 40, 34), ring(18, 43, 44, 32), ring(50, 32, 28, 28), ring(82, 20, 13, 27), ring(106, 12, 2, 31, -2), ring(120, 3, -14, 40, 0)], lambda k: HORN if k == 4 else GLASS, 31)
    # Brows and cheeks.
    for s in (-1, 1):
        g.plate(at(4, s * 30, 32), way(1, s * .18, -.12), way(.1, s * .7, 1), 52 * K, 17 * K, GLASS, 32 + (s > 0))
        g.spike(at(14, s * 38, -20), way(-.25, s, -.5), 44 * K, 13 * K, lambda k: GLASS if k < 2 else glow, 34 + (s > 0), n=4)
        eye = [at(f, s * w, u) for f, w, u in ((26, 42, 15), (40, 37.5, 19), (50, 34, 12), (38, 38.6, 6))]
        g.face(eye, (AMBER, AMBER, AMBER, AMBER, YOLK) if hot < 2 else (YOLK, YOLK, YOLK, YOLK, WHITE), 36 + (s > 0), way(.2, s, 0), tone=3)
        # The two long horns: black glass that ends in fire.
        g.spike(at(14, s * 25, 38), way(.86, s * .3, .62), 128 * K, 15.5 * K, lambda k: HORN if k < 1 else GLASS if k < 4 else glow, 37 + (s > 0), way(-8, s * 6, 34), 6, 6)
    g.spike(at(82, 0, 10), way(.5, 0, 1), 52 * K, 12 * K, lambda k: HORN if k < 1 else GLASS if k < 3 else glow, 39, way(16, 0, 0), 4)
    g.who[YY > OY + 138 * UP + 8] = 0
    c = g.canvas()
    if i < 11:
        rubble(c, 104, 9, True, 138 * UP - 4, 2.1 if i < 3 else 1.6, 19)
    else:
        c.on &= shards((i - 10) * .25, 32, 6)
    c.ink(INK)
    return c


def splinter(c, x, y, a, long, wide, tones):
    p = lambda k, w: (x + math.cos(a) * long * k - math.sin(a) * wide * w, y + math.sin(a) * long * k + math.cos(a) * wide * w)
    up = -1 if math.cos(a) * .8 - math.sin(a) * .6 > 0 else 1
    c.poly([p(0, -.5), p(.34, -1), p(1, 0), p(.24, 1), p(0, .5)], tones[0])
    c.poly([p(0, .5 * up), p(.34 if up < 0 else .24, up), p(1, 0), p(.3, 0)], tones[1])
    c.poly([p(.16, .5 * up), p(.34, .8 * up), p(.72, .2 * up), p(.36, .24 * up)], tones[2])


def burst(i):
    c, rng = Canvas(), random.Random(15)
    r = (50, 84, 100, 111, 119, 126, 130)[i]
    for k in range(17):
        a = k / 17 * math.tau + rng.uniform(-.1, .1)
        far = rng.uniform(.5, .9) + (.5 if k % 4 == 2 else 0) + .12 * max(0, -math.sin(a))
        r0, long = r * (.2 if i < 2 else .54 + .06 * i), r * far * (.9 if i < 3 else .68 if i < 5 else .44)
        splinter(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .86, a, long, (12, 16, 15, 13, 10, 7, 4)[i] * (.7 if k % 3 == 1 else .8 + .4 * (k % 4 == 2)), (UMBER, AMBER, YOLK if i > 2 else WHITE) if k % 3 == 1 else (COAL, SMOKE, GLINT))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jag = .72 + .28 * np.abs((a / math.tau * 10 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.82, AMBER), (.64, YOLK), (.44, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i / 6 * math.tau + .4
    long, wide = (34, 28, 36, 24, 32, 26)[i], (8, 9, 7, 8, 9, 7)[i]
    splinter(c, OX - math.cos(a) * long / 2, OY - math.sin(a) * long / 2, a, long, wide, (COAL, SMOKE, GLINT) if i % 3 else (UMBER, AMBER, YOLK))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 5, 3.8, 2.6)[i]
    for share, tone in ((1, UMBER), (.74, AMBER), (.4, WHITE if i < 2 else YOLK)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'head': (head, 14), 'burst': (burst, 7), 'shard': (shard, 6), 'ember': (ember, 4)}
    bake('obsidian-lane', {'blade': [(blade, 0, i) for i in range(8)], 'blade2': [(blade, 1, i) for i in range(8)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
