"""Bakes the back fins and the jaws of the split-jaw tyrant's special (MA21, move 195) into the pixel part pack `lava-fin`.

    python scripts/vfx/specials/bake_lava_fin.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  fin-<way>         one crystal fin that cuts through the floor to R, DR, D, UR, U, light running up in it; 3 each
  scar              the furrow behind it, a piece that lies any way: lava (2), cools (3); 5
  jaws              the tyrant's head straight up out of the floor, its jaws left and right, a horn on its nose; the pivot is
                    170 above the floor, the foe stands before the gullet: breaks out (2), wide (2), snaps (1), shut (1),
                    crumbles (4); 10
  rim               the burst floor before it: thrown up (2), lies (1), crumbles (3); 6
  burst             the blow: lava and rock, hollow (7)
  rock, flame       what flies (6 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, COAL, SLATE, STEEL, ASH = rgb('17131a', '2b2730', '403b46', '5e5864', '8a828c')
WINE, BLOOD, RED, ORANGE, AMBER, YOLK, WHITE = rgb('5c1418', '9c1e1c', 'e0401c', 'ff7a1c', 'ffae22', 'ffe066', 'fffbe0')
STONE, BONE, IVORY = rgb('a89a92', 'dcd0c4', 'fff6ea')
WAYS = {'R': 0, 'DR': 45, 'D': 90, 'UR': -45, 'U': -90}
FLOOR = OY + 170


def wedge(c, x, y, w, tall, lean, red=False):
    """A slab of floor that stands up."""
    top, side = (x + lean, y - tall), (x + lean + w * .55, y - tall * .6)
    c.poly([(x - w - 2, y + 2), (x - w * .8 - 2, y - tall * .4), (top[0] - 1, top[1] - 3), (side[0] + 2, side[1] - 2), (x + w + 2, y + 2)], INK)
    c.poly([(x - w, y), (x - w * .8, y - tall * .4), top, side, (x + w, y)], WINE if red else COAL)
    c.poly([(x - w, y), (x - w * .8, y - tall * .4), top, (x - w * .1, y)], RED if red else SLATE)
    c.poly([(x - w * .8, y - tall * .4), top, side, (x + w * .1, y - tall * .5)], AMBER if red else ASH)


def blob(c, x, y, rx, ry, seed, tones):
    a = np.arctan2((YY - y) / ry, (XX - x) / rx)
    d = np.hypot((XX - x) / rx, (YY - y) / ry) * (1 + .12 * np.sin(a * 5 + seed) + .08 * np.sin(a * 9 - seed))
    for share, tone in zip((1, .8, .56, .3), tones):
        c.put(d < share, tone)


HIGH = 96


def fin(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    ca, sa = math.cos(a), math.sin(a)
    spot = lambda s, t, h=0: (OX + s * ca - t * sa, OY + (s * sa + t * ca) * .6 - h)
    # The floor it splits: lava, and slabs that stand off on both sides.
    x, y = spot(-8, 0)
    blob(c, x, y + 2, 26 + 22 * abs(ca), 13 + 9 * abs(sa), i, (BLOOD, RED, AMBER, YOLK))
    c.ink(INK)
    rng = random.Random(3)
    slabs = [(s, t * (13 + 9 * (1 - abs(s) / 44)), rng.uniform(9, 17), k) for k, (s, t) in enumerate((s, t) for s in (-36, -14, 8, 28) for t in (-1, 1))]
    back = [q for q in slabs if q[0] * sa + q[1] * ca < 0]
    draw = lambda rows: [wedge(c, *spot(s, t), 8, tall + 3 * math.sin(i * 2.1 + k), -t * sa * .4 * 1.2 + ca * -3, k % 4 == 1) for s, t, tall, k in sorted(rows, key=lambda q: q[0] * sa + q[1] * ca)]
    draw(back)
    # The blade, dot by dot: swept back, thick at its foot, with panels between ribs as in the tyrant's own fin.
    h, u, side = np.meshgrid(np.arange(0, HIGH, .45), np.linspace(0, 1, 150), (-1, 1), indexing='ij')
    v = h / HIGH
    lo, hi = -32 + 6 * v - 14 * v ** 2, 34 * (1 - v) ** .8 - 38 * v ** 1.3
    s = lo + (hi - lo) * u
    t = side * 9 * (1 - v) ** .8 * np.sin(np.pi * u) ** .7
    px, py, deep = OX + s * ca - t * sa, OY + (s * sa + t * ca) * .6 - h, s * sa + t * ca
    tone = np.full(h.shape, 2)
    rib = np.abs((v * 4.6 + .7 * (1 - u) + .1) % 1 - .5)
    tone[rib > .36] = 4
    panel = (rib < .28) & (u > .24) & (u < .8)
    tone[panel] = 1
    tone[panel & (rib < .14)] = 0
    tone[(u > .87) | (v > .93)] = 4
    tone[(u > .94)] = 5
    tone[u < .1] = 1
    tone[(u >= .1) & (u < .17)] = 3
    tone[v < .07] = 5
    wave = np.abs((v - i / 3) % 1 - .1)
    tone[(wave < .1) & (tone < 5)] += 1
    tone[(wave < .04) & (tone < 5)] += 1
    if abs(ca) < .9:  # seen from its edge the side away from the light is darker
        tone[(side * -sa > 0) & (tone > 0)] -= 1
    row = np.array((WINE, BLOOD, RED, ORANGE, AMBER, YOLK, WHITE))[np.clip(tone + (tone > 1), 0, 6)]
    order = np.argsort((deep + h * .02).ravel(), kind='stable')
    ix, iy = np.clip(px, 2, 437).astype(int).ravel()[order], np.clip(py, 2, 437).astype(int).ravel()[order]
    d = Canvas()
    d.rgb[iy, ix], d.on[iy, ix] = row.reshape(-1, 3)[order], True
    full = d.on.copy()
    d.ink(INK)
    c.put(d.on, INK)
    c.rgb[full] = d.rgb[full]
    draw([q for q in slabs if q not in back])
    c.ink(INK)
    return c


def scar(i):
    c, rng = Canvas(), random.Random(9)
    size = (1, 1, .9, .74, .5)[i]
    blob(c, OX, OY, 34 * size, 15 * size, i * .4, ((BLOOD, RED, AMBER, YOLK), (BLOOD, RED, ORANGE, AMBER), (WINE, BLOOD, RED, ORANGE), (COAL, WINE, BLOOD, RED), (COAL, COAL, WINE, WINE))[i])
    c.ink(INK)
    for k in range(9):
        a = k / 9 * math.tau + .3
        wedge(c, OX + math.cos(a) * 32 * size, OY + 4 + math.sin(a) * 13 * size, 7 * size, rng.uniform(7, 14) * (1, 1, .9, .7, .4)[i], math.cos(a) * 4, k == 4 and i < 3)
    c.ink(INK)
    return c


def cells(X, Y, size, seed):
    """Plates: how far the pixel is from the gap between two of them, and its place in its plate towards the light."""
    rng, n = np.random.default_rng(seed), 60
    px, py = rng.random((n, n)), rng.random((n, n))
    gx, gy = np.floor(X / size).astype(int), np.floor(Y / size).astype(int)
    near, next_, lit = np.full(X.shape, 1e9), np.full(X.shape, 1e9), np.zeros(X.shape)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = (gx + dx) % n, (gy + dy) % n
            ax, ay = X - (gx + dx + px[iy, ix]) * size, Y - (gy + dy + py[iy, ix]) * size
            d = np.hypot(ax, ay)
            closer = d < near
            next_ = np.where(closer, near, np.minimum(next_, d))
            lit, near = np.where(closer, (-ax * .6 - ay * .8) / size, lit), np.where(closer, d, near)
    return next_ - near, lit


class Half:
    """One jaw, stiff, turned about its joint in the floor and moved up or down."""

    def __init__(self, c, joint, turn, down):
        self.c, self.j, self.t, self.down = c, joint, math.radians(turn), down
        x, y = XX - OX - joint[0], YY - FLOOR - down - joint[1]
        self.X, self.Y = x * math.cos(self.t) + y * math.sin(self.t) + joint[0], -x * math.sin(self.t) + y * math.cos(self.t) + joint[1]
        self.edge, self.lit = cells(self.X + 400, self.Y * .86 + 500, 25, 11)

    def at(self, x, y):
        x, y = x - self.j[0], y - self.j[1]
        return OX + x * math.cos(self.t) - y * math.sin(self.t) + self.j[0], FLOOR + self.down + x * math.sin(self.t) + y * math.cos(self.t) + self.j[1]

    def mask(self, pts):
        d = Canvas()
        d.poly([self.at(*p) for p in pts], INK)
        return d.on

    def flat(self, pts, tone):
        self.c.put(self.mask(pts), tone)

    def plates(self, pts, dark=0, hot=0):
        """Black plates of rock with lava in the gaps, brighter the hotter it is."""
        m = self.mask(pts)
        ring = Canvas()
        ring.on = m.copy()
        ring.ink(INK)
        ring.ink(INK)
        ring.on[:3] = ring.on[-3:] = ring.on[:, :3] = ring.on[:, -3:] = False
        self.c.put(ring.on & ~m, INK)
        t = np.clip(2 - dark + (self.lit > .16) + (self.lit > .42) - (self.lit < -.2), 0, 4)
        self.c.put(m, np.array((INK, COAL, SLATE, STEEL, ASH))[t][m])
        glow = np.sin(self.X * .035 + 1) + np.sin(self.Y * .041) > (-.5 if hot else -.1)
        self.c.put(m & (self.edge < 3), INK)
        for wide, tone in ((5.4, RED), (3.6, AMBER), (1.8, YOLK if not hot else WHITE)):
            self.c.put(m & glow & (self.edge < wide), tone)

    def fang(self, x, y, long, wide, up=0.0):
        """A tooth from the inner edge at (x, y), `long` to the right (or left when negative), its tip bent upwards by `up`."""
        n = 7
        mid = [(x + long * k / n, y - up * (k / n) ** 1.6) for k in range(n + 1)]
        for grow, share, shift, tone in ((2, 1, 0, INK), (0, 1, 0, STONE), (0, .74, -.18, BONE), (0, .36, -.42, IVORY)):
            a = [(p[0], p[1] + (shift - share) * wide * (1 - (k / n) ** 1.5) - grow) for k, p in enumerate(mid)]
            b = [(p[0], p[1] + (shift + share) * wide * (1 - (k / n) ** 1.5) + grow) for k, p in enumerate(mid)]
            if grow:
                a[-1] = b[-1] = (mid[-1][0] + math.copysign(2.6, long), mid[-1][1])
            self.flat(a + b[::-1], tone)


#        how far each jaw is turned out (degrees), how deep the head still is in the floor, how hot it glows
JAWS = ((3, 170, 1), (13, 62, 1), (17, 0, 1), (15, 3, 0), (3, 4, 1), (-7, 6, 0), (-6, 8, 0), (-6, 10, 0), (-5, 12, 0), (-5, 14, 0))


def jaws(i):
    c = Canvas()
    turn, down, hot = JAWS[i]
    low, up = Half(c, (-26, -8), -turn, down), Half(c, (30, -8), turn, down)
    # The gullet between them, fire far down in it.
    if i < 10:
        for k, tone in enumerate((INK, WINE, BLOOD, RED, ORANGE if hot else RED, YOLK if hot else ORANGE)):
            e = k * 9
            c.poly([low.at(-44 + e, -4), low.at(-52 + e * 1.1, -96 + e * 1.4), low.at(-40 + e * .8, -112 + e * 1.8), (OX, FLOOR + down - 74 + e * 1.1), up.at(44 - e * .8, -116 + e * 1.8), up.at(54 - e * 1.1, -96 + e * 1.4), up.at(48 - e, -4)], tone)
    # The lower jaw, on the left: pale throat outside, plates, teeth.
    low.plates([(-30, 0), (-22, -60), (-30, -120), (-44, -176), (-62, -216), (-78, -206), (-92, -150), (-98, -80), (-92, 0)], 0, hot)
    low.flat([(-84, 0), (-92, -80), (-88, -150), (-77, -200), (-83, -150), (-78, -80), (-66, 0)], STONE)
    low.flat([(-86, 0), (-94, -80), (-89, -150), (-78, -204), (-86, -150), (-84, -80), (-76, 0)], IVORY)
    strip = low.mask([(-86, 0), (-94, -80), (-89, -150), (-78, -204), (-86, -150), (-84, -80), (-76, 0)])
    for y in (-28, -58, -88, -118, -146, -172):
        c.put(low.mask([(-99, y), (-70, y + 3), (-70, y + 6), (-99, y + 3)]) & strip, STONE)
    low.flat([(-32, -20), (-24, -62), (-32, -121), (-46, -176), (-62, -213), (-54, -176), (-42, -120), (-36, -62), (-42, -20)], WINE)
    # The upper jaw, on the right: snout, brow and eye, the horn on its nose.
    horn = [(66, -216), (70, -238), (92, -270), (128, -300), (116, -262), (104, -222), (96, -196)]
    up.flat([(63, -214), (67, -240), (90, -273), (133, -307), (119, -261), (107, -221), (98, -192)], INK)
    up.flat(horn, RED)
    up.flat([(68, -218), (72, -238), (93, -270), (126, -298), (102, -262), (88, -222), (80, -204)], ORANGE)
    up.flat([(69, -220), (73, -238), (93, -268), (120, -293), (92, -260), (79, -228)], AMBER if not hot else YOLK)
    for k in range(3):
        x, y = 88 + k * 9, -218 - k * 20
        up.flat([(x - 7, y), (x + 2, y - 15), (x + 11, y - 6), (x + 5, y + 8)], BLOOD if not hot else AMBER)
    for pts in ([(92, -150), (128, -176), (116, -128)], [(104, -112), (146, -136), (124, -84)], [(104, -70), (146, -84), (116, -34)]):  # plates that stand off its back
        up.plates(pts, 1, hot)
    up.plates([(32, 0), (24, -60), (34, -124), (48, -180), (58, -222), (78, -236), (98, -214), (104, -164), (118, -116), (124, -58), (112, 0)], 0, hot)
    up.flat([(34, -20), (26, -62), (36, -124), (50, -180), (60, -219), (60, -180), (46, -122), (38, -62), (44, -20)], WINE)
    up.flat([(72, -212), (80, -224), (88, -214), (80, -204)], INK)
    up.flat([(76, -212), (80, -219), (85, -213), (80, -208)], ORANGE)
    up.flat([(54, -78), (66, -116), (92, -130), (98, -104), (80, -80)], INK)
    up.flat([(63, -86), (71, -112), (87, -120), (90, -104), (77, -88)], RED)
    up.flat([(66, -90), (73, -110), (85, -116), (86, -104), (76, -91)], YOLK if not hot else WHITE)
    up.flat([(74, -112), (78, -114), (80, -91), (76, -90)], INK)
    up.flat([(92, -134), (102, -128), (106, -98), (88, -72), (82, -78), (94, -102)], AMBER)
    up.flat([(94, -132), (101, -126), (103, -106), (97, -100)], YOLK)
    # The teeth: they point inwards and up.
    for y, long in ((-52, 20), (-80, 25), (-108, 21), (-134, 27), (-160, 20), (-184, 24)):
        q = -24 - max(0, -y - 62) * .2 - max(0, -y - 120) * .1
        low.fang(q - 7, y, long + 7, 9, 12)
    low.fang(-60, -204, 19, 8, 17)
    for y, long in ((-38, 18), (-66, 24), (-94, 20), (-122, 28), (-150, 20), (-176, 26), (-202, 18)):
        q = 25 + max(0, -y - 62) * .2 + max(0, -y - 130) * .06
        up.fang(q + 8, y, -long - 7, 9, 12)
    u = np.clip((XX - OX - 6) / 150, -1, 1)
    c.on &= YY < FLOOR + 4 + 12 * np.sqrt(1 - u * u)
    if i > 5:
        c.on &= shards((i - 5) * .21, 30, 6)
    c.ink(INK)
    return c


def rim(i):
    """Slabs of floor thrown up in a wreath, lava between them; the pivot is on the floor."""
    c, rng = Canvas(), random.Random(6)
    big = (.8, 1.1, 1, .9, .7, .44)[i]
    for k in range(11):
        v = (k / 10 - .5) * 2
        x, y = OX + v * 142 * (.8 if i == 0 else 1), OY + 26 * math.sqrt(max(0, 1 - v * v)) - 2
        if i < 4 and k % 2:
            for grow, tones in ((2.2, (INK,) * 3), (0, (RED, AMBER, WHITE) if i < 3 else (BLOOD, RED, ORANGE))):
                tongue(c, x, y + 3, -math.pi / 2 + v * .5, (62, 78, 34, 20)[i] * (.6 + .5 * abs(v)) + grow, 9 + grow, v * 9, tones)
        wedge(c, x, y + 4, rng.uniform(13, 19) * big, rng.uniform(16, 30) * big * (.7 + .6 * abs(v)), v * 12, k % 4 == 1)
    c.ink(INK)
    if i > 3:
        c.on &= shards((i - 3) * .26, 20, 2)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(7)
    r = (48, 84, 98, 108, 116, 122, 126)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.1, .1)
        start, long = r * (.2 if i < 2 else .58 + .06 * i), r * rng.uniform(.6, 1) * (1 if i < 4 else .7)
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .86
        if k % 3 == 1:
            w = (12, 14, 12, 10, 8, 5, 3)[i]
            q = lambda k_, w_: (x + math.cos(a) * long * k_ - math.sin(a) * w * w_, y + math.sin(a) * long * k_ + math.cos(a) * w * w_)
            c.poly([q(0, -.7), q(.4, -1), q(1, 0), q(.5, 1), q(0, .7)], COAL)
            s = -1 if math.cos(a) > 0 else 1
            c.poly([q(0, .7 * s), q(.45, s), q(1, 0), q(.2, 0)], STEEL)
            c.poly([q(0, -.12), q(.8, -.05), q(.8, .12), q(0, .2)], ORANGE if i > 3 else AMBER)
        else:
            tongue(c, x, y, a, long, (17, 18, 15, 12, 9, 6, 4)[i], 9 * (1 if k % 2 else -1), (RED, AMBER, WHITE) if i < 4 else (BLOOD, RED, ORANGE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        jag = .76 + .24 * np.abs((a / math.tau * 11 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.84, AMBER), (.66, YOLK), (.46, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def rock(i):
    c, a = Canvas(), i * 1.05 + .2
    r = (12, 10, 13, 9, 11, 8)[i]
    pts = [(OX + math.cos(a + k * 1.05) * r * (1, .8, 1.1, .85, 1, .75)[k], OY + math.sin(a + k * 1.05) * r * (1, .8, 1.1, .85, 1, .75)[k]) for k in range(6)]
    top = min(range(6), key=lambda k: pts[k][0] * .6 + pts[k][1] * .8)
    c.poly(pts, COAL)
    c.poly([pts[top - 1], pts[top], pts[(top + 1) % 6], (OX, OY)], ASH)
    c.poly([pts[(top + 1) % 6], pts[(top + 2) % 6], (OX, OY)], STEEL)
    for q, tone in ((2.6, RED), (1.3, YOLK)):
        near_line(c, *pts[(top + 2) % 6], OX, OY, q, tone)
        near_line(c, OX, OY, *pts[top - 1], q, tone)
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    tongue(c, OX, OY + 14, -math.pi / 2, (20, 30, 33, 26, 15)[i], (8, 10, 9, 7, 4)[i], (6, -6, 8, -8, 6)[i], (RED, AMBER, WHITE) if i < 3 else (BLOOD, RED, ORANGE))
    c.ink(INK)
    return c


def main():
    counts = {'scar': (scar, 5), 'jaws': (jaws, 10), 'rim': (rim, 6), 'burst': (burst, 7), 'rock': (rock, 6), 'flame': (flame, 5)}
    bake('lava-fin', {**{f'fin-{way}': [(fin, way, i) for i in range(3)] for way in WAYS}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
