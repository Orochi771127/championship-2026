"""Bakes the chimney of the rotten-swamp core beast's special (MA61, move 272) into the pixel part pack `acid-stack`.

    python scripts/vfx/specials/bake_acid_stack.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  stack             two rusty chimneys held by claws of bone: come up (4), stand and leak (3), fall to pieces (5); 12. The
                    floor is 150 below the pivot
  cloud             the poison cloud: gathers (3), looks (3), its cheeks fill with light (2), spits (2), torn (5); 15
  puff              one billow of smoke, dark to green to nothing (6)
  core              the core of acid in its claws (4)
  splash            acid thrown up all round, a hole in the middle from the third on (8)
  pool              acid on the floor (7)
  drop, scrap       acid drops; bits of rust and bone (4 each)
"""
import math
import random

import numpy as np
from PIL import Image

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, clamp, disc, ease, near_line, rgb

INK, NIGHT, PLUM, VIOLET, LILAC = rgb('140e1a', '2a1838', '452458', '6a3a80', '9060a4')
MOSS, FERN, ACID, LIME, SHINE = rgb('2e4a16', '5a8a16', '9ccc18', 'd2f02c', 'f8ffc0')
SOOT, IRON, BROWN, TAN, PALE = rgb('2c2224', '4a3a38', '6e5648', '967658', 'c09c74')
RUST, FLAKE = rgb('8a4224', 'c0683a')
MARROW, OLD, BONE, IVORY = rgb('86705e', 'b8a288', 'e8d8c0', 'fff6e4')
FLOOR = OY + 150


def noise(size, seed):
    """Soft chance over the picture, 0 to 1."""
    grid = (np.random.default_rng(seed).random((440 // size + 2, 440 // size + 2)) * 255).astype(np.uint8)
    return np.array(Image.fromarray(grid).resize((440, 440), Image.BICUBIC)) / 255.0


def claw(c, x, y, a, long, wide, bend):
    """A claw of bone from its thick root to its tip, lit on the upper left."""
    for tone, share, dx in ((MARROW, 1, 0), (OLD, 0.82, -0.12), (BONE, 0.56, -0.28), (IVORY, 0.24, -0.4)):
        for k in range(26):
            q = k / 25
            at = a + bend * q
            px, py = x + math.cos(a + bend * q / 2) * long * q, y + math.sin(a + bend * q / 2) * long * q
            r = wide * (1 - q) ** 0.75 + 1
            disc(c, px + dx * r, py + dx * r, r * share, ((1, tone),))


def pipe(c, cx, foot, tall, w0, w1, seed, i):
    """A round chimney of iron plates: bands with rivets, rust that has run down, light from the left."""
    k = np.clip((foot - YY) / tall, 0, 1)
    half = w0 + (w1 - w0) * k ** 0.7
    u = (XX - cx) / half
    round_ = np.sqrt(np.clip(1 - u * u, 0, 1))
    h = foot + 0.26 * half * round_ - YY
    on = (np.abs(u) < 1) & (h > 0) & (YY > foot - tall)
    rough = noise(9, seed)
    light = 0.62 - 0.75 * np.abs(u + 0.42) ** 1.2 + 0.24 * (rough - 0.5)
    for lo, tone in ((-9, SOOT), (0.06, IRON), (0.24, BROWN), (0.42, TAN), (0.6, PALE)):
        c.put(on & (light > lo), tone)
    run = noise(13, seed + 3) + 0.25 * noise(5, seed + 4) + 0.16 * np.sin(XX * 0.7)
    c.put(on & (run > 0.76) & (light > 0.02), RUST)
    c.put(on & (run > 0.9) & (light > 0.2), FLAKE)
    for n in range(1, 6):  # seams and bands
        b = tall * n / 5.6
        c.put(on & (np.abs(h - b) < 1), INK)
        if n % 2:
            band = on & (h > b) & (h < b + 11)
            c.put(band, IRON)
            c.put(band & (light > 0.2), TAN)
            c.put(band & (light > 0.5), PALE)
            c.put(on & (np.abs(h - b - 11.5) < 1), INK)
            for s in range(7):
                a = (s / 6 - 0.5) * 2.5
                half_ = w0 + (w1 - w0) * (b / tall) ** 0.7
                x = cx + math.sin(a) * half_ * 0.94
                y = foot + 0.26 * half_ * math.cos(a) - b - 5.5
                disc(c, x, y, 2.4, ((1, INK), (0.6, BONE if a < 0.3 else TAN)))
    top = foot - tall
    # The rim and the hole, full of light.
    r = w1 + 7
    for dy in range(9, -1, -1):
        c.dot(cx, top + dy, r + 2, lambda X, Y: np.hypot((X - cx) / r, (Y - top - dy) / (r * 0.3)) <= 1, INK if dy == 9 else IRON)
    ring = lambda q, X, Y: np.hypot((X - cx) / (r * q), (Y - top) / (r * 0.3 * q)) <= 1
    c.dot(cx, top, r + 2, lambda X, Y: ring(1, X, Y), TAN)
    c.dot(cx, top, r + 2, lambda X, Y: ring(1, X, Y) & (X < cx - 2), PALE)
    side = (YY > top) & (YY < top + 8 + r * 0.3) & (np.abs(XX - cx) < r) & (np.hypot((XX - cx) / r, (YY - top) / (r * 0.3)) > 1) & (np.hypot((XX - cx) / r, (YY - top - 9) / (r * 0.3)) <= 1)
    c.put(side & (XX < cx - r * 0.1), BROWN)
    c.put(side & (XX < cx - r * 0.45), PALE)
    for q, tone in ((0.8, INK), (0.72, MOSS), (0.58, FERN if i % 2 else MOSS), (0.4, ACID if i % 2 else FERN)):
        c.dot(cx, top, r + 2, lambda X, Y: ring(q, X, Y), tone)


def leak(c, x, y, long, w):
    """Acid that runs down from a hole."""
    for tone, s in ((MOSS, 1.5), (FERN, 1.05), (ACID, 0.7), (LIME, 0.36)):
        near_line(c, x, y, x, y + long, w * s * 0.6, tone)
        disc(c, x, y + long, w * s, ((1, tone),), 1.2)
    disc(c, x - w * 0.3, y + long - w * 0.3, w * 0.22, ((1, SHINE),))


def window(c, x, y, r, hot):
    disc(c, x, y, r + 5, ((1, INK), (0.88, MARROW), (0.8, BONE)))
    disc(c, x + 1, y + 1, r + 2, ((1, OLD),))
    disc(c, x, y, r, ((1, INK), (0.88, FERN), (0.66, ACID), (0.42, LIME if hot else ACID)))
    if hot:
        disc(c, x - r * 0.25, y - r * 0.25, r * 0.22, ((1, SHINE),))


def stack(i):
    up = (0.24, 0.52, 0.8, 1.03)[i] if i < 4 else 1
    c = Canvas()
    sunk = (1 - up) * 212
    pipe(c, OX + 47, FLOOR - 8 + sunk, 146, 27, 21, 31, i + 1)
    c.on &= YY < FLOOR + 12
    c.ink(INK)
    pipe(c, OX - 8, FLOOR + sunk, 224, 46, 33, 11, i)
    pulse = i % 3
    if up > 0.5:
        window(c, OX - 20, FLOOR - 128 + sunk, 10, pulse != 1)
        window(c, OX + 52, FLOOR - 82 + sunk, 6, pulse != 2)
        leak(c, OX + 14, FLOOR - 186 + sunk, (20, 27, 33)[pulse], 4.4)
        leak(c, OX - 24, FLOOR - 74 + sunk, (17, 11, 23)[pulse], 3.6)
    # Claws of bone that hold it: at its foot from the floor, and round its neck.
    if up > 0.7:
        for s, a in ((-1, -0.5), (0, 0.25), (1, 1.0)):
            claw(c, OX - 8 + math.sin(a) * 40, FLOOR - 158 + math.cos(a) * 9 + sunk, math.pi / 2 - a * 0.25, 34, 7.5, a * 0.5)
    # What is under the floor is not seen.
    c.on &= YY < FLOOR + 12 + 3 * np.sin(XX * 0.4)
    c.ink(INK)
    for x, a, long, bend in ((-70, -1.05, 74, 0.62), (62, -2.08, 66, -0.62), (-40, -1.32, 52, 0.42), (32, -1.8, 50, -0.36)):
        grow = clamp(up * 1.25)
        claw(c, OX + x, FLOOR + (6 if abs(x) > 50 else 12), a, long * grow, 13 * grow + 2, bend)
    c.on &= YY < FLOOR + 16
    rng = random.Random(4)
    for n in range(15):  # broken ground at its foot
        x, r = OX - 88 + n * 12.4, rng.uniform(8, 13) * (0.7 + 0.3 * up)
        y = FLOOR + 15 + rng.uniform(-3, 4)
        c.poly([(x - r, y + 4), (x - r * 0.6, y - r * 0.7), (x + r * 0.2, y - r), (x + r, y - r * 0.2), (x + r * 0.9, y + 5)], PLUM)
        c.poly([(x - r * 0.9, y + 1), (x - r * 0.5, y - r * 0.6), (x + r * 0.15, y - r * 0.8), (x, y)], VIOLET if n % 3 else FERN)
    c.ink(INK)
    if i > 6:
        c.on &= shards((0.14, 0.3, 0.46, 0.62, 0.76)[i - 7], 25, 6)
        c.ink(INK)
    return c


BILLOWS = [(-84, 12, 27), (-60, -14, 34), (-28, -34, 40), (12, -40, 43), (50, -24, 38), (82, 2, 31), (62, 22, 32), (26, 26, 38), (-12, 28, 40), (-48, 24, 34), (0, -4, 46), (100, 16, 16), (-103, 20, 15), (-78, -30, 15), (74, -40, 16)]


def billow(c, puffs, tones):
    """The same billows again and again, each time less of them, higher and more to the left: one lit body."""
    for (share, dx, dy), tone in zip(((1.06, 0.03, 0.1), (0.95, -0.03, -0.06), (0.74, -0.13, -0.24), (0.48, -0.23, -0.42), (0.22, -0.34, -0.56)), tones):
        for x, y, r in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), 0.94)
            if 0.3 < share < 0.95:
                disc(c, x + (dx + 0.44) * r, y + (dy + 0.12) * r, r * share * 0.6, ((1, tone),), 0.9)


def cloud(i):
    c = Canvas()
    grow = (0.34, 0.6, 0.86)[i] if i < 3 else 1
    torn = i - 9 if i > 9 else 0
    puffs = []
    for n, (x, y, r) in enumerate(BILLOWS):
        wob = 2.4 * math.sin(i * 1.9 + n * 2.1)
        far = 1 + 0.17 * torn
        r2 = r * grow * (1 + 0.02 * wob) * (1, 0.86, 0.68, 0.5, 0.33, 0.17)[torn]
        px, py = OX + x * (0.45 + 0.55 * grow) * far, OY + (y + wob) * (0.45 + 0.55 * grow) * far
        if torn:  # each part is a small cloud of its own
            puffs += [(px + dx * r2, py + dy * r2, q * r2) for dx, dy, q in ((-0.75, 0.2, 0.6), (0.05, -0.2, 0.86), (0.85, 0.24, 0.52))]
        else:
            puffs.append((px, py, r2))
    billow(c, puffs, (FERN if torn < 3 else MOSS, NIGHT, PLUM, VIOLET, LILAC))
    if torn and torn < 4:
        c.on &= ~((np.hypot((XX - OX) / (26 + 22 * torn), (YY - OY - 6) / (16 + 15 * torn)) + 0.3 * noise(24, 5)) < 1)
    c.ink(INK)
    if i < 2 or i > 9:
        return c
    # The face: two slanting eyes and a mouth of teeth.
    wide = (0.55, 1, 0.3, 1, 1.12, 1.2, 1.25)[i - 2] if i < 9 else 1.2
    for s in (-1, 1):
        ex, ey = OX + s * 38, OY - 16
        p = lambda x, y: (ex + s * x, ey + y * wide)
        c.poly([p(-24, 9), p(-12, -7), p(26, -20), p(29, -4), p(12, 14), p(-10, 16)], INK)
        c.poly([p(-18, 8), p(-9, -3), p(22, -15), p(24, -4), p(10, 10), p(-8, 12)], FERN)
        c.poly([p(-14, 7), p(-6, -1), p(19, -11), p(20, -4), p(8, 7), p(-6, 9)], ACID if i in (2, 4) else LIME)
        if wide > 0.5:
            c.poly([p(-1, 4), p(3, -5), p(9, -4), p(6, 5)], INK if i < 6 else SHINE)
    full = i in (6, 7)
    gape = (3, 7, 7, 8, 11, 15, 36, 33)[i - 2]
    mouth = lambda q, g: np.hypot((XX - OX) / (50 * q * (0.72 if gape > 30 else 1)), (YY - OY - 33 + 0.10 * np.abs(XX - OX)) / g) < 1
    c.put(mouth(1, gape + 4), INK)
    c.put(mouth(0.92, gape), MOSS)
    if gape > 10:
        c.put(mouth(0.72, gape * 0.8), FERN)
        c.put(mouth(0.56, gape * 0.62), ACID)
        c.put(mouth(0.36, gape * 0.42), LIME if gape < 30 else SHINE)
    q = 0.72 if gape > 30 else 1
    for n in range(9 if q == 1 else 7):  # teeth
        m = (8 if q == 1 else 6)
        u = n / m * 2 - 1
        x, edge = OX + u * 43 * q, gape * math.sqrt(max(0, 1 - (u * 0.92) ** 2))
        mid = OY + 33 - 0.10 * abs(x - OX)
        t = min(11, gape * 0.95) * (1 if n % 2 else 0.72)
        c.poly([(x - 5, mid - edge - 1), (x + 5, mid - edge - 1), (x, mid - edge + t)], IVORY if u < 0.4 else BONE)
        if n < m:
            x += 43 * q / m
            c.poly([(x - 4.5, mid + edge + 1), (x + 4.5, mid + edge + 1), (x, mid + edge - t * 0.8)], BONE if u < 0.4 else OLD)
    return c


def puff(i):
    c = Canvas()
    r = (12, 19, 24, 24, 17, 8)[i]
    puffs = [(OX + x * r, OY + y * r, q * r) for x, y, q in ((-0.62, 0.16, 0.62), (0.05, -0.34, 0.76), (0.66, 0.1, 0.58), (0.05, 0.36, 0.66))]
    billow(c, puffs, ((ACID, FERN, MOSS, NIGHT, NIGHT, NIGHT)[i], (FERN, MOSS, NIGHT, NIGHT, NIGHT, NIGHT)[i], (ACID, FERN, PLUM, PLUM, PLUM, PLUM)[i], (LIME, ACID, VIOLET, VIOLET, VIOLET, VIOLET)[i]))
    c.ink(INK)
    return c


def core(i):
    c = Canvas()
    r = 33
    for n in range(3):  # what drips up from it as it falls
        x = OX + (n - 1) * 17
        near_line(c, x, OY - 20, x + 2 * math.sin(i + n), OY - 44 - 9 * ((n + i) % 3), 5, FERN)
        near_line(c, x, OY - 20, x, OY - 38 - 9 * ((n + i) % 3), 2.6, ACID)
    disc(c, OX, OY, r, ((1, MOSS), (0.93, FERN)))
    disc(c, OX - 2, OY - 2, r * 0.8, ((1, ACID),))
    disc(c, OX - 4, OY - 4, r * (0.56 + 0.04 * (i % 2)), ((1, LIME), (0.6, SHINE)))
    for n in range(3):  # what moves in it
        a = i * math.pi / 2 + n * 2.1
        disc(c, OX + math.cos(a) * 18, OY + math.sin(a) * 18, 3.6, ((1, FERN), (0.5, SHINE)))
    c.ink(INK)
    for s in (-1, 1):  # its two claws and the one before it
        claw(c, OX + s * 13, OY - 33, math.pi / 2 - s * 1.25, 76, 9, s * 1.75)
    claw(c, OX, OY - 36, math.pi / 2, 42, 8, 0)
    disc(c, OX, OY - 36, 13, ((1, MARROW), (0.86, OLD)), 0.7)
    disc(c, OX - 2, OY - 38, 9, ((1, BONE), (0.45, IVORY)), 0.6)
    c.ink(INK)
    return c


def splash(i):
    c, rng = Canvas(), random.Random(8)
    r = (46, 72, 88, 100, 110, 118, 124, 128)[i]
    fat = (1, 1, 1, 0.92, 0.76, 0.56, 0.38, 0.22)[i]
    arms = []
    for k in range(17):
        a = k / 17 * math.tau + rng.uniform(-0.12, 0.12)
        q = rng.uniform(0.66, 1.06)
        hole = r * (0 if i < 2 else 0.52 + 0.05 * i)
        end = max(r * q, hole + 6)
        arms.append((math.cos(a), math.sin(a) * 0.86, hole, end, (11 if k % 2 else 15) * fat))
    for tone, w, off in ((MOSS, 1.2, 0), (FERN, 1, -0.08), (ACID, 0.72, -0.18), (LIME, 0.42, -0.3)):
        for ux, uy, r0, r1, f in arms:
            near_line(c, OX + ux * r0, OY + uy * r0, OX + ux * r1, OY + uy * r1, max(0.8, f * 0.52 * w), tone)
            disc(c, OX + ux * r1 + off * f, OY + uy * r1 + off * f, f * w, ((1, tone),))
        if i < 2:
            disc(c, OX, OY, r * 0.66 * w, ((1, tone),), 0.9)
        elif i < 5:
            ring = np.hypot(XX - OX, (YY - OY) / 0.86) + 5 * np.sin(np.arctan2(YY - OY, XX - OX) * 9)
            mid, half = r * (0.64 + 0.05 * i), (15, 10, 5)[i - 2] * w
            c.put(np.abs(ring - mid) < half, tone)
    if i < 2:
        disc(c, OX, OY, r * 0.4, ((1, SHINE),), 0.9)
    for ux, uy, r0, r1, f in arms:
        if f > 6:
            disc(c, OX + ux * r1 - f * 0.4, OY + uy * r1 - f * 0.42, f * 0.22, ((1, SHINE),))
    c.ink(INK)
    return c


def pool(i):
    c = Canvas()
    g = (0.4, 0.74, 1, 1, 0.82, 0.58, 0.3)[i]
    a = np.arctan2((YY - OY) / 0.42, XX - OX)
    edge = 1 + 0.08 * np.sin(a * 5 + 1) + 0.07 * np.sin(a * 9 + 2) + 0.04 * np.sin(a * 17)
    far = np.hypot(XX - OX, (YY - OY) / 0.42) / edge
    gleam = np.array(Image.fromarray((np.clip(noise(26, 40), 0, 1) * 255).astype(np.uint8)).resize((440, 200)))  # flat, as the floor is
    gleam = np.vstack([gleam, gleam, gleam])[i * 4:i * 4 + 440] / 255
    for q, tone in ((1, MOSS), (0.93, FERN), (0.78, ACID)):
        c.put(far < 116 * g * q, tone)
    c.put((far < 116 * g * 0.7) & (gleam > 0.6), LIME)
    c.put((far < 116 * g * 0.68) & (gleam > 0.78), SHINE)
    c.put((far < 116 * g * 0.74) & (gleam < 0.24), FERN)
    rng = random.Random(3 + i)
    for _ in range(int(9 * g)):
        t, q = rng.uniform(0, math.tau), rng.uniform(0.3, 0.85) * 116 * g
        x, y, r = OX + math.cos(t) * q, OY + math.sin(t) * q * 0.42, rng.uniform(3, 7)
        disc(c, x, y - r * 0.4, r, ((1, MOSS), (0.78, ACID)))
        disc(c, x - r * 0.3, y - r * 0.7, r * 0.3, ((1, SHINE),))
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (8, 6.4, 4.8, 3)[i]
    for q, tone in ((1, FERN), (0.74, ACID), (0.42, LIME)):
        disc(c, OX - (1 - q) * 2, OY - (1 - q) * 2, r * q, ((1, tone),))
        c.poly([(OX - r * q * 0.8, OY - r * 0.4), (OX, OY - r * (1 + 1.1 * q)), (OX + r * q * 0.8, OY - r * 0.4)], tone)
    c.dot(OX - r * 0.3, OY - r * 0.2, 3, lambda X, Y: np.abs(X - OX + r * 0.3) + np.abs(Y - OY + r * 0.2) < 1.8, SHINE)
    c.ink(INK)
    return c


def scrap(i):
    c, a = Canvas(), i * 1.7 + 0.4
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    if i % 2:
        claw(c, *p(-10, 0), a, 24, 6, 0.5)
    else:
        c.poly([p(-12, -7), p(9, -9), p(13, 3), p(2, 9), p(-10, 6)], RUST)
        c.poly([p(-12, -7), p(9, -9), p(4, -1), p(-10, 1)], TAN)
        c.poly([p(-10, -6), p(-1, -7), p(-3, -3), p(-10, -2)], PALE)
        disc(c, *p(-4, 2), 2.2, ((1, INK),))
    c.ink(INK)
    return c


def main():
    counts = {'stack': (stack, 12), 'cloud': (cloud, 15), 'puff': (puff, 6), 'core': (core, 4), 'splash': (splash, 8), 'pool': (pool, 7), 'drop': (drop, 4), 'scrap': (scrap, 4)}
    bake('acid-stack', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
