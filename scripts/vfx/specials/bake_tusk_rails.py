"""Bakes the ice tusks and the head of snow of the white mammoth's special (AW37, move 407) into the pixel part pack `tusk-rails`.

    python scripts/vfx/specials/bake_tusk_rails.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  seg, rim      a piece of tusk on the floor and the dark line round it, turned by 15 degrees from picture to picture (12 each):
                many of them in a row make a bowed tusk of any length in any direction
  head-<way>    the giant mammoth head of snow that slides on them: R, DR, D, UR, U; slides (2), tosses its head up (1), falls to
                snow (2); 5 each
  tusk          the left tusk as it swings up out of the floor, the pivot is its root: lies (1), swings (1), up and over (1),
                stands (2), to pieces (3); 8
  burst         the blow: ice needles and snow thrown out, hollow (7)
  shard, puff   what flies (4 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import H, OX, OY, W, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, DEEP, BLUE, SKY, PALE, WHITE = rgb('1c1830', '2c3c86', '3f62c8', '6c98f0', 'a4cbfb', 'dcf0ff', 'ffffff')
DUSK, SHADE, LILAC, SNOW, MILK = rgb('5c5678', '8c88ac', 'bcbcdc', 'e6e8f8', 'ffffff')
BRONZE, OCHRE, GOLD, SUN = rgb('744a1c', 'bc7c2c', 'eeb24a', 'fde49a')
ICE = (NIGHT, DEEP, BLUE, SKY, PALE, WHITE)
WAYS = {'R': 24, 'DR': 54, 'D': 90, 'UR': -34, 'U': -90}
VIEW = np.array((0, 0.6, 0.8))
flat = lambda p: (OX + p[0], OY + 66 - p[1] * 0.92 + p[2] * 0.46)  # x right, y up, z towards the viewer


def along(path):
    """For every pixel: how far along the tusk it lies, how far across (-1 to 1, the lit side is positive), if it is on it."""
    best, far, side = np.full((H, W), 9.0), np.zeros((H, W)), np.zeros((H, W))
    run = 0
    for (x0, y0, r0), (x1, y1, r1) in zip(path, path[1:]):
        dx, dy = x1 - x0, y1 - y0
        long = math.hypot(dx, dy) or 1e-6
        k = np.clip(((XX - x0) * dx + (YY - y0) * dy) / long ** 2, 0, 1)
        r = r0 + (r1 - r0) * k
        d = np.hypot(XX - x0 - k * dx, YY - y0 - k * dy) / np.maximum(r, 0.5)
        lit = 1 if (dy * -0.6 - dx * -0.8) > 0 else -1  # which side looks to the upper left
        q = ((XX - x0) * dy - (YY - y0) * dx) / long / np.maximum(r, 0.5) * lit
        near = d < best
        best, far, side = np.where(near, d, best), np.where(near, run + k * long, far), np.where(near, q, side)
        run += long
    return best < 1, far, side


def ice(c, path, step=24, seed=0):
    """A tusk of ice: tones from the dark to the lit side, broken up in facets."""
    on, far, side = along(path)
    row = np.floor((far + side * 7) / step).astype(int)
    lane = np.floor((side + 1) * 1.5 + 0.35 * np.sin(row * 2.1 + seed)).astype(int)
    noise = np.sin(row * 12.9 + lane * 78.2 + seed) * 43758.5
    noise = noise - np.floor(noise)
    lum = 2.35 + 1.7 * side + (noise - 0.5) * 1.5
    tone = np.clip(np.floor(lum), 0, 5).astype(int)
    for k, colour in enumerate(ICE):
        c.put(on & (tone == k), colour)
    edge = ((far + side * 7) / step) % 1
    c.put(on & (edge < 0.07) & (side > -0.5), WHITE)
    c.put(on & (side > 0.42) & (side < 0.66) & ((far % (step * 2.3)) < step * 1.5), WHITE)
    c.put(on & (side < -0.86), NIGHT)


def seg(i, rim):
    c, a = Canvas(), i * math.pi / 12
    ux, uy, half, r = math.cos(a), math.sin(a), 27, 15
    path = [(OX - ux * half, OY - uy * half * 0.92, r), (OX + ux * half, OY + uy * half * 0.92, r)]
    if rim:
        near_line(c, *path[0][:2], *path[1][:2], r + 2.6, INK)
        near_line(c, path[0][0], path[0][1] + 4, path[1][0], path[1][1] + 4, r + 1, DEEP)  # frost that it leaves on the floor
        c.ink(INK)
    else:
        ice(c, path, 18, 1)
    return c


def ball(c, x, y, rx, ry, tones=(DUSK, SHADE, LILAC, SNOW, MILK), cuts=(-0.35, 0.02, 0.4, 0.74), ink=True):
    def lum(X, Y):
        u, v = (X - x) / rx, (Y - y) / ry
        return -0.54 * u - 0.66 * v + 0.52 * np.sqrt(np.clip(1 - u * u - v * v, 0, 1))
    reach = max(rx, ry) + 3
    inside = lambda X, Y, more=0: np.hypot((X - x) / (rx + more), (Y - y) / (ry + more)) < 1
    if ink:
        c.dot(x, y, reach, lambda X, Y: inside(X, Y, 2), INK)
    c.dot(x, y, reach, inside, tones[0])
    for cut, tone in zip(cuts, tones[1:]):
        c.dot(x, y, reach, lambda X, Y: inside(X, Y) & (lum(X, Y) > cut), tone)


def crystal(c, x, y, a, long, wide):
    """A crystal with three faces."""
    ux, uy = math.cos(a), math.sin(a)
    at = lambda k, s: (x + ux * k * long - uy * s * wide, y + uy * k * long + ux * s * wide)
    lit = 1 if -uy * -0.6 + ux * -0.8 > 0 else -1
    c.poly([at(-0.05, -1.25), at(0.7, -1.3), at(1.09, 0), at(0.7, 1.3), at(-0.05, 1.25)], INK)
    c.poly([at(0, -1), at(0.7, -1), at(1, 0), at(0.7, 1), at(0, 1)], BLUE)
    c.poly([at(0, -lit), at(0.7, -lit), at(1, 0), at(0.62, -lit * 0.3), at(0, -lit * 0.3)], DEEP)
    c.poly([at(0, lit), at(0.7, lit), at(1, 0), at(0.62, lit * 0.3), at(0, lit * 0.3)], PALE)
    c.poly([at(0.1, lit * 0.8), at(0.66, lit * 0.8), at(0.6, lit * 0.5), at(0.1, lit * 0.5)], WHITE)
    c.poly([at(0.05, 0.05), at(0.55, 0.05), at(0.5, 0.25 * lit), at(0.05, 0.25 * lit)], SKY)


def head(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    toss = (0, 3, 20, 20, 20)[i]
    tilt = math.radians((-4, 0, 24, 24, 24)[i])
    flatA = np.array((math.cos(a), 0, math.sin(a)))
    S = np.array((-flatA[2], 0, flatA[0]))
    A = flatA * math.cos(tilt) + np.array((0, math.sin(tilt), 0))
    U = np.array((0, math.cos(tilt), 0)) - flatA * math.sin(tilt)
    at = lambda f, s, u: A * f + S * s + U * u + np.array((0, toss, 0))
    jobs = []
    def add(p, draw, more=0.0):
        jobs.append((float(p @ VIEW) + more, draw))
    def snow(f, s, u, rx, ry=None, more=0.0):
        p = at(f, s, u)
        add(p, lambda: ball(c, *flat(p), rx, ry or rx, ink=False), more)
    # Skull, dome, cheeks, neck behind.
    snow(-34, 0, 54, 50, 48, -20)
    snow(0, 0, 66, 55, 54)
    snow(-6, 0, 108, 40, 36, 6)
    for s in (-1, 1):
        snow(24, s * 26, 46, 29, 27, 6)
        # Ears: wide flaps with tufts of fur.
        p = at(-10, s * 58, 66)
        out = S * s
        def ear(p=p, out=out):
            x, y = flat(p)
            lean = float(out[0]) * 0.5
            wide = 16 + 15 * abs(float(out[0]))
            for k in range(5):
                tongue(c, x + (k - 2) * wide * 0.36, y + 16, math.pi / 2 - lean * 0.8 + (2 - k) * 0.12, 32, 9.6, 0, (INK,))
            ball(c, x, y, wide, 34)
            for k in range(5):
                tongue(c, x + (k - 2) * wide * 0.36, y + 14, math.pi / 2 - lean * 0.8 + (2 - k) * 0.12, 28, 7.4, 0, (SHADE, LILAC) if k % 2 else (LILAC, SNOW))
            ball(c, x + 2, y + 5, wide * 0.56, 20, (DUSK, DUSK, SHADE, SHADE, LILAC), ink=False)
        add(p, ear, -8)
        # Tusk stumps in golden sockets: they run down into the tusks on the floor.
        root, foot = at(36, s * 25, 34), at(74, s * 38, 0) - np.array((0, toss * 0.4, 0))
        def stump(root=root, foot=foot):
            (x0, y0), (x1, y1) = flat(root), flat(foot)
            near_line(c, x0, y0, x1, y1, 14.4, INK)
            ice(c, [(x0, y0, 12), (x1, y1, 12.4)], 15, 3)
            near_line(c, x0 - 1, y0 - 1, x0 + (x1 - x0) * 0.2, y0 + (y1 - y0) * 0.2, 17, INK)
            near_line(c, x0 - 1, y0 - 1, x0 + (x1 - x0) * 0.18, y0 + (y1 - y0) * 0.18, 14.8, OCHRE)
            near_line(c, x0 - 3, y0 - 3, x0 + (x1 - x0) * 0.13, y0 + (y1 - y0) * 0.13 - 2, 10.6, GOLD)
            near_line(c, x0 - 5, y0 - 6, x0 + (x1 - x0) * 0.08 - 3, y0 + (y1 - y0) * 0.08 - 5, 4.6, SUN)
        add((root + foot) / 2, stump, 6)
        # The eye under a heavy brow.
        n = A * 0.86 + S * s * 0.5
        if n @ VIEW > 0.12:
            p = at(46, s * 29, 78)
            def eye(p=p, s=s):
                x, y = flat(p)
                q = -1 if float((S * s)[0]) < 0 else 1  # to which side it looks outwards
                q = q if abs(float(S[0])) > 0.3 else -1
                c.poly([(x - q * 13, y - 1), (x + q * 13, y - 11), (x + q * 11, y + 6), (x - q * 5, y + 8)], INK)
                c.poly([(x - q * 8, y + 1), (x + q * 9, y - 5), (x + q * 7, y + 4), (x - q * 3, y + 5)], BLUE)
                c.poly([(x - q * 4, y + 1), (x + q * 5, y - 2), (x + q * 4, y + 3), (x - q * 1, y + 4)], PALE)
                near_line(c, x - q * 15, y - 3, x + q * 15, y - 14, 3.4, MILK)
            add(p, eye, 30)
    # The trunk, thrown up in front.
    trunk, n = [], 26
    for k in range(n + 1):
        t = k / n
        b = -1.2 + 3.9 * t ** 1.25  # its direction: down, forward, up, back
        if k:
            f, u = trunk[-1][0] + math.cos(b) * 5.4, trunk[-1][1] + math.sin(b) * 5.4
        else:
            f, u = 46, 62
        trunk.append((f, u, 20 - 10 * t))
    pts = [(at(f, 0, u), r) for f, u, r in trunk]
    def nose():
        for more, share, off, tone in ((2.2, 1, 0, INK), (0, 1, 0, SHADE), (0, 0.86, 0.1, LILAC), (0, 0.62, 0.26, SNOW), (0, 0.3, 0.46, MILK)):
            for (p, r), (q, r1) in zip(pts, pts[1:]):
                (x0, y0), (x1, y1) = flat(p), flat(q)
                near_line(c, x0 - r * off * 0.7, y0 - r * off, x1 - r1 * off * 0.7, y1 - r1 * off, r * share + more, tone)
        for k in range(4, n - 1, 4):  # folds
            (p, r), (q, _) = pts[k], pts[k + 1]
            (x0, y0), (x1, y1) = flat(p), flat(q)
            b = math.atan2(y1 - y0, x1 - x0) + math.pi / 2
            near_line(c, x0 - math.cos(b) * r * 0.1, y0 - math.sin(b) * r * 0.1, x0 + math.cos(b) * r * 0.88, y0 + math.sin(b) * r * 0.88, 1.3, SHADE)
        (x, y), r = flat(pts[-1][0]), pts[-1][1]
        ball(c, x, y, r + 1, r + 1, (DUSK, SHADE, LILAC, SNOW, SNOW))
        disc(c, x, y, r * 0.5, ((1, DUSK),))
    add(at(58, 0, 40), nose, 26 if A @ VIEW > 0 else -30)
    # The golden band over its brow with a stone in the middle.
    band = []
    for k in range(41):
        w = (k / 40 - 0.5) * 2
        o = math.radians(w * 104)
        band.append((at(math.cos(o) * 45 - 3, math.sin(o) * 50, 106 - 20 * abs(w) + 9 * max(0, 1 - abs(w) * 4)), A * math.cos(o) + S * math.sin(o) + U * 0.5))
    def brow():
        for r, dy, tone in ((7.4, 0, INK), (5.4, 0, OCHRE), (3.8, -1.2, GOLD), (1.5, -2.6, SUN)):
            for (p, n0), (q, _) in zip(band, band[1:]):
                if n0 @ VIEW > 0:
                    (x0, y0), (x1, y1) = flat(p), flat(q)
                    near_line(c, x0, y0 + dy, x1, y1 + dy, r, tone)
        p, n0 = band[20]
        if n0 @ VIEW > 0.2:
            x, y = flat(p)
            for r, tone in ((14, INK), (11.6, GOLD), (8.6, INK), (7.4, DEEP), (5.6, BLUE)):
                c.dot(x, y, 16, lambda X, Y: np.abs(X - x) * 1.15 + np.abs(Y - y) * 0.9 < r, tone)
            c.dot(x - 1, y - 2, 6, lambda X, Y: np.abs(X - x + 1) + np.abs(Y - y + 2) < 3, WHITE)
    add(at(20, 0, 100), brow, 40)
    # A crest of ice down the middle of its head.
    for f, side, u, long, wide, lean in ((20, 0, 134, 32, 9, 0.35), (0, 0, 140, 54, 12, 0.05), (-24, 0, 134, 46, 11, -0.35), (-46, 0, 114, 36, 10, -0.8), (4, 21, 130, 38, 9, 0.1), (4, -21, 130, 38, 9, 0.1), (-16, 33, 116, 28, 8, -0.2), (-16, -33, 116, 28, 8, -0.2)):
        p, tip = at(f, side, u - 6), at(f + lean * long, side * (1 + long * 0.022), u + long)
        def spike(p=p, tip=tip, wide=wide):
            (x0, y0), (x1, y1) = flat(p), flat(tip)
            crystal(c, x0, y0, math.atan2(y1 - y0, x1 - x0), math.hypot(x1 - x0, y1 - y0), wide)
        add(p, spike, 14 if A @ VIEW > 0 or f < 0 else -10)
    # Tufts of hair that fall over the band from the crown.
    for f, side in ((8, -34), (22, -21), (22, 21), (8, 34)):
        p, tip = at(f, side, 122 - abs(side) * 0.35), at(f + 15, side * 1.15, 92 - abs(side) * 0.3)
        def tuft(p=p, tip=tip):
            (x0, y0), (x1, y1) = flat(p), flat(tip)
            b, long = math.atan2(y1 - y0, x1 - x0), math.hypot(x1 - x0, y1 - y0) + 8
            tongue(c, x0, y0, b, long + 4, 12.6, 4, (SHADE,))
            tongue(c, x0, y0, b, long, 10.6, 4, (LILAC, SNOW, MILK))
        add(p, tuft, 34 if A @ VIEW > 0 else -34)
    # Fur round the edge of its neck and the snow that it ploughs up: half of it behind the head, half before it, low.
    rng, skirt = random.Random(5 + i), []
    for k in range(15):
        o = k / 15 * math.tau
        spot = flatA * (math.cos(o) * 50 - 12) + S * math.sin(o) * 58 + np.array((0, 30, 0))
        skirt.append((spot, k % 2, 0))
    for k in range(12):
        o = (k + 0.5) / 12 * math.tau + 0.25 * i
        spot = flatA * (math.cos(o) * 56 - 6) + S * math.sin(o) * 70
        skirt.append((spot, rng.uniform(9, 15), 1))
    def edge(front):
        for spot, r, snowball in sorted(skirt, key=lambda q: (q[2], q[0][2])):
            if (spot[2] > 4) != front:
                continue
            x, y = flat(spot)
            if snowball:
                ball(c, x, y + 5, r, r * 0.86, (SHADE, LILAC, SNOW, SNOW, MILK))
            else:
                b = math.pi / 2 - spot[0] * 0.006
                tongue(c, x, y - 8, b, 35, 13, 4, (INK,))
                tongue(c, x, y - 8, b, 32, 11, 4, (SHADE, LILAC, SNOW) if r else (LILAC, SNOW, MILK))
    edge(False)
    for _, draw in sorted(jobs, key=lambda q: q[0]):
        draw()
    edge(True)
    if i > 2:
        c.on &= shards((i - 2) * 0.32, 26, 5)
        for k in range(12):
            x, y = OX + rng.uniform(-76, 76), OY + 62 - rng.uniform(0, 120) * (1.2 - 0.4 * i)
            r = rng.uniform(9, 19) * (1.2 - 0.2 * (i - 3))
            ball(c, x, max(y, OY - 60), r, r * 0.9, (SHADE, LILAC, SNOW, SNOW, MILK))
    c.ink(INK)
    return c


def tusk(i):
    c = Canvas()
    turn = math.radians((-48, -22, 10, 0, 0, 0, 0, 0)[i])
    grow = (0.72, 0.94, 1.05, 1, 1, 1, 1, 1)[i]
    x, y, b, path, n = OX, OY + 130, math.radians(-128) + turn, [], 46
    for k in range(n + 1):
        t = k / n
        path.append((x, y, (26 * (1 - t) ** 0.72 + 0.6) * (0.9 + 0.1 * grow)))
        b += math.radians(2.55) * (0.7 + 0.8 * t)
        x, y = x + math.cos(b) * 5.7 * grow, y + math.sin(b) * 5.7 * grow
    outline = Canvas()
    for (x0, y0, r0), (x1, y1, r1) in zip(path, path[1:]):
        near_line(outline, x0, y0, x1, y1, max(r0, r1) + 2, INK)
    c.put(outline.on, INK)
    ice(c, path, 25, 2)
    for k, w in ((8, 5.4), (13, 4)):  # golden rings
        (x0, y0, r), (x1, y1, _) = path[k], path[k + 1]
        a = math.atan2(y1 - y0, x1 - x0) + math.pi / 2
        p, q = (x0 - math.cos(a) * r, y0 - math.sin(a) * r), (x0 + math.cos(a) * r, y0 + math.sin(a) * r)
        near_line(c, *p, *q, w + 2, INK)
        near_line(c, *p, *q, w, OCHRE)
        near_line(c, p[0] - 1, p[1] - 1, q[0] - 1, q[1] - 1, w * 0.6, GOLD)
        near_line(c, p[0], p[1] - 2, x0, y0 - 2, w * 0.3, SUN)
    if i in (1, 2):  # snow that it tears up with it
        for k in range(10, 42, 6):
            x0, y0, r = path[k]
            tongue(c, x0 - math.cos(b) * 0 - r, y0 + r * 0.4, math.pi * 0.86 if i == 1 else math.pi * 0.62, 30 - k * 0.3, 7, 6, (LILAC, SNOW, MILK))
    # It stands in a heap of snow and small crystals.
    c.on &= YY < OY + 136
    for dx, a, long, wide in ((-30, -2.0, 34, 8), (30, -1.1, 30, 7), (-14, -1.8, 26, 7), (16, -1.35, 24, 6)):
        crystal(c, OX + dx, OY + 138, a, long, wide)
    for dx, r in ((-38, 11), (36, 11), (-20, 14), (20, 13), (0, 16)):
        ball(c, OX + dx, OY + 138, r, r * 0.8, (SHADE, LILAC, SNOW, SNOW, MILK))
    if i == 4:  # light runs along it
        on, far, side = along(path)
        c.put(on & (far > 120) & (far < 138), WHITE)
        c.put(on & (far > 146) & (far < 151), WHITE)
    if i > 4:
        c.on &= shards((i - 4) * 0.26, 24, 8)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(17)
    r = (34, 60, 78, 92, 102, 110, 116)[i]
    thin = (1, 1, 0.9, 0.76, 0.58, 0.4, 0.24)[i]
    for k in range(17):
        a = k / 17 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.2 if i < 2 else 0.66 + 0.04 * i)
        crystal(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.5, 1.0) * (0.35 + 0.65 * thin), 11 * thin * rng.uniform(0.7, 1.1))
    for k in range(14):  # snow at their roots
        a = (k + 0.5) / 14 * math.tau
        start = r * (0.36 if i < 2 else 0.68 + 0.05 * i)
        q = (17, 23, 19, 16, 12, 8, 5)[i] * rng.uniform(0.75, 1.15)
        ball(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, q, q * 0.92, (BLUE, SKY, PALE, WHITE, WHITE))
    if i < 2:
        disc(c, OX, OY, r * 0.62, ((1, SKY), (0.84, PALE), (0.62, WHITE)), 0.88)
    if i > 4:
        c.on &= shards((i - 4) * 0.22, 20, 7)
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i * 1.57 + 0.5
    crystal(c, OX - math.cos(a) * 11, OY - math.sin(a) * 11, a, 24, 5.6)
    c.ink(INK)
    return c


def puff(i):
    c = Canvas()
    for x, y, r in ((-12, 3, 10), (11, 4, 9), (0, -5, 13), (3, 7, 9)):
        q, away = r * (0.7, 1, 1, 0.74, 0.42)[i], 0.8 + 0.2 * i
        ball(c, OX + x * away, OY + y * away - i, q, q * 0.9, (SHADE, LILAC, SNOW, SNOW, MILK))
    c.ink(INK)
    return c


def main():
    counts = {'tusk': (tusk, 8), 'burst': (burst, 7), 'shard': (shard, 4), 'puff': (puff, 5)}
    bake('tusk-rails', {'seg': [(seg, i, False) for i in range(12)], 'rim': [(seg, i, True) for i in range(12)], **{f'head-{way}': [(head, way, i) for i in range(5)] for way in WAYS}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
