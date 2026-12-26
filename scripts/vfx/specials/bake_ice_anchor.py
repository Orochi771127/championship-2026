"""Bakes the anchor and the whirl of ice of the polar bear viking's special (UL04, move 478) into the pixel part pack `ice-anchor`.

    python scripts/vfx/specials/bake_ice_anchor.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  sheet             the floor freezes round the foe: grows (4), cracks (2); 6
  whirl             floes that turn round the foe on dark water, a loop (8)
  back, front       the whirl frozen to a crown of blades, behind and before the foe: shoots up (1), white (1), stands (1), flies
                    apart (3); 6 each
  anchor            the giant anchor, upright, the pivot is on the floor: hangs and sways (2), stuck in the ice (1), under ice
                    (1), to pieces (3); 7
  drag              pulled through the ice, one arm in it, its ring to -90 (away) ... 90 (to the viewer) in steps of 30 (7)
  link              a piece of its chain, 30 long, turned by 15 degrees a picture (12)
  burst             the blow: ice, hollow (7)
  chip, spray       bits of ice (4), snow thrown up (5)
"""
import math
import random

import numpy as np

from bake_root_hands import fling, over
from bake_thunder_paw import unit
from bake_toy_fortress import Works
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NAVY, DEEP, SEA = rgb('12101c', '0e1c48', '173a80', '2360b4')
BLUE, AZURE, SKY, ICE, FROST, WHITE = rgb('3a86d8', '66b4f0', '9cd6fa', 'c8ecfe', 'e8f8ff', 'ffffff')
IRON = rgb('26222e', '433e4e', '655f74', '918ba0', 'c6c2d0')
METAL = rgb('6e4210', 'b87c18', 'f2b62c', 'ffda5c', 'fff6c4')
GEM = rgb('0e1c6a', '1c3cc0', '3a6cf0', '7ca8ff', 'e0ecff')
CRYSTAL = (SEA, BLUE, SKY, FROST, WHITE)
RX, RY = 172, 100


def rough(a, seed, much=.05):
    return 1 + much * np.sin(a * 7 + seed) + much * .7 * np.sin(a * 13 + seed * 2.3) + much * .5 * np.sin(a * 23 + seed)


def sheet(i):
    c = Canvas()
    grow = (.34, .62, .86, 1, 1, 1)[i]
    a = np.arctan2((YY - OY) / RY, (XX - OX) / RX)
    d = np.hypot((XX - OX) / RX, (YY - OY) / RY) / grow
    step = np.round(a / math.tau * 23) / 23 * math.tau  # straight edges
    edge = rough(step, 2.0, .07) * (1 - .06 * np.abs((a / math.tau * 23 + .5) % 1 - .5))
    low = np.hypot((XX - OX) / RX, (YY - OY - 7) / RY) / grow
    c.put(low < edge, DEEP)
    c.put(low < edge - .012, BLUE)
    on = d < edge
    c.put(on, ICE)
    c.put(on & (d < edge - .03), AZURE)
    c.put(on & (d < edge - .09), SKY)
    c.put(on & (d < edge - .3 + .05 * np.sin(a * 9)), AZURE)
    c.put(on & (d < edge - .55 + .05 * np.sin(a * 8 + 1)), BLUE)
    # Light that lies on it in slanting stripes.
    q = (XX * .8 + (YY - OY) * 1.7) % 92
    c.put(on & (d < edge - .05) & ((q < 11) | (q > 17) & (q < 21)), SKY)
    c.put(on & (d < edge - .05) & (q > 2) & (q < 7) & (np.sin(XX * .06) > -.3), FROST)
    rng = random.Random(7)
    if i > 3:  # cracks from where the anchor fell
        for k in range(13):
            b = k / 13 * math.tau + rng.uniform(-.15, .15)
            x, y, w = OX, OY, 3.4 if i == 4 else 5.4
            for n in range(6):
                b += rng.uniform(-.5, .5)
                nx, ny = x + math.cos(b) * 26, y + math.sin(b) * 15
                if math.hypot((nx - OX) / RX, (ny - OY) / RY) > .9:
                    break
                near_line(c, x, y + 1.5, nx, ny + 1.5, w * (1 - n / 8), WHITE)
                near_line(c, x, y, nx, ny, w * (1 - n / 8) * .72, NAVY)
                x, y = nx, ny
    # Needles of frost at its edge.
    for k in range(34 if i < 4 else 0):
        b = k / 34 * math.tau + rng.uniform(-.06, .06)
        r = grow * float(rough(np.array(b), 2.0, .07)) * .97
        x, y, long = OX + math.cos(b) * RX * r, OY + math.sin(b) * RY * r, rng.uniform(7, 17)
        c.poly([(x - math.sin(b) * 3.4, y + math.cos(b) * 3), (x + math.cos(b) * long, y + math.sin(b) * long * .7), (x + math.sin(b) * 3.4, y - math.cos(b) * 3)], FROST if math.sin(b) < 0 else ICE)
    c.ink(INK)
    return c


def floe(c, points, thick, tones, seed):
    """A slab on the water: its side first, then its face with a light edge and a worn middle."""
    low = [(x, y + thick) for x, y in points]
    mid = (sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points))
    grow = lambda row, k: [(mid[0] + (x - mid[0]) * k, mid[1] + (y - mid[1]) * k) for x, y in row]
    wide = max(abs(x - mid[0]) for x, y in points) + 1
    n = len(points)
    for row in (low, points):
        c.poly([(x + math.copysign(1.6, x - mid[0]), y + math.copysign(1.6, y - mid[1])) for x, y in row], INK)
    for k in range(n):
        p, q = points[k], points[(k + 1) % n]
        c.poly([p, q, (q[0], q[1] + thick), (p[0], p[1] + thick)], tones[0] if (p[0] + q[0]) / 2 > mid[0] else tones[1])
    c.poly(points, tones[4])
    c.poly([(x + wide * .07, y + 2) for x, y in grow(points, .86)], tones[3])
    c.poly([(x + wide * .12, y + 2.5) for x, y in grow(points, .5)], tones[2])
    a = seed * 1.7
    near_line(c, mid[0] - wide * .4, mid[1] - 2, mid[0] - wide * .05, mid[1] - 5, 1.1, tones[4])


def water(c, i, frozen=False):
    """The turning water: bands that wind in to the foe."""
    a = np.arctan2((YY - OY) / RY, (XX - OX) / RX)
    d = np.hypot((XX - OX) / RX, (YY - OY) / RY)
    turn = i / 8 * math.tau / 4
    on = d < 1.02 + .02 * np.sin(a * 16 - turn * 16)
    c.put(np.hypot((XX - OX) / RX, (YY - OY - 5) / RY) < 1.03, NAVY)
    c.put(on, DEEP if not frozen else BLUE)
    arm = ((a - turn) * 4 / math.tau + 1.5 * np.log(np.maximum(d, .08))) % 1
    c.put(on & (arm < .5), SEA if not frozen else AZURE)
    c.put(on & (arm < .2), BLUE if not frozen else SKY)
    c.put(on & (arm < .07 + .04 * np.sin(d * 40)), ICE if not frozen else WHITE)


def ring(c, i, frozen=False):
    tones = (DEEP, SEA, SKY, ICE, WHITE) if not frozen else (SEA, BLUE, ICE, FROST, WHITE)
    slabs = []
    for r0, r1, count, seed in ((.34, .53, 6, 1), (.6, .77, 10, 2), (.84, 1.03, 14, 3)):
        for k in range(count):
            kind = k % 2
            a = (k + 2 * i / 8 + seed * .37) / count * math.tau
            half = math.tau / count * (.43 if kind else .36)
            q = r1 - (.05 if kind else 0)
            row = [(r0 + .03 * kind, a - half * .8), (q, a - half * 1.02), (q + .035, a - half * .1), (q - .03 * (1 - kind), a + half * .9), (r0 + .01, a + half * .84), (r0 - .02, a + half * .1)]
            lift = 4 if kind else 1
            slabs.append((math.sin(a), [(OX + math.cos(b) * r * RX, OY + math.sin(b) * r * RY - lift) for r, b in row], 8 + 3 * kind, seed + kind))
    for _, points, thick, seed in sorted(slabs, key=lambda s: s[0]):
        floe(c, points, thick, tones, seed)


def whirl(i):
    c = Canvas()
    water(c, i)
    ring(c, i)
    floe(c, [(OX + math.cos(b) * RX * .27 * q, OY + math.sin(b) * RY * .3 * q) for b, q in ((.2, 1), (.9, .9), (1.7, 1.04), (2.6, .94), (3.4, 1.05), (4.2, .92), (5.1, 1.03), (5.8, .94))], 7, (DEEP, SEA, SKY, ICE, WHITE), 1)
    c.ink(INK)
    return c


def blade(c, x, y, a, long, wide, bend, tones=(SEA, AZURE, ICE, WHITE)):
    """A bent blade of ice: dark side, light side, a bright ridge."""
    n, left, right, mid = 8, [], [], []
    for k in range(n + 1):
        b, w = a + bend * (k / n) ** 1.3, wide * (1 - k / n) ** .72 * (.82 + .18 * math.sin(min(1, k / 3) * math.pi / 2))
        nx, ny = -math.sin(b), math.cos(b)
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
        mid.append((x + nx * w * .15, y + ny * w * .15))
        x, y = x + math.cos(b) * long / n, y + math.sin(b) * long / n
    out = lambda row: [(p[0] + (p[0] - m[0]) * 1.9 / max(wide, 1), p[1] + (p[1] - m[1]) * 1.9 / max(wide, 1)) for p, m in zip(row, mid)]
    c.poly(out(left) + out(right)[::-1], INK)
    dark, lit = (left, right) if left[2][0] > right[2][0] or left[2][1] > right[2][1] and abs(left[2][0] - right[2][0]) < 2 else (right, left)
    c.poly(dark + lit[::-1], tones[0])
    c.poly(lit + mid[::-1], tones[2])
    part = lambda row, k: [(p[0] * k + m[0] * (1 - k), p[1] * k + m[1] * (1 - k)) for p, m in zip(row, mid)]
    c.poly(part(dark, .5) + mid[::-1], tones[1])
    c.poly(part(lit, .95)[:7] + part(lit, .6)[:7][::-1], tones[3])


def crown(near, i):
    c, rng = Canvas(), random.Random(21 + near)
    up = (.55, 1.08, 1, 1, 1, 1)[i]
    tones = (AZURE, SKY, WHITE, WHITE) if i == 1 else (SEA, AZURE, ICE, WHITE)
    if not near:
        water(c, 2, True)
        ring(c, 2, True)
        c.ink(INK)
    row = []
    if near:
        for k in range(13):
            a = math.pi * (.04 + .92 * k / 12) + rng.uniform(-.05, .05)
            row.append((a, rng.uniform(.86, 1.02), (26 + 34 * abs(math.cos(a)) ** 1.5) * rng.uniform(.8, 1.2), rng.uniform(8, 11)))
    else:
        for k in range(17):
            a = -math.pi * (.0 + 1.0 * k / 16) + rng.uniform(-.05, .05)
            row.append((a, rng.uniform(.8, 1.0), (70 + 32 * abs(math.sin(a))) * (1.2 if k % 2 else .74) * rng.uniform(.88, 1.08), rng.uniform(12, 17)))
        for k in range(9):
            a = -math.pi * (.1 + .8 * k / 8)
            row.append((a, .6, rng.uniform(36, 58), rng.uniform(8, 12)))
    for a, r, long, wide in sorted(row, key=lambda q: math.sin(q[0]) * q[1]):
        x, y = OX + math.cos(a) * r * RX, OY + math.sin(a) * r * RY + 4
        # All lean the way it turned.
        blade(c, x, y, -math.pi / 2 - .3 * math.sin(a) - .12 * math.cos(a), long * up, wide, -.8 if near else .7 * abs(math.sin(a)), tones)
    c.ink(INK)
    if i > 2:
        return fling(c, (.22, .5, .8)[i - 3], 26, 4 + near, (OX, OY - 20), 60, 70, OY + 110)
    return c


def solid(w, foot, up, arm, scale=1.0, sunk=0.0, tones=IRON):
    """The anchor: `foot` its lowest point, `up` along its shaft, `arm` where its two arms point."""
    up, arm = unit(up), unit(np.asarray(arm, float) - unit(up) * (np.asarray(arm, float) @ unit(up)))
    out = np.cross(up, arm)
    at = lambda u, a, o=0: np.asarray(foot, float) + (up * u + arm * a + out * o) * scale
    long = 188
    def runes(end, s, turn, r):
        for k in range(5):
            m = 34 + k * 21
            near = np.abs(s / scale - m)
            yield (end == 0) & (near < 6) & (np.abs(np.abs((turn + .3) % math.pi - math.pi / 2) - near * .09) < .2), (GEM[2], GEM[3], GEM[3], GEM[4], WHITE)
    w.tube(at(6, 0), up, (long - 14) * scale, 13 * scale, 9 * scale, tones, 1, runes)
    w.tube(at(20, 0), up, 8 * scale, 17 * scale, 16 * scale, METAL, 2)
    # Arms: iron with a golden keel, a barbed golden fluke at each end.
    for n, side in enumerate((-1, 1)):
        for k in range(46):
            t = k / 45
            b = -math.pi / 2 + side * t * 1.36
            u, a, r = 78 + 78 * math.sin(b), 82 * math.cos(b), 16 - 6 * t
            w.egg(at(u, a), np.eye(3) * r * scale, tones, 3 + n)
            w.egg(at(78 + 87 * math.sin(b), 91 * math.cos(b)), np.eye(3) * (8.5 - 3 * t) * scale, METAL, 5 + n)
        b = -math.pi / 2 + side * 1.2
        way = up * .98 + arm * side * .3
        root = at(78 + 80 * math.sin(b), 82 * math.cos(b))
        face, thin = unit(arm * side * .86 + out * .5), unit(out * .86 - arm * side * .5)
        for k in range(40):  # the fluke: a broad, flat point with barbs, half turned to be seen
            t = k / 39
            wide = 34 * (1 - t) ** .86 * min(1, .5 + t * 5)
            low = root + (way * (t * 74 - 14) + arm * side * 9 * t * t) * scale
            w.egg(low, np.stack([face * max(wide, 2), thin * (9 - 4 * t), up * 6]) * scale, METAL, 7 + n)
            for o in (-1, 1):
                w.egg(low + (up * -2 + thin * o * (4 - 2 * t)) * scale, np.stack([face * max(wide * .6 - 3, 1), thin * (7 - 4 * t), up * 5]) * scale, tones, 9 + n)
        w.spike(at(78 + 76 * math.sin(b), 78 * math.cos(b)), arm * side + up * .1, 30 * scale, 9 * scale, 11 + n, METAL)
    w.spike(at(8, 0), -up, 24 * scale, 13 * scale, 13, METAL)
    for o in (-1, 1):  # the stone in its foot
        w.egg(at(6, 0, o * 11), np.stack([arm * 17, up * 17, out * 9]) * scale, METAL, 14)
        w.egg(at(6, 0, o * 16), np.stack([arm * 10, up * 12, out * 8]) * scale, GEM, 15)
    # The bar across it, half turned to be seen, with golden knobs.
    bar = unit(arm * .9 + out * .44)
    for side in (-1, 1):
        w.tube(at(long - 38, 0), bar * side, 50 * scale, 8 * scale, 6 * scale, tones, 16)
        w.egg(at(long - 38, 0) + bar * side * 52 * scale, np.eye(3) * 10 * scale, METAL, 17 + (side > 0))
    w.egg(at(long - 38, 0), np.eye(3) * 14 * scale, METAL, 19)
    for k in range(34):  # its ring
        a = k / 34 * math.tau
        w.egg(at(long + 10 + 17 * math.sin(a), 17 * math.cos(a)), np.eye(3) * 5 * scale, METAL, 20)


def icing(c, seed):
    """Ice that sits on whatever is drawn: caps on its upper edges and icicles below."""
    rng = random.Random(seed)
    top = c.on & ~np.roll(c.on, 1, 0)
    ys, xs = np.nonzero(top)
    d = Canvas()
    for k in sorted(rng.sample(range(len(xs)), min(46, len(xs))), key=lambda k: ys[k]):
        x, y = xs[k], ys[k]
        near_line(d, x - 5, y + 2, x + 5, y + 2, rng.uniform(3, 5.4), SKY)
        near_line(d, x - 5, y, x + 4, y, rng.uniform(2, 4), WHITE)
        if k % 2:
            long = rng.uniform(9, 22)
            d.poly([(x - 4, y + 3), (x + 4, y + 3), (x, y + long)], ICE)
            d.poly([(x, y + 3), (x + 4, y + 3), (x, y + long)], AZURE)
    over(c, d)


def anchor(i):
    w = Works(0 if i > 1 else -1e9)
    lean = (-.1, .1, .05, .05, .05, .05, .05)[i]
    solid(w, (0, 30 if i < 2 else -16, 0), (lean, 1, 0), (1, 0, .3), 1.0)
    c = w.canvas()
    if i > 1:  # broken ice at its foot
        for k in range(13):
            u = (k / 12 - .5) * 2
            blade(c, OX + u * 96, OY + 18 * (1 - u * u) + 3, -math.pi / 2 + u * .8, 20 + 16 * ((k * 5) % 3) * .6, 8, u * .3)
    if i > 2:
        icing(c, 5)
    c.ink(INK)
    if i > 3:
        return fling(c, (.24, .52, .82)[i - 4], 28, 9, (OX, OY - 80), 70, 120, OY + 30)
    return c


def drag(i):
    a = math.radians(-90 + i * 30)
    f = np.array((math.cos(a), 0, math.sin(a)))
    w = Works(0)
    solid(w, -f * 52 + np.array((0, 18, 0)), f * .84 + np.array((0, .54, 0)), np.array((0, 1.0, 0)) + np.array((-f[2], 0, f[0])) * .3, .82)
    c = w.canvas()
    row = [(OX - f[0] * 26 + math.cos(k / 9 * math.tau) * 34, OY - f[2] * 16 + math.sin(k / 9 * math.tau) * 15, k) for k in range(9)]
    for x, y, k in sorted(row, key=lambda q: q[1]):
        if y > OY - f[2] * 16 - 6:
            blade(c, x, y + 4, -math.pi / 2 + (x - OX) * .012 - f[0] * .4, 17 + (k * 7) % 11, 7, 0)
    c.ink(INK)
    return c


def link(i):
    c, a = Canvas(), math.radians(i * 15)
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, s: (OX + ux * k - uy * s, OY + uy * k + ux * s)
    for grow, tones in ((2, (INK, INK)), (0, (IRON[2], IRON[1]))):
        for s in (-5, 5):  # one link from the front
            near_line(c, *p(-15, s), *p(-1, s), 2.5 + grow, tones[0])
        for k in (-17, 1):
            near_line(c, *p(k, -4), *p(k, 4), 2.5 + grow, tones[0])
        near_line(c, *p(3, 0), *p(17, 0), 3.4 + grow, tones[1])  # the next from its side
    for q, r, tone in ((-1.2, 1, IRON[4]),):
        s = -5 if ux > 0 or abs(ux) < .1 else 5
        near_line(c, *p(-14, s), *p(-3, s), r, tone)
        near_line(c, *p(4, s * .2), *p(15, s * .2), r, IRON[3])
    return c


def burst(i):
    c, rng = Canvas(), random.Random(31)
    r = (46, 80, 94, 104, 112, 118, 122)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.1, .1)
        start = r * (.12 if i < 2 else .56 + .06 * i)
        x, y, long = OX + math.cos(a) * start, OY + math.sin(a) * start * .88, r * rng.uniform(.6, 1) * (1 if i < 4 else .6)
        if k % 2:
            blade(c, x, y, a, long * .8, (13, 13, 11, 9, 6.6, 4.6, 3)[i], .1)
        else:
            tongue(c, x, y, a, long, (17, 17, 14, 11, 8, 5, 3)[i], 5, (SEA, AZURE, WHITE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        star = .7 + .3 * np.abs((a / math.tau * 12) % 1 - .5) * 2
        for share, tone in ((.84, AZURE), (.7, ICE), (.52, WHITE)):
            c.put(d < r * share * star, tone)
    c.ink(INK)
    return c


def chip(i):
    c, a, r = Canvas(), i * 1.3 + .4, (13, 12, 10, 7)[i]
    p = [(OX + math.cos(a + b) * r * q, OY + math.sin(a + b) * r * q * .86) for b, q in ((0, 1.1), (1.3, .7), (2.5, .95), (3.7, .74), (5, .9))]
    c.poly(p, AZURE)
    c.poly([p[0], p[1], (OX, OY)], SEA)
    c.poly([p[2], p[3], (OX, OY)], WHITE)
    c.poly([p[3], p[4], (OX, OY)], ICE)
    c.ink(INK)
    return c


def spray(i):
    c, r = Canvas(), (11, 17, 20, 17, 10)[i]
    rng = random.Random(2)
    row = [(OX + rng.uniform(-1, 1) * r, OY + rng.uniform(-.7, .4) * r, r * rng.uniform(.34, .6) * (1 if i < 3 else .7)) for _ in range(9)]
    for share, off, tone in ((1, 0, AZURE), (.82, .12, ICE), (.54, .3, WHITE)):
        for x, y, q in row:
            disc(c, x - off * q * .7, y - off * q, q * share, ((1, tone),))
    c.ink(DEEP)
    return c


def main():
    counts = {'sheet': (sheet, 6), 'whirl': (whirl, 8), 'anchor': (anchor, 7), 'drag': (drag, 7), 'link': (link, 12), 'burst': (burst, 7), 'chip': (chip, 4), 'spray': (spray, 5)}
    bake('ice-anchor', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'back': [(crown, 0, i) for i in range(6)], 'front': [(crown, 1, i) for i in range(6)]})


if __name__ == '__main__':
    main()
