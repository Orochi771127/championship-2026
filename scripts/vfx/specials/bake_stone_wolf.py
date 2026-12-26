"""Bakes the wolf's head of rock of the wild-fang wolf king's special (MA20, move 298) into the pixel part pack `stone-wolf`.

    python scripts/vfx/specials/bake_stone_wolf.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  crack             the floor tears open, lava in the cracks: opens (3), glows (2), cools (3); 8
  head              a wolf's head of rock, half from the side, its muzzle to the left behind the foe, whose place is before the
                    open jaws: comes out of the floor (3), growls (1), jaws wide (2), closes (1), shut (2), crumbles (4); 13
  fangs             its near row of stone fangs with the two long ones, before the foe: closes (1), shut (2), crumbles (4); 7
  burst             the blow: splinters of rock and lava, hollow (7)
  rock, ember       what flies (6 and 4)

The pivot of `crack` is on the floor, that of `head` and `fangs` 150 above it and 46 behind the foe.
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb

INK, DARK, UMBER, BROWN, CLAY, OCHRE, SAND = rgb('1e1214', '3a2524', '573630', '7a4f3e', 'a0704e', 'cc9a62', 'f0cc98')
RUST, BRICK, SCARLET = rgb('6e2226', '9a3230', 'c44a3c')
RED, ORANGE, YOLK, WHITE = rgb('e03a1c', 'ff8a24', 'ffdc5a', 'fffbe0')
STONE, BONE, IVORY = rgb('a88c78', 'dcc4a4', 'fff0d8')
FLOOR, K, AX = OY + 150, 1.08, OX - 46  # the place of the foe is at AX
HINGE = (92, -64)
rocky = (DARK, UMBER, BROWN, CLAY, OCHRE, SAND)
ruddy = (DARK, RUST, RUST, BRICK, SCARLET, SAND)


def cells(X, Y, size, seed):
    """Lumps of rock: for every pixel a number of its lump, where in it the pixel lies towards the light, and how near the edge."""
    rng = np.random.default_rng(seed)
    n = 60
    px, py, off = rng.random((n, n)), rng.random((n, n)), rng.choice((-1, 0, 0, 0, 1), (n, n))
    gx, gy = np.floor(X / size).astype(int), np.floor(Y / size).astype(int)
    near, next_, lit, own = np.full(X.shape, 1e9), np.full(X.shape, 1e9), np.zeros(X.shape), np.zeros(X.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = (gx + dx) % n, (gy + dy) % n
            ax, ay = X - (gx + dx + px[iy, ix]) * size, Y - (gy + dy + py[iy, ix]) * size
            d = np.hypot(ax, ay)
            closer = d < near
            next_ = np.where(closer, near, np.minimum(next_, d))
            lit, own, near = np.where(closer, (-ax * .6 - ay * .8) / size, lit), np.where(closer, off[iy, ix], own), np.where(closer, d, near)
    return own, lit, next_ - near


class Piece:
    """A stiff part of the head, turned about the hinge of the jaws and moved."""

    def __init__(self, c, turn, down, seed):
        self.c, self.t, self.down = c, math.radians(turn), down
        x, y = (XX - AX) / K - HINGE[0], (YY - FLOOR - down) / K - HINGE[1]
        self.X = x * math.cos(self.t) + y * math.sin(self.t) + HINGE[0]
        self.Y = -x * math.sin(self.t) + y * math.cos(self.t) + HINGE[1]
        self.own, self.lit, self.edge = cells(self.X + 300, self.Y + 400, 19, seed)

    def at(self, p):
        x, y = p[0] - HINGE[0], p[1] - HINGE[1]
        return AX + (x * math.cos(self.t) - y * math.sin(self.t) + HINGE[0]) * K, FLOOR + self.down + (x * math.sin(self.t) + y * math.cos(self.t) + HINGE[1]) * K

    def mask(self, points):
        d = Canvas()
        d.poly([self.at(p) for p in points], INK)
        return d.on

    def flat(self, points, colour):
        self.c.put(self.mask(points), colour)

    def rock(self, points, tone, tones=rocky, line=True):
        """A face of the rock in its tone, broken into lumps that catch the light."""
        m = self.mask(points)
        if line:
            g = m.copy()
            for _ in range(2):
                for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
                    g |= np.roll(m, step, axis)
            g[:3] = g[-3:] = g[:, :3] = g[:, -3:] = False  # nothing comes in again on the other side
            self.c.put(g & ~m, INK)
        t = tone + self.own + (self.lit > .3).astype(int) - (self.lit < -.3).astype(int)
        t = np.where(self.edge < 1.5, t - 2, t)
        self.c.put(m, np.array(tones)[np.clip(t, 0, 5)][m])

    def vein(self, points, wide, hot):
        pts = [self.at(p) for p in points]
        for more, tone in ((1.6, DARK), (0, RED), (-.36 * wide, ORANGE if not hot else YOLK), (-.68 * wide, YOLK if not hot else WHITE)):
            for k, (p, q) in enumerate(zip(pts, pts[1:])):
                near_line(self.c, *p, *q, max(.6, (wide + more) * (1 - .5 * k / len(pts))), tone)

    def fang(self, x, y, long, wide, bend=0.0, dark=False):
        """A tooth of stone from its root at (x, y), `long` downwards (or upwards when negative)."""
        n = 8
        mid = [(x + bend * (k / n) ** 2, y + long * k / n) for k in range(n + 1)]
        for grow, share, shift, tone in ((1.9, 1, 0, INK), (0, 1, 0, UMBER if dark else STONE), (0, .74, -.18, BROWN if dark else BONE), (0, .36, -.4, CLAY if dark else IVORY)):
            left = [(p[0] + (shift - share) * wide * (1 - (k / n) ** 1.5) - grow, p[1]) for k, p in enumerate(mid)]
            right = [(p[0] + (shift + share) * wide * (1 - (k / n) ** 1.5) + grow, p[1]) for k, p in enumerate(mid)]
            if grow:
                left[-1], right[-1] = (mid[-1][0] - 1.6, mid[-1][1] + math.copysign(2, long)), (mid[-1][0] + 1.6, mid[-1][1] + math.copysign(2, long))
            self.flat(left + right[::-1], tone)


#        how far the upper jaw and the lower jaw are open (degrees), how deep the head still is in the floor, how hot it glows
HEAD = ((2, 0, 190, 0), (6, -2, 108, 0), (10, -4, 34, 1), (12, -7, 4, 0), (23, -17, 0, 1), (25, -18, 0, 2), (15, -8, 4, 1), (-1, 1, 12, 2), (0, 0, 10, 1), (0, 0, 10, 0), (0, 0, 12, 0), (0, 0, 14, 0), (0, 0, 16, 0))
LONG, UPPER, LOWER = (-64, 54), ((-84, 24), (-44, 20), (-26, 27), (-7, 22), (11, 25), (29, 20), (46, 22), (62, 16)), ((-74, 24), (-52, 30), (-35, 21), (-17, 26), (2, 22), (20, 25), (38, 20), (55, 18))


def skull(c, up, down, hot, i):
    s = Piece(c, up, down, 5)
    # The mane: slabs of red and brown rock that stand off, the far ones first.
    for pts, tone, tones in (
            (((96, -168), (142, -236), (150, -160)), 1, ruddy), (((120, -150), (182, -206), (168, -128)), 2, ruddy), (((130, -120), (192, -150), (168, -84)), 1, rocky),
            (((126, -92), (190, -96), (156, -46)), 2, ruddy), (((112, -66), (172, -44), (126, -10)), 1, rocky), (((92, -50), (142, -4), (84, -6)), 1, ruddy)):
        s.rock(pts, tone, tones)
    s.rock(((14, -160), (30, -232), (56, -170)), 1)  # the far ear
    s.rock(((40, -176), (92, -196), (136, -160), (148, -108), (128, -54), (92, -38), (66, -60), (58, -120)), 2)  # the neck
    # The inside of the mouth and the far teeth.
    s.flat(((-92, -84), (92, -72), (94, -50), (40, -66), (-86, -74)), RUST)
    for x, long in UPPER[1:7:2]:
        s.fang(x + 9, -76, long * .8, 6, 0, True)
    # Muzzle, cheek and brow, each face of it in its own tone.
    s.rock(((-98, -84), (-104, -98), (-94, -116), (-42, -130), (-8, -140), (14, -112), (30, -78), (-10, -74), (-60, -66)), 3)
    s.rock(((-94, -116), (-42, -130), (-6, -142), (8, -122), (-40, -114), (-84, -104)), 5, line=False)
    s.rock(((14, -112), (52, -124), (92, -108), (104, -66), (84, -50), (56, -60), (26, -76)), 3)
    s.rock(((-8, -140), (14, -176), (52, -190), (92, -178), (98, -132), (60, -124), (18, -116)), 3)
    s.rock(((-4, -142), (14, -174), (50, -188), (58, -168), (26, -152), (6, -132)), 5, line=False)
    s.rock(((-98, -84), (-60, -68), (-10, -76), (30, -80), (84, -54), (82, -46), (26, -66), (-10, -66), (-60, -56), (-94, -74)), 2)  # the lip
    # The near ear with its red inside.
    s.rock(((50, -180), (76, -266), (110, -162), (84, -160)), 3)
    s.flat(((66, -182), (78, -240), (96, -168), (82, -168)), RUST)
    s.flat(((68, -184), (77, -228), (82, -176)), BRICK)
    # Cheek tufts of stone.
    for pts, tone in ((((88, -112), (146, -118), (98, -84)), 4), (((84, -92), (138, -76), (88, -62)), 3), (((70, -76), (112, -40), (66, -54)), 4)):
        s.rock(pts, tone)
    # The nose, the eye under a heavy brow.
    s.flat(((-106, -98), (-100, -116), (-82, -118), (-78, -104), (-90, -94)), INK)
    s.flat(((-101, -103), (-97, -113), (-86, -115), (-88, -108)), UMBER)
    s.flat(((-6, -120), (12, -138), (46, -138), (42, -120), (20, -110)), INK)
    glow = (ORANGE, YOLK, WHITE)[hot]
    s.flat(((2, -121), (16, -132), (40, -133), (37, -122), (19, -114)), RED if hot < 2 else ORANGE)
    s.flat(((7, -121), (18, -129), (36, -130), (33, -122), (19, -116)), glow)
    s.flat(((18, -130), (25, -130), (24, -116), (20, -116)), INK)
    s.flat(((-20, -124), (-2, -150), (56, -152), (66, -130), (20, -129), (-2, -116)), DARK)
    s.rock(((-20, -128), (-4, -154), (40, -164), (70, -146), (56, -137), (20, -135), (-6, -122)), 5)
    # Lava in the cracks.
    s.vein(((60, -104), (72, -92), (68, -78), (80, -66)), 3.4, hot > 0)
    s.vein(((72, -92), (92, -98), (100, -112), (118, -120)), 3, hot > 0)
    s.vein(((48, -186), (42, -170), (52, -162), (48, -152)), 3, hot > 0)
    s.vein(((-36, -128), (-30, -114), (-42, -104), (-34, -90)), 3, hot > 0)
    s.vein(((128, -156), (138, -142), (130, -128), (148, -118)), 3.4, hot > 0)
    s.vein(((112, -58), (128, -52), (134, -36)), 3, hot > 0)
    for k in range(3):  # snarl folds on the muzzle
        s.flat(((-66 + k * 17, -112 - k * 3), (-58 + k * 17, -97 - k * 3), (-62 + k * 17, -97 - k * 3)), DARK)


def chin(c, low, down, hot):
    s = Piece(c, low, down, 8)
    s.rock(((-82, -52), (-88, -40), (-74, -16), (-30, -2), (40, 4), (104, -8), (128, -40), (100, -60), (40, -56), (-20, -56), (-60, -52)), 2)
    s.flat(((-76, -55), (-58, -58), (90, -66), (96, -50), (40, -50), (-20, -50), (-62, -46)), RUST)  # gum and tongue of lava
    s.flat(((-50, -54), (-10, -62), (60, -66), (88, -58), (40, -51), (-20, -51)), RED)
    s.flat(((-40, -54), (-8, -59), (58, -62), (40, -54), (-14, -53)), ORANGE if hot < 2 else YOLK)
    for x, long in LOWER[1:7:2]:
        s.fang(x + 8, -54, -long * .75, 6, 0, True)
    s.rock(((-82, -50), (-60, -46), (-20, -50), (40, -50), (96, -52), (100, -40), (40, -38), (-20, -38), (-62, -34), (-84, -38)), 4)
    s.vein(((-52, -34), (-44, -24), (-50, -14)), 3, hot > 0)
    s.vein(((24, -36), (34, -24), (28, -12), (42, -4)), 3, hot > 0)
    return s


def teeth(c, up, low, down, both=True):
    s = Piece(c, low, down, 8)
    for x, long in LOWER:
        s.fang(x, -46, -long, 6.6, 3)
    s = Piece(c, up, down, 5)
    for x, long in UPPER:
        s.fang(x, -64 - (4 if x > -30 else 0), long, 6.6, 3)
    s.fang(LONG[0], -66, LONG[1], 10, 12)


def head(i):
    c = Canvas()
    up, low, down, hot = HEAD[i]
    if up > 5:  # the throat, with fire far down in it
        a, b = Piece(c, up, down, 5), Piece(c, low, down, 8)
        for x, dip, tone in ((-34, 40, INK), (-26, 36, RUST), (6, 26, RED), (34, 18, ORANGE if hot < 2 else YOLK)):
            top, foot = a.at((x, -72)), b.at((x, -52))
            c.poly([top, a.at((92, -62)), b.at((92, -60)), foot, ((top[0] + foot[0]) / 2 + dip * .7, (top[1] + foot[1]) / 2)], tone)
    chin(c, low, down, hot)
    skull(c, up, down, hot, i)
    teeth(c, up, low, down)
    # What is still in the floor is not seen; broken floor stands round it.
    u = np.clip((XX - AX - 34) / 166, -1, 1)
    c.on &= YY < FLOOR + 4 + 16 * np.sqrt(1 - u * u)
    rng = random.Random(4)
    if i < 10:
        for k in sorted(range(19), key=lambda k: k % 2 == 0):
            v = (k / 18 - .5) * 2 + rng.uniform(-.03, .03)
            near = k % 2 == 0
            x, y = AX + 34 + v * 150, FLOOR + (8 if near else 0) + 15 * math.sqrt(max(0, 1 - v * v))
            tall, w = (rng.uniform(8, 20) if near else rng.uniform(18, 36)) * (1.4 if i < 3 else 1), rng.uniform(10, 19)
            q, red = rng.uniform(-.3, .5), k % 5 == 2
            top, side = (x + v * 7 + q * w * .4, y - tall), (x + v * 7 + w * .62, y - tall * rng.uniform(.5, .75))
            c.poly([(x - w - 2, y + 8), (x - w * .8 - 2, y - tall * .4), (top[0] - 1, top[1] - 3), (side[0] + 2, side[1] - 2), (x + w + 2, y + 8)], INK)
            c.poly([(x - w, y + 6), (x - w * .8, y - tall * .4), top, side, (x + w, y + 6)], RUST if red else UMBER)
            c.poly([(x - w, y + 6), (x - w * .8, y - tall * .4), top, (x - w * .1, y + 6)], SCARLET if red else CLAY)
            c.poly([(x - w * .8, y - tall * .4), top, side, (x + w * .1, y - tall * .5)], SAND if not red else OCHRE)
    if i > 8:
        c.on &= shards((i - 8) * .2, 30, 6)
    c.ink(INK)
    return c


def fangs(i):
    """Only what closes before the foe: two rows of teeth in a narrow lip of rock."""
    c = Canvas()
    up, low, down, hot = HEAD[i + 6]
    s = Piece(c, low, down, 8)
    s.rock(((-82, -46), (-60, -42), (-20, -46), (40, -46), (70, -48), (70, -38), (40, -36), (-20, -36), (-62, -32), (-84, -36)), 4)
    s = Piece(c, up, down, 5)
    s.rock(((-96, -80), (-60, -72), (-10, -80), (30, -82), (72, -66), (72, -56), (26, -70), (-10, -70), (-60, -60), (-94, -72)), 4)
    teeth(c, up, low, down)
    if i > 2:
        c.on &= shards((i - 2) * .2, 20, 3)
    c.ink(INK)
    return c


def crack(i):
    c, rng = Canvas(), random.Random(14)
    grow, wide = (.4, .75, 1, 1, 1, 1, 1, .96)[i], (4, 7, 9.5, 10.5, 9.5, 7, 4.4, 2)[i]
    rows = ((DARK, RED, ORANGE, YOLK), (DARK, RED, YOLK, WHITE), (DARK, RUST, RED, ORANGE))[0 if i < 3 else 1 if i < 5 else 2]
    lines = []
    for k in range(9):
        a, pts, r = k / 9 * math.tau + rng.uniform(-.2, .2), [], 0
        long = rng.uniform(120, 178) * grow
        for n in range(6):
            r = long * n / 5
            b = a + (.3 if n % 2 else -.3) / (.6 + .4 * n) * (n > 0)
            pts.append((OX + math.cos(b) * r, OY + math.sin(b) * r * .36))
        lines.append(pts)
        m = pts[3]
        b = [(m[0] + math.cos(a + .8 + .2 * n) * long * .1 * n, m[1] + math.sin(a + .8 + .2 * n) * long * .05 * n) for n in range(4)]
        lines.append(b)
    for n, tone in enumerate(rows):
        for pts in lines:
            for k, (p, q) in enumerate(zip(pts, pts[1:])):
                w = wide * (1 - n * .27) * (1 - (k + .5) / (len(pts) - 1)) * (.7 if len(pts) == 4 else 1)
                if w > .7:
                    near_line(c, *p, *q, w * .75, tone)
    c.ink(INK)
    for k in range(14):  # slabs of floor that lift along the cracks
        a = k / 14 * math.tau + .2
        r = 88 * grow * rng.uniform(.7, 1.2)
        x, y, h = OX + math.cos(a) * r, OY + math.sin(a) * r * .36, (10, 14, 15, 15, 15, 12, 8, 3)[i]
        c.poly([(x - 12, y + 5), (x - 4, y - h), (x + 9, y - h * .6), (x + 14, y + 5)], UMBER)
        c.poly([(x - 12, y + 5), (x - 4, y - h), (x + 9, y - h * .6), (x - 1, y + 1)], CLAY)
    c.ink(INK)
    return c


def splinter(c, x, y, a, long, wide, tones):
    p = lambda k, w: (x + math.cos(a) * long * k - math.sin(a) * wide * w, y + math.sin(a) * long * k + math.cos(a) * wide * w)
    c.poly([p(0, -.7), p(.4, -1), p(1, 0), p(.5, 1), p(0, .7)], tones[0])
    up = -1 if math.cos(a) > 0 else 1
    c.poly([p(0, .7 * up), p(.4 if up < 0 else .5, up), p(1, 0), p(.3, .1 * up)], tones[1])
    c.poly([p(.1, .5 * up), p(.42, .8 * up), p(.7, .3 * up)], tones[2])


def burst(i):
    c, rng = Canvas(), random.Random(5)
    r = (48, 84, 98, 108, 116, 122, 126)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.1, .1)
        r0, long = r * (.2 if i < 2 else .56 + .06 * i), r * rng.uniform(.55, .95) * (1 if i < 3 else .74 if i < 5 else .5)
        lava = k % 3 == 1
        splinter(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .84, a, long, (12, 14, 12, 10, 8, 5.4, 3.4)[i], (RED, ORANGE, YOLK if i > 2 else WHITE) if lava else (UMBER, CLAY, SAND))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        jag = .74 + .26 * np.abs((a / math.tau * 11 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.84, ORANGE), (.66, YOLK), (.46, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def rock(i):
    c, a = Canvas(), i * 1.05
    r = (12, 10, 12, 9, 11, 8)[i]
    pts = [(OX + math.cos(a + k * 1.05) * r * (1, .8, 1.1, .85, 1, .75)[k], OY + math.sin(a + k * 1.05) * r * (1, .8, 1.1, .85, 1, .75)[k]) for k in range(6)]
    top = min(range(6), key=lambda k: pts[k][0] * .6 + pts[k][1] * .8)
    red = i % 3 == 2
    c.poly(pts, RUST if red else UMBER)
    c.poly([pts[top - 1], pts[top], pts[(top + 1) % 6], (OX, OY)], SCARLET if red else OCHRE)
    c.poly([pts[(top + 1) % 6], pts[(top + 2) % 6], (OX, OY)], BRICK if red else CLAY)
    c.poly([pts[top - 1], pts[top - 2], (OX, OY)], BRICK if red else BROWN)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.4, 4.4, 3.4, 2.4)[i]
    for share, tone in ((1, RED), (.72, ORANGE), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'crack': (crack, 8), 'head': (head, 13), 'fangs': (fangs, 7), 'burst': (burst, 7), 'rock': (rock, 6), 'ember': (ember, 4)}
    bake('stone-wolf', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
