"""Bakes the ghost fires of the gold knight's special (AW30, move 475) into the pixel part pack `ghost-fires`.

    python scripts/vfx/specials/bake_ghost_fires.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ghost             a tall blue fire that wears the knight's golden helmet; it stands on the floor 100 below the pivot: shoots up
                    (3), burns (4), its eyes flare (1), white-hot (1), goes out (3); 12
  low, side         a stroke of a sword from fire to fire, level or rising to the left: runs (1), whole (1), a glowing line (2),
                    burns high (3), dies (1); 8 each
  burst             the blow: blue flames that leap up in a ring, hollow (7)
  wisp, ember       small ghost fires that fly, and sparks (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, NAVY, DEEP, BLUE, AZURE, CYAN, WHITE = rgb('0a0c22', '101a5c', '0c34b4', '1260ec', '1ea4fa', '3cecff', 'f0ffff')
PITCH, STEEL, ASH = rgb('16141c', '2e2c3a', '504c60')
UMBER, BRONZE, OCHRE, GOLD, CREAM = rgb('54340e', '94661e', 'cc9838', 'f2c860', 'fff2b8')
FLOOR = OY + 100
FIRE, HOT = (NAVY, DEEP, BLUE, AZURE), (DEEP, AZURE, CYAN, WHITE)


def flames(c, rows, tones, shrink=.2):
    """Many tongues that melt into one body: first all of them dark, then all of them lighter and smaller."""
    for k, tone in enumerate(tones):
        for x, y, a, long, wide, curl in rows:
            w, l = wide * (1 - shrink * 1.25 * k), long * (1 - shrink * .8 * k)
            if w > 1:
                tongue(c, x - math.cos(a) * 0, y - 5 * k * .6, a, l, w, curl * (1 - .1 * k), (tone,))


def helmet(c, x, y, s, flare):
    p = lambda m, pts: [(x + m * px * s, y + py * s) for px, py in pts]
    def plate(m, pts, tone, light=None, inner=.72):
        c.poly(p(m, pts), tone)
        if light is not None:
            mx, my = sum(q[0] for q in pts) / len(pts), sum(q[1] for q in pts) / len(pts)
            c.poly(p(m, [(mx + (a - mx) * inner - m * .8, my + (b - my) * inner - 1) for a, b in pts]), light)
    n = Canvas()
    old, c = c, n
    horn = lambda x0, y0, x1, y1, x2, y2, w: [(x0 - w, y0 + 3), (x1 - w * .9, y1), (x2, y2), (x1 + w * .7, y1 + w * .9), (x0 + w, y0 + 5)]
    for m in (1, -1):  # horns of gold that sweep up, the outer first
        a, b = (OCHRE, GOLD) if m < 0 else (BRONZE, OCHRE)
        plate(m, horn(27, -8, 43, -26, 50, -62, 8), a, b, .66)
        plate(m, horn(18, -20, 27, -42, 28, -78, 7.5), a, b, .66)
    plate(1, [(-7, -22), (-6, -58), (0, -92), (6, -58), (7, -22)], OCHRE)
    plate(1, [(-6, -24), (-5, -58), (0, -86), (0, -24)], GOLD)
    plate(1, [(-4.4, -34), (-3.4, -58), (-1, -74), (-1.6, -34)], CREAM)
    for m in (1, -1):
        a, b, d = (OCHRE, GOLD, CREAM) if m < 0 else (BRONZE, OCHRE, GOLD)
        plate(m, [(0, -34), (16, -31), (28, -18), (32, 0), (29, 20), (16, 39), (6, 50), (0, 52)], a)  # the bowl and the jaw
        plate(m, [(0, -31), (14, -28), (24, -16), (26, -6), (12, -10), (0, -4)], b)
        plate(m, [(4, -28), (12, -25), (20, -15), (10, -15), (4, -12)], d)
        plate(m, [(3, -3), (12, -7), (29, -4), (28, 9), (14, 14), (4, 10)], PITCH)  # the visor
        plate(m, [(5, 14), (14, 18), (27, 13), (25, 21), (14, 36), (6, 45), (3, 45)], b)
        plate(m, [(7, 18), (14, 21), (22, 18), (14, 31), (8, 38)], d if m < 0 else GOLD)
        for k in range(3):  # breathing slits
            plate(m, [(6 + k * 5, 24 - k), (8.4 + k * 5, 24 - k), (7.6 + k * 4.4, 36 - k * 4), (5.8 + k * 4.4, 36 - k * 4)], PITCH)
        plate(m, [(5, 3), (24, -3), (25, 3), (15, 8), (7, 7)] if not flare else [(4, 3), (29, -9), (34, -3), (17, 10), (6, 9)], AZURE if not flare else CYAN)
        plate(m, [(8, 3.4), (22, -.6), (20, 3), (12, 5.6)] if not flare else [(7, 3), (27, -5), (22, 3), (12, 7)], CYAN if not flare else WHITE)
    plate(1, [(-3, -12), (3, -12), (2.4, 34), (0, 40), (-2.4, 34)], UMBER)
    plate(1, [(-2.4, -12), (0, -12), (0, 36), (-1.6, 32)], CREAM)
    n.ink(INK)
    old.rgb[n.on], old.on[n.on] = n.rgb[n.on], True


def ghost(i):
    c, rng = Canvas(), random.Random(3)
    tall = (.32, .7, 1.1, 1, 1, 1, 1, 1.05, 1.1, .8, .5, .24)[i]
    hot = i == 8
    f = i % 4
    rows = []
    for k, (x, l, w) in enumerate(((-36, 58, 13), (37, 64, 13), (-27, 132, 21), (28, 144, 21), (-18, 214, 27), (17, 236, 27), (-6, 240, 30), (5, 258, 32))):
        beat = math.sin(f * math.pi / 2 + k * 2.1)
        rows.append((OX + x, FLOOR - 4, -math.pi / 2 + x * (.012 if l < 70 else .0042), l * tall * (1 + .07 * beat), w, (10 if k % 2 else -10) * (1 + beat * .7)))
    for k in range(8):  # small flames that break away from its sides
        m, h = (1 if k % 2 else -1), 30 + k * 23
        if h * 1.2 < 250 * tall:
            beat = math.sin(f * math.pi / 2 + k * 1.7)
            rows.append((OX + m * (25 - k * 1.2), FLOOR - h, -math.pi / 2 + m * (.92 - k * .05 + .12 * beat), 60 - k * 2 + 7 * beat, 12, 17 * -m))
    flames(c, rows, HOT if hot else FIRE)
    if i < 9 and i != 0:  # crescents of bright fire inside, as in his cape
        for k, (x, y, r) in enumerate(((-15, 36, 15), (17, 64, 15), (-9, 216, 13), (13, 188, 11), (12, 24, 11))):
            y = FLOOR - y * tall - 4 * math.sin(f * math.pi / 2 + k)
            m = 1 if k % 2 else -1
            c.put((np.hypot(XX - OX - x, (YY - y) / 1.5) < r) & (np.hypot(XX - OX - x + m * r * .62, (YY - y + 5) / 1.5) > r * .9) & c.on, CYAN if not hot else WHITE)
    c.ink(INK)
    if 0 < i < 10:
        helmet(c, OX, FLOOR - 112 * min(tall, 1) - (6 if i == 2 else 0) + (0, 1, 0, -1)[f], .98, i in (7, 8))
    if i > 8:
        c.on &= shards((i - 8) * .2, 26, 9)
    c.ink(INK)
    return c


ENDS = {'low': ((-112, 6), (112, 6), 16), 'side': ((52, 64), (-52, -64), 14)}


def stroke(kind, i):
    c, ((x0, y0), (x1, y1), bow) = Canvas(), ENDS[kind]
    long = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / long, (y1 - y0) / long
    X, Y = XX - OX, YY - OY
    k = ((X - x0) * ux + (Y - y0) * uy) / long
    v = -(X - x0) * uy + (Y - y0) * ux
    v = v - bow * np.sin(np.clip(k, 0, 1) * math.pi) + bow * .5
    if i < 4:
        lo, hi, wide = ((-.02, .66, 12), (-.05, 1.05, 17), (.0, 1.0, 5.4), (.0, 1.0, 6.4))[i]
        q = np.clip((k - lo) / (hi - lo), 0, 1)
        shape = np.sin(q ** (1.7 if i < 2 else 1) * math.pi) ** .7
        for share, tone in ((1, DEEP), (.76, AZURE), (.54, CYAN), (.32, WHITE)) if i < 2 else ((1, BLUE), (.66, CYAN), (.34, WHITE)):
            c.put((k > lo) & (k < hi) & (np.abs(v) < wide * share * shape), tone)
        if i > 1:
            for n in range(7):
                t = (n + .5 + .3 * (i == 3)) / 7.4
                off = bow * math.sin(t * math.pi) - bow * .5
                tongue(c, OX + x0 + ux * long * t - uy * off, OY + y0 + uy * long * t + ux * off, -math.pi / 2, 17 + 5 * ((n + i) % 2), 4.6, 4, (BLUE, AZURE, CYAN))
    else:
        rng, rows = random.Random(5), []
        high = {4: 1.1, 5: 1, 6: .7, 7: .4}[i]
        for n in range(17):
            t = (n + .5) / 17
            off = bow * math.sin(t * math.pi) - bow * .5
            rows.append((OX + x0 + ux * long * t - uy * off, OY + y0 + uy * long * t + ux * off + 7, -math.pi / 2 + rng.uniform(-.2, .2), (52 if kind == 'low' else 74) * high * rng.uniform(.62, 1.1), 11, rng.uniform(-9, 9)))
        flames(c, rows, (NAVY, BLUE, CYAN, WHITE) if i < 6 else FIRE, .22)
        if i == 7:
            c.on &= shards(.45, 15, 6)
    c.ink(INK)
    return c


def burst(i):
    """Blue flames that leap out of a ring and lick upwards."""
    c, rng, rows = Canvas(), random.Random(8), []
    r = (46, 74, 84, 94, 103, 111, 117)[i]
    n = 24
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-.08, .08)
        start = r * (.25 if i < 2 else .54 + .07 * i)
        up = a - .5 * math.cos(a) * (1 if math.sin(a) < .8 else 0)
        rows.append((OX + math.cos(a) * start, OY + math.sin(a) * start * .92, up, r * (.5 + .3 * max(0, -math.sin(a)) + rng.uniform(0, .22)) * (1 if i < 4 else .66), (22, 21, 15, 12, 8.5, 6, 4)[i], 9 * (1 if k % 2 else -1)))
    if i < 2:
        flames(c, rows, (DEEP, BLUE, AZURE, CYAN), .16)
        a = np.arctan2(YY - OY, XX - OX)
        q = np.hypot(XX - OX, (YY - OY) / .92) / (1 + .22 * np.abs(((a * 9 / math.tau + .2) % 1) * 2 - 1))
        for share, tone in ((.72, CYAN), (.54, WHITE)):
            c.put(q < r * share, tone)
    else:
        for k, row in enumerate(rows):
            tongue(c, *row, (DEEP, AZURE, WHITE) if k % 2 else (NAVY, BLUE, CYAN) if k % 4 else (BRONZE, GOLD, CREAM))
    c.ink(INK)
    return c


def wisp(i):
    c = Canvas()
    rows = [(OX - 8, OY + 16, -math.pi / 2 - .12, 34 + 4 * (i % 2), 11, (8, -8, 5, -5)[i]), (OX + 8, OY + 16, -math.pi / 2 + .12, 38 - 4 * (i % 2), 11, (-8, 8, -5, 5)[i]), (OX, OY + 18, -math.pi / 2, 56 + (0, 5, 2, 6)[i], 15, (9, -7, -9, 7)[i])]
    flames(c, rows, FIRE, .2)
    c.ink(INK)
    for m in (-1, 1):  # two eyes already look out of it
        c.poly([(OX + m * 2, OY + 6), (OX + m * 10, OY + 1), (OX + m * 9, OY + 7), (OX + m * 4, OY + 9)], WHITE)
    return c


def ember(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2 + .1, (24, 20, 15, 9)[i], (7, 6, 4.6, 3)[i], (5, -5, 4, -3)[i], ((BLUE, CYAN, WHITE), (DEEP, AZURE, CYAN))[i > 1])
    c.ink(INK)
    return c


def main():
    counts = {'ghost': (ghost, 12), 'burst': (burst, 7), 'wisp': (wisp, 4), 'ember': (ember, 4)}
    bake('ghost-fires', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, **{kind: [(stroke, kind, i) for i in range(8)] for kind in ENDS}})


if __name__ == '__main__':
    main()
