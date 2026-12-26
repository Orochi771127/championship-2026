"""Bakes the fan of leaves of the jade-crown dragon's special (GR24, move 103) into the pixel part pack `leaf-fan`.

    python scripts/vfx/specials/bake_leaf_fan.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  fan               a fan of its own crown leaves on a golden handle: opens (4), is drawn back (1), swings forward (2),
                    stays low or half way (2), goes to pieces from there (3 and 3); 15
  stream            a stretch of green fire at every angle on the screen (3 for each of 13, from straight up to straight down)
  wash              the blow: green fire that tears open, hollow (7)
  blade             a leaf with an edge, turning (6)
  ember             sparks (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, disc, ease, grown, near_line, rgb, tongue

INK, DEEP, PINE, LEAF, JADE = rgb('08201c', '0c3a2a', '12583a', '18a052', '4fd27a')
MINT, PALE, WHITE = rgb('a4f5a6', 'dcffc8', 'fbfff0')
BROWN, BRONZE, GOLD, HONEY, SHINE = rgb('5c3c12', 'a06c20', 'dca438', 'f8cf60', 'fff2b4')


def stamp(c, s, ink=INK):
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def leaf(c, x, y, a, long, wide, curl=0.0, tones=(DEEP, PINE, LEAF, JADE, MINT)):
    """One leaf of the crown: dark at its root, light at its tip, lit on its upper left half, with a rib and veins."""
    s = Canvas()
    ux, uy = math.cos(a), math.sin(a)
    k = ((XX - x) * ux + (YY - y) * uy) / long
    q = np.clip(k, 0, 1)
    across = -(XX - x) * uy + (YY - y) * ux - curl * q * q
    half = wide * np.sin(q ** 0.86 * math.pi) ** 0.72 * (1 + 0.05 * np.sin(q * 34))
    on = (k > 0) & (k < 1) & (np.abs(across) < half)
    side = across * (1 if uy * -0.6 + ux * 0.8 < 0 else -1)  # above 0: the half that has the light
    light = 0.06 + 0.62 * q + 0.2 * np.where(side > 0, 1, -0.7) + 0.1 * np.clip(side / wide, -1, 1)
    for cut, tone in zip((-9, 0.16, 0.42, 0.66, 0.86), tones):
        s.put(on & (light > cut), tone)
    vein = (np.mod(k * long - np.abs(across) * 0.9, 17) < 1.7) & (np.abs(across) < half * 0.82) & (q > 0.16) & (q < 0.9)
    s.put(on & vein & (side <= 0), tones[0])
    s.put(on & vein & (side > 0), tones[2])
    s.put(on & (half - np.abs(across) < 2.2) & (side > 0) & (q > 0.25), PALE if tones[4] is MINT else tones[4])
    s.put(on & (np.abs(across) < 2.6 * (1 - q) + 0.7), GOLD)
    s.put(on & (np.abs(across + 0.9 * np.sign(across + 0.01)) < 1.3 * (1 - q)) & (side > 0), SHINE)
    stamp(c, s)


def fan(i):
    c = Canvas()
    open_ = (0.05, 0.36, 0.76)[i] if i < 3 else 1
    tilt = math.radians((0, 0, 0, 0, -24, 26, 58, 74, 36, 74, 74, 74, 36, 36, 36)[i])
    lag = (0, 0, 0, 0, 10, -26, -20, 12, 10, 4, 4, 4, 4, 4, 4)[i]
    at = lambda r, a: (OX + math.cos(a) * r, OY + math.sin(a) * r)
    up = -math.pi / 2 + tilt
    n, spread = 9, math.radians(80) * open_
    if i in (5, 6):  # the air it drives before it: blades of light along its edge
        for r, wide, tone in ((196, 11, JADE), (176, 15, MINT), (150, 9, WHITE)):
            d = np.hypot(XX - OX, YY - OY)
            a = np.arctan2(YY - OY, XX - OX) - (up - math.radians(58 if i == 5 else 78))
            t = np.clip(a / math.radians(66), 0, 1)
            c.put((a > 0) & (a < math.radians(66)) & (np.abs(d - r) < wide * np.sin(t ** 1.7 * math.pi) * 0.8), tone)
        c.ink(DEEP)
    order = sorted(range(n), key=lambda k: -abs(k - (n - 1) / 2))
    for k in order:
        u = (k / (n - 1) - 0.5) * 2
        a = up + u * spread
        long = (172 - 24 * abs(u) ** 1.6) * (0.86 if i == 0 else 1)
        leaf(c, *at(34, a), a, long - 34, 25 if open_ > 0.3 else 15, lag)
    # A golden guard over the roots of the leaves, in scallops.
    s = Canvas()
    for k in order:
        u = (k / (n - 1) - 0.5) * 2
        a = up + u * spread * 0.98
        x, y = at(50, a)
        for share, tone in ((1, BRONZE), (0.84, GOLD), (0.56, HONEY)):
            disc(s, x - (1 - share) * 6, y - (1 - share) * 7, 17 * share, ((1, tone),))
    for k in order:
        a = up + (k / (n - 1) - 0.5) * 2 * spread * 0.98
        x, y = at(53, a)
        disc(s, x, y, 5.4, ((1, BROWN), (0.72, LEAF), (0.36, PALE)))
    stamp(c, s, INK)
    s = Canvas()
    s.poly([at(12, up - 1.5), *[at(46, up - spread + spread * 2 * k / 12) for k in range(13)], at(12, up + 1.5)], BRONZE)
    s.poly([at(10, up - 1.5), *[at(42, up - spread + spread * 2 * k / 12) for k in range(8)], at(6, up)], GOLD)
    for k in range(n + 1):
        near_line(s, *at(14, up), *at(42, up - spread + spread * 2 * k / n), 0.8, BROWN)
    stamp(c, s, INK)
    # The handle: gold, wound with green, a knob and two small leaves at its end.
    down = up + math.pi
    for s_ in (-1, 1):
        leaf(c, *at(88, down), down + s_ * 0.62, 40, 9, 0)
    s = Canvas()
    for r, d, tone in ((8.6, 0, BRONZE), (6.4, -1.3, GOLD), (2.6, -3, SHINE)):
        p, q = at(8, down), at(86, down)
        near_line(s, p[0] + d, p[1] + d * 0.5, q[0] + d, q[1] + d * 0.5, r, tone)
    for k in range(5):
        x, y = at(30 + k * 11, down)
        nx, ny = -math.sin(down), math.cos(down)
        near_line(s, x - nx * 8 - math.cos(down) * 3, y - ny * 8 - math.sin(down) * 3, x + nx * 8 + math.cos(down) * 3, y + ny * 8 + math.sin(down) * 3, 1.9, PINE)
    stamp(c, s, INK)
    for r, w, tones in ((90, 12, (BRONZE, GOLD, HONEY, SHINE)), (0, 24, (BRONZE, GOLD, HONEY, SHINE))):
        s = Canvas()
        x, y = at(r, down)
        for share, d, tone in zip((1, 0.86, 0.66, 0.3), (0, -0.07, -0.16, -0.4), tones):
            disc(s, x + d * w, y + d * w, w * share, ((1, tone),))
        stamp(c, s, INK)
    s = Canvas()
    for share, d, tone in ((1, 0, DEEP), (0.84, -0.05, LEAF), (0.6, -0.16, JADE), (0.26, -0.36, WHITE)):
        disc(s, OX + d * 14, OY + d * 14, 14 * share, ((1, tone),))
    stamp(c, s, BROWN)
    if i > 8:
        c.on &= shards(((i - 9) % 3 + 1) * 0.26, 26, 4)
    c.ink(INK)
    return c


def stream(angle, i):
    c, a = Canvas(), math.radians(angle)
    ux, uy = math.cos(a), math.sin(a)
    s, v = (XX - OX) * ux + (YY - OY) * uy, -(XX - OX) * uy + (YY - OY) * ux
    phase = i * math.tau / 3
    mid = lambda t: 7 * np.sin(t * 0.045 - phase)
    rng = random.Random(40 + i)
    for k in range(9):  # tongues that lick back along both edges
        side, t = (1 if k % 2 else -1), -34 + k * 12 + rng.uniform(-4, 4)
        px, py = t, float(mid(t)) + side * 13
        b = a + math.pi - side * rng.uniform(0.24, 0.5)
        tongue(c, OX + px * ux - py * uy, OY + px * uy + py * ux, b, rng.uniform(34, 52), 11, side * rng.uniform(4, 12), (LEAF, JADE, MINT))
    q = np.clip(np.abs(s) / 88, 0, 1)
    half = 30 * (1 - q ** 2.4) ** 0.7 * (1 + 0.2 * np.sin(s * 0.13 + phase * 2) + 0.12 * np.sin(s * 0.29 - phase))
    for share, back, tone in ((1, 0, LEAF), (0.8, 0, JADE), (0.58, 4, MINT), (0.32, 8, WHITE)):
        c.put(np.abs(v - mid(s) - 3 * np.sin(s * 0.1 + share * 6)) < half * share - (1 - share) * 2, tone)
    for k in range(4):  # dark strands in it: it flows
        t0 = -60 + k * 34 + i * 11
        for m in range(26):
            t = t0 + m
            w = float(mid(t)) + (9 if k % 2 else -10) + 3 * math.sin(t * 0.2)
            x, y = OX + t * ux - w * uy, OY + t * uy + w * ux
            c.dot(x, y, 2, lambda X, Y: np.hypot(X - x, Y - y) < 1.5 * math.sin(m / 25 * math.pi) + 0.3, LEAF if k % 2 else PALE)
    c.ink(DEEP)
    return c


def wash(i):
    c, rng = Canvas(), random.Random(17)
    r = (54, 86, 90, 98, 106, 113, 118)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.12, 0.12)
        start = r * (0.2 if i < 2 else 0.54 + 0.06 * i)
        if k % 4 == 1 and i < 6:
            leaf(c, OX + math.cos(a) * start * 0.94, OY + math.sin(a) * start * 0.82, a + 0.1, r * (1.02, 1.0, 0.9, 0.84, 0.7, 0.5)[i], (15, 17, 16, 14, 11, 7)[i], 8)
        else:
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.5, 0.84) * (1 if i < 5 else 0.6), (20, 21, 18, 15, 11, 8, 5)[i], 13 * (1 if k % 2 else -1), (LEAF, JADE, PALE) if i < 5 else (PINE, LEAF, JADE))
    if i < 2:
        for share, tone in ((1, JADE), (0.8, MINT), (0.56, WHITE)):
            spokes = [(k / 32 * math.tau, r * share * ((1.12 if k % 4 else 1.3) if k % 2 == 0 else 0.76)) for k in range(32)]
            c.poly([(OX + math.cos(a) * far, OY + math.sin(a) * far * 0.9) for a, far in spokes], tone)
    c.ink(INK)
    return c


def blade(i):
    c, a = Canvas(), i / 6 * math.tau + 0.4
    w = (11, 7, 11, 8, 11, 7)[i]
    leaf(c, OX - math.cos(a) * 24, OY - math.sin(a) * 24, a, 48, w, 7, (PINE, LEAF, JADE, MINT, PALE))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.6, 4.6, 3.4, 2.3)[i]
    for share, tone in ((1, LEAF), (0.72, MINT), (0.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {'fan': [(fan, i) for i in range(15)], 'stream': [(stream, angle, i) for angle in ANGLES for i in range(3)]}
    for name, maker, n in (('wash', wash, 7), ('blade', blade, 6), ('ember', ember, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('leaf-fan', clips)


if __name__ == '__main__':
    main()
