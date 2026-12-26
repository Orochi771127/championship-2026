"""Bakes the comet of the stardust pig's special (GR39, move 597) into the pixel part pack `comet-boar`.

    python scripts/vfx/specials/bake_comet_boar.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  boar-<way>        a comet with the head of a giant boar, the pivot is the middle of the head: R, DR, D (from the front), UR, U
                    (from behind): it burns (3), goes to pieces (2); 5 each
  dust              a patch of star dust on the floor, many make the runway: lights up (3), glitters (2), goes out (3); 8
  lamp              a star that stands beside the runway: comes up (2), twinkles (2), goes out (2); 6
  burst             the blow: stars and tongues of the comet, hollow (7)
  galaxy            the piece of a galaxy that stays: forms (2), turns (4), is scattered (4); 10
  star, glint       what flies: pink and cyan (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, NIGHT, INDIGO, VIOLET, ORCHID, LILAC = rgb('1c0f22', '2c1848', '4a2a80', '8a40b8', 'cc60e4', 'f0a8ff')
RUST, BRICK, ORANGE, APRICOT, HONEY = rgb('7a2e24', 'b44e2c', 'f58a3e', 'ffac62', 'ffd59a')
ROSE, PINK, BLUSH, TEAL, CYAN, ICE, WHITE = rgb('b8488c', 'fa86c4', 'ffc4e2', '2a8ca4', '62dce8', 'c4fbff', 'ffffff')
BONE, IVORY, BLUE = rgb('b89a86', 'f2e6d0', '2458c8')
FUR, NOSE, TUSK = (RUST, BRICK, ORANGE, APRICOT, HONEY), (ROSE, ROSE, PINK, PINK, BLUSH), (BONE, BONE, IVORY, WHITE, WHITE)
MANE, SEA, PLUM = (NIGHT, INDIGO, VIOLET, ORCHID, LILAC), (INDIGO, TEAL, CYAN, CYAN, ICE), (INK, NIGHT, INDIGO, INDIGO, VIOLET)
ROSY = (INDIGO, ROSE, PINK, PINK, BLUSH)
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.48, -.64, .6))
WAYS = {'R': 0, 'DR': 45, 'D': 90, 'UR': -45, 'U': -90}
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


class Scene:
    """Round solids, seen from above at a slant, in a few flat tones with a dark line where one ends before another."""

    def __init__(self):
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


def face(q):
    """The eyes with an angry brow, and the marks of its fur; q: forward, to the side, up."""
    a, s, u = q
    side = np.abs(s)
    e0, e1 = side - .52, u - .3
    eye = (np.hypot(e0 * 1.0, e1 * 1.15) < .235) & (a > 0)
    lid = e1 > .02 + (side - .38) * .62
    yield (np.hypot(e0, e1 * 1.05) < .31) & (a > 0), (INK, INK, INK, INK, INK)
    yield eye & ~lid, (IVORY, IVORY, WHITE, WHITE, WHITE)
    yield eye & ~lid & (np.hypot(e0 + .07, e1 + .03) < .135), (BLUE,) * 5
    yield eye & ~lid & (np.hypot(e0 + .09, e1 + .03) < .07), (INK,) * 5
    brow = u - .62 - (side - .4) * .5
    yield (np.abs(brow + .5 * (side - .45) ** 2) < .1 - .16 * np.abs(side - .45)) & (a > 0) & (side > .12) & (side < .8), SEA
    mark = np.hypot(side - .72, u + .3)
    yield (np.abs(mark - .34) < .075) & (u > -.32) & (a > -.35), (ROSE, ORCHID, ORCHID, LILAC, LILAC)


def boar(way, i):
    s, rng = Scene(), random.Random(4)
    th, dip = math.radians(WAYS[way]), math.radians(7)
    fwd = np.array((math.cos(th), 0, math.sin(th)))
    side, up = np.array((-math.sin(th), 0, math.cos(th))), np.array((0, 1.0, 0))
    A, U = fwd * math.cos(dip) - up * math.sin(dip), up * math.cos(dip) + fwd * math.sin(dip)
    at = lambda a, b, u: A * a + side * b + U * u
    eggy = lambda a, b, u: np.array((A * a, side * b, U * u))
    turn = i * 2.1
    # The tail of the comet: long streams of its own colours.
    fades = [lambda k: FUR if k < .3 else ROSY if k < .55 else MANE if k < .82 else SEA, lambda k: ROSY if k < .4 else MANE, lambda k: SEA if k < .5 else (INDIGO, INDIGO, TEAL, CYAN, CYAN), lambda k: MANE if k < .7 else ROSY]
    for k in range(15):
        a = k / 15 * math.tau + .2
        ring = at(-26, math.cos(a) * 40, math.sin(a) * 38)
        long = (128 if k % 2 else 92) * rng.uniform(.88, 1.12)
        s.spike(ring, -fwd + (side * math.cos(a) + up * math.sin(a)) * .16, long, 17, 40 + k, fades[k % 4], bend=(side * math.sin(turn + k * 1.7) + up * math.cos(turn + k * 2.3)) * 15, fat=.95)
    for k in range(6):
        a = k / 6 * math.tau
        s.spike(at(-34, math.cos(a) * 16, math.sin(a) * 16), -fwd + (side * math.cos(a) + up * math.sin(a)) * .1, 120 + 14 * (k % 2), 17, 80 + k, fades[(k + 2) % 4], bend=(side * math.sin(turn + k * 1.3) + up * math.cos(turn + k)) * 12, fat=.95)
    # The ruff of its cheeks.
    for ring, (back, r, long, n) in enumerate(((-22, 47, 46, 13), (4, 47, 34, 11))):
        for k in range(n):
            a = (k + .5 * ring) / n * math.tau
            if ring and math.sin(a) > .35:
                continue
            o = side * math.cos(a) + U * math.sin(a)
            s.spike(at(back, 0, 0) + o * r * .84, -A * (.75 if ring else .55) + o * .75, long, 15, 20 + ring * 20 + k, FUR, bend=-A * 12, n=9)
    s.egg((0, 0, 0), eggy(57, 55, 53), FUR, 1, face)
    s.egg(at(42, 0, -15), eggy(36, 29, 25), FUR, 1)
    s.egg(at(77, 0, -11), eggy(9, 24, 21), NOSE, 2, lambda q: [((np.hypot((np.abs(q[1]) - .4) / .2, q[2] / .36) < 1) & (q[0] > 0), (INK, INK, NIGHT, NIGHT, INDIGO)), ((np.hypot(q[1], q[2]) > .8), (ROSE, ROSE, ROSE, PINK, PINK))])
    for b in (-1, 1):
        s.spike(at(54, b * 27, -27), A * .55 + side * b * .75 + U * .1, 40, 10, 5 + b, TUSK, bend=U * 44 - side * b * 6, n=16, fat=.7)
        s.spike(at(-4, b * 34, 36), U * .8 + side * b * .62 - A * .22, 48, 18, 8 + b, FUR, n=12)
        s.spike(at(6, b * 35, 39), U * .8 + side * b * .62 - A * .2, 36, 12, 11 + b, PLUM, n=10)
    # Its mane: a crest that stands up and is blown back.
    for k in range(9):
        a = 34 - k * 11
        top = 50 * math.sqrt(max(0, 1 - (a / 60) ** 2))
        lean = -A * (.45 + k * .05) + U
        s.spike(at(a, (k % 3 - 1) * 7, top), lean + side * (k % 3 - 1) * .22, 40 + 6 * min(k, 5) + 5 * math.sin(turn + k), 12, 60 + k, (MANE, SEA, MANE, ROSY)[k % 4], bend=-A * 24, n=10)
    c = s.canvas()
    if i > 2:
        c.on &= shards((i - 2) * .3, 32, 6)
        c.ink(INK)
    return c


def stars(c, spots, r, tones=(ORCHID, BLUSH, WHITE)):
    for x, y, k in spots:
        for share, tone in zip((1, .66, .34), tones):
            c.dot(x, y, r * k + 2, lambda X, Y: (np.sqrt(np.abs(X - x)) + np.sqrt(np.abs(Y - y)) < math.sqrt(r * k * share * 1.25)) | (np.abs(X - x) + np.abs(Y - y) < r * k * share * .5), tone)


def cloud(x, y, turn, seed):
    return np.sin(x * .1 + turn + seed) * np.cos(y * .16 - turn * .7 + seed) + .6 * np.sin(x * .19 - y * .23 + seed * 2 + turn) + .35 * np.cos(x * .34 + y * .3 - turn)


def dust(i):
    c, rng = Canvas(), random.Random(2)
    grow, thin = (.5, .8, 1, 1, 1, 1, .96, .9)[i], (0, 0, 0, 0, 0, .3, .62, .9)[i]
    x, y = (XX - OX) / (45 * grow), (YY - OY) / (23 * grow)
    f = 1.05 - np.hypot(x, y) ** 2 + .26 * cloud(XX, YY * 1.6, i * .5, 1) - thin
    for lim, tone in ((0, NIGHT), (.12, INDIGO), (.34, VIOLET), (.62, ORCHID), (.86, PINK), (1.06, BLUSH)):
        c.put(f > lim, tone)
    c.put((f > .3) & (cloud(XX + 40, YY * 1.6, -i * .4, 3) > .95), CYAN)
    c.put((f > .3) & (cloud(XX + 40, YY * 1.6, -i * .4, 3) > 1.2), ICE)
    stars(c, [(OX + rng.uniform(-34, 34) * grow, OY + rng.uniform(-15, 13) * grow, rng.uniform(.6, 1.2) * (1 if (k + i) % 3 else 1.5)) for k in range(7 if i < 5 else 9 - i)], 5, (WHITE, WHITE, WHITE))
    c.ink(INK)
    return c


def lamp(i):
    c = Canvas()
    r = (9, 16, 21, 17, 12, 7)[i]
    stars(c, [(OX, OY - 13, 1)], r * 1.35, (TEAL, CYAN, WHITE) if i < 4 else (INDIGO, TEAL, CYAN))
    c.ink(INK)
    c.put(np.hypot((XX - OX) / (r * .8), (YY - OY - 2) / (r * .24)) < 1, TEAL)
    c.put(np.hypot((XX - OX) / (r * .5), (YY - OY - 2) / (r * .13)) < 1, ICE)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (52, 80, 90, 98, 106, 112, 116)[i]
    looks = ((BRICK, ORANGE, HONEY), (INDIGO, ORCHID, BLUSH), (TEAL, CYAN, WHITE), (ROSE, PINK, WHITE))
    for k in range(24):
        a = k / 24 * math.tau + rng.uniform(-.09, .09)
        start, long = r * (.16 if i < 2 else .48 + .07 * i), r * (1.0 if k % 3 == 0 else rng.uniform(.5, .72)) * (1 if i < 4 else .66)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, long, (19, 20, 18, 14, 10, 7, 4)[i] * (1.2 if k % 3 == 0 else .85), 10 * (1 if k % 2 else -1), looks[k % 4])
    if i < 2:
        for share, tone in ((.8, PINK), (.62, BLUSH), (.42, WHITE)):
            a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
            c.put(d < r * share * (.8 + .2 * np.cos(a * 8)), tone)
    c.ink(INK)
    far = Canvas()
    stars(far, [(OX + math.cos(k * .7 + .3) * r * (1.02 + .1 * (k % 3)), OY + math.sin(k * .7 + .3) * r * .9 * (1.02 + .1 * (k % 3)), 1 if k % 2 else .7) for k in range(9)], (22, 26, 24, 21, 17, 13, 9)[i], (ORCHID, BLUSH, WHITE))
    c.put(grown(far.on), INK)
    c.put(far.on, INK)
    c.rgb[far.on] = far.rgb[far.on]
    return c


def galaxy(i):
    """Two arms round a bright heart, seen at a slant."""
    c, rng = Canvas(), random.Random(8)
    grow, thin = (.62, .88, 1, 1, 1, 1, 1.05, 1.1, 1.15, 1.2)[i], (.1, 0, 0, 0, 0, 0, .2, .46, .72, .95)[i]
    x, y = XX - OX, YY - OY
    x, y = (x * .966 + y * .26) / (168 * grow), (-x * .26 + y * .966) / (78 * grow)
    r, a = np.hypot(x, y), np.arctan2(y, x)
    arm = np.cos(2 * a + 5.4 * np.log(r + .12) - i * .8)
    grain = cloud(XX * .8, YY * 1.3, 0, 5) * .2 + .05 * np.sin(XX * .5 + YY * .7)
    f = 1.12 - r * 1.02 + arm * .36 * np.clip(r * 3, 0, 1) + grain - thin * (.7 + .5 * r)
    f = np.where(r > 1.12, -1, f)
    for lim, tone in ((.18, NIGHT), (.3, INDIGO), (.5, VIOLET), (.72, ORCHID), (.92, PINK), (1.1, BLUSH), (1.24, WHITE)):
        c.put(f > lim, tone)
    cold = (np.cos(2 * a + 5.4 * np.log(r + .12) - i * .8 + .9) > .72) & (f > .32) & (r > .26)
    c.put(cold & (grain > -.12), TEAL)
    c.put(cold & (grain > 0), CYAN)
    c.put(cold & (grain > .2), ICE)
    c.ink(INK)
    spots = [(OX + math.cos(b) * q * 158 * grow, OY + math.sin(b) * q * 74 * grow + math.cos(b) * q * 40, rng.uniform(.6, 1.3)) for b, q in ((rng.uniform(0, 6.3), rng.uniform(.3, 1)) for _ in range(17 if i < 7 else 12))]
    far = Canvas()
    stars(far, [(x, y, k * (1.35 if (j + i) % 4 == 0 else .9)) for j, (x, y, k) in enumerate(spots)], 9 if i < 8 else 6, (LILAC, WHITE, WHITE))
    c.put(grown(far.on), NIGHT)
    c.put(far.on, INK)
    c.rgb[far.on] = far.rgb[far.on]
    return c


def fly(tones, i):
    c = Canvas()
    stars(c, [(OX, OY, 1)], (15, 12, 9, 6)[i], tones)
    c.ink(INK)
    return c


def main():
    counts = {'dust': (dust, 8), 'lamp': (lamp, 6), 'burst': (burst, 7), 'galaxy': (galaxy, 10)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('comet-boar', {**{f'boar-{way}': [(boar, way, i) for i in range(5)] for way in WAYS}, **clips, 'star': [(fly, (ROSE, PINK, WHITE), i) for i in range(4)], 'glint': [(fly, (TEAL, CYAN, WHITE), i) for i in range(4)]})


if __name__ == '__main__':
    main()
