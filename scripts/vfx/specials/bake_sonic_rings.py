"""Bakes the rings of sound of the punk fox's special (AW35, move 400) into the pixel part pack `sonic-rings`.

    python scripts/vfx/specials/bake_sonic_rings.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ring-<way>    a hoop of black metal that stands across the way, the bars of an equaliser all round it. R, DR, D, UR, U: opens
                (1), beats (2), lets go of its bars (1), empty and broken (1); 5 each
  blade-<deg>   a bar of lamps with a point, flying that way (-90 up to 90 down, the left half is mirrored), the pivot is its
                point: long (1), short (1), to pieces (1); 3 each
  burst         the blow: a wave form that runs out in a ring, hollow (7)
  bit           single lamps that fly about (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, disc, rgb

INK, PITCH, COAL, STEEL, LILAC, WHITE = rgb('0c0c14', '1e1c28', '34323f', '5c5a70', 'b4b0cc', 'f4f2ff')
MOSS, FERN, LIME, ACID, GLOW = rgb('3c5a08', '74a80c', 'aee010', 'd8fa2c', 'f8ffb4')
WINE, RED, CORAL = rgb('84141c', 'ea3230', 'ff8a6a')
TEAL, CYAN, ICE = rgb('128098', '38e0ee', 'c8fcff')
WAYS = {'R': 32, 'DR': 58, 'D': 90, 'UR': -36, 'U': -90}
LIGHT = np.array((-0.56, 0.68, 0.48))
LIGHT = LIGHT / np.linalg.norm(LIGHT)
flat = lambda p: (OX + p[0], OY - p[1] * 0.86 + p[2] * 0.5)  # x right, y up, z towards the viewer
VIEW = np.array((0, 0.5, 0.86))


def lamps(j, count):
    """Tones of the lamp number j in a bar: green below, light above, red at the very end."""
    if j == count - 1:
        return (WINE, RED, CORAL)
    return (FERN, ACID, GLOW) if j >= count - 2 else (MOSS, LIME, ACID)


def ring(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    A, up = np.array((math.cos(a), 0, math.sin(a))), np.array((0, 1.0, 0))
    S = np.array((-A[2], 0, A[0]))
    if A @ VIEW < 0:
        A = -A
    grow = (0.62, 1, 1.05, 1, 1.04)[i]
    r0, r1, deep = 60 * grow, 75 * grow, 13
    at = lambda t, r, d: (up * math.cos(t) + S * math.sin(t)) * r + A * d
    n, jobs = 48, []
    for k in range(n):
        t0, t1 = k / n * math.tau, (k + 1.04) / n * math.tau
        o = up * math.cos((t0 + t1) / 2) + S * math.sin((t0 + t1) / 2)
        if i == 4 and (k * 7) % n < 20:
            continue
        for r, sign in ((r1, 1), (r0, -1)):  # its outer and its inner side
            normal = o * sign
            if normal @ VIEW <= 0:
                continue
            lum = 0.4 + 0.6 * (normal @ LIGHT)
            tone = (PITCH, COAL, STEEL, LILAC)[min(3, max(0, int(lum * 4.2)))]
            if sign < 0:
                tone = FERN if k % 2 else MOSS  # light of the lamps inside
            jobs.append((o @ VIEW * r - 40, [at(t0, r, -deep), at(t1, r, -deep), at(t1, r, deep), at(t0, r, deep)], tone))
        lum = 0.5 + 0.5 * (o @ LIGHT)
        jobs.append((o @ VIEW * r1, [at(t0, r0, deep), at(t1, r0, deep), at(t1, r1, deep), at(t0, r1, deep)], COAL if lum < 0.62 else STEEL))
        jobs.append((o @ VIEW * r1 + 1, [at(t0, r0, deep), at(t1, r0, deep), at(t1, r0 + 3, deep), at(t0, r0 + 3, deep)], LILAC if lum > 0.45 else STEEL))
        if k % 6 < 3:  # a running mark on its face
            jobs.append((o @ VIEW * r1 + 2, [at(t0, r0 + 6, deep), at(t1, r0 + 6, deep), at(t1, r1 - 4, deep), at(t0, r1 - 4, deep)], RED if k % 6 == 1 else WINE))
    jobs.sort(key=lambda q: q[0])
    # The bars stand off it all round; they beat, and at the end they leave.
    bars, m = Canvas(), 22
    if i < 4:
        for k in range(m):
            t = (k + 0.5) / m * math.tau
            wave = 0.5 + 0.5 * math.sin(k * 2.1 + (0, 0, 2.2, 1.1)[i]) * math.cos(k * 0.9 + i)
            count = 2 if i == 0 else 2 + int(round(3 * wave))
            start = r1 + (6 if i < 3 else 24)
            for j in range(count):
                b0, b1, half = start + j * 9.5, start + j * 9.5 + 7.2, 6.4
                dark, mid, high = lamps(j, count)
                o, side = up * math.cos(t) + S * math.sin(t), up * -math.sin(t) + S * math.cos(t)
                box = lambda q, h0, h1: [flat(o * h0 - side * q), flat(o * h0 + side * q), flat(o * h1 + side * q), flat(o * h1 - side * q)]
                bars.poly(box(half, b0, b1), dark)
                bars.poly(box(half - 1.4, b0 + 1, b1), mid)
                bars.poly([flat(o * (b0 + 4) - side * (half - 2.4)), flat(o * (b0 + 4) + side), flat(o * b1 + side), flat(o * b1 - side * (half - 2.4))], high)
        bars.ink(INK)
        c.rgb[bars.on], c.on[bars.on] = bars.rgb[bars.on], True
    body = Canvas()
    for _, points, tone in jobs:
        body.poly([flat(p) for p in points], tone)
    if i == 4:
        body.on &= shards(0.34, 26, 4)
    body.ink(INK)
    c.rgb[body.on], c.on[body.on] = body.rgb[body.on], True
    c.ink(INK)
    return c


def blade(deg, i):
    """Lamps in a row, the grip a round of the phones on its ears, the point of the light of its claws."""
    c, a = Canvas(), math.radians(deg)
    ux, uy = math.cos(a), math.sin(a)
    nx, ny = -uy, ux
    lit = 1 if nx * -0.6 + ny * -0.8 > 0 else -1
    at = lambda back, side: (OX - ux * back + nx * side * lit, OY - uy * back + ny * side * lit)
    count = (6, 3, 6)[i]
    tip, step = 40, 17
    # A thin rail that holds the lamps together.
    long = tip + count * step
    c.poly([at(tip - 6, -5), at(long + 6, -5), at(long + 6, 5), at(tip - 6, 5)], COAL)
    c.poly([at(tip - 6, 1), at(long + 6, 1), at(long + 6, 4), at(tip - 6, 4)], STEEL)
    for j in range(count):
        b0 = tip + 2 + j * step
        wide = 12.5 + 1.1 * j
        dark, mid, high = ((WINE, RED, CORAL) if j == count - 1 else (FERN, ACID, GLOW) if j == 0 else (MOSS, LIME, ACID))
        c.poly([at(b0 - 3, 0), at(b0, -wide), at(b0 + step - 4, -wide - 1), at(b0 + step - 7, 0), at(b0 + step - 4, wide + 1), at(b0, wide)], dark)
        c.poly([at(b0 - 1.4, 0), at(b0 + 1, -wide + 3), at(b0 + step - 6, -wide + 2), at(b0 + step - 8.4, 0), at(b0 + step - 5.6, wide), at(b0 + 1, wide - 1)], mid)
        c.poly([at(b0 + 1, 2), at(b0 + 2, wide - 2), at(b0 + step - 7, wide - 1), at(b0 + step - 9, 2)], high)
    c.poly([at(0, 0), at(tip - 4, -15), at(tip - 1, 0), at(tip - 4, 15)], TEAL)
    c.poly([at(3, 0), at(tip - 6, -11), at(tip - 3, 0), at(tip - 5, 14)], CYAN)
    c.poly([at(0, 0), at(tip - 3, 1), at(tip - 5, 14)], ICE)
    c.poly([at(4, 1), at(tip - 12, 2), at(tip - 13, 7)], WHITE)
    gx, gy = at(long + 9, 0)
    disc(c, gx, gy, 15, ((1, PITCH), (0.86, COAL)))
    disc(c, gx, gy, 10.5, ((1, RED), (0.62, PITCH), (0.3, ACID)))
    disc(c, gx - 7, gy - 8, 2.6, ((1, LILAC),))
    if i == 2:
        c.on &= shards(0.42, 17, 9)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(31)
    r = (30, 54, 72, 86, 97, 106, 112)[i]
    thin = (1, 1, 0.9, 0.74, 0.56, 0.38, 0.22)[i]
    a, d = np.arctan2((YY - OY) / 0.88, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.88)
    # The wave form: teeth of unequal height, the same all the time.
    n = 26
    high = np.array([rng.uniform(0.35, 1) for _ in range(n)])
    pos = (a + math.pi) / math.tau * n
    k = np.floor(pos).astype(int) % n
    tooth = (1 - np.abs((pos % 1) * 2 - 1)) * high[k]
    spike = r + tooth * r * 0.72 * (0.5 + 0.5 * thin)
    inner = 0 if i < 2 else r * (0.62 + 0.055 * i) - tooth * r * 0.12
    for share, tone in ((1, MOSS), (0.8, FERN), (0.6, LIME), (0.4, ACID), (0.2, GLOW)):
        mid, half = (spike + inner) / 2, (spike - inner) / 2
        c.put(np.abs(d - mid) < half * share * (1 if i < 2 else thin ** 0.5), tone)
    if i < 2:
        disc(c, OX, OY, r * 0.7, ((1, ACID), (0.8, GLOW), (0.56, WHITE)), 0.88)
    c.ink(INK)
    for q in range(12):  # bars of lamps thrown out between the teeth
        b = q / 12 * math.tau + rng.uniform(-0.12, 0.12)
        count = 1 + int(3.4 * thin * rng.uniform(0.6, 1))
        for j in range(count):
            far = r * (1.5 + 0.05 * i) + j * 11 * (0.5 + 0.5 * thin)
            half, x, y = 5.6 * (0.4 + 0.6 * thin), OX + math.cos(b) * far, OY + math.sin(b) * far * 0.88
            ux, uy = math.cos(b), math.sin(b)
            box = lambda w, h: [(x - ux * h - uy * w, y - uy * h + ux * w), (x + ux * h - uy * w, y + uy * h + ux * w), (x + ux * h + uy * w, y + uy * h - ux * w), (x - ux * h + uy * w, y - uy * h - ux * w)]
            dark, mid, _ = lamps(j, count)
            c.poly(box(half + 1.8, half * 0.7 + 1.6), INK)
            c.poly(box(half, half * 0.7), dark)
            c.poly(box(half * 0.6, half * 0.5), mid)
    if i > 4:
        c.on &= shards((i - 4) * 0.24, 20, 7)
    c.ink(INK)
    return c


def bit(i):
    c, a = Canvas(), 0.4 + i * 0.8
    dark, mid, high = ((MOSS, LIME, GLOW), (WINE, RED, CORAL), (MOSS, ACID, GLOW), (TEAL, CYAN, ICE))[i]
    ux, uy = math.cos(a), math.sin(a)
    box = lambda w, h, s=0: [(OX - ux * h - uy * w - s, OY - uy * h + ux * w - s), (OX + ux * h - uy * w - s, OY + uy * h + ux * w - s), (OX + ux * h + uy * w - s, OY + uy * h - ux * w - s), (OX - ux * h + uy * w - s, OY - uy * h - ux * w - s)]
    c.poly(box(8, 5), dark)
    c.poly(box(6.4, 3.6), mid)
    c.poly(box(3.4, 1.8, 1), high)
    c.ink(INK)
    return c


def main():
    bake('sonic-rings', {**{f'ring-{way}': [(ring, way, i) for i in range(5)] for way in WAYS}, **{f'blade-{deg}': [(blade, deg, i) for i in range(3)] for deg in ANGLES}, 'burst': [(burst, i) for i in range(7)], 'bit': [(bit, i) for i in range(4)]})


if __name__ == '__main__':
    main()
