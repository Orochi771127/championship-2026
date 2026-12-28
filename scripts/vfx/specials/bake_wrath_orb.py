"""Bakes the burning dark ball of the 3v3 move 怒火暗球 (pb-092) into the pixel part pack `wrath-orb`.

    python scripts/vfx/specials/bake_wrath_orb.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  orb-grow          sparks draw together into the ball over the partner's head (5)
  orb-burn          the ball burns: cracks glow, black and crimson flames run up round it (6)
  comet             it flies to the right with its fire behind it (4)
  wrath-blast       it bursts: a ball of fire in black smoke, tongues all round, hollow later (8)
  cinder            what is left glowing (4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, PLUM, VIOLET, LILAC = rgb('140a1e', '2a1440', '4c2272', '8a3fc4', 'd48cff')
BLOOD, RED, ORANGE, YELLOW, WHITE = rgb('7a1030', 'd42446', 'ff6a3a', 'ffd05a', 'fff6d8')


def fires(c, rows):
    """Flames drawn colour by colour over all of them, so that they are one fire: rows = x, y, angle, long, wide, curl."""
    for share, tone in ((1, NIGHT), (0.84, PLUM), (0.66, BLOOD), (0.48, RED), (0.28, ORANGE)):
        for x, y, a, long, wide, curl in rows:
            tongue(c, x, y, a, long * (0.4 + 0.6 * share), wide * share, curl * share, (tone,))


def ball(c, x, y, r, turn):
    """The ball itself: night with a violet lit edge, lava showing in winding cracks."""
    X, Y = (XX - x) / r, (YY - y) / r
    d = np.hypot(X, Y)
    c.put(d < 1 + 1.6 / r, INK)
    c.put(d < 1, PLUM)
    c.put((d < 1) & (np.hypot(X - 0.16, Y - 0.2) < 0.94), NIGHT)
    c.put((d < 0.96) & (np.hypot(X + 0.34, Y + 0.4) < 0.62) & (np.hypot(X + 0.2, Y + 0.24) > 0.56), VIOLET)
    c.put((d < 0.9) & (np.hypot(X + 0.42, Y + 0.5) < 0.2), LILAC)
    z = np.sqrt(np.clip(1 - d * d, 0, 1))
    u = np.arctan2(X, z + 0.01) + turn  # as if painted on a turning ball
    v = np.arcsin(np.clip(Y, -1, 1))
    crack = np.abs(np.sin(u * 2 + 1.4 * np.sin(v * 3)) + 0.55 * np.sin(v * 5 - u * 3))
    for w, tone in ((0.34, BLOOD), (0.22, RED), (0.12, ORANGE), (0.05, YELLOW)):
        c.put((d < 0.95) & (crack < w * (0.4 + z)), tone)


def orb(i, start=False):
    c, rng = Canvas(), random.Random(6)
    size = (0.24, 0.46, 0.7, 0.88, 1)[i] if start else 1
    r, beat = 31 * size, (0 if start else i / 6)
    rows = []
    for k in range(11):
        a = k / 11 * math.tau + 0.3
        up = 0.62 + 0.5 * max(0, -math.sin(a))
        flick = 0.8 + 0.28 * math.sin(k * 2.4 + beat * math.tau) + 0.12 * math.sin(k * 5 - beat * 2 * math.tau)
        x, y = OX + math.cos(a) * r * 0.72, OY + math.sin(a) * r * 0.72
        way = math.atan2(math.sin(a) - 1.15, math.cos(a))
        rows.append((x, y, way, 56 * size * up * flick, 15 * size, 10 * math.sin(k + beat * math.tau) * size))
    fires(c, rows)
    c.ink(INK)
    ball(c, OX, OY, r, beat * math.pi)
    for k in range(4):  # flames that lick over the front of it
        a = 0.6 + k * 0.7
        t = (beat + k * 0.27) % 1
        tongue(c, OX + math.cos(a) * r * 0.9, OY + math.sin(a) * r * 0.9, -1.4 + 0.5 * math.cos(a), (12 + 16 * t) * size, 5.6 * size * (1.2 - t), 6 * math.cos(k * 3), (BLOOD, RED, ORANGE))
    if start:
        for k in range(12):
            a, d = k / 12 * math.tau + i * 0.5, (104, 84, 62, 48, 0)[i] * rng.uniform(0.8, 1.15)
            if d:
                near_line(c, OX + math.cos(a) * d, OY + math.sin(a) * d, OX + math.cos(a + 0.22) * (d + 15), OY + math.sin(a + 0.22) * (d + 15), 2.3, RED if k % 2 else VIOLET)
                near_line(c, OX + math.cos(a) * d, OY + math.sin(a) * d, OX + math.cos(a + 0.1) * (d + 6), OY + math.sin(a + 0.1) * (d + 6), 1.2, YELLOW)
        c.ink(INK)
    return c


def comet(i):
    c = Canvas()
    rows = []
    for k in range(9):
        w = (k - 4) / 4
        flick = 0.82 + 0.2 * math.sin(k * 2.1 + i * math.pi / 2)
        rows.append((OX + 6 - 10 * abs(w), OY + w * 25, math.pi - w * 0.22, 118 * (1 - 0.5 * abs(w)) * flick, 12, 12 * math.sin(k * 1.7 + i * math.pi / 2)))
    fires(c, rows)
    c.ink(INK)
    ball(c, OX, OY, 31, i * 0.8)
    for s in (-1, 1):  # the fire streams back over it
        tongue(c, OX + 27, OY + s * 15, math.pi + s * 0.1, 62, 6.5, s * 9, (BLOOD, RED, ORANGE))
        tongue(c, OX + 12, OY + s * 27, math.pi - s * 0.06, 58, 6, s * -5, (RED, ORANGE, YELLOW))
    c.ink(INK)
    return c


def blast(i):
    """Black fire thrown open: long and short tongues of night with a red root, the fire in the middle torn, not round."""
    c, rng = Canvas(), random.Random(17)
    r = (48, 84, 104, 114, 120, 124, 127, 129)[i]
    hole = (0, 0, 0.12, 0.4, 0.58, 0.72, 0.84, 0.92)[i]
    x, y = XX - OX, (YY - OY) / 0.86
    a, d = np.arctan2(y, x), np.hypot(x, y)
    rows, b = [], 0.1
    while b < math.tau:
        w = rng.uniform(0.2, 0.46)
        rows.append((b, w, rng.uniform(0.62, 1.08) * (1 + 0.22 * max(0, -math.sin(b))), rng.uniform(-20, 20)))
        b += w * 1.05
    fat = (0.7, 0.66, 0.6, 0.48, 0.36, 0.25, 0.16, 0.09)[i]
    tones = ((1.06, INK), (0.98, NIGHT), (0.8, PLUM), (0.6, VIOLET), (0.42, BLOOD), (0.28, RED)) if i < 5 else ((1.06, INK), (0.98, NIGHT), (0.72, PLUM), (0.4, VIOLET))
    for share, tone in tones:
        for b, w, h, curl in rows:
            root = r * hole
            tongue(c, OX + math.cos(b) * root, OY + math.sin(b) * root * 0.86, math.atan2(math.sin(b) * 0.86, math.cos(b)), max(4, r * h - root) * (0.5 + 0.5 * share), r * w * share * fat, curl * r / 120, (tone,))
    if i < 4:  # the fire inside, ragged
        core = r * (0.74, 0.62, 0.5, 0.42)[i]
        edge = core * (1 + 0.2 * np.sin(a * 5 + i * 1.7) + 0.13 * np.sin(a * 9 - i * 2.3) + 0.08 * np.sin(a * 14 + i))
        for share, tone in ((1.06, INK), (1, BLOOD), (0.84, RED), (0.64, ORANGE), (0.44, YELLOW), (0.24, WHITE)):
            c.put(d < edge * share, tone)
        if i == 3:
            c.on &= d > edge * 0.7
    for k in range(22):  # cinders and sparks
        b, e = rng.uniform(0, math.tau), r * rng.uniform(0.86, 1.28)
        px, py, w = OX + math.cos(b) * e, OY + math.sin(b) * e * 0.86 - i * 1.6, rng.uniform(1.8, 4.4) * (1 - i * 0.1)
        if k % 3:
            disc(c, px, py, w, ((1, RED), (0.7, ORANGE), (0.36, YELLOW)))
        else:
            near_line(c, px, py, px + math.cos(b) * 3 * w, py + math.sin(b) * 2.6 * w, w * 0.6, ORANGE)
    c.ink(INK)
    return c


def cinder(i):
    c = Canvas()
    tongue(c, OX, OY + 5, -math.pi / 2 + (0.2, -0.1, 0.15, -0.2)[i], (20, 24, 18, 22)[i], 5.4, (3, -3, 2, -2)[i], (BLOOD, RED, ORANGE))
    disc(c, OX, OY + 3, 4, ((1, RED), (0.7, YELLOW)))
    c.ink(INK)
    return c


if __name__ == '__main__':
    bake('wrath-orb', {'orb-grow': [(orb, i, True) for i in range(5)], 'orb-burn': [(orb, i) for i in range(6)], 'comet': [(comet, i) for i in range(4)], 'wrath-blast': [(blast, i) for i in range(8)], 'cinder': [(cinder, i) for i in range(4)]})
