"""Bakes the neon sign of the neon raptor's special (AW12, move 343) into the pixel part pack `neon-sign`.

    python scripts/vfx/specials/bake_neon_sign.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  sign              a sign on two chains, the head of a dragon in glass tubes, looking to the left; the pivot is its middle: dark
                    (1), lit piece by piece (5), all of it (2), half out (1), too bright (1), white (1), dead (1), to pieces (4); 16
  pool              its light on the floor: weak (1), stronger (1), full (2), goes out (2); 6
  jump              the light that leaves the tubes and leaps down (3)
  cracks            the blow: jagged cracks of neon light in the air, hollow (7)
  tube, spark       splinters of glass and sparks (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, NIGHT, COAL, SLATE, STEEL, SILVER, PEARL = rgb('0e0b18', '1a1728', '2a2640', '423c5a', '726c88', 'b4b0c4', 'e8e6f0')
WINE, MAGENTA, PINK, ROSE = rgb('4a1050', 'a81890', 'fa2cd4', 'ff9cf0')
NAVY, TEAL, CYAN, ICE, WHITE = rgb('0c3a56', '0a7ea4', '04dcfa', 'a4f8ff', 'ffffff')
HUES = {'p': (WINE, MAGENTA, PINK, ROSE), 'c': (NAVY, TEAL, CYAN, ICE)}
HALF, TALL = 134, 88
# The tubes, in the order in which they are lit: colour and points.
TUBES = (
    ((('c', ((-8, 36), (-34, 57), (-86, 53), (-98, 38), (-58, 41), (-8, 36))), ('c', ((-8, 36), (8, 58), (44, 68))))),
    ((('c', ((-8, 36), (-34, 22), (-74, 15), (-114, 12), (-108, -12), (-64, -28), (-22, -46), (16, -40))),)),
    ((('p', ((-48, -13), (-14, -24), (-20, -7), (-48, -13))), ('p', ((-102, 14), (-95, 27), (-88, 15))), ('p', ((-72, 17), (-65, 30), (-57, 19))), ('p', ((-84, 39), (-79, 28), (-71, 40))))),
    ((('p', ((-20, -48), (36, -76), (18, -40))), ('c', ((20, -36), (92, -66), (38, -18))))),
    ((('p', ((40, -16), (116, -32), (46, 4))), ('c', ((46, 8), (114, 12), (38, 27))), ('p', ((34, 30), (92, 46), (16, 46))))),
)


def far(points):
    """How far each place is from a bent line."""
    d = np.full(XX.shape, 1e9)
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        dx, dy = x1 - x0, y1 - y0
        k = np.clip(((XX - OX - x0) * dx + (YY - OY - y0) * dy) / (dx * dx + dy * dy), 0, 1)
        d = np.minimum(d, np.hypot(XX - OX - x0 - k * dx, YY - OY - y0 - k * dy))
    return d


def chain(c, x, y0, y1):
    s, y, k = Canvas(), y0, 0
    while y < y1:
        if k % 2:
            near_line(s, x, y, x, y + 7, 2.4, STEEL)
            near_line(s, x - .8, y, x - .8, y + 6, 1, SILVER)
        else:
            s.dot(x, y + 4, 9, lambda X, Y, q=y + 4: (np.hypot((X - x) * 1.25, (Y - q) * .82) < 6.2) & (np.hypot((X - x) * 1.25, (Y - q) * .82) > 2.9), STEEL)
            s.dot(x, y + 4, 9, lambda X, Y, q=y + 4: (np.hypot((X - x) * 1.25, (Y - q) * .82) < 6.2) & (np.hypot((X - x) * 1.25, (Y - q) * .82) > 4) & (X < x), SILVER)
        y, k = y + 7, k + 1
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


def sign(i):
    c = Canvas()
    lit = (0, 1, 2, 3, 4, 5, 5, 5, 3, 5, 5, 0, 0, 0, 0, 0)[i]
    glow = 0 if i in (0, 11, 12, 13, 14, 15) else 3 if i == 9 else 4 if i == 10 else 2
    for s in (-1, 1):
        chain(c, OX + s * 96, OY - 158, OY - TALL - 8)
        x, y = OX + s * 96, OY - 160  # the wheel it hangs from
        for r, tone in ((14, INK), (12, SLATE), (9.4, STEEL), (6.4, COAL), (4.4, HUES['p' if s < 0 else 'c'][2] if glow else COAL), (2, WHITE if glow else STEEL)):
            c.dot(x, y, r, lambda X, Y: np.hypot(X - x, Y - y) < r, tone)
    x, y = XX - OX, YY - OY
    # Eight corners: the frame, the board with its rows of holes.
    shape = np.maximum(np.maximum(np.abs(x) - HALF, np.abs(y) - TALL), (np.abs(x) - HALF + np.abs(y) - TALL + 18) * .72)
    for w, tone in ((2, INK), (0, SLATE), (-2.4, STEEL)):
        c.put(shape < w, tone)
    c.put((shape < -2.4) & (shape > -5.4) & (y < 0) & (x < HALF * .7), PEARL)
    c.put((shape < -2.4) & (shape > -5.4) & ((y > TALL * .8) | (x > HALF * .92)), SLATE)
    c.put(shape < -9, INK)
    c.put(shape < -11, NIGHT)
    holes = (np.floor(XX) % 6 < 2) & (np.floor(YY + 3 * (np.floor(XX / 6) % 2)) % 6 < 2)
    c.put((shape < -13) & holes, COAL)
    for k in range(8):  # rivets of pale metal, like its plates
        rx, ry = (-1, 1, -1, 1, 0, 0, -.5, .5)[k] * (HALF - 24 if k < 4 else HALF - 6 if k < 0 else 86), (-1, -1, 1, 1, -1, 1, 1, 1)[k] * (TALL - 4.4)
        c.dot(OX + rx, OY + ry, 6, lambda X, Y: np.abs(X - OX - rx) + np.abs(Y - OY - ry) < 5, INK)
        c.dot(OX + rx, OY + ry, 6, lambda X, Y: np.abs(X - OX - rx) + np.abs(Y - OY - ry) < 3.4, PEARL)
    # The tubes, and on the board the light round those that burn.
    inside, rows = shape < -11, [(hue, far(pts), n) for n, group in enumerate(TUBES) for hue, pts in group]
    on = lambda n, k: n < lit and not (i == 8 and k % 2) or i == 8 and n > 3 and k % 3 == 0
    burn = [(hue, d) for k, (hue, d, n) in enumerate(rows) if on(n, k)]
    for reach, tone in ((14, 0), (9, 1)) if glow else ():
        near, who = np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
        for hue, d in burn:
            who = np.where(d < near, 0 if hue == 'p' else 1, who)
            near = np.minimum(near, d)
        for k, hue in enumerate('pc'):
            c.put(inside & (near < reach * (.8 + .16 * glow)) & (who == k) & (holes | (reach < 10) | (glow > 2)), HUES[hue][tone] if not (glow > 2 and tone) else HUES[hue][1])
    for k, (hue, d, n) in enumerate(rows):
        c.put(d < 4.6, INK)
        if on(n, k):
            for r, tone in ((3.8 + .6 * (glow > 2), HUES[hue][2]), (2.3, HUES[hue][3]), (1.5 if glow < 4 else 3.6, WHITE)):
                c.put(d < r, tone)
        else:
            c.put(d < 3.4, SLATE if i < 11 else COAL)
            c.put((d < 1.3), STEEL if i < 11 else SLATE)
            if i == 11:
                c.put((d < 5) & (np.sin((XX * .8 + YY) * .16 + k * 2) > .74), INK)
    for px, py in ((-8, 36), (16, -40), (44, 68)):  # where the wire goes in
        c.dot(OX + px, OY + py, 7, lambda X, Y: np.abs(X - OX - px) + np.abs(Y - OY - py) < 5.6, INK)
        c.dot(OX + px, OY + py, 7, lambda X, Y: np.abs(X - OX - px) + np.abs(Y - OY - py) < 4, SILVER)
    if i > 11:
        c.on &= shards((i - 11) * .2, 32, 5)
    c.ink(INK)
    return c


def pool(i):
    """The light of the sign on the floor, in bars that lie across each other."""
    c = Canvas()
    x, y = XX - OX, (YY - OY) / .42
    bars = np.floor((YY - OY + 60) / 5)
    wave = 9 * np.sin(bars * 2.1 + i * 1.4)
    size, gap = (.55, .8, 1, 1.03, .9, .7)[i], (.7, .35, .1, .1, .45, .8)[i]
    on = np.hypot(x + wave, y) < 142 * size
    on &= ((YY - OY + 60) % 5 < 3.4) & (np.sin(bars * 3.7 + np.floor(XX / 17) * 1.9 + i) > gap * 2 - 1.3)
    left = x + wave * 2 < 0
    c.put(on & left, WINE if i in (0, 5) else MAGENTA)
    c.put(on & ~left, NAVY if i in (0, 5) else TEAL)
    inner = on & (np.hypot(x + wave, y) < 98 * size) & (np.sin(bars * 2.3 + np.floor(XX / 11)) > -.2) & (i > 0)
    c.put(inner & left, PINK if i in (2, 3) else MAGENTA)
    c.put(inner & ~left, CYAN if i in (2, 3) else TEAL)
    c.put(inner & (np.hypot(x + wave, y) < 60 * size) & (np.sin(bars * 1.3 + np.floor(XX / 9) * 2) > .4) & (i in (2, 3)), WHITE)
    return c


def jag(c, x, y, a, long, r, rng, hue, n=4, fork=0):
    """A crack: straight pieces that turn by 45 degrees, a thin white heart."""
    row = [(x, y)]
    for k in range(n):
        b = a + (0, .79, -.79, .4, -.4)[rng.randrange(5)] * (1 if k else 0)
        step = long / n * rng.uniform(.75, 1.25)
        x, y = x + math.cos(b) * step, y + math.sin(b) * step * .9
        row.append((x, y))
        if fork and k in (1, 2) and rng.random() < .8:
            jag(c, x, y, b + rng.choice((-1, 1)) * 1.0, long * .42, r * .7, rng, hue, 2)
    m = len(row) - 1
    for share, tone in ((1, HUES[hue][1]), (.66, HUES[hue][2]), (.3, WHITE)):
        left, right = [], []
        for k, (x, y) in enumerate(row):
            p, q = row[max(0, k - 1)], row[min(m, k + 1)]
            d = math.hypot(q[0] - p[0], q[1] - p[1]) or 1
            w = r * share * (.12, 1.25, 1, .8, .5)[min(k, 4)] * (1 if k < m else 0) + .5
            nx, ny = -(q[1] - p[1]) / d * w, (q[0] - p[0]) / d * w
            left.append((x + nx, y + ny))
            right.append((x - nx, y - ny))
        c.poly(left + right[::-1], tone)


def jump(i):
    c, rng = Canvas(), random.Random(i + 11)
    for k in range(5):
        jag(c, OX + (k - 2) * 26, OY - 62 + 8 * abs(k - 2), math.pi / 2 - (k - 2) * .2, 120, (8, 10, 7)[i], rng, 'p' if (k + i) % 2 else 'c', 5, 1)
    c.ink(INK)
    return c


def cracks(i):
    c, rng = Canvas(), random.Random(17)
    r = (60, 100, 112, 119, 124, 128, 131)[i]
    for k in range(12):
        a = k / 12 * math.tau + rng.uniform(-.1, .1)
        r0 = r * (.06 if i < 2 else .42 + .07 * i)
        jag(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .88, a, r * rng.uniform(.95, 1.3) - r0, (11, 13, 11, 9, 6.6, 4.6, 2.8)[i], random.Random(k + 40), 'p' if k % 2 else 'c', 4, 1 if i < 5 else 0)
    if i < 2:  # a star with straight edges
        x, y = np.abs(XX - OX), np.abs(YY - OY)
        for share, tone in ((.74, PINK), (.6, CYAN), (.48, ICE), (.36, WHITE)):
            c.put(np.minimum(x * 1.8 + y * .8, x * .8 + y * 1.8) < r * share * 1.1, tone)
    c.ink(INK)
    return c


def tube(i):
    c, a, hue = Canvas(), i * .8 + .4, 'p' if i % 2 else 'c'
    x, y = math.cos(a) * 11, math.sin(a) * 11
    bx, by = OX + x * .2 - y * .35, OY + y * .2 + x * .35
    for r, tone in ((3.6, HUES[hue][1]), (2.6, HUES[hue][2]), (1.1, WHITE)):
        near_line(c, OX - x, OY - y, bx, by, r, tone)
        near_line(c, bx, by, OX + x, OY + y, r, tone)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (8, 6.4, 4.8, 3)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, CYAN if i % 2 else PINK), (.7, ICE if i % 2 else ROSE), (.4, WHITE)):
        c.put(np.minimum(x * 3.4 + y, x + y * 3.4) < r * share * 1.5, tone)
    c.ink(INK)
    return c


def main():
    counts = {'sign': (sign, 16), 'pool': (pool, 6), 'jump': (jump, 3), 'cracks': (cracks, 7), 'tube': (tube, 4), 'spark': (spark, 4)}
    bake('neon-sign', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
