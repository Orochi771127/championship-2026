"""Bakes the wings of the winged judge's special (UL03, move 592) into the pixel part pack `twin-wings`.

    python scripts/vfx/specials/bake_twin_wings.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wing              one wing of the dragon as high as a tower, foot at the pivot, the foe to its left: grows folded (3),
                    spreads (3), stands (2), draws back (2), claps shut (3), goes to pieces (5); 18
  seal              the floor between the wings: opens (4), lit (2), goes out (3)
  cross             two strokes of light from the tips of the wings, over each other, thin after two pictures (7)
  gust              air pressed out to one side when they shut (6)
  scale, spark      pieces of the skin of the wing and of its light (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, COAL, SLATE, NAVY, ROYAL, BLUE = rgb('0b0d18', '23263a', '3c4160', '0d2a8c', '1546d8', '2f74ff')
CYAN, ICE, WHITE, GOLD, SAND, BRONZE = rgb('38e4f4', 'b4f6ff', 'ffffff', 'f0c274', 'fbe3b0', 'a8732f')

# How far each finger leans out from straight up (degrees), for the wing folded, spread, drawn back and shut.
FOLDED, SPREAD, BACK, SHUT = (4, 12, 22, 34), (-6, 30, 66, 104), (22, 58, 92, 124), (-74, -44, -12, 26)
LONG = (108, 116, 104, 86)


def bone(c, points, wide):
    """A golden bone along the points, thinner to its end, lit from above."""
    n = len(points) - 1
    for shift, share, tone in ((0, 1, BRONZE), (-1.4, 0.72, GOLD), (-2.6, 0.3, SAND)):
        for k in range(n):
            w = wide * (1 - 0.72 * (k + 0.5) / n) * share
            (x, y), (p, q) = points[k], points[k + 1]
            near_line(c, x + shift * 0.5, y + shift, p + shift * 0.5, q + shift, w, tone)


def bow(a, b, sag, n=8):
    """Points from a to b, bowed to the side by `sag`."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    far = math.hypot(dx, dy) or 1
    return [(a[0] + dx * t - dy / far * sag * math.sin(math.pi * t), a[1] + dy * t + dx / far * sag * math.sin(math.pi * t)) for t in (k / n for k in range(n + 1))]


def wing(i):
    c = Canvas()
    if i < 3:
        size, lean = (0.34, 0.66, 0.96)[i], FOLDED
    elif i < 6:
        t = ease((i - 2) / 3)
        size, lean = 1, tuple(a + (b - a) * t for a, b in zip(FOLDED, SPREAD))
    elif i < 8:
        size, lean = 1, tuple(b + (2 if i == 7 else 0) for b in SPREAD)
    elif i < 10:
        t = (0.6, 1)[i - 8]
        size, lean = 1, tuple(a + (b - a) * t for a, b in zip(SPREAD, BACK))
    else:
        t = (0.62, 1, 0.94)[min(i - 10, 2)]
        size, lean = 1, tuple(a + (b - a) * t for a, b in zip(SPREAD, SHUT))
    shut = 0 if i < 10 else (0.7, 1, 1)[min(i - 10, 2)]
    foot, wrist = (OX, OY), (OX + (26 - 20 * shut) * size, OY - 92 * size)
    tips = [(wrist[0] + math.sin(math.radians(a)) * r * size, wrist[1] - math.cos(math.radians(a)) * r * size) for a, r in zip(lean, LONG)]
    side = -1 if shut else 1
    # The skin: from finger to finger, hollow between two tips.
    for k in range(4):
        a, b = tips[k], tips[k + 1] if k < 3 else foot
        sag = (0.24 if k < 3 else 0.2) * math.hypot(b[0] - a[0], b[1] - a[1])
        rim = bow(a, b, sag)
        c.poly([wrist, *rim], (ROYAL, BLUE, ROYAL, NAVY)[k])
        mid = rim[len(rim) // 2]
        c.poly([wrist, a, *rim[1:3]], NAVY if k != 3 else INK)  # the shade beside the finger
        c.poly([(wrist[0] * 0.62 + mid[0] * 0.38, wrist[1] * 0.62 + mid[1] * 0.38), rim[4], rim[5], rim[6]], ROYAL if k == 3 else BLUE if k != 1 or i not in (6, 7, 10, 11) else CYAN)
        c.poly([wrist, rim[-3], rim[-2], b], ROYAL if k < 3 else NAVY)
    for k in (3, 2, 1):
        bone(c, bow(wrist, tips[k], 9 * side), 4.6 * size + 0.6)
    # The leading edge: black armour with gold and two lights, a hook at the wrist.
    lead = bow(wrist, tips[0], 12 * side)
    for k in range(8):
        near_line(c, *lead[k], *lead[k + 1], (9.5 - 0.95 * k) * size, COAL)
    for k in range(7):
        near_line(c, lead[k][0] - 1.5, lead[k][1] - 1.5, lead[k + 1][0] - 1.5, lead[k + 1][1] - 1.5, (4 - 0.45 * k) * size, SLATE)
    for k in (2, 5):
        near_line(c, *lead[k], *lead[k + 1], 3.4 * size, CYAN)
        near_line(c, *lead[k], *lead[k + 1], 1.4 * size, WHITE)
    bone(c, bow(foot, wrist, -8 * size), 10 * size)
    hx, hy = wrist
    c.poly([(hx - 10 * size, hy + 4 * size), (hx + 9 * size, hy + 5 * size), (hx + 6 * size, hy - 9 * size), (hx - 13 * size, hy - 27 * size)], GOLD)
    c.poly([(hx - 10 * size, hy + 4 * size), (hx - 3 * size, hy - 2 * size), (hx - 13 * size, hy - 27 * size)], SAND)
    if i >= 13:
        c.on &= shards((i - 12) * 0.2, 24, 9)
    c.ink(INK)
    return c


def seal(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / 0.44
    r, a = np.hypot(x, y), np.degrees(np.arctan2(y, x)) % 360
    R, hot = 88 * (0.35, 0.7, 0.94, 1, 1, 1, 1, 1, 1)[i], i in (4, 5)
    c.put(np.abs(r - R) < 5, BLUE)
    c.put(np.abs(r - R) < 2.2, WHITE if hot else CYAN)
    # Two wings drawn on the floor, one for each side.
    for q, tone in ((0, BLUE), (1, CYAN if hot else ROYAL)):
        for k in range(4):
            lean = math.radians(24 + 34 * k)
            for s in (-1, 1):
                near_line(c, OX + s * 8, OY + 22, OX + s * (8 + math.sin(lean) * R * 0.7), OY + 22 - (math.cos(lean) * R * 0.7 + 12) * 0.44, 4.4 - 2.6 * q, tone)
    c.put((np.abs(a % 90 - 45) < 5) & (np.abs(r - R) < 8), GOLD)
    if i > 5:
        c.on &= shards((i - 5) * 0.27, 18, 8)
    return c


def cross(i):
    c = Canvas()
    long, wide = (70, 118, 126, 130, 132, 134, 136)[i], (15, 14, 8, 5.4, 3.6, 2.4, 1.3)[i]
    for s in (-1, 1):
        a = math.radians(38)
        u = (XX - OX) * math.cos(a) * s + (YY - OY) * math.sin(a)
        v = -(XX - OX) * math.sin(a) * s + (YY - OY) * math.cos(a) + (u / long) ** 2 * 10 - 4
        k = np.clip(1 - (u / long) ** 2, 0, 1)
        gap = np.ones_like(k, bool) if i < 3 else np.sin(u * 0.13 + i) > -0.85 + 0.4 * (i - 3)
        for q, tone in ((1, BLUE), (0.66, CYAN), (0.34, WHITE)):
            c.put((np.abs(u) < long) & (np.abs(v) < wide * k * q) & gap, tone)
    return c


def gust(i):
    c, out = Canvas(), (10, 34, 58, 78, 92, 100)[i]
    for k in range(5):
        y = OY - 6 - k * 17
        tongue(c, OX + out * (0.7 + 0.12 * (k % 3)), y, 0.12 - k * 0.12, (30, 46, 52, 44, 30, 16)[i] * (1 - 0.1 * k), (9, 9, 8, 6, 4.4, 3)[i], 0.2, (BLUE, ICE, WHITE))
    return c


def scale(i):
    c, a = Canvas(), i * 0.8 + 0.4
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-11, 0), p(0, -7), p(11, -1), p(2, 7)], ROYAL)
    c.poly([p(-11, 0), p(0, -7), p(1, -1)], BLUE)
    c.poly([p(4, -4), p(11, -1), p(5, 2)], GOLD)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (4.6, 6.4, 4.6, 2.4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    c.put(np.minimum(x * 3 + y, x + y * 3) <= r * 1.5, CYAN)
    c.put(x + y <= r * 0.6, WHITE)
    return c


def main():
    counts = {'wing': (wing, 18), 'seal': (seal, 9), 'cross': (cross, 7), 'gust': (gust, 6), 'scale': (scale, 4), 'spark': (spark, 4)}
    bake('twin-wings', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
