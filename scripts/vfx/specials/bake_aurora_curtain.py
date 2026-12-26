"""Bakes the northern lights of the aurora shark's special (MA67, move 608) into the pixel part pack `aurora-curtain`.

    python scripts/vfx/specials/bake_aurora_curtain.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  gleam             their light on the floor: spreads (2), waves (2), goes out (2); 6
  curtain           a curtain of northern lights in folds, behind the foe: comes down (4), waves (3), is cut from its lower left
                    to its upper right (6); 13
  high, low         the two halves once it is torn: whole (1), they thin out ray by ray (4); 5 each
  fin               a shark's fin that cuts through the light, uphill to the right (3)
  shark             a shark of light, to the right: comes with its jaws open (1), wide (1), bites (1), swims on (1), goes to
                    streaks of light (3); 7
  burst             the blow: blades of light, hollow (7)
  mote              (4)

The pivot of `curtain`, `high` and `low` is 150 above the floor; that of `fin` is on the cut; the foe is in the jaws of `shark`
at (CATCH, 0).
"""
import math
import random

import numpy as np

from bake_root_hands import over
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, NAVY, DEEP, TEAL, SEA, MINT, PALE, CREAM = rgb('081120', '14304c', '1a5870', '23909a', '40c8b4', '7cf2d0', 'c8fbd2', 'fbfff0')
WINE, CORAL, PEACH = rgb('a8485c', 'fa8c84', 'ffc4ae')
UMBER, GOLD, SUN = rgb('9a6426', 'f8c966', 'ffedaa')
FLOOR, CATCH = OY + 150, 118


def noise(s, seed, rows=((3, 0.5), (7, 0.32), (17, 0.26), (41, 0.2))):
    """A smooth line of chance, about -1 to 1."""
    rng = np.random.default_rng(seed)
    return sum(a * np.sin(s * f * math.tau * 0.5 + rng.uniform(0, 6.3)) for f, a in rows)


def cut(x):
    """The height of the cut above the floor at `x` from the middle."""
    return 122 + 0.40 * x + 8 * np.sin(x / 27) + 3 * np.sin(x / 9)


def lights(phase, long=1.0, thin=0.0):
    """The curtain: a band that runs to and fro in folds, one upright strip after the other. Returns canvas and depth lines."""
    n = 2600
    s = np.linspace(0, 1, n)
    turn = s * 25 + phase
    x = (s - 0.5) * 284 + 35 * np.sin(turn) + 6 * np.sin(s * 47 - phase)
    z = 17 * np.cos(turn + 0.5) + 8 * np.sin(s * 9 + 0.5 * phase)
    front = np.gradient(x) > 0
    wind = s * 150 + 1.3 * np.sin(s * 210)
    strip = np.floor(wind)  # it is made of upright rays, each as bright as it likes
    luck = np.random.default_rng(7).random((3, 156))[:, strip.astype(int)]
    flick = np.sin(phase * 2 + luck[1] * 6.3)
    fold = np.cos(turn - 0.5)  # bright where the band turns to the viewer
    ray = 0.5 * noise(s, 5, ((3, 0.6), (7, 0.4))) + 1.5 * (luck[0] - 0.5) + 0.4 * flick - 0.7 * fold
    tall = 196 + 22 * noise(s, 9, ((4, 0.8), (9, 0.5))) + 52 * (luck[2] - 0.4) + 8 * flick - 66 * np.abs(2 * s - 1) ** 6
    tall += np.where((luck[2] > 0.82) & front, 14, 0) - 30 * np.abs(wind - strip - 0.5) - 14 * (luck[0] < 0.3)  # every ray ends in a point
    hem = FLOOR - 20 + z * 0.9 + 2 * np.sin(s * 60 + phase)
    top = hem - tall
    hem = top + tall * long
    keep = noise(s, 21, ((13, 0.6), (31, 0.6), (57, 0.5))) > -1.4 + 2.7 * thin if thin else np.ones(n, bool)
    c, deep, who = Canvas(), np.full(XX.shape, -1e9), np.zeros(XX.shape)
    ys = np.arange(YY.shape[0]) + 0.5
    for k in range(n):
        if not keep[k]:
            continue
        col = int(OX + x[k])
        q = (hem[k] - ys) / tall[k]  # 0 at the hem, 1 at the end of the ray
        on = (q > 0) & (ys > top[k]) & (z[k] > deep[:, col])
        w = q + 0.17 * ray[k] * min(1, 0.35 + 1.6 * luck[1][k]) + (0 if front[k] else 0.2)
        tone = np.digitize(w, (0.07, 0.2, 0.44, 0.64, 0.82))
        colour = np.array(((CREAM, PALE, MINT, SEA, TEAL, DEEP) if front[k] else (PALE, SEA, TEAL, TEAL, DEEP, NAVY)))[tone]
        tip = (ys < top[k] + 14 + 34 * luck[0][k]) & (luck[2][k] > 0.42) & (long > 0.6)
        colour[tip] = CORAL if front[k] else WINE
        colour[tip & (ys < top[k] + 7 + 14 * luck[0][k])] = PEACH if front[k] else CORAL
        colour[(q < 0.022) & (q > 0)] = CORAL if front[k] else WINE
        c.rgb[on, col], c.on[on, col], deep[on, col], who[on, col] = colour[on], True, z[k], s[k]
    line = np.zeros_like(c.on)
    for step in (1, -1):
        other, d = np.roll(who, step, 1), np.roll(deep, step, 1)
        line |= c.on & (other > 0) & (np.abs(other - who) > 0.03) & (d > deep)
    c.put(line, NAVY)
    return c


def glow(c, line, half, sharp):
    """Bright torn edges along the cut; what lies nearer than `half` to it is gone."""
    c.put(c.on & (np.abs(line) < half + 6 * sharp) & (half > 0), SUN)
    c.put(c.on & (np.abs(line) < half + 3.4 * sharp) & (half > 0), CREAM)
    c.on &= (np.abs(line) >= half) | (half <= 0)


def curtain(i):
    c = lights((0, 0.4, 0.8, 1.2, 1.6, 2.1, 2.6, 3.0, 3.3, 3.6, 3.9, 4.2, 4.5)[i], (0.2, 0.46, 0.78, 1)[min(i, 3)])
    if i > 6:
        x = XX - OX
        tip = -170 + 340 * (i - 6) / 6  # where the fin is
        half = np.clip((tip - x) / 34, 0, 1) * (5 + 3 * np.sin(x / 6) * np.clip((tip - x) / 90, 0, 1))
        glow(c, FLOOR - YY - cut(x), half, np.clip((tip - x) / 20, 0, 1))
    c.ink(INK)
    return c


def half_(up, i):
    c, x = lights(4.5 + i * 0.35, 1, (0, 0.22, 0.42, 0.62, 0.8)[i]), XX - OX
    line = FLOOR - YY - cut(x)
    glow(c, line, 5 + 3 * np.sin(x / 6), 1.4 if i < 3 else 0.7)
    c.on &= line > 0 if up else line < 0
    c.ink(INK)
    return c


def gleam(i):
    c = Canvas()
    grow, thin = (0.5, 0.84, 1, 1.02, 1.02, 1.04)[i], (0, 0, 0, 0, 0.3, 0.62)[i]
    x, y = (XX - OX) / grow, (YY - OY) / 0.4 / grow
    d = np.hypot(x / 176, y / 128)
    f = np.sin(y / 11 + 1.6 * np.sin(x / 44 + i * 0.8) + 0.6 * np.sin(x / 17 - i)) - 0.9 * d ** 3 - 1.6 * thin
    c.put((d < 1.1) & (f > -0.55), DEEP)
    c.put((d < 1.1) & (f > -0.12), TEAL)
    c.put((d < 1.1) & (f > 0.36), SEA)
    c.put((d < 1.0) & (f > 0.68), MINT)
    c.put((d < 0.9) & (f > 0.88), CREAM)
    c.ink(INK)
    return c


def smooth_line(points, closed=True, n=9):
    """A soft line through the points."""
    p, out = [np.array(q, float) for q in points], []
    m = len(p)
    for k in range(m if closed else m - 1):
        a, b, c, d = (p[(k + j) % m] if closed else p[min(m - 1, max(0, k + j))] for j in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def moved(mask, dx, dy):
    return np.roll(np.roll(mask, dx, 1), dy, 0)


class Beast:
    """Flat shapes on one another, each lit along its upper left edge and dark along its lower right one."""

    def __init__(self, place):
        self.c, self.place = Canvas(), place

    def mask(self, points, soft=True):
        d = Canvas()
        d.poly([self.place(*p) for p in (smooth_line(points) if soft else points)], INK)
        return d.on

    def shape(self, mask, tones, deep=5, within=None, line=True):
        low, mid, high, shine = tones
        if within is not None:
            mask = mask & within
        if line:
            self.c.put(grown(mask), INK)
        self.c.put(mask, mid)
        self.c.put(mask & ~moved(mask, -deep, -deep - 1), low)
        self.c.put(mask & ~moved(mask, deep, deep + 1), high)
        self.c.put(mask & ~moved(mask, 2, 2), shine)


FIN = (TEAL, SEA, MINT, PALE)


def finned(b, root0, root1, tip, bend, notch=True):
    """A fin from its two roots to the tip: teal at the root, mint, a pale stripe, its trailing tip coral."""
    r0, r1, t = np.array(root0, float), np.array(root1, float), np.array(tip, float)
    mid0, mid1 = (r0 + t) / 2 + np.array(bend), (r1 + t) / 2 + np.array(bend) * 0.9
    edge = [r0, r0 * 0.3 + mid0 * 0.7 + (mid0 - mid1) * 0.05, (mid0 + t) / 2 + np.array(bend) * 0.35, t, (mid1 + t) / 2 + (mid1 - mid0) * 0.1, mid1 + (mid1 - mid0) * 0.12, r1]
    m = b.mask(edge)
    b.shape(m, FIN, 4)
    at = lambda k, w: r0 * (1 - w) * (1 - k) + r1 * w * (1 - k) + t * k + np.array(bend) * 4 * k * (1 - k) * 0.5
    b.c.put(b.mask([at(0, 0), at(0.3, 0.1), at(0.3, 0.9), at(0, 1)]) & m, DEEP)
    b.c.put(b.mask([at(0.02, 0.34), at(0.4, 0.42), at(0.86, 0.5), at(0.4, 0.68), at(0.06, 0.66)]) & m, PALE)
    b.c.put(b.mask([at(0.1, 0.44), at(0.4, 0.5), at(0.74, 0.54), at(0.4, 0.6)]) & m, CREAM)
    far = (at(0.6, 0.5), t)
    d = (far[1] - far[0]) / np.linalg.norm(far[1] - far[0])
    p, q = b.place(*far[0]), b.place(*far[1])
    v = np.array(q) - np.array(p)
    k = ((XX - p[0]) * v[0] + (YY - p[1]) * v[1]) / (v @ v) + 0.2 * np.sin((XX + YY) / 5)
    b.c.put(m & (k > 0.16), CORAL)
    b.c.put(m & (k > 0.16) & ~moved(m, 3, 3), PEACH)
    b.c.put(m & (k > 0.1) & (k < 0.2), WINE)


def fin(i):
    c, a = Canvas(), -0.42
    for k in range(9):  # the light that it throws up
        u = (k - 4) / 4
        long = (26, 44, 34, 50, 60, 44, 52, 34, 24)[(k + i * 2) % 9] * (1 - 0.3 * abs(u))
        tongue(c, OX + u * 52 * math.cos(a), OY + u * 52 * math.sin(a) + 4, -math.pi / 2 - 0.45 + u * 0.5 + a * 0.3, long, 10, -8, (SEA, MINT, CREAM))
    c.ink(INK)
    turn = a - 0.03 * (i - 1)
    b = Beast(lambda x, y: (OX + x * math.cos(turn) - y * math.sin(turn), OY + x * math.sin(turn) + y * math.cos(turn)))
    finned(b, (46, 8), (-34, 8), (-62, -118), (26, -8))
    m = b.mask(((34, -14), (18, -42), (2, -46), (14, -30), (4, -16)), False)
    b.c.put(m, GOLD)
    over(c, b.c, INK)
    for k in range(10):  # its bow wave before the root
        u = (k - 4.5) / 4.5
        tongue(c, OX + u * 60 * math.cos(a), OY + u * 60 * math.sin(a) + 9, -math.pi / 2 - 0.9 + u * 0.7 + a, (36, 24, 44, 30)[(k * 3 + i) % 4], 9, -9, (TEAL, MINT, CREAM))
    c.ink(INK)
    return c


#        head up, jaw down (degrees), how far the tail swings, how much of it has gone
SHARKS = ((13, 20, 14, 0), (21, 31, 8, 0), (-2, -3, -12, 0), (0, 0, -20, 0), (0, 0, -8, 0.3), (0, 0, 8, 0.56), (0, 0, 14, 0.8))


def shark(i):
    up, down, swing, gone = SHARKS[i]
    hinge = np.array((84.0, 10.0))

    def place(x, y, turn=0.0):
        a = math.radians(turn)
        dx, dy = x - hinge[0], y - hinge[1]
        x, y = hinge[0] + dx * math.cos(a) - dy * math.sin(a), hinge[1] + dx * math.sin(a) + dy * math.cos(a)
        back = max(0.0, 40 - x) / 240
        return OX + x + 4, OY + y - swing * math.sin(back * 4.4) * 2.2 + back * back * 6 + 12
    part = lambda turn: (lambda x, y: place(x, y, turn))
    b = Beast(place)
    head, jaw = Beast(part(-up)), Beast(part(down))
    SKIN, BELLY = (DEEP, TEAL, SEA, PALE), (PALE, CREAM, CREAM, CREAM)
    # What lies behind the body: the far fins and the tail.
    finned(b, (58, 30), (28, 30), (52, 92), (14, 6))
    finned(b, (-142, -4), (-150, 8), (-186, -104), (-26, 6))
    finned(b, (-146, 4), (-138, 12), (-190, 58), (-6, 10))
    finned(b, (-62, -42), (-98, -28), (-126, -80), (6, -8))
    finned(b, (40, -66), (-38, -56), (-58, -150), (24, -12))
    body = b.mask(((96, -66), (50, -78), (-4, -70), (-60, -48), (-112, -20), (-152, -6), (-158, 6), (-110, 12), (-60, 24), (0, 38), (56, 42), (92, 34)))
    skull = head.mask(((192, -12), (184, -30), (152, -50), (112, -66), (66, -76), (40, -40), (48, 12), (80, 16), (104, 8), (132, 2), (160, 1), (184, -2)))
    chin = jaw.mask(((176, 18), (160, 12), (128, 14), (100, 13), (78, 8), (44, 8), (46, 38), (84, 44), (130, 40), (164, 32)))
    # The mouth.
    if up > 3:
        lip = [part(-up)(x, y) for x, y in ((150, 2), (120, 6), (84, 12))] + [part(down)(x, y) for x, y in ((84, 12), (120, 14), (146, 14))]
        m = Canvas()
        m.poly(lip, INK)
        b.c.put(grown(m.on), INK)
        b.c.put(m.on, WINE)
        t = Canvas()
        t.poly([part(down)(x, y) for x, y in ((84, 14), (110, 2), (134, 4), (142, 14))], INK)
        b.c.put(t.on, CORAL)
    whole = body | skull | chin
    b.c.put(grown(whole), INK)
    # One skin over head and body, the belly under it.
    b.shape(whole, SKIN, 7, line=False)
    pale = b.mask(((100, 14), (60, 2), (0, 8), (-60, 6), (-120, 4), (-158, 6), (-110, 22), (-60, 34), (0, 48), (60, 52), (100, 48))) & body | chin | head.mask(((196, -8), (170, -14), (130, -12), (96, -8), (70, 4), (60, 24), (110, 14), (150, 6), (196, 2))) & skull
    b.c.put(pale & whole, CREAM)
    b.c.put(pale & whole & ~moved(whole, -5, -7), PALE)
    b.c.put(pale & whole & ~moved(whole, -3, -4), MINT)
    b.c.put(whole & ~pale & grown(pale), DEEP)
    # Gold marks like lightning along its side.
    for who, points in ((b, ((58, -70), (30, -46), (44, -40), (6, -18), (18, -40), (4, -44), (26, -70))), (b, ((-12, -62), (-40, -38), (-28, -32), (-66, -10), (-56, -30), (-70, -32), (-40, -54))),
                        (b, ((-84, -30), (-104, -16), (-96, -12), (-134, 0), (-122, -12), (-130, -14), (-104, -24))), (head, ((172, -40), (140, -36), (146, -30), (112, -22), (120, -34), (104, -36), (138, -52))), (head, ((86, -70), (92, -44), (100, -44), (88, -16), (82, -36), (72, -36), (70, -72)))):
        m = who.mask(points, False) & whole
        b.c.put(grown(m) & whole, UMBER)
        b.c.put(m, GOLD)
        b.c.put(m & ~moved(m, 2, 3), SUN)
    for x in (50, 40, 30):  # gills
        g = b.mask(((x, -26), (x - 7, -8), (x - 3, 12), (x + 1, 12), (x - 3, -8)), False)
        b.c.put(g & whole, INK)
    # The eye under a heavy brow.
    b.c.put(head.mask(((116, -34), (136, -38), (144, -28), (128, -20), (114, -24)), False), INK)
    b.c.put(head.mask(((119, -30), (134, -34), (140, -28), (128, -23), (118, -25)), False), CREAM)
    b.c.put(head.mask(((125, -33), (132, -34), (132, -23), (127, -23)), False), GOLD if i < 1 else SUN)
    b.c.put(head.mask(((128, -34), (131, -34), (131, -23), (129, -23)), False), INK)
    b.c.put(head.mask(((108, -38), (136, -46), (152, -32), (136, -37), (112, -30)), False), DEEP)
    b.c.put(head.mask(((180, -22), (186, -20), (182, -15), (176, -17)), False), INK)
    # Two rows of teeth.
    for who, y, sign, row in ((head, 3, 1, ((186, 9), (175, 20), (162, 15), (149, 22), (135, 15), (122, 17), (109, 11))), (jaw, 14, -1, ((170, 17), (158, 14), (145, 20), (131, 13), (118, 15), (105, 9)))):
        for x, long in row:
            if up < 3 and sign < 0:
                long *= 0.5
            for grow, tone in ((2, INK), (0, PALE), (-1.7, CREAM)):
                b.c.put(who.mask(((x - 6 - grow, y - sign * (2 + (grow > 0))), (x + 6 + grow, y - sign * (2 + (grow > 0))), (x - 2, y + sign * (long + grow * 1.5))), False), tone)
    finned(b, (44, 24), (2, 26), (-34, 98), (12, 14))
    c = b.c
    if gone:  # streaks of light are left
        rows = noise(YY[:, 0] / 440, 31, ((23, 0.7), (57, 0.6), (101, 0.5)))[:, None] + 0.5 * np.sin(XX / 46 + 7 * np.sin(YY / 13))
        c.on &= rows > -1.5 + 2.9 * gone
        c.put(c.on & (rows < -1.1 + 2.9 * gone), CREAM)
    halo = grown(grown(c.on)) & ~c.on
    c.put(halo, MINT if i % 2 == 0 else PALE)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(15)
    r = (54, 90, 104, 115, 124, 131, 136)[i]
    for k in range(26):
        a = k / 26 * math.tau + rng.uniform(-0.08, 0.08)
        start = r * (0.15 if i < 2 else 0.56 + 0.06 * i)
        long = r * rng.uniform(0.55, 0.95) * (1.25 if k % 13 == 0 else 1) * (1 if i < 4 else 0.7)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.84, a, long, (13, 15, 13, 10, 7, 5, 3)[i], 14 * (1 if k % 2 else -1), (WINE, CORAL, CREAM) if k % 5 == 2 else (UMBER, GOLD, CREAM) if k % 5 == 4 else (TEAL, MINT, CREAM))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.86)
        jag = 0.66 + 0.34 * np.abs((a / math.tau * 13 + 0.3 * i) % 1 - 0.5) * 2
        for share, tone in ((0.86, MINT), (0.68, PALE), (0.5, CREAM)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def mote(i):
    c, r = Canvas(), (12, 10, 8, 5)[i]
    for share, tone in ((1, (SEA, CORAL)[i % 2]), (0.66, (PALE, PEACH)[i % 2]), (0.34, CREAM)):
        c.put(np.abs(XX - OX) * 2.1 + np.abs(YY - OY) < r * share, tone)
    c.ink(INK)
    return c


def main():
    counts = {'gleam': (gleam, 6), 'curtain': (curtain, 13), 'fin': (fin, 3), 'shark': (shark, 7), 'burst': (burst, 7), 'mote': (mote, 4)}
    bake('aurora-curtain', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'high': [(half_, True, i) for i in range(5)], 'low': [(half_, False, i) for i in range(5)]})


if __name__ == '__main__':
    main()
