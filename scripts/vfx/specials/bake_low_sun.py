"""Bakes the setting sun of the sun dragon's special (UL12, move 503) into the pixel part pack `low-sun`.

    python scripts/vfx/specials/bake_low_sun.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  sun               a sun as wide as a house, cut by bands of dusk that wander down it: comes (3), hangs (6), white-hot (3);
                    the pivot is its middle
  shadow            the long shadow of the foe on the floor, growing towards the viewer (6), gone in the light (2); the pivot is
                    where the foe stands
  glow              the evening light on the floor under the sun (6)
  blast             the sun bursts: rays as on the dragon's wings, hollow after two (7)
  ray               one ray of light, thrown off (4); ember (4); dust (4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, UMBER, RUST, EMBER, ORANGE = rgb('2c1420', '5a2440', 'a83a3c', 'e8582c', 'ff8a2a')
GOLD, SUN, CREAM, WHITE = rgb('ffb43a', 'ffda66', 'fff0bc', 'ffffff')
PLUM, DUSK = rgb('7a2c5a', 'c83e58')


def sun(i):
    c = Canvas()
    r = (34, 66, 86)[i] if i < 3 else 92 if i < 9 else (96, 100, 104)[i - 9]
    hot = max(0, i - 8)
    x, y = XX - OX, YY - OY
    d = np.hypot(x, y)
    n = 20
    for k in range(n):  # the crown of rays: long and short by turns, breathing
        a = k / n * math.tau + (i % 3) * 0.05
        long = (30 if k % 2 else 48) * (0.8 + 0.2 * math.sin(k * 2.1 + i * 1.7)) * (r / 92) * (1 + 0.16 * hot)
        tongue(c, OX + math.cos(a) * r * 0.95, OY + math.sin(a) * r * 0.95, a, long, 12 * r / 92, 5 * (-1) ** k, (RUST, ORANGE, SUN) if hot < 2 else (ORANGE, SUN, WHITE))
    v = y / r
    c.put(d < r, RUST if not hot else ORANGE)
    c.put(d < r - 3, EMBER if not hot else GOLD)
    for top, tone in ((-1.1, SUN), (-0.52, GOLD), (-0.08, ORANGE), (0.36, EMBER), (0.74, DUSK)):
        c.put((d < r - 4) & (v + 0.05 * (x / r) ** 2 > top), tone if not hot else (CREAM, SUN, SUN, GOLD, ORANGE)[(-1.1, -0.52, -0.08, 0.36, 0.74).index(top)])
    c.put((np.hypot(x + r * 0.3, y + r * 0.46) < r * 0.3), CREAM)
    c.put((np.hypot(x + r * 0.36, y + r * 0.52) < r * 0.16), WHITE)
    if hot < 2:
        for k in range(6):  # the bands of dusk, wider towards the bottom, one behind the other downwards
            at = ((k + (i % 3) / 3) / 6) * 1.05
            w = 0.018 + 0.07 * at
            c.put((d < r - 4) & (np.abs(v - at) < w), PLUM if at > 0.55 else UMBER if at < 0 else DUSK if at < 0.3 else RUST)
    if hot == 3:
        c.put(d < r * 0.72, CREAM)
        c.put(d < r * 0.5, WHITE)
    c.ink(INK)
    return c


def shadow(i):
    c = Canvas()
    t = (0.14, 0.32, 0.54, 0.76, 0.94, 1, 0.8, 0.4)[i]
    y = (YY - OY) / (196 * t)
    half = 24 + 40 * np.clip(y, 0, 1) ** 0.8
    on = (y > -0.02) & (y < 1) & (np.abs(XX - OX) < half * np.where(y > 0.6, np.sqrt(np.clip(1 - ((y - 0.6) / 0.4) ** 2, 0, 1)), 1))
    if i > 5:
        on &= ((YY // 4 + i) % (2 if i == 6 else 3)) == 0
    c.put(on, INK)
    c.put(on & (np.abs(XX - OX) < half * 0.76 * np.where(y > 0.5, np.sqrt(np.clip(1 - ((y - 0.5) / 0.44) ** 2, 0, 1)), 1)), UMBER)
    if not c.on.any():
        c.dot(OX, OY, 3, lambda X, Y: np.hypot(X - OX, Y - OY) < 2, INK)
    return c


def glow(i):
    c = Canvas()
    t = (0.3, 0.7, 1, 1, 1.06, 1)[i]
    d = np.hypot((XX - OX) / (150 * t), (YY - OY) / (44 * t))
    streak = np.sin(YY * 0.9 + i) > -0.3
    c.put((d < 1) & streak & (YY % 3 != i % 3), RUST)
    c.put((d < 0.8) & (YY % 4 != i % 4), EMBER)
    c.put((d < 0.56) & (YY % 5 != i % 5), ORANGE)
    c.put((d < 0.3), GOLD)
    return c


def blast(i):
    c = Canvas()
    t = i / 6
    n = 24
    if i < 2:
        r = (70, 112)[i]
        for k in range(n):
            a = k / n * math.tau
            tongue(c, OX + math.cos(a) * r * 0.7, OY + math.sin(a) * r * 0.7, a, r * (0.9 if k % 2 else 0.62), 15, 0, (ORANGE, SUN, WHITE))
        d = np.hypot(XX - OX, YY - OY)
        for share, tone in ((1, ORANGE), (0.9, SUN), (0.76, WHITE)):
            c.put(d < r * share, tone)
        c.ink(RUST)
        return c
    r = (104, 122, 136, 146, 152)[i - 2]
    for k in range(n):  # rays with the ribs of its wings between them
        a = k / n * math.tau + 0.06
        long = (62, 56, 44, 30, 16)[i - 2] * (1 if k % 2 else 0.6)
        tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a, long, (15, 12, 9, 6.4, 3.8)[i - 2], 0, (RUST, ORANGE, CREAM) if k % 2 else (EMBER, GOLD, WHITE))
    if i < 5:
        d = np.hypot(XX - OX, YY - OY)
        w = (13, 7, 3.4)[i - 2]
        ring = np.abs(d - r + 4) < w
        c.put(ring, GOLD)
        c.put(np.abs(d - r + 4) < w * 0.5, CREAM)
    c.ink(INK)
    return c


def bit(kind, i):
    c = Canvas()
    if kind == 0:
        tongue(c, OX - 18, OY, 0, (44, 40, 30, 18)[i], (7, 6, 4.4, 2.8)[i], 0, (EMBER, SUN, WHITE))
        c.ink(INK)
    elif kind == 1:
        r = (6, 5.4, 4, 2.4)[i]
        for share, tone in ((1, EMBER), (0.64, SUN)):
            c.put(np.abs(XX - OX) + np.abs(YY - OY) * 0.8 < r * share * 1.3, tone)
    else:
        r = (11, 14, 14, 10)[i]
        for dx, dy, q in ((-r * 0.7, 1, 0.66), (r * 0.6, 2, 0.6), (0, -r * 0.3, 0.86)):
            c.put(np.hypot(XX - OX - dx, YY - OY - dy) < r * q * (1 if i < 3 else 0.6), RUST)
            c.put(np.hypot(XX - OX - dx + 2, YY - OY - dy + 2) < r * q * 0.62 * (1 if i < 3 else 0.6), ORANGE)
    return c


def main():
    counts = {'sun': (sun, 12), 'shadow': (shadow, 8), 'glow': (glow, 6), 'blast': (blast, 7)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('low-sun', {**clips, 'ray': [(bit, 0, i) for i in range(4)], 'ember': [(bit, 1, i) for i in range(4)], 'dust': [(bit, 2, i) for i in range(4)]})


if __name__ == '__main__':
    main()
