"""Bakes the bouncing ball of the thunder pup's special (B215, move 616) into the pixel part pack `bounce-spark`.

    python scripts/vfx/specials/bake_bounce_spark.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  small, mid        a crackling ball with the face and the ears of a pup, 22 and 46 in radius: leans one way and the other (4),
                    squashed on the floor (1); 5 each
  giant             the same, 98 in radius, the pivot is its middle: in the air (2), squashed (1), blown up and cracked (1), popped
                    to a heap of popcorn (2), flies apart (3); 9
  ring              a ring of lightning on the floor (5)
  burst             the blow: forked lightning and popcorn, hollow (7)
  corn              a grain (1), bursting (1), popped, turning (3), small (1); 6
  spark             (4)
"""
import math
import random

import numpy as np

from bake_root_hands import over
from bake_thunder_paw import jag
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb

INK, COAL, SLATE, STEEL, ASH = rgb('12101c', '232a40', '3a4560', '56627e', '8490a6')
DEEP, TEAL, AZURE, CYAN, SKY, WHITE = rgb('0a3460', '0c6ea8', '16a0dc', '26d2f6', 'a0f2ff', 'ffffff')
BRASS, GOLD, SUN, PALE = rgb('9a5c14', 'eca428', 'ffd85c', 'fff6c4')
SAND, CREAM, MILK = rgb('c4ae94', 'f0e2c8', 'fffaf0')


def puffed(c, row, ink=INK):
    """Popped corn: lobes as one mass, white with a cool shade, and a grain of gold in it."""
    for x, y, r in row:
        disc(c, x, y, r + 2, ((1, ink),))
    for share, off, tone in ((1, 0, AZURE), (.88, .08, SKY), (.72, .2, CREAM), (.46, .34, WHITE)):
        for x, y, r in row:
            disc(c, x - off * r * .7, y - off * r, r * share, ((1, tone),))


def lobes(x, y, r, turn):
    """One piece of popcorn: four uneven lobes."""
    return [(x + math.cos(turn + b) * r * .56, y + math.sin(turn + b) * r * .5, r * q) for b, q in ((0, .6), (1.5, .5), (2.9, .62), (4.5, .52))] + [(x, y, r * .5)]


def grain(c, x, y, r):
    disc(c, x, y, r, ((1, BRASS), (.76, GOLD)), .8)
    disc(c, x - r * .25, y - r * .25, r * .4, ((1, PALE),), .8)


def ball(r, tilt=0.0, squash=1.0, swell=0.0, seed=1, mood='open'):
    """The ball: `tilt` it leans, `squash` under 1 is flat, `swell` how far it is cracked by the light inside."""
    c, rng = Canvas(), random.Random(seed)
    wide, tall = r * (1 + (1 - squash) * .7), r * squash
    ct, st = math.cos(tilt), math.sin(tilt)
    at = lambda x, y: (OX + (x * ct - y * st) * wide, OY + (x * st + y * ct) * tall)
    # Sparks that stand off all round.
    for k in range(13 if r > 30 else 8):
        a = k / (13 if r > 30 else 8) * math.tau + rng.uniform(-.2, .2)
        jag(c, OX + math.cos(a) * wide * .9, OY + math.sin(a) * tall * .9, OX + math.cos(a) * wide * rng.uniform(1.2, 1.42), OY + math.sin(a) * tall * rng.uniform(1.2, 1.42), max(2, r * .055), rng, (TEAL, CYAN, WHITE) if k % 3 else (BRASS, SUN, WHITE), 4, .3, True)
    c.ink(INK)
    # The ears: dark fur outside, light inside, with ragged edges.
    d = Canvas()
    for s in (-1, 1):
        def ear(k, up=1.0, low=0.0):
            root, tip = (s * .56, -.62 - low), (s * (.98 if mood != 'shut' else 1.2), -1.72 * up if mood != 'shut' else -1.36 * up)
            row = []
            for side in (-1, 1):
                line = []
                for n in range(6):
                    t = n / 6
                    w = .4 * k * (1 - t) ** .8 * (1 + .28 * (n % 2))
                    line.append((root[0] + (tip[0] - root[0]) * t + side * w * .92, root[1] + (tip[1] - root[1]) * t + side * w * .4 * s))
                row.append(line)
            return [at(*p) for p in row[0] + [tip] + row[1][::-1]]
        d.poly(ear(1.0), COAL)
        d.poly(ear(.86, .97), SLATE if s < 0 else COAL)
        d.poly(ear(.62, .9), TEAL)
        d.poly(ear(.5, .86), CYAN)
        d.poly(ear(.28, .78), SKY)
        d.poly(ear(.12, .7), WHITE)
    over(c, d)
    # The body: ragged fur of light, brighter to the upper left.
    x, y = (XX - OX) / wide, (YY - OY) / tall
    a, q = np.arctan2(y, x) - tilt, np.hypot(x, y)
    n = 26 if r > 60 else 20 if r > 30 else 13
    tuft = np.abs((a / math.tau * n + .4 * np.sin(a * 3 + seed)) % 1 - .5) * 2
    body = Canvas()
    body.put(q < .9 + .13 * tuft, COAL)
    body.put(q < .86 + .1 * tuft, SLATE)
    body.put((q < .8 + .12 * tuft) & (x + y < .5), STEEL)
    body.put((q < .82 + .1 * tuft) & (x + y < -.75), ASH)
    qq = np.hypot(x + .05, y + .06)
    for lim, tone in ((.7, TEAL), (.63, AZURE), (.56, CYAN)):
        body.put(qq < lim + .1 * tuft, tone)
    qq = np.hypot(x + .12, y + .16)
    body.put(qq < .36 + .1 * tuft, SKY)
    body.put(qq < .2 + .06 * tuft, WHITE)
    for k in range(7 if r > 30 else 4):  # current that runs over it
        b = k * 2.1 + seed * 1.3
        r0, r1 = rng.uniform(.5, .7), rng.uniform(.84, .95)
        jag(body, OX + math.cos(b) * wide * r0, OY + math.sin(b) * tall * r0, OX + math.cos(b + .5) * wide * r1, OY + math.sin(b + .5) * tall * r1, max(1.3, r * .035), rng, (TEAL, SKY, WHITE) if k % 2 else (BRASS, SUN, PALE), 4, .25)
    if swell:  # light breaks out of its seams
        for k in range(9):
            b = k / 9 * math.tau + .3
            jag(body, *at(math.cos(b) * .1, math.sin(b) * .1), *at(math.cos(b) * .98, math.sin(b) * .98), r * .06 * swell, rng, (GOLD, PALE, WHITE), 6, .12)
        for k in range(14):
            b, far = k * 2.4, .25 + .6 * (k / 14) ** .6
            px, py = at(math.cos(b) * far, math.sin(b) * far)
            puffed(body, lobes(px, py, r * .13 * (1 + .5 * (k % 3) / 2), k))
    # Its face, high up so that it looks over the foe.
    if not swell:
        fx, fy, u = 0, -.3, r
        for s in (-1, 1):
            ex, ey = at(fx + s * .3, fy - .02)
            if mood == 'open':
                near_line(body, ex, ey - u * .05, ex, ey + u * .05, u * .115, INK)
                near_line(body, ex, ey + u * .03, ex, ey + u * .07, u * .06, TEAL)
                disc(body, ex - u * .04, ey - u * .07, max(1, u * .045), ((1, WHITE),))
            else:
                for dy in (-1, 1):
                    near_line(body, ex + s * u * .1, ey + dy * u * .09, ex - s * u * .08, ey, max(1.4, u * .036), INK)
        mx, my = at(fx, fy + .24)
        disc(body, mx, my, u * .2, ((1, SAND), (.86, CREAM)), .7)
        disc(body, mx - u * .04, my - u * .03, u * .1, ((1, MILK),), .7)
        disc(body, mx, my - u * .07, max(1.6, u * .06), ((1, INK),), .8)
        near_line(body, mx - u * .1, my + u * .02, mx - u * .045, my + u * .065, max(1, u * .018), INK)
        near_line(body, mx - u * .045, my + u * .065, mx, my + u * .02, max(1, u * .018), INK)
        near_line(body, mx + u * .1, my + u * .02, mx + u * .045, my + u * .065, max(1, u * .018), INK)
        near_line(body, mx + u * .045, my + u * .065, mx, my + u * .02, max(1, u * .018), INK)
    over(c, body)
    c.ink(INK)
    return c


def little(r, i):
    return ball(r, (-.22, .02, .22, -.02, 0)[i], (1.04, 1, 1.04, 1, .72)[i], 0, i + 1, 'open' if i < 4 else 'shut')


def heap(k, out=0.0):
    """The ball, popped: a heap of popcorn, still with two ears. `out`: how far (0-1) its pieces have flown."""
    c, rng = Canvas(), random.Random(6)
    row = []
    for n in range(30):
        b, far = n * 2.4, ((n + .5) / 30) ** .5
        row.append((math.cos(b) * far * 90 * k, math.sin(b) * far * 82 * k, rng.uniform(25, 35) * k, n))
    for s in (-1, 1):
        for n, (x, y, r) in enumerate(((40, -92, 27), (68, -86, 25), (58, -114, 24), (76, -122, 20), (74, -146, 17), (82, -166, 11))):
            row.append((s * x * k, y * k, r * k, n + 40))
    for x, y, r, n in sorted(row, key=lambda q: q[1] + q[2] * .5):
        turn = n * 1.7
        if out:
            luck = rng.random()
            if luck < out * .7 - .1:
                continue
            far = math.hypot(x, y) or 1
            x, y = x + x / far * 92 * out * (.5 + luck), y + y / far * 60 * out * (.5 + luck) - 44 * out + 104 * out * out
            y, r, turn = min(y, 100), r * (1 - .5 * out), turn + 3 * out
        puffed(c, lobes(OX + x, OY + y, r, turn))
        if n % 3 == 1:
            grain(c, OX + x + r * .3, OY + y + r * .34, r * .26)
    c.ink(INK)
    return c


def giant(i):
    if i < 2:
        return ball(98, (-.08, .08)[i], (1.03, .99)[i], 0, i + 3)
    if i == 2:
        return ball(98, 0, .76, 0, 5, 'shut')
    if i == 3:
        return ball(104, 0, 1, 1, 6)
    if i < 6:
        return heap((.98, 1.06)[i - 4])
    return heap(1.06, (.3, .62, .95)[i - 6])


def ring(i):
    """Lightning that runs outwards over the floor, in two crooked rounds with arms."""
    c, rng = Canvas(), random.Random(i * 3 + 1)
    rx = (44, 76, 100, 116, 126)[i]
    for q, w, tones in ((1, (9, 9, 7.4, 5, 3)[i], (TEAL, CYAN, WHITE)), (.7, (7, 6, 5, 3.4, 0)[i], (BRASS, SUN, WHITE))):
        n = 22
        if not w:
            continue
        pts = [(OX + math.cos(k / n * math.tau) * rx * q * m, OY + math.sin(k / n * math.tau) * rx * q * m * .56) for k in range(n) for m in (rng.uniform(.88, .96) if k % 2 else rng.uniform(1.04, 1.14),)]
        d = Canvas()
        for share, tone in zip((1, .6, .28), tones):
            for k in range(n):
                if i > 2 and k % (5 if i == 3 else 3) == 0 or q < 1 and i > 1 and k % 4 == 0:
                    continue
                near_line(d, *pts[k], *pts[(k + 1) % n], max(.7, w * share), tone)
        if q == 1:
            for k in range(0, n, 3):
                b = k / n * math.tau
                jag(d, *pts[k], pts[k][0] + math.cos(b) * 26, pts[k][1] + math.sin(b) * 15 - (12 if i < 3 else 4), w * .6, rng, tones, 3, .3, True)
        over(c, d)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(9)
    r = (54, 92, 106, 114, 121, 126, 130)[i]
    for k in range(12):
        a = k / 12 * math.tau + rng.uniform(-.1, .1)
        r0, r1 = r * (.05 if i < 2 else .46 + .08 * i), r * rng.uniform(1.15, 1.5)
        jag(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .88, OX + math.cos(a) * r1, OY + math.sin(a) * r1 * .88, (11, 12, 10, 7.4, 5.4, 3.8, 2.4)[i], rng, (TEAL, CYAN, WHITE) if k % 3 else (BRASS, SUN, WHITE), 5, .14, True, i < 5)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        star = .72 + .28 * np.abs((a / math.tau * 12) % 1 - .5) * 2
        for share, tone in ((.8, CYAN), (.66, SKY), (.48, WHITE)):
            c.put(d < r * share * star, tone)
    c.ink(INK)
    if i:
        d = Canvas()
        for k in range(12):
            a, q = (k + .5) / 12 * math.tau + rng.uniform(-.12, .12), rng.uniform(.7, 1.02)
            puffed(d, lobes(OX + math.cos(a) * r * q, OY + math.sin(a) * r * q * .88, (13, 16, 17, 16, 13, 10, 6)[i] * rng.uniform(.75, 1.2), k * 1.3))
        over(c, d)
    return c


def corn(i):
    c = Canvas()
    if i == 0:
        disc(c, OX, OY, 8, ((1, INK),), .84)
        grain(c, OX, OY, 6.4)
    elif i == 1:
        for k in range(7):
            a = k / 7 * math.tau
            jag(c, OX, OY, OX + math.cos(a) * 24, OY + math.sin(a) * 22, 3.4, random.Random(k), (AZURE, SKY, WHITE) if k % 2 else (GOLD, PALE, WHITE), 3, .2, True)
        c.ink(INK)
        puffed(c, lobes(OX, OY, 11, 0))
    else:
        r = 17 if i < 5 else 10
        puffed(c, lobes(OX, OY, r, i * 1.9))
        grain(c, OX + math.cos(i * 1.9 + .8) * r * .3, OY + math.sin(i * 1.9 + .8) * r * .3 + 2, r * .26)
    return c


def spark(i):
    c, rng = Canvas(), random.Random(i + 12)
    a, r = i * 1.2 + .3, (18, 15, 12, 8)[i]
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, (4.2, 3.6, 3, 2.2)[i], rng, (TEAL, CYAN, WHITE) if i % 2 == 0 else (BRASS, SUN, WHITE), 3, .3)
    c.ink(INK)
    return c


def main():
    counts = {'giant': (giant, 9), 'ring': (ring, 5), 'burst': (burst, 7), 'corn': (corn, 6), 'spark': (spark, 4)}
    bake('bounce-spark', {'small': [(little, 22, i) for i in range(5)], 'mid': [(little, 46, i) for i in range(5)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
