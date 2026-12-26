"""Bakes the bubble jukebox of the bubble-song tadpole's special (GR05, move 68) into the pixel part pack `bubble-jukebox`.

    python scripts/vfx/specials/bake_bubble_jukebox.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  record            a record of water that turns on the floor: comes (3), turns (4), breaks (4); 11
  tune-a, -b, -c    a bubble with a note, a pair of notes or a clef in it: blown up (2), wobbles (3), pops (3); 8 each
  great             the last bubble, in a gold ring, with a pair of notes as big as he is: blown up (4), wobbles (3), lit (1),
                    pops (4); 12, the pivot is its middle
  splash            what it bursts into, hollow (7)
  note              notes that fly (4)
  drop, bead        water and small bubbles (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NAVY, DEEP, BLUE, SKY, ICE, WHITE = rgb('0b1830', '0f3f6e', '1c66b4', '3494e6', '74c4f6', 'bfeafc', 'ffffff')
TEAL, MINT, CREAM, PEACH, RUST, GOLD, SUN = rgb('2b8c8a', '86d8c2', 'fdf3dc', 'f6a99a', '9a5a14', 'f0ac2a', 'ffe07a')


def shape(kind, x, y, s, tilt=0.0):
    """The strokes of a note: [x0, y0, x1, y1, r] and its heads [x, y]; `s` 1 is about 60 high."""
    t = lambda u, v: (x + (u * math.cos(tilt) - v * math.sin(tilt)) * s, y + (u * math.sin(tilt) + v * math.cos(tilt)) * s)
    lines, heads = [], []
    if kind == 0:
        heads.append(t(-7, 20))
        lines.append((*t(3, 18), *t(3, -26), 2.8 * s))
        flag = [t(3, -26), t(8, -15), t(18, -8), t(19, 4), t(14, 12)]
        lines += [(*p, *q, (4.6 - k * 0.8) * s) for k, (p, q) in enumerate(zip(flag, flag[1:]))]
    elif kind == 1:
        heads += [t(-19, 21), t(15, 15)]
        lines += [(*t(-9.5, 20), *t(-9.5, -20), 2.7 * s), (*t(24.5, 14), *t(24.5, -26), 2.7 * s)]
        lines += [(*t(-9.5, -20 + k), *t(24.5, -26 + k), 3 * s) for k in (0, 4, 8)]
    else:
        path = [t(1, 12), t(-6, 9), t(-5, 1), t(4, -1), t(11, 6), t(8, 16), t(-3, 19), t(-13, 12), t(-14, 0), t(-5, -11), t(5, -20), t(6, -30), t(1, -32), t(-3, -22), t(1, 0), t(5, 27), t(0, 33), t(-7, 29)]
        lines += [(*p, *q, (2.7 if 4 < k < 10 else 2.1) * s) for k, (p, q) in enumerate(zip(path, path[1:]))]
    return lines, heads


def glyph(c, kind, x, y, s, tones, tilt=0.0):
    """edge, dark, body, light"""
    lines, heads = shape(kind, x, y, s, tilt)
    for grow, off, tone in ((max(1.4, 1.9 * s), 0, tones[0]), (0, 0, tones[1]), (-0.7 * s, -0.7 * s, tones[2]), (-1.7 * s, -1.1 * s, tones[3])):
        for x0, y0, x1, y1, r in lines:
            if r + grow > 0.4:
                near_line(c, x0 + off, y0 + off, x1 + off, y1 + off, r + grow, tone)
        for hx, hy in heads:
            a, b = 11.5 * s + grow * 1.3, 8.4 * s + grow * 1.3
            if b > 0.6:
                c.dot(hx, hy, a + 2, lambda X, Y: np.hypot(((X - hx - off) * 0.92 - (Y - hy - off) * 0.4) / a, ((X - hx - off) * 0.4 + (Y - hy - off) * 0.92) / b) <= 1, tone)


def film(c, r, wob, turn, lit=False):
    """A ball of water: dark at the lower right, a thick bright skin, coloured light in it."""
    a = np.arctan2(YY - OY, XX - OX)
    d = np.hypot((XX - OX) * (1 - wob), (YY - OY) * (1 + wob)) / r + 0.012 * np.sin(a * 3 + turn)
    low = np.hypot(XX - OX + r * 0.2, YY - OY + r * 0.24) / r
    c.put(d <= 1, NAVY if not lit else SKY)
    c.put(d <= 0.95, SKY)
    c.put((d <= 0.95) & (np.abs(a - 0.75) < 0.85), MINT)
    c.put((d <= 0.95) & (np.abs(a - 0.75) < 0.3), PEACH)
    c.put((d <= 0.95) & (np.abs(np.abs(a) - math.pi) < 0.5), ICE)
    c.put(d <= 0.86, DEEP if not lit else ICE)
    c.put((d <= 0.86) & (low <= 0.94), BLUE if not lit else WHITE)
    c.put((d <= 0.86) & (low <= 0.6), SKY if not lit else WHITE)
    # The window of light, and its answer below.
    c.put((d < 0.8) & (d > 0.64) & (np.abs(a + 2.3) < 0.52), WHITE)
    c.put((d < 0.8) & (d > 0.7) & (np.abs(a + 1.45) < 0.13), WHITE)
    c.put((d < 0.8) & (d > 0.72) & (np.abs(a - 0.8) < 0.4), SKY if not lit else WHITE)


def pop(c, r, i, gold=False):
    """The skin of a bubble, torn into pieces that fly out."""
    n, t = 9 if r < 60 else 14, i / 3
    a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, YY - OY)
    q = r * (1.02 + 0.2 * t)
    wave = np.sin(a * n / 2 + 0.6 * np.sin(a * 3))
    for w, tone in ((5.4, DEEP), (3.6, SKY), (1.6, WHITE)):  # what is left of the skin, in bows
        c.put((np.abs(d - q - 3 * np.sin(a * 5)) < w * (1 - 0.55 * t) * (r / 70 + 0.4) * np.clip(np.abs(wave) * 1.5 - 0.5 - 0.3 * t, 0, 1)), tone)
    for k in range(n):
        b = k / n * math.tau + 0.2 + 0.14 * math.sin(k * 5)
        far, big = q * (1.12 + 0.16 * t + 0.07 * math.sin(k * 3)), r * 0.09 * (1 - 0.5 * t) + 1.6
        x, y = OX + math.cos(b) * far, OY + math.sin(b) * far
        tongue(c, x, y, b, big * 3.4, big, 3, (DEEP, SKY, WHITE) if not gold or k % 3 else (RUST, GOLD, SUN))


def tune(kind, i):
    c = Canvas()
    if i > 4:
        pop(c, 32, i - 5)
    else:
        r = (13, 25, 33, 34, 33)[i]
        film(c, r, (0, 0.06, 0.03, 0, -0.04)[i], i * 1.7)
        glyph(c, kind, OX + (1 if kind != 1 else -3) * r / 33, OY + (1.5 if kind else 1) * r / 33, 0.62 * r / 33, (INK, RUST, GOLD, SUN) if kind == 1 else (INK, SKY, CREAM, WHITE), (0, 0, -0.14, 0, 0.14)[i])
    c.ink(INK)
    return c


def great(i):
    c = Canvas()
    if i > 7:
        pop(c, 108, i - 8, True)
        c.ink(INK)
        return c
    r = (34, 64, 88, 102, 105, 106, 105, 110)[i]
    wob, lit, a = (0.08, -0.05, 0.05, 0.02, 0.018, 0, -0.018, 0)[i], i == 7, np.arctan2(YY - OY, XX - OX)
    # The gold ring he wears, with a stud at every eighth of it.
    ring = np.hypot((XX - OX) * (1 - wob), (YY - OY) * (1 + wob)) / r
    c.put(ring <= 1.09, RUST)
    c.put(ring <= 1.075, GOLD)
    c.put((ring <= 1.075) & (np.abs(a + 2.3) < 0.9), SUN)
    c.put((ring <= 1.075) & (np.abs(a - 0.8) < 0.7), RUST)
    c.put(ring <= 1.02, INK)
    film(c, r, wob, i * 1.6, lit)
    for k in range(8):
        b, x = k * math.pi / 4 + 0.39 + (i % 4) * 0.2, 0
        x, y = OX + math.cos(b) * r * 1.05 / (1 - wob), OY + math.sin(b) * r * 1.05 / (1 + wob)
        for q, off, tone in ((8, 0, INK), (6.4, 0, GOLD), (4, -0.8, SUN), (1.8, -1.6, WHITE)):
            c.dot(x + off, y + off, q * r / 100 + 1, lambda X, Y: np.hypot(X - x - off, Y - y - off) <= q * r / 100, tone)
    glyph(c, 1, OX - 4 * r / 100, OY - 22 * r / 100, 1.78 * r / 105, (INK, RUST, GOLD, SUN) if not lit else (RUST, GOLD, SUN, WHITE), (0, 0.1, -0.08, 0, -0.07, 0, 0.07, 0)[i])
    c.ink(INK)
    return c


def record(i):
    c = Canvas()
    size, gone = (0.35, 0.72, 0.94, 1, 1, 1, 1, 1.02, 1.05, 1.08, 1.1)[i], max(0, i - 6) * 0.23
    turn, flat, r = i * 0.39, 0.36, 122 * size
    a = np.arctan2((YY - OY) / flat, XX - OX)
    d = np.hypot(XX - OX, (YY - OY) / flat) / r
    under = np.hypot(XX - OX, (YY - OY - 5) / flat) / r
    c.put(under <= 1, NAVY)
    c.put(d <= 1, SKY)
    c.put(d <= 0.965, DEEP)
    for r1 in (0.9, 0.78, 0.66, 0.54):  # grooves that ripple
        c.put(np.abs(d - r1 - 0.012 * np.sin(a * 8 + turn * 4)) < 0.022, NAVY)
    sweep = np.cos(2 * (a - turn))
    c.put((d <= 0.94) & (d > 0.45) & (sweep > 0.9), SKY)
    c.put((d <= 0.94) & (d > 0.45) & (sweep > 0.975), ICE)
    c.put(d <= 0.42, RUST)
    c.put(d <= 0.39, GOLD)
    c.put((d <= 0.39) & (np.cos(3 * (a - turn)) > 0.35), SUN)
    c.put(d <= 0.17, CREAM)
    c.put(d <= 0.07, INK)
    if gone:
        c.on &= shards(gone, 24, 2)
    c.ink(INK)
    return c


def splash(i):
    """A crown of water seen from the front: one torn sheet with crests of many heights, foam on them, a drop over each."""
    c, rng = Canvas(), random.Random(8)
    hole, rim, high = (0, 22, 54, 66, 80, 94, 106)[i], (40, 58, 74, 84, 94, 104, 112)[i], (34, 60, 74, 78, 72, 60, 44)[i]
    a, d = np.arctan2((YY - OY) / 0.9, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.9)
    crest, shade, body, drops = np.zeros_like(d), np.zeros_like(d, bool), np.zeros_like(d), []
    for k in range(15):
        b, h, w = k / 15 * math.tau + rng.uniform(-0.1, 0.1), rng.uniform(0.5, 1), rng.uniform(0.22, 0.3)
        off = (a - b - 0.22 * (d - rim) / 90 * (1 if k % 2 else -1) + math.pi) % math.tau - math.pi  # they lean to one side
        peak = h * np.clip(1 - 0.55 * np.abs(off / w) - 0.45 * (off / w) ** 2, 0, 1) ** 1.4
        shade = np.where(peak > crest, off > w * 0.16, shade)
        crest = np.maximum(crest, peak)
        body = np.maximum(body, np.clip(1 - np.abs(off) / w, 0, 1))
        drops.append((b, h))
    top = rim + high * crest
    ragged = hole + 5 * np.sin(a * 7 + i) + 3 * np.sin(a * 16)
    on = (d < top) & (d > ragged)
    if i > 3:
        on &= body > (i - 3) * 0.2  # the sheet tears between the crests
    f = (d - ragged) / np.maximum(top - ragged, 1)
    c.put(on, BLUE)
    c.put(on & (f < 0.3), DEEP)
    c.put(on & shade & (f > 0.12), DEEP)
    c.put(on & ~shade & (f > 0.4), SKY)
    c.put(on & (top - d < 13 - 1.4 * i) & (f > 0.4), ICE)
    c.put(on & (top - d < 8 - i) & ~shade & (f > 0.4), WHITE)
    c.put(on & (np.abs(d - (ragged + top) / 2 - 4 * np.sin(a * 9)) < 1.6) & ~shade, WHITE)
    for k, (b, h) in enumerate(drops):
        r, q = (5.4, 6.4, 6.6, 6, 5, 4, 3)[i] * (0.7 + 0.5 * h), rim + high * h + (4, 9, 14, 20, 26, 31, 35)[i]
        x, y = OX + math.cos(b) * q, OY + math.sin(b) * q * 0.9
        for share, tone in ((1, DEEP), (0.76, SKY), (0.4, WHITE)):
            c.dot(x, y, r + 1, lambda X, Y: np.hypot(X - x + r * (1 - share) * 0.4, Y - y + r * (1 - share) * 0.4) < r * share, tone)
    c.ink(INK)
    return c


def note(i):
    c = Canvas()
    glyph(c, i % 2, OX, OY, 0.62, ((INK, RUST, GOLD, SUN), (INK, DEEP, SKY, WHITE), (INK, RUST, GOLD, SUN), (INK, TEAL, MINT, WHITE))[i], (-0.25, 0.1, 0.25, -0.15)[i])
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2, (18, 15, 12, 8)[i], (5.5, 4.6, 3.6, 2.6)[i], (2, -2, 2, 0)[i], (DEEP, SKY, WHITE))
    c.ink(INK)
    return c


def bead(i):
    c, r = Canvas(), (4, 6.5, 8, 8)[i]
    if i == 3:
        for k in range(6):
            b = k * math.pi / 3 + 0.3
            near_line(c, OX + math.cos(b) * 8, OY + math.sin(b) * 8, OX + math.cos(b) * 12, OY + math.sin(b) * 12, 1.2, ICE)
    else:
        d = np.hypot(XX - OX, YY - OY)
        c.put(d < r, SKY)
        c.put(d < r - 1.6, BLUE)
        c.put(np.hypot(XX - OX + r * 0.35, YY - OY + r * 0.35) < r * 0.34, WHITE)
    c.ink(INK)
    return c


def main():
    counts = {'record': (record, 11), 'great': (great, 12), 'splash': (splash, 7), 'note': (note, 4), 'drop': (drop, 4), 'bead': (bead, 4)}
    bake('bubble-jukebox', {**{f'tune-{n}': [(tune, k, i) for i in range(8)] for k, n in enumerate('abc')}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
