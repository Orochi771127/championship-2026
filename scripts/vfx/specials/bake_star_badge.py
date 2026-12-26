"""Bakes the badge and the galaxy glove of the star sheriff's special (AW16, move 470) into the pixel part pack `star-badge`.

    python scripts/vfx/specials/bake_star_badge.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  badge             a six-pointed badge of gold with blue enamel: falls flat (2), lies on the floor (1), shines (1), shines more
                    (1), flashes (1), goes to pieces (2); 8
  lamp              a star on a beam of light over one of its points: lights up (1), glows (2), goes out (2); 5
  galaxy            a small galaxy that gathers and turns (4) and winds up (2); 6
  glove-<way>       a sheriff's glove made of the night sky, gold on its knuckles and its wide cuff, to R, DR, D, UR, U: flies
                    (2), strikes (1), goes to pieces (2); 5 each
  burst             the blow: a six-pointed star of light, hollow (7)
  star, dust        what flies (4 each)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, ray, rgb, tongue

INK, VOID, NAVY, BLUE, AZURE, ICE, WHITE = rgb('0e0a1c', '161450', '1c2c98', '2c54e4', '56a4ff', 'bce8ff', 'ffffff')
PLUM, PINK, ROSE, BLUSH = rgb('5a1484', 'c41cc0', 'ff4cd0', 'ffa8ea')
UMBER, BRONZE, GOLD, SUN, PALE = rgb('74441a', 'c08024', 'f6bc3c', 'ffdc6c', 'fff6c4')
ASH, MILK = rgb('9c90a8', 'f6ecf0')
SKY, CLOUD, TWINKLE = (VOID, NAVY, BLUE, BLUE, AZURE), (PLUM, PLUM, PINK, ROSE, BLUSH), (AZURE, ICE, WHITE, WHITE, WHITE)
TRIM, CLOTH, LIT = (UMBER, BRONZE, GOLD, SUN, PALE), (ASH, ASH, MILK, WHITE, WHITE), (GOLD, SUN, PALE, WHITE, WHITE)
UP = np.array((0, 1.0, 0))
WAYS = {'R': 12, 'DR': 46, 'D': 80, 'UR': -36, 'U': -74}


def star_at(x, y, n, inner, turn=-math.pi / 2):
    """How far out a point is in a star with n points: under 1 is inside; and on which side of its nearest point it lies."""
    a, d = np.arctan2(y, x) - turn, np.hypot(x, y)
    half = math.pi / n
    b = (a + half) % (2 * half) - half
    q = np.abs(b)
    # The edge from the point (1, 0) to the notch (inner, at half).
    ex, ey = inner * math.cos(half), inner * math.sin(half)
    return d * (np.cos(q) * ey + np.sin(q) * (1 - ex)) / ey, b


def badge(i):
    flat, R, up = ((.92, 120, 0), (.78, 126, 0))[i] if i < 2 else (.6, 140, 0)
    c = Canvas()
    glow = max(0, i - 2) if i < 6 else 2
    face = ((UMBER, BRONZE, GOLD, SUN), (BRONZE, GOLD, SUN, PALE), (GOLD, SUN, PALE, WHITE), (SUN, WHITE, WHITE, WHITE))[glow]
    blue = ((VOID, NAVY, BLUE), (NAVY, BLUE, AZURE), (BLUE, AZURE, ICE), (AZURE, ICE, WHITE))[glow]
    tips = [(math.cos(k * math.pi / 3 - math.pi / 2) * R, math.sin(k * math.pi / 3 - math.pi / 2) * R) for k in range(6)]
    for deep in (9, 0):  # its edge, then its face
        x, y = XX - OX, (YY - OY - deep) / flat
        k, side = star_at(x, y, 6, .56)
        k = k / R
        ball = np.min([np.hypot(x - tx, y - ty) for tx, ty in tips], 0)
        if deep:
            c.put((k < 1) | (ball < 15), UMBER)
            c.ink(INK)
            continue
        lit = np.cos(np.arctan2(y, x) - np.sign(side) * .9 + 2.3) > .1  # which half of each point looks to the light
        c.put((k < 1) | (ball < 15), face[0])
        c.put((k < .95) & lit, face[2])
        c.put((k < .95) & ~lit, face[1])
        c.put((k < .95) & (k > .87) & lit, face[3])
        c.put((k < .76), face[0])
        c.put((k < .72), blue[0])
        c.put((k < .69) & lit, blue[1])
        rng = random.Random(4)
        for _ in range(26):  # stars in the enamel
            b, r = rng.uniform(0, math.tau), rng.uniform(48, 84)
            c.put((np.hypot(x - math.cos(b) * r, y - math.sin(b) * r) < rng.uniform(1.4, 2.6)) & (k < .67), blue[2])
        for r, tone in ((45, face[0]), (42, face[2]), (36, face[1]), (33, blue[0]), (30, blue[1])):
            c.put(np.hypot(x, y) < r, tone)
        s, b = star_at(x, y, 4, .36)
        c.put(s < 30, face[1])
        c.put((s < 27) & (np.cos(np.arctan2(y, x) - np.sign(b) * .9 + 2.3) > 0), face[3])
        c.put((ball < 13), face[1])
        for tx, ty in tips:
            c.put(np.hypot(x - tx + 2, y - ty + 3) < 9, face[2])
            c.put(np.hypot(x - tx + 4, y - ty + 5) < 4, face[3])
    c.ink(INK)
    if i > 5:
        c.on &= shards((.34, .7)[i - 6], 32, 6)
        c.ink(INK)
    return c


def lamp(i):
    c = Canvas()
    tall, r = (58, 46, 50, 34, 16)[i], (27, 20, 22, 13, 7)[i]
    tongue(c, OX, OY + 4, -math.pi / 2, tall + 10, (13, 8, 9, 5, 3)[i], 0, (BLUE, AZURE, WHITE))
    x, y = XX - OX, YY - OY + tall
    s, b = star_at(x, y, 5, .5)
    lit = np.cos(np.arctan2(y, x) - np.sign(b) * .9 + 2.3) > 0
    c.put(s < r, BRONZE if i else GOLD)
    c.put(s < r - 2.6, GOLD if i else SUN)
    c.put((s < r - 2.6) & lit, SUN if i else PALE)
    c.put(s < r * .42, WHITE)
    c.ink(INK)
    return c


def galaxy(i):
    c = Canvas()
    R, turn, wind = (46, 74, 92, 92, 70, 44)[i], i * .8, (1.5, 1.9, 2.3, 2.3, 3.1, 4.2)[i]
    ca, sa = math.cos(-.32), math.sin(-.32)
    x, y = XX - OX, YY - OY
    x, y = x * ca + y * sa, (-x * sa + y * ca) / .52
    d, a = np.hypot(x, y) / R, np.arctan2(y, x)
    arm = np.cos(2 * a - wind * 2 * np.log(d + .16) + turn * 2) - d * .42 + .12 * np.sin(a * 9 + d * 11)
    for lim, tone in ((-.22, VOID), (.02, NAVY), (.3, BLUE), (.62, AZURE)):
        c.put((arm > lim) & (d < 1.06), tone)
    pink = np.cos(2 * a - wind * 2 * np.log(d + .16) + turn * 2 + .9) - d * .3
    c.put((pink > .72) & (d < 1), PINK)
    c.put((pink > .86) & (d < .94), ROSE)
    for r, tone in ((.4, NAVY), (.34, AZURE), (.26, ICE), (.17, WHITE)):
        c.put(d < r * (1 + .06 * np.sin(a * 5 + i)), tone)
    c.ink(INK)
    rng = random.Random(9)
    for k in range(26):  # its stars
        b, r = rng.uniform(0, math.tau) + turn * .6, R * rng.uniform(.4, 1.12)
        px, py = math.cos(b) * r, math.sin(b) * r * .52
        q, half = (OX + px * ca - py * sa, OY + px * sa + py * ca), rng.choice((2, 3, 4))
        c.put((np.abs(XX - q[0]) + np.abs(YY - q[1]) < half), WHITE if k % 3 else SUN)
    c.ink(INK)
    return c


def glove(way, i):
    s, a, big = Scene(INK, .3), math.radians(WAYS[way]), 1.16
    A, S = np.array((math.cos(a), 0, math.sin(a))), np.array((-math.sin(a), 0, math.cos(a)))
    U = UP
    if way in ('R', 'UR', 'DR'):  # rolled a little: one sees the back of the hand
        roll = math.radians(26)
        U, S = UP * math.cos(roll) + S * math.sin(roll), S * math.cos(roll) - UP * math.sin(roll)
    at = lambda f, z, u: (A * (f + 34) + S * z + U * u) * big
    half = lambda f, z, u: np.array((A * f, S * z, U * u)) * big
    hot, rng = i == 2, random.Random(i + 3)
    sky = (SKY, CLOUD, TWINKLE) if not hot else ((BLUE, AZURE, AZURE, ICE, WHITE), (PINK, ROSE, ROSE, BLUSH, WHITE), (WHITE,) * 5)

    def night(seed, many=.05):
        def rows(u):
            cloud = np.sin(u[:, 0] * 2.7 + seed) + np.sin(u[:, 1] * 3.3 + seed * 2.1 + u[:, 2] * 1.7) > .98
            cell = np.floor(u * 9 + 40).astype(int)
            chance = np.sin(cell[:, 0] * 12.9 + cell[:, 1] * 78.2 + cell[:, 2] * 37.7 + seed) * 43758.5 % 1
            near = np.abs((u * 9 + 40) % 1 - .5).max(1) < .3
            return np.where((chance < many * 2) & near, 2, np.where(cloud, 1, 0))
        return rows
    s.block(at(-4, 0, 1), half(33, 37, 25), sky, 1, 3.4, night(1))
    # A small badge of gold on the back of the hand.
    x, y = [v.ravel() for v in np.meshgrid(np.linspace(-27, 27, 260), np.linspace(-27, 27, 260))]
    k, b = star_at(x, y, 6, .56, 0)
    on = k < 25
    x, y, b, k = x[on], y[on], b[on], k[on]
    for h in (25.5, 27, 28.5):
        s.sheet(at(-7, 0, h) + (A * x[:, None] + S * y[:, None]) * big, U + (A * x[:, None] + S * y[:, None]) * .012 + S * np.sign(b)[:, None] * .3, (LIT if hot else TRIM, sky[0]), 2, rows=(np.hypot(x, y) < 7).astype(int))
    for n in range(4):  # four fingers, bent, a knuckle of gold on each
        z = (n - 1.5) * 19.4
        s.block(at(32, z, 10), half(17, 10, 14), sky, 6 + n * 3, 3, night(n + 2, .07))
        s.block(at(30, z, -13), half(18, 9.6, 12.5), sky, 7 + n * 3, 3, night(n + 7, .07))
        s.egg(at(46, z, 13), half(8, 9, 9.6), LIT if hot else TRIM, 8 + n * 3)
        for q in range(4):  # a four-pointed star stands on it
            b = q * math.pi / 2
            s.spike(at(52, z, 13), S * math.cos(b) + U * math.sin(b) + A * .7, 11 * big, 3.4, 50 + n, LIT)
    s.block(at(4, 40, -10), half(18, 10, 12), sky, 25, 3, night(5))
    T = unit(A - U * .22)
    s.block(at(28, 41, -16), np.array((T * 17, S * 9, np.cross(S, T) * 11)) * big, sky, 26, 3, night(8, .07))

    def tube(f0, f1, r0, r1, tones, who, rows=None, both=None):
        t, f = [v.ravel() for v in np.meshgrid(np.linspace(0, math.tau, 700, endpoint=False), np.linspace(0, 1, int(abs(f1 - f0) * 3) + 6))]
        o, r = np.cos(t)[:, None] * S + np.sin(t)[:, None] * U, r0 + (r1 - r0) * f
        s.sheet(at(0, 0, 0) + (A * (f0 + (f1 - f0) * f)[:, None] + o * r[:, None]) * big, o + A * (r1 - r0) / abs(f1 - f0), tones, who, rows=rows(t, f) if rows else None, both=both)
    ring = lambda f, r, w, tones, who: s.limb([at(f, math.cos(t) * r, math.sin(t) * r) for t in np.linspace(0, math.tau, 40)], [w * big] * 40, who, tones)
    ring(-37, 32, 5, LIT if hot else TRIM, 30)
    # The cuff opens wide like that of a rider: night sky with points of gold.
    tube(-40, -84, 33, 57, (sky[0], sky[1], LIT if hot else TRIM), 32, lambda t, f: np.where(np.abs((t / math.tau * 8) % 1 - .5) * 1.7 < (f - .3) * .95, 2, np.where(np.sin(t * 3 + f * 5) > .8, 1, 0)), both=(INK, VOID, VOID, NAVY, NAVY))
    ring(-84, 57, 4.6, CLOTH, 33)
    # What it is made of runs out behind: arms of the galaxy that wind round its way.
    for n in range(6):
        wide = lambda k: 37 * (1 - k) ** .8 + 5
        go = [at(-84 - 88 * k, math.cos(n * math.tau / 6 + 2.1 * k + i * .52) * wide(k), math.sin(n * math.tau / 6 + 2.1 * k + i * .52) * wide(k)) for k in np.linspace(0, .7 + .3 * (n % 2), 22)]
        s.limb(go, [13 * (1 - k) ** .9 + 1.2 for k in np.linspace(0, 1, 22)], 34 + n, ((NAVY, BLUE, AZURE, ICE, WHITE), (PLUM, PINK, ROSE, BLUSH, WHITE))[n % 2] if not hot or n % 2 else TWINKLE)
    s.egg(at(-66, 0, 0), half(6, 40, 40), (AZURE, ICE, WHITE, WHITE, WHITE), 44)
    c = s.canvas()
    for k in range(16):  # stars that it loses
        f, z, u = rng.uniform(-150, -70), rng.uniform(-50, 50), rng.uniform(-50, 50)
        x, y = s.flat(at(f, z, u))
        c.put(np.abs(XX - x) + np.abs(YY - y) < rng.choice((2, 3, 4)), WHITE if k % 3 else SUN)
    c.ink(INK)
    if i > 2:
        c.on &= shards((i - 2) * .34, 34, 5)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(2)
    r = (74, 112, 126, 138, 146, 150, 152)[i]
    start = 0 if i < 2 else r * (.42 + .085 * (i - 2))
    thin = (1, 1, .84, .66, .48, .32, .2)[i]
    for k in range(12):
        a = k * math.pi / 6 - math.pi / 2
        big = k % 2 == 0
        if not big:
            a += rng.uniform(-.06, .06)
            tongue(c, OX + math.cos(a) * max(start, 20), OY + math.sin(a) * max(start, 20) * .9, a, r * .62 * (1 if i < 4 else .8), 15 * thin, 0, (PLUM, PINK, BLUSH) if k % 4 == 1 else (NAVY, BLUE, ICE))
    for k in range(6):
        a = k * math.pi / 3 - math.pi / 2
        if i < 2:
            ray(c, OX, OY, a, r * .3, r * 1.1, .62, (GOLD, PALE), .92)
        else:
            x, y, wide = OX + math.cos(a) * start, OY + math.sin(a) * start * .92, 20 * thin
            q = lambda f, w: (x + math.cos(a) * f - math.sin(a) * w, y + (math.sin(a) * f + math.cos(a) * w) * .92)
            long = r * 1.14 - start
            c.poly([q(0, 0), q(long * .24, -wide), q(long, 0), q(long * .24, wide)], BRONZE)
            c.poly([q(3, 0), q(long * .24, -wide * .8), q(long * .94, 0), q(long * .24, wide * .8)], GOLD)
            c.poly([q(3, 0), q(long * .24, -wide * .8 if math.cos(a - 1) > 0 else wide * .8), q(long * .94, 0)], PALE)
    if i < 2:
        k, _ = star_at(XX - OX, (YY - OY) / .92, 6, .62)
        for share, tone in ((.72, SUN), (.6, PALE), (.44, WHITE)):
            c.put(k < r * share, tone)
    c.ink(INK)
    return c


def small(x, y, r, tones, c):
    for share, tone in zip((1, .72, .4), tones):
        dx, dy = np.abs(XX - x), np.abs(YY - y)
        c.put((np.sqrt(dx / (r * share)) + np.sqrt(dy / (r * share)) < 1.12) | (np.hypot(dx, dy) < r * .36 * share), tone)


def star(i):
    c = Canvas()
    small(OX, OY, (16, 13, 10, 6)[i], (BRONZE, SUN, WHITE), c)
    c.ink(INK)
    return c


def dust(i):
    c = Canvas()
    for k in range(4 - i // 2):
        b = k * 2.2 + i
        small(OX + math.cos(b) * 11, OY + math.sin(b) * 9, (9, 8, 6, 4)[i] * (1 - .16 * k), (PINK, ROSE, WHITE) if k % 2 else (BLUE, AZURE, WHITE), c)
    c.ink(INK)
    return c


def main():
    clips = {name: [(maker, i) for i in range(n)] for name, maker, n in (('badge', badge, 8), ('lamp', lamp, 5), ('galaxy', galaxy, 6), ('burst', burst, 7), ('star', star, 4), ('dust', dust, 4))}
    bake('star-badge', {**{f'glove-{way}': [(glove, way, i) for i in range(5)] for way in WAYS}, **clips})


if __name__ == '__main__':
    main()
