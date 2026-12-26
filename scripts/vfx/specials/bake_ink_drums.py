"""Bakes the drumming tentacles of the deep-tide squid's special (MA25, move 204) into the pixel part pack `ink-drums`.

    python scripts/vfx/specials/bake_ink_drums.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  arm-side          a tentacle as high as a house with shining suckers and a pale claw, that strikes to the right along the
                    floor: comes out of the ink (3), sways (2), leans back (1), swings (1), strikes (1), lies (1), sinks (3); 12
  arm-back          the same, that stands behind the foe and strikes towards the viewer; 12
  pool              a pool of ink: spreads (3), ripples (3), draws together (3); 9
  burst             the blow: ink and the light of the deep, hollow (7)
  pop               a smaller blow for each later hit (5)
  ripple            a ring in the ink (5)
  blot, gleam       what flies (4 each)
"""
import math
import random

import numpy as np

from bake_root_hands import Scene, unit
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, rgb, tongue

INK, PITCH, NIGHT, NAVY, BLUE, LILAC, HAZE = rgb('0c0a1a', '14123a', '20205e', '2e30a0', '4450e0', '8a78fa', 'c4b8ff')
DEEP, TEAL, CYAN, ICE, WHITE = rgb('10507c', '1c9cc8', '52e4f8', 'b8fbff', 'ffffff')
SAND, CREAM, MILK = rgb('b89c94', 'f2dcc4', 'fff8ea')
SKIN, UNDER, CLAW, CUP = (PITCH, NIGHT, NAVY, BLUE, LILAC), (NIGHT, NAVY, BLUE, LILAC, HAZE), (SAND, SAND, CREAM, CREAM, MILK), (TEAL, CYAN, CYAN, ICE, WHITE)
#        sunk, its turn at the foot, in the middle, near the point, at the point (degrees from upright, to the foe is more)
POSES = ((176, -6, 6, 20, 120), (106, -14, 24, 0, 130), (40, 10, -34, 40, 175), (0, -30, 4, 44, 190), (0, 16, -44, 30, 170), (0, 8, -58, -70, 60),
         (0, -8, 38, 104, 96), (0, 14, 88, 102, 84), (0, 10, 90, 90, 130), (36, -10, 60, 80, 170), (100, -4, 24, 50, 160), (164, 0, 10, 20, 120))


def arm(kind, i):
    s = Scene(-1)
    sunk, *turns = POSES[i]
    D = unit((1, 0, .34) if kind == 'side' else (.72, 0, .7))
    Y, S = np.array((0, 1.0, 0)), unit(np.cross((0, 1.0, 0), D))
    long, n = 250 if kind == 'side' else 246, 124
    p, rows = np.array((0, -float(sunk), 0)), []
    for j in range(n):
        k = j / (n - 1)
        a = math.radians(np.interp(k, (0, .4, .78, 1), turns))
        d = Y * math.cos(a) + D * math.sin(a)
        inner = D * math.cos(a) - Y * math.sin(a)
        rows.append((k, p.copy(), d, inner))
        p = p + d * long / n
        if i in (7, 8):
            p[1] = max(p[1], 15)
    for k, q, d, inner in rows:
        r = 27 - 16 * k + 4 * math.exp(-((k - .74) / .1) ** 2)
        if k > .74:
            r *= max(.1, 1 - ((k - .74) / .26) ** 1.5 * .92)
        band = k < .74 and (k * 9) % 1 < .16
        s.egg(q, np.array((S * r, d * r, inner * r)), CLAW if k > .74 else UNDER if band else SKIN, 3 if k > .74 else 2)
    # Fins of lilac skin on its back, and the suckers down its front.
    for m, k in enumerate(np.linspace(.12, .7, 7)):
        _, q, d, inner = rows[int(k * (n - 1))]
        s.spike(q - inner * 18, unit(d * .9 - inner * .7), 30 - 14 * k, 9, 20 + m, UNDER, n=8)
    front = lambda inner: unit(inner * .45 + np.array((0, .25, .85)))
    for m, k in enumerate(np.linspace(.07, .69, 9)):
        _, q, d, inner = rows[int(k * (n - 1))]
        r = 27 - 16 * k + 4 * math.exp(-((k - .74) / .1) ** 2)
        f = front(inner)
        w = 10.5 - 4 * k
        side = unit(np.cross(d, f))
        s.egg(q + f * r * .86, np.array((side * w, d * w, f * w * .55)), (DEEP, TEAL, TEAL, CYAN, CYAN), 40 + m)
        s.egg(q + f * (r * .86 + w * .32), np.array((side * w * .66, d * w * .66, f * w * .4)), CUP, 60 + m)
    c = s.canvas()
    # Ink that is pulled up with it.
    up = (30, 34, 24, 13, 15, 13, 13, 18, 12, 14, 18, 24)[i]
    for m in range(9):
        u = (m / 8 - .5) * 2
        tongue(c, OX + u * 40, OY + 20 - 14 * u * u, -1.57 + u * .8, up * (1 + .35 * math.sin(m * 2.3 + i)), 9, 9 * u, (PITCH, NAVY, LILAC) if m % 3 else (NIGHT, BLUE, HAZE))
    c.ink(INK)
    return c


def blob(a, seed, i):
    return 1 + .07 * np.sin(a * 5 + seed) + .06 * np.sin(a * 9 - seed + i * .9) + .035 * np.sin(a * 17 + i * 1.7)


def pool(i):
    c = Canvas()
    r = (58, 104, 142, 152, 154, 151, 126, 84, 38)[i]
    a, d = np.arctan2((YY - OY) / .42, XX - OX), np.hypot(XX - OX, (YY - OY) / .42)
    edge = r * blob(a, 2, i)
    c.put(d < edge, NAVY)
    c.put(np.hypot(XX - OX, (YY - OY - 2.4) / .42) < edge - 1, NIGHT)
    c.put(np.hypot(XX - OX, (YY - OY - 3) / .42) < edge * .93, PITCH)
    turn = i * 1.1
    for q, half, tone in ((.78, .035, NAVY), (.55, .05, NIGHT), (.52, .022, BLUE), (.3, .035, NAVY)):  # slow rings on it
        on = np.abs(d / edge - q - .02 * np.sin(a * 6 + turn)) < half
        c.put(on & (np.sin(a * 2 + q * 20 + turn) > -.3), tone)
    c.put((np.abs(d / edge - .86) < .025) & (a < -1.7) & (a > -2.9), LILAC)  # its sheen, up on the left
    c.put((np.abs(d / edge - .66) < .02) & (a < -1.9) & (a > -2.6), HAZE)
    rng = random.Random(4)
    for k in range(9):  # drops beside it
        b, q = k / 9 * math.tau + .3, rng.uniform(1.12, 1.24)
        if 0 < i < 8 and r * q < 200:
            disc(c, OX + math.cos(b) * r * q, OY + math.sin(b) * r * q * .42, rng.uniform(4, 8), ((1, NAVY), (.7, PITCH)), .55)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (54, 92, 105, 115, 122, 127, 130)[i]
    for row in (0, 1):
        for k in range(13):
            a = (k + .5 * row) / 13 * math.tau + rng.uniform(-.14, .14)
            start = r * (.1 if i < 2 else .5 + .06 * i)
            long = (r * rng.uniform(.7, 1.25) - start * .5) * (.62 if row else .92) * (1 if i < 3 else 1 - .13 * (i - 2))
            wide, curl = (20, 23, 20, 15, 11, 7, 4)[i] * (.7 if row else 1), long * rng.choice((-.3, .3))
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, long, wide, curl, (TEAL, CYAN, WHITE) if row else (PITCH, NAVY, LILAC))
            if not row and i:
                d = min(start + long * rng.uniform(1.2, 1.45), 200)
                disc(c, OX + math.cos(a) * d - math.sin(a) * curl, OY + math.sin(a) * d * .86 + math.cos(a) * curl, wide * rng.uniform(.24, .42), ((1.2, NIGHT), (.7, BLUE)))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((.76, BLUE), (.62, CYAN), (.46, ICE), (.3, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .88) < r * share * (1 + .06 * np.sin(a * 7 + i) + .05 * np.sin(a * 12)), tone)
    c.ink(INK)
    return c


def pop(i):
    c, rng = Canvas(), random.Random(15)
    r = (34, 48, 56, 62, 66)[i]
    for k in range(11):
        a = k / 11 * math.tau + rng.uniform(-.16, .16)
        start = r * (.1 if i < 1 else .46 + .08 * i)
        long = (r * rng.uniform(.8, 1.3) - start * .5) * (1 - .12 * i)
        wide = (13, 13, 10, 7, 4)[i]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, long, wide, long * rng.choice((-.25, .25)), (NIGHT, BLUE, HAZE) if k % 2 else (TEAL, CYAN, WHITE))
    if i < 1:
        for share, tone in ((.8, CYAN), (.6, ICE), (.4, WHITE)):
            disc(c, OX, OY, r * share, ((1, tone),), .88)
    c.ink(INK)
    return c


def ripple(i):
    c = Canvas()
    r, w = (40, 66, 90, 110, 126)[i], (13, 13, 10, 7, 4)[i]
    a, d = np.arctan2((YY - OY) / .42, XX - OX), np.hypot(XX - OX, (YY - OY) / .42)
    wob = 3 * np.sin(a * 6 + i) + 2 * np.sin(a * 11 - i)
    for off, half, tone in ((0, 1, NAVY), (-.16, .72, BLUE), (-.3, .42, LILAC), (-.4, .18, CYAN)):
        c.put(np.abs(d - r - wob - off * w * np.where(YY > OY, 1.3, .9)) < w * half, tone)
    c.on &= np.sin(a * 5 + i * .7) < (1.1, 1.1, .8, .45, 0)[i]
    c.ink(INK)
    return c


def blot(i):
    c, r = Canvas(), (10, 8.4, 6.6, 4.4)[i]
    a = (.8, 1.2, 1.7, 2.2)[i]
    tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a + math.pi, r * 3, r, 2, (PITCH, NIGHT, NAVY))
    disc(c, OX + math.cos(a) * r * .3, OY + math.sin(a) * r * .3, r, ((1, NIGHT), (.8, NAVY), (.5, BLUE)))
    disc(c, OX - r * .24, OY - r * .16, r * .32, ((1, HAZE),))
    c.ink(INK)
    return c


def gleam(i):
    """A small four-pointed light of the deep."""
    c, r = Canvas(), (12, 10, 8, 5)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, TEAL), (.74, CYAN), (.42, WHITE)):
        c.put(np.sqrt(x / (r * share)) + np.sqrt(y / (r * share)) < 1.12, tone)
        c.put(np.hypot(x, y) < r * .42 * share, tone)
    c.ink(INK)
    return c


def main():
    counts = {'pool': (pool, 9), 'burst': (burst, 7), 'pop': (pop, 5), 'ripple': (ripple, 5), 'blot': (blot, 4), 'gleam': (gleam, 4)}
    bake('ink-drums', {**{f'arm-{kind}': [(arm, kind, i) for i in range(12)] for kind in ('side', 'back')}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
