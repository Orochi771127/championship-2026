"""Bakes the serpent of water of the azure-tide sea dragon's special (MA33, move 218) into the pixel part pack `water-wyrm`.

    python scripts/vfx/specials/bake_water_wyrm.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool          water on the floor that turns: spreads (3), turns (3), runs off (3); 9
  back, front   its body, wound twice round the foe, what lies behind and what lies before (thin); the pivot is 60 above the
                floor: winds up (4), flows (4), to water (4); 12 each
  head          its neck and head with the antlers of its master, looking right, the pivot is the foot of the neck: comes up (2),
                breathes (2), roars (2), to water (3); 9
  fin           one great fin that stands at the left and slaps to the right, the pivot is its root: raised (2), slaps (1),
                swings back (2), to water (2); 7
  geyser        the water shoots up (7)
  burst         the blow: a crown of water, hollow (6)
  drop          what flies (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, TEAL, SEA, AQUA, MINT, FOAM, WHITE = rgb('08202c', '0c3e58', '10687e', '18a0ac', '4cd4cc', 'a8f0d0', 'e2fff2', 'ffffff')
RUST, AMBER, GOLD, SUN = rgb('7c4a18', 'd08c2c', 'f6c050', 'ffe9a0')
WINE, ROSE, PEARL, SHADE = rgb('6e1e30', 'd05a5a', 'f4efe8', 'b8c4c8')
WATER = ((1, TEAL), (0.8, SEA), (0.54, AQUA), (0.3, MINT), (0.14, WHITE))


def flames(c, rows, tones=WATER):
    """Tongues of water laid down tone by tone, so that they are one body."""
    for share, tone in tones:
        for x, y, a, long, wide, curl in rows:
            tongue(c, x, y, a, long * (0.5 + 0.5 * share), wide * share, curl * (0.5 + 0.5 * share), (tone,))


def tube(c, path, turn, upto=1.0):
    """A body of water along (x, y, r, how far along): dark whole, light on its upper left, bands that flow."""
    for more, tone in ((2, INK),):
        for (x0, y0, r0, _), (x1, y1, r1, _) in zip(path, path[1:]):
            near_line(c, x0, y0, x1, y1, (r0 + r1) / 2 + more, tone)
    for off, share, tone in ((0, 1, NIGHT), (0.08, 0.88, TEAL), (0.2, 0.68, SEA), (0.36, 0.42, AQUA), (0.52, 0.18, MINT)):
        for (x0, y0, r0, _), (x1, y1, r1, _) in zip(path, path[1:]):
            r = (r0 + r1) / 2
            near_line(c, x0 - off * r * 0.6, y0 - off * r, x1 - off * r * 0.6, y1 - off * r, max(r * share, 0.6), tone)
    for (x0, y0, r0, d0), (x1, y1, r1, d1) in zip(path, path[1:]):  # belly rings
        if int((d0 - turn) // 13) != int((d1 - turn) // 13):
            a = math.atan2(y1 - y0, x1 - x0) + math.pi / 2
            if math.sin(a) < 0:
                a += math.pi
            bx, by = x0 + math.cos(a) * r0 * 0.86, y0 + math.sin(a) * r0 * 0.86
            near_line(c, x0 + math.cos(a) * r0 * 0.1, y0 + math.sin(a) * r0 * 0.1, bx, by, max(0.9, r0 * 0.11), FOAM)


def pool(i):
    c = Canvas()
    r = (74, 112, 140, 146, 146, 146, 144, 134, 116)[i]
    turn = i * 0.7
    flat = 0.4
    a, d = np.arctan2((YY - OY) / flat, XX - OX), np.hypot(XX - OX, (YY - OY) / flat) / r
    rim = 1 + 0.06 * np.sin(a * 7 + turn * 2) + 0.03 * np.sin(a * 13 - turn * 3)
    wave = np.sin(a * 2 - turn * 2 + 9 * np.sqrt(d)) + 0.35 * np.sin(a * 5 + d * 9)
    on = d < rim
    c.put(on, SEA)
    c.put(on & (d < 0.84), TEAL)
    c.put(on & (d < 0.5), NIGHT)
    c.put(on & (wave > 0.35) & (d > 0.2), SEA)
    c.put(on & (wave > 0.8) & (d > 0.26), AQUA)
    c.put(on & (wave > 1.12) & (d > 0.3), FOAM)
    c.put(on & (d > rim - 0.1), AQUA)
    c.put(on & (d > rim - 0.07) & (np.sin(a * 9 + turn * 2) > -0.4), FOAM)
    if i > 5:
        c.on &= shards((i - 5) * 0.27, 24, 3)
    c.ink(INK)
    return c


BASE = OY + 60
TURNS, HIGH = 1.75, 112


def helix():
    """From the floor before the foe, twice round it, to the middle behind its head."""
    path, along, n = [], 0, 420
    for k in range(n + 1):
        u = k / n
        a = math.pi - u * TURNS * math.tau
        wide = 94 - 16 * u
        x, y = OX + math.cos(a) * wide, BASE + 4 - u * HIGH + math.sin(a) * 25
        near = math.sin(a)
        r = (12.5 - 5.6 * near if near > 0 else 12.5 - 5.5 * near) * min(1, 0.25 + u * 7)
        if path:
            along += math.hypot(x - path[-1][0], y - path[-1][1])
        path.append((x, y, r, along, near, u, a))
    return path


def body(i, front):
    c = Canvas()
    upto = (0.24, 0.5, 0.76, 1)[i] if i < 4 else 1
    path = [q for q in helix() if q[5] <= upto + 1e-6]
    turn = (i % 4) * 3.25 * 2
    runs, own = [], []
    for q in path:
        if (q[4] > -0.06 if front else q[4] < 0.06):  # the two halves overlap a little at the sides
            own.append(q)
        elif own:
            runs.append(own + [q])
            own = []
    if own:
        runs.append(own)
    for run in runs:
        fins = []
        for q, nxt in zip(run, run[1:]):  # fins along its back
            if int(q[3] // 34) != int(nxt[3] // 34) and (not front or abs(q[0] - OX) > 52):
                out = -math.pi / 2 + (q[0] - OX) / 95 * 0.9
                fins.append((q[0], q[1] - q[2] * 0.4, out, 15 + q[2] * 1.5, 5 + q[2] * 0.42, 7 * (1 if q[0] > OX else -1)))
        if fins:
            for x, y, a, long, wide, curl in fins:
                tongue(c, x, y, a, long + 4, wide + 2.4, curl, (INK,))
            flames(c, fins, ((1, SEA), (0.72, AQUA), (0.4, MINT)))
        tube(c, [q[:4] for q in run], turn)
    if i < 3 and path and (path[-1][4] > 0) == front:  # its end is still a wave
        x, y, r, *_ , a = path[-1]
        for k in range(5):
            b = a - math.pi / 2 + (k - 2) * 0.5
            tongue(c, x, y, b, 40 - 5 * abs(k - 2), 11, 6, (SEA, AQUA, WHITE))
    if i > 7:
        c.on &= shards((i - 7) * 0.22, 19, 4 + front)
    if not c.on.any():  # nothing of it lies on this side yet: a drop
        disc(c, OX - 94, BASE, 4, ((1, AQUA),))
    c.ink(INK)
    return c


def head(i):
    c, rng = Canvas(), random.Random(3)
    lift = (0.4, 0.75, 1, 1, 1, 1, 1, 1, 1)[i]
    open_ = (2, 5, 4, 7, 19, 22, 20, 20, 20)[i]
    sway = (0, 0, 0, 3, -5, -3, -3, -3, -3)[i]
    foot = OY + 78
    sx, sy = OX + 12 + sway, foot - 118 * lift
    # The neck: an S from its foot up to the skull.
    path, along = [], 0
    for k in range(121):
        t = k / 120
        x = OX + 12 * t + sway * t - 34 * math.sin(t * math.pi) * (0.4 + 0.6 * lift) * (1 - 0.3 * t)
        y = foot - 112 * lift * t
        if path:
            along += math.hypot(x - path[-1][0], y - path[-1][1])
        path.append((x, y, 17.5 - 1.5 * t, along))
    fins = [(path[k][0] - 9, path[k][1], math.pi + 0.55 + 0.004 * k, 44, 11, 9) for k in (24, 51, 78)]
    for x, y, a, long, wide, curl in fins:
        tongue(c, x, y, a, long + 4, wide + 2.6, curl, (INK,))
    flames(c, fins, ((1, SEA), (0.74, AQUA), (0.42, MINT)))
    tube(c, path, (i % 4) * 6.5)
    p = lambda x, y: (sx + x, sy + y)
    # The mane: long fins blown back.
    mane = [(-14, 12, 2.5, 54, 13, -12), (-20, 2, 2.95, 74, 15, -10), (-18, -10, 3.3, 88, 15, 12), (-10, -20, 3.62, 80, 14, 16)]
    for x, y, a, long, wide, curl in mane:
        tongue(c, *p(x, y), a, long + 5, wide + 2.8, curl, (INK,))
        tongue(c, *p(x, y), a, long, wide, curl, (TEAL, SEA, AQUA, MINT))
    # Antlers of gold.
    rows = []
    for dx, dy, push in ((8, -26, 0.16), (-6, -26, 0)):
        x, y, a = *p(dx, dy), -math.pi / 2 - 0.42 + push
        for k in range(5):
            q = x + math.cos(a) * 15, y + math.sin(a) * 15
            rows.append((x, y, *q, 5 - 0.75 * k))
            if k in (1, 2, 3):
                b = a + 0.95
                m = q[0] + math.cos(b) * (19 - 3 * k), q[1] + math.sin(b) * (19 - 3 * k)
                rows.append((*q, *m, 3.2 - 0.4 * k))
                rows.append((*m, m[0] + math.cos(b - 0.5) * 8, m[1] + math.sin(b - 0.5) * 8, 2.2 - 0.3 * k))
            x, y = q
            a -= 0.1 if k < 2 else -0.2
    for more, tone in ((2, INK), (0, AMBER)):
        for x0, y0, x1, y1, r in rows:
            near_line(c, x0, y0, x1, y1, r + more, tone)
    for x0, y0, x1, y1, r in rows:
        near_line(c, x0 - r * 0.25, y0 - r * 0.25, x1 - r * 0.25, y1 - r * 0.25, r * 0.62, GOLD)
        if r > 2.4:
            near_line(c, x0 - r * 0.45, y0 - r * 0.45, x1 - r * 0.45, y1 - r * 0.45, r * 0.24, SUN)
    # Lower jaw, the red of its mouth, skull and snout.
    def plate(points, *tones):
        mx, my = sum(q[0] for q in points) / len(points), sum(q[1] for q in points) / len(points)
        grow = [(q[0] + math.copysign(2.2, q[0] - mx), q[1] + math.copysign(2.2, q[1] - my)) for q in points]
        c.poly([p(*q) for q in grow], INK)
        c.poly([p(*q) for q in points], tones[0])
    o = open_
    plate([(-22, 12), (8, 13 + o * 0.4), (34, 13 + o), (50, 8 + o), (44, 20 + o), (22, 29 + o * 0.9), (-6, 30 + o * 0.5), (-24, 26)], SHADE)
    c.poly([p(*q) for q in ((-20, 13), (8, 14 + o * 0.4), (34, 14 + o), (48, 9 + o), (38, 20 + o), (6, 22 + o * 0.7), (-18, 21))], PEARL)
    c.poly([p(*q) for q in ((-14, 6), (44, 4), (46, 8 + o), (32, 13 + o), (6, 13 + o * 0.4))], WINE)
    c.poly([p(*q) for q in ((2, 12 + o * 0.35), (18, 6 + o * 0.6), (36, 7 + o * 0.9), (30, 13 + o), (8, 13 + o * 0.5))], ROSE)
    for x, y, h in ((30, 13 + o, -8), (42, 10 + o, -9)):
        c.poly([p(x - 3, y), p(x + 1, y + h), p(x + 4, y - 1)], WHITE)
    plate([(-32, -8), (-16, -27), (8, -31), (28, -22), (52, -13), (66, -3), (62, 6), (40, 7), (16, 9), (-10, 14), (-30, 12)], SHADE)
    c.poly([p(*q) for q in ((-31, -8), (-16, -26), (8, -30), (28, -21), (52, -12), (64, -3), (40, 0), (10, 2), (-14, 6))], PEARL)
    c.poly([p(*q) for q in ((-28, -10), (-14, -25), (8, -29), (22, -23), (4, -17), (-12, -8))], WHITE)
    c.poly([p(*q) for q in ((22, -25), (36, -19), (54, -12), (67, -3), (63, 5), (54, 1), (44, -8), (30, -14))], AMBER)
    c.poly([p(*q) for q in ((24, -24), (36, -18), (54, -11), (64, -4), (50, -7), (34, -14))], GOLD)
    for x, y, h in ((36, 7, 10), (50, 6, 11), (20, 9, 7)):
        c.poly([p(x - 4, y - 1), p(x, y + h), p(x + 4, y - 1)], INK)
        c.poly([p(x - 2.6, y - 1), p(x, y + h - 3), p(x + 2.6, y - 1)], WHITE)
    c.poly([p(*q) for q in ((-6, -8), (4, -20), (20, -15), (14, -8), (4, -5))], INK)
    c.poly([p(*q) for q in ((-1, -9), (5, -16), (16, -13), (11, -9), (4, -7))], AQUA if i not in (4, 5) else WHITE)
    c.poly([p(*q) for q in ((5, -15), (9, -14), (8, -8), (5, -8))], INK)
    near_line(c, *p(-6, -20), *p(20, -19), 2.6, TEAL)
    for x, y, a, long in ((-12, 14, 2.3, 26), (-20, 8, 2.7, 34), (-26, -2, 3.0, 36)):  # fur of its cheek
        tongue(c, *p(x, y), a, long + 3, 9.4, 5, (INK,))
        tongue(c, *p(x, y), a, long, 7.4, 5, (SHADE, PEARL))
    last = None
    for more, tone in ((1.9, INK), (0, MINT)):  # whiskers
        for s in (0, 1):
            last = None
            for k in range(13):
                t = k / 12
                q = p(56 - 74 * t + (0 if s else 8), 2 + 34 * t * (1 if s else 0.5) + 11 * math.sin(t * 5 + i + s))
                if last:
                    near_line(c, *last, *q, 2 * (1 - 0.6 * t) + more, tone)
                last = q
    if i > 5:
        c.on &= shards((i - 5) * 0.24, 22, 5)
    c.ink(INK)
    return c


def fin(i):
    """Five blades from one root, like the tail of its master."""
    c = Canvas()
    aim, spread, long = ((-104, 27, 116), (-98, 25, 120), (-14, 13, 146), (-44, 19, 130), (-76, 24, 122), (-104, 27, 116), (-104, 27, 116))[i]
    blades = [(math.radians(aim + (k - 2) * spread * 0.92), long * (0.7, 0.92, 1, 0.9, 0.64)[k], (21, 26, 28, 26, 20)[k]) for k in range(5)]
    blades = [blades[k] for k in (0, 4, 1, 3, 2)]
    bend = (-16, 12, 30, 24, 10, -16, -16)[i]
    for a, far, wide in blades:
        tongue(c, OX, OY, a, far + 5, wide + 2.8, bend, (INK,))
    for a, far, wide in blades:
        tongue(c, OX, OY, a, far + 2.6, wide + 1.8, bend, (INK,))
        tongue(c, OX, OY, a, far, wide, bend, (TEAL, SEA))
        tongue(c, OX - math.sin(a) * -wide * 0.18, OY - math.cos(a) * wide * 0.18, a, far * 0.94, wide * 0.66, bend, (AQUA, MINT))
        last = None
        for k in range(11):  # its rib
            t = k / 10 * 0.8
            q = OX + math.cos(a) * far * t - math.sin(a) * bend * t * t, OY + math.sin(a) * far * t + math.cos(a) * bend * t * t
            if last:
                near_line(c, *last, *q, 1.5 * (1 - t) + 0.5, FOAM)
            last = q
    disc(c, OX, OY, 12, ((1, INK), (0.84, TEAL), (0.6, SEA)))
    if i == 2:  # water that it throws before it
        for k in range(6):
            a = math.radians(-60 + k * 20)
            tongue(c, OX + math.cos(a) * 132, OY + math.sin(a) * 90, a, 34, 9, 6, (SEA, MINT, WHITE))
    if i > 4:
        c.on &= shards((i - 4) * 0.33, 22, 6)
    c.ink(INK)
    return c


FOOT = OY + 130


def geyser(i):
    c, rng = Canvas(), random.Random(12)
    tall = (120, 236, 312, 322, 300, 256, 190)[i]
    fat = (1.1, 1.16, 1, 0.92, 0.72, 0.46, 0.24)[i]
    rows, turn = [], i * 0.37
    for k in range(24):
        h = (k / 24 + turn) % 1
        u = (k * 0.618 % 1 - 0.5) * 2
        y = FOOT - h * tall * 0.76
        top = FOOT - tall * (0.97 - 0.4 * abs(u) ** 1.4)
        rows.append((OX + u * 40 * fat * (0.75 + 0.7 * h), y, -math.pi / 2 + u * (0.12 + 0.5 * h * h), min(rng.uniform(80, 130), y - top), rng.uniform(17, 26) * fat, (10 + 14 * h) * u))
    for u, k in ((-0.6, 0.8), (0.55, 0.86), (0, 1)):  # its crown
        far = tall * k * 0.5
        rows.append((OX + u * 44 * fat, FOOT - tall * k + far, -math.pi / 2 + u * 0.4, far, 30 * fat, 26 * u + 8 * math.sin(i * 1.7)))
    for k in range(9):
        u = (k / 8 - 0.5) * 2
        rows.append((OX + u * 60 * (0.4 + 0.6 * fat), FOOT + 3 - 8 * u * u, -math.pi / 2 + u * 1.15, rng.uniform(40, 66) * (0.5 + 0.5 * fat), 14 * (0.4 + 0.6 * fat), 22 * u))
    q = np.clip((FOOT + 2 - YY) / tall, 0, 1)
    for share, tone in WATER:
        if share > 0.5:
            c.put((YY < FOOT + 3) & (q < 0.8) & (np.abs(XX - OX) < (54 * share - 8) * fat * (1 - 0.6 * q ** 2)), tone)
        flames(c, [row for row in rows if row[3] > 8], ((share, tone),))
    c.ink(INK)
    for k in range(3):  # strands that wind up in it
        a = q * 8 - turn * 5 + k * 2.1
        line = np.abs(XX - OX - 44 * fat * np.sin(a))
        c.put(c.on & (q > 0.02) & (q < 0.76) & (np.cos(a) > 0) & (line < 3.2 * np.cos(a) * fat + 0.6), FOAM)
    if i > 3:
        c.on &= shards((i - 3) * 0.26, 30, 5)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(23)
    r = (42, 70, 86, 98, 108, 116)[i]
    thin = (1, 1, 0.9, 0.72, 0.52, 0.32)[i]
    rows = []
    for k in range(15):
        a = k / 15 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.12 if i < 2 else 0.58 + 0.06 * i)
        rows.append((OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.44, 0.92) * thin, 23 * thin, -26 if k % 4 else 18))
    a, d = np.arctan2((YY - OY) / 0.86, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.86)
    for share, tone in WATER:
        flames(c, rows, ((share, tone),))
        if i < 2:
            disc(c, OX, OY, r * 0.84 * share ** 0.55, ((1, tone),))
        else:
            inner = r * (0.56 + 0.06 * i) + 3 * np.sin(a * 8 + i)
            c.put((d > inner + 7 * (1 - share) * thin) & (d < inner + 25 * thin * (0.75 + 0.25 * np.sin(a * 5 - i)) * share), tone)
    if i > 3:
        c.on &= shards((i - 3) * 0.24, 20, 7)
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2, (21, 18, 14, 10)[i], (6.4, 5.4, 4.4, 3.2)[i], (3, -3, 2, 0)[i], (SEA, MINT, WHITE))
    c.ink(INK)
    return c


def main():
    counts = {'pool': (pool, 9), 'head': (head, 9), 'fin': (fin, 7), 'geyser': (geyser, 7), 'burst': (burst, 6), 'drop': (drop, 4)}
    bake('water-wyrm', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'back': [(body, i, False) for i in range(12)], 'front': [(body, i, True) for i in range(12)]})


if __name__ == '__main__':
    main()
