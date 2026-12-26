"""Bakes the cage of ribs of the bone dragon's special (AW14, move 350) into the pixel part pack `rib-cage`.

    python scripts/vfx/specials/bake_rib_cage.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  fog               black fog on the floor: spreads (3), drifts (3), thins out (4); 10
  ribs              one pair of giant ribs, left and right of the foe, the floor is 100 below the pivot: comes up (3), stands open (2),
                    closes over it (2), shut (1), lit by the fire (2), to pieces (4); 14
  skull             the skull of a dragon from the front: jaws shut (1), opens (1), fire gathers in its throat (2), breathes (2), burnt
                    out (1), to pieces (4); 11
  breath            fire from its jaws straight down, the pivot is the mouth: starts (2), full (2), breaks off (2); 6
  burst             the blow: teal and black fire with bones in it, hollow (7)
  bone, flame, ember   what flies (4, 5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NIGHT, COAL, DUSK, SLATE, ASH = rgb('0c0a12', '1a1622', '2c2636', '433b50', '625870', '8c8298')
SEPIA, UMBER, TAN, BONE, IVORY, WHITE = rgb('54403c', '8c7062', 'c4a488', 'ecd2ae', 'fff0d6', 'ffffff')
DEEP, SEA, TEAL, CYAN, ICE = rgb('06343e', '0a6474', '10a2b4', '1ee4f8', 'b0fbff')
BONES, LITBONES, HORN = (SEPIA, UMBER, TAN, BONE, IVORY), (SEA, TAN, BONE, IVORY, WHITE), (NIGHT, COAL, DUSK, SLATE, ASH)


def curve(points, n=8):
    p, out = [points[0], *points, points[-1]], []
    for a, b, d, e in zip(p, p[1:], p[2:], p[3:]):
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * t ** 3) for m in (0, 1)))
    return out + [points[-1]]


def limb(c, pts, width, tones, lit=(-.6, -.8)):
    """A round bone along the points, `width(k)` thick, lit from the upper left."""
    s, rows = Canvas(), []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / 2))
        rows += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n)]
    rows.append(pts[-1])
    for share, off, tone in ((1, 0, tones[0]), (.86, .1, tones[1]), (.66, .24, tones[2]), (.42, .38, tones[3]), (.18, .52, tones[4])):
        for k, (x, y) in enumerate(rows):
            r = width(k / len(rows))
            a, b, q = x + lit[0] * r * off, y + lit[1] * r * off, max(.7, r * share)
            s.dot(a, b, q, lambda X, Y: np.hypot(X - a, Y - b) < q, tone)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


def banks(c, rx, ry, seed, turn, thin, y=0):
    """Fog in flat banks: black, with a cold light on the upper edge of some."""
    def field(X, Y):
        u, v = (X - OX) / 27, (Y - OY - y) / 9
        u = u + .9 * np.sin(v * .7 + seed + turn) + .4 * np.sin(v * 1.7 - turn)
        waves = np.sin(u * 1.1 + turn + seed) * np.cos(v * .9 - .5 * u + seed) + .6 * np.sin(u * 2.1 - v * .8 + 2 * turn) + .34 * np.cos(u * 3.7 + v * 2.1 + seed)
        return waves * .36 + .78 - 1.3 * np.hypot((X - OX) / rx, (Y - OY - y) / ry) ** 2.2 - thin
    f, above, high = field(XX, YY), field(XX, YY - 3), field(XX, YY - 7)
    c.put(f > 0, COAL)
    c.ink(INK)
    c.put(f > .3, NIGHT)
    c.put((f > 0) & (above < 0), DUSK)
    c.put((f > .3) & (above < .3), SEA)
    c.put((f > .62) & (high < .66), DUSK)
    c.put((f > .62) & (above < .62), TEAL)
    c.put((f > .95) & (above < .95), CYAN)


def fog(i):
    c = Canvas()
    grow, thin = (.42, .7, .92, 1, 1, 1, 1.03, 1.07, 1.1, 1.13)[i], (.1, .03, 0, 0, 0, 0, .2, .42, .64, .86)[i]
    banks(c, 192 * grow, 66 * grow, 2.2, i * .42, thin)
    return c


def ribs(i):
    c = Canvas()
    reach, shut = (.36, .72, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)[i], (-.1, -.06, 0, 0, .05, .4, .8, 1, 1, 1, 1, 1, 1, 1)[i]
    tones = LITBONES if i in (8, 9) else BONES
    foot = OY + 100
    wide, closed = ((100, 8), (134, -52), (150, -122), (142, -188), (116, -238)), ((98, 8), (126, -54), (128, -116), (102, -170), (50, -198))
    for side in (1, -1):
        pts = curve([(OX + side * (a[0] + (b[0] - a[0]) * shut), foot + a[1] + (b[1] - a[1]) * shut) for a, b in zip(wide, closed)])
        pts = pts[:max(4, int(len(pts) * reach))]
        limb(c, pts, lambda k: (14.5 - 3 * math.sin(k * math.pi)) * (1 - k ** 3) * (1 if reach == 1 else .9) + 1.6, tones)
        for n, at in enumerate((.2, .46, .7)):  # knots and old cracks in the bone
            if at > reach:
                continue
            m = min(len(pts) - 3, int(at / reach * len(pts)))
            (x, y), (x1, y1) = pts[m], pts[m + 2]
            d = math.hypot(x1 - x, y1 - y) or 1
            nx, ny = -(y1 - y) / d, (x1 - x) / d
            tone = CYAN if i in (8, 9) else UMBER
            near_line(c, x - nx * 8, y - ny * 8, x + nx * 2, y + ny * 2 + 3, 1.1, tone)
            near_line(c, x + nx * 2, y + ny * 2 + 3, x + nx * 7, y + ny * 7 - 3, .9, tone)
    c.on &= YY < foot + 9
    for side in (-1, 1):  # torn floor where it stands
        for k in range(6):
            u = (k / 5 - .5) * 2
            x, y, up = OX + side * 99 + u * 25, foot + 14 - 4 * u * u, (9, 17, 12)[k % 3]
            c.poly([(x - 7, y), (x + u * 5, y - up), (x + 7, y)], DUSK if k % 2 else COAL)
            c.poly([(x - 7, y), (x + u * 5, y - up), (x - 1, y)], SLATE)
    c.ink(INK)
    if i > 9:
        c.on &= shards((i - 9) * .2, 22, 3)
        c.ink(INK)
    return c


def both(c, points, left, right):
    """A shape and its mirror picture; the left one lies in the light."""
    c.poly([(OX - x, OY + y) for x, y in points], left)
    c.poly([(OX + x, OY + y) for x, y in points], right)


def skull(i):
    c = Canvas()
    o, hot = (0, 22, 34, 40, 52, 48, 40, 40, 40, 40, 40)[i], (0, 0, 1, 2, 3, 3, 0, 0, 0, 0, 0)[i]
    # Horns: two great ones swept up, three spikes behind the cheek on each side.
    for side in (1, -1):
        for a, b, d, r in (((36, 6), (70, 12), (98, 2), 9), ((44, -14), (82, -22), (112, -42), 11), ((26, -40), (54, -84), (92, -128), 16)):
            limb(c, curve([(OX + side * a[0], OY + a[1]), (OX + side * b[0], OY + b[1]), (OX + side * d[0], OY + d[1])]), lambda k: r * (1 - k) ** .8 + 1.2, HORN)
        for k in range(4):  # rings on the great ones
            t = .2 + k * .16
            x, y, w = 26 + 60 * t, -40 - 82 * t, 14 * (1 - t)
            near_line(c, OX + side * (x - w * .8), OY + y - w * .4, OX + side * (x + w * .5), OY + y + w * .7, 1.2, ASH if side < 0 else SLATE)
    s = Canvas()
    # The throat, then the lower jaw.
    both(s, ((0, 34), (36, 26), (32, 60 + o * .7), (16, 82 + o), (0, 86 + o)), NIGHT, INK)
    if hot:
        for w, tone in ((1, SEA), (.8, TEAL), (.6, CYAN), (.38, ICE), (.2, WHITE))[:2 + hot]:
            both(s, ((0, 56), (24 * w, 50), (25 * w, 62 + o * .6 * w), (13 * w, 70 + o * w), (0, 74 + o * w)), tone, tone)
    both(s, ((37, 16), (47, 22), (44, 54 + o * .7), (27, 88 + o), (10, 97 + o), (0, 98 + o), (0, 84 + o), (12, 80 + o), (26, 62 + o * .8)), BONE, TAN)
    both(s, ((42, 26), (47, 22), (44, 54 + o * .7), (27, 88 + o), (10, 97 + o), (0, 98 + o), (0, 93 + o), (22, 84 + o), (38, 52 + o * .7)), TAN, UMBER)
    for x, y, h in ((29, 62 + o * .8, 13), (22, 72 + o * .9, 17), (12, 80 + o, 13), (4, 83 + o, 9)):
        both(s, ((x - 4, y + 3), (x - 1, y - h), (x + 4, y)), WHITE, IVORY)
        both(s, ((x + 1, y + 2), (x - 1, y - h), (x + 4, y)), TAN, UMBER)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]
    s = Canvas()
    for x, y, h in ((33, 36, 14), (27, 48, 24), (18, 68, 15), (9, 76, 13), (3, 78, 10)):  # upper teeth
        both(s, ((x - 5, y - 4), (x - 1, y + h), (x + 5, y - 6)), WHITE, IVORY)
        both(s, ((x + 1, y - 4), (x - 1, y + h), (x + 5, y - 6)), TAN, UMBER)
    both(s, ((0, -60), (22, -58), (44, -42), (58, -14), (50, 6), (58, 22), (48, 34), (35, 34), (30, 52), (22, 72), (10, 80), (0, 81)), BONE, TAN)
    both(s, ((22, -58), (44, -42), (58, -14), (52, -4), (34, -34)), TAN, UMBER)
    both(s, ((50, 6), (58, 22), (48, 34), (35, 34), (42, 24)), TAN, UMBER)
    both(s, ((35, 34), (30, 52), (22, 72), (10, 80), (0, 81), (0, 75), (15, 68), (24, 44)), TAN, UMBER)
    both(s, ((0, -60), (9, -57), (15, -30), (9, 0), (12, 34), (7, 60), (0, 66)), IVORY, BONE)
    both(s, ((0, -60), (4, -58), (6, -20), (3, 40), (0, 52)), WHITE, IVORY)
    both(s, ((13, 2), (46, -14), (51, 4), (36, 17), (18, 14)), INK, INK)  # sockets
    glow = (CYAN, ICE) if hot > 1 else (TEAL, CYAN)
    if i < 7:
        both(s, ((20, 8), (45, -6), (41, 6), (30, 12)), glow[0], glow[0])
        both(s, ((26, 7), (39, 0), (35, 7), (30, 9)), glow[1], glow[1])
    both(s, ((8, -2), (30, -16), (62, -34), (60, -20), (46, -10), (14, 6)), IVORY, BONE)  # brows
    both(s, ((14, 6), (46, -10), (60, -20), (59, -15), (46, -5), (16, 9)), UMBER, SEPIA)
    both(s, ((37, 21), (47, 20), (43, 29), (36, 30)), SEPIA, SEPIA)
    both(s, ((5, 58), (14, 50), (15, 60), (8, 67)), INK, INK)  # nostrils
    if hot > 1:
        both(s, ((7, 60), (12, 55), (12, 60), (9, 63)), CYAN, CYAN)
    for a, b in (((-30, -50), (-22, -34)), ((-22, -34), (-28, -24)), ((24, -48), (30, -36)), ((30, -36), (26, -26)), ((-14, 26), (-20, 38))):
        near_line(s, OX + a[0], OY + a[1], OX + b[0], OY + b[1], 1.1, SEPIA)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]
    if hot > 1:  # fire out of the corners of its jaws
        rng = random.Random(i)
        for side in (-1, 1):
            for k in range(3):
                tongue(c, OX + side * 40, OY + 40 + k * 14, -math.pi / 2 + side * (.9 + .2 * k) + rng.uniform(-.2, .2), 20 + 7 * hot - 4 * k, 7, 6 * side, (DEEP, TEAL, ICE))
    c.ink(INK)
    if i > 6:
        c.on &= shards((i - 6) * .2, 26, 9)
        c.ink(INK)
    return c


def breath(i):
    """A stream that widens to the floor: a black edge in ragged tongues, teal inside, a white heart."""
    c, rng = Canvas(), random.Random(i * 5 + 2)
    long, wide, start = (70, 128, 156, 156, 156, 150)[i], (.7, .9, 1, 1.03, .8, .62)[i], (0, 0, 0, 0, 58, 112)[i]
    x, y = XX - OX, YY - OY
    t = np.clip(y / 156, 0, 1.2)
    bend = 7 * np.sin(y * .05 - i * 1.7) * t + 4 * np.sin(y * .11 + i * 2.3) * t
    teeth = (x + 9 * np.sin(y * .09 + i) + 200) / 25 + i * .4
    end = long - 34 * np.abs(teeth % 1 - .5) * 2 - np.abs(x) * .16 - 26 * (np.sin(np.floor(teeth) * 2.4 + i * 1.3) * .5 + .5)
    head = start + 24 * np.abs(((x + 200) / 22 + i * .7) % 1 - .5) * 2 if start else -1
    for share, tone in ((1, INK), (.93, COAL), (.8, DEEP), (.72, SEA), (.6, TEAL), (.45, CYAN), (.29, ICE), (.13, WHITE)):
        half = (11 + 116 * t ** 1.35) * wide
        saw = ((y / 34 - i * .45 + share * .5) % 1)  # tongues along the edge that point down and out
        edge = half * share * (1 + .3 * saw ** 1.6 - .1) + (2 if share == 1 else 0)
        c.put((y > head) & (y < end - (1 - share) * 30) & (np.abs(x + bend) < edge), tone)
    for k in range(12):  # black and teal licks that come off it
        u = rng.uniform(.3, 1)
        side, yy = 1 if k % 2 else -1, start + (long - 24 - start) * u
        tongue(c, OX + side * (8 + 108 * (yy / 156) ** 1.35) * wide, OY + yy, math.pi / 2 - side * rng.uniform(.6, 1.1), rng.uniform(24, 40) * wide, 7, 6 * side, (INK, COAL, DUSK) if k % 3 else (DEEP, TEAL, ICE))
    c.ink(INK)
    return c


def bone_at(c, x, y, a, long, r, tones):
    s = Canvas()
    ux, uy = math.cos(a) * long / 2, math.sin(a) * long / 2
    for grow, tone, off in ((0, tones[1], 0), (-1.3, tones[3], -.7), (-r * .62, tones[4], -1.3)):
        near_line(s, x - ux + off, y - uy + off, x + ux + off, y + uy + off, max(.8, r * .62 + grow * .6), tone)
        for e in (-1, 1):
            for q in (-1, 1):
                px, py = x + ux * e - uy / long * 2 * q * r * .62 + off, y + uy * e + ux / long * 2 * q * r * .62 + off
                s.dot(px, py, r + 1, lambda X, Y: np.hypot(X - px, Y - py) < max(.7, r * .8 + grow), tone)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


def burst(i):
    c, rng = Canvas(), random.Random(31)
    r = (46, 78, 90, 101, 110, 116, 121)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.1, .1)
        s = r * (.22 if i < 2 else .54 + .055 * i)
        tones = (INK, COAL, DUSK) if k % 3 == 0 else (DEEP, TEAL, ICE) if i < 5 else (NIGHT, SEA, CYAN)
        tongue(c, OX + math.cos(a) * s, OY + math.sin(a) * s * .86, a, r * rng.uniform(.62, 1) * (1 if i < 5 else .65), (20, 20, 17, 13, 10, 7, 4)[i], 11 * (1 if k % 2 else -1), tones)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        jag = .78 + .22 * np.abs((a / math.tau * 11) % 1 - .5) * 2
        for share, tone in ((.84, TEAL), (.68, CYAN), (.52, ICE), (.36, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    for k in range(6):
        a = (k + .5) / 6 * math.tau + .2
        d = r * (.86 + .14 * (k % 2))
        bone_at(c, OX + math.cos(a) * d, OY + math.sin(a) * d * .86, a * 2 + i * .7, (22, 26, 26, 24, 21, 17, 12)[i], (5, 5.6, 5.6, 5, 4.4, 3.6, 2.6)[i], BONES)
    return c


def bone(i):
    c = Canvas()
    bone_at(c, OX, OY, i * math.pi / 4 + .3, 20, 4.6, BONES)
    return c


def flame(i):
    c = Canvas()
    for s, tall in ((-7, .6), (7, .7), (0, 1)):
        tongue(c, OX + s, OY + 12, -math.pi / 2 + s * .03, (24, 34, 38, 30, 18)[i] * tall, (9, 11, 10, 7, 4)[i], (7, -7, 8, -8, 6)[i], (INK, COAL, SEA) if s < 0 else (DEEP, TEAL, ICE) if i < 3 else (NIGHT, SEA, CYAN))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.6, 4.6, 3.6, 2.5)[i]
    for share, tone in ((1, SEA), (.74, CYAN), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'fog': (fog, 10), 'ribs': (ribs, 14), 'skull': (skull, 11), 'breath': (breath, 6), 'burst': (burst, 7), 'bone': (bone, 4), 'flame': (flame, 5), 'ember': (ember, 4)}
    bake('rib-cage', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
