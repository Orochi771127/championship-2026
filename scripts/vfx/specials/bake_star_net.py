"""Bakes the constellation of the star-thunder beetle's special (MA12, move 178) into the pixel part pack `star-net`.

    python scripts/vfx/specials/bake_star_net.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  star              one of its shell's golden stars with a cyan heart: flies and twinkles (4)
  beetle            a stag beetle of night sky with a golden rim, its stars joined by lines: only lines (3), the sky fills it (1),
                    twinkles (2), lightning runs along the lines from its tail to its jaws (4), all of it lit (2), it tips over
                    to the viewer and falls (3); 15. Its pivot is its middle
  net-back, net-front    a net of light with stars at its hem, the half behind the foe and the half before it: wide in the air (1),
                    comes down (1), lies on the foe (1), drawn tight and live (2), goes to pieces (3); 8 each, pivot on the floor
  burst             the blow: forked lightning and stars, hollow (7)
  spark, mote       lightning (4), small stars (4)
"""
import math
import random

import numpy as np

from bake_thunder_paw import jag
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, NIGHT, NAVY, ROYAL, AZURE = rgb('0c0e22', '141a4a', '20308a', '3450c4', '6a92f4')
UMBER, BRONZE, GOLD, SUN, CREAM = rgb('5e3a10', 'b0741e', 'f4b838', 'ffdc6c', 'fff8d2')
TEAL, CYAN, SKY, WHITE = rgb('0c78b8', '26ccf6', 'a0f0ff', 'ffffff')
LEAF, LIME = rgb('2f6a38', '8cc84c')

# The right half of the beetle, seen from above, its jaws up: the places of its stars and the lines between them.
HALF = {'tip': (30, -176), 'bow': (84, -142), 'tooth': (40, -118), 'root': (32, -64), 'neck': (54, -28), 'hip': (58, 22), 'flank': (62, 72),
        'knee1': (100, -46), 'foot1': (122, -92), 'knee2': (114, 26), 'foot2': (146, 62), 'knee3': (102, 92), 'foot3': (122, 140)}
MIDDLE = {'brow': (0, -54), 'back': (0, 6), 'tail': (0, 130)}
LINES = [('tail', 'flank'), ('flank', 'hip'), ('hip', 'back'), ('tail', 'back'), ('hip', 'neck'), ('neck', 'root'), ('back', 'brow'), ('brow', 'root'), ('flank', 'knee3'), ('knee3', 'foot3'),
         ('hip', 'knee2'), ('knee2', 'foot2'), ('neck', 'knee1'), ('knee1', 'foot1'), ('root', 'bow'), ('bow', 'tooth'), ('bow', 'tip')]


def star_at(c, x, y, r, turn=0.0, lit=0, ink=True):
    """A five-pointed star of gold, each point half in the light, with a cyan heart."""
    p = lambda k, rr: (x + math.cos(turn - math.pi / 2 + k * math.pi / 5) * rr, y + math.sin(turn - math.pi / 2 + k * math.pi / 5) * rr)
    ring = lambda rr: [p(k, rr if k % 2 == 0 else rr * 0.5) for k in range(10)]
    if ink:
        c.poly(ring(r + 3.4), INK)
    c.poly(ring(r), SUN if lit else GOLD)
    for k in range(0, 10, 2):
        a = turn - math.pi / 2 + k * math.pi / 5
        side = 1 if math.cos(a + math.pi / 2) * -0.6 + math.sin(a + math.pi / 2) * -0.8 < 0 else -1
        c.poly([p(k, r), p(k + side, r * 0.5), (x, y)], GOLD if lit else BRONZE)
    if r > 6:
        c.poly([p(k, (r if k % 2 == 0 else r * 0.5) * 0.5) for k in range(10)], WHITE if lit else CYAN)


def limb(c, points, widths, tones):
    """A bent limb through some points, layer by layer: dark whole, then lighter and more to the upper left."""
    row = []
    pts = [points[0], *points, points[-1]]
    for k in range(1, len(pts) - 2):
        for j in range(12):
            t = j / 12
            q = [0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3) for a, b, d, e in zip(*pts[k - 1:k + 3])]
            row.append(q)
    row.append(points[-1])
    n = len(row) - 1
    for share, off, tone in tones:
        for k, (p, q) in enumerate(zip(row, row[1:])):
            w = np.interp(k / n, np.linspace(0, 1, len(widths)), widths)
            near_line(c, p[0] - w * off, p[1] - w * off, q[0] - w * off, q[1] - w * off, max(0.8, w * share), tone)


def beetle(i):
    flat, lit = ((0.8, 0.52, 0.3)[i - 12] if i > 11 else 1), i > 9
    at = lambda name, s=1: (OX + s * (HALF.get(name) or MIDDLE[name])[0] * (1 + 0.14 * (1 - flat)), OY + ((HALF.get(name) or MIDDLE[name])[1] + 20) * flat)
    c = Canvas()
    if i > 2:
        body = Canvas()
        coat = ((1, 0, NIGHT), (0.66, 0.16, NAVY), (0.26, 0.42, ROYAL)) if not lit else ((1, 0, NAVY), (0.66, 0.16, ROYAL), (0.26, 0.42, AZURE))
        for s in (-1, 1):
            for legs in (('neck', 'knee1', 'foot1'), ('hip', 'knee2', 'foot2'), ('flank', 'knee3', 'foot3')):
                limb(body, [at(n, s) for n in legs], (10, 9, 4), coat)
            limb(body, [at('root', s), at('bow', s), at('tip', s)], (17, 15, 12, 4), coat)
            limb(body, [at('bow', s), at('tooth', s)], (15, 10, 4), coat)
        def oval(x, y, w, h, p, tones):
            for share, off, tone in tones:
                body.put(np.abs((XX - OX - x + w * off * 0.7) / (w * share)) ** p + np.abs((YY - OY - (y + 20 - h * off * 0.7) * flat) / (h * share * flat)) ** p < 1, tone)
        back = ((1, 0, NIGHT), (0.86, 0.06, NAVY), (0.56, 0.24, ROYAL), (0.2, 0.62, AZURE)) if not lit else ((1, 0, NAVY), (0.86, 0.06, ROYAL), (0.5, 0.26, AZURE), (0.18, 0.62, SKY))
        for s in (-1, 1):  # wings of leaf green look out from under its shell
            limb(body, [(OX + s * 34, OY + 96 * flat), (OX + s * 62, OY + 138 * flat), (OX + s * 52, OY + 168 * flat)], (20, 14, 3), ((1, 0, LEAF), (0.5, 0.2, LIME)))
        oval(0, 66, 66, 72, 2.3, back)
        oval(0, -14, 60, 26, 2.6, back)
        oval(0, -52, 42, 20, 2.8, back)
        edge = body.on.copy()
        for _ in range(3):
            edge &= ~grown(~edge)
        rng = random.Random(3)
        for _ in range(60):  # the stars of the night in it
            x, y = rng.uniform(OX - 90, OX + 90), rng.uniform(OY - 150, OY + 140 * flat)
            r = rng.choice((1.1, 1.6, 2.2))
            m = (np.abs(XX - x) + np.abs(YY - y) < r) & edge
            body.put(m, rng.choice((AZURE, SKY, WHITE, SUN)))
        c.put(grown(body.on), INK)
        c.put(body.on, SUN if lit else GOLD)
        c.rgb[edge] = body.rgb[edge]
        shade = body.on & ~edge & (np.roll(edge, (2, 2), (0, 1)) | np.roll(edge, (2, 0), (0, 1)))
        c.put(shade, BRONZE if not lit else GOLD)
        near_line(c, OX, OY + 26 * flat, OX, OY + 150 * flat, 2.4, UMBER)
        near_line(c, OX - 0.6, OY + 28 * flat, OX - 0.6, OY + 148 * flat, 1.2, GOLD)
    # The lines, from its tail up to its jaws.
    order = sorted(LINES, key=lambda l: -(at(l[0])[1] + at(l[1])[1]))
    n, rng = len(order), random.Random(i)
    shown = (0.34, 0.7, 1)[i] if i < 3 else 1
    front = (i - 5) / 4 if 6 <= i < 10 else -1
    for k, (a, b) in enumerate(order):
        if (k + 1) / n > shown + 0.02:
            continue
        for s in (-1, 1):
            p, q = at(a, s), at(b, s)
            live = lit or front >= 0 and k / n < front
            for r, tone in ((3.6, INK), (2.3, TEAL if not lit else CYAN), (1, SKY if not lit else WHITE)):
                near_line(c, *p, *q, r, tone)
            if live and (lit or k / n > front - 0.45):
                jag(c, *p, *q, 5.6, rng, (TEAL, CYAN, WHITE) if (k + i) % 3 else (BRONZE, SUN, WHITE), 5, 0.13, False, k % 3 == 0)
    c.ink(INK)
    for k, name in enumerate([*HALF, *MIDDLE]):
        for s in ((-1, 1) if name in HALF else (1,)):
            x, y = at(name, s)
            big = name in ('tip', 'back', 'tail', 'bow', 'hip')
            if i < 3 and y - OY < (1 - shown) * 300 - 170 - 40:
                continue
            star_at(c, x, y, (11.5 if big else 7.6) + 1.6 * ((k + i) % 2), 0.0 if s > 0 else 0.1, lit or front >= 0 and (OY + 150 - y) / 320 < front)
    return c


def net(i, near):
    """A net thrown over the foe: ropes of light from its crown to the hem and round it; the hem carries stars."""
    c = Canvas()
    crown, wide, deep, sag = ((-150, 150, 44, 0.1), (-150, 138, 42, 0.62), (-128, 104, 36, 1), (-120, 88, 32, 1), (-120, 88, 32, 1))[min(i, 4)]
    hem = (-112, -52, 4, 6, 6)[min(i, 4)]
    live, ropes = i in (3, 4), 14
    def at(a, t):
        w = math.sin(min(1, t) * math.pi / 2) ** (0.75 + 0.1 * sag) * (1 + (0.12 * max(0, t - 0.8) * 5 if i == 2 else 0))
        y = crown + (hem - crown) * (1 - math.cos(t * math.pi / 2)) ** (1.0 if i else 0.8)
        return OX + math.cos(a) * wide * w, OY + y + math.sin(a) * deep * w
    rng = random.Random(i * 3 + near)
    angles = [(k + 0.5) / ropes * math.tau for k in range(ropes)]
    mine = lambda a: (math.sin(a) > 0) == near
    tones = ((3.4, INK), (2.2, TEAL if not near else CYAN), (1, CYAN if not near else WHITE)) if not live else ((3.6, INK), (2.6, CYAN), (1.3, WHITE))
    for r, tone in tones:  # the ropes run slanting, left and right by turns: a mesh of diamonds
        for turn in (-1, 1):
            for a in angles:
                row = [(b, at(b, t)) for t in np.linspace(0.06, 1, 22) for b in [a + turn * 0.92 * (t - 1)]]
                for (b, p), (d, q) in zip(row, row[1:]):
                    if mine((b + d) / 2):
                        near_line(c, *p, *q, r * 0.9, tone)
        hem_row = [(a, at(a, 1 - 0.035 * abs(math.sin(a * ropes / 2 + math.pi / 2)))) for a in np.linspace(0, math.tau, ropes * 8 + 1)]
        for (a, p), (b, q) in zip(hem_row, hem_row[1:]):
            if mine((a + b) / 2):
                near_line(c, *p, *q, r * 1.3, tone if tone is INK else BRONZE if r > 2 else SUN)
    if live:
        for k in range(5 if near else 6):
            a = rng.choice([a for a in angles if mine(a)])
            t = rng.uniform(0.2, 0.7)
            jag(c, *at(a, t), *at(a + rng.uniform(-0.3, 0.3), t + 0.3), 4.4, rng, (TEAL, CYAN, WHITE) if k % 2 else (BRONZE, SUN, WHITE), 4, 0.2, False, True)
    c.ink(INK)
    for k, a in enumerate(angles):
        if mine(a):
            star_at(c, *at(a, 1), 9.5 + (k + i) % 2, 0.2 * k, live)
            if k % 2 == 0:
                star_at(c, *at(a, 0.6), 5.6, 0, live)
    if near and i < 6:
        star_at(c, OX, OY + crown, 14, 0, live or i < 2)
    if i > 4:
        c.on &= shards((i - 4) * 0.25, 26, 5 + near)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (58, 92, 104, 112, 119, 125, 129)[i]
    for k in range(15):
        a = k / 15 * math.tau + rng.uniform(-0.08, 0.08)
        r0, r1 = r * (0.05 if i < 2 else 0.42 + 0.08 * i), r * rng.uniform(0.92, 1.3)
        jag(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * 0.86, OX + math.cos(a) * r1, OY + math.sin(a) * r1 * 0.86, (10, 11, 9, 7, 5, 3.6, 2.4)[i], rng, (TEAL, CYAN, WHITE) if k % 3 else (BRONZE, GOLD, CREAM), 5, 0.13, True, i < 5)
    c.ink(INK)
    if i < 2:
        for rr, tone in ((r * 0.86, INK), (r * 0.8, GOLD), (r * 0.66, SUN), (r * 0.46, WHITE)):
            c.poly([(OX + math.cos(k * math.pi / 5 - math.pi / 2) * rr * (1 if k % 2 == 0 else 0.56), OY + math.sin(k * math.pi / 5 - math.pi / 2) * rr * (1 if k % 2 == 0 else 0.56)) for k in range(10)], tone)
    else:
        for k in range(7):
            a = k / 7 * math.tau + 0.3
            star_at(c, OX + math.cos(a) * r * (0.72 + 0.09 * i), OY + math.sin(a) * r * (0.72 + 0.09 * i) * 0.86, (0, 0, 15, 14, 12, 9, 6)[i], i * 0.4 + k, i < 4)
    return c


def star(i):
    c = Canvas()
    star_at(c, OX, OY, (13, 15, 13, 10)[i], (0, 0.3, 0.6, 0.9)[i], i % 2)
    return c


def spark(i):
    c, a, r = Canvas(), i * 1.1 + 0.4, (17, 15, 12, 8)[i]
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, (4.2, 3.6, 3, 2.2)[i], random.Random(i + 2), (TEAL, CYAN, WHITE) if i % 2 == 0 else (BRONZE, SUN, WHITE), 3, 0.3)
    c.ink(INK)
    return c


def mote(i):
    c, r = Canvas(), (8, 6.4, 4.6, 3)[i]
    for rr, tone in ((r, GOLD if i % 2 else CYAN), (r * 0.5, WHITE)):
        c.put((np.abs(XX - OX) ** 0.7 + np.abs(YY - OY) ** 0.7) < rr ** 0.7, tone)
    c.ink(INK)
    return c


def main():
    counts = {'star': (star, 4), 'beetle': (beetle, 15), 'burst': (burst, 7), 'spark': (spark, 4), 'mote': (mote, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('star-net', {**clips, 'net-back': [(net, i, False) for i in range(8)], 'net-front': [(net, i, True) for i in range(8)]})


if __name__ == '__main__':
    main()
