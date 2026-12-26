"""Bakes the swamp and the giant tail of the swamp-fang lizard's special (GR10, move 82) into the pixel part pack `swamp-tail`.

    python scripts/vfx/specials/bake_swamp_tail.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  swamp             the pool under the foe with lily pads: spreads (4), ripples (3), sinks away (4); 11
  fin               one fin of a back that glides through it: comes up (2), glides (3); 5
  tail              a tail as tall as a house, the pivot is 110 above the floor under the foe, its root is on the right:
                    breaks out blade first (4), sways over the foe (3), swings back (1), comes over (1), lies as an arch over
                    the foe with its blade in the ground (2), to pieces (4); 15
  cut               the stroke of the blade, thin after two pictures (6)
  splash            mud and water thrown up, hollow (7)
  mud, scale        what flies (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NAVY, PINE, TEAL, SEA, MINT = rgb('0c1a22', '22365a', '1b5458', '2f8a80', '52b8a0', '98e0c4')
OCHRE, YELLOW, PALE, SAND, CREAM, WHITE = rgb('b8923a', 'f2d95c', 'fdf3a8', 'c9a884', 'f6e8cc', 'fffff0')
MURK, BOG, MOSS, REED, LIME = rgb('14241c', '263f2a', '44683a', '74964a', 'b6cf6e')
FOOT = OY + 110


def swamp(i):
    c, rng = Canvas(), random.Random(4)
    grow = (0.3, 0.62, 0.88, 1, 1, 1, 1, 0.92, 0.76, 0.54, 0.3)[i]
    x, y = (XX - OX) / (158 * grow), (YY - OY) / (56 * grow)
    a, d = np.arctan2(y, x), np.hypot(x, y)
    rim = 0.94 + 0.05 * np.sin(a * 5 + 1) + 0.03 * np.sin(a * 11 + i * 0.4)
    low = np.hypot(x, (YY - OY - 5) / (56 * grow))
    c.put(low < rim, MURK)
    c.put(d < rim, LIME)
    c.put(d < rim - 0.03, REED)
    c.put(d < rim - 0.07, MOSS)
    u, v = (XX - OX) / 30, (YY - OY) / 8
    waves = np.sin(u + 0.8 * np.sin(v * 0.8 + i * 1.05)) + 0.8 * np.sin(v * 1.1 - u * 0.5 + i * 1.05)
    c.put((d < rim - 0.07) & (waves > 0.75), REED)
    c.put((d < rim - 0.07) & (waves < -0.7), BOG)
    ring = np.sin(d * 15 - i * 2.1)
    c.put((d < rim - 0.08) & (ring > 0.9) & (np.sin(a * 4 + d * 9) > 0), SEA)
    c.put((d < rim - 0.08) & (ring > 0.975) & (np.sin(a * 4 + d * 9) > 0.3), MINT)
    for k in range(7):  # lily pads
        b, q, r = (0.5, 1.2, 2.3, 2.9, 3.8, 4.9, 5.7)[k], rng.uniform(0.6, 0.82), rng.uniform(10, 15) * (0.4 + 0.6 * grow)
        px, py = OX + math.cos(b) * q * 158 * grow, OY + math.sin(b) * q * 54 * grow + 1.2 * math.sin(i * 2 + k)
        for off, share, tone in ((2, 1.06, MURK), (0, 1, PINE), (-0.6, 0.84, TEAL), (-1.6, 0.44, SEA)):
            def pad(X, Y, notch=rng.uniform(0, 0.01) + k):
                h = np.arctan2((Y - py - off) / 0.46, X - px - off * 0.4)
                return (np.hypot(X - px - off * 0.4, (Y - py - off) / 0.46) < r * share) & (np.abs((h - notch + math.pi) % math.tau - math.pi) > 0.34)
            c.dot(px, py, r + 4, pad, tone)
        if k in (1, 4):  # a flower on two of them
            for m in range(5):
                tongue(c, px, py, -math.pi / 2 + (m - 2) * 0.55, 9, 2.6, 0, (OCHRE, YELLOW, PALE))
    if i > 7:
        c.on &= shards((i - 7) * 0.2, 24, 3)
    c.ink(INK)
    return c


def blade(c, x, y, a, long, wide, tones, bend=0.0):
    """One of its fins: broad, pointed, a lit half and a dark half, an eye spot in it."""
    n, left, right, mid = 12, [], [], []
    for k in range(n + 1):
        q, b = k / n, a + bend * k / n
        w = wide * (0.62 + 0.38 * math.sin(min(1, q / 0.42) * math.pi / 2)) * (1 if q < 0.42 else max(0, 1 - (q - 0.42) / 0.58) ** 0.8)
        nx, ny = -math.sin(b), math.cos(b)
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
        mid.append((x, y))
        x, y = x + math.cos(b) * long / n, y + math.sin(b) * long / n
    fat = lambda side: [(p[0] + (p[0] - m[0]) * 1.7 / wide, p[1] + (p[1] - m[1]) * 1.7 / wide) for p, m in zip(side, mid)]
    c.poly(fat(left) + fat(right)[::-1], INK)
    c.poly(left + right[::-1], tones[1])
    lit = left if math.sin(a) * 0.6 - math.cos(a) * 0.8 > 0 else right
    c.poly(lit + mid[::-1], tones[2])
    c.poly(left[:5] + right[:5][::-1], tones[0])
    for s in (-0.5, 0, 0.5):  # the colour of the back runs up into it
        p, q = mid[4], mid[7]
        near_line(c, p[0] - math.sin(a) * wide * s, p[1] + math.cos(a) * wide * s, q[0] - math.sin(a) * wide * s * 0.8, q[1] + math.cos(a) * wide * s * 0.8, wide * 0.1, tones[0])


FIN = (TEAL, YELLOW, PALE)


def fin(i):
    c = Canvas()
    high = (0.4, 0.8, 1, 1.03, 0.98)[i]
    blade(c, OX + 15, OY + 4, -math.pi / 2 - 0.62, 40 * high, 9, FIN, -0.3)
    blade(c, OX - 2, OY + 4, -math.pi / 2 - 0.4, 66 * high, 13, FIN, -0.45)
    c.on &= YY < OY + 1.5 + 1.4 * np.sin(XX * 0.35 + i * 2)
    c.ink(INK)
    for k, (dx, w, tone) in enumerate(((0, 3.2, PINE), (0, 2, SEA), (2, 0.9, WHITE))):  # the wake it draws
        for s in (-1, 1):
            near_line(c, OX + 26, OY + 3 + dx * 0.2, OX - 34 - 5 * (i % 3) + k * 6, OY + 3 + s * (5 + i % 3), w, tone)
    return c


# control points from the root to the tip, x from the foe's middle, y above the floor; how much of the tail is out of the water
POSES = (((78, 0), (80, 26), (84, 52), (88, 84), 0.27), ((78, 0), (86, 60), (96, 120), (80, 178), 0.56), ((78, 0), (112, 110), (92, 214), (12, 228), 0.86), ((78, 0), (124, 146), (78, 268), (-34, 214), 1),
         ((78, 0), (126, 150), (70, 276), (-46, 204), 1), ((78, 0), (120, 152), (76, 270), (-36, 218), 1), ((78, 0), (130, 146), (66, 266), (-52, 190), 1),
         ((78, 0), (70, 120), (150, 190), (158, 292), 1), ((78, 0), (100, 220), (-6, 300), (-150, 150), 1),
         ((78, 0), (104, 214), (-92, 236), (-122, -14), 1), ((78, 0), (108, 190), (-98, 212), (-128, -18), 1))


def tail(i):
    c = Canvas()
    p, out = POSES[min(i, 10)][:4], POSES[min(i, 10)][4]
    n, pts = 60, []
    raw = [tuple(sum(w * q[k] for w, q in zip(((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3), p)) for k in (0, 1)) for t in [k / 200 for k in range(201)]]
    run = [0]
    for q0, q1 in zip(raw, raw[1:]):
        run.append(run[-1] + math.dist(q0, q1))
    for k in range(n + 1):  # even steps along it
        j = min(199, int(np.searchsorted(run, run[-1] * k / n)))
        q0, q1 = raw[max(0, j - 2)], raw[min(200, j + 2)]
        a = math.atan2(-(q1[1] - q0[1]), q1[0] - q0[0])
        pts.append((OX + raw[j][0], FOOT - raw[j][1], a, 1 - out * (1 - k / n)))  # ..., place on the whole tail: 0 root, 1 tip
    wide = lambda t: 8 + 25 * max(0, 1 - t / 0.8) ** 0.8
    body = [q for q in pts if q[3] < 0.76]
    side = lambda q, s: (q[0] - math.sin(q[2]) * wide(q[3]) * s, q[1] + math.cos(q[2]) * wide(q[3]) * s)  # s 1: its back
    step = max(1, round(0.062 / (out / n)))
    for k in range(len(body) - 2, 0, -step):  # fins along its back
        q = body[k]
        blade(c, *side(q, 0.6), q[2] + 0.92, 26 + 30 * (1 - q[3]), 7 + 6 * (1 - q[3]), FIN, -0.5)
    if len(body) > 2:
        for lo, hi, tone, more in ((-1, 1, INK, 2), (-1, 1, PINE, 0), (-0.5, 0.86, TEAL, 0)):
            c.poly([side(q, lo - more / wide(q[3])) for q in body] + [side(q, hi + more / wide(q[3])) for q in body[::-1]], tone)
        c.poly([side(q, -1) for q in body] + [side(q, -0.5) for q in body[::-1]], SAND)
        c.poly([side(q, -0.98) for q in body] + [side(q, -0.62) for q in body[::-1]], CREAM)
        for k in range(1, len(body), 2):  # belly plates and overlapping scales
            q, w = body[k], wide(body[k][3])
            near_line(c, *side(q, -1), *side(q, -0.5), 0.8, SAND)
        for k in range(len(body) - 1, 0, -2):
            q, w = body[k], wide(body[k][3])
            for s in ((-0.2, 0.42) if k % 4 < 2 else (0.1, 0.74)):
                x, y = side(q, s)
                tongue(c, x - math.cos(q[2]) * w * 0.3, y - math.sin(q[2]) * w * 0.3, q[2], w * 0.86, w * 0.3, 0, (NAVY if (k + round(s * 10)) % 3 == 0 else PINE, TEAL if (k + round(s * 10)) % 3 == 0 else SEA, MINT))
    # The blade at its end: long, two edges, a bright cutting edge on the inner side.
    ends = [q for q in pts if q[3] >= 0.68]
    leaf = lambda t: 27 * math.sin(max(0, min(1, (t - 0.68) / 0.32)) ** 0.5 * math.pi) ** 0.9
    rib = lambda q, s, more=0: (q[0] - math.sin(q[2]) * (leaf(q[3]) + more) * s, q[1] + math.cos(q[2]) * (leaf(q[3]) + more) * s)
    for t, long, lean in ((0.72, 40, 0.62), (0.79, 34, 0.5), (0.86, 24, 0.42)):  # yellow barbs along its blunt side
        q = min(ends, key=lambda p: abs(p[3] - t))
        blade(c, *rib(q, 0.3), q[2] + lean, long, 8, FIN, -0.2)
    blade(c, *ends[0][:2], ends[0][2] - 0.6, 30, 7, (NAVY, TEAL, SEA), 0.5)
    for lo, hi, tone, more in ((-1.15, 0.7, INK, 2), (-1.15, 0.7, NAVY, 0), (-1.15, 0.12, PINE, 0), (-1.15, -0.2, TEAL, 0), (-1.15, -0.5, SEA, 0), (-1.15, -0.8, WHITE if i in (7, 8, 9) else MINT, 0)):
        c.poly([rib(q, lo, more) for q in ends] + [rib(q, hi, more) for q in ends[::-1]], tone)
    for k in range(3, len(ends) - 3, 3):
        near_line(c, *ends[k][:2], *rib(ends[k + 2], 0.55), 0.9, TEAL)
    if i > 10:
        c.on &= shards((i - 10) * 0.22, 25, 9)
    c.on &= YY < FOOT + (6 if i < 9 else 20)
    c.ink(INK)
    for k in range(9):  # the water it breaks
        u = (k / 8 - 0.5) * 2
        if i < 11:
            tongue(c, OX + 78 + u * 34, FOOT + 9 - 4 * u * u, -math.pi / 2 + u * 0.9, (32, 30, 22, 17)[min(i, 3)] * (1 - 0.4 * abs(u)) * (1 if k % 2 else 0.7), 7, 6 * u, (PINE, SEA, WHITE))
    return c


def cut(i):
    c = Canvas()
    r, wide = (92, 122, 128, 132, 135, 137)[i], (17, 22, 12, 7, 4, 2)[i]
    x, y = XX - OX - 62, YY - OY - 44  # a bow from the upper right over to the lower left
    a, d = np.arctan2(-y, -x), np.hypot(x, y * 0.92)
    off = (a - 0.55) / (0.95, 1.3, 1.36, 1.4, 1.42, 1.44)[i]
    q = np.clip(1 - off * off, 0, 1)
    gap = np.ones_like(q, bool) if i < 3 else np.sin(a * 19 + i) > -0.9 + 0.42 * (i - 3)
    for share, tone in ((1, TEAL), (0.74, YELLOW), (0.44, PALE), (0.24, WHITE)):
        c.put((np.abs(d - r + wide * 0.5 * (1 - share)) < wide * q * share) & (np.abs(off) < 1) & gap, tone)
    c.ink(PINE)
    return c


def splash(i):
    c, rng = Canvas(), random.Random(15)
    hole, rim, high = (0, 22, 54, 66, 80, 94, 106)[i], (40, 58, 72, 82, 92, 102, 110)[i], (34, 60, 76, 80, 72, 58, 42)[i]
    a, d = np.arctan2((YY - OY) / 0.86, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.86)
    crest, shade, body, drops = np.zeros_like(d), np.zeros_like(d, bool), np.zeros_like(d), []
    for k in range(14):
        b, h, w = k / 14 * math.tau + rng.uniform(-0.12, 0.12), rng.uniform(0.4, 1), rng.uniform(0.26, 0.36)
        off = (a - b + math.pi) % math.tau - math.pi
        q = np.clip(1 - np.abs(off) / w, 0, 1)
        peak = h * np.sin(q * math.pi / 2) ** 1.6 * (1 + 0.2 * math.sin(b + math.pi))
        shade = np.where(peak > crest, off > w * 0.12, shade)
        crest, body = np.maximum(crest, peak), np.maximum(body, q)
        drops.append((b, h))
    top, ragged = rim + high * crest, hole + 6 * np.sin(a * 6 + i) + 3 * np.sin(a * 14)
    on = (d < top) & (d > ragged)
    if i > 3:
        on &= body > (i - 3) * 0.21
    f = (d - ragged) / np.maximum(top - ragged, 1)
    c.put(on, REED)
    c.put(on & ((f < 0.22) | shade), MOSS)
    c.put(on & shade & (f < 0.3), BOG)
    c.put(on & shade & (f > 0.62), TEAL)
    c.put(on & ~shade & (f > 0.62), TEAL)
    c.put(on & ~shade & (f > 0.7), SEA)
    c.put(on & ~shade & (top - d < 11 - 1.3 * i) & (f > 0.4), MINT)
    c.put(on & ~shade & (top - d < 6 - 0.7 * i) & (f > 0.4), WHITE)
    c.put(on & ~shade & (np.abs(f - 0.36 - 0.07 * np.sin(a * 11)) < 0.04), LIME)
    for b, h in drops:
        r, q = (5.6, 6.8, 7, 6.4, 5.2, 4, 3)[i] * (0.6 + 0.6 * h), rim + high * h + (4, 9, 14, 20, 26, 31, 35)[i]
        x, y = OX + math.cos(b) * q, OY + math.sin(b) * q * 0.86
        for share, tone in ((1, MOSS), (0.76, REED), (0.4, LIME)):
            c.dot(x, y, r + 1, lambda X, Y: np.hypot(X - x + r * (1 - share) * 0.4, Y - y + r * (1 - share) * 0.4) < r * share, tone)
    c.ink(INK)
    return c


def mud(i):
    c = Canvas()
    tongue(c, OX, OY + 9, -math.pi / 2, (22, 18, 14, 9)[i], (7, 6, 4.6, 3)[i], (3, -3, 2, 0)[i], (BOG, MOSS, LIME) if i % 2 else (PINE, SEA, MINT))
    c.ink(INK)
    return c


def scale(i):
    c, a = Canvas(), i * 1.57 + 0.6
    blade(c, OX - math.cos(a) * 12, OY - math.sin(a) * 12, a, 25, (6.4, 4, 6.4, 3)[i], FIN)
    c.ink(INK)
    return c


def main():
    counts = {'swamp': (swamp, 11), 'fin': (fin, 5), 'tail': (tail, 15), 'cut': (cut, 6), 'splash': (splash, 7), 'mud': (mud, 4), 'scale': (scale, 4)}
    bake('swamp-tail', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
