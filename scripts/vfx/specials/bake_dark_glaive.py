"""Bakes the flying moon blade of the shadow beast's special (UL37, move 559) into the pixel part pack `dark-glaive`.

    python scripts/vfx/specials/bake_dark_glaive.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  glaive            a black crescent as wide as a cart with a burning eye in its bow; it turns: eight steps of one turn (8), goes
                    to pieces (4); 12
  small             the little ones that follow it, eight steps of one turn (8)
  slash             the bent cut it leaves (6)
  gate              the black hole it comes out of, seen from above (5)
  burst             black and magenta, hollow after two pictures (7)
  shard, spark      black splinters (4) and sparks (4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, NIGHT, DUSK, PLUM = rgb('08060f', '1a1230', '3a2266', '6a2aa0')
ROSE, PINK, PALE, WHITE = rgb('e0289c', 'ff78d0', 'ffd6f4', 'ffffff')
GOLD, SUN = rgb('e8a020', 'ffe070')


def crescent(c, a, size, detail=True):
    """Its bow looks along a."""
    u = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a)
    v = -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    r, inner = np.hypot(u, v), np.hypot(u + 0.44 * size, v) 
    on = (r <= size) & (inner > size * 0.86)
    c.put(on, NIGHT)
    c.put(on & (r > size * 0.9), ROSE)
    c.put(on & (r > size * 0.955), PALE)
    c.put(on & (r < size * 0.88) & (r > size * 0.78), DUSK)
    c.put(on & (inner < size * 0.93), PLUM)
    if not detail:
        return
    for s in (-1, 1):  # hooks at both horns and barbs along the back
        for k in range(3):
            b = a + s * (0.55 + k * 0.5)
            x, y = OX + math.cos(b) * size * 0.97, OY + math.sin(b) * size * 0.97
            e = b - s * 0.9
            c.poly([(x + math.cos(b + 1.57) * 7, y + math.sin(b + 1.57) * 7), (x + math.cos(e) * 22, y + math.sin(e) * 22), (x - math.cos(b + 1.57) * 7, y - math.sin(b + 1.57) * 7)], NIGHT)
            near_line(c, x + math.cos(b + s * 1.2) * 5, y + math.sin(b + s * 1.2) * 5, x + math.cos(e) * 20, y + math.sin(e) * 20, 1.6, PINK)
    ex, ey = OX + math.cos(a) * size * 0.67, OY + math.sin(a) * size * 0.67
    uu, vv = u - size * 0.67, v
    c.put(np.abs(vv) / 21 + (uu / 10) ** 2 <= 1, INK)
    c.put(np.abs(vv) / 17 + (uu / 8) ** 2 <= 1, ROSE)
    c.put(np.abs(vv) / 12 + (uu / 5.6) ** 2 <= 1, SUN)
    c.put(np.abs(vv) / 9 + (uu / 2) ** 2 <= 1, INK)


def glaive(i):
    c = Canvas()
    crescent(c, (i % 8) * math.pi / 4, 74)
    if i > 7:
        c.on &= shards((i - 7) * 0.23, 23, 7)
    c.ink(INK)
    return c


def small(i):
    c = Canvas()
    crescent(c, i * math.pi / 4, 26, False)
    c.ink(INK)
    return c


def slash(i):
    c = Canvas()
    grow, thick = (0.45, 0.85, 1, 1, 1, 1)[i], (13, 19, 15, 9, 5, 2)[i]
    x, y = XX - OX, (YY - OY + 60) / 0.72
    r, a = np.hypot(x, y), np.degrees(np.arctan2(y, x))
    k = np.clip((a - 12) / (156 * grow), 0, 1)
    fat = thick * np.sin(np.pi * k) ** 0.7
    on = (a > 12) & (a < 12 + 156 * grow)
    for share, tone in ((1.5, NIGHT), (1.1, PLUM), (0.8, ROSE), (0.44, PALE)):
        c.put(on & (np.abs(r - 96) < fat * share), tone)
    if i > 3:
        c.on &= np.sin(a * 0.3 + i) > -0.7 + 0.5 * (i - 3)
    return c


def gate(i):
    c = Canvas()
    grow = (0.4, 0.75, 1, 1, 1)[i]
    x, y = XX - OX, (YY - OY) / 0.4
    r, a = np.hypot(x, y), np.arctan2(y, x)
    edge = 74 * grow * (1 + 0.07 * np.sin(a * 7 + i * 2))
    c.put(r < edge, ROSE)
    c.put(r < edge * 0.92, PLUM)
    c.put(r < edge * 0.84, NIGHT)
    for k in range(3):
        c.put((r < edge * 0.82) & (np.abs(r - (12 + 24 * (((a + k * 2.094 + i * 0.7) % math.tau) / math.tau * 2.4))) < 2.6), DUSK if k % 2 else PLUM)
    c.put(r < edge * 0.3, INK)
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 66, 78, 87, 94, 99, 102)[i]
    thick = (44, 66, 26, 17, 10, 6, 3)[i]
    for k in range(14):
        if i > 3 and k % 3 == i % 3:
            continue
        a = k * math.tau / 14 + 0.1
        tongue(c, OX + math.cos(a) * (r1 - 7), OY + math.sin(a) * (r1 - 7), a, (28, 46, 42, 33, 22, 14, 8)[i] * (1 if k % 2 else 0.6), (12, 15, 12, 9, 7, 5, 3)[i], 14, (INK, DUSK, ROSE) if k % 2 else (PLUM, ROSE, PALE))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, NIGHT), (0.76, PLUM), (0.5, ROSE), (0.22, PALE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, PINK)
        c.put(r <= r1 * 0.56, WHITE)
    return c


def shard(i):
    c, a = Canvas(), i * 0.8 + 0.2
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-13, 1), p(0, -6), p(14, 0), p(2, 4)], NIGHT)
    c.poly([p(-13, 1), p(0, -6), p(14, 0), p(0, -2)], ROSE if i % 2 else PLUM)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (5, 7.4, 5, 2.4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    c.put(np.minimum(x * 4 + y, x + y * 4) <= r * 1.6, ROSE)
    c.put(np.minimum(x * 6 + y, x + y * 6) <= r * 1.2, PALE)
    return c


def main():
    counts = {'glaive': (glaive, 12), 'small': (small, 8), 'slash': (slash, 6), 'gate': (gate, 5), 'burst': (burst, 7), 'shard': (shard, 4), 'spark': (spark, 4)}
    bake('dark-glaive', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
