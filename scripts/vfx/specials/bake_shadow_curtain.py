"""Bakes the theatre curtain of the reaper's special (AW28, move 389) into the pixel part pack `shadow-curtain`.

    python scripts/vfx/specials/bake_shadow_curtain.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  curtain           a heavy violet curtain on a rod of bone, behind the foe; it stands on the floor 90 below the pivot: the rod (1),
                    the cloth falls (3), hangs (2), a light goes on behind it (1), the shadow of a giant scythe: stands (1), is drawn
                    back (2), sweeps over it (2); cut and hot (1), the slit gapes (1), the lower part sinks (1), to pieces (3); 18
  burst             the blow: pale light along the cut, hollow (7)
  scrap, wisp, spark   torn cloth, flames of shadow, drops of light (4, 5, 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb, tongue

INK, BLACK, NIGHT, PLUM, VIOLET, LILAC = rgb('120a1a', '21152e', '35234c', '503474', '7248a8', 'a274dc')
DEEP, HAZE, MIST, ICE, CYAN, WHITE = rgb('45348c', '7868cc', 'aaa4f0', 'c8e0ff', '7eeefc', 'fbffff')
UMBER, TAN, BONE, CREAM, PURPLE, ORCHID = rgb('5a3c38', 'a87c64', 'e2bc98', 'fae6c8', '8a22e6', 'd078ff')
FLOOR, TOP, HALF = OY + 90, OY - 164, 134
DARK, LIT, SHADE = (INK, BLACK, NIGHT, PLUM, VIOLET, LILAC), (DEEP, HAZE, MIST, ICE, WHITE, WHITE), (INK, INK, BLACK, BLACK, NIGHT, NIGHT)
FALL = (0.0, 0.34, 0.7, 1)
POSE = {7: (-6, 34), 8: (14, 40), 9: (27, 44), 10: (-12, 20), 11: (-66, -14)}  # how far the scythe leans to the right; where its middle is


def cloth(i):
    """What part of the picture is cloth, and how light its folds are (0 to 5)."""
    fall = FALL[min(i, 3)]
    sway = (0, .5, -.4, .2, 0, .35)[i] if i < 6 else 0
    down = (YY - TOP) / (FLOOR - TOP)
    wave = 5 * sway * np.sin(down * 5 + 1) * down
    x = (XX - OX - wave) / (1 + 0.1 * down ** 2)  # it hangs a little wider below
    u = x / 27 + 0.24 * np.sin(x / 31 + 1) + 0.1 * np.sin(x / 13 + down * 3)
    f = u - np.floor(u)
    light = np.interp(f, (0, .1, .28, .46, .7, .9, 1), (0.2, 2.1, 4.7, 4.1, 2.6, 1.2, 0.2))
    light = light - 0.9 * np.clip((x / HALF) ** 2, 0, 1) + 0.35 * np.sin(np.floor(u) * 2.3) - 0.7 * np.clip(1 - (YY - TOP) / 60, 0, 1)
    hem = TOP + 8 + (FLOOR - TOP - 10) * fall + 5 * np.sin(f * math.pi) * (1 if fall == 1 else 2)
    return (np.abs(x) < HALF) & (YY > TOP + 2) & (YY < hem), light, hem, f


def paint(c, on, light, tones):
    level = np.clip(np.floor(light), 0, 5).astype(int)
    for k in range(6):
        c.put(on & (level == k), tones[k])


def scythe(lean, mid):
    """The shadow of the scythe as a mask: a crooked shaft, a head with thorns, a long blade to the left."""
    s, a = Canvas(), math.radians(lean)
    at = lambda x, y: (OX + mid + .82 * (x * math.cos(a) - (y + 122) * math.sin(a)), FLOOR - 98 + .82 * (x * math.sin(a) + (y + 122) * math.cos(a)))
    shaft = [(6, 10), (8, -60), (2, -120), (8, -172), (2, -204)]
    for p, q in zip(shaft, shaft[1:]):
        near_line(s, *at(*p), *at(*q), 5.4, WHITE)
    for x, y, r in ((8, -60, 8.5), (3, -118, 8), (7, -168, 9), (2, -202, 13)):
        near_line(s, *at(x, y - 1), *at(x, y + 1), r, WHITE)
    for k in range(6):  # thorns of the head
        b = -2.3 + k * 0.62
        s.poly([at(2 + 15 * math.cos(b - .4), -202 + 15 * math.sin(b - .4)), at(2 + 32 * math.cos(b), -202 + 32 * math.sin(b)), at(2 + 15 * math.cos(b + .4), -202 + 15 * math.sin(b + .4))], WHITE)
    back, edge = [], []
    for k in range(25):
        t = k / 24
        x, y = -4 - 158 * t ** .92, -214 - 20 * math.sin(t * math.pi * .8) + 92 * t ** 2.3
        w = 47 * (1 - t) ** .62 * (0.72 + .5 * t)
        back.append(at(x, y))
        edge.append(at(x + 5 + w * .3 * t, y + w))
    s.poly(back + edge[::-1], WHITE)
    s.poly([at(-30, -214), at(-62, -252), at(-70, -206)], WHITE)
    return s.on


def shift(c, mask, dx, dy):
    """The part of the picture under `mask`, moved."""
    on, col = c.on & mask, c.rgb.copy()
    out = Canvas()
    out.on, out.rgb = np.roll(on, (int(dy), int(dx)), (0, 1)), np.roll(col, (int(dy), int(dx)), (0, 1))
    return out


def lay(c, other):
    c.rgb[other.on], c.on[other.on] = other.rgb[other.on], True


def rod(c):
    y = TOP - 2
    for r, dy, tone in ((8.4, 0, INK), (6.4, 0, UMBER), (5.2, -.6, TAN), (3.2, -2, BONE), (1.2, -3, CREAM)):
        near_line(c, OX - 146, y + dy, OX + 146, y + dy, r, tone)
    for k in range(9):  # rings
        x = OX - 124 + k * 31
        for r, tone in ((5.6, INK), (4, TAN), (2.4, CREAM)):
            near_line(c, x - (r < 3), y - 6, x - (r < 3), y + 7, r, tone)
    for m in (-1, 1):  # at each end a hook like the head of its scythe
        x = OX + m * 152
        for grow, tone in ((2.4, INK), (0, TAN), (-2.2, BONE)):
            for b, long in ((-1.57, 30), (-.6, 25), (.5, 24), (1.57, 22)):
                px, py = math.cos(b) * m, math.sin(b)
                c.poly([(x - py * (8 + grow), y + px * (8 + grow)), (x + px * (long + grow * 1.6), y + py * (long + grow * 1.6)), (x + py * (8 + grow), y - px * (8 + grow))], tone)
        for r, tone in ((13, INK), (11, TAN), (9.4, BONE), (6.8, INK), (5.2, PURPLE)):
            c.put(np.abs(XX - x) + np.abs(YY - y) < r * 1.25, tone)
        c.put(np.abs(XX - x + 1.5) + np.abs(YY - y + 2) < 3, ORCHID)


def pelmet(c, bright):
    """Three swags of cloth over the top, with a seam of bone and tassels."""
    for k in (0, 2, 1):
        mid, wide = OX + (k - 1) * 88, 51
        u = (XX - mid) / wide
        low = TOP + 14 + 34 * np.sqrt(np.clip(1 - u * u, 0, 1)) * (1.12 if k == 1 else 1)
        on = (np.abs(u) < 1) & (YY > TOP + 4) & (YY < low)
        c.put((np.abs(u) < 1.05) & (YY > TOP + 3) & (YY < low + 5), INK)
        c.put((np.abs(u) < 1) & (YY > TOP + 4) & (YY < low + 2.6), TAN)
        c.put((np.abs(u) < 1) & (YY > TOP + 4) & (YY < low + 1), CREAM if k < 2 else BONE)
        c.put(on & (YY < low - 3), INK)
        q = np.clip((YY - TOP - 4) / (low - TOP - 8 + .01), 0, 1)
        fold = np.abs(((q * 3.2 + .5 * u * u) % 1) - .4)
        c.put(on & (YY < low - 4.5), BLACK)
        c.put(on & (YY < low - 4.5) & (fold < .34), NIGHT if not bright else PLUM)
        c.put(on & (YY < low - 4.5) & (fold < .2) & (u < .74), PLUM if not bright else VIOLET)
        c.put(on & (YY < low - 4.5) & (fold < .08) & (u < .3) & (u > -.85), VIOLET if not bright else LILAC)
    for x in (OX - 132, OX - 44, OX + 44, OX + 132):
        for r, long, tone in ((8, 30, INK), (6, 28, TAN), (4, 26, BONE), (1.4, 22, CREAM)):
            near_line(c, x - (r < 5) * 1, TOP + 16, x - (r < 5) * 1, TOP + 10 + long, r * .7, tone)
            c.dot(x, TOP + 14, 10, lambda X, Y: np.hypot(X - x + (r < 5), Y - TOP - 14 + (r < 5)) < r, tone)


def curtain(i):
    c = Canvas()
    on, light, hem, f = cloth(min(i, 5) if i < 6 else 4)
    if i:
        c.put(on, INK)
        paint(c, on, light, DARK)
        lamp = np.hypot((XX - OX) / 122, (YY - FLOOR + 122) / 118)
        if i == 6:
            paint(c, on & (lamp < .7), light, DARK[1:] + (ORCHID,))
            paint(c, on & (lamp < .52), light, LIT)
        elif i > 6:
            paint(c, on & (lamp < 1.12), light, (BLACK, NIGHT, PLUM, VIOLET, LILAC, MIST))
            paint(c, on & (lamp < 1), light, LIT)
        if i in POSE:
            dark = scythe(*POSE[i])
            if i > 9:  # the sweep leaves streaks
                lean, mid = POSE[i]
                for back in range(12, 0, -1):
                    trail, far = scythe(lean + back * 3.4, mid + back * 1.8), np.hypot(XX - OX - mid, YY - FLOOR + 98)
                    c.put(on & trail & (far > 62) & (np.floor(far / 7) % 3 < 3 - back / 5) & (lamp < 1.12), HAZE if back > 5 else DEEP)
            paint(c, on & grown(dark) & (lamp < 1.3), light, (NIGHT, PLUM, PLUM, VIOLET, VIOLET, HAZE))
            paint(c, on & dark, light, SHADE)
        # The hem: a band of bone thread and a fringe.
        for lo, hi, tone in ((22, 0, INK), (20, 11, TAN), (18, 13, BONE)):
            c.put(on & (YY > hem - lo) & (YY <= hem - hi), tone)
        c.put(on & (YY > hem - 18) & (YY < hem - 13) & (f > .2) & (f < .5), CREAM)
        c.put(on & (YY > hem - 10) & (np.floor(XX / 3) % 2 == 0), TAN)
        c.put(on & (YY > hem - 10) & (np.floor(XX / 3) % 2 == 0) & (f > .15) & (f < .5), BONE)
    if i > 11:
        # The cut runs from high on the right to low on the left, bent like the way of the blade.
        x = XX - OX
        s = YY - (FLOOR - 112 - x * 0.52 + 0.0011 * x * x)
        if i == 12:
            c.put(c.on & (np.abs(s) < 15), PURPLE)
            for wide, tone in ((11, LILAC), (8, CYAN), (5, WHITE)):
                c.put((np.abs(s) < wide * np.clip(1 - np.abs(x / 160) ** 3, 0, 1)) & (np.abs(x) < 160), tone)
        else:
            for wide, tone in ((9, PURPLE), (5.4, CYAN), (2.6, WHITE)):
                c.put(c.on & (np.abs(s) < wide - (i > 14) * 3), tone)
            gap = {13: 7, 14: 11, 15: 12, 16: 13, 17: 14}[i]
            up, low = shift(c, s < 0, -gap * .4, -gap * .5), shift(c, s >= 0, gap * .8, {13: 12, 14: 30, 15: 48, 16: 60, 17: 70}[i])
            c = Canvas()
            low.on &= YY < FLOOR - 1 + 3 * np.sin(XX * .3)
            low.ink(INK), up.ink(INK)
            lay(c, low), lay(c, up)
    pelmet(c, i > 6) if i else None
    rod(c)
    if i > 14:
        c.on &= shards((i - 14) * 0.25, 26, 4)
    c.ink(INK)
    return c


def burst(i):
    """Light that breaks through the slit: long to both sides of the cut."""
    c, rng = Canvas(), random.Random(4)
    r, tilt = (52, 86, 88, 97, 106, 113, 119)[i], math.radians(-28)
    n = 26
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-.08, .08)
        along = abs(math.cos(a - tilt)) ** 3
        start, long = r * (.2 if i < 2 else .5 + .07 * i), r * (.36 + .62 * along + rng.uniform(0, .18)) * (1 if i < 4 else .6)
        tones = (PURPLE, ORCHID, WHITE) if k % 3 == 0 else (HAZE, CYAN, WHITE) if k % 3 == 1 else (NIGHT, PLUM, VIOLET)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, a, long, (20, 19, 14, 11, 8, 6, 4)[i], 5 * (1 if k % 2 else -1), tones)
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        q = np.hypot(XX - OX, (YY - OY) / .92) / (1 + .2 * np.abs(((a * 12 / math.tau) % 1) * 2 - 1))
        for share, tone in ((.78, PURPLE), (.68, HAZE), (.56, CYAN), (.42, WHITE)):
            c.put(q < r * share, tone)
    c.ink(INK)
    return c


def scrap(i):
    """A torn piece of the cloth that turns over."""
    c, a = Canvas(), i * .8 + .3
    p = lambda x, y: (OX + (x * math.cos(a) - y * math.sin(a)) * 1.2, OY + (x * math.sin(a) + y * math.cos(a)) * (1.1, .7, 1, .5)[i])
    c.poly([p(-13, -8), p(-2, -10), p(12, -5), p(9, 2), p(14, 9), p(2, 6), p(-6, 11), p(-10, 3)], (PLUM, NIGHT, VIOLET, PLUM)[i])
    c.poly([p(-11, -6), p(-2, -8), p(0, 5), p(-6, 9), p(-8, 2)], (VIOLET, PLUM, LILAC, VIOLET)[i])
    c.poly([p(12, -5), p(9, 2), p(14, 9), p(9, 7), p(5, 1), p(8, -5)], BONE if i % 2 else CYAN)
    c.ink(INK)
    return c


def wisp(i):
    c = Canvas()
    for s, tall in ((-9, .6), (9, .7), (0, 1)):
        tongue(c, OX + s, OY + 14, -math.pi / 2 + s * .03, (22, 36, 44, 36, 20)[i] * tall, (10, 13, 12, 8, 4)[i], (9, -9, 10, -10, 7)[i], (BLACK, PLUM, VIOLET) if i < 4 else (NIGHT, PLUM, PLUM))
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (8, 6.4, 4.8, 3)[i]
    for share, tone in ((1, PURPLE), (.74, CYAN), (.42, WHITE)):
        c.put(np.sqrt(np.abs(XX - OX) / .7) + np.sqrt(np.abs(YY - OY)) < math.sqrt(r * share * 1.7), tone)
    c.ink(INK)
    return c


def main():
    counts = {'curtain': (curtain, 18), 'burst': (burst, 7), 'scrap': (scrap, 4), 'wisp': (wisp, 5), 'spark': (spark, 4)}
    bake('shadow-curtain', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
