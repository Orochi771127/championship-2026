"""Bakes the knitted mitten of the snow-print puppet's special (MA57, move 263) into the pixel part pack `wool-mitten`.

    python scripts/vfx/specials/bake_wool_mitten.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  print             a paw print of snow on the floor, frost in its pads: stamped (2), lies (2), melts (3); 7
  mitten            a giant mitten, cuff up and fingers down, knitted stitch by stitch with a snowflake on its back, a button and
                    a bobble; the pivot is 130 above its finger tips: sways (5), swings back (2), comes down (1), slaps (1), lies
                    (1), comes undone from the tips up (5); 15
  burst             the blow: snow thrown up in plumes, stars of ice between them, hollow (7)
  star, curl        a star of ice and a loose thread that fly (4 each)
  puff              powder snow that thins out (5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, GREY, LILAC, PEARL, CREAM, WHITE = rgb('14142a', '8c88ae', 'b8b2d0', 'dcd6e6', 'f6eef0', 'ffffff')
NIGHT, NAVY, BLUE, ROYAL, SKY, ICE = rgb('16245a', '24408c', '3260c4', '4c84e4', '84b8f8', 'd2ecff')
UMBER, COPPER, ORANGE, SAND = rgb('7c4a24', 'bc7a3a', 'eaa458', 'ffd498')
WOOL, YARN, SNOW, WOOD = (GREY, LILAC, PEARL, CREAM, WHITE), (NIGHT, NAVY, BLUE, ROYAL, SKY), (GREY, LILAC, PEARL, CREAM, WHITE), (UMBER, COPPER, ORANGE, SAND, WHITE)
STITCH = 6.0

FLAKE = ("....#...#...#....",
         ".....#..#..#.....",
         "..#...#.#.#...#..",
         "...#...###...#...",
         "#...#...#...#...#",
         ".#...#..#..#...#.",
         "..#...#.#.#...#..",
         "...#...###...#...",
         "#################",
         "...#...###...#...",
         "..#...#.#.#...#..",
         ".#...#..#..#...#.",
         "#...#...#...#...#",
         "...#...###...#...",
         "..#...#.#.#...#..",
         ".....#..#..#.....",
         "....#...#...#....")


def capsule(u, v, u0, v0, u1, v1, r0, r1):
    du, dv = u1 - u0, v1 - v0
    k = np.clip(((u - u0) * du + (v - v0) * dv) / (du * du + dv * dv), 0, 1)
    return np.hypot(u - u0 - k * du, v - v0 - k * dv) - (r0 + (r1 - r0) * k)


def join(a, b, soft):
    h = np.clip(.5 + .5 * (b - a) / soft, 0, 1)
    return b + (a - b) * h - soft * h * (1 - h)


#         angle, length, width, how much of it is undone
MITTEN = ((-9, 1, 1, 0), (-4, 1.01, 1, 0), (1, 1.02, .99, 0), (6, 1.01, 1, 0), (10, 1, 1, 0), (24, .97, 1.02, 0), (36, .9, 1.05, 0), (7, 1.13, .92, 0), (0, .84, 1.17, 0), (0, .9, 1.1, 0), (0, .9, 1.1, .2), (0, .9, 1.1, .42), (0, .9, 1.1, .62), (0, .9, 1.1, .8), (0, .9, 1.1, .94))


def lumps(c, balls, tones=SNOW):
    """Heaped snow: the dark whole first, then every lighter tone over the whole shape, so that the balls run into one."""
    for share, off, tone in ((1, 0, tones[0]), (.95, .07, tones[1]), (.86, .15, tones[2]), (.74, .24, tones[3]), (.5, .38, tones[4])):
        for n, (x, y, r) in enumerate(balls):
            if r * share > 1:
                def inside(X, Y):
                    dx, dy = X - x + r * off * .7, Y - y + r * off
                    return np.hypot(dx, dy) <= r * share * (1 + .07 * np.sin(np.arctan2(dy, dx) * 5 + n * 2) + .04 * np.sin(np.arctan2(dy, dx) * 11 + n))
                c.dot(x, y, r * 1.15 + 2, inside, tone)


def bobble(c, x, y, r, seed):
    """A ball of cut wool."""
    rng = random.Random(seed)
    for share, off, tone in ((1, 0, LILAC), (.84, .14, PEARL), (.62, .28, CREAM), (.36, .42, WHITE)):
        for k in range(26):
            a = k / 26 * math.tau + rng.uniform(-.1, .1)
            q = r * share * rng.uniform(.9, 1.12)
            near_line(c, x - r * off * .7, y - r * off, x - r * off * .7 + math.cos(a) * q, y - r * off + math.sin(a) * q, max(1.4, r * .13), tone)


def mitten(i):
    c = Canvas()
    turn, long, wide, gone = MITTEN[i]
    a, tip = math.radians(turn), OY + 130
    # It turns about its cuff; v runs from the cuff (0) to the finger tips (238), u across.
    top = tip - 238 * long
    x, y = XX - OX, YY - top
    u, v = (x * math.cos(a) - y * math.sin(a)) / wide, (x * math.sin(a) + y * math.cos(a)) / long
    if i == 8:  # it bends where it hits
        v = v + 5 * np.cos(u / 40)
    hand = capsule(u, v, 0, 96, 0, 172, 60, 63)
    thumb = capsule(u, v, -40, 100, -86, 146, 26, 24)
    body = join(hand, thumb, 14)
    cuff = np.hypot(np.maximum(np.abs(u) - 47, 0), np.maximum(np.abs(v - 34) - 19, 0)) - 8.5
    whole = np.minimum(body, cuff)
    # Its roundness: high in the middle, falling off to the edge; light from the upper left.
    def light(d, r):
        t = np.clip(-d / r, 0, 1)
        z = np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) * r
        gy, gx = np.gradient(z)
        n = np.sqrt(gx ** 2 + gy ** 2 + 1)
        return (gx * .5 + gy * .62 + .62) / n
    lit = np.where(cuff < 0, light(cuff, 30) - .16, light(body, 46))
    # What lies in the shade under the cuff and beside the thumb.
    lit = np.where((cuff >= 0) & (v < 74), lit - .3 * (1 - (v - 61) / 13), lit)
    lit = np.where((hand > -9) & (thumb < 0) & (u < -30), lit - .22, lit)
    tone = np.digitize(lit, (-.06, .22, .46, .7))
    # Stitches: a small V in every cell, column by column.
    col, row = np.floor(u / STITCH + .5).astype(int), np.floor((v - 62) / STITCH - np.abs(u / STITCH - np.floor(u / STITCH + .5)) * .9).astype(int)
    cu, cv = u / STITCH - col, (v - 62) / STITCH - np.abs(u / STITCH - col) * .9 - row
    groove = (np.abs(cu) > .4) | (cv < .2)
    blue = np.zeros(u.shape, bool)
    for r, line in enumerate(FLAKE):
        for q, sign in enumerate(line):
            if sign == '#':
                blue |= (col == q - 8) & (row == r + 4)
    # Bands: a zigzag under the cuff, one at the tips; the top of the thumb is blue.
    blue |= (row == 1) | (row == 2) & (col % 4 < 2) | (row == 23) & (col % 4 < 2) | (row == 24) | (row >= 27) & (v > 170)
    blue = np.where(thumb < hand, np.hypot(u + 88, v - 148) < 25, blue)
    wool = np.array(WOOL)[np.clip(tone - (groove & (tone > 0)), 0, 4)]
    yarn = np.array(YARN)[np.clip(tone - (groove & (tone > 0)), 0, 4)]
    on = body < 0
    c.put(on & ~blue, CREAM)
    c.rgb[on & ~blue] = wool[on & ~blue]
    c.on |= on & blue
    c.rgb[on & blue] = yarn[on & blue]
    c.ink(INK)
    # The cuff, knitted in ribs, folded over at both ends.
    ribs = np.abs((u / 9.5) % 1 - .5) * 2
    rt = np.clip(tone + (ribs > .35) - (ribs < .2) * 2, 0, 4)
    edge = grown(grown(cuff < 0)) & ~(cuff < 0)
    c.put(edge, INK)
    c.on |= cuff < 0
    stripe = (np.abs(v - 34) < 9) & (np.abs((u / 26) % 1 - .5) * 34 < 17 - np.abs(v - 34))  # a row of diamonds
    c.rgb[cuff < 0] = np.where(stripe[..., None], np.array(WOOL)[rt], np.array(YARN)[rt])[cuff < 0]
    c.put((cuff < 0) & (np.abs(np.abs(v - 34) - 19) < 1.1), NIGHT)
    at = lambda p, q: (OX + (p * wide) * math.cos(a) + q * long * math.sin(a), top - p * wide * math.sin(a) + q * long * math.cos(a))
    # A seam in gold thread, a button with a cross of blue, a bobble on a cord.
    if gone < .4:
        for k in range(5):
            (x0, y0), (x1, y1) = at(38 - k * .4, 150 + k * 11), at(50 - k * .8, 153 + k * 11)
            near_line(c, x0, y0, x1, y1, 2.6, INK)
            near_line(c, x0, y0, x1, y1, 1.4, ORANGE)
    bx, by = at(34, 34)
    for r, dx, col_ in ((17, 0, INK), (15, 0, UMBER), (13.6, -.6, COPPER), (12, -1.6, ORANGE), (8.6, -1, COPPER), (7.6, -.4, ORANGE)):
        c.dot(bx + dx, by + dx, r + 1, lambda X, Y: np.hypot(X - bx - dx, Y - by - dx) < r, col_)
    for q in (-1, 1):
        near_line(c, bx - 5, by - 5 * q, bx + 5, by + 5 * q, 2.2, NAVY)
        near_line(c, bx - 4, by - 4 * q, bx + 4, by + 4 * q, 1, SKY)
    px, py = at(-46, 12)
    sway = turn * .6 + (18 if i == 7 else -16 if i in (5, 6) else 0)
    qx, qy = px - 24 - sway, py + 46 - abs(sway) * .4 - (30 if i == 7 else 0)
    for w, tone_ in ((5.4, INK), (3.8, NAVY), (2.2, ROYAL)):
        near_line(c, px, py, px - 20, py + 10, w, tone_)
        near_line(c, px - 20, py + 10, qx, qy, w, tone_)
    b = Canvas()
    bobble(b, qx, qy + 10, 19, 4)
    c.put(grown(b.on), INK)
    c.rgb[b.on] = b.rgb[b.on]
    if gone:  # stitch by stitch from the tips up: what is left ends in open loops, the thread hangs from it
        level = 238 - gone * 190
        left = v + 5 * np.abs((u / STITCH / 2) % 1 - .5) * 2 * 1.6 < level
        c.on &= left & ((YY < OY + 70) | (gone < .5))
        c.ink(INK)
        end = level * long + top
        for side, tones_ in ((1, (NAVY, ROYAL)), (-1, (LILAC, CREAM))):  # two loose threads fall in loops and heap up on the floor
            pts = [(OX + side * 24 + math.sin(t * 9 + i * 1.3 + side) * 17 + math.sin(t * 25 + side * 2) * (8 + 22 * t * t), end - 3 + (tip - end) * min(1, t * 1.18) - 6 * abs(math.sin(t * 25)) * (t > .8)) for t in (k / 60 for k in range(61))]
            for w, tone_ in ((3.6, INK), (2.3, tones_[0]), (1.1, tones_[1])):
                for (ax, ay), (bx_, by_) in zip(pts, pts[1:]):
                    near_line(c, ax, ay, bx_, by_, w, tone_)
    c.ink(INK)
    return c


def star(c, x, y, r, turn, fat=2.0, inner=True):
    """A six-armed star of ice."""
    for w, tone in ((fat + 2.2, INK), (fat + .7, NAVY), (fat - .3, SKY), (fat * .4, WHITE)):
        for k in range(6):
            a = turn + k / 6 * math.tau
            ux, uy = math.cos(a), math.sin(a)
            near_line(c, x, y, x + ux * r, y + uy * r, max(.7, w), tone)
            if inner:
                for s in (-1, 1):
                    b = a + s * .85
                    near_line(c, x + ux * r * .55, y + uy * r * .55, x + ux * r * .55 + math.cos(b) * r * .32, y + uy * r * .55 + math.sin(b) * r * .32, max(.6, w * .8), tone)


def paw_print(i):
    c = Canvas()
    gone = (0, 0, 0, 0, .28, .55, .8)[i]
    grow = (.8, 1.08, 1, 1, 1, 1, 1)[i]
    x, y = (XX - OX) / grow, (YY - OY) / .56 / grow
    wob = 3.4 * np.sin(np.arctan2(y, x) * 9) + 2 * np.sin(x * .16 + y * .2)
    pads = [np.hypot(x / 1.12, y + 22) - 42]
    pads[0] = join(pads[0], join(np.hypot(x - 30, y + 34) - 24, np.hypot(x + 30, y + 34) - 24, 8), 12)
    toes = [np.hypot(x - tx, (y - ty) * .9) - r for tx, ty, r in ((-74, 20, 21), (-30, 58, 24), (30, 58, 24), (74, 20, 21))]
    d = np.minimum.reduce(pads + toes)
    # The rim of thrown-up snow, then the hollow of it, then blue frost at the bottom.
    c.put(d + wob < 15, GREY)
    c.put((d + wob < 13), PEARL)
    c.put((d + wob < 11) & (d > 3), CREAM)
    c.put((d + wob < 11) & (d > 5) & (np.sin(x * .3) + np.sin(y * .34 + 1) > .4), WHITE)
    c.put(d < 4, NAVY)
    c.put(d < 2.4, BLUE)
    c.put((d < 0) & (np.roll(d, 5, 0) < 1), ROYAL if i != 1 else SKY)
    c.put((d < -5) & (np.roll(d, 7, 0) < -3), SKY if i != 1 else ICE)
    frost = np.abs(((np.arctan2(y + 22, x) / math.tau * 6) % 1) - .5) * np.hypot(x, y + 22)
    c.put((pads[0] < -6) & ((frost > np.hypot(x, y + 22) * .5 - 2.2)), WHITE)
    for tx, ty in ((-74, 20), (-30, 58), (30, 58), (74, 20)):
        c.put((np.abs(x - tx + 2) + np.abs(y - ty - 3) < (9 if i % 2 else 7)), WHITE)
    if gone:
        c.on &= shards(gone, 18, 3)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (44, 76, 94, 107, 116, 123, 127)[i]
    balls = [(OX, OY, r * .6)] if i < 2 else []
    for k in range(9):
        a = (k + .5) / 9 * math.tau + rng.uniform(-.12, .12)
        far, fat = rng.uniform(.6, .9) + (.36 if k % 3 == 1 else 0), rng.uniform(.9, 1.25)
        b = a + math.tau / 18
        q = r * (.6 if i < 2 else .84 + .04 * i)
        if i < 6:
            star(c, OX + math.cos(b) * q, OY + math.sin(b) * q * .86, (12, 22, 25, 23, 19, 14)[i] * (1.2 if k % 2 else .85), k + i * .16, (3.4, 4, 3.8, 3.2, 2.5, 1.8)[i])
        for n in range(6):
            d = r * ((.3 + .16 * n) * far + .2 if i < 2 else .68 + .04 * i + n * .12 * far)
            s = (15, 20, 19, 16, 12, 7.4, 4)[i] * fat * (.62, .95, 1, .8, .58, .36)[n]
            balls.append((OX + math.cos(a + .06 * n * (-1) ** k) * d, OY + math.sin(a + .06 * n * (-1) ** k) * d * .86, s))
    lumps(c, balls)
    c.ink(INK)
    return c


def flying(i):
    c = Canvas()
    star(c, OX, OY, (15, 13, 11, 8)[i], i * .26, (2.6, 2.3, 2, 1.5)[i])
    return c


def curl(i):
    c = Canvas()
    pts = [(OX + (k - 9) * 1.7, OY + 7 * math.sin(k * .62 + i * 1.57) + 3 * math.cos(k * .3 + i)) for k in range(19)]
    for w, tone in ((3.4, INK), (2.1, BLUE if i % 2 else LILAC), (.8, SKY if i % 2 else WHITE)):
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            near_line(c, ax, ay, bx, by, w, tone)
    return c


def puff(i):
    c = Canvas()
    r, s = (8, 13, 17, 20, 22)[i], (9, 10, 9, 6.4, 3.4)[i]
    lumps(c, [(OX + math.cos(k * 1.05 + .3) * r, OY + math.sin(k * 1.05 + .3) * r * .6 - i, s * (1, .8, .9, .7, 1, .75)[k]) for k in range(6)] + ([(OX, OY, s)] if i < 3 else []))
    c.ink(INK)
    return c


def main():
    counts = {'print': (paw_print, 7), 'mitten': (mitten, 15), 'burst': (burst, 7), 'star': (flying, 4), 'curl': (curl, 4), 'puff': (puff, 5)}
    bake('wool-mitten', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
