"""Bakes the roar of the sun-flame lion's special (MA62, move 286) into the pixel part pack `sun-roar`.

    python scripts/vfx/specials/bake_sun_roar.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  sun               its mane as a sun as big as a house, with a golden lion's mask in the middle: lights up (3), burns and
                    turns (3), roars (2), blows away (5); 13
  ring-ANGLE        a ring of sun fire in flight, its locks blown back, for each 15 degrees from -90 (away from the viewer)
                    to 90 (2 each)
  crown             the same ring from the front, round the foe: turns (3), breaks into locks (3); 6
  burst             the blow: long locks of fire (7), a hole in the middle from the third on
  lock, ember       single flames (5) and sparks (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, WINE, BLOOD, RED = rgb('2c0a10', '6c1216', 'b01e18', 'e23c1a')
ORANGE, AMBER, YELLOW, PALE, WHITE = rgb('f8701e', 'fda42a', 'ffd842', 'fff09a', 'fffde8')
BRONZE, GOLD, BRASS = rgb('8a5210', 'd8961c', 'f6c43a')
SHADE, IVORY = rgb('dcb4a0', 'fff2e4')


def lock(c, x, y, a, long, wide, curl, tones, twin=True):
    """One lock of a mane: a thick flame with a smaller one that leaves it to the side."""
    if long < 4:
        return
    if twin:
        tongue(c, x, y, a + math.copysign(0.34, curl), long * 0.68, wide * 0.72, curl * 0.9, tones[:-1])
    tongue(c, x, y, a, long, wide, curl, tones)


def mane(c, rows, spin, flat=1.0, luck=2):
    """Rows of locks round the middle, all blown the same way; the outer rows lie under the inner ones."""
    rng = random.Random(luck)
    for count, r0, long, wide, curl, tones in rows:
        shift = rng.random()
        for k in range(count):
            a = (k + shift) / count * math.tau + spin
            q = 1 if k % 2 else 0.8
            lock(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * flat, a, long * q, wide, curl, tones)


HOT = (BLOOD, RED, ORANGE), (RED, ORANGE, AMBER), (ORANGE, AMBER, YELLOW), (AMBER, YELLOW, PALE)


def face(c, g, gape, hot):
    """The lion of the sun: a golden mask with curled horns, a white muzzle and a mouth full of light."""
    P = lambda *pts: [(OX + x * g, OY + y * g) for x, y in pts]
    both = lambda tone, dark, *pts: (c.poly(P(*pts), tone), c.poly(P(*((-x, y) for x, y in pts)), dark))
    def dot(x, y, r, *tones, flat=1.0):
        disc(c, OX + x * g, OY + y * g, r * g, tones, flat)
    for s in (-1, 1):  # ears
        dot(s * 40, -45, 17, (1, INK), (0.86, BRASS if s < 0 else GOLD), (0.56, WINE), (0.42, RED))
    jaw = 40 + gape
    if gape > 4:  # the lower jaw, the mouth and the light in it
        c.poly(P((-31, 20), (31, 20), (27, jaw + 6), (14, jaw + 17), (-14, jaw + 17), (-27, jaw + 6)), INK)
        c.poly(P((-28, 20), (28, 20), (24, jaw + 5), (12, jaw + 14), (-12, jaw + 14), (-24, jaw + 5)), SHADE)
        c.poly(P((-26, 20), (4, 20), (2, jaw + 13), (-12, jaw + 13), (-22, jaw + 5)), IVORY)
        c.poly(P((-23, 20), (23, 20), (20, jaw), (10, jaw + 7), (-10, jaw + 7), (-20, jaw)), INK)
        for q, tone in ((0.9, WINE), (0.76, RED), (0.6, AMBER), (0.42, PALE), (0.24, WHITE)):
            if hot or q > 0.7:
                c.dot(OX, OY + (jaw + 26) / 2 * g, 60, lambda X, Y: np.hypot((X - OX) / (22 * q * g), (Y - OY - (jaw + 26) / 2 * g) / ((jaw - 14) / 2 * q * g)) < 1, tone)
        for s in (-1, 1):
            c.poly(P((s * 18, jaw + 4), (s * 9, jaw + 7), (s * 13, jaw - 9)), WHITE)
    else:
        c.poly(P((-24, 24), (24, 24), (14, 50), (-14, 50)), INK)
        c.poly(P((-20, 24), (20, 24), (11, 47), (-11, 47)), SHADE)
        c.poly(P((-18, 24), (2, 24), (0, 46), (-10, 46)), IVORY)
    # The head: dark edge, gold, light on the left half.
    c.poly(P((0, -56), (30, -51), (49, -30), (53, -4), (44, 20), (30, 34), (0, 30), (-30, 34), (-44, 20), (-53, -4), (-49, -30), (-30, -51)), INK)
    both(GOLD, BRONZE, (0, -53), (-29, -48), (-46, -29), (-50, -4), (-42, 18), (-29, 31), (0, 28))
    both(BRASS, GOLD, (0, -53), (-28, -47), (-42, -28), (-44, -6), (-30, 6), (0, 10))
    both(IVORY, SHADE, (-47, 2), (-24, 6), (-16, 24), (-30, 30), (-41, 17))
    # Brows, a crest, and the ridge of its nose.
    both(YELLOW, BRASS, (0, -20), (-14, -24), (-40, -33), (-30, -14), (-9, -7))
    both(PALE, YELLOW, (0, -62), (-11, -44), (-8, -24), (0, -12))
    both(PALE, YELLOW, (0, -14), (-8, -10), (-13, 14), (0, 16))
    both(INK, INK, (-10, -8), (-36, -20), (-39, -8), (-28, 2), (-13, 2))
    both(WHITE if hot else YELLOW, PALE if hot else AMBER, (-14, -4), (-33, -14), (-34, -8), (-26, -1), (-15, -1))
    if not hot:
        both(WINE, WINE, (-20, -7), (-25, -9), (-24, -1), (-20, -1))
    # The muzzle.
    dot(16, 23, 18, (1, INK), (0.86, SHADE), flat=0.8)
    dot(-16, 23, 18, (1, INK), (0.86, SHADE), flat=0.8)
    dot(-17, 21, 14, (1, IVORY), flat=0.8)
    dot(14, 21, 11, (1, IVORY), flat=0.8)
    c.poly(P((-14, 8), (14, 8), (5, 20), (0, 23), (-5, 20)), INK)
    c.poly(P((-10, 10), (4, 10), (0, 18)), BLOOD)
    c.poly(P((-1, 22), (1, 22), (1, 34), (-1, 34)), INK)
    for s in (-1, 1):
        for n in range(3):
            dot(s * (13 + 5 * n), 25 + (n % 2) * 4, 1.6, (1, BRONZE))
        c.poly(P((s * 21, 32), (s * 10, 34), (s * 14, 50 if gape > 4 else 44)), INK)
        c.poly(P((s * 19, 32), (s * 11, 34), (s * 14.5, 47 if gape > 4 else 41)), WHITE)
    # Curled horns at its temples.
    for s in (-1, 1):
        x, y = s * 51, -20
        dot(x, y, 19, (1, INK), (0.88, BRONZE))
        dot(x - 1.4, y - 1.4, 15.4, (1, BRASS if s < 0 else GOLD))
        dot(x + s, y + 1, 9.6, (1, INK), (0.76, BRONZE))
        dot(x + s * 2, y + 2, 5.4, (1, YELLOW if s < 0 else BRASS), (0.5, INK))
        for k in range(5):
            a = k * 1.15 + 0.5
            near_line(c, OX + (x + math.cos(a) * 11) * g, OY + (y + math.sin(a) * 11) * g, OX + (x + math.cos(a + 0.12) * 15) * g, OY + (y + math.sin(a + 0.12) * 15) * g, 0.8, BRONZE)


def sun(i):
    c = Canvas()
    if i > 7:  # blown away: the locks fly outwards and get thin
        k = i - 8
        out, thin = (0, 16, 32, 46, 58)[k], (0.96, 0.8, 0.6, 0.4, 0.22)[k]
        mane(c, ((15, 88 + out, 44 * thin, 17 * thin, 16, HOT[0]), (13, 66 + out, 42 * thin, 17 * thin, 14, HOT[1]), (11, 48 + out * 0.9, 36 * thin, 15 * thin, 10, HOT[2])), 0.06 * i)
        c.ink(INK)
        if k < 3:  # the mask goes to pieces
            m = Canvas()
            face(m, 1.24, 30, True)
            m.on &= shards((0.16, 0.42, 0.66)[k], 24, 5)
            m.ink(INK)
            c.put(m.on, m.rgb[m.on])
        return c
    g = (0.42, 0.7, 0.94, 1, 1, 1, 1.06, 1.1)[i]
    spin = i * math.tau / 45 if i < 6 else 0.05 * i
    lick = 5 * math.sin(i * 2.1)
    disc(c, OX, OY, 94 * g, ((1, BLOOD),))
    mane(c, ((15, 84 * g, (58 + lick) * g, 21 * g, 22 * g, HOT[0]), (15, 66 * g, (54 - lick) * g, 20 * g, 20 * g, HOT[1]), (13, 50 * g, 46 * g, 18 * g, 16 * g, HOT[2] if i < 6 else HOT[3])), spin)
    disc(c, OX, OY, 58 * g, ((1, ORANGE),))
    mane(c, ((16, 46 * g, 30 * g, 11 * g, 7 * g, HOT[3]),), -spin)
    c.ink(INK)
    face(c, 1.24 * g, 0 if i < 6 else (20, 30)[i - 6], i > 5)
    return c


def ring(i, angle):
    """Seen aslant: across its way it is full size, along it narrow. Far half first, then the near one."""
    c = Canvas()
    a = math.radians(angle)
    ux, uy = math.cos(a), math.sin(a)
    r, thin, n = 74, 0.44, 18
    def spot(t, q=1.0):
        s, d = math.cos(t) * r * q, math.sin(t) * r * thin * q
        return OX - uy * s + ux * d, OY + ux * s + uy * d
    for half in (-1, 1):
        for k in range(n):
            t = (k + 0.5 * (i % 2)) / n * math.tau
            if (math.sin(t) >= 0) != (half > 0):
                continue
            x, y = spot(t)
            ex, ey = (x - OX) / r * 0.72 - ux * 0.95, (y - OY) / r * 0.72 - uy * 0.95
            lock(c, x, y, math.atan2(ey, ex), (58 if (k + i) % 2 else 46), 15, 13 * (1 if math.cos(t) > 0 else -1), HOT[0 if half < 0 else 1])
        # The ring itself, a band of light, thicker where it is near.
        for w, tone in ((11, RED), (8.6, ORANGE), (6.4, AMBER), (4, YELLOW), (1.8, WHITE)):
            for k in range(40):
                t0, t1 = half * k / 40 * math.pi, half * (k + 1) / 40 * math.pi
                near_line(c, *spot(t0), *spot(t1), w * (0.74 + (0.3 if half > 0 else -0.14) * abs(math.sin(t0))), tone)
        if half < 0:
            c.ink(INK)
    c.ink(INK)
    return c


def crown(i):
    c = Canvas()
    k = max(0, i - 2)
    spin, out, thin = i * math.tau / 18 / 3 if i < 3 else 0.12 * i, (0, 9, 20, 30)[k], (1, 0.8, 0.52, 0.28)[k]
    if not k:
        for r, tone in ((90, RED), (87, ORANGE)):
            band = np.abs(np.hypot(XX - OX, YY - OY) - r + 6)
            c.put(band < 11, tone)
    mane(c, ((18, 86 + out, 42 * thin, 16 * thin, 17, HOT[0]), (18, 78 + out, 34 * thin, 13 * thin, 13, HOT[1] if k else HOT[2])), spin)
    if not k:
        far = np.hypot(XX - OX, YY - OY) + 1.6 * np.sin(np.arctan2(YY - OY, XX - OX) * 18 - i * 2)
        for w, tone in ((7, AMBER), (5, YELLOW), (2.4, WHITE)):
            c.put(np.abs(far - 81) < w, tone)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (44, 76, 92, 104, 114, 122, 128)[i]
    thin = (1, 1, 1, 0.86, 0.66, 0.44, 0.24)[i]
    for row, count in ((0, 15), (1, 13)):
        for k in range(count):
            a = (k + row * 0.5) / count * math.tau + rng.uniform(-0.08, 0.08)
            start = r * (0.12 if i < 2 else 0.56 + 0.05 * i - 0.06 * row)
            lock(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.92, a, (r * (1.08 if k % 2 else 0.86) - start * 0.5) * (1 if i < 3 else 0.86 * thin), (22 - 3 * row) * thin, 16 * thin, HOT[(1 if i < 4 else 0) + row], twin=i < 5)
    if i < 2:
        mane(c, ((14, r * 0.3, r * 0.5, 14, 9, HOT[3]),), 0.2)
        disc(c, OX, OY, r * 0.52, ((1, YELLOW), (0.8, PALE), (0.6, WHITE)))
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    q = (0.7, 1, 0.92, 0.66, 0.36)[i]
    lock(c, OX, OY + 12 * q, -math.pi / 2 + 0.1 * (i % 2 * 2 - 1), 34 * q, 11 * q, 9 * (1 if i % 2 else -1), HOT[2 if i < 2 else 1 if i < 4 else 0])
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6.4, 5.2, 3.8, 2.4)[i]
    for share, tone in ((1, ORANGE), (0.72, YELLOW), (0.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {'sun': [(sun, i) for i in range(13)]}
    clips |= {f'ring-{angle}': [(ring, i, angle) for i in range(2)] for angle in ANGLES}
    clips |= {name: [(maker, i) for i in range(n)] for name, (maker, n) in {'crown': (crown, 6), 'burst': (burst, 7), 'lock': (flame, 5), 'ember': (ember, 4)}.items()}
    bake('sun-roar', clips)


if __name__ == '__main__':
    main()
