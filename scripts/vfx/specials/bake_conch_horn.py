"""Bakes the horn of the coral-armoured shell beast's special (MA32, move 212) into the pixel part pack `conch-horn`.

    python scripts/vfx/specials/bake_conch_horn.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  conch-<angle>   a giant conch with coral on its back, its mouth to the right, turned by the angle; the pivot is its middle:
                  quiet (1), full of light (1), blowing (1), to pieces (2); 5 for each of five angles
  jet-<angle>     a length of the water jet, 44 long, to be laid end to end, for every 15 degrees (2)
  coral           a branch of coral on the way: grows (3), stands (1), to pieces (2); 6
  reef            the coral that blooms behind the foe: grows (3), stands (1), to pieces (3); 7
  burst           the blow: a crown of water, hollow (6)
  drop            what flies (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, UMBER, BROWN, TAN, SAND, CREAM, CHALK = rgb('1a1626', '5c3c38', '96664c', 'c89c74', 'e6c89c', 'f8e8c8', 'fffaec')
WINE, CRIMSON, CORAL, ROSE, BLUSH = rgb('70182c', 'b8344a', 'f0685a', 'ff9c84', 'ffd2bc')
NAVY, BLUE, AZURE, SKY, ICE, WHITE = rgb('16305e', '2468a8', '2ea4d8', '6cd8f0', 'c8f6fc', 'ffffff')
TURNS = (-60, -30, 0, 30, 60)


def branch(rng, x, y, a, long, r, deep, out):
    """A limb of coral and all that grows from it: out gets (x0, y0, x1, y1, r)."""
    n = 3
    for k in range(n):
        b = a + rng.uniform(-0.2, 0.2)
        q = x + math.cos(b) * long / n, y + math.sin(b) * long / n
        out.append((x, y, *q, r * (1 - 0.1 * k)))
        x, y = q
        if deep and k:
            side = rng.choice((-1, 1)) if k == 1 else -1
            branch(rng, x, y, a + side * rng.uniform(0.55, 0.85), long * rng.uniform(0.5, 0.68), r * 0.76, deep - 1, out)
    if deep:
        branch(rng, x, y, a + rng.uniform(0.35, 0.6), long * 0.6, r * 0.76, deep - 1, out)


def limbs(c, rows, tones):
    """Dark whole, then smaller and lighter towards the upper left."""
    edge, *rest = tones
    for x0, y0, x1, y1, r in rows:
        near_line(c, x0, y0, x1, y1, r + 1.7, INK)
    for off, share, tone in zip((0, 0.12, 0.3, 0.42), (1, 0.8, 0.5, 0.24), (edge, *rest)):
        for x0, y0, x1, y1, r in rows:
            if r * share > 0.5:
                near_line(c, x0 - off * r, y0 - off * r, x1 - off * r, y1 - off * r, r * share, tone)


RED, PINK = (WINE, CRIMSON, CORAL, ROSE), (CRIMSON, CORAL, ROSE, BLUSH)
PALE, BLUES = (BROWN, TAN, SAND, CREAM), (NAVY, BLUE, AZURE, SKY)


def conch(angle, i):
    c, t = Canvas(), math.radians(angle)
    cos, sin = math.cos(t), math.sin(t)
    swell = (1, 1.03, 1.07, 1.05, 1.05)[i]
    X, Y = XX - OX, YY - OY
    x, v = (X * cos + Y * sin) / swell, (-X * sin + Y * cos) / swell
    p = lambda a, b: (OX + (a * cos - b * sin) * swell, OY + (a * sin + b * cos) * swell)
    # Coral on its back.
    rng, rows, more = random.Random(6), [], []
    for a, b, lean, long, r in ((-52, -30, -2.0, 40, 6.4), (-10, -56, -1.75, 50, 7.6), (22, -58, -1.2, 34, 6)):
        branch(rng, *p(a, b), lean + t * 0.6, long, r, 2, rows if a != -10 else more)
    limbs(c, rows, RED)
    limbs(c, more, PINK)
    # The shell: whorls that swell one after the other to the flared lip.
    slant = x + 0.3 * v
    ends = (-128, -110, -91, -69, -43, -8, 92)
    size = np.interp(x, (-126, -110, -91, -69, -43, -8, 30, 62, 90), (3, 13, 21, 30, 41, 56, 65, 66, 74))
    n = np.clip(np.searchsorted(ends, slant) - 1, 0, 5)
    low, high = np.take(ends, n), np.take(ends, n + 1)
    k = np.clip((slant - low) / (high - low), 0, 1)
    bulge = 0.84 + 0.2 * np.sin(np.clip(k * 1.25, 0, 1) * math.pi) ** 0.7
    half = size * np.where(n < 5, bulge, 0.84 + 0.2 * np.sin(np.clip(k * 2.2, 0, 0.5) * math.pi))
    on = (x > -124) & (x < 78) & (np.abs(v) < half)
    s = np.clip(v / np.maximum(half, 1), -1, 1)
    along = np.where(n < 5, (k - 0.5) * 0.9, np.clip(k - 0.3, -0.3, 0.3))
    light = (s * cos + along * sin) * -0.72 + (along * cos - s * sin) * -0.5 + 0.5 * np.sqrt(1 - s * s)
    near = Canvas()
    near.put(on, INK)
    from_ = near.on
    for _ in range(2):
        from_ = from_ | np.roll(from_, 1, 0) | np.roll(from_, -1, 0) | np.roll(from_, 1, 1) | np.roll(from_, -1, 1)
    c.put(from_, INK)
    c.put(on, UMBER)
    for level, tone in ((-0.42, BROWN), (-0.12, TAN), (0.2, SAND), (0.52, CREAM), (0.86, CHALK)):
        c.put(on & (light > level), tone)
    # Its pattern: rows of brown moons round every whorl, threads between them, a dark seam.
    turn = np.arcsin(s) * 3.4
    for at, dark in ((0.32, 1), (0.66, 0)):
        moon = np.abs((turn + n * 0.5 + dark * 0.5) % 1.1 - 0.55)
        mark = on & (moon < 0.34) & (np.abs(k - at - 0.09 * np.cos(moon * 5)) < (0.075 if dark else 0.05)) & (n > 0)
        c.put(mark, BROWN)
        c.put(mark & (light > 0.2), (np.array((206, 112, 78), np.uint8)))
        c.put(mark & (light < -0.2), UMBER)
    c.put(on & (n > 1) & (np.abs((k * 5) % 1 - 0.5) > 0.46) & (light > -0.3), TAN)
    c.put(on & (k < (0.06 if angle > -100 else 0)) & (n > 0), UMBER)
    c.put(on & (k > 0.06) & (k < 0.14) & (n > 0) & (light > 0.1), CHALK)
    # The mouth: a wide lip, rose inside, dark in its depth.
    q = lambda rx, ry, cx=72, cy=3: np.hypot((x - cx) / rx, (v - cy) / ry)
    wave = 1 + 0.045 * np.sin(np.arctan2((v - 3) / 78, (x - 72) / 34) * 11)
    c.put(q(37.5, 82) < wave, INK)
    c.put(q(35.5, 80) < wave, TAN)
    c.put(q(33.5, 77, 70.5, 1.5) < wave, CREAM)
    c.put((q(33, 76, 69.5, 0) < wave) & (v * cos - 20 * sin < -14), CHALK)
    c.put(q(27, 66, 74) < 1, WINE)
    hot = i in (1, 2)
    for rx, ry, cx, tone in ((26, 64, 74, CORAL), (23, 57, 75, ROSE if not hot else BLUSH), (18.5, 47, 76, CORAL), (15, 39, 77, CRIMSON), (11.5, 31, 78, WINE), (8.5, 23, 79, INK)):
        c.put(q(rx, ry, cx) < 1, tone)
    if hot:
        for rx, ry, tone in ((15, 39, BLUE), (12.6, 33, AZURE), (9.6, 26, SKY), (6.4, 18, WHITE)):
            c.put(q(rx * (1.1 if i == 2 else 0.9), ry * (1.1 if i == 2 else 0.9), 78) < 1, tone)
    # A little coral at its foot and two barnacles.
    rows = []
    branch(random.Random(3), *p(-26, 52), 1.7 + t * 0.7, 22, 4.6, 1, rows)
    limbs(c, rows, PINK)
    for a, b, r in ((6, 38, 9), (-8, 45, 6)):
        disc(c, *p(a, b), r, ((1, INK), (0.8, SAND), (0.5, UMBER)))
    if i > 2:
        c.on &= shards((0, 0, 0, 0.26, 0.6)[i], 34, 8)
    c.ink(INK)
    return c


def jet(angle, i):
    c, t = Canvas(), math.radians(angle)
    X, Y = XX - OX, YY - OY
    x, v = X * math.cos(t) + Y * math.sin(t), -X * math.sin(t) + Y * math.cos(t)
    turn = (x / 44 - i * 0.5) * math.tau
    lay = np.abs(x) < 25
    up = 21 + 2.6 * np.sin(turn) + 1.6 * np.sin(2 * turn + 1)
    down = 21 + 2.6 * np.sin(turn + 2.4) + 1.6 * np.sin(2 * turn + 2.6)
    f = np.where(v < 0, -v / up, v / down)
    side = v * math.cos(t) < 0 if abs(angle) < 85 else v * math.copysign(1, angle) > 0
    c.put(lay & (f < 1.1), INK)
    c.put(lay & (f < 1), BLUE)
    c.put(lay & (f < 0.9) & side, AZURE)
    c.put(lay & (f < 0.72), AZURE)
    strand = np.sin(turn + v * 0.16)
    c.put(lay & (f < 0.8) & (strand > 0.1), SKY)
    c.put(lay & (f < 0.42), SKY)
    c.put(lay & (f < 0.66) & (strand > 0.62), ICE)
    c.put(lay & (f < 0.3 + 0.08 * np.sin(turn * 2)), ICE)
    c.put(lay & (f < 0.15 + 0.06 * np.sin(turn + 1)), WHITE)
    c.put(lay & (np.abs(f - 0.88) < 0.07) & (np.sin(turn + (v > 0) * 2) > 0.3), WHITE)
    c.put(lay & (np.abs(f - 0.6) < 0.05) & (strand < -0.6), BLUE)
    return c


def coral(i):
    c, rng = Canvas(), random.Random(14)
    g = (0.34, 0.68, 1, 1.03, 1.03, 1.03)[i]
    for a, long, r, deep, tones, dx in ((-2.25, 30, 5, 1, PALE, -16), (-0.95, 32, 5.4, 1, PINK, 15), (-1.62, 44, 7, 2, RED, 0)):
        rows = []
        branch(rng, OX + dx, OY + 2, a, long * g, r * (0.55 + 0.45 * g), deep if g > 0.5 else min(deep, 1), rows)
        limbs(c, rows, tones)
    for dx, rx in ((-20, 13), (16, 15), (0, 18)):
        c.dot(OX + dx * g, OY + 5, 24, lambda X, Y: np.hypot((X - OX - dx * g) / (rx * g + 2), (Y - OY - 5) / 7.5) < 1, INK)
        c.dot(OX + dx * g, OY + 5, 24, lambda X, Y: np.hypot((X - OX - dx * g) / (rx * g), (Y - OY - 5) / 5.6) < 1, BROWN)
        c.dot(OX + dx * g, OY + 3.4, 24, lambda X, Y: np.hypot((X - OX - dx * g + 2) / (rx * g * 0.76), (Y - OY - 3.4) / 3.4) < 1, SAND)
    if i > 3:
        c.on &= shards((i - 3) * 0.34, 15, 3)
    c.ink(INK)
    return c


def tube(c, x, y, a, long, r, tones):
    """An organ-pipe sponge: a tube with a dark mouth."""
    ex, ey = x + math.cos(a) * long, y + math.sin(a) * long
    near_line(c, x, y, ex, ey, r + 1.8, INK)
    for off, share, tone in ((0, 1, tones[0]), (0.16, 0.8, tones[1]), (0.4, 0.46, tones[2]), (0.56, 0.18, tones[3])):
        near_line(c, x - off * r, y, ex - off * r, ey, r * share, tone)
    for share, tone in ((1.24, INK), (1.06, tones[3]), (0.76, tones[0]), (0.5, INK)):
        c.dot(ex, ey, r * 1.4, lambda X, Y: np.hypot((X - ex) / r, (Y - ey) / (r * 0.6)) < share, tone)


def reef(i):
    """It stands behind the foe: tall at both sides and over it."""
    c, rng = Canvas(), random.Random(26)
    g = (0.4, 0.8, 1.06, 1, 1, 1, 1)[i]
    foot = OY + 90
    for x, a, long, r, deep, tones in ((-24, -1.75, 104, 11, 3, RED), (34, -1.3, 98, 11, 3, PINK), (-84, -2.05, 74, 9.5, 2, PINK), (92, -1.05, 74, 9.5, 2, RED), (4, -1.55, 92, 9, 2, PALE)):
        rows = []
        branch(rng, OX + x, foot - 6, a, long * g, r * (0.5 + 0.5 * g), deep if g > 0.5 else 1, rows)
        limbs(c, rows, tones)
    for x, a, long, r, tones in ((-122, -1.85, 74, 10, BLUES), (-104, -1.7, 104, 12, BLUES), (128, -1.25, 66, 10, BLUES), (110, -1.42, 96, 12, BLUES), (-64, -1.7, 52, 9, PALE), (70, -1.4, 54, 9, PALE)):
        tube(c, OX + x, foot - 2, a, long * g, r * (0.6 + 0.4 * g), tones)
    for k in range(13):  # the rock it grows on
        u = (k / 12 - 0.5) * 2
        x, y, r = OX + u * 132, foot + 6 - 10 * u * u, (17 + 5 * math.sin(k * 2.3)) * (0.6 + 0.4 * g)
        for grow, dx, dy, tone in ((2, 0, 0, INK), (0, 0, 0, UMBER), (-3, -2, -2.4, BROWN), (-7, -4, -4.4, TAN), (-11.5, -5.4, -6, SAND)):
            c.dot(x + dx, y + dy, r + 4, lambda X, Y: np.hypot(X - x - dx, (Y - y - dy) / 0.62) < r + grow, tone)
    if i > 3:
        c.on &= shards((i - 3) * 0.26, 30, 5)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(19)
    r = (44, 72, 88, 100, 110, 118)[i]
    thin = (1, 1, 0.9, 0.72, 0.5, 0.3)[i]
    fires = []
    for k in range(17):
        a = k / 17 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.12 if i < 2 else 0.58 + 0.06 * i)
        fires.append((OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.42, 0.9) * thin, 22 * thin, 24 if k % 3 else -20))
    for share, end, tone in ((1, 1, BLUE), (0.78, 0.9, AZURE), (0.55, 0.78, SKY), (0.32, 0.62, ICE), (0.16, 0.46, WHITE)):
        for x, y, a, long, wide, curl in fires:
            tongue(c, x, y, a, long * end, wide * share, curl * end, (tone,))
        if i < 2:
            disc(c, OX, OY, r * 0.8 * share ** 0.6, ((1, tone),))
        else:  # the wall of water that joins them
            a, d = np.arctan2((YY - OY) / 0.86, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.86)
            inner = r * (0.56 + 0.06 * i) + 3 * np.sin(a * 9 + i)
            wide = 26 * thin * (0.75 + 0.25 * np.sin(a * 5 + i * 0.7)) * share
            c.put((d > inner - 2 + 8 * (1 - share) * thin) & (d < inner + wide), tone)
    if i > 1:  # foam at the tips
        for k, (x, y, a, long, wide, curl) in enumerate(fires):
            b = a + math.atan2(curl, long)
            far = long * (1.04 + 0.1 * i * (0.5 + 0.5 * math.sin(k * 2.4)))
            disc(c, x + math.cos(b) * far, y + math.sin(b) * far, (3 + 2.4 * abs(math.sin(k * 1.7))) * thin + 1, ((1, SKY), (0.7, WHITE)))
    if i > 3:
        c.on &= shards((i - 3) * 0.24, 20, 7)
    c.ink(NAVY)
    return c


def drop(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2, (21, 18, 14, 10)[i], (6.4, 5.4, 4.4, 3.2)[i], (3, -3, 2, 0)[i], (BLUE, SKY, WHITE))
    c.ink(NAVY)
    return c


def main():
    counts = {'coral': (coral, 6), 'reef': (reef, 7), 'burst': (burst, 6), 'drop': (drop, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('conch-horn', {**{f'conch-{a}': [(conch, a, i) for i in range(5)] for a in TURNS}, **{f'jet-{a}': [(jet, a, i) for i in range(2)] for a in ANGLES}, **clips})


if __name__ == '__main__':
    main()
