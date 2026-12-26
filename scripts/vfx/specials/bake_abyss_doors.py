"""Bakes the doors of the octopus priestess's special (AW17, move 356) into the pixel part pack `abyss-doors`.

    python scripts/vfx/specials/bake_abyss_doors.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  door-<way>        a round door of violet stone with carved gold, the pivot is its middle; `side` looks to the right, `front` to
                    the viewer and down: shut (1), ajar (1), open, an eye behind it (1), the eye looks up (1), it blinks (1), it
                    stares (1), slams shut (1), goes to pieces (2); 9 each
  arm-<way>         the tentacle out of a door (same pivot), to the right (`side`), down to the right (`high`), down (`top`): sways
                    (2), draws back (1), strikes (1), coils (1), slips back (1); 6 each
  seal              five marks on the floor round the foe: light up (3), glow (2), go out (2); 7
  burst, pop        the blow, hollow (7), and a smaller one for each later hit (5)
  chip, drop        what flies (4 each)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, PITCH, NIGHT, PLUM, VIOLET, LILAC, HAZE, WHITE = rgb('120a1e', '231338', '3b2168', '5b3a9c', '7e54c4', 'b97cf4', 'e6c4ff', 'ffffff')
UMBER, BRONZE, GOLD, SAND, CREAM = rgb('6e4026', 'b07640', 'eeae62', 'fccf90', 'fff0cc')
WINE, CORAL, BLUSH = rgb('8c2442', 'ee5262', 'ffa09a')
DEEP, TEAL, MINT = rgb('1f4c62', '4a94ac', 'a0dce4')
STONE, TRIM, SKIN = (PITCH, NIGHT, PLUM, VIOLET, LILAC), (UMBER, BRONZE, GOLD, SAND, CREAM), (NIGHT, PLUM, VIOLET, VIOLET, LILAC)
CUP, HOLE, CLAW = (PLUM, VIOLET, LILAC, LILAC, HAZE), (NIGHT, NIGHT, PLUM, PLUM, VIOLET), (DEEP, DEEP, TEAL, TEAL, MINT)
UP = np.array((0, 1.0, 0))
R = 43


def door(way, i):
    s, yaw = Scene(INK, .22), math.radians(44 if way == 'side' else 0)
    tilt = math.radians(-6 if way == 'side' else -26)
    n0, e = np.array((math.sin(yaw), 0, math.cos(yaw))), np.array((math.cos(yaw), 0, -math.sin(yaw)))
    n, v = n0 * math.cos(tilt) + UP * math.sin(tilt), UP * math.cos(tilt) - n0 * math.sin(tilt)
    ring = lambda t, r, h: (np.cos(t)[:, None] * e + np.sin(t)[:, None] * v) * np.asarray(r)[..., None] + n * np.asarray(h)[..., None]
    # The frame: a thick ring of stone, ribs carved across it, gold inside and outside.
    t, b = [q.ravel() for q in np.meshgrid(np.linspace(0, math.tau, 900, endpoint=False), np.linspace(-.6, math.pi + .6, 90))]
    rib = np.abs((t / math.tau * 20) % 1 - .5)
    r, h = R + 9 + np.cos(b) * (9 + 1.6 * (rib > .16)), np.sin(b) * (12 + 2 * (rib > .16))
    normal = np.cos(b)[:, None] * ring(t, np.ones(len(t)), np.zeros(len(t))) + np.sin(b)[:, None] * n
    s.sheet(ring(t, r, h), normal, (STONE, HOLE, TRIM), 1, rows=np.where(rib < .1, 1, np.where((np.abs(b - 1.57) < .24) & (rib > .3), 2, 0)))
    for r0, w in ((R + 1, 3.4), (R + 18, 3)):
        s.limb([(math.cos(q) * e + math.sin(q) * v) * r0 + n * 7 for q in np.linspace(0, math.tau, 44)], [w] * 44, 2, TRIM)
    for k in range(5):  # five horns of gold on it, a stone of coral between
        q = k * math.tau / 5 + math.pi / 2
        out = math.cos(q) * e + math.sin(q) * v
        s.spike(out * (R + 16) + n * 4, out + n * .1, 21, 7.5, 3 + k, TRIM, bend=np.cross(n, out) * 7)
        q += math.pi / 5
        s.egg((math.cos(q) * e + math.sin(q) * v) * (R + 10) + n * 12, 5, (WINE, WINE, CORAL, CORAL, BLUSH), 9)
    if 0 < i < 6 or i > 6:  # the eye in the dark behind it
        x, y = [q.ravel() for q in np.meshgrid(np.arange(-R, R, .4), np.arange(-R, R, .4))]
        on = np.hypot(x, y) < R
        x, y = x[on], y[on]
        wide = (18, 18, 25, 25, 9, 31, 0, 25, 25)[i]
        edge = wide * (1 - (np.abs(x) / 40) ** 1.9)
        eye = np.abs(y) < edge
        dx, dy = ((0, 0), (0, 0), (5, -3), (-3, 5), (3, -2), (6, -4), (0, 0), (0, 0), (0, 0))[i]
        d = np.hypot(x - dx, y - dy)
        rows = np.where(np.abs(np.sin(np.arctan2(y, x) * 5 + np.hypot(x, y) * .16)) < .2, 1, 0)
        rows = np.where(np.abs(y) < edge + 5, 2, rows)
        rows = np.where(eye, 3, rows)
        rows = np.where(eye & (np.abs(y) > edge - 4), 4, rows)
        for lim, tone in ((20, 5), (17, 6), (12, 7)):
            rows = np.where(eye & (d < lim), tone, rows)
        rows = np.where(eye & (np.abs(x - dx) < 12) & (np.abs(y - dy) < (4.4 if i != 5 else 3)), 0, rows)  # the flat pupil of an octopus
        rows = np.where(eye & (np.hypot(x - dx + 7, y - dy - 8) < 3.6), 8, rows)
        tones = [(q,) * 5 for q in (INK, NIGHT, PLUM, HAZE, LILAC, WINE, CORAL, SAND, WHITE)] if i != 5 else [(q,) * 5 for q in (INK, PLUM, LILAC, WHITE, HAZE, CORAL, SAND, CREAM, WHITE)]
        s.sheet(x[:, None] * e + y[:, None] * v - n * 2, np.tile(n, (len(x), 1)), tones, 10, rows=rows)
    # The leaf on its hinge, a coil carved into it.
    turn = math.radians((0, 40, 1, 1, 1, 1, 0, 1, 1)[i] * (1 if i in (0, 1, 6) else (152 if way == 'side' else 128) + (i == 5) * 6))
    e2, n2 = e * math.cos(turn) + n * math.sin(turn), n * math.cos(turn) - e * math.sin(turn)
    mid = -e * (R + 1) + n * 9 + e2 * R
    x, y = [q.ravel() for q in np.meshgrid(np.arange(-R, R, .45), np.arange(-R, R, .45))]
    d = np.hypot(x, y)
    on = d < R - 1
    x, y, d = x[on], y[on], d[on]
    coil = (d / 9.5 - np.arctan2(y, x) / math.tau) % 1
    rows = np.where((d > R - 7) | (d < 6), 1, np.where((coil < .3) & (d < R - 9), 2 if i == 6 else 1, np.where((coil < .48) & (d < R - 9), 3, 0)))
    for side in (1, -1):
        s.sheet(mid + x[:, None] * e2 + y[:, None] * v + n2 * side * 4, n2 * side + (x[:, None] * e2 + y[:, None] * v) * .008, (STONE, TRIM, (CORAL, CORAL, BLUSH, BLUSH, WHITE), HOLE), 12, rows=rows)
    q = np.linspace(0, math.tau, 1100)
    out = np.cos(q)[:, None] * e2 + np.sin(q)[:, None] * v
    for z in np.arange(-4, 4.1, .5):
        s.sheet(mid + out * (R - 1) + n2 * z, out, TRIM, 13)
    c = s.canvas()
    if i > 6:
        c.on &= shards((.32, .7)[i - 7], 26, 8)
        c.ink(INK)
    return c


#        how far the arm turns at its root, in the middle, near the point, at the point (degrees; + is clockwise), and how long it is
POSES = ((-34, 40, -70, -330, 158), (30, -44, 60, 330, 158), (-30, 96, -80, -340, 128), (6, -7, 5, -10, 158), (-40, 50, 150, 420, 176), (10, 40, -60, -200, 74))


def arm(way, i):
    s, base = Scene(INK, .18), {'side': 6, 'high': 47, 'top': 90}[way]
    *turns, long = POSES[i]
    if i == 3:
        long = {'side': 132, 'high': 154, 'top': 146}[way]
    n, p, rows = 130, np.array((0.0, 0.0, 6.0)), []
    if way == 'side':
        p[0] = 8
    for j in range(n):
        k = j / (n - 1)
        a = math.radians(base + np.interp(k, (0, .33, .66, 1), turns))
        d = np.array((math.cos(a), -math.sin(a), 0))
        rows.append((k, p.copy(), d, np.array((-math.sin(a), -math.cos(a), 0))))
        p = p + (d * .98 + np.array((0, 0, .18))) * long / n
    thick = {5: .8}.get(i, 1)
    fat = lambda k: (2.6 + 15.5 * (1 - k) ** (.8 if i != 3 else .62)) * thick
    dark = (INK, INK, PITCH, NIGHT, NIGHT)
    for k, q, d, low in rows:
        s.egg(q, fat(k), dark if k < .07 else STONE if k < .15 else CLAW if k > .9 else SKIN, 3 if k > .9 else 2)
    m, k = 0, .17
    while k < .84:  # suckers in two rows, on its lower side and to the viewer
        _, q, d, low = rows[int(k * (n - 1))]
        f, r = unit(low * (.75 if m % 2 else .2) + np.array((0, 0, .8))), fat(k)
        w = r * .5
        side = np.cross(d, f)
        s.egg(q + f * r * .8, np.array((side * w, d * w, f * w * .6)), (VIOLET, LILAC, LILAC, HAZE, HAZE), 20 + m)
        s.egg(q + f * (r * .8 + w * .36), np.array((side * w * .5, d * w * .5, f * w * .4)), HOLE, 50 + m)
        m, k = m + 1, k + w * 1.15 / long
    return s.canvas()


def seal(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / .5
    d, a = np.hypot(x, y), np.arctan2(y, x)
    hot = (0, 1, 2, 1, 2, 1, 0)[i]
    lit = ((PLUM, VIOLET), (VIOLET, LILAC), (LILAC, HAZE))[hot]
    until = (.34, .68, 1.1)[i] if i < 3 else 1.1
    done = ((a + math.pi / 2) % math.tau) / math.tau < until
    c.put((d < 136) & (d > 108) & done, NIGHT)
    c.put((np.abs(d - 132) < 3) & done, lit[0])
    c.put((np.abs(d - 112) < 2.4) & done, lit[0])
    c.put((np.abs(d - 122) < 5) & (np.abs((a / math.tau * 40) % 1 - .5) < .2) & (np.sin(a * 13) > -.5) & done, lit[1])
    for k in range(5):  # an eye at each of the five places
        q = -math.pi / 2 + k * math.tau / 5
        if (k + .3) / 5 > until:
            continue
        ex, ey = math.cos(q) * 122, math.sin(q) * 122
        lens = np.abs(y - ey) / 17 + (np.abs(x - ex) / 27) ** 2
        for lim, tone in ((1.3, INK), (1.1, BRONZE), (.82, GOLD if hot else BRONZE), (.6, NIGHT)):
            c.put(lens < lim, tone)
        c.put(np.hypot(x - ex, y - ey) < 9, CORAL if hot else WINE)
        c.put(np.hypot(x - ex, y - ey) < 4, CREAM if hot == 2 else INK)
    c.ink(INK)
    if i > 4:
        c.on &= shards((.36, .7)[i - 5], 20, 3)
        c.ink(INK)
    return c


def hooks(c, r, n, start, share, wide, seed, rows, flat=.9):
    """Bent points round a hole, like arms that are thrown off."""
    rng = random.Random(seed)
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-.1, .1)
        long = r * rng.uniform(.78, 1.14) * share
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * flat, a - .3, long, wide * rng.uniform(.8, 1.15), long * .34, rows[k % len(rows)])


def burst(i):
    c = Canvas()
    r = (60, 98, 110, 120, 127, 131, 134)[i]
    hooks(c, r, 15, r * (.12 if i < 2 else .48 + .07 * i), (.94, .92, .74, .6, .46, .32, .2)[i], (21, 24, 20, 15, 11, 8, 5)[i], 7, ((NIGHT, PLUM, LILAC), (PLUM, VIOLET, HAZE), (WINE, CORAL, CREAM)))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((.76, VIOLET), (.62, LILAC), (.47, HAZE), (.3, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .9) < r * share * (1 + .09 * np.sin(a * 9 + i)), tone)
    c.ink(INK)
    return c


def pop(i):
    c = Canvas()
    r = (36, 50, 58, 64, 68)[i]
    hooks(c, r, 9, r * (.12 if i < 1 else .46 + .1 * i), (.95, .8, .62, .44, .26)[i], (14, 14, 11, 8, 5)[i], 5, ((WINE, CORAL, CREAM), (PLUM, LILAC, WHITE)))
    if i < 1:
        for share, tone in ((.8, LILAC), (.6, HAZE), (.4, WHITE)):
            disc(c, OX, OY, r * share, ((1, tone),), .9)
    c.ink(INK)
    return c


def chip(i):
    c, a, r = Canvas(), i * .8 + .2, (9, 8, 7, 5)[i]
    p = lambda f, w: (OX + math.cos(a) * f * r - math.sin(a) * w * r, OY + math.sin(a) * f * r + math.cos(a) * w * r)
    gold = i % 2
    c.poly([p(-1, -.5), p(.1, -.9), p(1.1, .1), p(.2, .8), p(-.9, .5)], BRONZE if gold else NIGHT)
    c.poly([p(-1, -.5), p(.1, -.9), p(1.1, .1), p(-.1, .1)], SAND if gold else VIOLET)
    c.poly([p(-1, -.5), p(-.1, .1), p(-.9, .5)], GOLD if gold else PLUM)
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (9, 7.6, 6, 4)[i]
    a = (.8, 1.2, 1.7, 2.2)[i]
    tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a + math.pi, r * 3, r, 2, (NIGHT, PLUM, VIOLET))
    disc(c, OX + math.cos(a) * r * .3, OY + math.sin(a) * r * .3, r, ((1, PLUM), (.8, VIOLET), (.45, LILAC)))
    disc(c, OX - r * .24, OY - r * .16, r * .3, ((1, WHITE),))
    c.ink(INK)
    return c


def main():
    clips = {**{f'door-{way}': [(door, way, i) for i in range(9)] for way in ('side', 'front')}, **{f'arm-{way}': [(arm, way, i) for i in range(6)] for way in ('side', 'high', 'top')}}
    clips.update({name: [(maker, i) for i in range(n)] for name, maker, n in (('seal', seal, 7), ('burst', burst, 7), ('pop', pop, 5), ('chip', chip, 4), ('drop', drop, 4))})
    bake('abyss-doors', clips)


if __name__ == '__main__':
    main()
