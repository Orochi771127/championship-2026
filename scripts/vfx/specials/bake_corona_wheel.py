"""Bakes the wheel and the sunrise of the dawn-crown lion's special (GR18, move 134) into the pixel part pack `corona-wheel`.

    python scripts/vfx/specials/bake_corona_wheel.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  halo              the ring that floats behind its head grows and catches fire (5)
  wheel-side        the golden wheel as tall as a house, rolling to the right: one eighth of a turn (4)
  wheel-slant       the same seen aslant (4)
  wheel-front       the same from the front, on its narrow side (4)
  sunrise           half a sun over the floor, pivot in the middle of its lower edge: comes up (4), shines (3), goes out in
                    pieces (5); 12
  burst             the blow: the wheel's fire thrown out all round (6)
  flame, ember      fire on its track, and sparks (5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, UMBER, BRONZE, GOLD, SUN, CREAM = rgb('2a1010', '7a3414', 'b8701c', 'f2b233', 'ffdd62', 'fff6cc')
RUST, RED, ORANGE, AMBER, WHITE = rgb('8e2a18', 'd83a18', 'fa6a1c', 'ffa62e', 'ffffff')


def prong(c, a, r0, r1, wide, x=OX, y=OY):
    """A point of its halo: slim at the root, spread at the end like a flame with two tips."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda r, w: (x + ux * r - uy * w, y + uy * r + ux * w)
    long = r1 - r0
    c.poly([p(r0 - 3, -wide), p(r0 + long * 0.5, -wide * 0.62), p(r1 - long * 0.1, -wide * 1.35), p(r1 - long * 0.2, 0), p(r1 + long * 0.08, wide * 0.7), p(r0 + long * 0.5, wide * 0.62), p(r0 - 3, wide)], BRONZE)
    c.poly([p(r0 - 3, -wide * 0.62), p(r0 + long * 0.5, -wide * 0.34), p(r1 - long * 0.16, -wide * 0.95), p(r1 - long * 0.27, 0), p(r1 - long * 0.04, wide * 0.46), p(r0 + long * 0.5, wide * 0.3), p(r0 - 3, wide * 0.62)], GOLD)
    s = -1 if ux * 0.8 - uy * 0.6 > 0 else 1  # the side that is turned to the light
    near_line(c, *p(r0, s * wide * 0.3), *p(r1 - long * 0.28, s * wide * 0.26), max(0.8, wide * 0.17), SUN)


def wheel(c, R, turn, fire):
    """A ring of gold with eight points, jewels between them, and fire that streams back from its turning."""
    rng = random.Random(5)
    if fire:
        for k in range(24):
            a = turn + (k / 24) * math.tau
            q = R * (0.36 + 0.26 * rng.random()) * fire * (1.15 if (k + round(turn * 5)) % 2 else 0.86)
            tongue(c, OX + math.cos(a) * R * 1.02, OY + math.sin(a) * R * 1.02, a - 0.85, q, R * 0.14, -R * 0.09, (RED, ORANGE, SUN))
        for k in range(8):  # the fire inside: eight tongues that run ahead of the turning
            a = turn + (k + 0.5) / 8 * math.tau
            tongue(c, OX + math.cos(a) * R * 0.9, OY + math.sin(a) * R * 0.9, a + math.pi - 0.62, R * 0.62 * fire, R * 0.12, R * 0.16, (RED, ORANGE, SUN))
    for k in range(8):
        prong(c, turn + k / 8 * math.tau, R * 1.08, R * 1.52, R * 0.105)
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    lit = np.cos(a + 2.2)  # 1 on the upper left
    for reach, tone in ((0.17, UMBER), (0.14, BRONZE)):
        c.put(np.abs(r - R) < R * reach, tone)
    c.put((np.abs(r - R) < R * 0.115) & (lit > -0.75), GOLD)
    c.put((np.abs(r - R * 1.045) < R * 0.04) & (lit > 0.05), SUN)
    c.put((np.abs(r - R * 1.06) < R * 0.02) & (lit > 0.6), CREAM)
    c.put(np.abs(r - R * 0.9) < R * 0.018, UMBER)
    c.put((np.abs(r - R * 0.93) < R * 0.022) & (lit < -0.2), SUN)
    for k in range(8):  # jewels
        b = turn + (k + 0.5) / 8 * math.tau
        x, y = OX + math.cos(b) * R, OY + math.sin(b) * R
        u, v = (XX - x) * math.cos(b) + (YY - y) * math.sin(b), -(XX - x) * math.sin(b) + (YY - y) * math.cos(b)
        for share, tone in ((1, UMBER), (0.74, RED), (0.44, AMBER)):
            c.put(np.abs(u) / (R * 0.15) + np.abs(v) / (R * 0.19) < share, tone)
    return c


def halo(i):
    c = Canvas()
    wheel(c, (20, 30, 42, 54, 62)[i], i * math.pi / 14, (0, 0, 0.5, 0.8, 1)[i])
    c.ink(INK)
    return c


def rolling(i, share=1.0, thick=0):
    c = wheel(Canvas(), 64, i * math.pi / 16, 1)
    if share < 1:  # turned away from the viewer: narrower, and its rim has a depth
        cols = np.clip(np.floor(OX + (np.arange(XX.shape[1]) + 0.5 - OX) / share).astype(int), 0, XX.shape[1] - 1)
        flat_on, flat_rgb = c.on[:, cols], c.rgb[:, cols]
        c = Canvas()
        r = np.hypot((XX - OX) / share, YY - OY)
        for s in range(thick, -1, -1):
            rim = (np.abs(np.hypot((XX - OX - s) / share, YY - OY) - 64) < 10.5)
            c.put(np.roll(flat_on, s, 1) & (np.hypot((XX - OX - s) / share, YY - OY) > 74), RUST)
            c.put(rim, BRONZE if s % 4 == 1 else UMBER)
        c.put(flat_on, 0)
        c.rgb[flat_on] = flat_rgb[flat_on]
    c.ink(INK)
    return c


def slant(i):
    return rolling(i, 0.66, 8)


def front(i):
    """Nearly on its narrow side: a tall oval with a broad golden tread, over which the points come round."""
    c, R, turn, share, deep = Canvas(), 64, i * math.pi / 16, 0.4, 24
    rng = random.Random(5)
    for k in range(26):  # fire round both rims
        a = k / 26 * math.tau + turn / 2
        x = OX + math.cos(a) * R * share + (deep if math.cos(a) > 0 else 0)
        tongue(c, x, OY + math.sin(a) * R, math.atan2(math.sin(a) - 0.75, math.cos(a) * 0.8), rng.uniform(26, 42) * (1.12 if (k + i) % 2 else 0.86), 10, 6 if math.cos(a) > 0 else -6, (RED, ORANGE, SUN))
    oval = lambda s, r: np.hypot((XX - OX - s) / share, YY - OY) <= r
    points = [(turn + k * math.pi / 4, (OX + deep / 2 + math.cos(turn + k * math.pi / 4) * R * share, OY + math.sin(turn + k * math.pi / 4) * R)) for k in range(8)]
    def point(a, x, y):  # one point of the halo, standing off the tread
        ux, uy = math.cos(a) * 0.62, math.sin(a)
        n = math.hypot(ux, uy)
        prong(c, math.atan2(uy, ux), 0, 40 * n + 4, 9, x + ux / n * 4, y + uy / n * 4)
    for a, (x, y) in points:
        if math.cos(a) <= 0.1:
            point(a, x, y)
    for s in range(deep, -1, -1):  # the tread, then the near face over it
        c.put(oval(s, R * 1.17), UMBER if s in (deep, 0) else BRONZE if s > deep * 0.74 or s < 3 else GOLD if s > 7 else SUN)
    lit = (YY - OY) / R
    tread = oval(deep, R * 1.17) & ~oval(0, R * 1.17)
    c.put(tread & (lit > 0.45), BRONZE)
    c.put(tread & (lit > 0.9), UMBER)
    face = oval(0, R * 1.13)
    c.put(face, BRONZE)
    c.put(face & (lit < 0.55), GOLD)
    c.put(face & ~oval(1.4, R * 1.1) & (lit < 0.1) & (XX < OX), CREAM)
    c.put(oval(0, R * 0.9), UMBER)
    c.put(oval(3, R * 0.86) & oval(-1, R * 0.86), RED)
    hole = oval(0, R * 0.84) & oval(deep, R * 0.84)
    c.put(oval(0, R * 0.84) & ~hole, BRONZE)
    c.put(oval(0, R * 0.84) & ~hole & (lit > 0), GOLD)
    c.on &= ~hole
    for a, (x, y) in points:
        if math.cos(a) > 0.1:
            point(a, x, y)
    for k in range(8):  # jewels on the near face
        b = turn + (k + 0.5) / 8 * math.tau
        x, y = OX + math.cos(b) * R * share * 1.015, OY + math.sin(b) * R * 1.015
        for part, tone in ((1, UMBER), (0.7, RED), (0.38, AMBER)):
            c.put(np.abs(XX - x) / 6.4 + np.abs(YY - y) / 11 < part, tone)
    c.on, c.rgb = np.roll(c.on, -deep // 2, 1), np.roll(c.rgb, -deep // 2, 1)  # the middle of the wheel on the pivot
    c.ink(INK)
    return c


def sunrise(i):
    c = Canvas()
    R, up, gone = 82, (0.3, 0.62, 0.9, 1)[min(i, 3)], (0, 0.16, 0.34, 0.54, 0.74, 0.9)[max(0, i - 6)]
    y0, open_ = OY + R * (1 - up) * 0.95, (0.35, 0.65, 0.9, 1)[min(i, 3)]
    beat = i % 2
    for k in range(17):  # rays: long and short by turns, in two tones each
        a = -math.pi * (k + 0.5) / 17
        long = (70 if k % 2 == beat else 44) * open_ + (4 if i == 5 else 0)
        for share, tone in ((1, ORANGE), (0.6, SUN)):
            h = 0.075 * share
            c.poly([(OX + math.cos(a - h) * (R + 8), y0 + math.sin(a - h) * (R + 8)), (OX + math.cos(a) * (R + 10 + long * (0.7 + 0.3 * share)), y0 + math.sin(a) * (R + 10 + long * (0.7 + 0.3 * share))), (OX + math.cos(a + h) * (R + 8), y0 + math.sin(a + h) * (R + 8))], tone)
    for k in range(5):  # the points of the halo stand on the sun
        prong(c, -math.pi * (k + 0.5) / 5, R * 0.94, R * (0.98 + 0.46 * open_), 8, OX, y0)
    r, a = np.hypot(XX - OX, YY - y0), np.arctan2(YY - y0, XX - OX)
    edge = 1 + 0.018 * np.sin(a * 22 + i * 2)
    for share, tone in ((1.03, UMBER), (0.99, RED), (0.93, ORANGE), (0.8, AMBER), (0.63, SUN), (0.44, CREAM), (0.27, WHITE)):
        c.put(r < R * share * (edge if share < 0.95 else 1), tone)
    ring = np.abs(r - R * 0.87) < 2.2
    c.put(ring & (np.sin(a * 32 + i) > 0), SUN)
    c.on &= YY < OY
    # The horizon: bars of light on the floor, narrower downwards.
    for n, (half, thick, tone) in enumerate(((132, 5, GOLD), (104, 4, AMBER), (76, 3.4, ORANGE), (44, 2.6, RED))):
        half = half * (0.5 + 0.5 * open_) + 6 * math.sin(i * 1.7 + n)
        y = OY + 1 + n * 8.5
        c.poly([(OX - half, y), (OX - half * 0.86, y - thick), (OX + half * 0.86, y - thick), (OX + half, y), (OX + half * 0.86, y + thick), (OX - half * 0.86, y + thick)], tone)
        if n < 2:
            near_line(c, OX - half * 0.7, y - 1, OX + half * 0.7, y - 1, 1.2, CREAM)
    if gone:
        c.on &= shards(gone, 24, 11)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(21)
    r = (60, 84, 82, 91, 99, 106)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.18, 0.18)
        start = r * (0.2 if i < 2 else 0.62 + 0.06 * i)
        long = r * rng.choice((0.4, 0.56, 0.74, 1)) * (1 if i < 4 else 0.7)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a - 0.3, long, (18, 16, 12, 9, 6, 4)[i], 14, (RED, ORANGE, SUN) if i < 4 else (RUST, RED, ORANGE))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((0.84, AMBER), (0.66, SUN), (0.46, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / 0.9) < r * share * (1 + 0.12 * np.abs(np.sin(a * 4))), tone)
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    for s in (-1, 1, 0):
        tongue(c, OX + s * 8, OY + 8, -math.pi / 2 + s * 0.2, (22, 32, 36, 28, 15)[i] * (0.62 if s else 1), (8, 10, 10, 8, 4)[i] * (0.7 if s else 1), (7, -7, 8, -8, 6)[i], (RED, ORANGE, SUN) if i < 3 else (RUST, RED, ORANGE))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 5, 3.6, 2.4)[i]
    for share, tone in ((1, ORANGE), (0.7, SUN), (0.36, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(RUST)
    return c


def main():
    counts = {'halo': (halo, 5), 'wheel-side': (rolling, 4), 'wheel-slant': (slant, 4), 'wheel-front': (front, 4), 'sunrise': (sunrise, 12), 'burst': (burst, 6), 'flame': (flame, 5), 'ember': (ember, 4)}
    bake('corona-wheel', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
