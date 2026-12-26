"""Bakes the tree of light of the old tree sage's special (AW13, move 346) into the pixel part pack `world-tree`.

    python scripts/vfx/specials/bake_world_tree.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  tree              the tree behind the foe, its foot 170 below the pivot: sprout (2), shoots up (3), stands (2), light runs up in it
                    (2), full of light (1), fades to light (4); 14
  roots             roots round the foe, the part that lies before it: creep in (3), lie (1), lit (1), fade (4); 9
  fruit             a fruit of light on its stalk: small (1), half (1), ripe (2), about to burst (1); 5
  pop               a fruit that bursts, a flower of light (6)
  burst             the blow: light and leaves, hollow (7)
  leaf, mote        what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, MOSS, FERN, LEAF, LIME, SPRING, DEW = rgb('1c140c', '1e3a12', '37601a', '5a8c1c', '86b820', 'b8dc38', 'eaf890')
SOIL, BARK, OAK, CLAY, FAWN = rgb('40220f', '6c3c1c', '98582a', 'c47e42', 'e6ae6c')
HONEY, GOLD, SUN, PALE, WHITE = rgb('b87010', 'f0b020', 'ffdc48', 'fff4a0', 'fffff0')
RUST, CORAL, CREAM = rgb('c44a14', 'ff8a44', 'fff0d8')
GREEN, LITGREEN, LIGHT = (MOSS, FERN, LEAF, LIME, SPRING, DEW), (FERN, LEAF, LIME, SPRING, DEW, WHITE), (HONEY, GOLD, SUN, SUN, PALE, WHITE)
WOOD, LITWOOD, GLOW = (SOIL, BARK, OAK, CLAY, FAWN), (BARK, OAK, CLAY, FAWN, PALE), (HONEY, GOLD, SUN, PALE, WHITE)
FOOT = OY + 170
# The clumps of the crown: middle (from the foot, up is less), half width and half height; the ones behind first.
CLUMPS = ((-58, -300, 58, 38), (46, -312, 62, 40), (-128, -238, 50, 36), (130, -246, 52, 36), (-6, -286, 66, 42), (-94, -272, 54, 38), (96, -280, 54, 38),
          (-152, -204, 40, 28), (154, -210, 40, 28), (-104, -210, 52, 34), (108, -214, 52, 34), (-50, -238, 58, 38), (54, -240, 58, 38), (0, -254, 54, 36), (-62, -192, 40, 25), (66, -194, 40, 25), (0, -208, 42, 26))


def limb(c, pts, r0, r1, tones, twist=0):
    """A round limb through the points, thinner to its end, lit on its upper left."""
    s, rows = Canvas(), []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 2))
        rows += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n)]
    rows.append(pts[-1])
    for share, off, tone in ((1, 0, tones[0]), (.84, .1, tones[1]), (.6, .26, tones[2]), (.34, .42, tones[3]), (.13, .55, tones[4])):
        for k, (x, y) in enumerate(rows):
            r = r0 + (r1 - r0) * k / len(rows)
            if share < .3 and (k // 7 + twist) % 3 == 0:
                continue
            q = max(.7, r * share)
            s.dot(x - r * off * .7, y - r * off * .7, q, lambda X, Y, a=x - r * off * .7, b=y - r * off * .7: np.hypot(X - a, Y - b) < q, tone)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


def curve(points, n=7):
    """A soft line through the points."""
    p, out = [points[0], *points, points[-1]], []
    for a, b, d, e in zip(p, p[1:], p[2:], p[3:]):
        for k in range(n):
            t = k / n
            out.append(tuple(.5 * (2 * b[m] + (d[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * d[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * d[m] + e[m]) * t ** 3) for m in (0, 1)))
    return out + [points[-1]]


def clump(c, x, y, rx, ry, seed, tones, size):
    """A clump of leaves: a dark heart, and leaves over it that hang outwards, light where the light falls."""
    rng, s = random.Random(seed), Canvas()
    s.dot(x, y, max(rx, ry), lambda X, Y: np.hypot((X - x) / rx, (Y - y) / ry) < .9, tones[0])
    dabs = []
    for _ in range(int(rx * ry / 17)):
        a, d = rng.uniform(0, math.tau), math.sqrt(rng.random()) * 1.02
        u, v = math.cos(a) * d, math.sin(a) * d
        dabs.append((v + rng.uniform(-.3, .3) - .5 * d, u, v, rng.uniform(-.5, .5)))
    for _, u, v, turn in sorted(dabs, reverse=True):
        lit = -u * .42 - v * .72 + (1 - math.hypot(u, v)) * .34 + rng.uniform(-.16, .16)
        k = int(np.clip(2.1 + lit * 3.1, 0, 5))
        a = math.atan2(v + .55, u) + turn
        px, py, L, W, ca, sa = x + u * rx, y + v * ry, 7.6 * size, 3.7 * size, math.cos(a), math.sin(a)
        for grow, tone in ((1.3, tones[max(0, k - 2)]), (0, tones[k])):
            def leaf(X, Y):
                p, q = (X - px) * ca + (Y - py) * sa, -(X - px) * sa + (Y - py) * ca
                return np.abs(q) < (W + grow) * np.clip(1 - (p / (L + grow)) ** 2, 0, 1)
            s.dot(px, py, L + 2, leaf, tone)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


def shroom(c, x, y, r):
    s = Canvas()
    s.dot(x, y, r * 1.4, lambda X, Y: (np.hypot((X - x) / 1.25, (Y - y) * 1.5) < r) & (Y < y + r * .24), RUST)
    s.dot(x - r * .2, y - r * .1, r * 1.4, lambda X, Y: (np.hypot((X - x + r * .2) / 1.1, (Y - y + r * .1) * 1.6) < r * .8) & (Y < y), CORAL)
    s.dot(x, y + r * .34, r * 1.3, lambda X, Y: np.hypot((X - x) / 1.1, (Y - y - r * .34) * 3) < r * .9, CREAM)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


def tree(i):
    c = Canvas()
    if i < 2:  # two leaves on a stalk
        tall, wide = (66, 134)[i], (24, 44)[i]
        limb(c, curve([(OX, FOOT + 4), (OX - 3, FOOT - tall * .5), (OX + 2, FOOT - tall)]), 6 + i * 2.5, 4, (FERN, LEAF, LIME, SPRING, DEW))
        for k, (h, side) in enumerate(((1, -1), (1, 1), (.5, 1))[:2 + i]):
            tongue(c, OX, FOOT - tall * h, -math.pi / 2 + side * 1.05, wide * (1.5 if k < 2 else 1), wide * .42, side * wide * .3, (FERN, LIME, SPRING))
        tongue(c, OX + 1, FOOT - tall, -math.pi / 2, wide * .9, wide * .3, 0, (HONEY, SUN, WHITE))
        for k in range(7):
            u = (k / 6 - .5) * 2
            c.poly([(OX + u * wide - 6, FOOT + 8 - 4 * u * u), (OX + u * wide * 1.1, FOOT - 3 - 4 * ((k * 5) % 3)), (OX + u * wide + 6, FOOT + 8 - 4 * u * u)], BARK if k % 2 else OAK)
        c.ink(INK)
        return c
    g, leafy = (.46, .8, 1.04, 1, 1, 1, 1, 1.02, 1, 1, 1, 1)[i - 2], (.7, .86, 1.04, 1, 1, 1, 1, 1.03, 1, 1, 1, 1)[i - 2]
    sway = (0, 0, 0, 0, 1, .4, -.6, 0, 0, 0, 0, 0)[i - 2]
    glow = 2 if i >= 9 else 1 if i in (7, 8) else 0
    wood, green = (WOOD, LITWOOD, GLOW)[glow], (GREEN, LITGREEN, LIGHT)[glow]
    at = lambda x, y: (OX + x * g + sway * (y / -300) ** 2 * 5, FOOT + y * g)
    # Boughs behind the crown.
    for k, row in enumerate((((-8, -96), (-46, -150), (-104, -196), (-138, -214)), ((8, -96), (50, -152), (108, -198), (140, -220)), ((-4, -110), (-30, -180), (-52, -238)), ((6, -110), (30, -178), (58, -240)), ((0, -110), (2, -180), (-2, -260)))):
        limb(c, curve([at(*p) for p in row]), 17 * g if k < 2 else 14 * g, 6 * g, wood, k)
    for n in range(7):  # the clumps at the back
        x, y, rx, ry = CLUMPS[n]
        clump(c, *at(x, y), rx * g * leafy, ry * g * leafy, n + 3, green[:1] + green[:5], .75 + .25 * g)
    # The trunk: twisted strands, wide at the foot.
    for k, (x0, x1, x2, x3, r) in enumerate(((-96, -40, -14, -34, 12), (98, 42, 16, 34, 12), (-58, -30, -20, -12, 17), (60, 31, 21, 14, 17), (-28, -14, 6, -10, 20), (30, 15, -5, 9, 20), (0, 2, 0, 1, 21))):
        limb(c, curve([at(x0, 6 + (4 if abs(x0) < 70 else 0)), at(x1, -20), at(x2, -74), at(x3, -128), at(x3 * 1.6, -176)]), r * g, r * .5 * g, wood, k)
    # The hollow with the light in it.
    hx, hy = at(1, -96)
    for r, tone in ((17, INK), (14.5, HONEY if glow or i in (5, 6) else SOIL), (11, GOLD), (7.6, SUN), (4.4, WHITE)):
        rr = r * g * (1 + .1 * glow)
        c.dot(hx, hy, rr * 1.5, lambda X, Y: np.hypot((X - hx) * 1.25, (Y - hy) * .8 + 1.5 * np.sin((X - hx) * .3)) < rr, tone)
    if glow == 1:  # it runs up the bark
        for k, row in enumerate((((0, -112), (-12, -150), (-46, -190)), ((2, -112), (14, -152), (50, -194)), ((-30, -8), (-16, -40), (-6, -80)), ((32, -8), (18, -42), (6, -80)), ((-90, 2), (-46, -16), (-24, -58)), ((92, 2), (48, -18), (24, -60)))):
            pts = curve([at(*p) for p in row])
            for r, tone in ((3.4, GOLD), (1.8, WHITE)):
                for p, q in zip(pts, pts[1:]):
                    near_line(c, *p, *q, r, tone)
    if glow < 2 and g > .7:
        for x, y, r in ((-40, -46, 11), (-52, -30, 8), (44, -62, 9), (36, -78, 6.5)):
            shroom(c, *at(x, y), r * g)
    for n in range(7, len(CLUMPS)):
        x, y, rx, ry = CLUMPS[n]
        clump(c, *at(x, y), rx * g * leafy, ry * g * leafy, n + 3, green, .75 + .25 * g)
    for n in range(10):  # moss and small growth at the foot
        x = (n / 9 - .5) * 2
        clump(c, *at(x * 112, 8 + 6 * (1 - x * x)), 15 * g, 7 * g, n + 40, green, .7)
    if i > 9:  # from the top down it goes over into light
        c.on &= shards((i - 9) * .2, 15, 4)
        k = (np.floor(XX / 3) + np.floor(YY / 3)) % 2 < 1
        if i > 11:
            c.rgb[c.on & k] = WHITE
    c.ink(HONEY if i > 9 else INK)
    return c


def roots(i):
    c = Canvas()
    reach, lit = (.4, .72, 1, 1, 1, 1, 1, 1, 1)[i], 2 if i > 4 else 1 if i == 4 else 0
    wood = (WOOD, LITWOOD, GLOW)[lit]
    rows = (((-70, -30), (-106, -24), (-124, 4), (-98, 27), (-52, 34), (-14, 42), (22, 36)), ((72, -30), (108, -24), (126, 5), (100, 25), (60, 36), (30, 30), (4, 24)), ((-92, -6), (-86, 14), (-58, 17), (-34, 26), (-12, 22)), ((94, -4), (86, 16), (64, 16), (48, 25)))
    for k, row in enumerate(rows):
        pts = curve([(OX + x, OY + y) for x, y in row], 9)
        pts = pts[:max(3, int(len(pts) * reach))]
        limb(c, pts, (13, 13, 8, 8)[k], 2.4, wood, k)
        if lit == 1:
            for p, q in zip(pts[2:-3], pts[3:-2]):
                near_line(c, p[0] - 2, p[1] - 2, q[0] - 2, q[1] - 2, 1.5, WHITE if k % 2 else PALE)
    if i:
        for n, (x, y) in enumerate(((-70, -30), (72, -30), (-108, 20), (-66, 33), (106, 20), (74, 34), (-30, 40), (40, 35))):
            clump(c, OX + x, OY + y, 13, 8, n + 9, (GREEN, LITGREEN, LIGHT)[lit], .72)
        if lit < 2:
            shroom(c, OX - 88, OY + 22, 8)
            shroom(c, OX + 90, OY + 21, 9)
            shroom(c, OX + 78, OY + 29, 6)
    if i > 4:
        c.on &= shards((i - 5) * .24 + .08, 14, 6)
    c.ink(HONEY if i > 4 else INK)
    return c


def fruit(i):
    """A lantern of light under a cap of leaves; the pivot is where it hangs."""
    c, r = Canvas(), (6, 10, 14, 14.6, 16)[i]
    y = OY + r * 1.5
    for share, tone in ((1, (LEAF, HONEY, HONEY, GOLD, GOLD)[i]), (.82, (LIME, GOLD, GOLD, SUN, SUN)[i]), (.6, (SPRING, SUN, SUN, PALE, WHITE)[i]), (.32, (DEW, PALE, WHITE, WHITE, WHITE)[i])):
        def drop(X, Y):
            v = (Y - y + r * (1 - share) * .2) / (r * share)
            return np.abs(X - OX + r * (1 - share) * .3) < r * share * np.sqrt(np.clip(1 - v * v, 0, 1)) * (1 - .22 * v) * .9
        c.dot(OX, y, r * 1.4, drop, tone)
    c.ink(INK)
    s = Canvas()
    near_line(s, OX, OY - 7, OX, OY + r * .5, 1.6, BARK)
    for k in (-1, 0, 1):
        tongue(s, OX, OY + r * .3, math.pi / 2 - k * 1.05, r * (1 if k else .8), r * .36, 0, (FERN, LIME, SPRING))
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]
    if i > 2:
        for k in range(8):
            a = k / 8 * math.tau + .39
            tongue(c, OX + math.cos(a) * r * 1.3, y + math.sin(a) * r * 1.3, a, 7 if i == 3 else 12, 2.6, 0, (GOLD, SUN, WHITE))
        c.ink(HONEY)
    return c


def pop(i):
    c = Canvas()
    r = (16, 28, 34, 39, 43, 46)[i]
    for k in range(9):
        a = k / 9 * math.tau + .2
        s = r * (.1 if i < 2 else .4 + .11 * i)
        tongue(c, OX + math.cos(a) * s, OY + math.sin(a) * s * .8, a, r - s + 6, (7, 9, 8, 6, 4, 2.4)[i], 3, (HONEY, SUN, WHITE) if k % 3 else (FERN, LIME, DEW))
    if i < 2:
        c.dot(OX, OY, r, lambda X, Y: np.abs(X - OX) + np.abs(Y - OY) < r * .56, WHITE)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(14)
    r = (46, 78, 92, 102, 110, 117, 121)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.06, .06)
        s = r * (.22 if i < 2 else .54 + .055 * i)
        tones = ((HONEY, SUN, WHITE), (GOLD, PALE, WHITE), (FERN, LIME, DEW), (HONEY, SUN, WHITE))[k % 4]
        tongue(c, OX + math.cos(a) * s, OY + math.sin(a) * s * .86, a, r * (rng.uniform(.75, 1) if k % 4 != 2 else .56) * (1 if i < 5 else .6), (15, 16, 13, 11, 8, 5.4, 3.4)[i] * (1 if k % 4 != 2 else 1.1), 5 * (1 if k % 2 else -1), tones)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        jag = .8 + .2 * np.abs((a / math.tau * 10) % 1 - .5) * 2
        for share, tone in ((.84, GOLD), (.7, SUN), (.54, PALE), (.4, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def leaf(i):
    c, a = Canvas(), (.4, 1.2, 2.2, 3.4)[i]
    wide = (6.4, 4, 6.4, 3)[i]
    tongue(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a, 23, wide, 4, (FERN, LIME, SPRING))
    near_line(c, OX - math.cos(a) * 9, OY - math.sin(a) * 9, OX + math.cos(a) * 6, OY + math.sin(a) * 6, .7, FERN)
    c.ink(INK)
    return c


def mote(i):
    c, r = Canvas(), (7.4, 6, 4.4, 2.8)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, GOLD), (.72, SUN), (.42, WHITE)):
        c.put(np.minimum(x * 2.6 + y, x + y * 2.6) < r * share * 1.5, tone)
    c.ink(HONEY)
    return c


def main():
    counts = {'tree': (tree, 14), 'roots': (roots, 9), 'fruit': (fruit, 5), 'pop': (pop, 6), 'burst': (burst, 7), 'leaf': (leaf, 4), 'mote': (mote, 4)}
    bake('world-tree', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
