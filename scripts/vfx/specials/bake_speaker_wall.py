"""Bakes the loudspeaker boxes and the sound of the purple ape's special (AW05, move 328) into the pixel part pack `speaker-wall`.

    python scripts/vfx/specials/bake_speaker_wall.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  one-<way>, two-<way>    a square box with a golden rim, with one large cone or with two and a horn, 60 units wide; the pivot is
                    the middle of its foot. D from the front, R half from the side: still (1), cone in (1), out (1), out and lit (1),
                    to pieces (3); 7 each
  back              the same box half from behind: still (1), it jumps (1), to pieces (3); 5
  crest-<way>       the golden brow on top of the wall: still (1), lit (1), to pieces (2); 4 each (D, R, UR)
  wave-<heading>    a row of sound on the floor, bars that dance along an arc: U, UR, R, DR, D (4 each)
  burst             the blow: bars of sound thrown out, hollow (7)
  note              sparks of sound (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb

INK, NIGHT, PLUM, GRAPE, MAUVE, LILAC = rgb('140a18', '2a1830', '40264a', '5a3866', '84589a', 'b48cc4')
WINE, MAGENTA, HOT, ROSE, WHITE = rgb('78105c', 'c010a0', 'fc20d8', 'ff8cec', 'fff0fc')
UMBER, BRONZE, OCHRE, GOLD, YOLK = rgb('4a2410', '9a5a18', 'd89030', 'fcc044', 'ffe894')
SIDE, DEEP = 60, 40
WAYS = {'D': 90, 'R': 42, 'UR': -42}


class Box:
    """A box seen along its way: faces, and round things on its front, all through one projection."""
    def __init__(self, way):
        a = math.radians(WAYS[way])
        self.a, self.s = (math.cos(a), math.sin(a)), (math.sin(a), -math.cos(a))  # its front, and across it (x, z)

    def at(self, s, h, out=0.0):
        """`s` across (-1 to 1), `h` up (0 to 1), `out` units before the front."""
        x = self.s[0] * s * SIDE / 2 + self.a[0] * (out + DEEP / 2)
        z = self.s[1] * s * SIDE / 2 + self.a[1] * (out + DEEP / 2)
        return OX + x, OY - h * SIDE * 0.94 + z * 0.6

    def face(self, c, s0, h0, s1, h1, tone, out=0.0):
        c.poly([self.at(s0, h0, out), self.at(s1, h0, out), self.at(s1, h1, out), self.at(s0, h1, out)], tone)

    def ring(self, c, s, h, r, tone, out=0.0):
        """A disc of `r` units on the front."""
        n = 36
        c.poly([self.at(s + math.cos(k / n * math.tau) * r / (SIDE / 2), h + math.sin(k / n * math.tau) * r / (SIDE * 0.94), out) for k in range(n)], tone)


def shell(c, b, dark=False):
    for g in (0.05,):
        for s in (-1, 1):
            c.poly([b.at(s, 0), b.at(s, 1), b.at(s, 1, -DEEP), b.at(s, 0, -DEEP)], NIGHT if s * b.s[1] < 0 and s * b.s[0] > 0 else PLUM)
        c.poly([b.at(-1, 1), b.at(1, 1), b.at(1, 1, -DEEP), b.at(-1, 1, -DEEP)], MAUVE)
        c.poly([b.at(-.86, 1, -5), b.at(.86, 1, -5), b.at(.86, 1, 5 - DEEP), b.at(-.86, 1, 5 - DEEP)], GRAPE)


def cone(c, b, s, h, r, push, lit):
    """A loudspeaker: golden ring with a light on it, rubber edge, a skin that goes in or comes out, a cap."""
    b.ring(c, s, h, r + 2, INK)
    b.ring(c, s, h, r, BRONZE, 1)
    b.ring(c, s, h, r - 1.4, GOLD, 2)
    b.ring(c, s, h, r - 4.4, INK, 1)
    b.ring(c, s, h, r - 5.6, WINE if not lit else HOT, 1 + push * 0.2)
    skin = (NIGHT, WINE, MAGENTA) if not lit else (MAGENTA, HOT, ROSE)
    for k, (share, tone) in enumerate(((0.72, skin[0]), (0.6, skin[1]), (0.46, skin[2]))):
        b.ring(c, s, h, r * share, tone, push * (0.4 + 0.3 * k) - (3 if push <= 0 else 0) * (k + 1))
    out = push * 1.25 - (4 if push <= 0 else 0)
    b.ring(c, s, h, r * 0.33, INK, out)
    b.ring(c, s, h, r * 0.28, GOLD if not lit else WHITE, out + 1)
    b.ring(c, s - 0.04, h + 0.03, r * 0.13, YOLK if not lit else WHITE, out + 2)


def box(kind, way, i):
    c, b = Canvas(), Box(way)
    push, lit = (0, -4, 9, 13, 0, 0, 0)[i], i == 3
    shell(c, b)
    front = Canvas()
    b.face(front, -1, 0, 1, 1, GRAPE)
    c.put(grown(front.on) & c.on, INK)
    b.face(c, -1, 0, 1, 1, BRONZE)
    b.face(c, -0.97, 0.05, 0.93, 0.99, GOLD)
    b.face(c, -0.9, 0.05, 0.9, 0.95, INK)
    b.face(c, -0.86, 0.07, 0.86, 0.93, PLUM)
    b.face(c, -0.86, 0.5, 0.86, 0.93, GRAPE)
    if kind == 'one':
        cone(c, b, 0, 0.5, 25, push, lit)
    else:
        cone(c, b, -0.4, 0.31, 14.5, push * 0.7, lit)
        cone(c, b, 0.4, 0.31, 14.5, push * 0.7, lit)
        for grow, tone in ((0.05, INK), (0.02, GOLD), (-0.03, WINE if not lit else HOT), (-0.09, NIGHT if not lit else WHITE)):  # a flat horn above
            c.poly([b.at(-.66 - grow, .62 - grow, 2), b.at(.66 + grow, .62 - grow, 2), b.at(.5 + grow, .87 + grow, 2), b.at(-.5 - grow, .87 + grow, 2)], tone)
    for s in (-1, 1):  # golden corners with claws like its bracelets
        for h in (0, 1):
            e = -1 if h else 1
            c.poly([b.at(s, h, 2), b.at(s * 0.55, h, 2), b.at(s * 0.8, h + e * 0.1, 2), b.at(s * 0.84, h + e * 0.24, 2)], INK)
            c.poly([b.at(s, h, 2), b.at(s * 0.62, h, 2), b.at(s * 0.86, h + e * 0.08, 2), b.at(s * 0.9, h + e * 0.2, 2)], YOLK if s < 0 else OCHRE)
    if i > 3:
        c.on &= shards((i - 3) * 0.24, 15, 4 + len(kind))
    c.ink(INK)
    return c


def back(i):
    c, b = Canvas(), Box('UR')
    # Seen from behind: the rear wall is nearest.
    b.face(c, -1, 0, 1, 1, PLUM)
    shell(c, b)
    r = -DEEP
    rear = Canvas()
    b.face(rear, -1, 0, 1, 1, GRAPE, r)
    c.put(grown(rear.on) & c.on, INK)
    b.face(c, -1, 0, 1, 1, BRONZE, r)
    b.face(c, -0.93, 0.05, 0.97, 0.99, GOLD, r)
    b.face(c, -0.9, 0.05, 0.9, 0.95, INK, r)
    b.face(c, -0.86, 0.07, 0.86, 0.93, PLUM, r)
    b.face(c, -0.86, 0.6, 0.86, 0.93, GRAPE, r)
    for k in range(4):  # slits with light behind them
        b.face(c, -0.6, 0.3 + k * 0.13, 0.6, 0.38 + k * 0.13, INK, r)
        b.face(c, -0.54, 0.315 + k * 0.13, 0.54, 0.365 + k * 0.13, WINE if i != 1 else HOT, r)
        if i == 1:
            b.face(c, -0.4, 0.33 + k * 0.13, 0.3, 0.355 + k * 0.13, WHITE, r)
    for s, tone in ((-0.3, OCHRE), (0.3, GOLD)):
        b.face(c, s - .1, 0.12, s + .1, 0.22, INK, r)
        b.face(c, s - .06, 0.135, s + .06, 0.205, tone, r)
    if i > 1:
        c.on &= shards((i - 1) * 0.24, 15, 9)
    c.ink(INK)
    return c


def crest(way, i):
    """The golden brow of the ape with its magenta mane behind it."""
    c, b = Canvas(), Box(way)
    lit, face = i == 1, way != 'UR'
    q = lambda s, h: b.at(s, h, -DEEP / 2)
    for k in range(9):
        a = (k - 4) / 4
        for grow, tone in ((0.09, INK), (0, WINE if not lit else MAGENTA), (-0.09, MAGENTA if not lit else HOT), (-0.17, HOT if not lit else ROSE)):
            root, tip = a * 1.25, a * 1.95
            tall = 1.28 - 0.7 * abs(a) ** 1.6
            c.poly([q(root - .27 - grow, 0), q(tip, tall + grow * 1.6), q(root + .27 + grow, 0)], tone)
    for side in (-1, 1):
        for grow, tone in ((0.07, INK), (0, BRONZE if side > 0 or not face else OCHRE), (-0.05, (GOLD if side > 0 else YOLK) if face else OCHRE)):
            c.poly([q(0, -0.02 - grow), q(side * 1.0, 0.24 - grow * .5), q(side * (1.62 + grow), 0.98 + grow * 2), q(side * 0.78, 0.55 + grow), q(side * 0.3, 0.42 + grow), q(0, 0.3 + grow)], tone)
        for grow, tone in ((0.06, INK), (0, MAGENTA if not lit else WHITE)) if face else ():  # angry eyes
            c.poly([q(side * (.3 - grow), .02 - grow), q(side * (.86 + grow * 1.5), .13), q(side * (.84 + grow * 1.5), .2 + grow), q(side * (.3 - grow), .12 + grow)], tone)
    for grow, tone in ((0.08, INK), (0, OCHRE), (-0.06, YOLK)):
        c.poly([q(-.2 - grow, .1), q(0, -.1 - grow), q(.2 + grow, .1), q(.13 + grow * .6, .5), q(0, .95 + grow * 2), q(-.13 - grow * .6, .5)], tone)
    if i > 1:
        c.on &= shards((i - 1) * 0.32, 15, 2)
    c.ink(INK)
    return c


def bar(c, x, y, h, w, tones):
    """An upright bar of light: dark edge, body, hot heart, bright head."""
    dark, body, heart, head = tones
    on = (np.abs(XX - x) < w) & (YY < y) & (YY > y - h)
    c.put((np.abs(XX - x) < w + 1.6) & (YY < y + 1.6) & (YY > y - h - 1.6), INK)
    c.put(on, dark)
    c.put(on & (YY < y - h * 0.18), body)
    c.put(on & (np.abs(XX - x + 1) < w * 0.45) & (YY < y - h * 0.3), heart)
    c.put(on & (YY < y - h + min(6, h * 0.3)), head)


def wave(turn, i):
    c, a, rows = Canvas(), math.radians(turn), []
    for back_, share in ((26, 0.55), (0, 1)):  # a low echo behind it
        n = 13
        for k in range(n):
            f = (k - (n - 1) / 2) / ((n - 1) / 2)
            fi = f * math.radians(62)
            along, across = math.cos(fi) * 88 - 88 - back_ + 20, math.sin(fi) * 88
            x, y = along * math.cos(a) - across * math.sin(a), (along * math.sin(a) + across * math.cos(a)) * 0.6
            h = (13 + 40 * abs(math.sin(k * 1.9 + i * 1.57 + (1 if back_ else 0))) * (1 - 0.6 * f * f)) * share + 6 * (1 - f * f)
            rows.append((y, x, h, back_))
    for y, x, h, back_ in sorted(rows):
        bar(c, OX + x, OY + y, h, 4.6 if not back_ else 3.6, (WINE, MAGENTA, HOT, ROSE) if back_ else (MAGENTA, HOT, ROSE, WHITE if h > 26 else YOLK))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(3)
    r = (50, 80, 88, 97, 106, 113, 119)[i]
    n = 26
    for k in range(n):
        a = k / n * math.tau
        long = r * (0.4 + 0.5 * abs(math.sin(k * 1.9 + i * 0.9))) * (1 if i < 4 else 0.62)
        start, w = r * (0.3 if i < 2 else 0.52 + 0.06 * i), (8, 9, 7.4, 6.2, 4.8, 3.6, 2.4)[i]
        ux, uy = math.cos(a), math.sin(a)
        p = lambda q, s: (OX + ux * q - uy * s, OY + (uy * q + ux * s) * 0.92)
        gold = k % 4 == 0
        for grow, tone in ((1.8, INK), (0, BRONZE if gold else MAGENTA), (-w * 0.35, GOLD if gold else HOT), (-w * 0.68, WHITE)):
            c.poly([p(start - grow, -w - grow), p(start + long + grow, -w - grow), p(start + long + grow, w + grow), p(start - grow, w + grow)], tone)
    if i < 2:
        q = np.hypot(XX - OX, (YY - OY) / 0.92)
        for share, tone in ((0.8, MAGENTA), (0.68, HOT), (0.54, ROSE), (0.38, WHITE)):
            c.put(q < r * share, tone)
    c.ink(INK)
    return c


def note(i):
    c, r = Canvas(), (7, 5.6, 4.2, 2.8)[i]
    q = np.maximum(np.abs(XX - OX), np.abs(YY - OY) * 0.7)
    for share, tone in ((1, MAGENTA), (0.68, HOT if i else ROSE), (0.34, WHITE)):
        c.put(q < r * share, tone)
    c.ink(INK)
    return c


def main():
    clips = {f'{kind}-{way}': [(box, kind, way, i) for i in range(7)] for kind in ('one', 'two') for way in ('D', 'R')}
    clips['back'] = [(back, i) for i in range(5)]
    clips |= {f'crest-{way}': [(crest, way, i) for i in range(4)] for way in WAYS}
    clips |= {f'wave-{name}': [(wave, turn, i) for i in range(4)] for name, turn in (('U', -90), ('UR', -45), ('R', 0), ('DR', 45), ('D', 90))}
    clips['burst'], clips['note'] = [(burst, i) for i in range(7)], [(note, i) for i in range(4)]
    bake('speaker-wall', clips)


if __name__ == '__main__':
    main()
