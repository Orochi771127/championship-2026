"""Bakes the jack-in-the-box of the night-fang imp's special (GR16, move 90) into the pixel part pack `prank-box`.

    python scripts/vfx/specials/bake_prank_box.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  box               a purple box with a grinning face, ears on its lid and a crank; its foot is FOOT below the pivot: shut (1),
                    leans left and right, its face lights up violet (2) and orange (2), ducks (1), swells (1), open (2),
                    breaks (5); 14
  punch             the fist of fire on its spring, the same pivot; it goes up and over to the right and comes down 64 beside
                    and 90 above the foot of the box: out (3), hits (1), springs back and forth (3), breaks (4); 11
  burst             the blow: violet and orange flames and stars, hollow after two pictures (7)
  puff              violet smoke (5)
  star, slip, flame four-pointed stars like the end of its tail, paper slips, small flames (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, DUSK, PLUM, VIOLET, LILAC, MIST = rgb('160e20', '2a1a40', '43286c', '6238a0', '8a56d2', 'b68af2', 'e2ccff')
MAGENTA, PINK = rgb('c23cf0', 'f0a0ff')
BROWN, BRASS, GOLD, SHINE = rgb('7a4a1a', 'c8882a', 'ffc04a', 'ffe9a0')
RED, ORANGE, AMBER, YOLK, WHITE = rgb('d23c20', 'f8741e', 'ffac38', 'ffe272', 'fffbe6')
STEEL, SILVER = rgb('8a7aa8', 'e6dcf6')
FOOT = 70
GX, GY = OX, OY + FOOT


def star(c, x, y, r, tones, turn=0.0):
    for share, tone in zip((1, 0.68, 0.34), tones):
        pts = []
        for k in range(8):
            a, d = turn + k * math.pi / 4, r * share * (1 if k % 2 == 0 else 0.34)
            pts.append((x + math.sin(a) * d, y - math.cos(a) * d))
        c.poly(pts, tone)


def box(i):
    c = Canvas()
    lean = (0, -9, 9, -11, 11, 0, 0, 0, 0)[min(i, 8)]
    sy, sx = ((1, 1), (1, 1), (1, 1), (1, 1), (1, 1), (0.8, 1.12), (1.1, 0.95), (1.03, 0.98), (0.96, 1.03))[min(i, 8)]
    glow = (0, 1, 1, 2, 2, 3, 3, 3, 3)[min(i, 8)]
    ajar = {5: 0, 6: 16}.get(i, 0)
    a, corner = math.radians(lean), 62 * (1 if lean > 0 else -1)
    def T(x, y):
        """From the box (x to the right, y up from its foot) to the canvas; it tips over one of its lower corners."""
        x, y = x * sx - corner * (lean != 0), y * sy
        return GX + corner * (lean != 0) + x * math.cos(a) + y * math.sin(a), GY + x * math.sin(a) - y * math.cos(a)
    P = lambda tone, *pts: c.poly([T(*p) for p in pts], tone)
    L = lambda tone, r, x0, y0, x1, y1: near_line(c, *T(x0, y0), *T(x1, y1), r, tone)
    # Crank at its back.
    turn = (0.5, 1.6, 2.7, 3.8, 5.0, 5.6, 0.2, 1.2, 1.2)[min(i, 8)]
    kx, ky = -76 + 16 * math.cos(turn) * 0.5, 52 + 20 * math.sin(turn)
    for r, tone in ((4.6, BROWN), (3, GOLD)):
        L(tone, r, -60, 52, -76, 52), L(tone, r, -76, 52, kx, ky)
    disc(c, *T(kx, ky), 8, ((1, DUSK), (0.8, MAGENTA), (0.4, PINK)))
    # The right side in shadow, then the front.
    P(NIGHT, (40, 0), (64, 9), (64, 108), (40, 104))
    P(DUSK, (42, 4), (61, 12), (61, 103), (42, 100))
    P(NIGHT, (45, 30), (58, 36), (58, 82), (45, 80))
    P(PLUM, (47, 33), (56, 38), (56, 79), (47, 77))
    P(DUSK, (-64, 0), (42, 0), (42, 104), (-64, 104))
    P(PLUM, (-61, 3), (39, 3), (39, 102), (-61, 102))
    P(VIOLET, (-61, 14), (30, 14), (-6, 102), (-61, 102))
    P(LILAC, (-57, 40), (-46, 40), (-46, 98), (-57, 98))
    # A row of lozenges along its foot, gold edges and corners.
    P(NIGHT, (-61, 3), (39, 3), (39, 20), (-61, 20))
    for k in range(6):
        x = -52 + k * 16.6
        P((GOLD, ORANGE, MAGENTA)[k % 3], (x - 7, 11.5), (x, 19), (x + 7, 11.5), (x, 4))
    for x0, y0, x1, y1 in ((-62, 21, 40, 21), (-62, 2, 40, 2), (41, 2, 62, 10)):
        L(BRASS, 2.6, x0, y0, x1, y1), L(GOLD, 1.3, x0, y0 + 0.8, x1, y1 + 0.8)
    for x, y, s in ((-62, 2, 1), (40, 2, -1), (-62, 102, 1), (40, 102, -1)):
        up = 1 if y < 50 else -1
        P(BRASS, (x - s * 3, y - up * 3), (x + s * 17, y - up * 3), (x - s * 3, y + up * 17))
        P(GOLD, (x - s * 1, y - up * 1), (x + s * 12, y - up * 1), (x - s * 1, y + up * 12))
        P(SHINE, (x + s * 1, y + up * 1), (x + s * 6, y + up * 1), (x + s * 1, y + up * 6))
    # Its face, cut into the front: the light in it gets stronger.
    lit = ((NIGHT, INK, INK), (DUSK, MAGENTA, PINK), (RED, ORANGE, AMBER), (ORANGE, YOLK, WHITE))[glow]
    for grow, tone in ((3.2, INK), (0, lit[0]), (-2.6, lit[1]), (-5, lit[2])):
        for s in (-1, 1):
            m = -11 + s * 25
            P(tone, (m - s * (13 + grow), 58 - grow), (m + s * (14 + grow), 77 + grow * 1.5), (m + s * (12 + grow), 60 - grow * 0.6), (m, 54 - grow))
        top, low, n = [], [], 14
        for k in range(n + 1):
            u = k / n * 2 - 1
            w = 40 + grow
            tooth = 7 if k % 2 else 0
            top.append((-11 + u * w, 38 + 9 * u * u + grow * 0.8 - (tooth if 0 < k < n else 0) * (glow > 0 or True)))
            low.append((-11 + u * w * 0.97, 38 + 9 * u * u - (17 - 4 * grow * 0.2) * (1 - u * u) - grow * 0.9 + (5 if k % 2 == 0 and 0 < k < n else 0) * (1 - u * u)))
        P(tone, *top, *low[::-1])
    # The mark of its tail on the brow.
    star(c, *T(-11, 88), 12 * sy, (NIGHT, MAGENTA, PINK), a)
    # The lid with its two ears; when it is open it hangs at the back.
    if i < 7:
        by, tilt = 104 + ajar, (0.1 if ajar else 0)
        U = lambda tone, *pts: P(tone, *[(x, by + y - (x + 66) * tilt * -1) for x, y in pts])
        if ajar:  # light and flames through the gap
            P(ORANGE, (-62, 102), (62, 106), (62, by + 13), (-62, by))
            P(YOLK, (-56, 102), (58, 105), (58, by + 10), (-56, by - 2))
            for k in range(7):
                q = T(-54 + k * 18, 106)
                tongue(c, *q, -math.pi / 2 - 0.9 + k * 0.3, 26, 7, 5, (VIOLET, ORANGE, YOLK))
        for s, x in ((-1, -38), (1, 26)):  # its ears
            U(NIGHT, (x - 15, 14), (x + s * 14, 54), (x + 15, 14))
            U(PLUM, (x - 12, 14), (x + s * 13, 49), (x + 10, 14))
            U(MAGENTA, (x + s * 7, 33), (x + s * 14, 53), (x + s * 13, 31))
            U(PINK, (x - 5, 15), (x + s * 7, 33), (x + 5, 15))
        U(DUSK, (42, 0), (69, 8), (69, 24), (42, 17))
        U(NIGHT, (-69, 0), (45, 0), (45, 18), (-69, 18))
        U(VIOLET, (-67, 3), (43, 3), (43, 16), (-67, 16))
        U(LILAC, (-65, 10), (20, 10), (20, 15), (-65, 15))
        U(MIST, (-60, 12.4), (-22, 12.4), (-22, 14.6), (-60, 14.6))
        for x0, x1, e in ((-68, 44, 0), (44, 68, 7)):
            U(BRASS, (x0, -1), (x1, -1 + e), (x1, 3.4 + e), (x0, 3.4))
            U(GOLD, (x0, 1), (x1, 1 + e), (x1, 3 + e), (x0, 3))
        U(BRASS, (-20, -8), (-2, -8), (-2, 8), (-20, 8))
        U(GOLD, (-18, -6), (-4, -6), (-4, 7), (-18, 7))
        U(INK, (-13, -4), (-9, -4), (-9, 2), (-13, 2))
    else:
        # The dark inside with fire in it, then the lid over its back edge.
        P(INK, (-64, 102), (42, 102), (64, 110), (-44, 112))
        P(ORANGE, (-54, 104), (38, 104), (52, 109), (-40, 110))
        P(YOLK, (-34, 105), (30, 105), (36, 108), (-26, 109))
        V = lambda tone, *pts: P(tone, *[(-67 - y * 0.92 - x * (0.4 if i == 7 else 0.3), 104 - x * 0.92 + y * 0.4) for x, y in pts])
        for x, s in ((26, -1), (72, 1)):
            V(NIGHT, (x - 12, 14), (x + s * 10, 42), (x + 12, 14))
            V(PLUM, (x - 9, 14), (x + s * 9, 38), (x + 8, 14))
            V(MAGENTA, (x + s * 4, 27), (x + s * 10, 41), (x + s * 10, 25))
        V(NIGHT, (0, 0), (98, 0), (98, 18), (0, 18))
        V(PLUM, (3, 3), (95, 3), (95, 15), (3, 15))
        V(VIOLET, (3, 9), (60, 9), (60, 15), (3, 15))
        V(BRASS, (0, -2), (98, -2), (98, 3), (0, 3))
        V(GOLD, (2, -1), (96, -1), (96, 1.6), (2, 1.6))
        L(BRASS, 3, -64, 103, 42, 103), L(GOLD, 1.5, -63, 104, 41, 104)
    if i > 8:
        c.on &= shards((i - 8) * 0.19, 25, 11)
    c.ink(INK)
    return c


REACH = ((0, 112), (-16, 214), (56, 236), (64, 90))  # the way of the fist, from the foot of the box


def way(q, sway=0.0):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = REACH
    x1, x2, y2 = x1 - sway * 0.6, x2 + sway, y2 - abs(sway) * 0.4
    b = ((1 - q) ** 3, 3 * q * (1 - q) ** 2, 3 * q * q * (1 - q), q ** 3)
    d = (3 * (1 - q) ** 2, 6 * q * (1 - q), 3 * q * q)
    x, y = b[0] * x0 + b[1] * x1 + b[2] * x2 + b[3] * x3, b[0] * y0 + b[1] * y1 + b[2] * y2 + b[3] * y3
    dx, dy = d[0] * (x1 - x0) + d[1] * (x2 - x1) + d[2] * (x3 - x2), d[0] * (y1 - y0) + d[1] * (y2 - y1) + d[2] * (y3 - y2)
    far = math.hypot(dx, dy) or 1
    return GX + x, GY - y, dx / far, -dy / far


K = 1.26  # how large the fist is


def fist(c, x, y, ux, uy, flat, i):
    """Knuckles towards (ux, uy); flames blow back over the wrist. `flat`: pressed together by the blow."""
    nx, ny = -uy, ux
    if nx * -0.6 + ny * -0.8 < 0:
        nx, ny = -nx, -ny  # n: the side of the light
    p = lambda f, s: (x + ux * f * K * flat + nx * s * K / flat ** 0.6, y + uy * f * K * flat + ny * s * K / flat ** 0.6)
    back = math.atan2(-uy, -ux)
    for n, (s, lean, long) in enumerate(((-24, -0.6, 44), (24, 0.6, 46), (-12, -0.24, 58), (13, 0.26, 60), (0, 0.02, 66))):
        turn = math.copysign(1, nx * math.sin(back) * -1 + ny * math.cos(back))
        tongue(c, *p(-2, s), back + lean * turn, K * long * (0.86 + 0.2 * ((n + i) % 2)), 14 * K, 7 * (1 if (n + i) % 2 else -1), (PLUM, VIOLET, MAGENTA) if n < 2 else (VIOLET, ORANGE, YOLK))
    # Cuff.
    for r, tone in ((9, BRASS), (6.6, GOLD)):
        near_line(c, *p(-21, -19), *p(-21, 19), r * K, tone)
    near_line(c, *p(-22, 2), *p(-22, 18), 2, SHINE)
    # The hand: dark, then ever lighter towards the light.
    for tone, dr, shift in ((RED, 0, 0), (ORANGE, -3.4, 2), (AMBER, -9, 6)):
        for f, s, r in ((-4, 0, 25), (6, -13, 18), (6, 13, 18)):
            disc(c, *p(f, s + shift), (r + dr) * K, ((1, tone),))
    for n, s in enumerate((-22, -7.5, 7.5, 22)):  # four fingers, bent
        for tone, dr, shift in ((RED, 0, 0), (ORANGE if n < 2 else AMBER, -2.4, 1.2), (AMBER if n < 2 else YOLK, -5.4, 2.8)):
            near_line(c, *p(10, s + shift), *p(20, s * 0.94 + shift), (9.6 + dr) * K, tone)
        if n:
            near_line(c, *p(5, s - 7.3), *p(28, s * 0.95 - 7), 1.6, RED)
    for tone, r in ((RED, 9), (ORANGE, 6.6), (YOLK, 3.4)):  # the thumb across them
        near_line(c, *p(-8, -16), *p(9, -2), r * K, tone)
    near_line(c, *p(22, 17), *p(24, 21), 3.2, WHITE)


def punch(i):
    c = Canvas()
    end = (0.2, 0.52, 0.82, 1, 0.9, 0.97, 0.93)[i] if i < 7 else 0.94
    sway = (0, -6, -4, 10, -9, 6, 0)[i] if i < 7 else 0
    turns = 9
    n = 40 + int(130 * end)
    for part in ('back', 'front'):  # a coil of steel, wide at its foot
        for grow, tone in ((2, INK), (0, STEEL if part == 'front' else PLUM), (-1.7, SILVER if part == 'front' else VIOLET)):
            last = None
            for k in range(n + 1):
                q = k / n
                x, y, ux, uy = way(q * end, sway)
                a = q * turns * math.tau
                if (math.sin(a) > 0) != (part == 'front'):
                    last = None
                    continue
                r = 20 - 7 * q
                at = (x - uy * math.cos(a) * r + ux * math.sin(a) * 9, y + ux * math.cos(a) * r + uy * math.sin(a) * 9)
                if last:
                    near_line(c, *last, *at, 3.5 + grow, tone)
                last = at
    x, y, ux, uy = way(end, sway)
    if i == 0:
        ux, uy = 0.05, -1
    fist(c, x, y, ux, uy, 0.8 if i == 3 else 1, i)
    if i > 6:
        c.on &= shards((i - 6) * 0.23, 20, 13)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (44, 74, 86, 96, 104, 110, 116)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.2 if i < 2 else 0.56 + 0.05 * i)
        warm = k % 2
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9, a, r * rng.uniform(0.6, 0.94) * (1 if i < 5 else 0.6), (18, 19, 17, 14, 10, 7, 4)[i], 9 * (1 if warm else -1), ((RED, ORANGE, YOLK) if warm else (PLUM, VIOLET, PINK)) if i < 5 else ((RED, ORANGE) if warm else (DUSK, PLUM, VIOLET)))
    if i > 1:
        for k in range(6):
            a = k / 6 * math.tau + 0.4
            star(c, OX + math.cos(a) * r * 1.04, OY + math.sin(a) * r * 0.94, (0, 0, 17, 19, 17, 13, 8)[i], (MAGENTA, PINK, WHITE), i * 0.3)
    else:
        disc(c, OX, OY, r * 0.8, ((1, MAGENTA), (0.84, ORANGE), (0.68, YOLK), (0.46, WHITE)), 0.92)
    c.ink(INK)
    return c


def puff(i):
    c, rng = Canvas(), random.Random(8)
    ring, fat = (8, 16, 23, 29, 34)[i], (14, 16, 14, 9, 4.6)[i]
    knobs = [(k / 8 * math.tau, rng.uniform(0.7, 1.15)) for k in range(8)]
    for share, d, tone in ((1.1, 0, DUSK), (0.86, -0.1, PLUM), (0.6, -0.26, VIOLET), (0.3, -0.42, LILAC)):
        for a, s in knobs:
            r = fat * s
            disc(c, OX + math.cos(a) * ring + d * r, OY + math.sin(a) * ring * 0.8 + d * r * 1.2, r * share, ((1, tone),))
    c.ink(INK)
    return c


def small_star(i):
    c = Canvas()
    star(c, OX, OY, (13, 15, 11, 7)[i], (MAGENTA, PINK, WHITE), i * 0.35)
    c.ink(INK)
    return c


def slip(i):
    c = Canvas()
    a, w = i * 0.8, (6, 3, 5.4, 2)[i]
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    tones = ((GOLD, SHINE), (VIOLET, LILAC), (ORANGE, YOLK), (MAGENTA, PINK))[i]
    c.poly([p(-9, -w), p(0, -w * 0.4), p(9, -w), p(9, w * 0.6), p(0, w), p(-9, w * 0.6)], tones[0])
    c.poly([p(-8, -w + 1), p(0, -w * 0.2), p(0, w * 0.5), p(-8, w * 0.2)], tones[1])
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    tongue(c, OX, OY + 13, -math.pi / 2, (24, 32, 30, 18)[i], (9, 10, 8, 4.6)[i], (6, -7, 8, -6)[i], (PLUM, MAGENTA, PINK) if i % 2 else (VIOLET, ORANGE, YOLK))
    c.ink(INK)
    return c


def main():
    counts = {'box': (box, 14), 'punch': (punch, 11), 'burst': (burst, 7), 'puff': (puff, 5), 'star': (small_star, 4), 'slip': (slip, 4), 'flame': (flame, 4)}
    bake('prank-box', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
