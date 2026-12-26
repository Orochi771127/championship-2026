"""Bakes the horn out of the stars of the merry dragon's special (GR32, move 151) into the pixel part pack `horn-meteor`.

    python scripts/vfx/specials/bake_horn_meteor.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  star              a shooting star that falls down to the right, its head is the pivot (4)
  pop               where it strikes (5)
  mark              a golden star that opens on the floor (4)
  meteor            the giant golden horn point first, with a mane and a tail of blue and golden fire; its point is 78 right
                    of the pivot and 146 below (4)
  stuck             the horn in the floor, it stands 60 below the pivot: white (1), gold (1), to pieces (4); 6
  crater            a pit in the shape of a star: torn (2), glows (2), cools (2), breaks up (4); 10
  burst             the blow: stars and fire thrown out, hollow (7)
  shard, spark      pieces of horn and little stars that turn (4 each)
  twinkle           a star that lights up in the sky (5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, NAVY, BLUE, AZURE, SKY, ICE = rgb('10122c', '18235c', '1f3a9e', '2456e0', '3f90ff', '7cd0ff', 'd6f2ff')
UMBER, OCHRE, AMBER, GOLD, YOLK, PALE, WHITE = rgb('7c4812', 'bf7a1c', 'eaa028', 'ffc93c', 'ffe678', 'fff6c8', 'ffffff')
ROCK, STONE, LIGHT = rgb('343a5e', '5a6490', '98a6cc')
DOWN = math.radians(62)


def star_points(x, y, r, turn=0.0, flat=1.0, inner=0.46, n=5):
    return [(x + math.cos(turn - math.pi / 2 + k * math.pi / n) * r * (inner if k % 2 else 1), y + math.sin(turn - math.pi / 2 + k * math.pi / n) * r * (inner if k % 2 else 1) * flat) for k in range(2 * n)]


def solid_star(c, x, y, r, turn, tones, flat=1.0):
    """A star with five cut arms: every arm has a light and a dark side."""
    p = star_points(x, y, r, turn, flat)
    c.poly(p, tones[0])
    for k in range(0, 10, 2):
        for other in (-1, 1):
            side = p[(k + other) % 10]
            nx, ny = (p[k][0] + side[0]) / 2 - x, (p[k][1] + side[1]) / 2 - y
            c.poly([(x, y), p[k], side], tones[2] if nx * -0.6 + ny * -0.8 > r * 0.12 else tones[1] if nx * -0.6 + ny * -0.8 > -r * 0.34 else tones[0])
    q = star_points(x - r * 0.05, y - r * 0.06, r * 0.36, turn, flat)
    c.poly(q, tones[3])


def horn(c, x, y, a, long, wide, curl, lit=False, bite=0.0):
    """A horn from its root at (x, y) along `a`, wound round with grooves; `bite`: how much of its point is in the ground."""
    ux, uy = math.cos(a), math.sin(a)
    k = ((XX - x) * ux + (YY - y) * uy) / long
    t = np.clip(k, 0, 1)
    q = -(XX - x) * uy + (YY - y) * ux - curl * np.sin(t * math.pi) * 1.0
    ring = k * 4.2 + 1.8 * k * k - 0.95 * (q / wide)  # the grooves run aslant round it
    w = wide * (1 - t) ** 0.92 * (1 + 0.07 * np.abs(np.sin(ring * math.pi)))
    on = (k > -0.02 - 0.05 * (1 - (q / wide) ** 2)) & (k < 1 - bite) & (np.abs(q) < w)
    s = q / np.maximum(w, 0.5)  # 1 is the left lower side when it points down to the right
    tones = (AMBER, GOLD, YOLK, PALE, WHITE) if lit else (UMBER, OCHRE, AMBER, GOLD, YOLK)
    c.put(on, tones[0])
    c.put(on & (s > -0.72), tones[1])
    c.put(on & (s > -0.4), tones[2])
    c.put(on & (s > -0.05) & (s < 0.86), tones[3])
    c.put(on & (s > 0.3) & (s < 0.66), tones[4])
    c.put(on & (s > 0.4) & (s < 0.54) & (np.sin(k * 40) > -0.4), WHITE)
    turn = ring % 1
    c.put(on & (turn < 0.1), tones[0])
    c.put(on & (turn > 0.1) & (turn < 0.2) & (s > -0.5), tones[3])
    c.put(on & (turn > 0.1) & (turn < 0.18) & (s > 0.05), WHITE if lit else PALE)
    c.put(on & (turn > 0.86) & (s < 0.7), tones[1])


def mane(c, x, y, a, wide, i, share=1.0, fan=0.3):
    """White, blue and golden tufts round the root of the horn, blown back and out: long ones behind, short ones over its edge."""
    ux, uy, back = math.cos(a), math.sin(a), a + math.pi
    for row, (n, long, thick, reach, ahead) in enumerate(((9, 104, 15, 1.25, -14), (8, 78, 13, 1.2, 0), (9, 46, 10, 1.12, 13))):
        for k in sorted(range(n), key=lambda k: -abs(k - (n - 1) / 2)):
            u = (k / (n - 1) - 0.5) * 2
            px, py = x - uy * u * wide * reach + ux * (ahead + 10 * (1 - u * u)), y + ux * u * wide * reach + uy * (ahead + 10 * (1 - u * u))
            tones = ((NAVY, BLUE, AZURE), (SKY, ICE, WHITE), (OCHRE, GOLD, PALE), (NAVY, BLUE, SKY))[(k + row) % 4 if row else 3 * (k % 2)]
            tongue(c, px, py, back - u * (fan if row else fan * 0.75) + 0.06 * math.sin(i * 1.57 + k + row), long * share * (0.8 + 0.3 * ((k * 5 + row) % 3) / 2), thick, -10 * u, tones)


def star(i):
    c, rng = Canvas(), random.Random(i)
    back = DOWN + math.pi
    for k, (da, long, wide, tones) in enumerate(((0.0, 118, 14, (NAVY, BLUE, AZURE)), (0.16, 86, 9, (BLUE, AZURE, SKY)), (-0.16, 92, 9, (NAVY, AZURE, ICE)), (0.02, 80, 8, (AMBER, GOLD, PALE)))):
        tongue(c, OX, OY, back + da + 0.03 * math.sin(i * 1.6 + k), long * (1 + 0.07 * math.sin(i * 2.3 + k)), wide, 7 * math.sin(i * 1.57 + k), tones)
    solid_star(c, OX, OY, 24, i * math.tau / 20, (OCHRE, GOLD, YOLK, WHITE))
    for k in range(4):
        d, o = rng.uniform(50, 120), rng.uniform(-14, 14)
        x, y = OX + math.cos(back) * d - math.sin(back) * o, OY + math.sin(back) * d + math.cos(back) * o
        c.put(np.abs(XX - x) + np.abs(YY - y) < 3.4, YOLK if k % 2 else ICE)
    c.ink(INK)
    return c


def pop(i):
    c = Canvas()
    r, hole = (22, 36, 44, 50, 54)[i], (0, 0, 0.6, 0.78, 0.9)[i]
    for k in range(10):
        a = k / 10 * math.tau - math.pi / 2
        start = r * (hole if hole else 0.2)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.8, a, r * (0.95 if k % 2 == 0 else 0.6) * (1 if i < 3 else 0.7), (10, 11, 8, 6, 3.4)[i], 0, (BLUE, AZURE, ICE) if k % 2 else (AMBER, GOLD, PALE))
    if not hole:
        solid_star(c, OX, OY, r * 0.8, 0, (AMBER, YOLK, PALE, WHITE), 0.9)
    c.ink(INK)
    return c


def mark(i):
    c = Canvas()
    r = (40, 74, 104, 112)[i]
    for more, tone in ((0, NAVY), (-4, GOLD), (-9, NAVY)):
        c.poly(star_points(OX, OY, r + more * 1.5, 0, 0.5, 0.44), tone)
    inner = Canvas()
    inner.poly(star_points(OX, OY, r - 20, 0, 0.5, 0.42), GOLD)
    core = Canvas()
    core.poly(star_points(OX, OY, r - 25, 0, 0.5, 0.42), GOLD)
    c.put(inner.on & ~core.on, AZURE)
    c.put(core.on, NIGHT)
    c.put(core.on & (np.sin(np.arctan2((YY - OY) * 2, XX - OX) * 5 + math.pi / 2 + math.pi) > 0.9), BLUE)
    c.ink(INK)
    return c


def meteor(i):
    c, rng = Canvas(), random.Random(3)
    ux, uy = math.cos(DOWN), math.sin(DOWN)
    tip = (OX + 78, OY + 146)
    long = 168
    x, y = tip[0] - ux * long, tip[1] - uy * long
    back = DOWN + math.pi
    # The tail: long tongues of blue fire, gold between them, pale at the heart.
    rows = [(-0.62, 146, 26, (NAVY, BLUE, AZURE)), (0.62, 142, 26, (NAVY, BLUE, AZURE)), (-0.3, 180, 30, (NAVY, BLUE, SKY)), (0.3, 176, 30, (NAVY, BLUE, SKY)), (0, 196, 30, (NAVY, AZURE, ICE)), (-0.2, 170, 17, (OCHRE, GOLD, PALE)), (0.2, 174, 17, (OCHRE, GOLD, PALE)), (0, 120, 14, (GOLD, PALE, WHITE))]
    for k, (da, far, wide, tones) in enumerate(rows):
        beat = math.sin(i * math.pi / 2 + k * 1.9)
        tongue(c, x + ux * 6 - uy * da * 60, y + uy * 6 + ux * da * 60, back + da * 0.62 + 0.03 * beat, min(far * (1 + 0.06 * beat), 196), wide, 13 * math.sin(i * math.pi / 2 + k * 1.3), tones)
    # Air that burns along its sides, from the point back.
    for side in (-1, 1):
        for k in range(3):
            px, py = tip[0] - ux * (14 + 34 * k) - uy * side * (12 + 12 * k), tip[1] - uy * (14 + 34 * k) + ux * side * (12 + 12 * k)
            bow = 17 * math.sin(math.pi * min(1, (14 + 34 * k) / long))
            px, py = px - uy * bow, py + ux * bow
            tongue(c, px, py, back - side * (0.2 + 0.05 * math.sin(i * 1.57 + k)), 74 + 6 * math.sin(i * 2 + k), 7, side * 6, (BLUE, SKY, WHITE) if k % 2 == 0 else (NAVY, AZURE, ICE))
    horn(c, x, y, DOWN, long, 39, 21)
    mane(c, x, y, DOWN, 39, i)
    for k in range(9):  # stars that it loses
        d, o = rng.uniform(70, 185), rng.uniform(-46, 46)
        d = (d + i * 12 - 70) % 116 + 70
        px, py = x - ux * d - uy * o, y - uy * d + ux * o
        c.poly(star_points(px, py, 7 if k % 3 else 10, k + i, 1), YOLK if k % 2 else ICE)
    c.ink(INK)
    return c


def stuck(i):
    c, FOOT = Canvas(), OY + 60
    a = math.radians(70)
    long = 196
    x, y = OX - math.cos(a) * long * 0.8, FOOT - math.sin(a) * long * 0.8
    horn(c, x, y, a, long, 40, 21, i == 0, 0.2)
    c.on &= YY < FOOT + 3
    mane(c, x, y, a, 40, i, 0.66, 0.5)
    for k in range(9):  # torn floor round it
        u = (k / 8 - 0.5) * 2
        c.poly([(OX + u * 38 - 9, FOOT + 10 - 5 * u * u), (OX + u * 44, FOOT - 12 - 7 * ((k * 5) % 3) * (1 - abs(u))), (OX + u * 38 + 10, FOOT + 10 - 5 * u * u)], STONE if k % 2 else ROCK)
    if i > 1:
        c.on &= shards((i - 1) * 0.21, 24, 9)
    c.ink(INK)
    return c


def crater(i):
    c, rng = Canvas(), random.Random(5)
    grow = (0.6, 0.92, 1, 1, 1, 1, 1, 1, 1, 1)[i]
    glow = (3, 3, 3, 2, 1, 1, 0, 0, 0, 0)[i]
    r = 150 * grow
    # Slabs thrown up along the edge, then the pit in steps.
    edge = star_points(OX, OY, r, 0, 0.5, 0.52)
    far = []
    for k in range(10):
        (x0, y0), (x1, y1) = edge[k], edge[(k + 1) % 10]
        for s in range(3):
            t = (s + 0.5) / 3
            far.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rng.uniform(0.7, 1.25), (k + s) % 3))
    for x, y, big, kind in sorted(far, key=lambda q: q[1]):
        if y > OY + 4:
            continue
        lean = (x - OX) * 0.12
        c.poly([(x - 13 * big, y + 5), (x - 8 * big + lean, y - 17 * big), (x + 5 * big + lean, y - 21 * big), (x + 14 * big, y + 5)], ROCK)
        c.poly([(x - 12 * big, y + 4), (x - 8 * big + lean, y - 16 * big), (x + 2 * big + lean, y - 19 * big), (x + 1, y + 4)], LIGHT if kind == 0 else STONE)
    for share, dy, tone in ((1.03, 0, STONE), (0.98, 2, NIGHT), (0.86, 4, (ROCK, NAVY, OCHRE, AMBER)[glow]), (0.7, 6, (NIGHT, BLUE, GOLD, YOLK)[glow]), (0.52, 8, (NIGHT, AZURE, YOLK, PALE)[glow]), (0.32, 9, (INK, NAVY, PALE, WHITE)[glow])):
        c.poly(star_points(OX, OY + dy * grow, r * share, 0, 0.5, 0.5), tone)
    for k in range(10):  # cracks out of the arms
        a = k / 10 * math.tau - math.pi / 2
        p0, p1 = r * (0.98 if k % 2 == 0 else 0.52), r * (1.2 if k % 2 == 0 else 0.86)
        near_line(c, OX + math.cos(a) * p0, OY + math.sin(a) * p0 * 0.5, OX + math.cos(a + 0.05) * p1, OY + math.sin(a + 0.05) * p1 * 0.5, 2.2, (NIGHT, BLUE, GOLD, YOLK)[glow])
    for x, y, big, kind in sorted(far, key=lambda q: q[1]):
        if y <= OY + 4:
            continue
        c.poly([(x - 14 * big, y + 7), (x - 9 * big, y - 7 * big), (x + 6 * big, y - 9 * big), (x + 14 * big, y + 7)], ROCK)
        c.poly([(x - 9 * big, y - 7 * big), (x + 6 * big, y - 9 * big), (x + 9 * big, y - 2), (x - 11 * big, y)], LIGHT if kind else STONE)
    if i > 5:
        c.on &= shards((i - 5) * 0.21, 26, 4)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (46, 78, 76, 86, 95, 103, 109)[i]
    for k in range(20):
        a = k / 20 * math.tau - math.pi / 2
        start, point = r * (0.2 if i < 2 else 0.54 + 0.07 * i), k % 4 == 0
        tones = (AMBER, GOLD, PALE) if point else ((NAVY, BLUE, SKY), (BLUE, AZURE, WHITE), (OCHRE, GOLD, YOLK))[k % 3]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9, a, r * (1 if point else rng.uniform(0.45, 0.75)) * (1 if i < 4 else 0.66), (15, 16, 13, 11, 8, 6, 4)[i], 0 if point else 6 * (1 if k % 2 else -1), tones)
    if i < 2:
        for share, tones in ((1.1, (AMBER, GOLD, YOLK, YOLK)), (0.74, (YOLK, PALE, WHITE, WHITE))):
            solid_star(c, OX, OY, r * share, 0, tones, 0.94)
    else:
        for k in range(5):
            a = (k + 0.5) / 5 * math.tau - math.pi / 2
            d = r * (0.92 + 0.12 * i)
            solid_star(c, OX + math.cos(a) * d, OY + math.sin(a) * d * 0.9, (19, 20, 18, 14, 9)[i - 2], i * 0.5 + k, (OCHRE, GOLD, YOLK, WHITE))
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i * 1.4 + 0.3
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, q: (OX + ux * k - uy * q, OY + uy * k + ux * q)
    c.poly([p(-13, -5), p(-4, -9), p(14, -2), p(9, 7), p(-9, 8)], OCHRE)
    c.poly([p(-13, -5), p(-4, -9), p(14, -2), p(0, 0)], GOLD)
    c.poly([p(-10, -5), p(-4, -7), p(3, -4), p(-3, -2)], PALE)
    c.poly([p(-6, 7), p(-2, 0), p(1, 0), p(-2, 7)], UMBER)
    c.ink(INK)
    return c


def spark(i):
    c = Canvas()
    solid_star(c, OX, OY, (11, 12, 9, 6)[i], i * 0.35, (OCHRE, GOLD, YOLK, WHITE) if i % 2 == 0 else (BLUE, AZURE, SKY, WHITE))
    c.ink(INK)
    return c


def twinkle(i):
    c, r = Canvas(), (12, 26, 38, 30, 14)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    u, v = np.abs(XX - OX + YY - OY) / 1.41, np.abs(XX - OX - YY + OY) / 1.41
    for share, tone in ((1, AZURE), (0.8, GOLD), (0.5, WHITE)):
        s = r * share
        c.put(((x / s) ** 0.6 + (y / s) ** 0.6 < 1) | ((u / s / 0.55) ** 0.6 + (v / s / 0.55) ** 0.6 < 1), tone)
    c.ink(NAVY)
    return c


def main():
    bake('horn-meteor', {name: [(maker, i) for i in range(n)] for name, maker, n in (('star', star, 4), ('pop', pop, 5), ('mark', mark, 4), ('meteor', meteor, 4), ('stuck', stuck, 6), ('crater', crater, 10), ('burst', burst, 7), ('shard', shard, 4), ('spark', spark, 4), ('twinkle', twinkle, 5))})


if __name__ == '__main__':
    main()
