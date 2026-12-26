"""Bakes the plasma globe of the thunder-ball core's special (MA31, move 210) into the pixel part pack `plasma-globe`.

    python scripts/vfx/specials/bake_plasma_globe.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  foot       the metal foot the foe stands on, its lenses are its master's: comes up (3), hums (2), overcharged (1), to pieces (4); 10
  glass      the globe behind the foe: night inside, light on its rim, three orbs of its master hold it; the pivot is its middle, 92 above the
             floor: closes from the foot upwards (4), stands (2), white hot (1), cracked (1), to pieces (4); 12
  shine      the light on the front of the glass (3)
  plasma     threads that run from the middle to the glass, behind the foe: few (2), many (4), wild (3); 9
  thread     one thread from the glass to the foe, for every eighth of the way round (8)
  burst      the blow: bolts and light, hollow (7)
  shard, spark   what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, COAL, IRON, STEEL, GREY, PEARL, WHITE = rgb('15131c', '2b2833', '45414e', '6f6a78', 'a7a0aa', 'e6dee2', 'ffffff')
VOID, NIGHT, DUSK, DEEP, BLUE, AZURE, SKY, ICE = rgb('0c1030', '131a4a', '1c2a6e', '0c2a8c', '1a58ea', '18a4f4', '6cdcff', 'd2f8ff')
RUST, AMBER, GOLD, SUN = rgb('8c5410', 'd89414', 'ffca26', 'fff08c')
ROUND = 112  # half as wide as the globe


def rope(c, lines, tones):
    """Paths of (x, y, r) laid down tone by tone, so that all of them are one light."""
    for share, tone in tones:
        for path in lines:
            for (x0, y0, r0), (x1, y1, r1) in zip(path, path[1:]):
                r = (r0 + r1) / 2 * share
                if r > 0.4:
                    near_line(c, x0, y0, x1, y1, r, tone)


def zag(rng, x, y, a, long, r, step=13, wild=0.75, thin=0.25):
    path, n = [(x, y, r)], max(2, round(long / step))
    for k in range(n):
        b = a + (wild if k % 2 else -wild) * rng.uniform(0.5, 1)
        x, y = x + math.cos(b) * step * rng.uniform(0.8, 1.25), y + math.sin(b) * step * rng.uniform(0.8, 1.25)
        path.append((x, y, r * (1 - (1 - thin) * (k + 1) / n)))
    return path


BOLT = ((-3, -11), (5, -11), (1, -3), (6, -3), (-4, 11), (-1, 1), (-6, 1))


def lens(c, x, y, r, squeeze=1.0, lit=False):
    """A blue lens in a gold ring with the bolt of its master."""
    for share, tone in ((1.2, INK), (1.06, AMBER), (0.98, GOLD), (0.74, INK), (0.66, BLUE if not lit else AZURE)):
        c.dot(x, y, r * 1.3, lambda X, Y: np.hypot((X - x) / squeeze, Y - y) < r * share, tone)
    c.dot(x, y, r, lambda X, Y: (np.hypot((X - x) / squeeze, Y - y) < r * 0.66) & (np.hypot((X - x) / squeeze + r * 0.2, Y - y + r * 0.25) < r * 0.46), AZURE if not lit else ICE)
    k = r / 21
    c.poly([(x + a * k * squeeze, y + b * k) for a, b in BOLT], WHITE)


def orb(c, x, y, r, lit=False):
    """One of the three orbs that circle its master."""
    for a in (-math.pi / 2, 0, math.pi / 2, math.pi):
        ex, ey = x + math.cos(a + 0.4) * r * 1.7, y + math.sin(a + 0.4) * r * 1.7
        near_line(c, x, y, ex, ey, r * 0.36 + 1.8, INK)
        near_line(c, x, y, ex, ey, r * 0.36, GREY)
        near_line(c, x, y, ex - 1.4, ey - 1.4, r * 0.18, PEARL)
    disc(c, x, y, r * 1.16, ((1, INK), (0.88, AMBER)))
    disc(c, x - r * 0.12, y - r * 0.14, r * 0.88, ((1, GOLD),))
    disc(c, x - r * 0.3, y - r * 0.42, r * 0.36, ((1, SUN),))
    disc(c, x, y, r * 0.6, ((1, INK), (0.82, BLUE if not lit else SKY)))
    disc(c, x - r * 0.14, y - r * 0.16, r * 0.26, ((1, SKY if not lit else WHITE),))


def foot(i):
    c = Canvas()
    up = (0.35, 0.72, 1, 1, 1, 1, 1, 1, 1, 1)[i]
    lit, hot = i > 2, i == 5
    top, high, rx, ry = OY, 42 * up, 88, 21
    # The skirt, turned on a lathe: rings one under the other.
    rows = [(0, 9, 1, GOLD), (9, 13, 0.9, COAL), (13, 30, 0.98, IRON), (30, 34, 1.08, COAL), (34, 42, 1.2, GOLD)]
    for a, b, wide, tone in reversed(rows):
        w, y0, y1 = rx * wide, top + a * up, top + b * up
        s = (XX - OX) / w
        sag = ry * wide * np.sqrt(np.clip(1 - s * s, 0, 1))
        on = (np.abs(s) < 1) & (YY < y1 + sag) & (YY > y0 - sag * 0.2)
        tones = (RUST, AMBER, GOLD, SUN) if tone is GOLD else (INK, COAL, COAL, IRON) if tone is COAL else (COAL, IRON, STEEL, GREY)
        c.put(on, tones[0])
        for lo, hi, t in ((-0.94, 0.62, tones[1]), (-0.84, 0.2, tones[2]), (-0.68, -0.34, tones[3])):
            c.put(on & (s > lo) & (s < hi), t)
        c.put(on & (YY > y1 + sag - 1.6), INK)
    if up > 0.6:
        for a in (-62, 0, 62):  # lenses let into it
            s = math.sin(math.radians(a))
            lens(c, OX + rx * 0.98 * s, top + 21 * up + ry * 0.98 * math.cos(math.radians(a)), 13.5 * up, 0.36 + 0.64 * math.cos(math.radians(a)), lit and (hot or (i + a // 62) % 2 == 0))
        for a in (-32, 32):
            s = math.sin(math.radians(a))
            x, y = OX + rx * s, top + 21 * up + ry * math.cos(math.radians(a))
            for k in (-1, 0, 1):
                near_line(c, x + k * 5, y - 6, x + k * 5, y + 6, 1.5, INK if not lit else AZURE if not hot else ICE)
    # The plate on top with a ring of light.
    for share, tone in ((1, INK), (0.975, SUN), (0.94, GOLD), (0.86, INK), (0.83, BLUE if lit else COAL), (0.77, (SKY if not hot else WHITE) if lit else COAL), (0.72, INK), (0.69, IRON)):
        c.dot(OX, top, rx + 2, lambda X, Y: np.hypot((X - OX) / rx, (Y - top) / ry) < share, tone)
    q = np.hypot((XX - OX) / rx, (YY - top) / ry)
    a = np.arctan2((YY - top) / ry, XX / rx - OX / rx)
    c.put((q < 0.69) & (np.abs((a / math.tau * 12) % 1 - 0.5) > 0.44) & (q > 0.3), COAL)
    c.put((q < 0.66) & (a < -1.7) & (a > -2.9) & (q > 0.34) & (np.abs((a / math.tau * 12) % 1 - 0.5) < 0.4), STEEL)
    c.put((q < 0.3), COAL)
    c.put((q < 0.24), STEEL if not lit else AZURE)
    if i > 5:
        c.on &= shards((i - 5) * 0.21, 26, 4)
    c.ink(INK)
    return c


def glass(i):
    c = Canvas()
    x, y = XX - OX, YY - OY
    r, a = np.hypot(x, y), np.arctan2(y, x)
    lit, hot = i in (4, 5), i in (6, 7)
    bright = -0.6 * np.cos(a) - 0.8 * np.sin(a)  # how much a place on the rim looks to the upper left
    on = (r < ROUND) & (r > ROUND - 9)
    # The night inside, lighter where the round of the glass turns away; all of it lies behind the foe.
    c.put(r < ROUND, DEEP if not hot else BLUE)
    for dx, dy, share, tone, glow in ((-3, -4, 0.94, DUSK, DEEP), (-7, -9, 0.86, NIGHT, DUSK), (-10, -12, 0.7, VOID, NIGHT)):
        c.put((r < ROUND) & (np.hypot(x - dx, y - dy) < ROUND * share), glow if hot else tone)
    for thick, tone in ((9, DEEP), (7, BLUE), (5, AZURE)):
        c.put((r < ROUND) & (r > ROUND - thick), tone if not hot else (BLUE, SKY, WHITE)[(9, 7, 5).index(thick)])
    c.put(on & (r > ROUND - 5.4) & (bright > 0.35), SKY)
    c.put(on & (r > ROUND - 4) & (bright > 0.68), WHITE)
    c.put(on & (r > ROUND - 4.4) & (bright < -0.72), SKY)
    # Light that the glass throws back: arcs inside the rim, broken into pieces.
    arc = lambda r0, r1, a0, a1: (r > r0) & (r < r1) & (np.abs((a - (a0 + a1) / 2 + math.pi) % math.tau - math.pi) < (a1 - a0) / 2)
    c.put(arc(ROUND - 17, ROUND - 13, 0.25, 1.0), AZURE)
    c.put(arc(ROUND - 17, ROUND - 13, 1.1, 1.22), AZURE)
    # The two gold hoops that hold it, seen from the side, and the orbs on them.
    if i < 4:
        c.on &= y > ROUND - (0.5, 1.05, 1.6, 2.2)[i] * ROUND + 9 * np.abs((x / 26) % 1 - 0.5)
        rim = [(OX + s * math.sqrt(max(0, ROUND ** 2 - h ** 2)), OY + h) for h in ((0.5, -0.05, -0.6)[i] * ROUND,) for s in (-1, 1)] if i < 3 else []
        for px, py in rim:  # the glass is still soft and blue where it grows
            for k in range(3):
                tongue(c, px, py + 5, -math.pi / 2 + (k - 1) * 0.5 * (1 if px > OX else -1), 26 - 5 * k, 7, 6, (BLUE, SKY, WHITE))
    for t, born in ((math.radians(156), 1), (math.radians(24), 1), (-math.pi / 2, 3)):
        if i < born:
            continue
        for off in (-0.2, -0.1, 0, 0.1, 0.2):  # a claw of gold round the rim
            px, py = OX + math.cos(t + off) * (ROUND - 3), OY + math.sin(t + off) * (ROUND - 3)
            disc(c, px, py, 9.4 - 14 * abs(off), ((1, INK), (0.78, AMBER)))
            disc(c, px - 1, py - 1, 6 - 12 * abs(off), ((1, GOLD),))
        orb(c, OX + math.cos(t) * (ROUND + 6), OY + math.sin(t) * (ROUND + 6), 14, lit and (i + born + (t > 1)) % 2 == 0 or hot)
    if i > 6:
        rng, was, lines = random.Random(5), c.on.copy(), []
        for k in range(9):
            t = k / 9 * math.tau + 0.2
            path = zag(rng, OX + math.cos(t) * ROUND, OY + math.sin(t) * ROUND, t + math.pi, 38, 2.2, 10, 0.6)
            lines += [path, zag(rng, *path[1][:2], t + math.pi + 0.8, 20, 1.6, 8, 0.6)]
        rope(c, lines, ((1.2, BLUE), (0.9, WHITE)))
    if i > 7:
        c.on &= shards((i - 7) * 0.2, 24, 6)
    c.ink(INK)
    return c


def shine(i):
    c = Canvas()
    x, y = XX - OX, YY - OY
    r, a = np.hypot(x, y), np.arctan2(y, x)
    slide = (0, 0.07, -0.05)[i]
    arc = lambda r0, r1, a0, a1: (np.hypot(x + 3, y + 3) > r0) & (r < r1) & (np.abs((a - (a0 + a1) / 2 - slide + math.pi) % math.tau - math.pi) < (a1 - a0) / 2)
    c.put(arc(ROUND - 26, ROUND - 14, -2.86, -2.0), SKY)
    c.put(arc(ROUND - 23, ROUND - 15, -2.8, -2.06), WHITE)
    c.put(arc(ROUND - 24, ROUND - 15, -1.9, -1.74), WHITE)
    c.put(arc(ROUND - 22, ROUND - 17, 0.5, 0.78), SKY)
    return c


def filament(rng, a, long, r, sway):
    """A thread of plasma: a soft wave that forks into fingers at the glass."""
    path, n = [], 15
    side = rng.choice((-1, 1))
    for k in range(n + 1):
        t = k / n
        off = side * math.sin(t * 4.6 + sway) * 13 * t * (1.1 - 0.5 * t) + 3 * math.sin(t * 17 + sway * 2)
        d = 14 + (long - 14) * t
        path.append((OX + math.cos(a) * d - math.sin(a) * off, OY + math.sin(a) * d + math.cos(a) * off, r * (1 - 0.45 * t)))
    out = [path]
    x, y, _ = path[-4]
    for s in (-1, 1):
        t = a + s * rng.uniform(0.2, 0.34)
        ex, ey = OX + math.cos(t) * long, OY + math.sin(t) * long
        mx, my = (x + ex) / 2 + math.cos(a) * 7, (y + ey) / 2 + math.sin(a) * 7
        out.append([(x, y, r * 0.55), (mx, my, r * 0.5), (ex, ey, r * 0.4)])
    return out


def plasma(i):
    c, rng = Canvas(), random.Random(40 + i)
    n, r = (4, 5, 9, 9, 9, 9, 12, 12, 12)[i], (3.4, 3.4, 4, 4, 4, 4, 5.4, 5.4, 5.4)[i]
    lines, ends = [], []
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-0.18, 0.18) + i * 0.24
        if 1.15 < a % math.tau < 1.99:
            continue
        own = filament(rng, a, ROUND - 10, r, i * 1.4 + k)
        lines += own
        ends += [p[-1] for p in own]
    rope(c, lines, ((1.3, DEEP), (1, BLUE), (0.72, AZURE), (0.44, ICE), (0.26, WHITE)))
    for x, y, _ in ends:  # where they touch the glass it glows
        disc(c, x, y, 5.6 if i < 6 else 7, ((1, AZURE), (0.66, SUN if i > 5 else ICE), (0.4, WHITE)))
    disc(c, OX, OY, 24 if i > 1 else 18, ((1, BLUE), (0.84, AZURE), (0.64, SKY), (0.42, WHITE)))
    c.ink(DEEP)
    return c


def thread(i):
    c, rng = Canvas(), random.Random(70 + i)
    a = i * math.pi / 4 + 0.16
    x, y = OX + math.cos(a) * (ROUND - 8), OY + math.sin(a) * (ROUND - 8)
    main = zag(rng, x, y, a + math.pi, ROUND - 44, 4, 12, 0.62, 0.7)
    side = zag(rng, *main[2][:2], a + math.pi + 0.8, 26, 2.4, 9, 0.6)
    rope(c, [main, side], ((1.35, BLUE), (1, GOLD), (0.66, SUN), (0.4, WHITE)))
    disc(c, x, y, 8, ((1, AZURE), (0.7, ICE), (0.44, WHITE)))
    ex, ey, _ = main[-1]
    for k in range(6):
        tongue(c, ex, ey, k * math.pi / 3 + i, 15, 4, 0, (AZURE, WHITE))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(33)
    r = (40, 70, 84, 96, 106, 114, 120)[i]
    thin = (1, 1, 0.94, 0.8, 0.62, 0.44, 0.28)[i]
    for share, end, tone in ((1, 1, BLUE), (0.76, 0.86, AZURE), (0.5, 0.7, SKY), (0.26, 0.5, WHITE)):
        rng.seed(33)
        for k in range(20):
            a = k / 20 * math.tau + rng.uniform(-0.1, 0.1)
            start = r * (0.1 if i < 2 else 0.56 + 0.055 * i)
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.5, 1) * thin * end, 13 * thin * share, (16 if k % 2 else -16) * end, (tone,))
    if i < 2:
        disc(c, OX, OY, r * 0.8, ((1, AZURE), (0.88, SKY), (0.74, ICE), (0.56, WHITE)))
    rng, lines = random.Random(8 + i), []
    for k in range(9):
        a = k / 9 * math.tau + 0.3
        start = r * (0.5 if i < 2 else 0.68 + 0.05 * i)
        path = zag(rng, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * 0.72 * max(thin, 0.42), 5.4 * thin + 0.5, 13, 0.7)
        lines += [path, zag(rng, *path[len(path) // 2][:2], a + 0.8 * (1 if k % 2 else -1), 24 * thin, 3 * thin + 0.4, 9, 0.6)]
    rope(c, lines, ((1.4, INK), (1, GOLD), (0.62, SUN), (0.34, WHITE)))
    c.ink(INK)
    return c


def shard(i):
    c, a, w = Canvas(), i * 1.2 + 0.4, (1, 0.6, 0.9, 0.5)[i]
    p = [(OX + math.cos(a + t) * r * w, OY + math.sin(a + t) * r) for t, r in ((0, 17), (1.9, 10), (3.5, 14), (4.9, 9))]
    c.poly(p, AZURE)
    c.poly([(OX + (x - OX) * 0.66, OY + (y - OY) * 0.66) for x, y in p], SKY)
    near_line(c, *p[2], *p[3], 1.8, WHITE)
    c.ink(DEEP)
    return c


def spark(i):
    c, rng = Canvas(), random.Random(90 + i)
    a = i * 0.9 + 0.3
    rope(c, [zag(rng, OX - math.cos(a) * 13, OY - math.sin(a) * 13, a, 28, 3, 9, 0.8, 0.5)], ((1.2, AMBER if i % 2 else BLUE), (0.8, SUN if i % 2 else SKY), (0.4, WHITE)))
    c.ink(INK)
    return c


def main():
    counts = {'foot': (foot, 10), 'glass': (glass, 12), 'shine': (shine, 3), 'plasma': (plasma, 9), 'thread': (thread, 8), 'burst': (burst, 7), 'shard': (shard, 4), 'spark': (spark, 4)}
    bake('plasma-globe', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
