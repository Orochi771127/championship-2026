"""Bakes the lotus of cold fire of the frost-mark wolf's special (MA15, move 183) into the pixel part pack `frost-lotus`.

    python scripts/vfx/specials/bake_frost_lotus.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  flake             a giant snowflake on the floor: opens (3), glitters (2), goes to pieces (3); 8. Its six points are 150 from its middle
  fire              a blue flame that stands on one spot (4)
  lotus-back        a lotus of ice-blue fire, the petals behind the foe: a bud (3), opens (3), burns (3), blazes up white (2),
                    goes out (4); 15. The pivot is the spot on the floor where the foe stands
  lotus-front       its low petals before the foe, the same 15
  burst             the blow: blue flames and points of ice, hollow (7)
  ember, shard      sparks of cold fire, splinters of ice (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb, tongue

INK, NIGHT, NAVY, ROYAL, BLUE = rgb('0e1028', '10205e', '12389e', '1c5cd6', '3a8cf2')
AZURE, CYAN, SKY, ICE, WHITE = rgb('4fb6fa', '7cdcff', 'b4f0ff', 'e2fbff', 'ffffff')
DUSK, SAND, CREAM = rgb('a88c94', 'dcc6c0', 'fdf0dc')
UMBER, GOLD, SUN = rgb('8a4a10', 'f29a1c', 'ffd466')


def flake(i):
    c = Canvas()
    grow, lit = (.36, .7, 1)[i] if i < 3 else 1, i == 4
    flat = lambda x, y: (OX + x, OY + y * .6)
    lines, plates = [], []
    for k in range(6):
        a = k * math.pi / 3
        u, v = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        p = lambda f, s: flat(u[0] * f + v[0] * s, u[1] * f + v[1] * s)
        end = 138 * grow
        lines.append((p(0, 0), p(end, 0), 6))
        for f, long in ((44, 26), (72, 36), (100, 25)):
            if f < end - 6:
                for s in (-1, 1):
                    lines.append((p(f, 0), p(f + long * .62, s * long * .8), 4.4))
                    if long > 30:
                        lines.append((p(f + long * .3, s * long * .39), p(f + long * .75, s * long * .3), 3))
        plates.append([p(end - 14, 0), p(end, -9), p(end + 14, 0), p(end, 9)])
        plates.append([p(18, 0), p(30, -10), p(42, 0), p(30, 10)])
        q = lambda f, s: flat(math.cos(a + math.pi / 6) * f - math.sin(a + math.pi / 6) * s, math.sin(a + math.pi / 6) * f + math.cos(a + math.pi / 6) * s)
        if grow > .6:
            plates.append([q(34, 0), q(44, -7), q(62, 0), q(44, 7)])
    for more, tone in ((3.6, INK), (1.4, NAVY)):  # a dark bed, then the ice on it
        for a, b, r in lines:
            near_line(c, *a, *b, r + more, tone)
        for plate in plates:
            m = np.mean(plate, 0)
            c.poly([m + (np.array(p) - m) * (1.3 + more * .09) for p in plate], tone)
    for r, off, tone in ((1, 0, AZURE if lit else BLUE), (.66, .8, SKY if lit else CYAN), (.26, 1.2, WHITE)):
        for a, b, w in lines:
            near_line(c, a[0], a[1] - off, b[0], b[1] - off, w * r, tone)
    for n, plate in enumerate(plates):
        m = np.mean(plate, 0)
        c.poly(plate, ROYAL if n % 3 == 1 else BLUE)
        c.poly([plate[0], plate[1], plate[2], m] if plate[1][1] < plate[3][1] else [plate[0], plate[3], plate[2], m], ICE if lit else CYAN)
        c.poly([m + (np.array(p) - m) * .36 for p in plate], WHITE)
    # The mark on its shoulder is the heart of it: a white ring round a blue diamond, with gold.
    for r, tone in ((23, INK), (21, GOLD), (18.4, NAVY), (15.6, WHITE), (9, ROYAL)):
        disc(c, OX, OY - 1, r * grow, ((1, tone),), .6)
    c.poly([flat(-6, 0), flat(0, -6), flat(6, 0), flat(0, 6)], ICE)
    if i > 4:
        c.on &= shards((i - 4) * .25, 24, 3)
    c.ink(INK)
    return c


def fire(i):
    c = Canvas()
    for a, long, wide, tones in ((-.5, 34, 12, (NAVY, ROYAL, AZURE)), (.5, 32, 12, (NAVY, ROYAL, AZURE)), (0, 58, 17, (ROYAL, AZURE, WHITE))):
        tongue(c, OX + a * 14, OY + 5, -math.pi / 2 + a * .7, long + 8 * math.sin(i * math.pi / 2 + a * 4), wide, 10 * math.sin(i * math.pi / 2 + a * 3), tones)
    c.ink(INK)
    return c


def petal(c, x, y, angle, long, wide, curl, tones, phase=0.0, vein=None):
    """A petal of fire: broad in its lower half, its rim in waves, its tip a flame that turns over. It has a dark line of its own."""
    if long < 8:
        return
    s, ux, uy, n = Canvas(), math.cos(angle), math.sin(angle), 26
    def ring(share, end, foot):
        left, right = [], []
        for k in range(n + 1):
            t = foot + (end - foot) * k / n
            q = (t - foot) / (end - foot)
            w = wide * share * math.sin(math.pi * min(1, q) ** .72) ** .82 * (1 + .1 * math.sin(q * 11 + phase) * q)
            off = curl * t ** 2.2 + 3.4 * math.sin(t * 7 + phase) * t
            for side, row in ((-1, left), (1, right)):
                o = off + side * w
                row.append((x + ux * long * t - uy * o, y + uy * long * t + ux * o))
        return left + right[::-1]
    for k, tone in enumerate(tones):
        s.poly(ring(1 - k * .21, 1 - k * .13, 0), tone)
    if vein is not None:
        for side in (-1, 0, 1):
            row = [(x + ux * long * t - uy * (curl * t ** 2.2 + side * wide * .42 * math.sin(math.pi * t ** .8)), y + uy * long * t + ux * (curl * t ** 2.2 + side * wide * .42 * math.sin(math.pi * t ** .8))) for t in np.linspace(.12, .62 if side else .74, 9)]
            for p, q in zip(row, row[1:]):
                near_line(s, *p, *q, 1.1, vein)
    c.put(grown(grown(s.on)), INK)
    c.rgb[s.on], c.on[s.on] = s.rgb[s.on], True


# (row, angle from straight up, length, half width, curl)
BACK = ((0, 0, 196, 33, 4), (0, -30, 182, 32, -12), (0, 30, 182, 32, 12), (0, -60, 158, 30, -18), (0, 60, 158, 30, 18),
        (1, -15, 158, 31, -8), (1, 15, 158, 31, 8), (1, -45, 144, 30, -16), (1, 45, 144, 30, 16), (1, -78, 128, 27, -18), (1, 78, 128, 27, 18),
        (2, -30, 112, 27, -10), (2, 30, 112, 27, 10), (2, -64, 104, 26, -14), (2, 64, 104, 26, 14))
LOW = ((1, -100, 106, 20, -10), (1, 100, 106, 20, 10), (2, -124, 84, 19, -4), (2, 124, 84, 19, 4), (2, -152, 58, 18, 0), (2, 152, 58, 18, 0), (2, 180, 50, 19, 0))
COATS = ((NIGHT, NAVY, ROYAL, BLUE), (NAVY, ROYAL, AZURE, CYAN), (BLUE, CYAN, ICE, WHITE))
HOT = ((ROYAL, AZURE, SKY, WHITE), (AZURE, SKY, ICE, WHITE), (CYAN, ICE, WHITE, WHITE))


def lotus(i, near):
    c = Canvas()
    long, open_ = ((.36, .06), (.6, .1), (.8, .16), (.9, .44), (.97, .76), (1.03, 1.04))[i] if i < 6 else (1, 1) if i < 9 else (1.06, 1.05) if i < 11 else (1, 1.08)
    out = (i - 10) / 4 if i > 10 else 0  # it goes out: every petal leaves its root, a flame that gets smaller
    hot = i in (9, 10)
    if not near and 4 < i < 12:  # flames that lick out between the petals
        for k in range(10):
            a = math.radians((k - 4.5) * 17.5 * open_) - math.pi / 2
            r = 88 - 4 * abs(k - 4.5)
            tongue(c, OX + math.cos(a) * r, OY - 16 + math.sin(a) * r, a, (92 + 18 * math.sin(i * 2.4 + k * 2)) * (1 - .05 * abs(k - 4.5)), 13, 13 * math.sin(i * 1.9 + k), (ROYAL, AZURE, WHITE) if not hot else (AZURE, SKY, WHITE))
        c.ink(INK)
    for k, (row, a, size, wide, curl) in enumerate(LOW if near else BACK):
        turn = math.radians(a * open_) - math.pi / 2
        s = size * .92 * long * (1 + .035 * math.sin(i * 2.1 + k * 1.7)) * (1 - .62 * out)
        if near and open_ < .5:
            s *= .5
        foot = (4 + 100 * out) * (1 if abs(a) < 90 else .6)
        x, y = OX + math.cos(turn) * foot, OY - (8 if near else 16) + math.sin(turn) * foot * (1 if abs(a) < 90 else .6) - 26 * out * (abs(a) < 90)
        if near:
            s *= .62 + .38 * abs(math.cos(turn))  # they lie towards the viewer
        petal(c, x, y, turn, s, wide * (1 - .55 * out) * (.55 + .45 * min(1, open_ + .2)) * (.8 if near else 1), curl * open_, (HOT if hot else COATS)[row], i * 2.1 + k, None if hot or out else (ROYAL, CYAN, GOLD)[row])
    if not near and not out:  # threads of gold in its middle
        for k in range(7):
            a = -math.pi / 2 + (k - 3) * .3 * open_
            r = (40 + 5 * ((k + i) % 2)) * long
            x, y = OX + math.cos(a) * r, OY - 20 + math.sin(a) * r
            near_line(c, OX, OY - 16, x, y, 2.6, INK)
            near_line(c, OX, OY - 16, x, y, 1.3, GOLD)
            disc(c, x, y, 5.4, ((1, INK), (.72, GOLD), (.4, SUN)))
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (56, 88, 96, 104, 111, 117, 121)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.1, .1)
        start = r * (.2 if i < 2 else .54 + .06 * i)
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .88
        if k % 3:
            tongue(c, x, y, a, r * rng.uniform(.6, .9) * (1 if i < 5 else .7), (19, 20, 17, 14, 11, 7, 4)[i], 12 * (1 if k % 2 else -1), (ROYAL, AZURE, WHITE) if k % 2 else (NAVY, BLUE, SKY))
        else:
            w = (.16, .15, .13, .11, .09, .06, .04)[i]
            p = lambda rr, b=0.0: (OX + math.cos(a + b) * rr, OY + math.sin(a + b) * rr * .88)
            c.poly([p(start), p(r * 1.05, -w), p(r * 1.5), p(r * 1.05, w)], CYAN)
            c.poly([p(start), p(r * 1.05, -w if math.cos(a) < 0 else w), p(r * 1.5)], WHITE)
    if i < 2:
        disc(c, OX, OY, r * .76, ((1, AZURE), (.84, SKY), (.6, WHITE)), .92)
    c.ink(INK)
    return c


def ember(i):
    c = Canvas()
    tongue(c, OX, OY + 7, -math.pi / 2, (21, 18, 13, 9)[i], (6.4, 5.4, 4.2, 3)[i], 5 * (-1) ** i, (ROYAL, CYAN, WHITE))
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i * .85 + .3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-13, 0), p(0, -5.6), p(13, 0), p(0, 5.6)], BLUE)
    c.poly([p(-13, 0), p(0, -5.6 if math.cos(a) > 0 else 5.6), p(13, 0)], ICE)
    c.ink(INK)
    return c


def main():
    counts = {'flake': (flake, 8), 'fire': (fire, 4), 'burst': (burst, 7), 'ember': (ember, 4), 'shard': (shard, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('frost-lotus', {**clips, 'lotus-back': [(lotus, i, False) for i in range(15)], 'lotus-front': [(lotus, i, True) for i in range(15)]})


if __name__ == '__main__':
    main()
