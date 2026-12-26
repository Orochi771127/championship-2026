"""Bakes the flying fist of the golden mech dragon's special (AW45, move 433) into the pixel part pack `rocket-fist`.

    python scripts/vfx/specials/bake_rocket_fist.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  fist-<way>        a fist of gold and white plates on a forearm with three jets, the pivot is its middle. It points to R, DR, D,
                    UR, U: its parts apart (1), nearer (1), together (1), jets lit (2), strikes white-hot (1); 6 each
  hand              the same hand, open, the palm with its sun to the viewer: half open (1), open (1), it blazes (1), to pieces (3)
  part              what it is made of, turning over: barrel, plate, finger, ring; 2 each (8)
  burst             the blow: rays of a sun, hollow (7)
  jet, puff, spark  a loose flame of the jets, its smoke, a spark (4, 4, 4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ray, rgb, tongue

INK, NIGHT, COAL, IRON, STEEL, ASH = rgb('1a1018', '241e2a', '3a343e', '575060', '80788a', 'b4aebc')
UMBER, BRONZE, GOLD, SUN, PALE = rgb('7c4410', 'c47a18', 'f2ac2c', 'ffd660', 'fff6c4')
CLAY, SAND, IVORY, MILK, WHITE = rgb('8e7a70', 'c8b6a2', 'f0e4d0', 'fffaf0', 'ffffff')
NAVY, BLUE, SKY, ICE, FROST = rgb('123a84', '1c64ca', '2f98f6', '86d0ff', 'e4f8ff')
RUST, RED, ORANGE, AMBER, YOLK = rgb('a42a10', 'e64c18', 'ff8820', 'ffbe44', 'ffee94')
PLATE, SHELL, DARK, GLASS = (UMBER, BRONZE, GOLD, SUN, PALE), (CLAY, SAND, IVORY, MILK, WHITE), (NIGHT, COAL, IRON, STEEL, ASH), (NAVY, BLUE, SKY, ICE, FROST)
CORE, GLOW, HOT = (RUST, RED, ORANGE, AMBER, YOLK), (ORANGE, AMBER, YOLK, WHITE, WHITE), (AMBER, YOLK, YOLK, WHITE, WHITE)
UP = np.array((0, 1.0, 0))
FIST = {'R': 14, 'DR': 46, 'D': 80, 'UR': -36, 'U': -74}


def tube(s, mid, A, S, U, f0, f1, r0, r1, tones, who, rows=None, flat=1.0):
    t, f = np.meshgrid(np.linspace(0, math.tau, 620, endpoint=False), np.linspace(0, 1, int(abs(f1 - f0) * 2.8) + 6))
    t, f = t.ravel(), f.ravel()
    o, r = np.cos(t)[:, None] * S + np.sin(t)[:, None] * U * flat, r0 + (r1 - r0) * f
    s.sheet(mid + A * (f0 + (f1 - f0) * f)[:, None] + o * r[:, None], o + A * (r0 - r1) / abs(f1 - f0), tones, who, rows=rows(t, f) if rows else None)


def plate(s, mid, A, S, U, f, r, tones, who):
    """A round lid that looks along A."""
    g, t = np.meshgrid(np.linspace(0, 1, int(r * 2)), np.linspace(0, math.tau, 420))
    g, t = g.ravel(), t.ravel()
    s.sheet(mid + A * f + (np.cos(t)[:, None] * S + np.sin(t)[:, None] * U) * (g * r)[:, None], np.tile(A, (len(g), 1)), tones, who)


def fist(way, i):
    s, a, big = Scene(INK, .26), math.radians(FIST[way]), 1.16
    A, S, U = np.array((math.cos(a), 0, math.sin(a))), np.array((-math.sin(a), 0, math.cos(a))), UP
    if way in ('R', 'UR', 'DR'):  # rolled a little, so that one sees the back of the hand
        roll = math.radians(26)
        U, S = UP * math.cos(roll) + S * math.sin(roll), S * math.cos(roll) - UP * math.sin(roll)
    gap, white, lit, rng = (1, .42, 0, 0, 0, 0)[i], i == 5, i > 2, random.Random(i + 5)
    at = lambda f, z, u, d=(0, 0, 0): (A * (f + 22 + d[0] * gap * 30) + S * (z + d[1] * gap * 30) + U * (u + d[2] * gap * 30)) * big
    half = lambda f, z, u: np.array((A * f, S * z, U * u)) * big
    gold, shell = (HOT, GLOW) if white else (PLATE, SHELL)
    round_ = lambda f0, f1, r0, r1, tones, who, d=(0, 0, 0), rows=None: tube(s, at(0, 0, 0, d), A * big, S * big, U * big, f0, f1, r0, r1, tones, who, rows)

    # The hand: a black frame, a white shell on its back, a sun under glass in a ring of gold.
    s.block(at(-6, 0, 0), half(26, 36, 24), DARK, 1, 6)
    s.block(at(-6, 0, 17, (0, 0, .8)), half(29, 39, 11), (shell, gold, DARK), 2, 7, lambda u: np.where(np.abs(u[:, 1]) > .8, 1, np.where((np.abs(u[:, 1]) > .66), 2, 0)))
    s.egg(at(-8, 0, 28, (0, 0, 1.3)), half(23, 23, 6), gold, 3)
    s.egg(at(-8, 0, 31, (0, 0, 1.3)), half(16.5, 16.5, 8), GLOW if white or i == 4 else CORE, 4)
    s.egg(at(-12, -4, 38, (0, 0, 1.3)), half(5, 5, 3), HOT, 5)
    # Four fingers, bent: gold plates on black joints; light of the sun they hold comes out between them.
    for k in range(4):
        z, d = (k - 1.5) * 19.5, (1.0, (k - 1.5) * .5, .1)
        s.block(at(21, z, 8, d), half(8, 7, 11), DARK, 6 + k * 4, 5)
        s.block(at(33, z, 11, d), half(13.4, 9.6, 14), gold if k % 2 == 0 else shell, 7 + k * 4, 6)
        s.block(at(47, z, 10, d), half(6, 7.6, 10.4), GLOW if white else gold if k % 2 else shell, 8 + k * 4, 4)
        s.block(at(31, z, -15, d), half(15, 8.6, 10), shell if k % 2 == 0 else gold, 9 + k * 4, 5)
        if k < 3:
            s.block(at(40, z + 9.75, -3, d), half(5, 2.6, 13), GLOW if lit or white else CORE, 24, 6)
    # The thumb over them on the near side.
    s.block(at(0, 41, -9, (.2, 1, -.3)), half(17, 9, 11), gold, 25, 5)
    T = unit(A - U * .22)
    s.block(at(25, 44, -14, (.5, 1.2, -.3)), np.array((T * 15, S * 8.6, np.cross(S, T) * 10)) * big, shell, 26, 5)
    # The forearm: a black wrist, a great collar, a gold cowling with blue lights, swept fins.
    back = (-.9, 0, 0)
    round_(-48, -28, 27, 25, DARK, 30)
    round_(-58, -46, 42, 45, gold, 31, back)
    round_(-46, -42, 45, 31, gold, 32, back)
    round_(-100, -56, 35, 41, (shell, gold, GLASS), 33, back, lambda t, f: np.where((np.abs((t / math.tau * 8 + .5) % 1 - .5) < .16) & (np.abs(f - .55) < .3), 2, np.where((t / math.tau * 4 + .125) % 1 < .25, 1, 0)))
    round_(-106, -98, 38, 38, gold, 34, back)
    plate(s, at(0, 0, 0, back), -A * big, S * big, U * big, 105, 37, DARK, 35)
    for side, tip in ((-1, 0), (1, 1)):  # two short cannon barrels ride on the arm
        d = (-.4, side * .8, 1.1)
        for r, f0, f1, tones, who in ((10, -92, -44, DARK, 36), (12, -56, -44, gold, 37), (12, -92, -84, gold, 38)):
            tube(s, at(0, side * 20, 42, d), A * big, S * big, U * big, f0, f1, r, r, tones, who + side * 4 + 4)
        plate(s, at(0, side * 20, 42, d), A * big, S * big, U * big, -44, 8.6, GLOW if lit else CORE, 47 + tip)
        plate(s, at(0, side * 20, 42, d), -A * big, S * big, U * big, 92, 11, DARK, 80 + tip)
    for k, (z, u, long) in enumerate(((-44, 12, 66), (44, 12, 66), (-38, -16, 50), (38, -16, 50))):  # fins like its mane
        d, w = (-1.3, np.sign(z) * 1.1, .3), unit(-A + S * np.sign(z) * .5 + U * (.34 if u > 0 else -.2))
        for j, (len_, wide, tones) in enumerate(((long, 12, gold), (long * .66, 7.6, shell))):
            s.spike(at(-66 - j * 2, z * .92, u + j * 5, d), w, len_ * big, wide * big, 50 + k * 2 + j, tones, fat=.62)
    # Three jets.
    for k in range(3):
        t = k / 3 * math.tau + math.pi / 2
        o, d = S * math.cos(t) + U * math.sin(t), (-1.8, math.cos(t) * .7, math.sin(t) * .7)
        mid = at(0, math.cos(t) * 19, math.sin(t) * 19, d)
        tube(s, mid, A * big, S * big, U * big, -124, -104, 17, 12, DARK, 60 + k)
        tube(s, mid, A * big, S * big, U * big, -128, -122, 18, 18, gold, 63 + k)
        plate(s, mid, -A * big, S * big, U * big, 128, 16, GLOW if lit else CORE if i == 2 else DARK, 66 + k)
        if lit:
            for j in range(3):
                q = rng.uniform(0, math.tau)
                p = mid - A * 126 * big + (S * math.cos(q) + U * math.sin(q)) * (5 if j else 0) * big
                long = (64 if j == 0 else 44) * (1.24 if (i + k) % 2 else 1)
                s.spike(p, (-A + (o * .16 if j else 0) + UP * (.7 if way == 'U' else .06)), long, (15 if j == 0 else 11) * big, 70 + k, lambda v: (WHITE, WHITE, WHITE, WHITE, WHITE) if v < .16 and j == 0 else HOT if v < .4 else GLOW if v < .62 else CORE, fat=.7)
    c = s.canvas()
    if gap:  # current jumps between the parts
        d = Canvas()
        for k in range(9):
            q, r = rng.uniform(0, math.tau), rng.uniform(20, 84) * big
            x, y = OX + math.cos(q) * r, OY + math.sin(q) * r * .7
            tongue(d, x, y, q + 1.2, 18, 3.4, 4, (AMBER, WHITE))
        free = d.on & ~c.on
        c.put(free, YOLK)
        c.ink(INK)
    return c


def hand(i):
    s, big = Scene(INK, .12), 1.12
    X, U, N = np.array((1.0, 0, 0)), UP, np.array((0, 0, 1.0))
    at = lambda x, y, z=0: (X * x + U * y + N * z) * big
    spread, hot = (.62, 1, 1, 1, 1, 1)[i], i == 2
    gold, shell = (HOT, GLOW) if hot else (PLATE, SHELL)
    # Wrist and arm.
    tube(s, at(0, 0), U * big, X * big, N * big, -70, -46, 27, 25, DARK, 1)
    tube(s, at(0, 0), U * big, X * big, N * big, -84, -66, 42, 47, gold, 2)
    tube(s, at(0, 0), U * big, X * big, N * big, -126, -82, 30, 40, (shell, gold, GLASS), 3, lambda t, f: np.where((np.abs((t / math.tau * 10) % 1 - .5) < .18) & (np.abs(f - .5) < .3), 2, np.where((t / math.tau * 5) % 1 < .3, 1, 0)))
    for b in (-1, 1):
        for k in range(3):
            s.spike(at(b * 38, -86 - k * 13, -6), X * b * .9 + U * (.62 - k * .34), (62 - k * 9) * big, 11 * big, 4 + k + (b > 0) * 3, gold if k % 2 == 0 else shell, bend=U * 10, fat=.62)
    # The palm, with its sun.
    s.block(at(0, 0), (X * 53 * big, U * 50 * big, N * 15 * big), (gold, DARK), 12, 5, lambda u: (np.maximum(np.abs(u[:, 0]), np.abs(u[:, 1])) < .82).astype(int))
    s.egg(at(0, 0, 13), (X * 42 * big, U * 42 * big, N * 6), shell, 13)
    s.egg(at(0, 0, 16), (X * 36 * big, U * 36 * big, N * 9), GLOW if i == 1 else HOT if hot else CORE, 14)
    for k in range(12):
        q = k / 12 * math.tau
        s.spike(at(math.cos(q) * 20, math.sin(q) * 20, 24), X * math.cos(q) + U * math.sin(q), 17 * big, 5, 15, HOT if hot else (AMBER, YOLK, YOLK, WHITE, WHITE), fat=.8)
    s.egg(at(0, 0, 22), (X * 17 * big, U * 17 * big, N * 8), HOT, 16)
    # Fingers like rays: two joints of plate, a point of light.
    for k, (q, x, y, long, w) in enumerate(((132, -45, 34, .92, 13), (107, -18, 50, 1.08, 13), (80, 14, 51, 1.1, 13), (55, 43, 36, .98, 13), (6, 52, -22, .84, 15))):
        r = math.radians(90 + (q - 90) * spread) if k < 4 else math.radians(6 + (1 - spread) * 60)
        F, O = X * math.cos(r) + U * math.sin(r), -X * math.sin(r) + U * math.cos(r)
        p = at(x, y)
        short = long * (1 if spread == 1 else .72)
        s.block(p + F * 8 * big, (F * 10 * big, O * (w - 4) * big, N * 9 * big), DARK, 20 + k * 5, 5)
        s.block(p + F * 29 * short * big, (F * 19 * short * big, O * w * big, N * 11 * big), (gold, CORE if not hot else GLOW), 21 + k * 5, 6, lambda u: ((np.abs(u[:, 1]) < .3) & (np.abs(u[:, 0]) < .56)).astype(int))
        s.block(p + F * 50 * short * big, (F * 6 * big, O * (w - 4) * big, N * 8 * big), DARK, 22 + k * 5, 5)
        s.block(p + F * 67 * short * big, (F * 15 * short * big, O * (w - 1.5) * big, N * 10 * big), shell, 23 + k * 5, 5)
        s.spike(p + F * 79 * short * big, F, 25 * big, (w - 4) * big, 24 + k * 5, gold, fat=.72)
    c = s.canvas()
    if i > 2:
        c.on &= shards((i - 2) * .27, 32, 8)
        c.ink(INK)
    return c


def part(i):
    s, kind, a = Scene(INK, .3), i // 2, .5 + (i % 2) * 1.5
    A = unit((math.cos(a), math.sin(a), .35))
    B = unit(np.cross(A, (0.1, .3, 1)))
    C = np.cross(A, B)
    o = np.zeros(3)
    if kind == 0:
        for r, f0, f1, tones, who in ((9, -26, 24, DARK, 1), (12, 16, 27, PLATE, 2), (12, -28, -18, PLATE, 3)):
            tube(s, o, A, B, C, f0, f1, r, r, tones, who)
        plate(s, o, A, B, C, 27, 9, CORE, 4); plate(s, o, -A, B, C, 28, 9, CORE, 4)
    elif kind == 1:
        s.block(o, (A * 24, B * 17, C * 5), (PLATE, SHELL, GLASS), 1, 7, lambda u: np.where((np.abs(u[:, 0]) < .16) & (np.abs(u[:, 1]) < .5), 2, np.where(np.maximum(np.abs(u[:, 0]), np.abs(u[:, 1])) < .7, 1, 0)))
    elif kind == 2:
        s.block(A * -11, (A * 14, B * 9, C * 10), PLATE, 1, 5); s.block(A * 5, (A * 6, B * 7, C * 8), DARK, 2, 5); s.block(A * 18, (A * 11, B * 8, C * 9), SHELL, 3, 5)
    else:
        for r, f0, f1, tones, who in ((21, -8, 8, PLATE, 1), (17, -10, 10, DARK, 2)):
            tube(s, o, A, B, C, f0, f1, r, r, tones, who)
        plate(s, o, A, B, C, 9, 16, CORE, 4); plate(s, o, -A, B, C, 9, 16, CORE, 4); s.egg(A * 9, 6, HOT, 5); s.egg(A * -9, 6, HOT, 5)
    return s.canvas()


def burst(i):
    c, rng = Canvas(), random.Random(4)
    r = (64, 104, 118, 128, 135, 140, 143)[i]
    for k in range(20):
        a, kind = k / 20 * math.tau - math.pi / 2, k % 2
        r0, r1 = r * (.5 if i < 2 else .4 + .07 * i), r * (1 if kind == 0 else .8) * rng.uniform(.96, 1.06)
        if r1 - r0 > 5:
            half = (.19, .19, .17, .14, .11, .08, .05)[i] * (1 if kind == 0 else .8)
            ray(c, OX, OY, a, r0, r1 * 1.04, half, (ORANGE, AMBER) if kind == 0 else (RED, ORANGE), .94)
            ray(c, OX, OY, a, r0 + 2, r0 + (r1 - r0) * .72, half * .55, (YOLK, WHITE) if kind == 0 else (AMBER, YOLK), .94)
    if i < 2:
        d = np.hypot(XX - OX, (YY - OY) / .94)
        for share, tone in ((.6, ORANGE), (.54, AMBER), (.46, YOLK), (.34, WHITE)):
            c.put(d < r * share, tone)
    c.ink(INK)
    return c


def jet(i):
    c, r = Canvas(), (1, .86, .62, .36)[i]
    for q, k in ((0, 1), (2.2, .72), (-2.2, .72), (3.6, .5)):
        tongue(c, OX - math.cos(q) * 4, OY - math.sin(q) * 4, q * .5 - 1.57, 34 * k * r + 3, 12 * r * k + 1.4, 7 if q > 0 else -7, (RED, AMBER, WHITE) if i < 2 else (RUST, ORANGE, YOLK))
    c.ink(INK)
    return c


def puff(i):
    s, rng, r = Scene(INK, .3), random.Random(8), (15, 19, 16, 9)[i]
    for k in range(7):
        a = k / 7 * math.tau + i * .3
        off = (9, 14, 19, 23)[i]
        s.egg((math.cos(a) * off, math.sin(a) * off * .8, rng.uniform(-3, 3)), r * rng.uniform(.6, .9) * (1 if i < 3 else .8), SHELL if k % 3 or i else (AMBER, YOLK, YOLK, WHITE, WHITE), 1)
    if i < 2:
        s.egg((0, 0, 4), r, SHELL, 1)
    return s.canvas()


def spark(i):
    c, r = Canvas(), (15, 13, 10, 6)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, ORANGE if i % 2 else SKY), (.72, YOLK if i % 2 else ICE), (.4, WHITE)):
        c.put(np.minimum(x + y * 3.4, x * 3.4 + y) < r * share * 1.1, tone)
    c.ink(INK)
    return c


def main():
    clips = {f'fist-{way}': [(fist, way, i) for i in range(6)] for way in FIST}
    for name, maker, n in (('hand', hand, 6), ('part', part, 8), ('burst', burst, 7), ('jet', jet, 4), ('puff', puff, 4), ('spark', spark, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('rocket-fist', clips)


if __name__ == '__main__':
    main()
