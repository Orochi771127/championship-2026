"""Bakes the horn and the thunder of the thunder-horn beetle's special (GR22, move 97) into the pixel part pack `horn-rod`.

    python scripts/vfx/specials/bake_horn_rod.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  horn              the beetle's golden horn as high as a tower in a foot of navy plates, pivot = its foot, bent to the right:
                    comes up (4), stands (1), full of thunder (3), throws it: bows over (2), goes to pieces (5); 15
  bolt-A            a piece of thunder 64 long, pivot in its middle, for every 15 degrees from straight up (-90) to straight
                    down (90): thick (2), thin (1); 3 each
  strike            thunder that breaks out of the foe on all sides, thick (6)
  floor             thunder that runs away over the floor (6)
  spark, chip       sparks, and splinters of navy and gold (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, near_line, rgb

INK, NIGHT, NAVY, ROYAL, AZURE = rgb('10121f', '16225a', '1f38a0', '3a62dc', '86b4ff')
UMBER, BRONZE, GOLD, SUN, CREAM = rgb('5e3a10', 'a8691a', 'eeb02e', 'ffd964', 'fff6cf')
DEEP, VOLT, WHITE = rgb('2348d8', 'ffc832', 'ffffff')
TALL = 186


def horn_path(bow, n=34):
    """The middle line of the horn: a little back at first, then over to the front; `bow` bends all of it forwards."""
    pts = []
    for k in range(n + 1):
        t = k / n
        x, y = -20 * math.sin(math.pi * t * 0.9) + 62 * t ** 2.6, -26 - (TALL - 26) * t
        a = bow * t ** 1.1
        pts.append((OX - 10 + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a), 24 * (1 - t) ** 0.72 + 3.2))
    return pts


def horn(i):
    c = Canvas()
    up, lit, bow = (0.26, 0.58, 0.88, 1)[min(i, 3)], 5 <= i < 10, (0, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.4, 0.1, 0.1, 0.1, 0.1, 0.1)[i]
    pts = horn_path(bow)
    n = len(pts) - 1
    for share, ox, oy, tone in ((1, 0, 0, UMBER), (0.9, -0.05, 0, BRONZE), (0.72, -0.18, 0, GOLD), (0.4, -0.34, 0, SUN), (0.13, -0.5, 0, CREAM)):
        for k in range(n):
            (x, y, w), (x1, y1, w1) = pts[k], pts[k + 1]
            if share < 0.2 and k > n - 5:
                continue
            near_line(c, x + w * ox, y, x1 + w1 * ox, y1, max(0.8, w * share), tone)
    for k, tone in ((9, NAVY), (15, NAVY), (21, NAVY)):  # rings of navy, let into the gold
        (x, y, w), (x1, y1, _) = pts[k], pts[k + 1]
        a = math.atan2(y1 - y, x1 - x)
        u, v = (XX - x) * math.cos(a) + (YY - y) * math.sin(a), -(XX - x) * math.sin(a) + (YY - y) * math.cos(a)
        arc = u - 0.012 * v * v + 3
        c.put((np.abs(arc) < 6.4) & (np.abs(v) < w), UMBER)
        c.put((np.abs(arc) < 4.6) & (np.abs(v) < w - 1), AZURE if lit else tone)
        c.put((np.abs(arc) < 4.6) & (v < -w * 0.1) & (v > -w * 0.7), WHITE if lit else ROYAL)
    if up < 1:
        moved = round(TALL * (1 - up))
        c.on, c.rgb = np.roll(c.on, moved, 0), np.roll(c.rgb, moved, 0)
        c.on[:moved] = False
        c.on &= YY < OY - 6
    # The foot: three plates of navy with golden rims, one over the other, and the beetle's sun on the front.
    rise = min(1, up + 0.3)
    for half, top, low, k in ((58, -22, 12, 0), (46, -42, -8, 1), (33, -58, -26, 2)):
        x, y = (XX - OX) / half, YY - OY
        roof, sill = top * rise + 16 * x * x * rise, low * min(1, rise + 0.2) - 9 * x * x
        on = (np.abs(x) < 1) & (y > roof) & (y < sill)
        c.put(on, UMBER)
        c.put(on & (y < sill - 2) & (np.abs(x) < 0.97), GOLD)
        c.put(on & (y < sill - 2) & (x > -0.8) & (x < -0.3), SUN)
        c.put(on & (y < sill - 7) & (np.abs(x) < 0.93) & (y > roof + 2), NAVY)
        c.put(on & (y < sill - 7) & (x > 0.45) & (x < 0.93) & (y > roof + 2), NIGHT)
        c.put(on & (y < sill - 9) & (x < -0.2) & (x > -0.82) & (y > roof + 4) & (y < roof + 11), ROYAL)
    if i > 1:
        x, y = XX - OX, YY - OY + 8
        r, a = np.hypot(x, y), np.arctan2(y, x)
        c.put(r < 13 + 3.4 * np.cos(a * 8), GOLD)
        c.put(r < 8.4, NIGHT)
        c.put(r < 5, WHITE if lit else SUN)
    if lit:  # thunder winds up the horn
        rng = random.Random(i)
        line = [(pts[k][0] + (pts[k][2] + 5) * (1 if q % 2 else -1) * rng.uniform(0.5, 1.05), pts[k][1]) for q, k in enumerate(range(3, n + 1, 3))] + [pts[n][:2]]
        for w, tone in ((4.4, DEEP), (2.6, VOLT), (1, WHITE)):
            for q in range(len(line) - 1):
                near_line(c, *line[q], *line[q + 1], w, tone)
        x, y, _ = pts[n]
        for k in range(8):  # a crown of thunder on the tip
            a = k * math.pi / 4 + i * 0.5
            r = 24 if (k + i) % 2 else 14
            for w, tone in ((4, DEEP), (2.4, VOLT), (1, WHITE)):
                near_line(c, x, y, x + math.cos(a) * r, y + math.sin(a) * r, w, tone)
    if i > 9:
        c.on &= shards((i - 9) * 0.165, 24, 6)
    c.ink(INK)
    return c


def bolt(angle, i):
    """Its ends lie on the line, so that one piece runs into the next; the pieces differ in how they break."""
    c, a, w = Canvas(), math.radians(angle), (9.5, 9.5, 3.4)[i]
    ux, uy = math.cos(a), math.sin(a)
    bends = ((-32, 0), (-10, 14), (3, -12), (32, 0)) if i % 2 == 0 else ((-32, 0), (-7, -13), (8, 13), (32, 0))
    pts = [(OX + u * ux - v * uy, OY + u * uy + v * ux) for u, v in bends]
    twig = [((pts[1], 15, 1), (pts[2], 13, -1)), ((pts[2], 15, 1), (pts[1], 12, -1)), ()][i]
    for share, tone in ((1.45, NAVY), (1.22, DEEP), (0.92, VOLT), (0.62, SUN), (0.34, WHITE)):
        for k in range(3):
            near_line(c, *pts[k], *pts[k + 1], max(0.7, w * share * (0.84 if k == 1 else 1)), tone)
        for (x, y), long, s in twig:  # it throws off twigs to the front
            x1, y1 = x + ux * long - uy * s * long, y + uy * long + ux * s * long
            near_line(c, x, y, x1, y1, w * share * 0.42, tone)
            near_line(c, x1, y1, x1 + ux * 13 + uy * s * 3, y1 + uy * 13 - ux * s * 3, w * share * 0.26, tone)
    return c


def arms(c, seed, count, r0, r1, w, flat=1.0, fork=True):
    rng, lines = random.Random(seed), []
    for k in range(count):
        a = k / count * math.tau + rng.uniform(-0.16, 0.16)
        long = (r1 - r0) * rng.choice((0.72, 0.9, 1.05))
        pts = []
        for q in range(6):
            r, b = r0 + long * q / 5, rng.uniform(6, 13) * (1 if q % 2 else -1) * (0.4 if q in (0, 5) else 1)
            pts.append((OX + math.cos(a) * r - math.sin(a) * b, OY + (math.sin(a) * r + math.cos(a) * b) * flat))
        lines.append((pts, 1))
        if fork:
            x, y = pts[3]
            b = a + rng.choice((-0.7, 0.7))
            lines.append(([(x, y), (x + math.cos(b) * 17, y + math.sin(b) * 17 * flat), (x + math.cos(b + 0.5) * 32, y + math.sin(b + 0.5) * 32 * flat)], 0.55))
    for share, tone in ((1.5, NAVY), (1.25, DEEP), (0.92, VOLT), (0.6, SUN), (0.32, WHITE)):
        for pts, thick in lines:
            for q in range(len(pts) - 1):
                near_line(c, *pts[q], *pts[q + 1], max(0.6, w * share * thick * (1 - 0.13 * q)), tone)


def strike(i):
    c = Canvas()
    if i < 2:
        r = (62, 84)[i]
        arms(c, 5 + i, 9, 12, (92, 118)[i], (9, 9.5)[i])
        a = np.arctan2(YY - OY, XX - OX)
        k = np.mod(a / math.tau * 11 + 0.3 * i, 1)
        star = 0.5 + 0.5 * np.where(k < 0.6, k / 0.6, (1 - k) / 0.4) ** 1.8  # every point leans one way
        for share, tone in ((1, NAVY), (0.94, DEEP), (0.84, VOLT), (0.68, SUN), (0.5, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / 0.94) < r * share * star, tone)
    else:
        arms(c, 5 + i, 9, (50, 58, 72, 88)[i - 2], (124, 130, 134, 136)[i - 2], (7.6, 6, 3.8, 1.8)[i - 2], fork=i < 5)
    return c


def floor(i):
    c = Canvas()
    arms(c, 40 + i, 8, (10, 20, 34, 52, 72, 92)[i], (72, 112, 134, 144, 150, 152)[i], (6.4, 6.6, 5.4, 4, 2.6, 1.3)[i], 0.42, fork=i < 4)
    return c


def spark(i):
    c, r = Canvas(), (8, 11, 7, 4)[i]
    d = np.sqrt(np.abs(XX - OX) / r) + np.sqrt(np.abs(YY - OY) / r)
    for share, tone in ((1, VOLT), (0.62, SUN), (0.3, WHITE)):
        c.put(d < math.sqrt(share), tone)
    c.ink(NAVY)
    return c


def chip(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    dark, light = (BRONZE, SUN) if i % 2 else (NAVY, ROYAL)
    c.poly([p(-10, -3), p(2, -7), p(11, 1), p(1, 7), p(-7, 5)], dark)
    c.poly([p(-9, -3), p(2, -6), p(7, -1), p(-3, 1)], light)
    c.ink(INK)
    return c


def main():
    clips = {'horn': [(horn, i) for i in range(15)]}
    clips.update({f'bolt-{a}': [(bolt, a, i) for i in range(3)] for a in ANGLES})
    for name, maker, n in (('strike', strike, 6), ('floor', floor, 6), ('spark', spark, 4), ('chip', chip, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    for bow in (0, 0.3, 0.4):  # where the tip is: the show throws from there
        print('tip', bow, [round(v) for v in (horn_path(bow)[-1][0] - OX, horn_path(bow)[-1][1] - OY)])
    bake('horn-rod', clips)


if __name__ == '__main__':
    main()
