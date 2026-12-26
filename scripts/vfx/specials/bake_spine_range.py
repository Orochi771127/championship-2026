"""Bakes the range of back spikes of the night-gaol tyrant's special (MA39, move 227) into the pixel part pack `spine-range`.

    python scripts/vfx/specials/bake_spine_range.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  spike, twin       one bent red back spike in a collar of dark scales, and two of them: stab out of the floor (3), stand (1),
                    glow (1), go to pieces (3); 8 each
  peak              the last and highest, as tall as a house, lower ones at its sides, the floor is 110 under the pivot: comes up
                    (3), stands (1), a seam in it opens and glows (4), spits (2), empty (1), to pieces (4); 15
  pour              the fire that falls out of the seam on the foe, the pivot is the seam: begins (2), pours (3), ends (2); 7
  burst             the blow: night-violet and red fire, hollow (7)
  flame, chip       (5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, PITCH, COAL, SLATE, STEEL, ASH = rgb('110b15', '231c2a', '372f3e', '51475a', '6f6474', '988c98')
WINE, BLOOD, RED, CORAL, ROSE = rgb('540d22', '9c1530', 'e0232f', 'ff4c4c', 'ff9a86')
NIGHT, DUSK, VIOLET, ORCHID, LILAC, WHITE = rgb('241044', '541c96', '9634e4', 'cf72ff', 'f0c0ff', 'fff4ff')
SPIKE, HOT, SCALE = (WINE, BLOOD, RED, CORAL, ROSE), (BLOOD, RED, CORAL, ROSE, WHITE), (PITCH, COAL, SLATE, STEEL, ASH)


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def blade(c, x, y, a, long, wide, bend, tones, n=18, fat=.78, seam=None):
    """A bent back spike with a ridge: its upper left face is lit, notches run in from the edge."""
    left, right, mid = [], [], []
    for k in range(n + 1):
        b, w = a + bend * k / n, wide * (1 - k / n) ** fat * (1 if k else .86)
        nx, ny = -math.sin(b), math.cos(b)
        left.append((x + nx * w, y + ny * w)), right.append((x - nx * w, y - ny * w)), mid.append((x, y))
        x, y = x + math.cos(b) * long / n, y + math.sin(b) * long / n
    lit, dark = (left, right) if math.sin(a) * .6 - math.cos(a) * .8 > 0 else (right, left)
    part = lambda row, t: [(p[0] * t + m[0] * (1 - t), p[1] * t + m[1] * (1 - t)) for p, m in zip(row, mid)]
    ragged = [(p[0] * 1.17 - m[0] * .17, p[1] * 1.17 - m[1] * .17) if k % 5 == 1 else p for k, (p, m) in enumerate(zip(dark, mid))]
    s = Canvas()
    s.poly(lit + ragged[::-1], tones[1])
    s.poly(ragged + part(dark, .5)[::-1], tones[0])
    s.poly(lit + mid[::-1], tones[2])
    s.poly(lit[1:] + part(lit, .52)[1:][::-1], tones[3])
    s.poly(lit[3:-2] + part(lit, .84)[3:-2][::-1], tones[4])
    for k in range(2, n - 5, 4):  # growth lines
        for row, tone in ((lit, tones[2]), (dark, tones[1])):
            p, q = row[k], mid[k + 2]
            s.poly([p, (p[0] * .3 + q[0] * .7, p[1] * .3 + q[1] * .7), row[k + 1]], tone)
    if seam:  # it is torn open down the middle
        wide_, glow = seam
        for share, tone in zip((1, .74, .46, .2), glow):
            edge = lambda sign: [(mid[k][0] + sign * wide_ * share * math.sin(math.pi * (k - 2) / 12) ** .7 * (1.16 if k % 2 else .8), mid[k][1]) for k in range(2, 15)]
            s.poly(edge(-1) + edge(1)[::-1], tone)
    over(c, s)


def scales(c, x, floor, wide, high, rows, tones, seed):
    """A mound of overlapping scales, points down: the rows above lie over those below."""
    rng = random.Random(seed)
    for r in range(rows):
        k = r / max(1, rows - 1)
        y, half, n = floor - high * k, wide * (1 - .62 * k), max(3, round((rows - r) * 1.3 + 3))
        size = half / n * 1.7
        for j in sorted(range(n), key=lambda j: -abs(j - (n - 1) / 2)):
            u = (j - (n - 1) / 2) / ((n - 1) / 2)
            px, py, s = x + u * half * .9, y - 7 * (1 - u * u) + rng.uniform(-2, 2), Canvas()
            h, lean = size * 1.25, u * size * .7
            pts = [(px - size, py - h * .7), (px + size, py - h * .7), (px + size * .8 + lean, py + h * .1), (px + lean, py + h * .8), (px - size * .8 + lean, py + h * .1)]
            pts = [(a, min(b, floor + 9)) for a, b in pts]
            tone = 1 if u > .45 else 2
            s.poly(pts, tones[tone])
            s.poly([pts[0], (px, py - h * .7), (px + lean * .6, py + h * .2), pts[4]], tones[tone + 1])
            s.poly([pts[2], pts[3], (px + lean * .8, py + h * .1)], tones[tone - 1])
            over(c, s)


def rubble(c, x, floor, wide, tall, n, glow=None):
    for k in range(n):
        u = (k / (n - 1) - .5) * 2
        px, py, up = x + u * wide, floor + 8 * (1 - u * u), tall * (.6, 1, .75)[k % 3]
        s = Canvas()
        s.poly([(px - tall * .5, py + 5), (px + u * 6, py - up), (px + tall * .5, py + 5)], COAL)
        s.poly([(px - tall * .5, py + 5), (px + u * 6, py - up), (px - 1, py + 5)], STEEL)
        over(c, s)
        if glow is not None and k % 2:
            c.poly([(px + 2, py + 5), (px + 5, py - up * .4), (px + 8, py + 5)], glow)


def sunk(c, down, floor):
    """What of it is out of the ground when it is `down` too low."""
    down = int(down)
    if down:
        c.rgb, c.on = np.roll(c.rgb, down, 0), np.roll(c.on, down, 0)
        c.on[:down] = False
    c.on &= YY < floor + 4


def spike(two, i):
    c, tones = Canvas(), HOT if i == 4 else SPIKE
    if two:
        blade(c, OX + 25, OY + 4, -1.2, 78, 25, .6, tones)
        blade(c, OX - 14, OY + 4, -1.86, 122, 33, .68, tones)
    else:
        blade(c, OX - 6, OY + 4, -1.82, 140, 42, .8, tones)
    scales(c, OX, OY, 50 if two else 44, 24, 3, SCALE, 3 + two)
    sunk(c, (96, 34, -5)[i] if i < 3 else 0, OY)
    rubble(c, OX, OY + 2, 56 if i < 4 else 52, (17, 21, 17)[i] if i < 3 else 13, 9, CORAL if i in (0, 1, 2, 4) else None)
    if i > 4:
        c.on &= shards((i - 4) * .27, 22, 5 + two)
    c.ink(INK)
    return c


FLOOR = OY + 110
GLOW = {4: (6, (NIGHT, DUSK, VIOLET, ORCHID)), 5: (12, (NIGHT, DUSK, VIOLET, ORCHID)), 6: (19, (DUSK, VIOLET, ORCHID, LILAC)), 7: (23, (DUSK, VIOLET, LILAC, WHITE)), 8: (33, (VIOLET, ORCHID, WHITE, WHITE)), 9: (31, (VIOLET, CORAL, LILAC, WHITE)), 10: (24, (PITCH, NIGHT, DUSK, VIOLET))}


def peak(i):
    c, lit = Canvas(), i in (7, 8, 9)
    seam = GLOW.get(i, GLOW[10] if i > 10 else (0, ()))
    side = HOT if lit else SPIKE
    if 5 <= i < 10:  # night fire licks out behind it
        rng = random.Random(i)
        for k in range(13):
            u = (k / 12 - .5) * 2
            tongue(c, OX + u * 74, FLOOR - 70 - 90 * (1 - abs(u)), -math.pi / 2 + u * .8 + rng.uniform(-.15, .15), (44 + 9 * (i - 4)) * rng.uniform(.8, 1.25), 14, rng.uniform(-12, 12), (NIGHT, DUSK, VIOLET))
        c.ink(INK)
    for x, a, long, wide, bend in ((112, -.72, 92, 28, .5), (-112, -2.5, 92, 28, .5), (76, -1.16, 142, 37, .5), (-80, -2.28, 142, 37, .5), (40, -1.4, 180, 42, .4), (-46, -2.0, 188, 44, .4)):
        blade(c, OX + x, FLOOR - 8, a, long, wide, bend, side if abs(x) < 60 else SPIKE)
    blade(c, OX - 2, FLOOR - 10, -1.77, 296, 76, .46, HOT if lit else SPIKE, seam=seam if seam[0] else None)
    scales(c, OX, FLOOR, 142, 52, 5, SCALE, 8)
    sunk(c, (216, 92, -7)[i] if i < 3 else 0, FLOOR)
    rubble(c, OX, FLOOR + 2, 150, (28, 34, 27)[i] if i < 3 else 20, 17, (CORAL if i < 4 else VIOLET) if i < 10 else None)
    if i > 10:
        c.on &= shards((i - 10) * .22, 36, 4)
    c.ink(INK)
    return c


def pour(i):
    """Night fire that rolls out of the seam and down, in waves that run with it."""
    c = Canvas()
    y0, y1 = (0, 0, 0, 0, 0, 46, 92)[i], (70, 132, 140, 140, 140, 140, 140)[i]
    t = (YY - OY - y0) / (y1 - y0)
    q, x = np.clip((YY - OY) / 140, 0, 1), XX - OX - 5 * np.sin(YY * .045 - i * 1.3)
    half = (15 + 20 * q + 46 * q ** 5) * (1 if i < 5 else .74)
    saw = lambda v: np.abs(v % 1 - .5) * 2
    side = np.where(x > 0, .37, 0)
    rag = .34 * saw(YY * .031 - i * .27 + side + np.abs(x) * .012) ** 1.6 + .16 * saw(YY * .083 - i * .61 + side * 2)
    ends = np.clip((t - .74) / .26, 0, 1) ** 2 * (.5 + .7 * saw(x * .05 + .3 * i)) + (np.clip((.2 - t) / .2, 0, 1) ** 2 * .9 if i > 4 else 0)
    u = np.abs(x) / half + rag + ends
    for lim, tone in ((1.24, DUSK), (1.06, VIOLET), (.88, BLOOD), (.8, RED), (.64, CORAL), (.5, ORCHID), (.4, LILAC), (.26, WHITE)):
        c.put((u < lim) & (t > 0) & (t < 1), tone)
    c.ink(NIGHT)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (54, 86, 96, 106, 115, 122, 127)[i]
    for k in range(22):
        a, red = k / 22 * math.tau + rng.uniform(-.09, .09), k % 3 == 1
        start = r * (.15 if i < 2 else .47 + .075 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * rng.uniform(.56, .86) * (1 if i < 4 else .8) * (1.2 if red else 1), (22, 23, 20, 17, 13, 9, 6)[i], 17 * (1 if k % 2 else -1), ((BLOOD, RED, ROSE) if red else (DUSK, VIOLET, LILAC)) if i < 5 else ((WINE, BLOOD, RED) if red else (NIGHT, DUSK, VIOLET)))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jags = .78 + .22 * np.sin(a * 9 + i)
        for share, tone in ((.8, VIOLET), (.62, CORAL), (.44, LILAC), (.28, WHITE)):
            c.put(d < r * share * jags, tone)
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    for s, tall, tones in ((-7, .7, (DUSK, VIOLET, ORCHID)), (7, .8, (BLOOD, RED, CORAL)), (0, 1, (DUSK, VIOLET, LILAC))):
        tongue(c, OX + s, OY + 12, -math.pi / 2 + s * .03, (24, 34, 38, 28, 17)[i] * tall, (9, 11, 10, 7, 4)[i], (7, -7, 8, -8, 6)[i], tones)
    c.ink(INK)
    return c


def chip(i):
    c, a = Canvas(), i * math.pi / 2 + .5
    x, y = math.cos(a), math.sin(a)
    blade(c, OX - x * 12, OY - y * 12, a, 27, 8.5, .5, SPIKE if i % 2 else (PITCH, SLATE, STEEL, STEEL, ASH), n=8)
    return c


def main():
    counts = {'peak': (peak, 15), 'pour': (pour, 7), 'burst': (burst, 7), 'flame': (flame, 5), 'chip': (chip, 4)}
    bake('spine-range', {'spike': [(spike, False, i) for i in range(8)], 'twin': [(spike, True, i) for i in range(8)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
