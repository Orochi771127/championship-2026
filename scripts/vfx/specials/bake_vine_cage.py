"""Bakes the flowering cage of the flower-vine princess's special (GR28, move 112) into the pixel part pack `vine-cage`.

    python scripts/vfx/specials/bake_vine_cage.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back, front       the cage of woven vines behind and before the foe, the pivot is 95 above the floor: creeps in and up (7),
                    sways (2), draws tight (2), falls apart (4); 15 each
  bloom, side       a morning glory seen from the front and from its side (looks to the left): bud (2), opens (2), swells
                    (1), blows (1), wilts (2); 8 each
  pollen            a cloud of violet and golden pollen: thick, then it thins out (6)
  burst             the blow: pollen and petals thrown out, hollow (7)
  petal, leaf       what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, DEEP, PINE, GREEN, LEAF, LIME, PALE = rgb('10231f', '14463f', '1f6b50', '3f9a4c', '78c846', 'd2ee48', 'f4ffb4')
PLUM, GRAPE, VIOLET, LILAC, BLUE, SKY, CREAM = rgb('3a1f6e', '6a35c0', '9a5cf6', 'd3b4ff', '4a62ea', '7fa4ff', 'fff4dc')
OCHRE, GOLD, YOLK = rgb('c07a18', 'ffc02e', 'ffec80')
FLOOR, HIGH, REACH = OY + 95, 232, 104


def wall(h):
    """How wide the cage is at the height `h` (0 floor, 1 top)."""
    return (0.86 + 0.5 * h - 0.38 * h * h) * (1 - h ** 3.2) ** 0.62 + 0.03


def spot(phi, h, out, tight):
    r = REACH * wall(h) * out * (1 - 0.2 * tight * math.sin(math.pi * min(1, h * 0.8 + 0.2)))
    return OX + r * math.sin(phi), FLOOR - h * HIGH * (1 - 0.05 * tight) + r * math.cos(phi) * 0.27


def vine(phi, twist, seed, grow, tight, sway):
    """One vine: along the floor from far out, then up the wall; [(x, y, thickness)] as far as it has grown."""
    pts, n = [], 46
    for k in range(int(n * grow) + 1):
        q = k / n
        if q < 0.3:
            t = q / 0.3
            x, y = spot(phi + 0.16 * math.sin(t * 7 + seed), 0, 1.98 - 0.98 * t, tight)
        else:
            h = (q - 0.3) / 0.7
            x, y = spot(phi + twist * h ** 0.9 + 0.09 * math.sin(h * 11 + seed) + sway * h * 0.05, h, 1, tight)
        pts.append((x, y, (7.4 - 3.4 * q) * min(1, (grow * n - k) / 7 + 0.25, 0.3 + k / 9)))
    return pts


def tube(c, pts, lit):
    for more, dx, dy, tone in ((2, 0, 0, INK), (0, 0, 0, PINE), (-1.7, -0.8, -0.9, LEAF if lit else GREEN), (-3.7, -1.6, -1.8, PALE if lit else LIME)):
        for (x0, y0, w0), (x1, y1, w1) in zip(pts, pts[1:]):
            r = (w0 + w1) / 2 + more
            if r > 0.5:
                near_line(c, x0 + dx, y0 + dy, x1 + dx, y1 + dy, r, tone)


def leaf_at(c, x, y, a, long, lit=False):
    """The heart-shaped leaf of a morning glory; it hangs from (x, y) and points along `a`."""
    ux, uy = math.cos(a), math.sin(a)
    at = lambda k, w: (x + ux * long * k - uy * long * w, y + uy * long * k + ux * long * w)
    half = [(0.1, 0), (-0.1, 0.2), (0.02, 0.42), (0.26, 0.5), (0.52, 0.38), (0.78, 0.17), (1.04, 0)]
    c.poly([at(k + (0.06 if k > 0.5 else -0.04 if k < 0.05 else 0), w * 1.16) for k, w in half] + [at(k, -w * 1.16) for k, w in half[::-1]], INK)
    s = 1 if ux * 0.8 + uy * -0.6 > 0 else -1  # the side the light falls on
    c.poly([at(k, w * 0.96) for k, w in half] + [at(k, -w * 0.96) for k, w in half[::-1]], GREEN if lit else PINE)
    c.poly([at(k, -s * w * 0.9) for k, w in half] + [at(0.96, 0), at(0.1, 0)], LEAF if lit else GREEN)
    c.poly([at(0.05, -s * 0.2), at(0.2, -s * 0.36), at(0.6, -s * 0.2), at(0.3, -s * 0.12)], LIME)
    near_line(c, *at(0.05, 0), *at(0.8, 0), 0.8, LIME)


def curl(c, x, y, a, r, way):
    """A tendril that rolls up."""
    pts = []
    for k in range(20):
        pts.append((x, y, 2.6 - k * 0.05))
        a += way * (0.08 + k * 0.035)
        x, y = x + math.cos(a) * r * 0.34 * (1 - k * 0.026), y + math.sin(a) * r * 0.34 * (1 - k * 0.026)
    tube(c, pts, False)


BACK = [(1.72, 0.7, 1), (4.56, -0.7, 2), (2.15, 0.95, 3), (4.1, -0.95, 4), (2.6, -0.8, 5), (3.7, 0.8, 6), (3.14, 0.75, 7), (3.0, -0.7, 8)]
FRONT = [(-1.28, -0.12, 1), (1.28, 0.12, 2), (-0.86, -0.42, 3), (0.86, 0.42, 4), (-0.5, 1.0, 5), (0.42, -1.05, 6)]


def cage(front, i):
    c = Canvas()
    grow = (0.2, 0.32, 0.46, 0.6, 0.76, 0.9, 1)[min(i, 6)]
    tight, lit, sway = (0.5 if i == 9 else 1 if i > 9 else 0), i in (9, 10), 1 if i == 8 else 0
    rows = [vine(phi, twist, seed, clamp1(grow * (1.06 - 0.03 * (seed * 3 % 5))), tight, sway) for phi, twist, seed in (FRONT if front else BACK)]
    # Hoops that hold them: woven round when the vines stand.
    hoops = []
    for h, share in (((0.1, (i - 3) / 3), (0.7, (i - 4) / 2)) if front else ((0.2, (i - 2) / 3), (0.46, (i - 3) / 3), (0.72, (i - 4) / 2))):
        share = clamp1(share)
        if share > 0:
            p = [spot((-1 + 2 * k / 30 * share) * 1.56 + (0 if front else math.pi), h + 0.022 * math.sin(k * 1.05), 1.02, tight) for k in range(31)]
            hoops.append([(x, y, 3.9) for x, y in p])
    if front:
        rows, hoops = hoops[:1] + rows, hoops[1:]
    for pts in hoops:
        tube(c, pts, lit)
    # Over and under: every vine is drawn in two halves, the lower halves first.
    for pts in rows:
        tube(c, pts[:26], lit)
    for n, pts in enumerate(rows[::-1]):
        if len(pts) > 25:
            tube(c, pts[24:], lit)
    # Leaves and tendrils, turned outwards; before the foe only at the sides.
    for n, pts in enumerate(rows):
        for k in range(5 + n % 3, len(pts) - 2, 6 if not front else 7):
            x, y, w = pts[k]
            side = 1 if x > OX else -1
            if front and abs(x - OX) < 58 and y < FLOOR + 6 or w < 2:
                continue
            a = math.pi / 2 - side * (0.75 + 0.5 * ((k * 7 + n) % 5) / 4)
            leaf_at(c, x, y, a, 17 + (k * 5 + n * 3) % 9, lit)
        if not front and len(pts) > 34 and n in (0, 1, 2, 3):
            x, y, w = pts[30 + 2 * (n % 2)]
            side = 1 if x > OX else -1
            curl(c, x, y, -0.5 if side > 0 else math.pi + 0.5, 21, -side)
    if not front and i > 5:  # the crown where all of them meet
        x, y = spot(0, 0.99, 0.2, tight)
        for a in (-2.7, -0.44, -2.15, -1.0, -1.57):
            leaf_at(c, x, y + 8, a, 40 if a != -1.57 else 34, lit)
    if i > 10:
        c.on &= shards((i - 10) * 0.21, 24, 6 + front)
        c.ink(INK)
    return c


def clamp1(v):
    return max(0.0, min(1.0, v))


def trumpet(side, i):
    c = Canvas()
    if i < 2:  # a rolled bud
        long, wide = (26, 40)[i], (7, 10)[i]
        a = math.pi - 0.35 if side else -math.pi / 2 - 0.5
        ux, uy = math.cos(a), math.sin(a)
        x0, y0 = OX - ux * long * 0.4, OY - uy * long * 0.4
        k, q = ((XX - x0) * ux + (YY - y0) * uy) / long, -(XX - x0) * uy + (YY - y0) * ux
        w = wide * np.sin(np.clip(k, 0, 1) ** 0.75 * math.pi) ** 0.8
        body = (k > 0) & (k < 1) & (np.abs(q) < w)
        c.put(body, GRAPE)
        c.put(body & ((k * 3.2 + q / wide * 0.55) % 1 < 0.5), VIOLET)
        c.put(body & ((k * 3.2 + q / wide * 0.55) % 1 < 0.2), LILAC)
        for s in (-1, 0, 1):
            tongue(c, x0 - ux * 3, y0 - uy * 3, a + s * 0.5, long * 0.44, 4.5, 0, (PINE, LEAF, LIME))
        c.ink(INK)
        return c
    r = (0, 0, 22, 34, 39, 36, 30, 30)[i]
    dx, dy = (-0.74, 0.12) if side else (-0.12, 0.2)
    deep = np.hypot(dx, dy)
    ax, ay = dx / deep, dy / deep
    mx, my = OX, OY
    bx, by = OX - ax * (58 if side else 16) * r / 36, OY - ay * (58 if side else 16) * r / 36
    if side:  # the pipe behind the mouth, with its green cup
        n = 14
        for more, tone, off in ((0, GRAPE, 0), (0.72, VIOLET, -0.18), (0.32, LILAC, -0.42)):
            left, right = [], []
            for k in range(n + 1):
                t = k / n
                w = r * (0.13 + 0.1 * t + 0.66 * t ** 3.4)
                share = more or 1
                x, y = bx + (mx - bx) * t, by + (my - by) * t
                left.append((x - ay * w * (off - share), y + ax * w * (off - share)))
                right.append((x - ay * w * (off + share), y + ax * w * (off + share)))
            c.poly(left + right[::-1], tone)
        for s in (-1, 0, 1):
            tongue(c, bx - ax * 7, by - ay * 7, math.atan2(ay, ax) + s * 0.42, r * 0.62, r * 0.13, 0, (PINE, LEAF, LIME))
    # The mouth: a round leaf with five points, white rays of a star and a deep throat, seen askew.
    u = ((XX - mx) * ax + (YY - my) * ay) / math.sqrt(1 - deep * deep)
    v = -(XX - mx) * ay + (YY - my) * ax
    a, d = np.arctan2(v, u), np.hypot(u, v) / r
    five = np.cos(5 * (a - 0.3))
    if i == 6:
        d = d * (1 + 0.14 * np.cos(10 * a))
    rim = 0.93 + 0.08 * five
    on = d < rim
    c.put(on, GRAPE)
    lit = (XX - mx) * -0.6 + (YY - my) * -0.8 > -r * 0.18
    c.put(on & (d < rim - 0.07), VIOLET)
    c.put(on & (d > rim - 0.12) & lit, LILAC)
    c.put((d < 0.8) & (five < 0.45), BLUE)
    c.put((d < 0.7) & (five < 0.25) & lit, SKY)
    ray = np.abs(np.sin(2.5 * (a - 0.3))) * d  # how far from the nearest ray
    c.put(on & (d < rim - 0.05) & (ray < 0.16 * (1.12 - d)) & (d > 0.1), LILAC)
    c.put(on & (d < 0.72) & (ray < 0.09 * (1.1 - d)) & (d > 0.1), CREAM)
    tu, tv = u / r + deep * 0.12, v / r
    hole = np.hypot(tu, tv)
    if i != 6:
        for share, tone in (((0.34, CREAM), (0.25, YOLK), (0.16, OCHRE)) if i < 4 else ((0.46, CREAM), (0.36, YOLK), (0.24, GOLD), (0.1, CREAM))):
            c.put(hole < share, tone)
    else:
        c.put(hole < 0.26, OCHRE)
    if i > 5:
        fade = {tuple(LILAC): VIOLET, tuple(SKY): BLUE, tuple(CREAM): LILAC}
        for was, now in fade.items():
            c.rgb[c.on & (c.rgb == was).all(-1)] = now
        if i == 7:
            c.on &= shards(0.5, 13, 4)
    c.ink(INK)
    return c


def pollen(i):
    """A drift of violet dust with a golden heart, full of grains; it thins out from the edge."""
    c, rng = Canvas(), random.Random(5)
    r, thin = (15, 25, 34, 40, 44, 47)[i], (0, 0, 0.08, 0.3, 0.55, 0.78)[i]
    x, y = (XX - OX) / 11, (YY - OY) / 9
    x, y = x + 0.8 * np.sin(y * 0.9 + 0.5 * i), y + 0.7 * np.sin(x * 0.8 - 0.4 * i)
    waves = np.sin(x * 1.1 + 1) * np.cos(y * 1.2 + 0.3 * i) + 0.7 * np.sin(x * 2.1 - y * 1.6 + 2) + 0.45 * np.cos(x * 3.3 + y * 2.9)
    far = np.hypot(XX - OX, (YY - OY) / 0.84) / r
    f = waves * 0.3 + 0.8 - 1.15 * far ** 2 - thin
    c.put(f > 0, GRAPE)
    c.ink(PLUM)
    c.put(f > 0.16, VIOLET)
    c.put((f > 0.16) & (np.roll(f, 3, 0) < 0.16), LILAC)
    c.put(f > 0.46, OCHRE)
    c.put(f > 0.54, GOLD)
    c.put((f > 0.54) & (np.roll(f, 3, 0) < 0.6), YOLK)
    c.put(f > 0.84, CREAM)
    for k in range(26):
        a, d = rng.uniform(0, math.tau), math.sqrt(rng.uniform(0.2, 2)) * (r + 4)
        c.put((np.abs(XX - OX - math.cos(a) * d) < 1.6) & (np.abs(YY - OY - math.sin(a) * d * 0.86) < 1.6), (YOLK, LILAC, GOLD)[k % 3])
    return c


def burst(i):
    c, rng = Canvas(), random.Random(7)
    r = (46, 74, 72, 82, 91, 98, 104)[i]
    for k in range(26):
        a = k / 26 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.2 if i < 2 else 0.58 + 0.06 * i)
        tones = ((GRAPE, VIOLET, LILAC), (OCHRE, GOLD, YOLK), (PLUM, BLUE, SKY), (OCHRE, GOLD, CREAM))[k % 4]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.4, 0.95) * (1 if i < 4 else 0.66), (15, 15, 11, 9, 7, 5, 3.4)[i], 14 * (1 if k % 2 else -1), tones)
    if i < 2:
        q = np.arctan2(YY - OY, XX - OX)
        d = np.hypot(XX - OX, (YY - OY) / 0.9) / r / (1 + 0.12 * np.cos(5 * q + 1.5))
        for share, tone in ((0.84, VIOLET), (0.66, GOLD), (0.48, YOLK), (0.32, CREAM)):
            c.put(d < share, tone)
    c.ink(INK)
    return c


def petal(i):
    c = Canvas()
    a = i * 0.9 + 0.4
    tongue(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a, 24, (9, 6, 9, 4)[i], (3, -4, -3, 4)[i], (GRAPE, VIOLET, LILAC))
    c.ink(INK)
    return c


def leaf(i):
    c = Canvas()
    a = i * 1.5 + 0.7
    leaf_at(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a, (24, 20, 24, 18)[i], i % 2 == 0)
    return c


def main():
    clips = {'back': [(cage, False, i) for i in range(15)], 'front': [(cage, True, i) for i in range(15)], 'bloom': [(trumpet, False, i) for i in range(8)], 'side': [(trumpet, True, i) for i in range(8)]}
    for name, maker, n in (('pollen', pollen, 6), ('burst', burst, 7), ('petal', petal, 4), ('leaf', leaf, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('vine-cage', clips)


if __name__ == '__main__':
    main()
