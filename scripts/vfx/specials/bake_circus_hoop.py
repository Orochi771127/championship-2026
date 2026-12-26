"""Bakes the burning hoop and the lion of flame of the flame-steel lion's special (MA50, move 274) into the pixel part pack
`circus-hoop`.

    python scripts/vfx/specials/bake_circus_hoop.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  far-<way>, near-<way>   a circus hoop, red and cream, with gold stars, on a striped stand; the pivot is the middle of the ring.
                    Seen for a leap to R, DR (turned over: UR) and D; the half that is behind the lion and the half before it (D
                    is all far). Grows (2), stands (1), goes to pieces (2); 5 each
  lion-<way>        a lion of flame, to R, DR, D, UR, U: gathers itself (1), leaps (2), strikes with open jaws (1), to pieces (1)
  burst             the blow: petals of fire and gold, hollow (7)
  flame, star, ember      one flame of the ring, a gold star that turns over, a spark (5, 5, 4)

`Scene` (round and boxy solids and curved sheets in a few flat tones) is used by other scripts here, too.
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, BLOOD, RED, SCARLET, ORANGE, AMBER, YOLK, CREAM, WHITE = rgb('3a1018', '8a1c1e', 'd02c1c', 'f4502a', 'ff8a2a', 'ffb440', 'ffdc72', 'fff2c4', 'ffffff')
UMBER, BRASS, GOLD, SUN = rgb('74401a', 'bc7c22', 'f2b434', 'ffe07a')
STONE, SAND, IVORY = rgb('a8867c', 'dcbea4', 'fbe8d0')
MANE, FIRE, HIDE = (BLOOD, RED, SCARLET, ORANGE, AMBER), (RED, SCARLET, ORANGE, AMBER, YOLK), (SCARLET, ORANGE, AMBER, YOLK, CREAM)
METAL, CLOTH, PALE = (UMBER, BRASS, GOLD, SUN, CREAM), (BLOOD, BLOOD, RED, SCARLET, ORANGE), (STONE, STONE, SAND, IVORY, WHITE)
LIGHT = np.array((-.48, -.64, .6))
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)


class Scene:
    """Solids in x right, y up, z to the viewer, seen from `down` (sine) above, with a dark line where one ends before another."""

    def __init__(self, ink=INK, down=.34, floor=-1e9):
        up = math.sqrt(1 - down * down)
        self.ink, self.floor, self.view = ink, floor, np.array(((1, 0, 0), (0, -up, down), (0, down, up)))
        self.deep, self.who, self.rgb = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8)

    def flat(self, p):
        x, y, _ = self.view @ np.asarray(p, float)
        return OX + x, OY + y

    def egg(self, at, axes, tones, who, paint=None):
        """An ellipsoid; `axes`: one number or three vectors (rows)."""
        axes = np.eye(3) * axes if np.isscalar(axes) else np.asarray(axes, float)
        a, turned = self.view @ np.asarray(at, float), self.view @ axes.T
        m, reach = np.linalg.inv(turned), np.sqrt((turned[:2] ** 2).sum(1)) + 2
        x0, x1, y0, y1 = (int(np.clip(v, 0, 440)) for v in (OX + a[0] - reach[0], OX + a[0] + reach[0], OY + a[1] - reach[1], OY + a[1] + reach[1]))
        if x1 <= x0 or y1 <= y0:
            return
        box = np.s_[y0:y1, x0:x1]
        dx, dy = XX[box] - OX - a[0], YY[box] - OY - a[1]
        k, g = m[:, 0, None, None] * dx + m[:, 1, None, None] * dy, m[:, 2]
        qa, qb, qc = g @ g, 2 * np.tensordot(g, k, 1), (k * k).sum(0) - 1
        root = qb * qb - 4 * qa * qc
        d = (-qb + np.sqrt(np.maximum(root, 0))) / (2 * qa)
        on = (root > 0) & (d + a[2] > self.deep[box]) & ((d + a[2]) * self.view[2, 1] + (dy + a[1]) * self.view[1, 1] > self.floor)
        q = k + g[:, None, None] * d
        n = np.tensordot(m.T, q, 1)
        tone = np.digitize(np.tensordot(LIGHT, n / (np.linalg.norm(n, axis=0) + 1e-9), 1), (-.12, .3, .66, .9))
        colour = np.array(tones)[tone]
        for mask, other in (paint(q) if paint else ()):
            colour[mask] = np.array(other)[tone[mask]]
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = (d + a[2])[on], who, colour[on]

    def limb(self, points, radii, who, tones, fine=1.6):
        """Balls along a bent line of points, from radius to radius."""
        for p, q, r0, r1 in zip(points, points[1:], radii, radii[1:]):
            p, q = np.asarray(p, float), np.asarray(q, float)
            n = max(1, int(np.linalg.norm(q - p) / fine))
            for j in range(n + 1):
                self.egg(p + (q - p) * j / n, max(1.1, r0 + (r1 - r0) * j / n), tones, who)

    def spike(self, at, way, long, r, who, tones, bend=(0, 0, 0), fat=.8):
        """A horn, a claw or a flame: balls that get smaller along a bent line; `tones`: a row, or a function of the way (0-1)."""
        at, way, bend, n = np.asarray(at, float), unit(way), np.asarray(bend, float), max(8, int(long / 1.7))
        for j in range(n):
            k = j / n
            self.egg(at + way * long * k + bend * k * k, max(r * (1 - k) ** fat, 1.1), tones(k) if callable(tones) else tones, who)

    def sheet(self, points, normals, tones, who, rows=None, both=None):
        """Many points of a surface with their normals. `rows` picks a row of tones for each; `both`: tones of its other side."""
        a, n = points @ self.view.T, normals @ self.view.T
        n = n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-9)
        back = n[:, 2] < 0
        if both is None:
            keep = ~back
        else:
            keep, n = np.ones(len(a), bool), np.where(back[:, None], -n, n)
        keep &= points[:, 1] > self.floor
        tone = np.digitize(n @ LIGHT, (-.12, .3, .66, .9))
        colour = np.array(tones)[rows, tone] if rows is not None else np.array(tones)[tone]
        if both is not None:
            colour = np.where(back[:, None], np.array(both)[tone], colour)
        x, y = np.floor(OX + a[:, 0]).astype(int), np.floor(OY + a[:, 1]).astype(int)
        keep &= (x > 0) & (y > 0) & (x < 439) & (y < 439)
        order = np.flatnonzero(keep)
        order = order[np.argsort(a[order, 2])]
        order = order[a[order, 2] > self.deep[y[order], x[order]]]
        self.deep[y[order], x[order]], self.who[y[order], x[order]], self.rgb[y[order], x[order]] = a[order, 2], who, colour[order]

    def block(self, at, axes, tones, who, hard=5, rows=None):
        """A box with rounded edges; `axes`: three vectors (half sizes); `hard`: the higher, the sharper; `rows(u)`: see sheet."""
        axes = np.asarray(axes, float)
        half, faces = np.linalg.norm(axes, axis=1), []
        for k in range(3):
            i, j = [m for m in range(3) if m != k]
            u, v = np.meshgrid(np.linspace(-1, 1, int(half[i] * 3.6) + 8), np.linspace(-1, 1, int(half[j] * 3.6) + 8))
            for sign in (-1, 1):
                p = np.zeros((u.size, 3))
                p[:, i], p[:, j], p[:, k] = u.ravel(), v.ravel(), sign
                faces.append(p)
        u = np.concatenate(faces)
        u /= (np.abs(u) ** hard).sum(1, keepdims=True) ** (1 / hard)
        n = np.sign(u) * np.abs(u) ** (hard - 1) / half
        self.sheet(np.asarray(at, float) + u @ axes, n @ (axes / half[:, None]), tones, who, rows(u) if rows else None)

    def canvas(self, only=None):
        c = Canvas()
        on = self.who > 0
        line = np.zeros_like(on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            other, deep = np.roll(self.who, step, axis), np.roll(self.deep, step, axis)
            line |= on & (other > 0) & (other != self.who) & (deep > self.deep + 1.5)
        c.rgb[on], c.on[on] = self.rgb[on], True
        c.put(line, self.ink)
        if only is not None:
            c.on &= only
        c.ink(self.ink)
        return c


R, YAW = 88, {'R': 58, 'DR': 34, 'D': 0}  # the ring, and how far it is turned from the viewer
LOW = 118  # the floor is so far under the middle of the ring


def five(turn=-math.pi / 2, inner=.46):
    return [((1 if k % 2 == 0 else inner) * math.cos(turn + k * math.pi / 5), (1 if k % 2 == 0 else inner) * math.sin(turn + k * math.pi / 5)) for k in range(10)]


def hoop(way, near, i):
    s, yaw = Scene(INK, .3), math.radians(YAW[way])
    e, up, n = np.array((math.cos(yaw), 0, -math.sin(yaw))), np.array((0, 1.0, 0)), np.array((math.sin(yaw), 0, math.cos(yaw)))
    grown_to = (.34, .72, 1, 1, 1)[i] * math.pi
    # The ring: twelve bands of red and cream between two rims of gold.
    t, o = np.meshgrid(np.linspace(0, math.tau, 1500, endpoint=False), np.linspace(0, math.tau, 90, endpoint=False))
    t, o = t.ravel(), o.ravel()
    keep = np.abs((t + math.pi / 2 + math.pi) % math.tau - math.pi) <= grown_to  # it grows from its foot to both sides
    if way != 'D':
        keep &= (np.cos(t) < 0) == near
    t, o = t[keep], o[keep]
    out = np.cos(t)[:, None] * e + np.sin(t)[:, None] * up
    look = np.cos(o)[:, None] * out + np.sin(o)[:, None] * n
    band = ((t / math.tau * 12 + np.sin(o) * .22) % 1 < .5).astype(int)
    band = np.where(np.abs(np.cos(o)) > .8, 2, band)
    if len(t):
        s.sheet(out * R + look * np.where(np.abs(np.cos(o)) > .8, 11.4, 10)[:, None], look, (CLOTH, PALE, METAL), 1, rows=band)
    if not near:  # its stand
        k, h = np.meshgrid(np.linspace(0, math.tau, 700, endpoint=False), np.linspace(-LOW + 2, -R - 4, 90))
        k, h = k.ravel(), h.ravel()
        wide = 30 + (h + R + 4) * -.42
        side = np.stack([np.cos(k), np.zeros_like(k), np.sin(k)], 1)
        strip = np.where((h < -LOW + 7) | (h > -R - 9), 2, ((k / math.tau * 14) % 1 < .5).astype(int))
        s.sheet(side * wide[:, None] + np.stack([h * 0, h, h * 0], 1), side + (0, .3, 0), (CLOTH, PALE, METAL), 2, rows=strip)
        g, q = np.meshgrid(np.linspace(0, 1, 60), np.linspace(0, math.tau, 300))
        g, q = g.ravel(), q.ravel()
        s.sheet(np.stack([np.cos(q) * g * 30, q * 0 - R - 4, np.sin(q) * g * 30], 1), np.tile((0, 1.0, 0), (len(g), 1)), (BLOOD, RED, RED, SCARLET, SCARLET), 3)
    c = s.canvas()
    # The stars on it.
    for k in range(8):
        a = -math.pi / 2 + (k + .5) / 8 * math.tau
        if abs((a + math.pi / 2 + math.pi) % math.tau - math.pi) > grown_to - .1 or way != 'D' and (math.cos(a) < 0) != near:
            continue
        mid = (math.cos(a) * e + math.sin(a) * up) * R + n * 11
        row = lambda r, dx=0: [s.flat(mid + (e * p + up * q) * r + (dx, -dx, 0)) for p, q in five(math.pi / 2)]
        c.poly(row(23), INK); c.poly(row(19), BRASS); c.poly(row(16, -1), GOLD); c.poly(row(9, -2), CREAM)
    if i > 2:
        c.on &= shards((i - 2) * .36, 26, 4 + near)
        c.ink(INK)
    return c


TURN = {'R': 16, 'DR': 50, 'D': 88, 'UR': -34, 'U': -90}


def lion(way, i):
    s, a = Scene(INK, .3), math.radians(TURN[way])
    p = math.radians((8, 16, 6, -10, -10)[i])
    ahead, side = np.array((math.cos(a), 0, math.sin(a))), np.array((-math.sin(a), 0, math.cos(a)))
    A, U = ahead * math.cos(p) + np.array((0, math.sin(p), 0)), -ahead * math.sin(p) + np.array((0, math.cos(p), 0))
    at = lambda f, u, z=0: A * f + U * u + side * z
    egg = lambda f, u, z: np.array((A * f, U * u, side * z))
    rng, open_ = random.Random(i + 3), (.35, .5, .6, 1, 1)[i]
    burns = lambda k: HIDE if k < .45 else FIRE if k < .8 else MANE
    # Trunk, haunches.
    s.egg(at(20, 0), egg(32, 27, 24), HIDE, 1)
    s.egg(at(-10, -1), egg(36, 21, 19), HIDE, 1)
    for b in (-1, 1):
        s.egg(at(-38, 0, b * 9), egg(23, 22, 14), HIDE, 1)
    # Legs: gathered under it, or stretched far out; the paws have claws.
    for b in (-1, 1):
        lead = 7 * b
        if i == 0:
            fore, hind = [at(26, -12, b * 15), at(40, -34, b * 17), at(54 + lead, -46, b * 18)], [at(-40, -8, b * 16), at(-22, -34, b * 19), at(-40 + lead, -48, b * 19)]
        elif i < 3:
            fore, hind = [at(28, -10, b * 15), at(56, -24 + lead, b * 17), at(92 + lead, -20 + lead, b * 16)], [at(-44, -6, b * 14), at(-66, -26, b * 16), at(-100 + lead, -34, b * 15)]
        else:
            fore, hind = [at(28, -6, b * 17), at(58, 4, b * 30), at(94, -6 + lead, b * 32)], [at(-44, -6, b * 14), at(-58, -30, b * 18), at(-88 + lead, -40, b * 18)]
        for row, who, thick in ((fore, 2, (15, 12, 10)), (hind, 4, (18, 11, 9))):
            who += b > 0
            s.limb(row, thick, who, HIDE)
            s.egg(row[-1] + A * 5, egg(15, 10, 12), HIDE, who)
            for z in (-1, 0, 1):
                s.spike(row[-1] + A * 16 + side * z * 7, A - U * .35, 14 if row is fore else 9, 4.4, 30 + who, PALE)
            for k in range(2):  # it burns behind every leg
                s.spike(row[1] + (row[2] - row[1]) * (.2 + .5 * k), -A + U * (.5 - .3 * k) + side * b * .2, 34, 9, 10 + who, burns, bend=U * 9)
    # Flames along its back, and the tail with its tuft.
    for k in range(6):
        s.spike(at(18 - k * 14, 17 - k * .8, rng.uniform(-6, 6)), -A * .8 + U * rng.uniform(.5, .9), rng.uniform(30, 46), 12, 8, burns, bend=U * rng.uniform(4, 14))
    tail = [at(-56, 8), at(-80, 18 + 5 * i), at(-104, 30 + 3 * i), at(-120, 48)]
    s.limb(tail, (7, 6, 5, 5), 9, HIDE)
    for k in range(9):  # a flame, wide in its middle
        s.spike(tail[-1] + side * rng.uniform(-3, 3), U + A * (k % 3 - 1.4) * .34 + side * rng.uniform(-.34, .34), 30 + 7 * (k % 4), 12, 20 + k % 3, (MANE, FIRE, HIDE)[k % 3], bend=-A * (6 + 5 * (k % 2)), fat=.6)
    # The mane: three wreaths of flame, the hindmost the longest.
    for ring, (f, r, long, thick, n) in enumerate(((30, 24, 56, 14, 12), (42, 24, 44, 13, 12), (54, 20, 26, 10, 11))):
        for k in range(n):
            o = (k + .5 * (ring % 2)) / n * math.tau
            out = U * math.cos(o) + side * math.sin(o)
            s.spike(at(f, 12) + out * r * .7, out - A * (.75 - .15 * ring), long * rng.uniform(.85, 1.2) * (.72 if math.cos(o) < -.4 else 1), thick, 40 + ring, (MANE, FIRE, FIRE)[ring] if k % 3 else (FIRE, MANE, HIDE)[ring], bend=(U * 14 - A * 16))
    # The head.
    head = lambda f, u, z=0: at(62 + f, 14 + u, z)
    s.egg(head(0, 2), egg(22, 20, 19), HIDE, 50)
    for b in (-1, 1):
        s.egg(head(-10, 21, b * 15), egg(6, 10, 8), HIDE, 51 + (b > 0))
        s.egg(head(-6, 21, b * 15.5), egg(5, 6, 5), FIRE, 53 + (b > 0))
        s.egg(head(17, -4, b * 5.5), egg(13, 8, 7.5), (AMBER, YOLK, CREAM, CREAM, WHITE), 55)
        s.spike(head(20, 9.4, b * 4), U * .62 + side * b + A * -.25, 21, 5.4, 58 + (b > 0), (BLOOD, BLOOD, BLOOD, RED, RED))
        s.egg(head(16.5, 7.6, b * 10.4), egg(4.6, 3.4, 4.8), (YOLK, CREAM, WHITE, WHITE, WHITE), 60 + (b > 0))
    s.egg(head(12, 6), egg(15, 7, 6), HIDE, 55)
    s.egg(head(29, 1), egg(5, 4.4, 5.6), (BLOOD, BLOOD, BLOOD, RED, SCARLET), 64)
    drop = 9 + 15 * open_
    s.egg(head(10, -5 - drop * .5), egg(13, drop * .55, 9), (BLOOD, BLOOD, BLOOD, RED, RED), 65)
    s.egg(head(10 - 3 * open_, -5 - drop), egg(15, 5.4, 9), (ORANGE, AMBER, YOLK, CREAM, CREAM), 66)
    for b in (-1, 1):
        s.spike(head(24, -9, b * 6), -U + A * .1, 5 + 8 * open_, 3.2, 67, (WHITE,) * 5)
        s.spike(head(20 - 3 * open_, -3 - drop, b * 5.6), U + A * .1, 4 + 6 * open_, 2.8, 68, (WHITE,) * 5)
    c = s.canvas()
    if i == 4:
        c.on &= shards(.42, 26, 6)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(7)
    r = (56, 86, 98, 108, 116, 122, 126)[i]
    for k in range(22):
        a, gold = k / 22 * math.tau + rng.uniform(-.06, .06), k % 2
        start, long = r * (.2 if i < 2 else .5 + .075 * i), r * ((.96 if gold else .66) if i < 5 else .4) * rng.uniform(.84, 1.1)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, long, (17, 19, 16, 13, 9, 6, 4)[i] * (.8 if gold else 1), 12 * (1 if k % 4 < 2 else -1), (RED, AMBER, CREAM) if gold else (BLOOD, SCARLET, ORANGE))
    if i < 2:
        for share, tone in ((.8, ORANGE), (.64, YOLK), (.46, WHITE)):
            c.poly([(OX + p * r * share * 1.24, OY + q * r * share * 1.12) for p, q in five(-math.pi / 2, .62)], tone)
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    for x, tall in ((-8, .56), (8, .66), (0, 1)):
        tongue(c, OX + x, OY + 9, -math.pi / 2 + x * .03, (28, 42, 48, 38, 22)[i] * tall, (10, 13, 12, 9, 5)[i], (8, -9, 10, -9, 7)[i], (RED, ORANGE, YOLK) if i < 3 else (BLOOD, SCARLET, AMBER))
    c.ink(INK)
    return c


def star(i):
    c, wide = Canvas(), (1, .8, .42, .7, .92)[i]
    turn = -math.pi / 2 + i * .2
    for r, tone in ((17, BRASS), (14, GOLD), (8, CREAM)):
        c.poly([(OX + p * r * wide - (17 - r) * .1, OY + q * r - (17 - r) * .15) for p, q in five(turn)], tone)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 5, 3.8, 2.6)[i]
    for share, tone in ((1, SCARLET), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {}
    for way in YAW:
        clips[f'far-{way}'] = [(hoop, way, False, i) for i in range(5)]
        if way != 'D':
            clips[f'near-{way}'] = [(hoop, way, True, i) for i in range(5)]
    for way in TURN:
        clips[f'lion-{way}'] = [(lion, way, i) for i in range(5)]
    for name, maker, n in (('burst', burst, 7), ('flame', flame, 5), ('star', star, 5), ('ember', ember, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('circus-hoop', clips)


if __name__ == '__main__':
    main()
