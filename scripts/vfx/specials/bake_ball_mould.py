"""Bakes the casting mould of the red mech dragon's special (AW40, move 417) into the pixel part pack `ball-mould`.

    python scripts/vfx/specials/bake_ball_mould.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mould             two halves of red steel on a hinge, with gold fins; the pivot is 44 over the floor under the hinge: open and empty (1),
                    closing (1), shut (1), the seam glows (2), opening (1), open and hot (2), cold (1), to pieces (3); 12
  piston            a ram that points from -90 to 90 degrees: drawn in (13), shot out (13); the pivot is the front of its barrel
  ball              the red-hot iron ball: rolls (4), cools and cracks (1), to pieces (3); 8
  burst             the blow: long steel sparks and hot splinters, hollow (7)
  steam, scale, ember     (5, 4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, PITCH, COAL, IRON, STEEL, SILVER, SHINE = rgb('180d12', '2a2028', '413842', '625a66', '8c8692', 'bab8c2', 'e6e8ec')
WINE, RED, SCARLET, CORAL, PINK = rgb('6a101c', 'a81c28', 'dc2c30', 'f4584a', 'ffa08a')
BRONZE, GOLD, SUN, PALE = rgb('8a5416', 'd8952a', 'f8c850', 'fff0b0')
EMBER, FLAME, ORANGE, AMBER, YOLK, WHITE = rgb('8c1c10', 'dc3812', 'fb7418', 'ffac2c', 'ffe26c', 'fffce0')
FOG, MIST = rgb('a8a4ae', 'd6d4da')
RED5, IRON5, GOLD5 = (WINE, RED, SCARLET, CORAL, PINK), (PITCH, COAL, IRON, STEEL, SILVER), (BRONZE, BRONZE, GOLD, SUN, PALE)
VIEW, LIGHT = np.array((0, .5, .866)), np.array((-.52, .64, .56))
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)
flat = lambda p: (OX + p[0], OY + 44 - p[1] * .88 + p[2] * .48)  # x right, y up, z towards the viewer
UP = np.array((0, 1.0, 0))


def lay(c, part, ink=INK):
    """One solid thing over all before it, with its own dark line."""
    c.put(grown(part.on), ink)
    c.put(part.on, ink)
    c.rgb[part.on] = part.rgb[part.on]


def tone(tones, normal, more=0):
    return tones[min(4, max(0, int(np.digitize(unit(normal) @ LIGHT, (-.25, .15, .5, .8))) + more))]


def fin(c, root, d, side, long, wide):
    """A blade of the wing: red with a golden edge."""
    p = lambda k, w: flat(root + d * long * k + side * wide * w)
    s = Canvas()
    s.poly([p(0, -.6), p(.35, -1), p(1, .3), p(.4, .1)], SCARLET)
    s.poly([p(0, .6), p(.4, 1), p(1, .3), p(.4, .1), p(0, 0)], GOLD)
    s.poly([p(.05, -.3), p(.36, -.7), p(.8, .1), p(.36, -.1)], CORAL)
    s.poly([p(.1, .3), p(.42, .6), p(.8, .34), p(.4, .3)], SUN)
    lay(c, s)


SWING = (84, 42, 0, 0, 0, 38, 82, 86, 84, 84, 88, 92)
HEAT = (0, 0, 0, 1, 2, 3, 3, 2, 0, 0, 0, 0)
WIDE, TALL, DEEP, CUT = 112, 150, 52, 30


def half(c, side, i):
    a, heat = math.radians(SWING[i]), HEAT[i]
    u, n = np.array((side * math.sin(a), 0, math.cos(a))), np.array((-side * math.cos(a), 0, math.sin(a)))
    base = np.array((side * (3 if SWING[i] == 0 else 6), 14.0, -56 + 40 * math.sin(a)))
    at = lambda x, y, z=0: base + u * x + UP * y - n * z  # on the cut face: out from the hinge, up, and into the block
    ring = lambda k, z: [at(*q, z) for q in ((k + CUT * .4, k), (WIDE - CUT - k * .4, k), (WIDE - k, CUT + k * .4), (WIDE - k, TALL - CUT - k * .4), (WIDE - CUT - k * .4, TALL - k), (CUT * .8 + k * .4, TALL - k), (k, TALL - CUT * .8 - k * .4), (k, CUT * .4 + k * .4))]
    # The fins on its back, up and away, like a folded wing.
    for k in range(4):
        d = unit(-n * (.95 - k * .22) + UP * (.55 + .25 * k) + u * (.15 + (.95 - .3 * k) * math.sin(a)))
        fin(c, at(WIDE * (.5 + .2 * math.sin(a)), 96 + k * 12, DEEP - 6), d, unit(np.cross(d, VIEW)) * side * -1, 74 + 12 * (k in (1, 2)), 13)
    for q in (24, WIDE - 22):  # feet with claws
        s = Canvas()
        for z in (6, DEEP - 8):
            x, y = flat(at(q, -8, z))
            near_line(s, x, y - 12, x, y - 2, 10, IRON)
            near_line(s, x - 3, y - 12, x - 3, y - 4, 4, SILVER)
            for w in (-7, 0, 7):
                near_line(s, x + w, y + 3, x + w * 1.4, y + 7, 3.6, PALE)
        lay(c, s)
    front, back = ring(0, 0), ring(13, DEEP)
    mid = at(WIDE / 2, TALL / 2, DEEP / 2)
    s = Canvas()
    for k in range(8):
        m = (k + 1) % 8
        face = [front[k], front[m], back[m], back[k]]
        v = np.cross(face[1] - face[0], face[3] - face[0])
        v = unit(v if v @ (np.mean(face, 0) - mid) > 0 else -v)
        if v @ VIEW < .02:
            continue
        s.poly([flat(p) for p in face], tone(RED5, v))
        mix = lambda e, f: front[k] * (1 - e) * (1 - f) + front[m] * e * (1 - f) + back[m] * e * f + back[k] * (1 - e) * f
        s.poly([flat(mix(*q)) for q in ((0, 0), (1, 0), (1, .24), (0, .24))], tone(IRON5, v, 1))
        s.poly([flat(mix(*q)) for q in ((0, .24), (1, .24), (1, .33), (0, .33))], tone(GOLD5, v))
        if np.linalg.norm(front[m] - front[k]) > 60:
            s.poly([flat(mix(*q)) for q in ((.16, .5), (.84, .5), (.76, .8), (.24, .8))], tone(RED5, v, -1))
            s.poly([flat(mix(*q)) for q in ((.2, .55), (.8, .55), (.74, .66), (.26, .66))], tone(IRON5, v, -1) if heat < 1 else ORANGE)
        near_line(s, *flat(front[k]), *flat(back[k]), .8, INK)
    v = -n
    if v @ VIEW > .02:
        s.poly([flat(p) for p in back], tone(RED5, v))
        s.poly([flat(p) for p in ring(26, DEEP)], tone(IRON5, v))
        s.poly([flat(p) for p in ring(33, DEEP)], tone(RED5, v, 1))
    if n @ VIEW > .02:  # the cut face with its hollow
        s.poly([flat(p) for p in front], tone(IRON5, n, 1))
        s.poly([flat(p) for p in ring(5, 0)], tone(IRON5, n))
        s.poly([flat(p) for p in ring(11, 0)], PITCH)
        s.poly([flat(p) for p in ring(13, 0)], tone(RED5, n))
        m = at(WIDE / 2 + 2, TALL / 2)
        around = lambda r, dx=0, dy=0, z=0: [flat(m + u * (math.cos(t) * r + dx) + UP * (math.sin(t) * r + dy) - n * z) for t in np.linspace(0, math.tau, 40)]
        s.poly(around(47), INK)
        s.poly(around(45), GOLD)
        s.poly(around(45, 0, -1.5), BRONZE)
        s.poly(around(41), INK)
        bowl = ((PITCH, COAL, IRON, STEEL), None, None, (FLAME, ORANGE, AMBER, YOLK))[heat] or (EMBER, FLAME, ORANGE, AMBER)
        for k, colour in enumerate(bowl):
            s.poly(around(39.5 - k * 8.4, side * k * 2.4, -k * 3.4), colour)
        for x, y in ((20, 22), (WIDE - 22, 22), (WIDE - 22, TALL - 22), (22, TALL - 22)):
            bx, by = flat(at(x, y))
            s.dot(bx, by, 7, lambda X, Y: np.hypot(X - bx, Y - by) < 6, INK)
            s.dot(bx, by, 7, lambda X, Y: np.hypot(X - bx, Y - by) < 4.8, GOLD)
            s.dot(bx - 1, by - 1, 7, lambda X, Y: np.hypot(X - bx + 1, Y - by + 1) < 2.4, PALE)
        near_line(s, *flat(at(WIDE / 2 + 2, TALL - 12)), *flat(at(WIDE / 2 + 2, TALL / 2 + 41)), 5, INK)  # the channel it is poured through
        near_line(s, *flat(at(WIDE / 2 + 2, TALL - 8)), *flat(at(WIDE / 2 + 2, TALL / 2 + 43)), 3.2, AMBER if heat else COAL)
    lay(c, s)


def mould(i):
    c, heat = Canvas(), HEAT[i]
    s = Canvas()  # the hinge
    z = -56 + 40 * math.sin(math.radians(SWING[i])) - 6
    for k in range(5):
        near_line(s, *flat((0, 24 + k * 30, z)), *flat((0, 42 + k * 30, z)), 9, GOLD if k % 2 else IRON)
        near_line(s, *flat((-3, 26 + k * 30, z)), *flat((-3, 40 + k * 30, z)), 3.4, PALE if k % 2 else SILVER)
    lay(c, s)
    half(c, -1, i)
    half(c, 1, i)
    if SWING[i] == 0:  # the seam between the two, and the funnel on top
        s, z = Canvas(), 58
        top, low = flat((0, 14 + TALL, 40)), flat((0, 20, 56))
        if heat:
            near_line(s, *flat((0, 14 + TALL, -10)), *flat((0, 14 + TALL - 14, 42)), 4 + heat, FLAME)
            near_line(s, OX, top[1] + 8, OX, low[1] - 4, 4 + heat * 1.6, FLAME)
            near_line(s, OX, top[1] + 10, OX, low[1] - 8, 1.6 + heat * 1.4, YOLK if heat > 1 else AMBER)
            c.put(s.on, FLAME)
            c.rgb[s.on] = s.rgb[s.on]
        s = Canvas()
        for k, y in enumerate((48, 88, 128)):  # clamps over the seam
            x, y = flat((0, y, 58))
            s.poly([(x - 17, y - 7), (x + 17, y - 7), (x + 13, y + 8), (x - 13, y + 8)], IRON)
            s.poly([(x - 17, y - 7), (x + 17, y - 7), (x + 15, y - 2), (x - 15, y - 2)], SHINE)
            for w in (-9, 9):
                s.dot(x + w, y + 2, 5, lambda X, Y: np.hypot(X - x - w, Y - y - 2) < 3, SUN)
        lay(c, s)
        s = Canvas()
        x, y = flat((0, 14 + TALL + 4, 0))
        s.poly([(x - 21, y - 20), (x + 21, y - 20), (x + 11, y + 6), (x - 11, y + 6)], IRON)
        s.poly([(x - 21, y - 20), (x - 6, y - 20), (x - 3, y + 6), (x - 11, y + 6)], SILVER)
        s.dot(x, y - 20, 24, lambda X, Y: np.hypot(X - x, (Y - y + 20) / .4) < 21, STEEL)
        s.dot(x, y - 20, 24, lambda X, Y: np.hypot(X - x, (Y - y + 20) / .4) < 16, (PITCH, ORANGE, YOLK)[heat])
        lay(c, s)
    c.ink(INK)
    if i > 8:
        c.on &= shards((i - 8) * .25, 34, 2)
        c.ink(INK)
    return c


def piston(degrees, out):
    c, a = Canvas(), math.radians(degrees)
    f, s = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    lit = -s if math.cos(a) * .8 - math.sin(a) * .6 >= 0 else s  # which side of it looks to the upper left

    def tube(f0, f1, r0, r1, tones):
        r = r0 + (r1 - r0) * np.clip((f - f0) / (f1 - f0), 0, 1)
        part = Canvas()
        part.put((f >= f0) & (f <= f1) & (np.abs(s) <= r), tones[0])
        for lim, colour in ((-.62, tones[1]), (-.1, tones[2]), (.34, tones[3]), (.62, tones[4]), (.84, tones[3])):
            part.put((f >= f0) & (f <= f1) & (np.abs(s) <= r) & (lit / r > lim), colour)
        lay(c, part)
    long = 84 if out else 16
    for side in (-1, 1):  # two fins at its rear
        p = lambda k, w: (OX + math.cos(a) * k - math.sin(a) * w * side, OY + math.sin(a) * k + math.cos(a) * w * side)
        part = Canvas()
        part.poly([p(-34, 16), p(-62, 22), p(-104, 50), p(-84, 14)], SCARLET)
        part.poly([p(-62, 22), p(-104, 50), p(-76, 24)], SUN)
        lay(c, part)
    tube(-96, -82, 13, 19, IRON5)
    tube(0, long, 9, 9, (IRON, STEEL, SILVER, SHINE, WHITE))
    tube(-82, 0, 26, 26, RED5)
    tube(-70, -62, 28, 28, GOLD5)
    tube(-10, 4, 30, 30, IRON5)
    tube(-46, -26, 27, 27, (PITCH, PITCH, COAL, IRON, STEEL))
    for w in (-14, 0, 14):
        c.put((np.abs(f + 36) < 6) & (np.abs(s - w) < 2.4), AMBER if out else FLAME)
    tube(long, long + 12, 24, 30, IRON5)
    tube(long + 12, long + 19, 30, 27, GOLD5)
    c.ink(INK)
    return c


def ball(i):
    c, r, roll = Canvas(), 40, min(i, 4) * .5
    X, Y = (XX - OX) / r, (YY - OY) / r
    q = X * X + Y * Y
    Z = np.sqrt(np.maximum(1 - q, 0))
    lit = -.5 * X - .62 * Y + .6 * Z
    tones = (EMBER, FLAME, ORANGE, AMBER, YOLK, WHITE) if i < 4 else (PITCH, EMBER, FLAME, FLAME, ORANGE, AMBER)
    c.put(q < 1, tones[0])
    for lim, colour in zip((-.3, .05, .4, .72, .93), tones[1:]):
        c.put((q < 1) & (lit > lim), colour)
    # Plates of dark scale swim on it.
    rng = random.Random(4)
    ca, sa = math.cos(roll), math.sin(roll)
    for _ in range(11):
        v = unit((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)))
        v = np.array((v[0] * ca + v[2] * sa, v[1], -v[0] * sa + v[2] * ca))
        if v[2] < .1:
            continue
        near = X * v[0] + Y * v[1] + Z * v[2] + .025 * np.sin(X * 17 + v[0] * 9) + .025 * np.sin(Y * 19)
        size = rng.uniform(.93, .965) - (.05 if i > 3 else 0)
        c.put((q < 1) & (near > size), EMBER if i < 4 else PITCH)
        c.put((q < 1) & (near > size + .018) & (lit < .6), COAL)
        c.put((q < 1) & (near > size + .018) & (lit >= .6), IRON)
    if i < 4:  # flames that lick round it
        d, rng = Canvas(), random.Random(i + 20)
        for k in range(9):
            b = -math.pi / 2 + (k - 4) * .36 + rng.uniform(-.1, .1)
            tongue(d, OX + math.cos(b) * r * .8, OY + math.sin(b) * r * .8, -math.pi / 2 + (b + math.pi / 2) * .55, rng.uniform(16, 24) + 13 * (k % 2), 9, rng.uniform(-9, 9), (FLAME, ORANGE, YOLK))
        d.on &= q > 1
        d.put(grown(c.on) & (q > .97), INK)
        c.put(d.on & ~c.on, FLAME)
        at = d.on & (q > .97)
        c.rgb[at], c.on[at] = d.rgb[at], True
    if i > 4:
        c.on &= shards((i - 4) * .24, 22, 6)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (60, 98, 108, 117, 124, 130, 134)[i]
    for k in range(34):  # long thin sparks, as from a grinding wheel, some forked
        a = k / 34 * math.tau + rng.uniform(-.08, .08)
        r0, r1 = r * (.2 if i < 2 else .5 + .075 * i), r * rng.uniform(.8, 1.4)
        if r1 - r0 < 8:
            continue
        w, p = (4.4, 4.6, 4, 3.4, 2.8, 2.2, 1.6)[i], lambda q, b=a: (OX + math.cos(b) * q, OY + math.sin(b) * q * .9)
        for share, colour in ((1, FLAME), (.62, AMBER), (.3, WHITE)):
            near_line(c, *p(r0), *p(r1), max(.7, w * share), colour)
            if k % 3 == 0:
                near_line(c, *p((r0 + r1) / 2), *p(r1 * .95, a + .13), max(.6, w * share * .7), colour)
    for k in range(8):  # splinters of hot iron
        a, d = k / 8 * math.tau + .2, r * (.62 + .05 * i)
        x, y, w = OX + math.cos(a) * d, OY + math.sin(a) * d * .9, (15, 20, 18, 15, 12, 9, 6)[i]
        s = Canvas()
        s.poly([(x + math.cos(a) * w * 1.5, y + math.sin(a) * w * 1.5), (x - math.sin(a) * w * .6, y + math.cos(a) * w * .6), (x - math.cos(a) * w, y - math.sin(a) * w), (x + math.sin(a) * w * .7, y - math.cos(a) * w * .7)], COAL if k % 2 else EMBER)
        s.poly([(x + math.cos(a) * w, y + math.sin(a) * w), (x - math.sin(a) * w * .3, y + math.cos(a) * w * .3), (x - math.cos(a) * w * .6, y - math.sin(a) * w * .6)], ORANGE)
        lay(c, s)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        jag = .8 + .2 * np.abs((a / math.tau * 9 + .2 * i) % 1 - .5) * 2
        for share, colour in ((.86, FLAME), (.76, ORANGE), (.62, YOLK), (.44, WHITE)):
            c.put(d < r * share * jag, colour)
    c.ink(INK)
    return c


def steam(i):
    c, rng = Canvas(), random.Random(9)
    r, far = (9, 15, 18, 12, 7)[i], (8, 22, 34, 46, 56)[i]
    puffs = [(OX + far * k / 4 + rng.uniform(-3, 3), OY - far * .5 * (k / 4) ** 2 + rng.uniform(-4, 4), r * (.55 + .5 * k / 4) * rng.uniform(.8, 1.1)) for k in range(5)]
    for share, colour, off in ((1, FOG, 0), (.8, MIST, -2), (.5, WHITE, -4)):
        for x, y, q in puffs:
            c.dot(x + off, y + off, q + 1, lambda X, Y: np.hypot(X - x - off, Y - y - off) < q * share, colour)
    c.ink(IRON)
    return c


def scale(i):
    c, a = Canvas(), i * .8 + .3
    p = lambda b, r: (OX + math.cos(a + b) * r * (1 if i % 2 else .8), OY + math.sin(a + b) * r * (.7 if i % 2 else 1))
    c.poly([p(0, 15), p(1.1, 11), p(2.2, 14), p(3.4, 10), p(4.6, 14), p(5.5, 9)], COAL)
    c.poly([p(0, 12), p(1.1, 8), p(2.2, 3), p(5, 6)], STEEL)
    c.poly([p(2.4, 12), p(3.4, 9), p(4.3, 11), p(3.4, 4)], ORANGE)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 5, 3.8, 2.6)[i]
    for share, colour in ((1, FLAME), (.7, AMBER), (.36, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, colour)
    c.ink(INK)
    return c


def main():
    counts = {'mould': (mould, 12), 'ball': (ball, 8), 'burst': (burst, 7), 'steam': (steam, 5), 'scale': (scale, 4), 'ember': (ember, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('ball-mould', {**clips, 'piston': [(piston, a, out) for out in (0, 1) for a in ANGLES]})


if __name__ == '__main__':
    main()
