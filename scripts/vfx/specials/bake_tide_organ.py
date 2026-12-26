"""Bakes the loudspeakers and the columns of water of the tide-song frog's special (MA24, move 201) into the pixel part pack
`tide-organ`.

    python scripts/vfx/specials/bake_tide_organ.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  horn-<way>        one of its golden swirl horns as a loudspeaker on a neck of shell, turned to R, DR, D, UR, U: comes out of
                    the floor (2), stands (1), sounds (2), goes to pieces (2); 7 each
  bar               a column of water in slices like the bar of an equaliser, 1 to 8 slices, a golden mark over it (8), falls (2); 10
  tower             the last column, as high as a house: shoots up (3), stands (2), falls to pieces (4); 9
  burst             the blow: water, hollow (7)
  wave              a ring of sound on the floor (6)
  drop              (4)
"""
import math
import random

import numpy as np

from bake_root_hands import VIEW, Scene, fling, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, rgb, tongue

INK, NIGHT, NAVY, BLUE, AZURE, SKY, ICE, WHITE = rgb('120f1c', '16235a', '24388c', '2f56c4', '3c8ef0', '62c4ff', 'b4ecff', 'ffffff')
UMBER, BRASS, GOLD, SUN, PALE = rgb('7a4a1c', 'c47e26', 'f6ae3c', 'ffd468', 'fff2bc')
TEAL, CREAM = rgb('2ba0bc', 'f6ecdc')
SHELL, RIM, HOT = (NIGHT, NIGHT, NAVY, BLUE, AZURE), (UMBER, BRASS, GOLD, SUN, PALE), (BRASS, GOLD, SUN, PALE, WHITE)
WAYS = {'R': 32, 'DR': 62, 'D': 90, 'UR': -32, 'U': -90}


def plate(s, at, face, r, who, paint):
    """A flat round plate in the scene that looks to `face`; `paint(u, v)` gives rows of (mask, colour)."""
    a, n = VIEW @ np.asarray(at, float), VIEW @ face
    side = unit(np.cross((0, 1.0, 0), face))
    up = np.cross(face, side)
    if n[2] < .05:
        return
    d = -(n[0] * (XX - OX - a[0]) + n[1] * (YY - OY - a[1])) / n[2]
    q = np.tensordot(VIEW.T, np.stack((XX - OX - a[0], YY - OY - a[1], d)), 1)
    u, v = np.tensordot(side, q, 1), np.tensordot(up, q, 1)
    on = (np.hypot(u, v) < r) & ((d + a[2] > s.deep) | (s.who < 20)) & ((d + a[2]) * .6 - (YY - OY) * .8 > s.floor)
    for mask, tone in paint(u, v):
        s.rgb[on & mask] = tone
    s.deep[on], s.who[on] = (d + a[2])[on], who


def horn(way, i):
    s, a = Scene(-1), math.radians(WAYS[way])
    sunk, loud = (120, 52, 0, 0, 0, 0, 0)[i], i in (3, 4)
    F = np.array((math.cos(a), .1, math.sin(a)))  # where it sounds to
    F = unit(F)
    S = unit(np.cross((0, 1.0, 0), F))
    U = np.cross(F, S)
    R, mid = 50 * (1.05 if i == 3 else 1), np.array((0, 122 - sunk, 0)) + F * 16
    # The neck: up from the floor in a bend, thicker and thicker to the mouth.
    line = [np.array((0, -6 - sunk, 0)) - F * 6, np.array((0, 34 - sunk, 0)) - F * 26, np.array((0, 84 - sunk, 0)) - F * 40, np.array((0, 118 - sunk, 0)) - F * 30, mid - F * 7]
    for j in range(70):
        k = j / 69
        x = k * (len(line) - 1)
        n = min(int(x), len(line) - 2)
        f = x - n
        p0, p1, p2, p3 = line[max(0, n - 1)], line[n], line[n + 1], line[min(len(line) - 1, n + 2)]
        p = .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)
        r = 15 + 5 * abs(math.sin(k * 11)) + 31 * max(0, k - .55) / .45 * (1 if k < .97 else .9)
        band = j % 14 > 10
        flat = 1 - .8 * max(0, min(1, (k - .72) / .26))
        s.egg(p, np.array((S * r, U * r, F * r * flat)), RIM if band else SHELL, 2 + (j // 14) * 2 + band)
    # Shells at its foot and golden thorns on its back.
    for k in range(7):
        b = k / 7 * math.tau + .4
        s.egg((math.cos(b) * 25, 5 - sunk, math.sin(b) * 25), np.eye(3) * (13 if k % 2 else 10), RIM if k % 2 else (NIGHT, NAVY, TEAL, SKY, ICE), 20 + k)
    for k, (h, back, long) in enumerate(((66, 52, 30), (102, 56, 36), (140, 34, 32))):
        s.spike(np.array((0, h - sunk, 0)) - F * back, -F + np.array((0, .5 + .35 * k, 0)), long, 11, 30 + k, RIM)
    # The rim, with six knobs, and the swirl in it.
    for k in range(90):
        b = k / 90 * math.tau
        s.egg(mid + (S * math.cos(b) + U * math.sin(b)) * R, np.eye(3) * 8.6, HOT if loud else RIM, 40)
    for k in range(3):
        b = math.pi / 2 + (k - 1) * .62
        s.spike(mid + (S * math.cos(b) + U * math.sin(b)) * (R + 6), S * math.cos(b) + U * math.sin(b), 25 if k == 1 else 18, 9, 41 + k, HOT if loud else RIM)

    def swirl(u, v):
        d, t = np.hypot(u, v) / R, np.arctan2(v, u) / math.tau
        coil = (d * 2.35 - t + i * .06) % 1
        yield d < 9, NIGHT if not loud else NAVY
        yield (d < .9) & (u * .6 - v * .8 > -.2 * R), NAVY if not loud else BLUE
        band = (coil < .56) & (d < .86) & (d > .1) | (d < .17)
        yield band, BLUE if not loud else AZURE
        yield band & (coil > .06) & (coil < .5) | (d < .15), AZURE if not loud else SKY
        yield band & (coil > .2) & (coil < .44) & (d < .8) | (d < .1), SKY if not loud else WHITE
        yield band & (coil > .3) & (coil < .4) & (u < 0) & (v > 0) & (d < .8), ICE if not loud else WHITE
    plate(s, mid + F * 1.5, F, R, 45, swirl)
    c = s.canvas()
    if i < 5:  # water round its foot
        for k in range(9):
            u = (k / 8 - .5) * 2
            x, y = OX + u * (64, 60, 48, 48, 48)[i], OY + (30, 26, 17, 17, 17)[i] - 17 * u * u
            tongue(c, x, y + 6, -1.57 + u * .8, (24, 19, 12)[min(i, 2)] + 5 * ((k + i) % 2), 8, 5 * u, (BLUE, SKY, WHITE))
    c.ink(INK)
    return fling(c, (.3, .72)[i - 5], 24, 5, (OX, OY - 80), 70, 110, OY + 24) if i > 4 else c


def foam(c, puffs, tones=(BLUE, SKY, ICE, WHITE)):
    """Billows of foam as one lit body: all of them dark, then less of them and lighter, up to the left."""
    for share, up, tone in zip((1, .84, .62, .36), (0, .1, .24, .4), tones):
        for x, y, r in puffs:
            disc(c, x - up * r * .6, y - up * r, r * share, ((1, tone),), .9)


def slice_(c, x, y, w, h, tones, turn=0):
    """A round slice of water: light and dark bands run down its side, its lid is bright. (x, y): the middle of its foot."""
    f, q = w * .27, (XX - x) / w
    round_ = f * np.sqrt(np.clip(1 - q * q, 0, 1))
    wob = np.sin(q * 5 + turn) * h * .07
    side = (np.abs(q) < 1) & (YY < y + round_ + wob) & (YY > y - h)
    lid = lambda k: np.hypot(q, (YY - y + h) / f) < k
    dark, mid, light, top, shine = tones
    c.put((np.abs(XX - x) < w + 2) & (YY < y + round_ + wob + 2) & (YY > y - h) | (np.hypot((XX - x) / (w + 2), (YY - y + h) / (f + 2)) < 1), INK)
    c.put(side, mid)
    angle = np.arcsin(np.clip(q, -1, 1))
    run = np.sin(angle * 7 + turn * 1.3 + (YY - y) / h * .8)
    c.put(side & ((q > .5) | (run < -.72) & (q > -.4)), dark)
    c.put(side & ((q < -.36) & (q > -.86) | (run > .8) & (q < .5)), light)
    c.put(side & (q < -.52) & (q > -.7), shine)
    c.put(side & (YY > y + round_ + wob - max(1.6, h * .16)), dark)
    c.put(lid(1), light)
    c.put(lid(.86) & (q + (YY - y + h) / f * .5 < .6), top)
    c.put(lid(.62) & ~lid(.46) & (q < .3), shine)


STEPS = ((NIGHT, NAVY, BLUE, AZURE, SKY), (NAVY, BLUE, AZURE, SKY, ICE), (BLUE, AZURE, SKY, ICE, WHITE), (AZURE, SKY, ICE, WHITE, WHITE))


def stack(c, n, w, h, gap, sway, all_, turn=0):
    """Slices on one another, the higher the lighter. Gives where its head is."""
    x, y = OX, OY
    for k in range(n):
        x, y = OX + sway * math.sin(k * .9), OY - k * (h + gap)
        slice_(c, x, y, w * (1 + .05 * math.sin(k * 1.7 + turn)), h, STEPS[min(3, k * 4 // all_)], turn + k * 1.9)
    return x, y - h


def splash(c, x, y, wide, tall, n, seed, thick, lean=.75, flat=0):
    """Water thrown up from (x, y): tongues of unlike length that bend outwards, and drops over them."""
    rng = random.Random(seed)
    for k in range(n):
        u = (k / (n - 1) - .5) * 2 + rng.uniform(-.06, .06)
        long = tall * rng.uniform(.5, 1.1) * (1 - .35 * abs(u))
        a = -1.57 + u * lean
        px, py = x + u * wide, y + flat * (1 - u * u)
        tongue(c, px, py, a, long, thick * rng.uniform(.7, 1.1), long * .34 * u, (BLUE, SKY, ICE) if k % 3 else (AZURE, ICE, WHITE))
        if k % 2:
            d, r = long * rng.uniform(1.12, 1.35), thick * rng.uniform(.26, .4)
            disc(c, px + math.cos(a) * d - math.sin(a) * long * .34 * u, py + math.sin(a) * d, r + .8, ((1, AZURE), (.6, WHITE)))


def bar(i):
    c = Canvas()
    n = i + 1 if i < 8 else (4, 2)[i - 8]
    x, y = stack(c, n, 19, 10, 5, (1.4, -1.4)[i % 2], 8, i * 2)
    splash(c, x, y + 1, 12, 15 + n, 5, i, 5)
    foam(c, [(x + u * 14, y + 2 + 3 * (1 - u * u), 5) for u in (-1, -.5, 0, .5, 1)])
    if i < 8:  # the golden mark
        yy = y - 25 - n * 1.2
        for g, h, t in ((21, 6, INK), (19, 4, BRASS), (17, 3, GOLD)):
            c.put((np.abs(XX - x) < g) & (np.abs(YY - yy) < h), t)
        c.put((np.abs(XX - x + 3) < 12) & (np.abs(YY - yy + 1.4) < 1.2), PALE)
    foam(c, [(OX + u * 23, OY + 10 - 8 * u * u, 6 + 1.6 * math.sin(u * 9 + i)) for u in (-1, -.66, -.33, 0, .33, .66, 1)])
    c.ink(INK)
    if i > 7:
        c.on &= shards((i - 7) * .3, 13, 4)
        c.ink(INK)
    return c


def tower(i):
    c = Canvas()
    n = (2, 5, 7, 7, 7, 6, 4, 2, 0)[i]
    x, y = stack(c, n, (54, 58, 62, 62, 62, 60, 56, 48, 0)[i], 17, 4.6, (0, 2, 3, 3, -3, 4, 5, 5, 0)[i], 7, i * 1.7) if n else (OX, OY)
    tall, wide = (34, 48, 42, 34, 37, 46, 54, 50, 30)[i], (46, 50, 52, 50, 50, 54, 58, 58, 60)[i]
    splash(c, x, y - 7, wide, tall, 9, 3 + i, 12)
    splash(c, x, y + 4, wide * .9, tall * .6, 7, 13 + i, 10, flat=9)
    foam(c, [(x + u * wide, y + 11 * (1 - u * u) - 1, 10 + 3 * math.sin(u * 8 + i)) for u in np.linspace(-1, 1, 11)])
    splash(c, OX, OY + 4, 70, (46, 44, 38, 24, 26, 34, 40, 36, 20)[i], 12, 23 + i, 11, .95, 18)
    foam(c, [(OX + u * 74, OY + 24 - 22 * u * u, (12 + 4 * math.sin(u * 9 + i)) * (1 if i < 7 else .8)) for u in np.linspace(-1, 1, 15)])
    c.ink(INK)
    if i > 5:
        c.on &= shards((.26, .46, .66)[i - 6], 20, 3)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(11)
    r = (52, 90, 104, 114, 121, 126, 129)[i]
    for row in (0, 1):
        for k in range(14):
            a = (k + .5 * row) / 14 * math.tau + rng.uniform(-.13, .13)
            start = r * (.1 if i < 2 else .5 + .06 * i)
            long = (r * rng.uniform(.68, 1.22) - start * .5) * (.68 if row else .9) * (1 if i < 3 else 1 - .13 * (i - 2))
            wide, curl = (18, 21, 18, 14, 10, 7, 4)[i] * (.8 if row else 1), long * rng.choice((-.3, .3))
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, long, wide, curl, (BLUE, SKY, WHITE) if row else (NAVY, AZURE, ICE))
            if not row and i > 0:
                d = min(start + long * rng.uniform(1.26, 1.5), 200)
                disc(c, OX + math.cos(a) * d - math.sin(a) * curl, OY + math.sin(a) * d * .86 + math.cos(a) * curl, wide * rng.uniform(.2, .34), ((1.2, AZURE), (.7, ICE)))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((.74, SKY), (.58, ICE), (.4, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .88) < r * share * (1 + .05 * np.sin(a * 7 + i) + .04 * np.sin(a * 12)), tone)
    c.ink(INK)
    return c


def wave(i):
    """A swell that runs outwards: a thick ring with a light back, broken where it gets thin."""
    c = Canvas()
    r, w = (34, 58, 80, 98, 112, 122)[i], (13, 14, 13, 10, 7, 4)[i]
    a, d = np.arctan2((YY - OY) / .42, XX - OX), np.hypot(XX - OX, (YY - OY) / .42)
    wob = 3.4 * np.sin(a * 7 + i) + 2 * np.sin(a * 13 - i)
    for off, half, tone in ((0, 1, BLUE), (-.16, .74, AZURE), (-.3, .46, SKY), (-.42, .2, WHITE)):
        c.put(np.abs(d - r - wob - off * w * np.where(YY > OY, 1.3, .9)) < w * half, tone)
    c.on &= np.sin(a * 5 + i * .5) < (1.1, 1.1, 1.1, .82, .45, 0)[i]
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (9, 7.6, 6, 4)[i]
    a = (.9, 1.3, 1.7, 2.1)[i]
    tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a + math.pi, r * 3.1, r, 0, (BLUE, AZURE, SKY))
    disc(c, OX + math.cos(a) * r * .3, OY + math.sin(a) * r * .3, r, ((1, BLUE), (.82, AZURE), (.56, SKY)))
    disc(c, OX - r * .2, OY - r * .1, r * .32, ((1, WHITE),))
    c.ink(INK)
    return c


def main():
    counts = {'bar': (bar, 10), 'tower': (tower, 9), 'burst': (burst, 7), 'wave': (wave, 6), 'drop': (drop, 4)}
    bake('tide-organ', {**{f'horn-{way}': [(horn, way, i) for i in range(7)] for way in WAYS}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
