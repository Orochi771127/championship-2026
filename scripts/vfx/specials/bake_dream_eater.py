"""Bakes the dream and its eater of the sleep-cloud tapir's special (GR25, move 105) into the pixel part pack `dream-eater`.

    python scripts/vfx/specials/bake_dream_eater.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  dream             a bubble of cloud with a piece of sky in it: grows (3), day (2), dusk (2), night (2); 9
  sheep             the little cloud sheep in it: hops (4), darkens (2), a shadow with burning eyes (2); 8
  tapir             the head of a tapir of night cloud and stars: comes out of the dark (3), opens its mouth (2), half shut (1),
                    shut (2), goes to pieces (4); 12
  gulp              the blow: night and stars that fly apart, hollow (7)
  fluff, star       wool of cloud, golden stars (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb

INK, NIGHT, INDIGO, DUSKY, VIOLET, LILAC = rgb('0e0c22', '1b1840', '2c2a68', '454392', '6f6cc4', 'aaa8ee')
SHADE, BLUISH, MILK, WHITE = rgb('8c9ade', 'b4c2fa', 'e6eaff', 'fffdf8')
SKY, AZURE, ROSE = rgb('78c4fa', '4a86ec', 'f49cb0')
BRONZE, GOLD, HONEY, SHINE = rgb('9a6220', 'dca03a', 'fbd066', 'fff4bc')
RED, EMBER = rgb('e23a4e', 'ffb060')


def stamp(c, s, ink=INK):
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def billows(c, puffs, tones, steps=((1, 0, 0), (0.86, -0.05, -0.1), (0.62, -0.16, -0.27), (0.34, -0.27, -0.45))):
    """Cloud: the same balls again and again, each time less of them, higher and more to the left: one lit body."""
    for (share, dx, dy), tone in zip(steps, tones):
        for x, y, r in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),))


def star(c, x, y, r, tone, core=None):
    for k in range(4):
        a = k * math.pi / 2
        c.poly([(x + math.cos(a) * r, y + math.sin(a) * r), (x + math.cos(a + 0.8) * r * 0.3, y + math.sin(a + 0.8) * r * 0.3), (x + math.cos(a - 0.8) * r * 0.3, y + math.sin(a - 0.8) * r * 0.3)], tone)
    c.dot(x, y, r, lambda X, Y: np.abs(X - x) + np.abs(Y - y) < r * 0.42, tone if core is None else core)


def dream(i):
    c, rng = Canvas(), random.Random(5)
    g = (0.34, 0.64, 0.9)[i] if i < 3 else 1 + 0.015 * (i % 2)
    late = 0 if i < 5 else 1 if i < 7 else 2
    rx, ry = 106 * g, 80 * g
    rim = []
    for k in range(17):
        a = k / 17 * math.tau + 0.1
        r = (22 if k % 2 else 28) * g * rng.uniform(0.9, 1.1) * (1 + 0.05 * math.sin(i * 3 + k * 2))
        rim.append((OX + math.cos(a) * rx, OY + math.sin(a) * ry, r))
    tones = ((SHADE, BLUISH, MILK, WHITE), (VIOLET, LILAC, BLUISH, MILK), (INDIGO, DUSKY, VIOLET, LILAC))[late]
    s = Canvas()
    billows(s, rim, tones)
    stamp(c, s)
    # The sky in it: bands, hills of cloud below, sun or moon.
    q = np.hypot((XX - OX) / (rx * 0.94), (YY - OY) / (ry * 0.94))
    edge = 1 + 0.035 * np.sin(np.arctan2(YY - OY, XX - OX) * 11)
    hole = q < edge
    c.put(q < edge + 0.03, INK)
    bands = ((AZURE, SKY, (178, 226, 255), (232, 246, 255)), (INDIGO, VIOLET, (196, 132, 210), (255, 186, 160)), (INK, NIGHT, INDIGO, DUSKY))[late]
    h = (YY - OY) / ry + 0.05 * np.sin(XX * 0.06)
    for cut, tone in zip((-9, -0.42, 0.02, 0.4), bands):
        c.put(hole & (h > cut), tone)
    mx, my, mr = OX + 52 * g, OY - 38 * g, 17 * g
    c.put(hole & (np.hypot(XX - mx, YY - my) < mr), GOLD)
    c.put(hole & (np.hypot(XX - mx + 1, YY - my + 1.5) < mr * 0.84), HONEY if late < 2 else SHINE)
    if late:  # it wanes to a crescent
        c.put(hole & (np.hypot(XX - mx - (9 if late == 1 else 7) * g, YY - my + 5 * g) < mr * 0.86), bands[0])
    if late == 2 or late == 1:
        for k in range(12 if late == 2 else 5):
            x, y = OX + rng.uniform(-0.75, 0.75) * rx, OY + rng.uniform(-0.75, 0.1) * ry
            if math.hypot(x - mx, y - my) > 26 * g:
                star(c, x, y, rng.choice((3, 4.5, 6)) if (k + i) % 3 else 3, SHINE if k % 2 else MILK)
    floor = Canvas()
    billows(floor, [(OX + u * rx, OY + (0.74 + 0.1 * abs(u) + 0.08 * math.sin(u * 9)) * ry, (17 + 6 * math.sin(u * 7)) * g) for u in np.linspace(-0.8, 0.8, 9)], ((BLUISH, MILK, WHITE, WHITE), (VIOLET, LILAC, MILK, MILK), (NIGHT, INDIGO, DUSKY, VIOLET))[late])
    at = floor.on & hole
    c.rgb[at] = floor.rgb[at]
    c.put(hole & (q > edge - 0.035), (WHITE, LILAC, VIOLET)[late])
    if i < 3:  # smaller bubbles that lead up to it
        for x, y, r in ((-60, 116, 13), (-86, 142, 8)):
            s = Canvas()
            billows(s, [(OX + x * g, OY + y * g, r)], tones)
            stamp(c, s)
    c.ink(INK)
    return c


def sheep(i):
    c = Canvas()
    dark = 0 if i < 4 else 1 if i < 6 else 2
    leap = (0, 1, 1, 0)[i % 4] if i < 4 else 0
    up = (0, -9, -12, -3)[i] if i < 4 else 0
    wool = ((SHADE, BLUISH, MILK, WHITE), (DUSKY, VIOLET, LILAC, BLUISH), (INK, NIGHT, INDIGO, DUSKY))[dark]
    skin, foot = ((ROSE, INDIGO), (DUSKY, NIGHT), (INK, INK))[dark]
    ink = INK if dark < 2 else VIOLET
    for k, x in enumerate((-15, -7, 9, 17)):
        s = Canvas()
        reach = (7 if x > 0 else -7) * leap
        near_line(s, OX + x, OY + 10 + up, OX + x + reach, OY + 24 + up - 3 * leap, 3.2, foot)
        stamp(c, s, ink)
    s = Canvas()
    billows(s, [(OX + x, OY + y + up, r) for x, y, r in ((-20, 4, 11), (-13, -8, 12), (0, -12, 13), (12, -7, 12), (17, 4, 11), (4, 8, 13), (-9, 9, 12), (0, 0, 15), (-29, -2, 6))], wool)
    stamp(c, s, ink)
    s = Canvas()
    disc(s, OX + 24, OY - 11 + up, 10, ((1, (222, 206, 216) if dark == 0 else foot), (0.8, (250, 236, 232) if dark == 0 else skin)), 1.05)
    near_line(s, OX + 13, OY - 12 + up, OX + 8, OY - 7 + up, 3.2, skin)
    stamp(c, s, ink)
    s = Canvas()
    billows(s, [(OX + 19, OY - 21 + up, 6), (OX + 26, OY - 21 + up, 5)], wool)
    stamp(c, s, ink)
    if dark == 2:
        for x in (22, 29):
            c.poly([(OX + x - 3, OY - 14), (OX + x + 3, OY - 11.5), (OX + x + 1, OY - 8.6), (OX + x - 3, OY - 9.6)], RED if i % 2 else EMBER)
        for x in (-22, -8, 6, 18):  # it runs and drips
            near_line(c, OX + x, OY + 12, OX + x + 2, OY + 26 + (x * i) % 9, 2.4, INK)
    else:
        for x in (22, 29):
            c.dot(OX + x, OY - 11 + up, 3, lambda X, Y: np.hypot(X - OX - x, (Y - OY + 11 - up) * 0.7) < 1.9, INK)
    if dark == 0:
        star(c, OX - 1, OY - 1 + up, 5, HONEY, SHINE)
    c.ink(ink)
    return c


def along(points, n=40):
    """A soft line through (x, y, r) points."""
    p = np.array([points[0], *points, points[-1]], float)
    out = []
    for k in range(len(points) - 1):
        a, b, c_, d = p[k], p[k + 1], p[k + 2], p[k + 3]
        for t in np.linspace(0, 1, n // (len(points) - 1), endpoint=False):
            out.append(0.5 * (2 * b + (c_ - a) * t + (2 * a - 5 * b + 4 * c_ - d) * t * t + (3 * b - a - 3 * c_ + d) * t ** 3))
    return [tuple(q) for q in (*out, p[-1])]


COAT = (NIGHT, INDIGO, DUSKY, VIOLET)
LIT = ((1, 0, 0), (0.88, -0.06, -0.12), (0.62, -0.2, -0.32), (0.26, -0.36, -0.6))


def tapir(i):
    """Its head from the side, the mouth to the right round the middle of the picture; behind it the neck runs out in cloud."""
    c = Canvas()
    gape = (0.35, 0.6, 0.85, 1, 0.94, 0.42, 0, 0.05)[i] if i < 8 else 0.12
    up = lambda v: OY + v[0] + (v[1] - v[0]) * gape
    # Shut, then open: the height of every point of the two jaws.
    roof = [(-150, up((-16, -52)), 56), (-112, up((-34, -88)), 62), (-66, up((-34, -116)), 55), (-14, up((-24, -124)), 47), (38, up((-14, -118)), 42), (84, up((0, -98)), 36), (120, up((20, -66)), 29), (136, up((46, -34)), 23)]
    chin = [(-156, up((38, 62)), 52), (-116, up((44, 94)), 46), (-66, up((40, 122)), 37), (-10, up((34, 130)), 31), (44, up((30, 122)), 27), (88, up((28, 102)), 21), (106, up((26, 88)), 15)]
    roof, chin = ([(OX + x + 20, y, r) for x, y, r in along(row)] for row in (roof, chin))
    rng = random.Random(8)
    neck = [(OX - 150 + rng.uniform(-34, 50), OY + rng.uniform(-100, 120), rng.uniform(22, 36)) for _ in range(22)]
    # The hollow of the mouth, only at the back: what is before it stays seen.
    back = Canvas()
    billows(back, neck, (NIGHT, NIGHT, INDIGO, DUSKY), LIT)
    if gape > 0.3:
        q = np.hypot((XX - OX + 74) / 78, (YY - OY - 4) / (100 * gape + 12))
        back.put(q < 1, INK)
        tongue_ = along([(-126, OY + 58 * gape + 20, 20), (-70, OY + 74 * gape + 18, 20), (-20, OY + 92 * gape + 10, 15), (16, OY + 88 * gape + 8, 9)])
        for share, d, tone in ((1, 0, (112, 38, 84)), (0.8, -3, (176, 62, 112)), (0.36, -7, ROSE)):
            for x, y, r in tongue_:
                disc(back, OX + x, y + d, r * share, ((1, tone),))
    stamp(c, back)
    for row, jaw in ((chin, 1), (roof, 0)):
        s = Canvas()
        # Blunt teeth of moonlight.
        if gape > 0.15:
            for k in range(6 if not jaw else 5):
                x, y, r = row[int((0.36 + 0.095 * k) * len(row))]
                d = -1 if jaw else 1
                t = Canvas()
                y += d * r * 0.86
                t.poly([(x - 10, y - d * 6), (x - 8, y + d * 11), (x, y + d * 15), (x + 8, y + d * 11), (x + 10, y - d * 6)], BLUISH)
                t.poly([(x - 8, y - d * 6), (x - 6, y + d * 9), (x - 1, y + d * 12), (x + 1, y - d * 6)], WHITE)
                stamp(c, t)
        billows(s, row, COAT, LIT)
        if not jaw:  # the cheek, over the joint of both
            billows(s, [(OX - 122, up((8, 16)), 58), (OX - 96, up((20, 22)), 40), (OX - 110, up((0, -26)), 54)], COAT, LIT)
        if not jaw:  # the pale lip and the end of the trunk
            for x, y, r in row[int(len(row) * 0.8):]:
                disc(s, x + r * 0.24, y + r * 0.3, r * 0.66, ((1, VIOLET),))
            x, y, r = row[-1]
            disc(s, x + 2, y + 5, r * 0.8, ((1, ROSE), (0.6, (112, 38, 84))), 0.7)
        stamp(c, s)
    # A ruff of cloud, in locks like its master's wool.
    s = Canvas()
    locks = []
    for k in range(9):
        t = k / 8
        y = OY + (-128 + 262 * t) * (0.62 + 0.38 * gape)
        x = OX - 152 + 16 * math.sin(t * math.pi) + 8 * (k % 2)
        locks += [(x, y, 25 + 4 * (k % 2)), (x + 22, y + 9, 13)]
    billows(s, locks, (INDIGO, DUSKY, VIOLET, LILAC))
    for x, y, r in locks[::4]:  # curls
        for q in range(16):
            v = q / 15 * 5.2
            disc(s, x - 2 + math.cos(v) * (2 + v * 1.9), y + math.sin(v) * (2 + v * 1.9), 1.6, ((1, INDIGO),))
    stamp(c, s)
    # Stars in its coat.
    rng = random.Random(3)
    coat = c.on & np.isin(c.rgb[..., 2], (0x40, 0x68, 0x92))
    for k in range(46):
        x, y = rng.uniform(OX - 176, OX + 150), rng.uniform(OY - 176, OY + 170)
        if 8 < x < W_ and 8 < y < H_ and coat[int(y), int(x)] and coat[int(y) - 5, int(x) - 5] and coat[int(y) + 5, int(x) + 5]:
            star(c, x, y, rng.choice((3, 3, 4.5, 7)), SHINE if k % 3 else LILAC, WHITE)
    # Ears, the golden crescent on its brow, the eye.
    lift = roof[int(len(roof) * 0.24)][1] - OY
    bx, by = OX - 96, OY + lift - 44
    for x, y, a, long in ((bx - 22, by + 6, -2.1, 46), (bx + 18, by - 2, -1.6, 50)):
        for share, tone in ((1, NIGHT), (0.8, DUSKY), (0.5, ROSE if x > bx else VIOLET)):
            s = Canvas() if share == 1 else s
            for k in range(14):
                t = k / 13
                disc(s, x + math.cos(a) * long * t * (0.5 + 0.5 * share), y + math.sin(a) * long * t * (0.5 + 0.5 * share), 15 * share * math.sin((0.25 + 0.72 * t) * math.pi) ** 0.8 + 1, ((1, tone),))
        stamp(c, s)
    s, mx, my = Canvas(), bx + 66, by + 10
    moon = (np.hypot(XX - mx, YY - my) < 19) & (np.hypot(XX - mx - 8, YY - my + 7) > 15)
    s.put(moon, BRONZE)
    s.put(moon & (np.hypot(XX - mx + 1, YY - my + 1) < 17.4), HONEY)
    s.put(moon & (XX + YY < mx + my - 12), SHINE)
    stamp(c, s)
    ex, ey = bx + 44, by + 50
    s = Canvas()
    if i < 5:
        for tone, pts in ((GOLD, ((-27, -17), (6, -10), (27, 7), (6, 17), (-18, 10))), (SHINE, ((-20, -11), (6, -6), (19, 6), (5, 12), (-14, 6))), (INK, ((-3, -8), (6, -6), (6, 12), (-2, 9))), (WHITE, ((-2, -6), (2, -5), (2, 0), (-2, -1)))):
            s.poly([(ex + x, ey + y) for x, y in pts], tone)
    else:  # it enjoys it
        for k in range(20):
            a = math.pi * (1.08 + 0.84 * k / 19)
            disc(s, ex + math.cos(a) * 17, ey + 8 + math.sin(a) * 13, 3, ((1, SHINE),))
    stamp(c, s)
    if i < 3:  # only as much of it as has come out of the dark
        c.on &= shards((0.72, 0.46, 0.2)[i], 34, 6) | (np.hypot(XX - ex, YY - ey) < 24)
    if i > 7:
        c.on &= shards((i - 7) * 0.22, 30, 9)
    c.on[:, :2] = c.on[:, -2:] = c.on[:2] = c.on[-2:] = False
    c.ink(INK)
    return c


W_, H_ = 430, 430


def gulp(i):
    c, rng = Canvas(), random.Random(12)
    r = (56, 88, 92, 101, 109, 115, 120)[i]
    if i < 2:
        for share, tone in ((1.1, INDIGO), (0.96, VIOLET), (0.78, LILAC), (0.58, SHINE), (0.4, WHITE)):
            c.poly([(OX + math.cos(k / 24 * math.tau) * r * share * ((1.2 if k % 4 else 1.45) if k % 2 == 0 else 0.7), OY + math.sin(k / 24 * math.tau) * r * share * ((1.2 if k % 4 else 1.45) if k % 2 == 0 else 0.7) * 0.9) for k in range(24)], tone)
        c.ink(INK)
        return c
    fat = (0, 0, 27, 29, 25, 17, 9)[i]
    puffs = []
    for k in range(26):
        a = k / 26 * math.tau + rng.uniform(-0.1, 0.1)
        far = r * (0.86 if k % 3 == 0 else rng.choice((0.78, 0.88, 1.04)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.84, fat * (rng.uniform(0.86, 1.2) if k % 3 == 0 else rng.uniform(0.44, 0.76))))
    billows(c, puffs, (INDIGO, DUSKY, VIOLET, LILAC) if i < 5 else (NIGHT, INDIGO, DUSKY, VIOLET))
    c.ink(INK)
    for k in range(10):
        a = k / 10 * math.tau + 0.2
        star(c, OX + math.cos(a) * r * 1.02, OY + math.sin(a) * r * 0.86, (0, 0, 13, 15, 13, 10, 6)[i] * (1 if k % 2 else 0.7), HONEY, WHITE)
    c.ink(INK)
    return c


def fluff(i):
    c, r = Canvas(), (10, 9, 7, 4.6)[i]
    billows(c, [(OX - r, OY + 2, r * 0.8), (OX + r * 0.9, OY + 1, r * 0.86), (OX, OY - r * 0.5, r)], (SHADE, BLUISH, MILK, WHITE))
    c.ink(INK)
    return c


def star4(i):
    c, r = Canvas(), (17, 13, 9, 5.5)[i]
    star(c, OX, OY, r, GOLD)
    star(c, OX, OY, r * 0.8, HONEY, WHITE)
    c.ink(INK)
    return c


def main():
    bake('dream-eater', {name: [(maker, i) for i in range(n)] for name, maker, n in (('dream', dream, 9), ('sheep', sheep, 8), ('tapir', tapir, 12), ('gulp', gulp, 7), ('fluff', fluff, 4), ('star', star4, 4))})


if __name__ == '__main__':
    main()
