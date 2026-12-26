"""Bakes the mushrooms of the mushroom-crown beast's special (GR35, move 126) into the pixel part pack `mushroom-ring`.

    python scripts/vfx/specials/bake_mushroom_ring.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  great, small      a mushroom twice as tall as a partner with moss and young ones on its cap, and a bell-shaped one half as
                    tall: pops up (3), stands (1), pressed like a drum (1), springs back (1), swells (2), blows (1), empty (1),
                    to pieces (4); 14 each. The pivot of `great` is 90 above the floor, that of `small` on the floor
  moss              moss that spreads in a ring on the floor: grows (3), lies (1), goes (3)
  beat              what a pressed cap throws up: a crown of spores (4)
  burst             the blow: spikes and seeds of spores, hollow (7)
  cloud             a cloud of spores with a hole where the foe stands (8)
  spore, puff, bit  what flies: a seed with hairs (4), dust (5), pieces of cap and moss (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, BARK, BROWN, TAN, SAND, CREAM, MILK = rgb('21140f', '4a2e22', '7d5238', 'b98e66', 'e2c396', 'fae6c0', 'fffaea')
RUST, BRICK, ORANGE, GLOW, APRICOT = rgb('8c3414', 'c8501a', 'f27a2c', 'ff9e46', 'ffc886')
PINE, FOREST, MOSS, LEAF, LIME, YOLK = rgb('232e14', '3c4e1e', '66782a', '9aa83a', 'cfdc5e', 'fff08a')

#         stem, stem's width, cap's width, cap's height, light
STATES = ((0.05, 0.7, 0.3, 0.36, 0), (0.55, 0.8, 0.62, 1.05, 0), (1.14, 0.86, 0.9, 1.16, 0), (1, 1, 1, 1, 0), (0.7, 1.22, 1.17, 0.66, 0), (1.12, 0.9, 0.93, 1.18, 0),
          (0.98, 1.05, 1.07, 1.2, 1), (0.96, 1.1, 1.12, 1.34, 2), (1.12, 0.86, 1.18, 0.98, 3), (0.84, 1, 0.92, 0.62, 0), (0.84, 1, 0.92, 0.6, 0), (0.84, 1, 0.92, 0.6, 0), (0.84, 1, 0.92, 0.6, 0), (0.84, 1, 0.92, 0.6, 0))


def clump(c, x, y, r, seed=0):
    """A tuft of moss: round heads, light on the upper left."""
    rng = random.Random(seed)
    heads = [(x + math.cos(a) * r * 0.62, y + math.sin(a) * r * 0.46, r * rng.uniform(0.46, 0.66)) for a in [k * math.tau / 6 + rng.random() for k in range(6)]] + [(x, y, r * 0.62)]
    for grow, dx, dy, tone in ((1.9, 0, 0, INK), (0, 0, 0, FOREST), (-r * 0.12, -0.08, -0.12, MOSS), (-r * 0.3, -0.16, -0.24, LEAF)):
        for hx, hy, hr in heads:
            if hr + grow > 0.8:
                disc(c, hx + dx * r, hy + dy * r, hr + grow, ((1, tone),), 0.86)
    for hx, hy, hr in heads[::3]:
        disc(c, hx - hr * 0.3, hy - hr * 0.4, max(1, hr * 0.24), ((1, LIME),))


def cap_of(c, x, y, w, h, light, bell, ribs, spots):
    """A cap with its rim at (x, y), seen from a little below: gills, a cream rim, orange above."""
    X, Y = (XX - x) / w, (y - YY) / h
    under = 0.2 * w
    dome = ((np.abs(X) ** (2.3 if not bell else 1.7) + np.clip(Y, 0, 9) ** (1.9 if not bell else 1.5) < 1) & (YY <= y)) | ((np.hypot(X, (YY - y) / under) < 1) & (YY > y))
    c.put(np.hypot(X * w, np.where(YY > y, (YY - y) / under * w, 0)) < 0, INK)
    c.put(dome, SAND if not light else CREAM)
    c.put(dome & (X < 0.4), CREAM if not light else MILK)
    c.put(dome & (X + 0.5 * Y < -0.5), MILK)
    # Orange from the top down, its lower edge in drops.
    drops = 0.27 + 0.09 * np.sin(X * 9.5 + 1) + 0.05 * np.sin(X * 21)
    sag = 0.16 * np.sqrt(np.clip(1 - X * X, 0, 1))
    top = dome & (Y + 0.02 > drops - sag)
    shine = 0.52 - 0.62 * X + 0.42 * (Y - 0.5)
    tones = ((-9, RUST), (0.06, BRICK), (0.26, ORANGE), (0.62, GLOW), (0.98, APRICOT)) if light < 2 else ((-9, BRICK), (0.0, ORANGE), (0.2, GLOW), (0.55, APRICOT), (0.95, YOLK))
    c.put(top, INK)
    top = dome & (Y > drops - sag)
    for lo, tone in tones:
        c.put(top & (shine > lo), tone)
    for px, py, r in spots:
        spot = np.hypot((X - px) * w / math.sqrt(max(0.2, 1 - px * px)), (Y - py) * h) < r * w
        c.put(spot & dome, SAND if px > 0.3 else CREAM)
        c.put(spot & dome & (np.hypot((X - px + 0.03) * w, (Y - py - 0.04) * h) < r * w * 0.6), CREAM if px > 0.3 else MILK)
    # Gills in the shade under it.
    gy = y + under * 0.1
    gills = np.hypot((XX - x) / (w * 0.86), (YY - gy) / (under * 0.72))
    a = np.arctan2((YY - gy) / 0.2, XX - x)
    c.put(gills < 1.06, INK)
    c.put(gills < 1, (BARK, BROWN, ORANGE, YOLK)[light])
    c.put((gills < 1) & (np.sin(a * ribs) > 0.1), (BROWN, TAN, GLOW, MILK)[light])


def shroom(great, i):
    c = Canvas()
    long, fat, wide, high, light = STATES[i]
    base, H, R, W, T = (OY + 90, 128, 23, 106, 84) if great else (OY, 62, 12, 44, 56)
    H, R, W, T = H * long, R * fat, W * wide, T * high
    top = base - H
    # The stem: bulging at its foot, a frill under the cap.
    if i:
        h = (base - YY) / max(H, 1)
        lean = 4 * np.sin(np.clip(h, 0, 1) * 3.1) * (1 if great else -1)
        half = R * (1 + 0.55 * np.clip(1 - h / 0.34, 0, 1) ** 1.6 + 0.16 * np.clip((h - 0.7) / 0.3, 0, 1))
        x = (XX - OX - lean) / half
        stem = (np.abs(x) < 1) & (h > -0.03 * (1 - x * x)) & (h < 1.06)
        for lo, tone in ((-9, TAN), (-0.5, SAND), (-0.1, CREAM), (0.42, MILK)):
            c.put(stem & (-x > lo), tone)
        c.put(stem & (np.abs(np.sin(x * 5.2 + 0.4)) < 0.1) & (h < 0.7) & (h > 0.05), TAN)
        c.put(stem & (h > 0.86), BROWN)
        c.put(stem & (np.abs(x) > 1 - 1.6 / np.maximum(half, 1)) & (h < 1), TAN)
    if i and i != 1:
        fy = base - H * 0.72
        for k in range(7 if great else 5):  # leaves in a frill
            n = 7 if great else 5
            u = (k - (n - 1) / 2) / ((n - 1) / 2)
            px, l = OX + u * R * 1.1, R * (0.98 - 0.24 * u * u)
            tongue(c, px, fy - 3, math.pi / 2 - u * 0.75, l + 3, R * 0.36 + 1.8, 0, (INK,))
            tongue(c, px, fy - 2, math.pi / 2 - u * 0.75, l, R * 0.36, 0, (FOREST, MOSS, LEAF) if u < 0.4 else (PINE, FOREST, MOSS))
    spots = ((-0.52, 0.42, 0.09), (-0.16, 0.7, 0.075), (0.18, 0.4, 0.1), (0.62, 0.36, 0.07), (-0.24, 0.3, 0.05)) if great else ((-0.36, 0.42, 0.13), (0.22, 0.62, 0.12), (0.34, 0.26, 0.09), (-0.06, 0.24, 0.07))
    cap_of(c, OX, top, W, T, light, not great, 21 if great else 13, spots)
    # Moss and young mushrooms on the great cap, a tuft on the small one.
    if great and i > 1:
        on = lambda u, v: (OX + u * W, top - v * T)
        for u, v, r, seed in ((0.74, 0.52, 13, 1), (0.56, 0.72, 16, 2), (0.32, 0.9, 17, 3), (0.06, 1.0, 13, 4)):
            clump(c, *on(u, v), r * (0.6 + 0.4 * wide), seed)
        for u, v, r in ((0.24, 1.08, 15), (-0.34, 0.95, 10), (0.66, 0.84, 9)):
            px, py = on(u, v)
            near_line(c, px, py, px, py - r * 0.9, r * 0.34 + 1.8, INK)
            near_line(c, px, py, px, py - r * 0.9, r * 0.34, CREAM)
            for grow, tone in ((1.9, INK), (0, SAND), (-r * 0.06, ORANGE)):
                c.dot(px, py - r * 0.8, r + 3, lambda X, Y: (np.hypot((X - px) / (r + grow), (Y - py + r * 0.8) / (r * 0.86 + grow)) < 1) & (Y < py - r * 0.72 + (grow if grow > 0 else 0) - (3 if tone is ORANGE else 0)), tone)
            disc(c, px - r * 0.34, py - r * 1.16, r * 0.26, ((1, APRICOT),))
    elif i > 1:
        clump(c, OX + 0.4 * W, top - 0.84 * T, 7, 5)
    # Moss at its foot.
    if i:
        for u, r, seed in ((-1.5, 0.52, 6), (1.6, 0.56, 7), (-0.7, 0.42, 8), (0.8, 0.44, 9)):
            clump(c, OX + u * R, base + 1, r * (22 if great else 14) * min(1, 0.5 + long / 2), seed)
    else:
        clump(c, OX, base + 2, W * 1.1, 3)
    if i > 9:
        c.on &= shards((i - 9) * 0.215, 26 if great else 15, 4)
    c.ink(INK)
    return c


def moss(i):
    c, rng = Canvas(), random.Random(12)
    grow = (0.4, 0.72, 1, 1, 0.8, 0.5, 0.24)[i]
    items = []
    for k in range(34):
        a = k / 34 * math.tau + rng.uniform(-0.09, 0.09)
        far = rng.uniform(0.84, 1.1)
        items.append((OY + math.sin(a) * 52 * far, OX + math.cos(a) * 134 * far, rng.uniform(5, 12), k))
    for y, x, r, k in sorted(items):
        if i < 3 and k / 34 > (0.5, 0.8, 1)[i] or r * grow < 2:
            continue
        clump(c, x, y, r * grow, k)
        if k % 5 == 0 and grow > 0.7:
            disc(c, x, y - r * 0.6, 4.4, ((1, INK), (0.7, ORANGE)))
    c.ink(INK)
    return c


def beat(i):
    """Spores that jump off a cap in a crown."""
    c = Canvas()
    r, h = (28, 44, 56, 64)[i], (16, 34, 42, 36)[i]
    for k in range(7):
        a, up = math.pi * (1 + (k + 0.5) / 7), 1 if k % 2 else 0.66
        x, y = OX + math.cos(a) * r, OY + math.sin(a) * h * up
        way = math.atan2(y - OY - 8, (x - OX) * 0.7)
        tongue(c, x - math.cos(way) * (13, 18, 14, 9)[i], y - math.sin(way) * (13, 18, 14, 9)[i], way, (14, 19, 15, 9)[i], (4, 4.4, 3.4, 2.2)[i], 0, (LEAF, YOLK))
        disc(c, x, y, (4.8, 5, 4, 2.8)[i] * (1 if k % 2 else 0.8), ((1, MOSS if k % 2 else ORANGE), (0.76, LIME if k % 2 else APRICOT), (0.36, MILK)))
    c.ink(PINE)
    return c


def seed_at(c, x, y, r, a, k):
    """A spore: a ball with short hairs."""
    for n in range(8):
        b = a + n * math.pi / 4
        near_line(c, x, y, x + math.cos(b) * r * 1.5, y + math.sin(b) * r * 1.5, max(1, r * 0.16), LEAF if k % 2 else GLOW)
    disc(c, x, y, r, ((1, FOREST if k % 2 else RUST), (0.84, MOSS if k % 2 else ORANGE)))
    disc(c, x - r * 0.2, y - r * 0.24, r * 0.52, ((1, LIME if k % 2 else APRICOT),))
    disc(c, x - r * 0.3, y - r * 0.34, r * 0.2, ((1, MILK),))


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (36, 64, 80, 92, 102, 110, 116)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.08, 0.08)
        start = r * (0.16 if i < 2 else 0.56 + 0.055 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.6, 0.92) * (1, 1, 0.94, 0.8, 0.62, 0.46, 0.3)[i], (15, 17, 15, 12, 9, 6, 4)[i], 6 * (1 if k % 2 else -1), (BRICK, GLOW, YOLK) if k % 2 else (MOSS, LEAF, YOLK))
    if i < 2:
        disc(c, OX, OY, r * 0.74, ((1, LIME), (0.8, YOLK), (0.56, MILK)), 0.92)
    for k in range(10):
        a = (k + 0.5) / 10 * math.tau + 0.2
        far = r * (0.9 if i < 2 else 1.1 + 0.02 * i)
        seed_at(c, OX + math.cos(a) * far, OY + math.sin(a) * far * 0.88, (6, 9, 10, 9.4, 8, 6, 4)[i], a + i * 0.2, k)
    c.ink(INK)
    return c


def cloud(i):
    """Billows of spores in a ring: moss green to light, orange seeds in them."""
    c, rng = Canvas(), random.Random(31)
    ring, fat = (68, 79, 89, 97, 104, 110, 115, 119)[i], (24, 31, 33, 31, 26, 19, 12, 6)[i]
    puffs = []
    for k in range(30):
        a = k / 30 * math.tau + rng.uniform(-0.12, 0.12)
        s = (rng.uniform(0.88, 1.2) if k % 3 == 0 else rng.uniform(0.44, 0.78)) * (0.78 if math.sin(a) > 0.3 else 1.04)
        far = ring * (1 if k % 3 == 0 else rng.choice((0.9, 1.0, 1.22)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.8 - 6, fat * s, k))
    for share, dx, dy, tone in ((1.08, 0, 0.08, FOREST), (0.95, -0.04, -0.07, MOSS), (0.73, -0.14, -0.25, LEAF), (0.45, -0.24, -0.45, LIME)):
        for x, y, r, k in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), 0.94)
            if share < 0.9:
                disc(c, x + (dx + 0.42) * r, y + (dy + 0.1) * r, r * share * 0.62, ((1, tone),), 0.9)
    for x, y, r, k in puffs:
        for n in range(3):  # spores in it, dot by dot
            b, far = rng.random() * math.tau, r * rng.uniform(0.2, 0.75)
            if r > 7:
                disc(c, x + math.cos(b) * far, y + math.sin(b) * far * 0.9, 2.6, ((1, BRICK if n else GLOW), (0.5, YOLK if not n else ORANGE)))
        if k % 3 == 0 and r > fat * 0.8:
            disc(c, x - 0.34 * r, y - 0.6 * r, r * 0.18, ((1, YOLK),), 0.7)
    c.ink(PINE)
    return c


def spore(i):
    c = Canvas()
    seed_at(c, OX, OY, (7.4, 7, 5.4, 4)[i], i * 0.4, i)
    c.ink(INK)
    return c


def puff(i):
    c = Canvas()
    for dx, dy, r, tone in ((0, 0, 1, MOSS), (-0.7, 0.24, 0.66, MOSS), (0.74, 0.22, 0.6, MOSS), (-0.12, -0.2, 0.74, LEAF), (-0.74, 0.1, 0.42, LEAF), (0.66, 0.08, 0.4, LEAF), (-0.24, -0.36, 0.4, LIME)):
        disc(c, OX + dx * 13, OY + dy * 13, r * (7, 11, 12, 9, 6)[i], ((1, tone),), 0.9)
    if i > 2:
        c.on &= shards((i - 2) * 0.24, 9, 3)
    c.ink(PINE)
    return c


def bit(i):
    c = Canvas()
    if i == 3:
        clump(c, OX, OY, 8, 2)
    else:
        a = i * 1.3 + 0.4
        p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
        c.poly([p(-11, 5), p(-8, -5), p(0, -9), p(9, -5), p(11, 5), p(2, 7)], BRICK)
        c.poly([p(-10, 3), p(-7, -4), p(0, -8), p(7, -4), p(4, 2)], GLOW)
        c.poly([p(-11, 5), p(11, 5), p(2, 9)], CREAM)
        disc(c, *p(-2, -3), 2.6, ((1, MILK),))
    c.ink(INK)
    return c


def main():
    counts = {'moss': (moss, 7), 'beat': (beat, 4), 'burst': (burst, 7), 'cloud': (cloud, 8), 'spore': (spore, 4), 'puff': (puff, 5), 'bit': (bit, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('mushroom-ring', {'great': [(shroom, True, i) for i in range(14)], 'small': [(shroom, False, i) for i in range(14)], **clips})


if __name__ == '__main__':
    main()
