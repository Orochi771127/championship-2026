"""Bakes the darkness with four eyes of the abyss-thorn dragon's special (MA43, move 234) into the pixel part pack `four-eyes`.

    python scripts/vfx/specials/bake_four_eyes.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  dark              the darkness behind the foe, red thorns all along its edge, the floor is 110 under the pivot: stands up (4),
                    stands and stirs (3), is torn into rags (4); 11
  eye               one red eye with a slit, slanting down to the right: closed (1), opens (2), stares (1), glares (1), narrow (1); 6
  hand-u, hand-l    a claw of the dragon that comes from the upper left, from the lower left: open (1), wide open (1), strikes (1),
                    to pieces (2); 5 each
  cut-u, cut-l      the three cuts it leaves, from the upper left, from the lower left (4 each)
  burst             the blow, hollow (7)
  thorn, wisp       (4 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, PITCH, NIGHT, DUSK, PLUM, MAUVE = rgb('0d0812', '1c1426', '2e2240', '46305e', '7a2c78', 'b84aa8')
HIDE = rgb('231b2e', '3a2f48', '544660', '756580', 'a596ac')
WINE, BLOOD, RED, CORAL, ROSE, WHITE = rgb('520c1e', '981628', 'ee2c38', 'ff5c50', 'ffb09a', 'fff4ee')
AMBER, YOLK = rgb('ffa028', 'ffe06c')
THORN = (WINE, BLOOD, RED, CORAL, ROSE)
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.48, -.64, .6))
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def blade(c, x, y, a, long, wide, bend, tones=THORN, n=12, fat=.78):
    """A bent thorn with a ridge: its upper left face is lit."""
    left, right, mid = [], [], []
    for k in range(n + 1):
        b, w = a + bend * k / n, wide * (1 - k / n) ** fat
        nx, ny = -math.sin(b), math.cos(b)
        left.append((x + nx * w, y + ny * w)), right.append((x - nx * w, y - ny * w)), mid.append((x, y))
        x, y = x + math.cos(b) * long / n, y + math.sin(b) * long / n
    lit, dark = (left, right) if math.sin(a) * .6 - math.cos(a) * .8 > 0 else (right, left)
    part = lambda row, t: [(p[0] * t + m[0] * (1 - t), p[1] * t + m[1] * (1 - t)) for p, m in zip(row, mid)]
    s = Canvas()
    s.poly(lit + dark[::-1], tones[1])
    s.poly(dark + part(dark, .5)[::-1], tones[0])
    s.poly(lit + mid[::-1], tones[2])
    s.poly(lit[1:] + part(lit, .52)[1:][::-1], tones[3])
    s.poly(lit[2:-2] + part(lit, .84)[2:-2][::-1], tones[4])
    over(c, s)


class Scene:
    """Round solids, seen from above at a slant, in a few flat tones with a dark line where one ends before another."""

    def __init__(self):
        self.deep, self.who, self.rgb = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8)

    def egg(self, at, axes, tones, who):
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
        n = np.tensordot(m.T, k + g[:, None, None] * d, 1)
        lit = np.tensordot(LIGHT, n / (np.linalg.norm(n, axis=0) + 1e-9), 1)
        colour = np.array(tones)[np.digitize(lit, (-.16, .28, .66, .9))]
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = (d + a[2])[on], who, colour[on]

    def spike(self, at, way, long, r, who, tones, bend=(0, 0, 0), n=11, fat=.8):
        """Balls that get smaller along a bent line."""
        at, way, bend = np.asarray(at, float), unit(way), np.asarray(bend, float)
        steps = max(n, int(long / 1.5))
        for j in range(steps):
            k = j / steps
            self.egg(at + way * long * k + bend * k * k, np.eye(3) * max(r * (1 - k) ** fat, 1.2), tones, who)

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


FLOOR = OY + 110
#        the edge of the darkness: half its width at each height, a hunched back with a head between two shoulders
EDGE = ((0, 158), (30, 146), (70, 128), (110, 124), (150, 126), (178, 112), (200, 84), (226, 62), (246, 36), (258, 0))


def dark(i):
    c, grow = Canvas(), (.16, .46, .8, 1.04, 1, 1, 1, 1, 1, 1, 1)[i]
    step = i * 1.05
    high = (FLOOR - YY) / grow
    wave = 5 * np.sin(high * .06 + step) + 3 * np.sin(high * .13 - step * 2)
    half = np.interp(high, [h for h, _ in EDGE], [w for _, w in EDGE]) * (.8 + .2 * grow)
    x = XX - OX
    inside = (np.abs(x + wave * .6) < half + 3 * np.sin(high * .19 + step + np.sign(x))) & (high > -6 - 6 * np.cos(x * .05 + step)) & (high < 258)
    # Thorns out of its edge, bent upwards, the biggest on its shoulders and its head.
    rows = [(h, side) for h in (14, 44, 74, 104, 134, 162, 188, 214, 238) for side in (-1, 1)]
    for k, (h, side) in enumerate(rows):
        w = float(np.interp(h, [q for q, _ in EDGE], [q for _, q in EDGE])) * (.8 + .2 * grow)
        long = (34, 46, 40, 54, 48, 74, 60, 56, 62)[k // 2] * min(1, grow * 1.1) * (1 + .05 * math.sin(step * 2 + k))
        a = -.15 - h / 258 * 1.15
        blade(c, OX + side * (w - 7), FLOOR - h * grow, a if side > 0 else math.pi - a, long, long * .27, -.5 * side, THORN)
    blade(c, OX, FLOOR - 244 * grow, -math.pi / 2, 58 * grow, 14, .12, THORN)
    c.put(grown(grown(inside)), INK)
    # Smoke in slow banks, darker to the middle, and a violet glow low down where the foe stands before it.
    near = np.clip(1 - np.abs(x) / np.maximum(half, 1), 0, 1) * np.minimum(1, (258 - high) / 90)
    u, v = x / 30, high / 17
    u = u + .8 * np.sin(v * .5 + step * .6) + .3 * np.sin(v * 1.3 - step)
    smoke = np.sin(u + step * .5) * np.cos(v * .8 - .4 * u) + .6 * np.sin(u * 1.9 - v * .7 + step)
    glow = 1.25 - np.hypot(x / 118, (high - 62) / 74)
    f = smoke * .3 + np.maximum(.95 - near * 2.6, glow * 1.15)
    c.put(inside, PITCH)
    for lim, tone in ((.12, NIGHT), (.45, DUSK), (.82, PLUM), (1.24, MAUVE)):
        c.put(inside & (f > lim), tone)
    for lim, tone in ((.12, DUSK), (.45, PLUM), (.82, MAUVE)):  # light on the upper edge of every bank
        c.put(inside & (f > lim) & (np.roll(f, 3, 0) < lim), tone)
    if i > 6:
        gone = (i - 6) * .25
        rag = .5 * np.sin(x * .09 + 2 * np.sin(high * .03)) + .3 * np.sin(x * .21 - high * .05) + .2 * np.sin(high * .11 + 1)
        c.on &= (rag * .5 + .5) > gone * 1.02 + .24 * np.sin(high * .02) * gone
    c.on &= YY < FLOOR + 8
    c.ink(INK)
    return c


def eye(i):
    c, open_, hot = Canvas(), (.06, .34, .72, 1, 1.16, .3)[i], i == 4
    x, y = (XX - OX), (YY - OY)
    v = y - x * .34  # slants down to the inner corner
    u = x / 60
    lid = np.clip(1 - np.abs(u) ** 1.7, 0, 1)
    up, low = -27 * lid ** .8 * open_ * (1 - .42 * u), 21 * lid ** 1.1 * open_
    for more, tone in ((9, INK), (6.5, WINE), (4, BLOOD)):
        rim = more * np.clip((1 + more / 45 - np.abs(u)) * 3.2, 0, 1)
        c.put((np.abs(u) < 1 + more / 45) & (v > up - rim) & (v < low + rim), tone)
    hole = (np.abs(u) < 1) & (v > up) & (v < low)
    c.put(hole, RED)
    d = np.hypot(x / 44, v / 24)
    a = np.arctan2(v, x)
    d = d + .07 * np.sin(a * 13)
    for lim, tone in ((.98, CORAL), (.72, AMBER), (.5, YOLK)) if not hot else ((1.1, AMBER), (.86, YOLK), (.62, WHITE)):
        c.put(hole & (d < lim), tone)
    slit = (4, 6, 8, 8, 4.5, 4)[i] * np.clip(1 - (v / 27) ** 2, 0, 1)
    c.put(hole & (np.abs(x) < slit), INK)
    c.put(hole & (v < up + 5) & (np.abs(x) > slit), BLOOD)  # the shade of the lid
    if i > 1:
        c.put(hole & (np.abs(x + 14) + np.abs(v + 8) < 5.5), WHITE)
    for k in range(4):  # small thorns over it
        px = OX - 46 + k * 27
        py = OY + (px - OX) * .34 - 27 * (1 - abs((px - OX) / 60) ** 1.7) ** .8 * open_ * (1 - .42 * (px - OX) / 60) - 7
        blade(c, px, py + 3, -1.9 + k * .12, 22, 6, -.4, n=6)
    c.ink(INK)
    return c


def hand(upper, i):
    s = Scene()
    a = -.72 if upper else .62
    F = VIEW[0] * math.cos(a) - VIEW[1] * math.sin(a)
    N = unit(VIEW[2] - F * .15)
    S = np.cross(F, N)
    spread, bend = ((.8, 14), (1.2, 4), (.55, 46), (.55, 46), (.55, 46))[i]
    at = lambda x, f, n: S * x + F * f + N * n
    egg = lambda x, f, n: np.array((S * x, F * f, N * n))
    for f in range(-124, 0, 6):  # the arm, thin where the dark lets it go
        k = (f + 124) / 124
        s.egg(at(0, f, -6), egg(12 + 17 * k, 13, 10 + 15 * k), HIDE, 1 + (f // 24) % 2)
    for k, f in enumerate((-96, -66, -36)):
        s.spike(at(-14 - k * 3, f, 10), -F * .8 - S * .9 + N * .5, 40 + 5 * k, 10, 5 + k, THORN)
    s.egg(at(0, 10, 0), egg(38, 32, 22), HIDE, 10)
    s.egg(at(0, 6, 15), egg(22, 24, 12), THORN, 11)
    for k, (x, f, b) in enumerate(((-32, 20, -.5), (-11, 34, -.16), (12, 34, .16), (33, 18, .52))):
        d = unit(F * math.cos(b * spread) + S * math.sin(b * spread))
        for j in range(3):
            s.egg(at(x, f, 2) + d * j * 15 - N * (j * j * bend * .06), np.eye(3) * (14 - 1.5 * j), HIDE, 12 + k * 4 + j)
        s.spike(at(x, f, 5) + d * 37 - N * bend * .2, d, 58, 11.5, 40 + k, THORN, bend=-N * bend + F * 6 - d * bend * .2, fat=.7)
    c = s.canvas()
    fx, fy = VIEW[0] @ F, VIEW[1] @ F
    along = (XX - OX) * fx + (YY - OY) * fy
    c.on &= along > -112 + 12 * np.sin(YY * .3) + 6 * np.sin(XX * .5)  # torn off in the dark
    if i > 2:
        c.on &= shards((i - 2) * .38, 22, 6 + upper)
    c.ink(INK)
    return c


def cut(upper, i):
    c = Canvas()
    grow, thin = (.62, 1, 1, 1)[i], (8.4, 8, 5, 2.6)[i]
    for k in range(3):
        off = (k - 1) * 31
        pts = []
        for j in range(25):
            q = j / 24
            if q > grow:
                break
            t, u = q * 172 - 118, q * 2 - 1
            x, y = t * .8 + off * .58 + 12 * (1 - u * u), t * .6 - off * .8 - 10 * (1 - u * u)
            pts.append((OX + x, OY + (y if upper else -y), max(0, 1 - abs(u) ** 2.4) * (1 if k == 1 else .8)))
        for share, tone in ((1, BLOOD), (.72, RED), (.46, ROSE), (.24, WHITE)):
            for p, q in zip(pts, pts[1:]):
                w = thin * share * (p[2] + q[2]) / 2
                if w > .5:
                    near_line(c, p[0], p[1], q[0], q[1], w, tone)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(17)
    r = (54, 88, 98, 108, 117, 124, 129)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.1, .1)
        start = r * (.15 if i < 2 else .57 + .06 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, r * rng.uniform(.5, .8) * (1 if i < 4 else .76), (24, 25, 22, 18, 13, 9, 5)[i], 16 * (1 if k % 2 else -1), (NIGHT, PLUM, MAUVE) if i < 5 else (PITCH, NIGHT, PLUM))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        for share, tone in ((.86, RED), (.7, CORAL), (.52, ROSE), (.36, WHITE)):
            c.put(d < r * share * (.82 + .18 * np.cos(a * 4)), tone)
    c.ink(INK)
    for k in range(12):
        a = (k + .5) / 12 * math.tau + rng.uniform(-.08, .08)
        start = r * (.36 if i < 2 else .56 + .1 * i)
        blade(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, r * (.62 if k % 3 == 0 else .46) * (1 if i < 4 else .7), (12, 13, 12, 10, 8, 6, 4)[i], .3)
    c.ink(INK)
    return c


def thorn(i):
    c, a = Canvas(), i * math.pi / 2 + .5
    blade(c, OX - math.cos(a) * 13, OY - math.sin(a) * 13, a, 29, 9, .5, n=8)
    return c


def wisp(i):
    """A rag of the dark that curls up."""
    c = Canvas()
    for s, tall, tones in ((-7, .7, (PITCH, NIGHT, DUSK)), (8, .8, (PITCH, NIGHT, PLUM)), (0, 1, (NIGHT, DUSK, PLUM))):
        tongue(c, OX + s, OY + 14, -math.pi / 2 + s * .04, (26, 36, 42, 34, 20)[i] * tall, (10, 12, 11, 8, 5)[i], (10, -10, 12, -12, 8)[i], tones)
    c.ink(INK)
    return c


def main():
    counts = {'dark': (dark, 11), 'eye': (eye, 6), 'burst': (burst, 7), 'thorn': (thorn, 4), 'wisp': (wisp, 5)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('four-eyes', {**clips, 'hand-u': [(hand, True, i) for i in range(5)], 'hand-l': [(hand, False, i) for i in range(5)], 'cut-u': [(cut, True, i) for i in range(4)], 'cut-l': [(cut, False, i) for i in range(4)]})


if __name__ == '__main__':
    main()
