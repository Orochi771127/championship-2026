"""Bakes the thunder paw of the swift-thunder cat-wolf's special (GR41, move 619) into the pixel part pack `thunder-paw`.

    python scripts/vfx/specials/bake_thunder_paw.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  print-<way>       a glowing paw print on the floor, toes to R, DR, D, UR, U: flashes (1), glows (2), dims (1), breaks (1); 5 each
  bolt              a crooked piece of lightning, 70 long, turned by 15 degrees a picture (12), and once more another way (12)
  paw               a giant paw with its arm, the pivot is its elbow on the floor behind the foe: breaks out of the floor (3),
                    stands with its pads to the viewer (1), they glow (1), leans back (1), comes down (2), lies flat (1), goes to
                    pieces (3); 12
  burst             the blow: forked lightning, hollow (7)
  spark             (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, COAL, SLATE, STEEL, ASH, FOG = rgb('12101c', '26243a', '3c3a54', '56546e', '7a7892', 'a8a8bc')
DEEP, TEAL, CYAN, SKY, WHITE = rgb('0c3a5e', '1080b4', '22d4fa', '9af2ff', 'ffffff')
UMBER, BRASS, GOLD, SUN, PALE = rgb('6a3a18', 'b87420', 'f4b038', 'ffdc70', 'fff6c8')
SAND, CREAM = rgb('b8a294', 'f2e2cc')
FUR, PAD, CLAW, SOCK = (INK, COAL, SLATE, STEEL, ASH), (DEEP, TEAL, CYAN, CYAN, SKY), (UMBER, BRASS, GOLD, SUN, PALE), (STEEL, SAND, CREAM, CREAM, WHITE)
LIT = (TEAL, CYAN, SKY, WHITE, WHITE)
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.48, -.64, .6))
WAYS = {'R': 0, 'DR': 45, 'D': 90, 'UR': -45, 'U': -90}
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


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


def jag(c, x0, y0, x1, y1, r, rng, tones=(TEAL, CYAN, WHITE), n=5, wild=.2, taper=False, fork=False):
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
        jag(c, x, y, x + math.cos(b) * long * .4, y + math.sin(b) * long * .4, r * .6, rng, tones, 3, wild, True)


def paw_print(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    x, y = (XX - OX) / 1.5, (YY - OY) / .6 / 1.5
    f, s = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
    side = np.abs(s)
    # How far inside the print: the pad with three lobes, four toes, four claws.
    pad = 1 - np.hypot((f + 10) / 11.5, s / 13)
    pad = np.maximum(pad, 1 - np.hypot((f + 16) / 8, (side - 10) / 8.5))
    toes = np.maximum(1 - np.hypot((f - 17) / 9, (side - 7.6) / 5.6), 1 - np.hypot((f - 5) / 8.5, (side - 21.5) / 5.6))
    claw = np.maximum(1 - (np.abs(f - 32) / 6 + np.abs(side - 8.6) / 2.8), 1 - (np.abs(f - 18.5) / 6 + np.abs(side - 24) / 2.8))
    deep = np.maximum(np.maximum(pad, toes), claw)
    glow = ((WHITE, WHITE, WHITE, SKY), (TEAL, CYAN, SKY, WHITE), (TEAL, CYAN, CYAN, SKY), (DEEP, TEAL, TEAL, CYAN), (DEEP, DEEP, TEAL, TEAL))[i]
    halo = np.zeros_like(x, bool)
    halo |= deep > 0
    for _ in range(2 if i < 3 else 1):
        halo = grown(halo)
    c.put(halo, SKY if i == 0 else DEEP if i > 2 else TEAL)
    c.ink(INK)
    for lim, tone in zip((0, .14, .42, .68), glow):
        c.put(deep > lim, tone)
    c.put((claw > 0) & (deep > 0), PALE if i == 0 else GOLD if i < 3 else BRASS)
    c.put(claw > .4, SUN if i < 3 else GOLD)
    if i in (1, 2):  # a crackle round it
        rng = random.Random(i + 3)
        for k in range(3):
            b = k * 2.1 + i
            jag(c, OX + math.cos(b) * 30, OY + math.sin(b) * 18, OX + math.cos(b + .5) * 46, OY + math.sin(b + .5) * 28, 2, rng, (CYAN, SKY, WHITE), 3, .3)
        c.ink(INK)
    if i == 4:
        c.on &= shards(.45, 14, 3)
        c.ink(INK)
    return c


def bolt(i, seed):
    c, a = Canvas(), math.radians(i * 15)
    x, y = math.cos(a) * 35, math.sin(a) * 35
    jag(c, OX - x, OY - y, OX + x, OY + y, 5.4, random.Random(seed), (TEAL, CYAN, WHITE) if seed == 4 else (BRASS, SUN, WHITE), 4, .2)
    c.ink(INK)
    return c


PITCH = (0, 0, 0, 0, 0, -20, 34, 64, 84, 84, 84, 84)


def marks(q):
    """Lightning in the fur of its back; q: to the side, to the toes, to the pads."""
    s, f, n = q
    line = np.abs(np.abs(s) - .42 - .16 * np.sign(np.sin(f * 7.5)) * (np.abs((f * 7.5 / math.pi) % 1 - .5) * 2 - .5))
    yield (n < -.05) & (line < .1) & (np.abs(f) < .74), PAD


def paw(i):
    s, rng = Scene(-1), random.Random(i)
    p, sunk, hot = math.radians(PITCH[i]), (128, 58, 0)[i] if i < 3 else 0, i in (4, 5, 6, 7)
    F, N, X = np.array((0, math.cos(p), math.sin(p))), np.array((0, -math.sin(p), math.cos(p))), np.array((1.0, 0, 0))
    lift = np.array((0, 26 * max(0, math.sin(p)), 0)) - F * sunk
    at = lambda x, f, n: X * x + F * f + N * n + lift
    egg = lambda x, f, n: np.array((X * x, F * f, N * n))
    pads = LIT if hot else PAD
    flat = i > 7
    # The arm: fur over it in tufts, a band of gold with a cyan stone.
    s.egg(at(0, 26, 0), egg(38, 52, 30), FUR, 1, marks)
    for ring, (f, r, n) in enumerate(((10, 36, 11), (38, 38, 12))):
        for k in range(n):
            a = (k + .5 * ring) / n * math.tau
            o = X * math.cos(a) + N * math.sin(a) * .8
            s.spike(at(0, f, 0) + o * r * .84, F * .9 + o * .5, 34, 12, 20 + ring * 20 + k, FUR if k % 4 else PAD, bend=F * 8)
    for k in range(40):
        a = k / 40 * math.tau
        s.egg(at(math.cos(a) * 41, 66, math.sin(a) * 31), np.eye(3) * 8, CLAW, 60)
    for n in (-1, 1):
        s.egg(at(0, 66, n * 35), egg(12, 13, 9), CLAW, 61)
        s.egg(at(0, 66, n * 39), egg(8, 9, 8), pads, 62)
    # The paw.
    s.egg(at(0, 112, 0), egg(58, 46, 29), FUR, 2, marks)
    for b in (-1, 1):
        for k in range(3):
            s.spike(at(b * 46, 84 + k * 14, -4), X * b * .9 + F * (-.5 + k * .3), 30, 13, 63 + k + (b > 0) * 3, FUR)
    toes = ((-57, 136, -.42), (-21, 157, -.13), (21, 157, .13), (57, 136, .42))
    for k, (x, f, turn) in enumerate(toes):
        x *= 1.1 if flat else 1
        d = unit(F * math.cos(turn) + X * math.sin(turn))
        g = np.array((np.cross(d, N) * 22, d * 31, N * 24))
        s.egg(at(x, f, 0), g, SOCK, 3 + k)
        s.egg(at(x, f, 0) - d * 13 - N * 1, g * 1.05, FUR, 3 + k)
        s.egg(at(x, f, 17) + d * 2, np.array((np.cross(d, N) * 14, d * 18, N * 12)), pads, 10 + k)
        s.spike(at(x, f, 5) + d * 24, d + N * .15, 46, 11, 14 + k, CLAW, bend=N * 20, fat=.72)
    s.egg(at(0, 112, 20), egg(27, 22, 15), pads, 18)
    for x in (-21, 0, 21):
        s.egg(at(x, 99 if x else 104, 20), egg(15, 15, 14), pads, 18)
    c = s.canvas()
    # The current round it.
    if 2 <= i < 9:
        rng, d = random.Random(i * 7), Canvas()
        flat2 = lambda v: (OX + v[0], OY + (VIEW @ v)[1])
        for k in range(5 if i < 5 else 7):
            b = rng.choice((-1, 1))
            f0 = rng.uniform(20, 120)
            jag(d, *flat2(at(b * rng.uniform(44, 62), f0, 14)), *flat2(at(b * rng.uniform(62, 96), f0 + rng.uniform(16, 50), 14)), 3.6, rng, (TEAL, CYAN, WHITE) if k % 3 else (BRASS, SUN, WHITE), 4, .26, True)
        c.put(grown(d.on), INK)
        c.put(d.on, INK)
        c.rgb[d.on] = d.rgb[d.on]
    if i < 9:  # broken floor at its foot, with light in the cracks
        for k in range(11):
            u = (k / 10 - .5) * 2
            x, y, up = OX + u * (66 if i else 78), OY + 14 * (1 - u * u) + 2, (13, 24, 17)[k % 3]
            c.poly([(x - 11, y + 7), (x - 3 + u * 8, y - up), (x + 11, y + 6)], COAL)
            c.poly([(x - 11, y + 7), (x - 3 + u * 8, y - up), (x - 1, y + 6)], STEEL)
            c.poly([(x + 2, y + 8), (x + 5, y - up * .4), (x + 9, y + 7)], CYAN)
        c.ink(INK)
    if i > 8:
        c.on &= shards((i - 8) * .26, 32, 7)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(5)
    r = (58, 96, 108, 116, 122, 127, 130)[i]
    for k in range(14):
        a = k / 14 * math.tau + rng.uniform(-.08, .08)
        r0, r1 = r * (.05 if i < 2 else .4 + .08 * i), r * rng.uniform(.9, 1.3) * (1.12 if k % 7 == 0 else 1)
        jag(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .86, OX + math.cos(a) * r1, OY + math.sin(a) * r1 * .86, (11, 12, 10, 7.6, 5.6, 4, 2.6)[i], rng, (TEAL, CYAN, WHITE) if k % 3 else (BRASS, GOLD, PALE), 5, .13, True, i < 5)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jags = .74 + .26 * np.abs((a / math.tau * 11 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.78, CYAN), (.62, SKY), (.44, WHITE)):
            c.put(d < r * share * jags, tone)
    c.ink(INK)
    return c


def spark(i):
    c, rng = Canvas(), random.Random(i + 2)
    a, r = i * 1.1 + .4, (17, 15, 12, 8)[i]
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, (4.2, 3.6, 3, 2.2)[i], rng, (TEAL, CYAN, WHITE) if i % 2 == 0 else (BRASS, SUN, WHITE), 3, .3)
    c.ink(INK)
    return c


def main():
    counts = {'paw': (paw, 12), 'burst': (burst, 7), 'spark': (spark, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('thunder-paw', {**{f'print-{way}': [(paw_print, way, i) for i in range(5)] for way in WAYS}, 'bolt': [(bolt, i, seed) for seed in (4, 9) for i in range(12)], **clips})


if __name__ == '__main__':
    main()
