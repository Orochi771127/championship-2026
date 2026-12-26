"""Bakes the tide of the moon-veil rabbit's special (GR37, move 138) into the pixel part pack `moon-tide`.

    python scripts/vfx/specials/bake_moon_tide.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  moon              a full moon with a leaping rabbit in it and a hem of gold: stands (1), shines (1), to pieces (5); 7
  wave              the tide drawn up into a breaker more than twice as tall as a partner, curling over to the right; the pivot
                    is 90 above the floor: rises (5), stands and runs (3), leans over (2), breaks (1), falls down (3); 14
  pool              the water on the floor: comes in (3), stands (3), runs out (4); 10
  swell             low waves before the foe: rise (2), roll (3), run out (3); 8
  surf              foam with a hole where the foe stands (8)
  burst             the blow: crests of water with foam, hollow (7)
  foam, drop, glint    what flies (5, 4, 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, VIOLET, IRIS, BLUE, PERI, LILAC, SILVER, WHITE = rgb('16102e', '291e5e', '42339a', '5b4fcc', '6c78ee', '94a6fc', 'c0c4ff', 'e4e8ff', 'ffffff')
BRONZE, GOLD, SUN = rgb('9a6a34', 'eebc5e', 'ffe6a4')
DIM, ORCHID, VEIL, CREAM = rgb('a084c8', 'c8aee6', 'e8dcf6', 'fff8ec')
FLOOR = OY + 90

# The breaker from the side, curling over to the right: its back and its hollow face from the foot to the tip (across, height),
# standing, leaning over, breaking.
STAND = (((-178, -8), (-162, 46), (-134, 118), (-90, 190), (-16, 240), (64, 230), (112, 168)), ((172, -8), (52, 30), (-44, 78), (-62, 148), (-14, 194), (54, 194), (112, 168)))
LEAN = (((-176, -8), (-157, 42), (-125, 106), (-74, 166), (6, 202), (88, 176), (120, 98)), ((172, -8), (56, 28), (-34, 62), (-46, 116), (4, 150), (66, 138), (120, 98)))
BREAK = (((-172, -8), (-150, 28), (-112, 72), (-58, 106), (18, 114), (94, 82), (128, 14)), ((172, -8), (64, 14), (-18, 30), (-26, 60), (14, 76), (74, 54), (128, 14)))


def spline(pts, t):
    k = t * (len(pts) - 1)
    i = min(int(k), len(pts) - 2)
    u, p = k - i, [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]]
    return tuple(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3) for a, b, c, d in zip(*p))


def billow(c, puffs, tones, flat=0.94):
    """Heads of foam as one lit body."""
    for share, dx, dy, tone in zip((1.12, 0.95, 0.74, 0.46), (0, -0.04, -0.13, -0.24), (0.1, -0.07, -0.24, -0.44), tones):
        for x, y, r in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), flat)


def wave(i):
    c = Canvas()
    grown = (0.2, 0.44, 0.7, 0.9, 1, 1, 1, 1, 1, 1, 1, 0.78, 0.54, 0.34)[i]
    lean, fall = (0.5, 0.4, 0.2, 0, 0, 0, 0, 0, 0.5, 1, 1, 1, 1, 1)[i], (0.3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1)[i]
    flow, n = i * 1.1, 60
    def at(edge, t):
        a, b, d = spline(STAND[edge], t), spline(LEAN[edge], t), spline(BREAK[edge], t)
        x, h = [p + (q - p) * lean + (r - q) * fall for p, q, r in zip(a, b, d)]
        return OX + x * (0.84 + 0.16 * grown), FLOOR - h * (grown if h > 0 else 1)
    outer, inner = [at(0, k / n) for k in range(n + 1)], [at(1, k / n) for k in range(n + 1)]
    spot = lambda k, s: (outer[k][0] + (inner[k][0] - outer[k][0]) * s, outer[k][1] + (inner[k][1] - outer[k][1]) * s)
    def band(s0, s1, tone, first=0, last=n):
        c.poly([spot(k, s0(k / n)) for k in range(first, last + 1)] + [spot(k, s1(k / n)) for k in range(last, first - 1, -1)], tone)
    lap = lambda where, deep, count, phase: lambda t: min(1, max(0, where + deep * math.sin(t * count - flow + phase)))
    flat = lambda s: lambda t: s
    band(flat(0), flat(1), VIOLET)
    # Its back is dark; the streams of the hollow face are drawn up from the floor and get lighter to the crest.
    band(flat(0), lap(0.16, 0.03, 9, 0), NIGHT)
    band(lap(0.05, 0.015, 9, 1), lap(0.1, 0.02, 9, 0), IRIS)
    for s0, s1, tone, phase in ((0.24, 0.36, IRIS, 0), (0.29, 0.33, BLUE, 0.4), (0.42, 0.56, IRIS, 1.5), (0.46, 0.52, BLUE, 1.7), (0.48, 0.5, PERI, 1.8), (0.62, 0.74, IRIS, 3), (0.65, 0.71, BLUE, 3.2), (0.8, 0.9, IRIS, 4.4), (0.83, 0.87, BLUE, 4.6)):
        band(lap(s0, 0.018, 11, phase), lap(s1, 0.022, 10, phase), tone)
    band(lap(0.67, 0.015, 11, 3.2), lap(0.69, 0.015, 11, 3.2), LILAC, 4, 34)
    band(lap(0.95, 0.01, 12, 0), flat(1), NIGHT, 22)  # the shade under its crest
    band(lap(0.95, 0.012, 12, 0), flat(1), PERI, 3, 21)
    c.ink(INK)
    # The crest: fingers of foam, long and short, hang from its hollow side; above them one mass of foam that thins out to the back.
    first, rng = 26 if i > 1 else 34, random.Random(9)
    fingers = [(first + 5 + (n - first - 5) * q / 9, rng.uniform(-0.25, 0.25), rng.uniform(0.62, 1.25)) for q in range(10)]
    for grow in (1, 0):
        for q, (k, aside, share) in enumerate(fingers):
            t = (k - first) / (n - first)
            a = 1.9 - 1.0 * math.sin(t * 2.4) + 1.0 * t ** 3 + aside + 0.12 * math.sin(q * 1.7 + flow) + 0.3 * fall
            long, w = (22 + 22 * t) * share * (0.4 + 0.6 * grown) * (1 + 0.1 * math.sin(q * 2.1 + flow)), 7 + 3 * t
            x, y = spot(int(k), 0.66)
            for fork, part in ((-0.62, 0.66), (0.5, 0.6), (0, 1)):
                bend = 13 * part * (1 if q % 3 else -0.5)
                if grow:
                    tongue(c, x, y, a + fork, long * part + 4, w * (0.7 + 0.3 * part) + 1.9, bend, (INK,))
                else:
                    tongue(c, x, y, a + fork, long * part, w * (0.7 + 0.3 * part), bend, (PERI, SILVER, WHITE))
    puffs = []
    for k in range(46):
        t = (k + rng.random()) / 46
        q, thin = min(n, int(first - 6 + (n - first + 6) * t)), min(1, 0.36 + 1.6 * t)
        x, y = spot(q, rng.uniform(-0.04, 0.72 * thin if t < 0.93 else 0.3))
        puffs.append((x, y, rng.uniform(5, 13.5) * thin * (0.92 + 0.12 * math.sin(k * 2.3 + flow)) * (0.45 + 0.55 * grown)))
    band(flat(0), flat(0.66), LILAC, first + 6, n)
    billow(c, [(x, y, r + 1.6) for x, y, r in puffs], (INK, INK, INK, INK))
    band(flat(0.06), flat(0.6), LILAC, first + 6, n - 1)
    billow(c, puffs, (IRIS, LILAC, SILVER, WHITE))
    for k in range(9):  # spray thrown off the crest
        x, y = spot(first + int(k * (n - first - 8) / 8), 0)
        x, y = x + 10 * math.sin(k * 2.9 + flow), y - 17 - 9 * math.sin(k * 2.6 + flow * 2)
        if y > 8 and grown > 0.4:
            disc(c, x, y, 3.4 + 1.6 * math.sin(k * 1.7 + flow), ((1, INK), (0.66, SILVER)))
    # Foam at its foot.
    foot = [(OX + (k / 22 - 0.5) * 344 * (0.84 + 0.16 * grown), FLOOR + 5 + 2.4 * math.sin(k * 1.9 + flow), 9.6 + 3.6 * math.sin(k * 2.7 + flow) + 3 * abs(k / 11 - 1)) for k in range(23)]
    billow(c, [(x, y, r + 1.8) for x, y, r in foot], (INK, INK, INK, INK), 0.6)
    billow(c, foot, (VIOLET, IRIS, LILAC, WHITE), 0.6)
    rng = random.Random(4)
    for _ in range(13 if grown > 0.6 and i < 11 else 0):  # moonlight on its face
        k = rng.randrange(6, 34)
        x, y = spot(k, rng.uniform(0.3, 0.9))
        r = 2.6 + 2.8 * math.sin(k + flow) ** 2
        c.dot(x, y, 7, lambda X, Y: np.abs(X - x) / 1.5 + np.abs(Y - y) < r, SUN if k % 3 == 0 else WHITE)
    if i > 10:
        c.on &= shards((i - 10) * 0.24, 24, 9)
    c.ink(INK)
    return c


def moon(i):
    c, r = Canvas(), 82
    d = np.hypot(XX - OX, YY - OY)
    hot = i == 1
    for far, tone in ((r + 7, INK), (r + 5, BRONZE), (r + 4, GOLD), (r + 1.4, SUN), (r - 1, BRONZE)):
        c.put(d < far, tone if not hot or tone is INK else SUN if far > r + 2 else GOLD)
    disc(c, OX, OY, r - 2.6, ((1, ORCHID if not hot else VEIL),))
    c.put((d < r - 2.6) & (np.hypot(XX - OX + 7, YY - OY + 8) < r - 5), VEIL if not hot else CREAM)
    c.put((d < r - 2.6) & (np.hypot(XX - OX + 17, YY - OY + 19) < r - 18), CREAM if not hot else WHITE)
    for x, y, q in ((-50, 20, 9), (-38, 40, 5), (44, -46, 8), (56, -22, 5), (-20, -62, 6), (22, 60, 7), (62, 14, 6)):  # craters
        disc(c, OX + x, OY + y, q, ((1, ORCHID),))
        disc(c, OX + x + 1.4, OY + y + 1.4, q * 0.78, ((1, DIM if x > 0 and not hot else VEIL),))
    # The rabbit, leaping over a wave.
    tones = ((DIM, 0), (ORCHID, -2.2)) if not hot else ((GOLD, 0), (SUN, -2.2))
    for tone, off in tones:
        k = 1 if off == 0 else 0.8
        e = lambda x, y, rx, ry, a: c.put(np.hypot(((XX - OX - x - off) * math.cos(a) + (YY - OY - y - off) * math.sin(a)) / (rx * k), (-(XX - OX - x - off) * math.sin(a) + (YY - OY - y - off) * math.cos(a)) / (ry * k)) < 1, tone)
        e(-8, 6, 29, 17, -0.34)
        e(-25, 13, 18, 16, 0)
        e(25, -10, 14, 11.5, 0.3)
        e(6, -29, 23, 6, 0.62)
        e(-2, -19, 23, 5.6, 0.34)
        e(26, 13, 19, 5, 0.5)
        e(14, 18, 17, 4.8, 0.9)
        e(-38, 30, 20, 5.4, -0.86 + math.pi)
        e(-46, 6, 8, 8, 0)
    disc(c, OX + 29, OY - 13, 2.4, ((1, CREAM if not hot else WHITE),))
    for k in range(5):  # small waves under it
        a = math.pi * (0.24 + 0.13 * k)
        x, y = OX + math.cos(a) * 62, OY + math.sin(a) * 58
        tongue(c, x + 8, y + 3, math.pi + 0.5, 21, 5, -6, (DIM if not hot else GOLD, VEIL if not hot else SUN))
    for k in range(8):  # stones on its hem
        a = k * math.pi / 4 + math.pi / 8
        x, y = OX + math.cos(a) * (r + 3), OY + math.sin(a) * (r + 3)
        for q, tone in ((9, INK), (7, GOLD), (4.4, VIOLET), (2, LILAC)):
            c.dot(x, y, 10, lambda X, Y: np.abs(X - x) + np.abs(Y - y) < q, tone)
    if i > 1:
        c.on &= shards((0.12, 0.34, 0.54, 0.72, 0.87)[i - 2], 26, 5)
    c.ink(INK)
    return c


def pool(i):
    """Water on the floor with rows of foam; at the end only its rings of foam run on."""
    c, flat = Canvas(), 0.4
    r = (90, 124, 150, 156, 156, 156, 168, 180, 190, 198)[i]
    a, d = np.arctan2((YY - OY) / flat, XX - OX), np.hypot(XX - OX, (YY - OY) / flat) / r
    turn = i * 0.7
    edge = 1 + 0.03 * np.sin(a * 11 + turn) + 0.022 * np.sin(a * 19 - turn * 2)
    hole = (0.62, 0.34, 0, 0, 0, 0, 0.36, 0.62, 0.8, 0.9)[i] * (1 + 0.07 * np.sin(a * 7 + turn))
    on = (d < edge) & (d > hole)
    c.put(on, VIOLET)
    ring = d * 9 + 0.5 * np.sin(a * 6 + turn) + (i * 0.33 if i < 6 else -i * 0.2)
    c.put(on & (np.sin(ring * 2.1) > 0), IRIS)
    c.put(on & (np.sin(ring * 2.1) > 0.7) & (np.sin(a * 9 + ring) > -0.3), BLUE)
    c.put(on & (np.sin(ring * 2.1) > 0.9) & (np.sin(a * 9 + ring) > 0.4), LILAC)
    c.put(on & (d > edge - 0.1), PERI)
    c.put(on & (d > edge - 0.075), SILVER)
    c.put(on & (d > edge - 0.045), WHITE)
    if hole.max() > 0:
        c.put(on & (d < hole + 0.05), LILAC)
    if i > 7:
        c.on &= np.sin(a * 13 + 2) > (-0.4, 0.3)[i - 8]
    c.ink(INK)
    return c


def swell(i):
    """A low roller before the foe: water below, foam above, small crests that lean to the right."""
    c = Canvas()
    g, out = (0.5, 0.82, 1, 1, 1, 0.9, 0.7, 0.44)[i], (0, 0, 0, 0, 0, 0.12, 0.26, 0.4)[i]
    line = [(OX + u * 138 * (1 + out), OY + 12 - 22 * u * u + 20 * out, (7 + 11 * abs(u) ** 1.4 + 2.6 * math.sin(k * 1.7 + i * 1.5)) * g, u) for k, u in ((k, (k / 20 - 0.5) * 2) for k in range(21))]
    for grow, tones in ((2.2, (INK,)), (0, (IRIS, LILAC, WHITE))):
        for k, (x, y, r, u) in enumerate(line):
            if k % 3 == 1:
                tongue(c, x - r * 0.4, y, -math.pi / 2 + 0.3, r * 2 + grow, r * 0.7 + grow, r * 0.9, tones)
    billow(c, [(x, y + 3, r + 2) for x, y, r, u in line], (INK, INK, INK, INK), 0.7)
    billow(c, [(x, y + 3, r) for x, y, r, u in line], (VIOLET, IRIS, LILAC, WHITE), 0.7)
    if i > 5:
        c.on &= shards((i - 5) * 0.3, 14, 2)
    c.ink(INK)
    return c


def surf(i):
    """What it breaks into: foam in a ring with violet water under it, a hole where the foe stands."""
    c, rng = Canvas(), random.Random(51)
    ring, fat = (76, 85, 93, 100, 107, 113, 118, 122)[i], (22, 32, 33, 30, 25, 18, 12, 6)[i]
    puffs = []
    for k in range(32):
        a = k / 32 * math.tau + rng.uniform(-0.12, 0.12)
        s = (rng.uniform(0.86, 1.16) if k % 3 == 0 else rng.uniform(0.42, 0.74)) * (0.74 if math.sin(a) > 0.3 else 1)
        far = ring * (1 if k % 3 == 0 else rng.choice((0.9, 1.0, 1.22)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.8 - 4, fat * s))
    for k, (x, y, r) in enumerate(puffs):  # the water that carries it
        a = math.atan2(y - OY, x - OX)
        if k % 2 == 0 and r > 5:
            tongue(c, x, y, a, r * 2 + 3, r * 0.56 + 2, r * 0.5, (INK,))
            tongue(c, x, y, a, r * 2, r * 0.56, r * 0.5, (VIOLET, IRIS, PERI))
    billow(c, puffs, (IRIS, LILAC, SILVER, WHITE))
    for x, y, r in puffs[::3]:  # small holes in the foam
        for n in range(3):
            b = n * 2.1 + x
            if r > 10:
                disc(c, x + math.cos(b) * r * 0.5, y + math.sin(b) * r * 0.4, r * 0.09, ((1, PERI),))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(22)
    r = (38, 68, 84, 95, 104, 112, 118)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.1, 0.1)
        start, long, w = r * (0.16 if i < 2 else 0.56 + 0.06 * i), r * rng.uniform(0.6, 1.04) * (1, 1, 0.92, 0.76, 0.58, 0.42, 0.28)[i], (13, 15, 13, 10.4, 8, 6, 4)[i]
        bend = r * (0.34 if i > 1 else 0.2)  # all of them curl the same way
        x, y, a = OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a - 0.3
        tongue(c, x, y, a, long + 3, w + 1.8, bend, (INK,))
        tongue(c, x, y, a, long, w, bend, (VIOLET, BLUE, LILAC) if k % 3 else (IRIS, LILAC, WHITE))
        if i > 1:
            ex, ey = x + math.cos(a) * long * 1.04 - math.sin(a) * bend, y + math.sin(a) * long * 1.04 + math.cos(a) * bend
            q = (0, 0, 7.4, 7, 5.6, 4.4, 3)[i] * rng.uniform(0.7, 1.1)
            for far, z in ((0.2, 1), (0.42, 0.55)):  # drops that fly on before it
                disc(c, ex + math.cos(a + 0.6) * r * far, ey + math.sin(a + 0.6) * r * far, q * z, ((1, INK), (0.74, LILAC), (0.4, WHITE)))
    if i < 2:
        disc(c, OX, OY, r * 0.7, ((1, PERI), (0.84, SILVER), (0.6, WHITE)), 0.92)
    c.ink(INK)
    return c


def foam(i):
    c, r = Canvas(), (7, 10, 11, 9, 6)[i]
    puffs = [(OX, OY, r)] + [(OX + math.cos(k * 1.3 + i) * r * 0.9, OY + math.sin(k * 1.3 + i) * r * 0.7, r * (0.4 + 0.1 * (k % 3))) for k in range(5)]
    for share, off, tone in ((1, 0, PERI), (0.78, -0.14, SILVER), (0.48, -0.26, WHITE)):
        for x, y, q in puffs:
            disc(c, x + off * q, y + off * q, q * share, ((1, tone),))
    if i > 2:
        c.on &= shards((i - 2) * 0.24, 9, 3)
    c.ink(VIOLET)
    return c


def drop(i):
    c, a = Canvas(), (0.3, 1.1, 1.9, 2.8)[i]
    tongue(c, OX + math.cos(a) * 10, OY + math.sin(a) * 10, a + math.pi, 24, (6.4, 5.4, 6, 4.6)[i], 3, (IRIS, PERI, WHITE))
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (12, 9, 6.4, 4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, GOLD), (0.78, SUN), (0.44, WHITE)):
        q = r * share
        c.put((x / q + y / (q * 0.34) < 1) | (y / q + x / (q * 0.34) < 1) | (x + y < q * 0.5), tone)
    c.ink(BRONZE)
    return c


def main():
    counts = {'moon': (moon, 7), 'wave': (wave, 14), 'pool': (pool, 10), 'swell': (swell, 8), 'surf': (surf, 8), 'burst': (burst, 7), 'foam': (foam, 5), 'drop': (drop, 4), 'glint': (glint, 4)}
    bake('moon-tide', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
