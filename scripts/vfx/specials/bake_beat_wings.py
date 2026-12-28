"""Bakes the feathered wings of the 3v3 move 雙翼連擊 (pb-075) into the pixel part pack `beat-wings`.

    python scripts/vfx/specials/bake_beat_wings.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wings-open        a pair of wings opens behind the partner, seen from the front: unfold (4), held high (2); the pivot is its back
  wing-beat         one wing slaps round to the right, wind behind it: swing (5), at the end (1), its feathers scatter (3); 9. Drawn
                    for the left wing; turned over it is the right one
  wing-gust         the blow of air on the foe (6)
  loose-feather     one feather, turning (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, DEEP, TEAL, MINT, PALE, WHITE = rgb('10323e', '1c6f7c', '3cb2b0', '8fe4d6', 'd8fbf2', 'ffffff')
GOLD, SUN = rgb('e8a83a', 'ffe08a')
FLAT = 0.84


def quill(c, x, y, a, long, wide, curl, tones):
    """One flight feather with a round end, a dark edge, a lit half and its shaft."""
    ux, uy = math.cos(a), math.sin(a)
    for grow, side, tone in ((1.6, 0, INK), (0, 0, tones[0]), (-0.7, -0.24, tones[1]), (-2.2, -0.42, tones[2])):
        def inside(X, Y):
            k = ((X - x) * ux + (Y - y) * uy) / long
            q = np.clip(k, 0, 1)
            across = -(X - x) * uy + (Y - y) * ux - curl * q * q
            w = np.maximum(0, wide + grow) * np.clip(0.55 + 0.75 * q, 0, 1) * np.sqrt(np.clip((1 + grow / long - k) / 0.24, 0, 1))
            return (k >= 0) & (k <= 1 + grow / long) & (np.abs(across - side * wide) <= w * (1 - abs(side)))
        c.dot(x + ux * long / 2, y + uy * long / 2, long / 2 + wide + abs(curl) + 4, inside, tone)
    n = 6
    for k in range(n - 1):
        p = lambda q: (x + ux * long * q - uy * curl * q * q, y + uy * long * q + ux * curl * q * q)
        near_line(c, *p(k / n), *p((k + 1) / n), 0.6, tones[0])


def wing(c, x, y, a, size, fan, turn=-1):
    """A whole wing: arm from the shoulder at (x, y) along `a`, its feathers fanned back to the side `turn`."""
    elbow = (x + math.cos(a - turn * 0.3) * 34 * size, y + math.sin(a - turn * 0.3) * 34 * size)
    wrist = (elbow[0] + math.cos(a + turn * 0.16) * 40 * size, elbow[1] + math.sin(a + turn * 0.16) * 40 * size)
    on_arm = lambda t: (x + (elbow[0] - x) * t * 2, y + (elbow[1] - y) * t * 2) if t < 0.5 else (elbow[0] + (wrist[0] - elbow[0]) * (t * 2 - 1), elbow[1] + (wrist[1] - elbow[1]) * (t * 2 - 1))
    for k in range(7):  # the inner feathers
        t = k / 7
        quill(c, *on_arm(t), a + turn * (1.72 - 0.42 * t) * fan, (44 + 22 * t) * size, 8.4 * size, turn * 7 * size, (DEEP, TEAL, MINT))
    for k in range(8):  # the long ones at the hand
        t = k / 7
        quill(c, wrist[0] - math.cos(a) * 8 * size * (1 - t), wrist[1] - math.sin(a) * 8 * size * (1 - t), a + turn * (1.24 - 1.18 * t) * fan, (72 + 26 * math.sin(t * math.pi * 0.86)) * size, 8.8 * size, turn * 9 * size, (TEAL, MINT, WHITE))
    for row, (count, long, tones) in enumerate(((9, 31, (TEAL, MINT, PALE)), (8, 20, (MINT, PALE, WHITE)))):  # the short ones over their roots
        for k in range(count):
            t = k / (count - 1)
            quill(c, *on_arm(t * 0.98), a + turn * (1.6 - 1.05 * t * t) * fan, long * size * (0.8 + 0.4 * t), 6.4 * size, turn * 3 * size, tones)
    for w, tone in ((7.4, INK), (5.8, MINT), (3.6, WHITE)):
        near_line(c, x, y, *elbow, w * size, tone)
        near_line(c, *elbow, *wrist, w * 0.86 * size, tone)
    disc(c, *wrist, 5.6 * size, ((1, INK), (0.78, GOLD), (0.46, SUN)))


def spread(i):
    c = Canvas()
    a, size, fan = ((-1.2, 0.42, 0.4), (-1.05, 0.66, 0.66), (-0.86, 0.86, 0.9), (-0.72, 0.94, 1.02), (-0.86, 0.95, 1.06), (-1.0, 0.95, 1.0))[i]
    wing(c, OX + 7, OY, a, size, fan, 1)
    c.rgb |= c.rgb[:, ::-1] * (~c.on)[..., None]
    c.on |= c.on[:, ::-1]
    return c


SWING = (-98, -40, 8, 44, 60, 66, 68, 69, 70)


def beat(i):
    c, a = Canvas(), math.radians(SWING[i])
    if i < 7:  # the wind it drags along: bands with room between them
        span, thick = (0.7, 1.5, 1.9, 1.8, 1.3, 0.8, 0.5)[i], (12, 24, 28, 24, 16, 9, 5)[i]
        b, d = np.arctan2((YY - OY) / FLAT, XX - OX), np.hypot(XX - OX, (YY - OY) / FLAT)
        q = 1 - ((a - b) % math.tau) / span
        for r, share in ((158, 1), (120, 0.7), (88, 0.46)):
            edge = r + 3 * np.sin(b * 6 + i)
            for w, tone in ((1, TEAL), (0.7, MINT), (0.4, WHITE)):
                c.put((q > 0) & (q < 1) & (np.abs(d - edge + thick * share * 0.5) < thick * share * 0.5 * w * np.sin(np.clip(q, 0, 1) * math.pi) ** 0.6), tone)
        c.ink(INK)
    gone = max(0, i - 5) * 0.27
    if i < 6:
        wing(c, OX, OY, a, (0.96, 1, 1.02, 1, 0.96, 0.9)[i], (0.86, 0.95, 1, 0.94, 0.8, 0.68)[i])
    else:
        rng = random.Random(3)
        for k in range(12):
            t, w = rng.uniform(0.2, 1), rng.uniform(-60, 10)
            long = rng.uniform(26, 40) * (1 - gone * 0.7)
            quill(c, OX + math.cos(a) * 130 * t - math.sin(a) * w * -1, OY + math.sin(a) * 130 * t * FLAT + math.cos(a) * w * -0.6 + 30 * gone * rng.uniform(0.4, 1.3), rng.uniform(0, math.tau), long, 6 * (1 - gone * 0.7), 6, (TEAL, MINT, WHITE))
    c.ink(INK)
    return c


def gust(i):
    c, rng = Canvas(), random.Random(12)
    r = (36, 66, 84, 96, 104, 108)[i]
    for k in range(9):  # curls of wind thrown out all round
        a = k / 9 * math.tau + 0.2
        start = r * (0, 0.16, 0.44, 0.66, 0.8, 0.9)[i]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a + 0.5, r * (1, 0.84, 0.6, 0.42, 0.28, 0.16)[i] * (1 if k % 2 else 0.74), (13, 14, 10, 7, 4, 2.4)[i], (26, 30, 26, 20, 12, 6)[i], (TEAL, MINT, WHITE))
    if i < 2:
        disc(c, OX, OY, (20, 13)[i], ((1, PALE), (0.7, WHITE)))
    c.ink(INK)
    for k in range(7):
        a, d = rng.uniform(0, math.tau), r * rng.uniform(0.8, 1.15)
        long = rng.uniform(16, 26) * (1 - i * 0.12)
        quill(c, OX + math.cos(a) * d, OY + math.sin(a) * d * 0.86 + i * i * 0.9, a + i * 0.7 + k, long, 4.6 * (1 - i * 0.1), 4, (TEAL, MINT, WHITE))
    c.ink(INK)
    return c


def feather(i):
    c = Canvas()
    quill(c, OX - 15, OY, (0.1, 0.5, 0.9, 0.5)[i], 32, (6.6, 4.6, 2.8, 4.6)[i], 7, (TEAL, MINT, WHITE))
    c.ink(INK)
    return c


if __name__ == '__main__':
    bake('beat-wings', {'wings-open': [(spread, i) for i in range(6)], 'wing-beat': [(beat, i) for i in range(9)], 'wing-gust': [(gust, i) for i in range(6)], 'loose-feather': [(feather, i) for i in range(4)]})
