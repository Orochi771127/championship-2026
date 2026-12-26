"""Bakes the pinwheel of the swift-wind wolf's special (MA11, move 174) into the pixel part pack `wind-mill`.

    python scripts/vfx/specials/bake_wind_mill.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  form              the ribbons of its ears wind into a wheel round an amber (6)
  wheel, fast       the pinwheel, eight bent ribbons, seen a little from above: one turn of a quarter (8), the same with streaks
                    of speed (4)
  apart             the ribbons let go and fly off (5)
  cut-<way>         one long cut through the foe, to R, DR, D, UR (4 each)
  burst             a small whirl of cuts, hollow (6)
  gust-<way>        wind that trails behind the wheel, the same ways (4 each)
  scrap, spark      bits of ribbon, points of light (6 and 4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, COAL, DUSK, PLUM, ASH = rgb('17121c', '2c2632', '443b4c', '62566a', '8a7c90')
RUST, BURNT, ORANGE, FLAME, APRICOT = rgb('7c2c14', 'c24a18', 'f2701e', 'ff9640', 'ffc88a')
SAND, BONE, CREAM, SNOW = rgb('b49a88', 'dcc6b0', 'fbe8d2', 'fffaf2')
GOLD, SUN, WHITE = rgb('ffb42c', 'ffe07c', 'ffffff')
JET, FIRE, IVORY = (COAL, COAL, DUSK, PLUM, ASH), (RUST, BURNT, ORANGE, FLAME, APRICOT), (SAND, SAND, BONE, CREAM, SNOW)
FLAT = .74


def ribbons(c, turn, long, twist=1.0, out=0.0, fat=1.0, count=8, bright=0.0):
    """Bent ribbons round a middle. Each has a lit half and a folded dark half, a band with an eye on it and a split tail."""
    for k in range(count):
        a0 = turn + k * math.tau / 8
        mx, my = OX + math.cos(a0 + .8) * out, OY + math.sin(a0 + .8) * out * FLAT
        dx, dy = XX - mx, (YY - my) / FLAT
        r, a = np.hypot(dx, dy), np.arctan2(dy, dx)
        q = r / long
        bend = a0 + twist * 1.15 * np.clip(q, 0, 1.1) ** 1.25
        off = ((a - bend + math.pi) % math.tau - math.pi) * r  # how far to the side of its middle line
        wide = (4 + 21 * np.sin(np.clip(q, 0, 1) ** .9 * 2.5) ** .9) * fat * long / 104
        tail = 1 - .16 * (1 - np.abs(off) / np.maximum(wide, 1))  # its end is split
        on = (q < tail) & (np.abs(off) < wide) & (r > 3)
        f = Canvas()
        light = .5 - .34 * np.sin(a + .7) + np.where(off < 0, .26, -.3) + bright - .1 * (q < .3)
        first, second = (FIRE, JET) if k % 2 else (JET, FIRE)
        zone = np.select([q < .3, q < .74, q < .8], [0, 1, 2], 3)
        for part, tones in ((0, first), (1, second), (2, IVORY), (3, first)):
            for lo, tone in zip((-9, .1, .36, .66, .96), tones):
                f.put(on & (zone == part) & (light > lo), tone)
        for lo, tone in zip((-9, .3, .6), (SAND, BONE, CREAM)):  # a cream hem
            f.put(on & (np.abs(off) > wide - 3.6) & (q > .24) & (light > lo), tone)
        eye = np.abs(r - long * .53) / 1.25 + np.abs(off + 1)
        for size, tone in ((13, INK), (11.4, CREAM), (7.4, PLUM if not k % 2 else ORANGE), (3.4, INK)):
            f.put(on & (eye < size * long / 104), tone)
        c.put(grown(f.on), INK)
        c.rgb[f.on] = f.rgb[f.on]


def amber(c, r, bright=False):
    for share, off, tone in ((1.5, 0, INK), (1.36, 0, BURNT), (1.2, -.6, GOLD), (1, 0, RUST), (.88, 0, BURNT), (.74, -1, ORANGE), (.5, -2.4, GOLD), (.24, -4, WHITE)):
        c.dot(OX + off, OY + off, r * share + 1, lambda X, Y: np.hypot(X - OX - off, Y - OY - off) < r * share, SUN if bright and .4 < share < .9 else tone)


def form(i):
    c = Canvas()
    ribbons(c, -1.9 + i * .62, (34, 52, 70, 84, 96, 104)[i], (.4, .7, 1.5, 1.4, 1.2, 1.05)[i], 0, (.62, .66, .74, .84, .94, 1)[i], (2, 4, 6, 8, 8, 8)[i])
    amber(c, (7, 9, 10, 11, 12, 13)[i])
    c.ink(INK)
    return c


def streaks(c, turn, r0, tones, count=8, long=.5, w=3.4, seed=1):
    """Arcs of speed on the wheel's rim, thick at the head."""
    rng = random.Random(seed)
    dx, dy = XX - OX, (YY - OY) / FLAT
    r, a = np.hypot(dx, dy), np.arctan2(dy, dx)
    for k in range(count):
        head = turn + k * math.tau / count + rng.uniform(-.1, .1)
        back = (head - a) % math.tau
        rr, l = r0 + rng.uniform(-7, 9), long * rng.uniform(.7, 1.2)
        f = Canvas()
        for share, tone in zip((1, .56), tones):
            f.put((back < l) & (np.abs(r - rr) < w * share * np.clip(1 - back / l, 0, 1) ** .7), tone)
        c.put(grown(f.on), INK)
        c.rgb[f.on] = f.rgb[f.on]


def wheel(i):
    c = Canvas()
    ribbons(c, i * math.pi / 16, 104)
    amber(c, 13)
    c.ink(INK)
    return c


def fast(i):
    c, turn = Canvas(), i * math.pi / 8 + .1
    ribbons(c, turn, 104, 1.22, 0, 1.04, 8, .14)
    streaks(c, turn + 1.32, 112, (CREAM, WHITE), 8, .62, 5, 2)
    streaks(c, turn + .9, 78, (APRICOT, WHITE), 8, .4, 3.4, 5)
    amber(c, 14, True)
    c.ink(INK)
    return c


def apart(i):
    c = Canvas()
    ribbons(c, .3 + i * .36, (100, 92, 78, 60, 40)[i], (.9, .6, .3, 0, -.3)[i], (12, 40, 66, 88, 108)[i], (1, .84, .66, .5, .36)[i])
    c.ink(INK)
    return c


WAYS = {'R': 0, 'DR': 40, 'D': 90, 'UR': -40}


def cut(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    f, s = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    long, fat, gone = (118, 142, 146, 148)[i], (9, 11, 7, 3.4)[i], (0, 0, .36, .7)[i]
    bow = s + 15 - 15 * (f / long) ** 2
    k = np.clip(((f + long) / (2 * long) - gone * .8) / (1 - gone * .8), 0, 1)
    body = np.sin(k ** 1.5 * math.pi)
    on = np.abs(f) < long
    for share, tone in ((1.5, BURNT), (1.12, FLAME), (.8, CREAM), (.46, WHITE)):
        c.put(on & (np.abs(bow - 15) < fat * share * body), tone)
    for m, (off, l0, l1) in enumerate(((-22, -.5, .7), (20, -.7, .44), (34, -.2, .6))):  # thinner ones beside it
        l0 += gone * (l1 - l0)
        kk = np.clip((f / long - l0) / (l1 - l0), 0, 1)
        beside = (f / long > l0) & (f / long < l1)
        for share, tone in ((1, ORANGE if m % 2 else BONE), (.5, WHITE)):
            c.put(beside & (np.abs(s - off - 8 * (f / long) ** 2) < fat * .42 * share * np.sin(kk * math.pi)), tone)
    c.ink(INK)
    return c


def burst(i):
    c = Canvas()
    r, w = (44, 66, 80, 92, 101, 108)[i], (15, 16, 12, 9, 6, 3.4)[i]
    dx, dy = XX - OX, (YY - OY) / .88
    d, a = np.hypot(dx, dy), np.arctan2(dy, dx)
    for k in range(9):
        q = ((a - k * math.tau / 9 - i * .35 + math.pi) % math.tau - math.pi) / .52  # along the arm
        line = r * (1 + .36 * q) + (6 if k % 3 else -6)
        for share, tone in zip((1, .62, .26), (BURNT, FLAME, WHITE) if k % 3 else (SAND, CREAM, WHITE)):
            c.put((np.abs(q) < 1) & (np.abs(d - line) < w * share * np.cos(np.clip(q, -1, 1) * math.pi / 2) ** .8), tone)
    if i < 2:
        jags = .7 + .3 * np.abs((a / math.tau * 9 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.84, FLAME), (.66, APRICOT), (.46, WHITE)):
            c.put(d < r * share * jags, tone)
    c.ink(INK)
    return c


def gust(way, i):
    c, rng, a = Canvas(), random.Random(2), math.radians(WAYS[way])
    f, s = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    for k in range(5):
        x0, y0, l = -(30, 66, 96, 108)[i] + rng.uniform(-20, 20), -26 + k * 12, rng.uniform(56, 104) * (.8, 1, .9, .56)[i]
        q = np.clip((f - x0) / l, 0, 1)
        y = y0 + 4 * np.sin(f * .06 + k * 2 + i * .8)
        w = (3.8, 4.6, 3.6, 2)[i] * np.sin(q ** 1.6 * math.pi)
        for share, tone in ((1, BONE if k % 2 else FLAME), (.5, WHITE)):
            c.put((f > x0) & (f < x0 + l) & (np.abs(s - y) < w * share), tone)
    c.ink(PLUM)
    return c


def scrap(i):
    """A bit of ribbon that flutters: it bends and shows its other side."""
    c, a = Canvas(), i * 1.05 + .3
    f, s = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    w = (8, 6, 3.6, 7, 5, 3.2)[i]
    s = s - 4 * np.sin(f * .17 + i)
    on = (np.abs(f) < 17) & (np.abs(s) < w) & (np.abs(f) < 17 - 5 * (1 - np.abs(s) / w))
    base, lit = ((ORANGE, FLAME), (DUSK, PLUM))[i % 2]
    c.put(on, base)
    c.put(on & (s < 0), lit)
    c.put(on & (np.abs(f - 7) < 3), CREAM)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (13, 11, 8, 5)[i]
    for share, tone in ((1, FLAME), (.76, SUN), (.46, WHITE)):
        x, y, q = np.abs(XX - OX), np.abs(YY - OY), r * share
        c.put((x / q + y / (q * .3) < 1) | (y / q + x / (q * .3) < 1), tone)
    c.ink(RUST)
    return c


def main():
    counts = {'form': (form, 6), 'wheel': (wheel, 8), 'fast': (fast, 4), 'apart': (apart, 5), 'burst': (burst, 6), 'scrap': (scrap, 6), 'spark': (spark, 4)}
    bake('wind-mill', {**{f'cut-{way}': [(cut, way, i) for i in range(4)] for way in WAYS}, **{f'gust-{way}': [(gust, way, i) for i in range(4)] for way in WAYS}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
