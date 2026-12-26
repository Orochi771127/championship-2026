"""Bakes the crane claw of the blue-white mech dragon's special (AW41, move 420) into the pixel part pack `claw-machine`.

    python scripts/vfx/specials/bake_claw_machine.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  rail              a girder with wing blades at its ends; the pivot is the middle of its lower side: lamps by turns (2), to pieces (3); 5
  claw              a carriage under the rail with a claw on two chains that holds the ball, swung from left to right (9), lets
                    go (1), stands open (1), to pieces (2); the pivot is where it hangs on the rail; 13
  ball              a giant ball of blue iron: whole (1), cracked (1), to pieces (3); 5
  mark              the target on the floor: comes (1), blinks (2), goes (1); 4
  crater            slabs of the floor that stand up round the ball: (2), stands (1), sinks back (2); 5
  burst             the blow: blades of blue and gold, hollow (7)
  dust, chip, spark     (5, 4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, PITCH, COAL, IRON, STEEL, SILVER, PEARL, WHITE = rgb('0e1220', '1e2234', '343a50', '5a6078', '8a90a4', 'bcc0cc', 'e4e2e8', 'ffffff')
NAVY, ROYAL, BLUE, AZURE, SKY, ICE = rgb('0c1c5c', '1438a8', '1c5cec', '3c94ff', '7cd0ff', 'd4f4ff')
CYAN, UMBER, BRASS, GOLD, SUN, PALE = rgb('28e8fa', '7a4a10', 'c88620', 'fcc438', 'ffe27c', 'fff8d4')
MUD, STONE, ROCK, SAND = rgb('4a4652', '6c6874', '918c96', 'bab4ba')
BALL = 56  # its radius


def lay(c, part, ink=INK):
    """One solid thing over all before it, with its own dark line."""
    c.put(grown(part.on), ink)
    c.put(part.on, ink)
    c.rgb[part.on] = part.rgb[part.on]


def plate(c, p, q, w0, w1, tones, tip=0.0):
    """A long plate from p to q with a ridge; tones = (dark side, light side, edge of the light side). `tip`: how pointed."""
    a = math.atan2(q[1] - p[1], q[0] - p[0])
    nx, ny = -math.sin(a), math.cos(a)
    lit = 1 if nx * -.6 + ny * -.8 > 0 else -1
    at = lambda k, w: (p[0] + (q[0] - p[0]) * k + nx * w, p[1] + (q[1] - p[1]) * k + ny * w)
    s = Canvas()
    for side in (-lit, lit):
        s.poly([at(0, 0), at(.0, w0 * side), at(1 - tip, w1 * side), at(1, 0)], tones[1 if side == lit else 0])
    s.poly([at(.04, w0 * .55 * lit), at(.04, w0 * .95 * lit), at(.96 - tip, w1 * .95 * lit), at(.96 - tip, w1 * .55 * lit)], tones[2])
    lay(c, s)


def bolt(c, x, y, r, tones):
    s = Canvas()
    for share, tone, off in zip((1, .74, .4), tones, (0, .08, .22)):
        s.dot(x, y, r + 1, lambda X, Y: np.hypot(X - x + r * off, Y - y + r * off) <= r * share, tone)
    lay(c, s)


BLUES, WHITES, GOLDS, IRONS = (ROYAL, BLUE, AZURE), (SILVER, PEARL, WHITE), (BRASS, GOLD, SUN), (COAL, IRON, STEEL)


def rail(i):
    c = Canvas()
    for side in (-1, 1):  # wing blades at the ends
        for k, (dx, dy, tones) in enumerate(((34, -58, BLUES), (56, -34, GOLDS), (60, -8, BLUES), (44, 20, WHITES))):
            plate(c, (OX + side * (128 + 2 * k), OY - 24 + k * 5), (OX + side * (138 + dx), OY - 24 + dy), 9, 11, tones, .55)
    s = Canvas()
    s.poly([(OX - 150, OY - 34), (OX + 150, OY - 34), (OX + 150, OY - 1), (OX - 150, OY - 1)], PITCH)
    lay(c, s)
    for k in range(10):  # the lattice
        x = OX - 150 + k * 30
        plate(c, (x + 2, OY - 6), (x + 15, OY - 28), 3.4, 3.4, IRONS)
        plate(c, (x + 15, OY - 28), (x + 28, OY - 6), 3.4, 3.4, IRONS)
    for y, h in ((OY - 38, 11), (OY - 10, 12)):  # its two beams
        s = Canvas()
        s.poly([(OX - 156, y), (OX + 156, y), (OX + 156, y + h), (OX - 156, y + h)], SILVER)
        s.poly([(OX - 156, y), (OX + 156, y), (OX + 156, y + h * .55), (OX - 156, y + h * .55)], PEARL)
        s.poly([(OX - 156, y), (OX + 156, y), (OX + 156, y + 2), (OX - 156, y + 2)], WHITE)
        for k in range(9):
            x = OX - 132 + k * 33
            s.poly([(x - 9, y), (x + 5, y), (x + 9, y + h), (x - 5, y + h)], BLUE)
            s.poly([(x - 9, y), (x + 5, y), (x + 6.6, y + 4), (x - 7.4, y + 4)], AZURE)
        lay(c, s)
    for side in (-1, 1):  # the heads of it, with a lamp
        s = Canvas()
        x = OX + side * 146
        s.poly([(x - 16, OY - 44), (x + 16, OY - 44), (x + 20, OY - 36), (x + 20, OY - 4), (x + 12, OY + 8), (x - 12, OY + 8), (x - 20, OY - 4), (x - 20, OY - 36)], ROYAL)
        s.poly([(x - 16, OY - 44), (x + 16, OY - 44), (x + 14, OY - 34), (x - 14, OY - 8), (x - 20, OY - 4), (x - 20, OY - 36)], BLUE)
        s.poly([(x - 15, OY - 42), (x + 12, OY - 42), (x + 8, OY - 38), (x - 14, OY - 36)], SKY)
        lay(c, s)
        bolt(c, x, OY - 19, 12, (PEARL, NAVY, NAVY))
        bolt(c, x, OY - 19, 7.6, (CYAN, ICE, WHITE) if (side > 0) == (i % 2 == 0) or i > 1 else (ROYAL, BLUE, SKY))
    c.ink(INK)
    if i > 1:
        c.on &= shards((i - 1) * .25, 32, 3)
        c.ink(INK)
    return c


def sphere(c, x, y, lean, cracked=False):
    X, Y = (XX - x) / BALL, (YY - y) / BALL
    q = X * X + Y * Y
    Z = np.sqrt(np.maximum(1 - q, 0))
    lit = -.5 * X - .64 * Y + .58 * Z
    s, on = Canvas(), q < 1
    s.put(on, NAVY)
    for lim, tone in zip((-.18, .2, .56, .84, .955), (ROYAL, BLUE, AZURE, SKY, ICE)):
        s.put(on & (lit > lim), tone)
    ca, sa = math.cos(lean), math.sin(lean)
    u, v = X * ca + Y * sa, -X * sa + Y * ca  # its own right and down
    v = v * .95 - Z * .3  # it is seen a little from below
    belt = np.abs(v) < .21
    s.put(on & belt, STEEL)
    for lim, tone in zip((-.1, .3, .7), (SILVER, PEARL, WHITE)):
        s.put(on & belt & (lit > lim), tone)
    s.put(on & (np.abs(np.abs(v) - .22) < .03), INK)
    s.put(on & (np.abs(np.abs(v) - .3) < .035), BRASS)
    s.put(on & (np.abs(np.abs(v) - .3) < .035) & (lit > .2), GOLD)
    for k in range(-3, 4):  # rivets round the belt
        b = k * .52
        if k == 0:
            continue
        near = np.hypot(u - math.sin(b) * .98, v) < .075
        s.put(on & near, INK)
        s.put(on & near & (np.hypot(u - math.sin(b) * .98, v) < .055), GOLD if k < 2 else BRASS)
    for r, tone in ((.31, INK), (.28, PEARL), (.215, NAVY), (.18, BLUE), (.13, CYAN), (.07, WHITE)):  # its core
        s.put(on & (np.maximum(np.hypot(u, v), 1.08 * np.abs(u * .7 + v * .7)) < r), tone)
    if cracked:
        rng = random.Random(5)
        for k in range(8):
            a, px, py = k / 8 * math.tau + .3, x, y
            for step in range(4):
                a += rng.uniform(-.6, .6)
                nx, ny = px + math.cos(a) * 15, py + math.sin(a) * 15
                near_line(s, px, py, nx, ny, 3 - step * .5, INK)
                near_line(s, px, py, nx, ny, 1.4 - step * .2, CYAN)
                px, py = nx, ny
        s.on &= on
    lay(c, s)


def claw(i):
    c = Canvas()
    lean = math.radians(24 - 6 * i) if i < 9 else 0  # it hangs to the left first
    open_ = 0 if i < 9 else .55 if i == 9 else 1
    ca, sa = math.cos(lean), math.sin(lean)
    at = lambda x, y: (OX + x * ca - y * sa, OY + x * sa + y * ca)
    mix = lambda p, q: at(p[0] + (q[0] - p[0]) * open_, p[1] + (q[1] - p[1]) * open_)
    for x in (-8, 8):  # chains
        for k in range(4):
            y = 14 + k * 11
            s = Canvas()
            for w, tone in ((4.6, STEEL), (2, PITCH)):
                near_line(s, *at(x, y), *at(x, y + 7), w if k % 2 == 0 else w * .62, tone if k % 2 == 0 else SILVER)
            lay(c, s)
    # The two outer fingers' roots lie behind the ball, the tips grip it.
    elbow = {s: mix((s * 70, 108), (s * 86, 92)) for s in (-1, 1)}
    tip = {s: mix((s * 34, 191), (s * 98, 166)) for s in (-1, 1)}
    for s in (-1, 1):
        plate(c, at(s * 18, 68), elbow[s], 10, 9, IRONS)
    if i < 9:
        sphere(c, *at(0, 136), lean)
    for s in (-1, 1):
        plate(c, elbow[s], (tip[s][0], tip[s][1]), 13, 9, WHITES, .3)
        k = .52
        plate(c, (elbow[s][0] + (tip[s][0] - elbow[s][0]) * k, elbow[s][1] + (tip[s][1] - elbow[s][1]) * k), tip[s], 9, 6, GOLDS, .5)
        plate(c, (elbow[s][0], elbow[s][1] + 4), at(s * (92 + 14 * open_), 128 - 30 * open_), 8, 7, BLUES, .5)
        bolt(c, *elbow[s], 12, (BRASS, GOLD, PALE))
    # The one before it.
    if open_ < .9:
        plate(c, at(0, 76), at(0, 112), 9, 10, WHITES)
        plate(c, at(0, 106), at(0, 134), 7, 5, GOLDS, .5)
    else:
        plate(c, at(0, 76), at(0, 106), 9, 8, WHITES)
        plate(c, at(0, 102), at(0, 128), 7, 4, GOLDS, .5)
    s = Canvas()  # the hub
    s.poly([at(-14, 52), at(14, 52), at(32, 66), at(30, 80), at(-30, 80), at(-32, 66)], ROYAL)
    s.poly([at(-14, 52), at(8, 52), at(4, 80), at(-30, 80), at(-32, 66)], BLUE)
    s.poly([at(-13, 54), at(0, 54), at(-14, 66), at(-29, 67)], SKY)
    s.poly([at(-32, 74), at(32, 74), at(30, 82), at(-30, 82)], BRASS)
    s.poly([at(-32, 74), at(14, 74), at(12, 80), at(-30, 80)], GOLD)
    lay(c, s)
    bolt(c, *at(0, 65), 8, (PEARL, CYAN, WHITE))
    s = Canvas()  # the carriage, which does not swing
    s.poly([(OX - 26, OY - 8), (OX + 26, OY - 8), (OX + 26, OY + 8), (OX + 16, OY + 18), (OX - 16, OY + 18), (OX - 26, OY + 8)], SILVER)
    s.poly([(OX - 26, OY - 8), (OX + 26, OY - 8), (OX + 26, OY), (OX - 26, OY + 8)], PEARL)
    s.poly([(OX - 14, OY + 8), (OX + 14, OY + 8), (OX + 10, OY + 16), (OX - 10, OY + 16)], BLUE)
    lay(c, s)
    for x in (-17, 17):
        bolt(c, OX + x, OY - 6, 9, (IRON, SILVER, GOLD))
    c.ink(INK)
    if i > 10:
        c.on &= shards((i - 10) * .32, 26, 3)
        c.ink(INK)
    return c


def ball(i):
    c = Canvas()
    sphere(c, OX, OY, -.18, i > 0)
    if i > 1:
        c.on &= shards((i - 1) * .24, 26, 9)
    c.ink(INK)
    return c


def mark(i):
    c = Canvas()
    r = (.7, 1, 1, 1)[i]
    d, a = np.hypot(XX - OX, (YY - OY) / .42) / r, np.arctan2((YY - OY) / .42, XX - OX) / math.tau
    bright = i == 2
    c.put((d > 84) & (d < 112), NAVY)
    c.put((d > 87) & (d < 109) & ((a * 16 + d * .03) % 1 < .5), SUN if bright else GOLD)
    c.put((d > 60) & (d < 72) & ((a * 4 + .06) % 1 < .8), SKY if bright else BLUE)
    c.put((d > 62) & (d < 68) & ((a * 4 + .06) % 1 < .76), ICE if bright else AZURE)
    for k in range(4):
        b = k * math.pi / 2 + math.pi / 4
        p = lambda q, t: (OX + math.cos(b + t) * q * r, OY + math.sin(b + t) * q * r * .42)
        c.poly([p(20, 0), p(56, -.24), p(48, 0), p(56, .24)], CYAN if bright else BLUE)
    c.ink(INK)
    if i == 3:
        c.on &= shards(.4, 18, 3)
        c.ink(INK)
    return c


def crater(i):
    c, rng = Canvas(), random.Random(7)
    r, up = (74, 108, 118, 116, 112)[i], (.7, 1.15, 1, .7, .4)[i]
    d, a = np.hypot(XX - OX, (YY - OY) / .42), np.arctan2((YY - OY) / .42, XX - OX)
    c.put(d < r * (.84 + .08 * np.sin(a * 7) + .06 * np.sin(a * 13 + 1)), PITCH)
    c.put(d < r * (.5 + .06 * np.sin(a * 9)), ROYAL if i < 3 else NAVY)
    c.put(d < r * .3, CYAN if i < 2 else BLUE if i < 3 else NAVY)
    for k in range(13):  # long cracks over the floor
        b, x, y = k / 13 * math.tau + rng.uniform(-.1, .1), OX, OY
        q = r * .7
        for step in range(3):
            n = q + r * .2
            b2 = b + rng.uniform(-.12, .12)
            near_line(c, OX + math.cos(b) * q, OY + math.sin(b) * q * .42, OX + math.cos(b2) * n, OY + math.sin(b2) * n * .42, 3.4 - step, PITCH)
            q, b = n, b2
    rows = [(k / 17 * math.tau + rng.uniform(-.08, .08), rng.uniform(.8, 1.25), rng.randrange(2)) for k in range(17)]
    for b, big, kind in sorted(rows, key=lambda q: math.sin(q[0])):  # slabs, tipped outwards
        x, y = OX + math.cos(b) * r * .8, OY + math.sin(b) * r * .8 * .42
        w, h, lean = 15 * big, (26 if math.sin(b) < .3 else 15) * big * up, math.cos(b) * 13 * up
        s = Canvas()
        s.poly([(x - w, y + 6), (x + w, y + 6), (x + w * .8 + lean, y - h * .8), (x + w * .1 + lean, y - h), (x - w * .7 + lean, y - h * .7)], STONE)
        s.poly([(x - w, y + 6), (x + w * .1, y + 6), (x + w * .1 + lean, y - h), (x - w * .7 + lean, y - h * .7)], ROCK if kind else SAND)
        s.poly([(x - w, y + 6), (x + w, y + 6), (x + w, y + 1), (x - w, y + 1)], MUD)
        lay(c, s)
    c.ink(INK)
    if i > 2:
        c.on &= shards((i - 2) * .32, 24, 2)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(3)
    r = (60, 100, 112, 121, 128, 134, 138)[i]
    for k in range(16):
        a, great = k / 16 * math.tau + rng.uniform(-.06, .06), k % 4 == 2
        r0, r1 = r * (.1 if i < 2 else .54 + .065 * i), r * (1.32 if great else rng.uniform(.86, 1.06))
        w = (18, 18, 15, 12, 9, 6, 3.6)[i] * (1.15 if great else .74)
        if r1 - r0 > 6:
            plate(c, (OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .9), (OX + math.cos(a) * r1, OY + math.sin(a) * r1 * .9), w * .3, w, (BRASS, GOLD, PALE) if k % 4 == 0 else (BLUE, SKY, WHITE) if k % 2 else (ROYAL, AZURE, ICE), .72)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        jag = .78 + .22 * np.abs((a / math.tau * 12 + .2 * i) % 1 - .5) * 2
        for share, tone in ((.88, BLUE), (.76, SKY), (.6, PALE), (.44, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def dust(i):
    c, rng = Canvas(), random.Random(9)
    r, far = (11, 18, 20, 13, 7)[i], (8, 24, 38, 50, 58)[i]
    puffs = [(OX + far * k / 4 + rng.uniform(-3, 3), OY - far * .4 * (k / 4) ** 2 + rng.uniform(-4, 4), r * (.55 + .5 * k / 4) * rng.uniform(.8, 1.1)) for k in range(5)]
    for share, tone, off in ((1, ROCK, 0), (.8, SAND, -2), (.5, PEARL, -4)):
        for x, y, q in puffs:
            c.dot(x + off, y + off, q + 1, lambda X, Y: np.hypot(X - x - off, Y - y - off) < q * share, tone)
    c.ink(MUD)
    return c


def chip(i):
    c, a = Canvas(), i * .8 + .3
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r * (.75 if i % 2 else 1))
    dark, mid, light = (ROYAL, BLUE, SKY) if i % 2 else (MUD, STONE, SAND)
    c.poly([p(0, 14), p(1.1, 11), p(2.2, 14), p(3.4, 10), p(4.6, 13), p(5.5, 9)], dark)
    c.poly([p(0, 12), p(1.1, 9), p(2.2, 11), p(3.6, 4), p(5.4, 6)], mid)
    c.poly([p(3.4, 8), p(4.6, 10), p(5.5, 6), p(4.4, 2)], light)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (9, 7.4, 5.6, 3.8)[i]
    for share, tone in ((1, BLUE if i % 2 else BRASS), (.74, CYAN if i % 2 else GOLD), (.4, WHITE)):
        c.put(np.sqrt(np.abs(XX - OX)) + np.sqrt(np.abs(YY - OY)) < math.sqrt(r * share) * 1.28, tone)
    c.ink(INK)
    return c


def main():
    counts = {'rail': (rail, 5), 'claw': (claw, 13), 'ball': (ball, 5), 'mark': (mark, 4), 'crater': (crater, 5), 'burst': (burst, 7), 'dust': (dust, 5), 'chip': (chip, 4), 'spark': (spark, 4)}
    bake('claw-machine', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
