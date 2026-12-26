"""Bakes the jellyfish of nebula of the star-sea mother's special (MA66, move 606) into the pixel part pack `nebula-jelly`.

    python scripts/vfx/specials/bake_nebula_jelly.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool              a pool of night sky on the floor: opens (3), turns (3), closes (3); 9
  bell              a giant jellyfish, its bell a window into a nebula full of gold stars, the pivot is the middle of its rim:
                    gathers out of star dust (3), swims (4), shines (2), draws together (2), shut and lit (1), goes to star
                    dust (4); 16
  star              a falling gold star with its tail (4)
  glint             where it lands (4)
  burst             the blow: clouds of nebula and rays of stars, hollow (7)
  dust              star dust (5)
"""
import math
import random

import numpy as np

from bake_root_hands import over
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, INDIGO, ROYAL, VIOLET, PURPLE, ORCHID, LILAC = rgb('0f0620', '1f1146', '381e6d', '5a2c98', '8a45a2', 'a058b4', 'c67cdc', 'e6b4f4')
ROSE, PEACH, CREAM, WHITE = rgb('f19aab', 'f8c4b0', 'fde3c3', 'fffdf0')
BRASS, GOLD, SUN = rgb('c8862c', 'fcc64a', 'ffeb94')
SKY, HOTSKY = (NIGHT, INDIGO, ROYAL, VIOLET, ORCHID, ROSE), (INDIGO, ROYAL, PURPLE, ORCHID, ROSE, CREAM)


def nebula(X, Y, turn, size=1.0):
    """Clouds: 0 (empty night) to 5 (the bright heart of a cloud) for every pixel."""
    u, v = X / 34 / size, Y / 26 / size
    for k in range(3):
        u, v = u + 0.55 * np.sin(1.3 * v + turn + k * 1.7), v + 0.5 * np.cos(1.1 * u - turn * 0.7 + k * 2.3)
    f = np.sin(u * 0.9 + 0.6 * v + 0.4) + 0.55 * np.sin(1.9 * v - 0.8 * u + 1.2) + 0.28 * np.sin(3.7 * u + 1.7 * v)
    return np.digitize(f, (-0.62, -0.1, 0.42, 0.92, 1.34))


def star4(c, x, y, r, tones=(BRASS, GOLD, SUN), slim=0.62, on=None):
    """A star of four points."""
    for share, tone in zip((1, 0.74, 0.42), tones):
        def inside(X, Y):
            return np.abs(X - x) ** slim + np.abs(Y - y) ** slim <= (r * share) ** slim
        if on is None:
            c.dot(x, y, r + 1, inside, tone)
        else:
            c.put(inside(XX, YY) & on, tone)


def limb(c, points, r0, r1, tones, lit=(-0.3, -0.26)):
    """A soft arm along a bent line: its tones laid over each other to the light, a pale curled end."""
    d, n = Canvas(), len(points) - 1
    for layer, (share, tone, end) in enumerate(tones):
        for k in range(n):
            r = (r0 + (r1 - r0) * k / n)
            if not end[0] <= k / n <= end[1]:
                continue
            off = (1 - share) * r
            (x0, y0), (x1, y1) = points[k], points[k + 1]
            near_line(d, x0 + lit[0] * off * 2, y0 + lit[1] * off * 2, x1 + lit[0] * off * 2, y1 + lit[1] * off * 2, max(0.7, r * share), tone)
    over(c, d, INK)


FLESH = ((1, INDIGO, (0, 1)), (0.86, ROYAL, (0, 1)), (0.7, VIOLET, (0, 1)), (0.48, PURPLE, (0, 0.7)), (0.28, ORCHID, (0, 0.6)), (1, VIOLET, (0.5, 1)), (0.86, ROSE, (0.56, 1)), (1, ROSE, (0.7, 1)), (0.86, PEACH, (0.68, 1)), (0.62, CREAM, (0.72, 1)))
SILK = ((1, VIOLET, (0, 1)), (0.8, ROSE, (0, 1)), (0.56, PEACH, (0.06, 1)), (0.3, CREAM, (0.1, 1)))


def curl(x, y, long, lean, turn, ring=0.3):
    """A tentacle that hangs from (x, y), leans to a side (left when below 0) and rolls its end up on that side."""
    pts, a, n = [(x, y)], math.pi / 2 - lean, 36
    for k in range(n):
        t = k / n
        a += 0.055 * math.sin(t * 6.4 + turn) + (lean * 0.02 if t < 0.66 else -math.copysign(ring * (0.7 + 1.5 * (t - 0.66)), lean))
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
        pts.append((x, y))
    return pts


#        half width of the belly, height, how far the rim is open, turn of the arms, how far they are drawn in, light
BELLS = ((150, 116, 1, 0, 0, 0), (150, 116, 1, 0.5, 0, 0), (150, 116, 1, 1, 0, 0),
         (150, 116, 1, 1.5, 0, 0), (157, 108, 1.03, 3.1, 0, 0), (150, 116, 1, 4.6, 0, 0), (139, 127, 0.94, 6.2, 0.14, 0),
         (155, 112, 1.04, 7.2, -0.12, 1), (149, 120, 1, 8.6, -0.12, 1),
         (140, 136, 0.74, 9.4, 0.5, 1), (124, 154, 0.42, 10.4, 0.9, 1), (116, 160, 0.12, 11, 1.25, 2),
         (118, 160, 0.12, 11, 1.25, 1), (120, 160, 0.12, 11, 1.25, 1), (122, 160, 0.12, 11, 1.25, 0), (124, 160, 0.12, 11, 1.25, 0))
LOSS = (0.74, 0.5, 0.24) + (0,) * 9 + (0.24, 0.48, 0.7, 0.88)
STARS = ((-46, 74, 21), (34, 52, 12), (66, 80, 8), (4, 98, 8), (-88, 46, 8), (-8, 40, 6), (90, 42, 6))


def bell(i):
    c = Canvas()
    wide, tall, open_, turn, drawn, lit = BELLS[i]
    rim = wide * open_
    # The arms: silk ones in the middle, then the thick ones, the outer ones last.
    for k, u in enumerate((-0.36, 0.34, 0.0)):
        x = OX + u * rim
        pts = [(x + (7 + 9 * q) * math.sin(q * 5.2 + turn + k * 2) * (1 - 0.6 * max(0, drawn)), OY - 6 + q * (112 - 16 * abs(u) * 3 - 34 * max(0, drawn)) + 0.0) for q in np.linspace(0, 1, 26)]
        limb(c, pts, 10, 4, SILK)
    for k, (u, lean, long) in enumerate(((-0.44, -0.08, 190), (0.44, 0.08, 182), (-0.66, -0.19, 190), (0.66, 0.19, 194))):
        pts = curl(OX + u * rim, OY - 6, long * (1 - 0.24 * max(0, drawn)), lean * (1 - 0.9 * drawn), turn + k * 1.9)
        limb(c, pts, 16 if k > 1 else 14, 4.6, FLESH)
    # The bell.
    X, Y = XX - OX, YY - OY
    v = np.clip(-Y / tall, 0, 1)
    k = np.clip(v / 0.5, 0, 1)
    k = k * k * (3 - 2 * k)
    half = wide * np.clip(1 - v ** 2.5, 0, 1) ** 0.5 * (open_ + (1 - open_) * k) + 7 * np.clip(1 - v / 0.12, 0, 1) * min(1, open_)
    u = np.clip(X / np.maximum(half, 1), -1, 1)
    long_ = np.arcsin(u)  # round the bell
    n = 5.5
    lobe = np.abs(np.sin(long_ * n + math.pi / 2 * 0))
    lobe = np.sqrt(np.clip(1 - (1 - lobe) ** 2, 0, 1))
    low = (9 + 13 * np.cos(long_) * min(1, open_ + 0.2)) + 13 * lobe - 9  # the hem in scallops, bowed towards the viewer
    body = (np.abs(X) < half) & (Y < low) & (-Y < tall)
    s = Canvas()
    s.put(body, ROYAL)
    round_ = -0.62 * u + 0.62 * (v - 0.28)
    for lim, tone in ((-0.36, VIOLET), (0.02, PURPLE), (0.34, ORCHID), (0.66, LILAC)):
        s.put(body & (round_ > lim), tone)
    # The hem: lilac, rose, peach and cream, pleat by pleat.
    d = low - Y  # up from the hem
    for lim, tone in ((44, VIOLET), (38, PURPLE), (30, ORCHID), (23, ROSE), (16, PEACH), (10, CREAM)):
        s.put(body & (d < lim + 6 * lobe) & (u < 0.86), tone)
        s.put(body & (d < lim - 4 + 6 * lobe) & (u >= 0.86), (VIOLET, VIOLET, PURPLE, PURPLE, ROSE, PEACH)[(44, 38, 30, 23, 16, 10).index(lim)])
    pleat = np.abs(np.sin(long_ * n))
    s.put(body & (d < 40) & (pleat < 0.13), VIOLET)
    s.put(body & (d < 22) & (pleat < 0.1), INK)
    s.put(body & (d < 4.2) & (lobe > 0.7), WHITE)
    # The window: a night full of clouds and gold stars.
    x, y = X / wide, (-Y / tall - 0.34)
    edge = 0.33 + 0.045 * np.sin(long_ * 5.5 + 0.7)
    pane = (np.abs(u) < 0.83 - 0.05 * np.sin(v * 9)) & (v > edge) & (v < 0.93) & (np.abs(u) < 0.98 - 0.2 * v)
    rim_ = (np.abs(u) < 0.87 - 0.05 * np.sin(v * 9)) & (v > edge - 0.035) & (v < 0.955) & (np.abs(u) < 1.02 - 0.2 * v)
    s.put(rim_ & body, INK if lit < 2 else GOLD)
    tones = np.array(HOTSKY if lit else SKY)
    s.put(pane & body, NIGHT)
    s.rgb[pane & body] = tones[nebula(X + 60, Y, 0.5 + turn * 0.09)][pane & body]
    rng = random.Random(4)
    for _ in range(46):
        px, py = OX + rng.uniform(-0.8, 0.8) * wide, OY - rng.uniform(0.36, 0.93) * tall
        s.put((np.abs(XX - px) < rng.choice((0.8, 1.3))) & (np.abs(YY - py) < 1) & pane, rng.choice((WHITE, CREAM, LILAC)))
    for m, (px, py, r) in enumerate(STARS):
        q = 1 + 0.16 * math.sin(turn * 2 + m * 2) + 0.3 * (lit > 0)
        star4(s, OX + px * wide / 150, OY - py * tall / 116, r * q, (BRASS, GOLD, SUN) if lit < 2 else (GOLD, SUN, WHITE), on=pane)
    # Wet light on the bell, and a shine down its right side.
    s.put(body & (np.abs(u + 0.9 - 0.06 * v) < 0.026) & (v > 0.2) & (v < 0.62), LILAC)
    s.put(body & (np.hypot((X + wide * 0.4) * 0.6 + (Y + tall * 0.95) * 0.5, (Y + tall * 0.93) * 1.6) < 7), WHITE)
    over(c, s, INK)
    if lit == 2:
        for m in range(9):  # points of light off the shut bell
            a = -math.pi / 2 + (m - 4) * 0.4
            star4(c, OX + math.cos(a) * (wide + 14), OY - 78 + math.sin(a) * 102, 15 if m % 2 else 9, (GOLD, SUN, WHITE))
    if LOSS[i]:
        c.on &= shards(LOSS[i], 24, 6)
        rng = random.Random(i)
        for _ in range(int(60 * LOSS[i] if i < 3 else 50)):
            a, r = rng.uniform(0, math.tau), rng.uniform(0.2, 1) ** 0.6
            star4(c, OX + math.cos(a) * r * (wide + 20 * LOSS[i]), OY - 40 + math.sin(a) * r * 116, rng.uniform(4, 9), rng.choice(((VIOLET, ORCHID, LILAC), (BRASS, GOLD, SUN), (ROSE, PEACH, WHITE))))
    c.ink(INK)
    return c


def pool(i):
    c = Canvas()
    grow, gone = (0.4, 0.72, 0.94, 1, 1, 1, 0.94, 0.76, 0.5)[i], (0, 0, 0, 0, 0, 0, 0.1, 0.3, 0.6)[i]
    X, Y = (XX - OX) / grow, (YY - OY) / 0.44 / grow
    a, d = np.arctan2(Y, X), np.hypot(X, Y)
    r = 148 + 9 * np.sin(a * 5 + i * 0.5) + 6 * np.sin(a * 9 - i * 0.8)
    for more, tone in ((0, LILAC), (-5, ORCHID), (-13, ROYAL), (-22, NIGHT)):
        c.put(d < r + more, tone)
    inside = d < r - 26
    swirl = a + 2.2 * d / 150 - i * 0.35  # the clouds go round
    f = np.digitize(np.sin(swirl * 2) + 0.5 * np.sin(swirl * 5 + d / 17) + 0.3 * np.sin(d / 9), (-0.3, 0.3, 0.8, 1.2, 1.5))
    c.rgb[inside] = np.array(SKY)[f][inside]
    rng = random.Random(8)
    for k in range(26):
        b, q = rng.uniform(0, math.tau) + i * 0.16, rng.uniform(14, 118)
        star4(c, OX + math.cos(b) * q * grow, OY + math.sin(b) * q * 0.44 * grow, rng.choice((2, 2, 3, 6)), (GOLD, SUN, WHITE) if k % 3 else (LILAC, WHITE, WHITE))
    if gone:
        c.on &= shards(gone, 26, 2)
    c.ink(INK)
    return c


def star(i):
    c = Canvas()
    y = OY + 6
    for m, (dx, long) in enumerate(((-6, 40), (6, 46), (0, 72))):
        tongue(c, OX + dx, y, -math.pi / 2, long * (1, 0.88, 1.06, 0.94)[(i + m) % 4], 8 if m == 2 else 5, (3, -3)[(i + m) % 2], (ROYAL, ORCHID, ROSE) if m < 2 else (PURPLE, ROSE, CREAM))
    c.ink(INK)
    s = Canvas()
    star4(s, OX, y, (21, 24, 21, 18)[i], (GOLD, SUN, WHITE), 0.72)
    over(c, s, INK)
    c.ink(INK)
    return c


def glint(i):
    c = Canvas()
    r = (26, 34, 28, 16)[i]
    for k in range(8):
        a = k / 8 * math.tau + 0.2
        tongue(c, OX + math.cos(a) * r * (0.1 if i < 2 else 0.7), OY + math.sin(a) * r * (0.05 if i < 2 else 0.36), a, r * (0.5 if i else 0.8), (7, 6, 4, 2.6)[i], 0, (VIOLET, ORCHID, CREAM))
    c.ink(INK)
    if i < 3:
        s = Canvas()
        star4(s, OX, OY - 2, r * (1.1, 0.9, 0.5)[i], (GOLD, SUN, WHITE), 0.6)
        over(c, s, INK)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (60, 94, 108, 119, 128, 135, 140)[i]
    for k in range(16):  # rays of rose and gold light
        a = k / 16 * math.tau + rng.uniform(-0.08, 0.08)
        start = r * (0.2 if i < 2 else 0.62 + 0.05 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.5, 0.8) * (1 if i < 4 else 0.7), (17, 18, 15, 11, 8, 5, 3)[i], 6 * (1 if k % 2 else -1), (ROYAL, ORCHID, CREAM) if k % 2 else (BRASS, GOLD, WHITE))
    c.ink(INK)
    if i < 6:  # clouds in between
        for k in range(12):
            a = (k + 0.5) / 12 * math.tau + rng.uniform(-0.1, 0.1)
            q, s, w = r * (0.5 if i < 2 else 0.74 + 0.03 * i), Canvas(), (30, 34, 27, 20, 14, 8)[i] * rng.uniform(0.8, 1.15)
            x, y = OX + math.cos(a) * q, OY + math.sin(a) * q * 0.86
            for share, tone in ((1, ROYAL), (0.86, VIOLET), (0.7, ORCHID), (0.48, LILAC)):
                for m in range(5 if share > 0.5 else 2):
                    b = m * 1.26 + 2.6
                    px, py, pr = x + math.cos(b) * w * 0.45 - (1 - share) * w * 0.3, y + math.sin(b) * w * 0.36 - (1 - share) * w * 0.34, w * 0.64 * share
                    s.dot(px, py, pr + 1, lambda X, Y: np.hypot(X - px, Y - py) < pr, tone)
            over(c, s, INK)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.9)
        jag = 0.7 + 0.3 * np.abs((a / math.tau * 12 + 0.25 * i) % 1 - 0.5) * 2
        for share, tone in ((0.86, ORCHID), (0.72, ROSE), (0.56, CREAM), (0.4, WHITE)):
            c.put(d < r * share * jag, tone)
            star4(c, OX, OY, r * share * 1.9, (tone, tone, tone), 0.55)
    for k in range(10):
        a = (k + 0.3) / 10 * math.tau
        star4(c, OX + math.cos(a) * r * 1.16, OY + math.sin(a) * r, (9, 12, 12, 10, 8, 6, 4)[i], (GOLD, SUN, WHITE))
    c.ink(INK)
    return c


def dust(i):
    c = Canvas()
    star4(c, OX, OY, (13, 15, 12, 9, 6)[i], ((GOLD, SUN, WHITE), (ORCHID, LILAC, WHITE))[i % 2], 0.66)
    c.ink(INK)
    return c


def main():
    counts = {'pool': (pool, 9), 'bell': (bell, 16), 'star': (star, 4), 'glint': (glint, 4), 'burst': (burst, 7), 'dust': (dust, 5)}
    bake('nebula-jelly', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
