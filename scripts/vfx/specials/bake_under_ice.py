"""Bakes the sheet of ice and the horn under it of the far-tide horned beast's special (MA05, move 161) into the pixel part pack
`under-ice`.

    python scripts/vfx/specials/bake_under_ice.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  sheet             a sheet of ice on the floor: freezes over (3), whole (1), cracked (1), breaks up (4); 9
  plate             a small sheet for the way there: freezes (2), whole (1), breaks up (2); 5
  shade-<way>       the shape of the beast under the ice, seen from above, horn ahead, to R, DR, D, UR, U: it swims (3); 3 each
  horn              a horn as high as a house, wound, its foot is 110 below the pivot: breaks out (3), stands (1), lit (1); 5
  hole-b, hole-f    the hole with its slabs behind, those before the horn: breaks open (2), open (1), sinks (2); 5 each
  burst             the blow: water and ice, hollow (7)
  spike             a small wound horn for each later hit, with slabs at its foot: out (2), stands (1), to pieces (3); 6
  floe, drop        what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, DEEP, TIDE, TEAL, SEA, MINT, PALE, WHITE = rgb('081c28', '0c2c3e', '10465e', '1b6e80', '2fa29e', '55c8b4', '92ecd0', 'd2fbec', 'ffffff')
STEEL, FROST, ICE, SNOW = rgb('3d8ca6', '7cc4d6', 'b2e6ec', 'e2f9f8')
WAYS = {'R': 0, 'DR': 45, 'D': 90, 'UR': -45, 'U': -90}


def field(x, y, seed):
    """Slow uneven waves, for torn edges."""
    return .5 * np.sin(x * .047 + seed) + .32 * np.sin(y * .11 + x * .021 + seed * 2) + .24 * np.sin(x * .13 - y * .17 + seed)


def ice(c, rx, ry, seed, corners, thick, cracks=0):
    """A flat sheet with corners, a thick edge at the front, bands of light across it."""
    rng = random.Random(seed)
    ring = [(k / corners * math.tau + rng.uniform(-.1, .1), rng.uniform(.86, 1.04)) for k in range(corners)]
    pts = lambda s, dy: [(OX + math.cos(a) * rx * r * s, OY + math.sin(a) * ry * r * s + dy) for a, r in ring]
    c.poly([(x + (2 if x > OX else -2), y + (2 if y > OY else -2)) for x, y in pts(1, thick)], INK)
    c.poly(pts(1, thick), STEEL)
    for k, (x, y) in enumerate(pts(1, thick)):
        if y > OY and k % 2:
            c.poly([(x - 7, y - thick), (x + 6, y - thick), (x + 2, y), (x - 5, y)], FROST)
    c.poly(pts(1, 0), SNOW)
    inside = Canvas()
    inside.poly(pts(.965, .8), ICE)
    c.put(inside.on, ICE)
    x, y = XX - OX, (YY - OY) / .42
    band = (x * .8 + y * .55 + 26 * np.sin(y * .02 + seed)) % 96
    c.put(inside.on & (band < 30), SNOW)
    c.put(inside.on & (band > 37) & (band < 42), SNOW)
    c.put(inside.on & (field(x, y, seed) > .46), FROST)
    c.put(inside.on & (band < 7) & (field(x, y, seed + 2) > -.1), WHITE)
    for k in range(7 + cracks):  # cracks: a few hairs, many before it breaks
        a, r = k / (7 + cracks) * math.tau + rng.uniform(-.2, .2), 0 if cracks else rng.uniform(.2, .5)
        px, py = OX + math.cos(a) * rx * r, OY + math.sin(a) * ry * r
        while r < (.9 if cracks else .7):
            r += rng.uniform(.1, .2)
            b = a + rng.uniform(-.16, .16)
            qx, qy = OX + math.cos(b) * rx * r * .92, OY + math.sin(b) * ry * r * .92
            near_line(c, px, py + 1.4, qx, qy + 1.4, 1.5 if cracks else .8, STEEL if not cracks else DEEP)
            near_line(c, px, py, qx, qy, .8, WHITE)
            px, py = qx, qy
    return c


def sheet(i):
    c = Canvas()
    s = (.34, .66, .9, 1, 1, 1, 1, 1, 1)[i]
    ice(c, 188 * s, 82 * s, 5, 19, 8, 12 if i > 3 else 0)
    if i < 3:  # needles of frost run ahead of it
        rng = random.Random(8)
        for k in range(26):
            a = k / 26 * math.tau + rng.uniform(-.08, .08)
            r0, r1 = .9, 1.12 + rng.uniform(0, .26)
            c.poly([(OX + math.cos(a - .05) * 188 * s * r0, OY + math.sin(a - .05) * 82 * s * r0), (OX + math.cos(a) * min(200, 188 * s * r1), OY + math.sin(a) * 82 * s * r1), (OX + math.cos(a + .05) * 188 * s * r0, OY + math.sin(a + .05) * 82 * s * r0)], SNOW if k % 2 else FROST)
        c.ink(INK)
    if i > 4:
        c.on &= shards((.16, .4, .63, .84)[i - 5], 34, 7)
        c.ink(INK)
    return c


def plate(i):
    c = Canvas()
    s = (.45, .82, 1, 1, 1)[i]
    ice(c, 66 * s, 30 * s, 12, 11, 6)
    if i > 2:
        c.on &= shards((.3, .66)[i - 3], 22, 2)
        c.ink(INK)
    return c


def shade(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    x, y = XX - OX, (YY - OY) / .6
    f, s = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
    sway = lambda q: 9 * np.sin(i * math.tau / 3 - q * .045) * np.clip((40 - q) / 90, 0, 1.2)
    s = s - sway(f)
    side = np.abs(s)
    def body(more):
        k = np.clip((f + 66 + more) / (112 + 2 * more), 0, 1)
        w = np.maximum(38 * np.sin(k ** .8 * math.pi) ** .6 * (.3 + .7 * np.clip(k * 1.6, 0, 1)), 7 * (k < .3)) + more
        on = (f > -66 - more) & (f < 46 + more) & (side < w)
        horn = (f > 34) & (f < 92 + more * 2) & (side < (10 + more) * (1 - (f - 34) / (58 + more * 2)))
        g, h = f - 24 + side * .62, side - 40  # flippers, swept back
        flip_ = np.hypot(g / 10, h / 17) < 1 + more / 12
        g2 = f + 70 + 0 * side + side * .5 - 6
        fluke = np.hypot(g2 / 9, (side - 14) / 19) < 1 + more / 12
        return on | horn | flip_ | fluke
    for more, tone in ((5, STEEL), (2, TIDE), (-1.5, DEEP), (-6, NIGHT)):
        c.put(body(more), tone)
    # The plates of its back shine up faintly, and its horn.
    for k, q in enumerate((22, 6, -10, -26, -42)):
        c.put((np.abs(f - q) / 7 + side / (11 - 1.4 * k) < 1), TIDE)
        c.put((np.abs(f - q - 1) / 4 + side / (6 - .8 * k) < 1), TEAL)
    c.put((f > 46) & (f < 86) & (side < 3.4 * (1 - (f - 46) / 42)), SEA)
    # The ice over it: bands of light that stay where they are.
    band = (x * .8 + y * .55) % 58
    on = body(0)
    c.put(on & (band < 4), FROST)
    c.put(on & (band > 9) & (band < 11), STEEL)
    return c


def wound(c, foot, tall, wide, bend, turns, lit=False, sunk=0):
    """A wound horn on the floor at `foot`, `sunk` of it still in the ground."""
    h = foot + sunk - YY
    k = np.clip(h / tall, 0, 1)
    mid = OX + bend * k ** 1.8
    w = wide * (1 - k) ** .82 + .6
    v = (XX - mid) / w
    on = (h > -wide * .3) & (h < tall) & (np.abs(v) < 1) & (YY < foot + wide * .3 * np.sqrt(np.clip(1 - v * v, 0, 1)))
    c.put(on, DEEP)
    rows = (TEAL, SEA, MINT, PALE, WHITE, WHITE) if lit else (DEEP, TIDE, TEAL, SEA, MINT, PALE)
    coil = (k ** .86 * turns + v * .3 + .06 * np.sqrt(np.clip(1 - v * v, 0, 1))) % 1  # 0 at the lower edge of a coil
    light = .56 - .52 * v + .34 * (coil - .4) - .16 * (v < -.86)
    for n, lo in enumerate((-9, .16, .34, .54, .76, .98)):
        c.put(on & (light > lo), rows[n])
    c.put(on & (coil < .15), NIGHT if not lit else TIDE)
    c.put(on & (coil > .15) & (coil < .24) & (v < .5), rows[min(5, 4)])
    c.put(on & (np.abs(v + .5) < .09) & (coil > .34) & (coil < .86), WHITE)


def slab(c, x, y, w, h, lean, seed):
    """A slab of ice that stands up out of the floor."""
    rng = random.Random(seed)
    j = lambda q: rng.uniform(-q, q)
    base = [(x - w, y + 4), (x + w, y + 4)]
    top = [(x + w * .8 + lean + j(3), y - h * .82 + j(4)), (x + w * .1 + lean + j(4), y - h), (x - w * .75 + lean + j(3), y - h * .74 + j(4))]
    d = (5 if lean < 0 else -5, 4)
    far = [(px - d[0], py - d[1]) for px, py in top]
    whole = [base[0], *top[::-1], base[1]]
    c.poly([(px + (px - x) * 3 / w, py + (2 if py > y else -2.4)) for px, py in [base[0], far[2], far[1], far[0], base[1]]], INK)
    c.poly([base[0], far[2], far[1], far[0], base[1]], STEEL)
    c.poly([*top[::-1], *far], WHITE)
    c.poly(whole, STEEL if lean > 6 else FROST)
    c.poly([base[0], top[2], top[1], (x + w * .1, y + 4)], FROST if lean > 6 else ICE)
    c.poly([(x - w * .5, y), (top[2][0] + 5, top[2][1] + 5), (top[2][0] + 10, top[2][1] + 4), (x - w * .2, y)], SNOW)


def horn(i):
    c = Canvas()
    wound(c, OY + 110, 258, 43, 34, 7.6, i == 4 or i == 1, (168, 66, -7, 0, 0)[i])
    c.ink(INK)
    return c


def hole(near, i):
    c, rng = Canvas(), random.Random(4 + near)
    s = (.62, 1.06, 1, .96, .9)[i]
    if not near:
        x, y = (XX - OX) / (74 * s), (YY - OY) / (31 * s)
        a, d = np.arctan2(y, x), np.hypot(x, y)
        edge = 1 + .1 * np.sin(a * 5 + 1) + .07 * np.sin(a * 9)
        for r, tone in ((1.12, INK), (1.06, SNOW), (.95, STEEL), (.86, DEEP), (.7, NIGHT)):
            c.put(d < edge * r, tone)
        ripple = np.abs((d * 4 - i * .4) % 1 - .5) < .1
        c.put(ripple & (d < edge * .84) & (np.sin(a * 3 + i) > .1), TEAL)
    n = 9 if not near else 8
    for k in sorted(range(n), key=lambda k: abs(k - (n - 1) / 2) * (1 if near else -1) * -1):
        u = (k / (n - 1) - .5) * 2
        a = (math.pi / 2) * u
        x = OX + math.sin(a) * 82 * s
        y = OY + (1 if near else -1) * math.cos(a) * 31 * s + (0 if near else 2)
        h = ((17 + 26 * abs(u) ** 1.5) if near else (46 - 12 * abs(u))) * rng.uniform(.8, 1.15) * (.6, 1.12, 1, .8, .6)[i]
        slab(c, x, y, rng.uniform(13, 18), h, u * 15, k + 20 * near)
    c.ink(INK)
    if i > 2:
        c.on &= shards((.3, .62)[i - 3], 22, 8)
        c.on, c.rgb = np.roll(c.on, 5 * (i - 2), 0), np.roll(c.rgb, 5 * (i - 2), 0)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(16)
    r = (54, 92, 106, 116, 124, 130, 134)[i]
    rows = [(k / 19 * math.tau + rng.uniform(-.1, .1), rng.uniform(.62, 1.0), 1 if k % 2 else -1) for k in range(19)]
    for share, tone in zip((1, .74, .42), (TIDE, SEA, WHITE) if i < 4 else (DEEP, TEAL, PALE)):
        for a, w, s in rows:
            start = r * (.1 if i < 2 else .5 + .055 * i)
            up = 1.16 if math.sin(a) < 0 else .82  # water goes up
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * w * up * (.4 + .6 * share) * (1 if i < 4 else .8), (24, 24, 18, 14, 10, 7, 4)[i] * share, 13 * s, (tone,))
        if share == 1:
            c.ink(INK)
    for k in range(10):  # floes among it
        a = k / 10 * math.tau + .3
        far, s = r * rng.uniform(.8, 1.16), (0, 11, 15, 13, 10, 7, 4)[i] * rng.uniform(.8, 1.2)
        if s:
            x, y, b = OX + math.cos(a) * far, OY + math.sin(a) * far * .86, rng.uniform(0, 6)
            pts = [(x + math.cos(b + q * math.tau / 5) * s, y + math.sin(b + q * math.tau / 5) * s * .7) for q in range(5)]
            c.poly([(px + (px - x) * 2 / s, py + (py - y) * 3 / s + 2) for px, py in pts], INK)
            c.poly([(px, py + 3) for px, py in pts], STEEL)
            c.poly(pts, SNOW)
            c.poly([pts[0], pts[1], (x, y)], ICE)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        c.put(d < r * (.54 + .13 * np.sin(a * 9 + i)), PALE)
        c.put(d < r * (.4 + .1 * np.sin(a * 9 + i)), WHITE)
    c.ink(INK)
    return c


def spike(i):
    c = Canvas()
    wound(c, OY, (60, 118, 110, 110, 110, 110)[i], (13, 20, 19, 19, 19, 19)[i], 9, 5.2, i == 0)
    for k, (u, h) in enumerate(((-1, 25), (1, 22), (-.45, 16), (.5, 18))):
        slab(c, OX + u * 24, OY + 3 + 5 * (1 - abs(u)), 9, h * (1.15 if i == 1 else 1), u * 8, 40 + k)
    c.ink(INK)
    if i > 2:
        c.on &= shards((.24, .5, .76)[i - 3], 18, 3)
        c.on, c.rgb = np.roll(c.on, 6 * (i - 2), 0), np.roll(c.rgb, 6 * (i - 2), 0)
        c.ink(INK)
    return c


def floe(i):
    c, a = Canvas(), i * .8 + .2
    flat = (.9, .5, .3, .62)[i]
    pts = [(OX + math.cos(a + q * math.tau / 5) * r, OY + math.sin(a + q * math.tau / 5) * r * flat) for q, r in enumerate((16, 13, 17, 12, 15))]
    c.poly([(x, y + 5) for x, y in pts], STEEL)
    c.poly([(x, y + 2) for x, y in pts], FROST)
    c.poly(pts, SNOW)
    c.poly([pts[0], pts[1], (OX, OY)], ICE)
    c.poly([pts[2], pts[3], (OX, OY)], WHITE)
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (7, 5.6, 4.2, 2.8)[i]
    for share, tone in ((1, TIDE), (.72, SEA), (.4, WHITE)):
        k = np.clip((YY - OY + r * 1.6) / (r * 2.2), 0, 1)
        c.put((np.abs(XX - OX) < r * share * k ** .8) & (YY < OY + r * .6) & (YY > OY - r * 1.6 * share) | (np.hypot(XX - OX, YY - OY - r * .3) < r * share), tone)
    c.ink(INK)
    return c


def main():
    counts = {'sheet': (sheet, 9), 'plate': (plate, 5), 'horn': (horn, 5), 'burst': (burst, 7), 'spike': (spike, 6), 'floe': (floe, 4), 'drop': (drop, 4)}
    bake('under-ice', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'hole-b': [(hole, False, i) for i in range(5)], 'hole-f': [(hole, True, i) for i in range(5)], **{f'shade-{way}': [(shade, way, i) for i in range(3)] for way in WAYS}})


if __name__ == '__main__':
    main()
