"""Bakes the crystal coils and the lightning claw of the vein-light dragon's special (MA19, move 317) into the pixel part pack
`crystal-coils`.

    python scripts/vfx/specials/bake_crystal_coils.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  coil              a green crystal in a foot of black and red plates, wound with steel: strikes the floor (1), dark (1),
                    charges (2), burns (2), white (1), breaks (4); the pivot is on the floor; 11
  shard             the crystal on its way, turning over (6)
  arc               a crooked piece of lightning, 70 long, turned by 15 degrees a picture (12)
  claw, nail        a dragon's claw of lightning that hangs over the foe: the palm with the inner fingers, and the two outer
                    fingers that close round it. Is pulled out (3), stretches (3), closes (1), shut (3), tears (4); the pivot is
                    140 above the floor; 14 each
  burst             the blow: forked lightning, hollow (7)
  chip, spark       what flies (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb

INK, COAL, IRON, STEEL, ASH = rgb('15121a', '2c2932', '46424c', '6a6672', '9c98a6')
WINE, CRIMSON, RED, ROSE = rgb('64142a', 'a82040', 'dc3a50', 'ff8290')
DEEP, PINE, GREEN, LEAF, MINT, WHITE = rgb('0b3a2a', '128048', '22b85a', '5ce878', 'b4ffb0', 'ffffff')
FLOOR = OY + 140


def jag(c, x0, y0, x1, y1, r, rng, tones=(PINE, LEAF, WHITE), n=5, wild=.18, taper=False, fork=False):
    """A crooked line of lightning in layers; `fork`: with a shorter arm."""
    long, a = math.hypot(x1 - x0, y1 - y0), math.atan2(y1 - y0, x1 - x0)
    row = [(x0, y0)]
    for k in range(1, n):
        off, t = (1 if k % 2 else -1) * long * wild * rng.uniform(.5, 1), (k + rng.uniform(-.22, .22)) / n
        row.append((x0 + math.cos(a) * long * t - math.sin(a) * off, y0 + math.sin(a) * long * t + math.cos(a) * off))
    row.append((x1, y1))
    for share, tone in zip((1, .62, .3), tones):
        for k, (p, q) in enumerate(zip(row, row[1:])):
            near_line(c, *p, *q, max(r * share * (1 - .8 * k / n if taper else 1), .6), tone)
    if fork:
        x, y = row[n // 2]
        b = a + rng.choice((-.7, .7))
        jag(c, x, y, x + math.cos(b) * long * .4, y + math.sin(b) * long * .4, r * .6, rng, tones, 3, wild, True)


def gem(c, x, y, a, long, wide, tones):
    """A crystal from its root at (x, y): four faces, the left ones lit, a slanting point."""
    p = lambda k, w: (x + math.cos(a) * long * k - math.sin(a) * wide * w, y + math.sin(a) * long * k + math.cos(a) * wide * w)
    c.poly([p(-.03, -.7), p(.2, -1.12), p(.72, -1.06), p(1.05, -.05), p(.62, 1.14), p(.16, 1.12), p(-.03, .7)], INK)
    c.poly([p(0, -.6), p(.2, -1), p(.7, -.94), p(1, 0), p(.6, 1), p(.16, 1), p(0, .6)], tones[1])
    c.poly([p(0, -.6), p(.2, -1), p(.7, -.94), p(.62, -.34), p(.06, -.2)], tones[2])
    c.poly([p(.7, -.94), p(1, 0), p(.62, -.34)], tones[4])
    c.poly([p(.06, -.2), p(.62, -.34), p(.54, .3), p(.04, .26)], tones[3])
    c.poly([p(.62, -.34), p(1, 0), p(.54, .3)], tones[2])
    c.poly([p(.04, .26), p(.54, .3), p(.6, 1), p(.16, 1), p(0, .6)], tones[0])
    c.poly([p(.16, -.1), p(.5, -.24), p(.48, -.1), p(.16, .02)], tones[4])
    c.poly([p(.26, -.88), p(.62, -.86), p(.58, -.74), p(.26, -.76)], tones[3])


def coil(i):
    c, rng = Canvas(), random.Random(i + 5)
    heat = (0, 0, 1, 1, 2, 2, 3, 0, 0, 0, 0)[i]
    tones = ((DEEP, PINE, GREEN, LEAF, MINT), (DEEP, PINE, GREEN, LEAF, WHITE), (PINE, GREEN, LEAF, MINT, WHITE), (LEAF, MINT, WHITE, WHITE, WHITE))[heat]
    lean = -math.pi / 2 + .07
    down = 10 if i == 0 else 0
    gem(c, OX - 17, OY - 8 + down, lean - .3, 58, 9, tones)
    gem(c, OX + 18, OY - 7 + down, lean + .32, 46, 8, tones)
    gem(c, OX, OY - 4 + down, lean, 122, 17, tones)
    # Steel wound round it.
    for k in range(3):
        y, w = OY - 34 - k * 19 + down, 21 - k * .8
        x = OX + (OY - y) * .07
        for dy, r, tone in ((0, 5.4, INK), (0, 3.8, IRON), (-.8, 2.6, STEEL), (-1.8, 1.1, ASH)):
            near_line(c, x - w, y + 3 + dy, x + w, y - 3 + dy, r, tone if heat < 3 or tone is INK else MINT)
        near_line(c, x - w - 1, y + 3, x - w + 3, y + 2.4, 2.6, RED)
        near_line(c, x + w - 3, y - 2.4, x + w + 1, y - 3, 2.6, CRIMSON)
    # The foot: plates of its own armour, black and red.
    for s, long, red in ((-1, 40, 0), (1, 40, 0), (-1, 31, 1), (1, 31, 1)):
        q = 14 if red else 7
        c.poly([(OX + s * 3, OY - 23 + q * .4), (OX + s * long, OY - 27 + q), (OX + s * (long - 7), OY + 7), (OX + s * 3, OY + 13)], INK)
        c.poly([(OX + s * 5, OY - 20 + q * .4), (OX + s * (long - 3), OY - 23 + q), (OX + s * (long - 9), OY + 5), (OX + s * 5, OY + 10)], (CRIMSON if s < 0 else WINE) if red else (IRON if s < 0 else COAL))
        c.poly([(OX + s * 5, OY - 20 + q * .4), (OX + s * (long - 3), OY - 23 + q), (OX + s * (long - 9), OY - 12 + q * .7), (OX + s * 5, OY - 10 + q * .4)], (RED if s < 0 else CRIMSON) if red else (STEEL if s < 0 else IRON))
    c.poly([(OX - 8, OY - 20), (OX, OY - 28), (OX + 8, OY - 20), (OX + 6, OY + 11), (OX, OY + 15), (OX - 6, OY + 11)], INK)
    c.poly([(OX - 5, OY - 18), (OX, OY - 24), (OX + 5, OY - 18), (OX + 4, OY + 8), (OX, OY + 11), (OX - 4, OY + 8)], RED)
    c.poly([(OX - 5, OY - 18), (OX, OY - 24), (OX, OY + 11), (OX - 4, OY + 8)], ROSE)
    if i == 0:  # floor thrown up
        for k in range(12):
            a = -math.pi * (k + .5) / 12
            c.poly([(OX + math.cos(a) * 26 - 6, OY + 8), (OX + math.cos(a) * 64, OY + 4 + math.sin(a) * 40), (OX + math.cos(a) * 26 + 6, OY + 8)], IRON if k % 2 else STEEL)
    if 1 < i < 7:
        d = Canvas()
        for k in range(3 + heat):
            y = OY - rng.uniform(30, 116)
            s = 1 if k % 2 else -1
            jag(d, OX + s * 14, y, OX + s * rng.uniform(34, 48), y + rng.uniform(-20, 14), 3, rng, (GREEN, MINT, WHITE), 4, .24, True)
        d.ink(INK)
        c.put(d.on, INK)
        c.rgb[d.on] = d.rgb[d.on]
    if i > 6:
        c.on &= shards((i - 6) * .2, 20, 6)
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i * math.pi / 3 + .3
    gem(c, OX - math.cos(a) * 36, OY - math.sin(a) * 36, a, 74, 14, (DEEP, PINE, GREEN, LEAF, MINT))
    c.ink(INK)
    return c


def arc(i):
    c, a = Canvas(), math.radians(i * 15)
    x, y = math.cos(a) * 35, math.sin(a) * 35
    jag(c, OX - x, OY - y, OX + x, OY + y, 4.6, random.Random(4), (PINE, LEAF, WHITE), 4, .19)
    c.ink(INK)
    return c


OPEN = {'out': ((34, -196), (92, -226), (140, -150), (126, -74)), 'in': ((13, -190), (44, -190), (64, -128), (52, -76))}
SHUT = {'out': ((34, -178), (78, -178), (84, -92), (34, -26)), 'in': ((13, -172), (34, -146), (38, -98), (16, -58))}
HOW = ((-.02, .35), (0, .7), (0, 1), (-.1, 1), (-.04, 1.04), (-.18, 1.06), (.5, 1.1), (1, 1.3), (1, 1.12), (.97, 1.05), (.95, 1), (.93, .7), (.9, .44), (.86, .24))  # how far it is shut, how thick


def finger(c, kind, s, i, rng):
    shut, fat = HOW[i]
    pts = [(OX + s * (a[0] + (b[0] - a[0]) * shut), FLOOR + a[1] + (b[1] - a[1]) * shut) for a, b in zip(OPEN[kind], SHUT[kind])]
    wide = (17 if kind == 'out' else 14) * fat
    white = i == 7
    rows = ((2.6, INK), (0, PINE if not white else LEAF), (-.28, GREEN if not white else MINT), (-.52, LEAF if not white else WHITE), (-.76, MINT if not white else WHITE))
    if i > 10 or i == 0:  # only lines are left of it
        for k in range(3):
            jag(c, *pts[k], *pts[k + 1], wide * .5 + 1.4, rng, (GREEN, LEAF, WHITE), 4, .16)
    else:
        for off, tone in rows:
            for k in range(3):
                (x0, y0), (x1, y1) = pts[k], pts[k + 1]
                a, long = math.atan2(y1 - y0, x1 - x0), math.hypot(x1 - x0, y1 - y0)
                w = wide * (1.1, .94, .72)[k]
                q = w + off if off > 0 else w * (1 + off)
                nx, ny = -math.sin(a), math.cos(a)
                # A spindle with a rough edge: the joint sits full at its root.
                left, right = [], []
                for m in range(9):
                    t = m / 8
                    body = (.72 + .42 * math.sin(math.pi * min(1, t * 1.5 + .12)) if k < 2 else .8 + .3 * math.sin(math.pi * min(1, t * 1.6))) * (1 - .3 * t)
                    rough = 1 + (.14 if m % 2 else -.1) * math.sin(m * 2.3 + i * 1.7 + k)
                    e = max(0, -off) * 6 * (1 if t in (0, 1) else 0)
                    px, py = x0 + math.cos(a) * (long * t + (e if t == 0 else -e)), y0 + math.sin(a) * (long * t + (e if t == 0 else -e))
                    light = -(nx * .6 + ny * .8) * w * -.0 + max(0, -off) * w * .3
                    sx, sy = -.6 * light, -.8 * light
                    left.append((px + nx * q * body * rough + sx, py + ny * q * body * rough + sy))
                    right.append((px - nx * q * body * rough + sx, py - ny * q * body * rough + sy))
                c.poly(left + right[::-1], tone)
        for k in range(3):
            jag(c, *pts[k], *pts[k + 1], 2.4 * fat, rng, (WHITE, WHITE, WHITE), 5, .11)
    # The nail: long, red, white-hot at the point.
    if i > 0 and i < 13:
        (x0, y0), (x1, y1) = pts[2], pts[3]
        a = math.atan2(y1 - y0, x1 - x0)
        long, w = (56 if kind == 'out' else 40) * min(1, fat), wide * .72
        bend = s * (.75 if kind == 'out' else .5)
        for off, tones in ((2.4, INK), (0, WINE), (-.3, RED), (-.62, ROSE), (-.86, WHITE)):
            left, right, b, x, y = [], [], a, x1 - math.cos(a) * 9, y1 - math.sin(a) * 9
            for m in range(10):
                t = m / 9
                q = (w + off if off > 0 else w * (1 + off)) * (1 - t) ** .72
                if off > 0 and m == 9:
                    q = 1.4
                shift = max(0, -off) * w * .34 * (1 - t)
                left.append((x - math.sin(b) * q - shift * .6, y + math.cos(b) * q - shift * .8))
                right.append((x + math.sin(b) * q - shift * .6, y - math.cos(b) * q - shift * .8))
                b += bend / 9
                x, y = x + math.cos(b) * long / 9, y + math.sin(b) * long / 9
            c.poly(left + right[::-1], tones)


def claw(i):
    c, rng = Canvas(), random.Random(i * 5 + 1)
    shut, fat = HOW[i]
    py, white = FLOOR - 204 + 18 * shut, i == 7
    # The wrist frays out into the lightning that holds it.
    for k in range(7):
        u = (k - 3) / 3
        jag(c, OX + u * 24, py - 12, OX + u * (62 + 12 * rng.random()), py - 60 - 34 * (1 - abs(u)) - 12 * rng.random(), (7.4 if k % 2 else 5.4) * min(1, fat), rng, (CRIMSON, RED, ROSE) if k in (1, 5) else (PINE, LEAF, WHITE), 5, .14, True)
    c.ink(INK)
    if 0 < i < 11:
        # The palm: a plated knot, lit on its upper left.
        for off, tone in ((3, INK), (0, PINE), (-7, GREEN), (-14, LEAF if not white else WHITE), (-22, MINT if not white else WHITE)):
            q = 1 if off >= 0 else 1 + off / 40
            sh = min(0, off) * .3
            pts = []
            for k in range(16):
                a = k / 16 * math.tau
                r = (42 + max(off, 0)) * q * fat ** .5 * (1 + (.1 if k % 2 else -.07))
                pts.append((OX + sh + math.cos(a) * r * 1.16, py + 4 + sh + math.sin(a) * r * .84))
            c.poly(pts, tone)
        for k in range(5):
            a = k / 5 * math.tau + i
            jag(c, OX, py + 4, OX + math.cos(a) * 36, py + 4 + math.sin(a) * 26, 2.4, rng, (WHITE, WHITE, WHITE), 4, .2, True)
        # The heart of it: a red jewel, as on the dragon's breast.
        for r, tone in ((15, INK), (12.4, CRIMSON), (9, RED), (5, ROSE)):
            c.put(np.abs(XX - OX) * 1.1 + np.abs(YY - py - 4) * .8 < r, tone)
    else:
        for k in range(6):
            a = k / 6 * math.tau + i
            jag(c, OX, py, OX + math.cos(a) * 44, py + math.sin(a) * 32, 4, rng, (GREEN, LEAF, WHITE), 4, .2, True)
    for s in (-1, 1):
        finger(c, 'in', s, i, rng)
    if i > 9:
        c.on &= shards((i - 9) * .17, 24, 5)
    c.ink(INK)
    return c


def nail(i):
    c, rng = Canvas(), random.Random(i * 3 + 2)
    for s in (-1, 1):
        finger(c, 'out', s, i, rng)
    if i > 9:
        c.on &= shards((i - 9) * .17, 22, 9)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (54, 90, 102, 112, 119, 124, 128)[i]
    for k in range(14):
        a = k / 14 * math.tau + rng.uniform(-.08, .08)
        r0, r1 = r * (.05 if i < 2 else .46 + .07 * i), r * rng.uniform(.9, 1.28)
        jag(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .86, OX + math.cos(a) * r1, OY + math.sin(a) * r1 * .86, (11, 12, 10, 7.6, 5.6, 4, 2.6)[i], rng, (PINE, LEAF, WHITE) if k % 4 else (WINE, RED, ROSE), 5, .13, True, i < 5)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jags = .72 + .28 * np.abs((a / math.tau * 10 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.8, LEAF), (.62, MINT), (.44, WHITE)):
            c.put(d < r * share * jags, tone)
    c.ink(INK)
    return c


def chip(i):
    c, a = Canvas(), i * .85 + .3
    gem(c, OX - math.cos(a) * 9, OY - math.sin(a) * 9, a, 20, 5.4, (DEEP, PINE, GREEN, LEAF, MINT))
    c.ink(INK)
    return c


def spark(i):
    c, rng = Canvas(), random.Random(i + 2)
    a, r = i * 1.1 + .4, (17, 15, 12, 8)[i]
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, (4, 3.4, 2.8, 2.1)[i], rng, (PINE, LEAF, WHITE), 3, .3)
    c.ink(INK)
    return c


def main():
    counts = {'coil': (coil, 11), 'shard': (shard, 6), 'arc': (arc, 12), 'claw': (claw, 14), 'nail': (nail, 14), 'burst': (burst, 7), 'chip': (chip, 4), 'spark': (spark, 4)}
    bake('crystal-coils', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
