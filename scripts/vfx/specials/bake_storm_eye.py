"""Bakes the ring of water and its serpent of the sea serpent's special (AW38, move 411) into the pixel part pack `storm-eye`.

    python scripts/vfx/specials/bake_storm_eye.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool          the floor in the eye of the storm: spreads (2), turns (4), runs off (2); 8
  back, front   the wall of water round the foe, high behind it and low before it, the pivot is 80 above the floor: rises
                (3), turns (4), closes (2); 9 each
  fin           a spiky fin that swims in the wall, the pivot is its foot: from the side (2), as it turns (1), to water (1); 4
  serpent       the spout with the head of a serpent, the pivot is 130 above the floor: shoots up (2), roars (3), to water (3); 8
  burst         the blow: a crown of water with spines, hollow (7)
  drop, foam    what flies (4 and 4)
"""
import math
import random

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, DEEP, BLUE, AZURE, CYAN, PALE, WHITE = rgb('07182c', '0b2a52', '0f4688', '146cc6', '1c9eea', '3adcf4', 'aef4fa', 'ffffff')
BRONZE, OCHRE, GOLD, SUN = rgb('704c1c', 'b8822e', 'eeb850', 'fde6a0')
WINE, ROSE, BONE, IVORY = rgb('3c1034', '9c3464', 'd8ccb4', 'fffaea')
WATER = ((1, DEEP), (0.86, BLUE), (0.66, AZURE), (0.44, CYAN), (0.24, PALE), (0.1, WHITE))


def light(mask, round_):
    d = distance_transform_edt(mask)
    z = gaussian_filter(np.sqrt(np.maximum(round_ ** 2 - np.clip(round_ - d, 0, None) ** 2, 0)), 1.5)
    gy, gx = np.gradient(z)
    return (0.5 * gx + 0.68 * gy + 0.54) / np.sqrt(1 + gx * gx + gy * gy)


def puff(c, mask, tones, round_=24, cuts=(0.12, 0.38, 0.62, 0.84, 0.96)):
    lum = light(mask, round_)
    c.put(mask, tones[0])
    for cut, tone in zip(cuts, tones[1:]):
        c.put(mask & (lum > cut), tone)


def solid(c, points, tones, round_=16):
    """One rounded body with its dark line."""
    s = Canvas()
    s.poly(points, WHITE)
    mask = s.on.copy()
    s.ink(INK)
    c.put(s.on, INK)
    puff(c, mask, tones, round_)
    return mask


def flames(c, rows, tones=WATER):
    for share, tone in tones:
        for x, y, a, long, wide, curl in rows:
            tongue(c, x, y, a, long * (0.5 + 0.5 * share), wide * share, curl * (0.5 + 0.5 * share), (tone,))


def pool(i):
    c = Canvas()
    r = (70, 118, 150, 150, 150, 150, 146, 120)[i]
    flat, turn = 0.34, i * math.pi / 6
    a, d = np.arctan2((YY - OY) / flat, XX - OX), np.hypot(XX - OX, (YY - OY) / flat) / r
    on = d < 1 + 0.03 * np.sin(a * 11 + turn * 3)
    arm = np.sin(a * 3 - turn * 3 + 7 * np.sqrt(d))
    c.put(on, BLUE)
    c.put(on & (d < 0.8), DEEP)
    c.put(on & (arm > 0.3) & (d > 0.3), BLUE)
    c.put(on & (arm > 0.72) & (d > 0.36), AZURE)
    c.put(on & (arm > 0.93) & (d > 0.4), PALE)
    c.put(on & (d < 0.42), NIGHT)  # the eye itself lies still
    c.put(on & (np.abs(d - 0.43) < 0.03), CYAN)
    c.put(on & (np.abs(d - 0.24) < 0.016), DEEP)
    c.put(on & (d > 0.93), CYAN)
    c.put(on & (d > 0.965), WHITE)
    if i > 5:
        c.on &= shards((i - 5) * 0.34, 26, 3)
    c.ink(INK)
    return c


RISE = (0.3, 0.68, 1, 1, 1, 1, 1, 1.16, 1.36)
CLOSE = (1.12, 1.04, 1, 1, 1, 1, 1, 0.8, 0.58)


def wall(i, front):
    c = Canvas()
    rx, ry = 156 * CLOSE[i], 50 * CLOSE[i]
    turn = i * math.pi / 2  # after four pictures every wave stands where the next one stood
    x, y = XX - OX, YY - OY - 80
    s = np.sqrt(np.clip(1 - (x / rx) ** 2, 0, 1))
    a = np.arctan2(s if front else -s, np.clip(x / rx, -1, 1))
    base = (ry if front else -ry) * s
    high = ((96 - 60 * s) if front else (96 + 58 * s)) * RISE[i]
    if front and i > 6:
        high = np.minimum(high, 96 - 58 * s + 10)
    p = a * 18 / math.tau - turn / math.tau
    tooth = p - np.floor(p)
    crest = np.where(tooth < 0.72, tooth / 0.72, (1 - tooth) / 0.28)  # waves that lean the way they run
    scale = 0.42 if front else 1.0
    top = base - high - (crest ** 1.5 * 24 - 9) * scale * (0.6 + 0.4 * s) * min(1, 0.4 + RISE[i] * 0.6)
    low = base + (5 if front else 3) + 2.5 * np.sin(a * 23 + turn)
    on = (np.abs(x) < rx - 0.5) & (y > top) & (y < low)
    v = np.clip((low - y) / np.maximum(low - top, 1), 0, 1)
    c.put(on, DEEP if not front else BLUE)
    # Bands of water that climb as they run round.
    q = a * 9 + v * (4.7 if not front else 2.2)
    stripe = np.sin(q - turn) + 0.5 * np.sin(q * 2.3 + 1 - turn * 2) + 0.25 * np.sin(q * 5.1 + v * 3 - turn * 3)
    c.put(on & (v < 0.25) & (stripe < -0.2), NIGHT if not front else DEEP)
    c.put(on & (stripe + v * 0.9 > 0.35), BLUE if not front else AZURE)
    c.put(on & (stripe + v * 0.9 > 0.95), AZURE)
    c.put(on & (stripe + v * 0.7 > 1.5), CYAN)
    c.put(on & (stripe + v * 0.4 > 1.72), PALE)
    edge = np.abs(x) / rx
    c.put(on & (edge > 0.93) & (x < 0), CYAN)  # it bends away at both sides
    c.put(on & (edge > 0.965) & (x > 0), NIGHT)
    # The crest: light, then foam.
    down = y - top
    c.put(on & (down < 15 * scale + 4 * np.sin(p * 9)), CYAN)
    c.put(on & (down < 10 * scale + 3 * np.sin(p * 9)), PALE)
    c.put(on & (down < 6 * scale + 2 * np.sin(p * 9)), WHITE)
    c.put(on & (low - y < 5), PALE)
    c.put(on & (low - y < 3), WHITE)
    c.ink(INK)
    # Drops that the crests throw off.
    rng = random.Random(3)
    if not front:
        for k in range(12):
            b = -math.pi + (k * 0.618 % 1) * math.pi
            up = ((k * 0.37 + i * 0.25) % 1)
            px, py = OX + math.cos(b) * rx * 1.0, OY + 80 + math.sin(b) * ry - (96 + 58 * abs(math.sin(b))) * RISE[i] - 18 - up * 26
            r = 4.4 * (1 - up) + 1
            if py > 12:
                disc(c, px, py, r + 1.4, ((1, INK),))
                disc(c, px, py, r, ((1, CYAN), (0.6, WHITE)))
    return c


def fin(i):
    """A sail of spines with skin between them, foam at its foot."""
    c = Canvas()
    wide = (1, 1, 0.42, 1)[i]
    wag = (0, 0.1, 0.04, 0)[i]
    root = [(-34 * wide + 17 * wide * k, 0) for k in range(5)]
    tips = []
    for k, long in enumerate((44, 78, 92, 74, 46)):
        b = -math.pi / 2 - 0.62 + 0.09 * k + wag * (4 - k) * 0.4
        tips.append((root[k][0] + math.cos(b) * long * (0.5 + 0.5 * wide), math.sin(b) * long))
    at = lambda p: (OX + p[0], OY + p[1])
    edge = [root[0], tips[0]]
    for k in range(4):  # the skin hangs in between
        mx, my = (tips[k][0] + tips[k + 1][0]) / 2, (tips[k][1] + tips[k + 1][1]) / 2
        edge += [(mx + 9 * wide, my + 20), tips[k + 1]]
    edge += [(root[4][0] + 8 * wide, 0), (root[4][0], 12), (root[0][0], 12)]
    mask = solid(c, [at(p) for p in edge], (DEEP, BLUE, AZURE, AZURE, CYAN), 26)
    for k in range(4):  # light in each field
        r0, r1, t0, t1 = root[k], root[k + 1], tips[k], tips[k + 1]
        mid = lambda p, q, w: (p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w)
        lo, hi = mid(r0, r1, 0.4), mid(mid(t0, t1, 0.5), mid(r0, r1, 0.5), 0.3)
        s = Canvas()
        s.poly([at(mid(r0, t0, 0.3)), at(mid(r0, t0, 0.82)), at(hi), at(mid(lo, hi, 0.5))], WHITE)
        c.put(s.on & mask, CYAN)
        s = Canvas()
        s.poly([at(mid(r0, t0, 0.5)), at(mid(r0, t0, 0.82)), at(mid(hi, mid(r0, t0, 0.8), 0.4))], WHITE)
        c.put(s.on & mask, PALE)
    for r, off, tone in ((4.2, 0, INK), (2.6, 0, OCHRE), (1.7, -0.7, GOLD), (0.8, -1.2, SUN)):
        for p, q in zip(root, tips):
            for w in range(8):
                p0, p1 = (p[0] + (q[0] - p[0]) * w / 8, p[1] + (q[1] - p[1]) * w / 8), (p[0] + (q[0] - p[0]) * (w + 1) / 8, p[1] + (q[1] - p[1]) * (w + 1) / 8)
                near_line(c, *at((p0[0] + off, p0[1] + off)), *at((p1[0] + off, p1[1] + off)), r * (1.15 - 0.09 * w), tone)
    rows = [(OX + u * 44 * (0.4 + 0.6 * wide), OY + 16, -math.pi / 2 + u * 1.1, 26 - 6 * abs(u) + 3 * ((k + i) % 2), 9, 7 * u) for k, u in enumerate((-1, -0.66, -0.33, 0, 0.33, 0.66, 1))]
    flames(c, rows)
    if i == 3:
        c.on &= shards(0.42, 20, 6)
    c.ink(INK)
    return c


FOOT = OY + 130


def column(c, i, tall, fat):
    """A twisted column of water, wide at its foot."""
    x, v = XX - OX, (FOOT - YY) / tall
    q = np.clip(v, 0, 1)
    sway = 9 * np.sin(q * 5 + i * 1.6) * q
    half = (44 * fat + 46 * np.exp(-q * 9) - 8 * q) + 4 * np.sin(q * 26 - i * 2.1)
    u = (x - sway) / half
    on = (np.abs(u) < 1) & (v > 0) & (v < 1)
    c.put(on, DEEP)
    ang = np.arcsin(np.clip(u, -1, 1))
    band = np.sin(ang * 2 + q * 17 - i * 2.1) + 0.4 * np.sin(ang * 5 - q * 9 + i * 2.1)
    lum = band * 0.5 - u * 0.55
    for cut, tone in ((-0.35, BLUE), (0.1, AZURE), (0.5, CYAN), (0.82, PALE), (1.0, WHITE)):
        c.put(on & (lum > cut), tone)
    c.put(on & (u > 0.86), NIGHT)
    rows = []
    for k in range(13):  # the splash round its foot
        w = (k / 12 - 0.5) * 2
        rows.append((OX + w * 104 * (0.5 + 0.5 * fat), FOOT + 4 - 7 * w * w, -math.pi / 2 + w * 0.95, (54 - 16 * abs(w)) * (0.86 + 0.2 * ((k + i) % 2)), 13, 18 * w))
    flames(c, rows)
    c.ink(INK)


def dragon(c, cx, cy, k, i, open_):
    """Its head from the front, of water, with golden antlers and the spread fins of its master."""
    at = lambda x, y: (cx + x * k, cy + y * k)
    pts = lambda rows: [at(*p) for p in rows]
    flutter = 0.05 * math.sin(i * 2.1)
    # Fins fanned out on both sides.
    for s in (-1, 1):
        spines = [(math.radians(d) + flutter * s, long) for d, long in ((-62, 92), (-36, 104), (-10, 100), (16, 86), (42, 66))]
        ends = [(s * (26 + math.cos(b) * long), -4 + math.sin(b) * long) for b, long in spines]
        rim = [(s * 18, -30), ends[0]]
        for p, q in zip(ends, ends[1:]):
            rim += [((p[0] + q[0]) / 2 * 0.76 + s * 6, (p[1] + q[1]) / 2 * 0.8), q]
        rim += [(s * 20, 34)]
        mask = solid(c, pts(rim), (DEEP, BLUE, BLUE, AZURE, AZURE), 20)
        for p, q in zip(ends, ends[1:]):
            t = Canvas()
            t.poly(pts([(p[0] * 0.5 + s * 12, p[1] * 0.5), (p[0] * 0.86 + s * 3, p[1] * 0.86), ((p[0] + q[0]) * 0.36 + s * 7, (p[1] + q[1]) * 0.38)]), WHITE)
            c.put(t.on & mask, CYAN)
        for r, tone in ((4.4, INK), (2.8, OCHRE), (1.5, SUN)):
            for ex, ey in ends:
                near_line(c, *at(s * 24, -4), *at(ex * 0.985, ey * 0.985), r * k, tone)
    # Antlers.
    rows = []
    for s in (-1, 1):
        x, y, b = s * 19, -46, -math.pi / 2 + s * 0.42
        for n in range(5):
            q = x + math.cos(b) * 15, y + math.sin(b) * 15
            rows.append((x, y, *q, 7 - 1.05 * n))
            if n in (1, 2, 3):
                e = b + s * (0.95 if n != 2 else -0.9)
                rows.append((*q, q[0] + math.cos(e) * (22 - 3 * n), q[1] + math.sin(e) * (22 - 3 * n), 4.6 - 0.6 * n))
            x, y = q
            b -= s * 0.1
    for more, off, share, tone in ((2.4, 0, 1, INK), (0, 0, 1, OCHRE), (0, 0.2, 0.74, GOLD), (0, 0.42, 0.34, SUN)):
        for x0, y0, x1, y1, r in rows:
            near_line(c, *at(x0 - off * r, y0 - off * r), *at(x1 - off * r, y1 - off * r), r * share * k + more, tone)
    o = open_
    # Lower jaw, throat, teeth.
    solid(c, pts([(-34, 14), (-37, 30 + o * 0.6), (-27, 44 + o), (-11, 54 + o), (11, 54 + o), (27, 44 + o), (37, 30 + o * 0.6), (34, 14)]), (DEEP, BLUE, AZURE, CYAN, PALE), 13)
    c.poly(pts([(-27, 16), (-29, 30 + o * 0.6), (-20, 40 + o), (0, 45 + o), (20, 40 + o), (29, 30 + o * 0.6), (27, 16)]), INK)
    c.poly(pts([(-24, 18), (-26, 30 + o * 0.6), (-17, 37 + o), (0, 42 + o), (17, 37 + o), (26, 30 + o * 0.6), (24, 18)]), WINE)
    if o > 8:
        c.poly(pts([(-12, 26 + o * 0.6), (0, 21 + o * 0.6), (12, 26 + o * 0.6), (14, 38 + o), (0, 41 + o), (-14, 38 + o)]), ROSE)
    for x, h in ((-20, 15), (-10, 9), (10, 9), (20, 15)):
        y = 40 + o - abs(x) * 0.12
        c.poly(pts([(x - 5, y + 2), (x, y - h - 2), (x + 5, y + 2)]), INK)
        c.poly(pts([(x - 3.4, y + 1), (x, y - h), (x + 3.4, y + 1)]), IVORY)
    # Skull: brow, cheeks, a muzzle with two nostrils.
    solid(c, pts([(-15, -56), (-33, -46), (-43, -26), (-44, -4), (-36, 12), (-31, 27), (-17, 33), (0, 30), (17, 33), (31, 27), (36, 12), (44, -4), (43, -26), (33, -46), (15, -56), (0, -51)]), (NIGHT, DEEP, BLUE, AZURE, CYAN, PALE), 30)
    solid(c, pts([(-9, -40), (-15, -12), (-26, 8), (-25, 22), (-13, 27), (0, 23), (13, 27), (25, 22), (26, 8), (15, -12), (9, -40), (0, -46)]), (BLUE, AZURE, CYAN, CYAN, PALE, WHITE), 15)
    for s in (-1, 1):
        c.poly(pts([(s * 7, 9), (s * 17, 6), (s * 15, 14), (s * 9, 15)]), INK)
        for x, h in ((21, 21), (11, 10)):  # upper fangs
            c.poly(pts([(s * x - 6, 25), (s * x, 27 + h + 3), (s * x + 6, 25)]), INK)
            c.poly(pts([(s * x - 4, 26), (s * x, 27 + h), (s * x + 4, 26)]), IVORY)
        # Eyes of light under a golden brow.
        c.poly(pts([(s * 11, -8), (s * 19, -24), (s * 41, -30), (s * 36, -11), (s * 22, -3)]), INK)
        c.poly(pts([(s * 15, -9), (s * 21, -20), (s * 37, -25), (s * 33, -12), (s * 22, -6)]), CYAN)
        c.poly(pts([(s * 19, -11), (s * 23, -17), (s * 33, -21), (s * 30, -13), (s * 23, -9)]), WHITE)
        for r, off, tone in ((5.4, 0, INK), (3.8, 0, OCHRE), (2.4, -1, SUN)):
            near_line(c, *at(s * 9, -17 + off), *at(s * 27, -34 + off), r * k, tone)
            near_line(c, *at(s * 27, -34 + off), *at(s * 46, -37 + off), r * k * 0.8, tone)
        last = None  # whiskers of water
        for more, tone in ((1.8, INK), (0, PALE)):
            last = None
            for n in range(15):
                t = n / 14
                q = at(s * (24 + 62 * t), 20 + 44 * t + 9 * math.sin(t * 6 + i * 1.5 + s))
                if last:
                    near_line(c, *last, *q, 3 * k * (1 - 0.72 * t) + more, tone)
                last = q


def serpent(i):
    c = Canvas()
    if i == 0:
        column(c, i, 150, 1)
        flames(c, [(OX + u * 34, FOOT - 128 + 10 * abs(u), -math.pi / 2 + u * 0.7, 72 - 20 * abs(u), 19, 16 * u) for u in (-1, -0.5, 0.5, 1, 0)])
        c.ink(INK)
        return c
    tall = (0, 196, 208, 204, 206, 200, 190, 176)[i]
    column(c, i, tall, (0, 1.05, 1, 1, 1, 0.84, 0.7, 0.5)[i])
    dragon(c, OX + (0, 0, 2, -2, 0, 0, 0, 0)[i], FOOT - tall - 6, (0, 0.84, 1.05, 1.08, 1.05, 1, 1, 1)[i], i, (0, 4, 24, 30, 26, 22, 22, 22)[i])
    if i > 4:
        c.on &= shards((i - 4) * 0.26, 28, 6)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(41)
    r = (34, 60, 80, 94, 104, 112, 118)[i]
    thin = (1, 1, 0.92, 0.76, 0.58, 0.4, 0.24)[i]
    a, d = np.arctan2((YY - OY) / 0.86, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.86)
    rows, spines = [], []
    for k in range(14):  # they all lean the same way: the storm still turns
        b = k / 14 * math.tau + rng.uniform(-0.08, 0.08)
        start = r * (0.14 if i < 2 else 0.6 + 0.05 * i)
        rows.append((OX + math.cos(b) * start, OY + math.sin(b) * start * 0.86, b, r * rng.uniform(0.5, 0.86) * thin, 21 * thin, 30 * thin))
    for share, tone in ((1, BLUE), (0.86, AZURE), (0.62, CYAN), (0.4, PALE), (0.2, WHITE)):
        flames(c, rows, ((share, tone),))
        if i < 2:
            disc(c, OX, OY, r * 0.82 * share ** 0.5, ((1, tone),), 0.86)
        else:
            inner = r * (0.54 + 0.06 * i) + 5 * np.sin(a * 7 - i)
            c.put((d > inner + 6 * (1 - share) * thin) & (d < inner + 23 * thin * share), tone)
    c.ink(INK)
    for k in range(7):  # golden spines that break off
        b = (k + 0.5) / 7 * math.tau + rng.uniform(-0.2, 0.2)
        far, long = r * (1.12 + 0.05 * i), 34 * (0.4 + 0.6 * thin)
        x, y, e = OX + math.cos(b) * far, OY + math.sin(b) * far * 0.86, b + 0.4 + 0.25 * i
        for w, tone in ((5.6, INK), (3.8, OCHRE), (1.8, SUN)):
            for n in range(6):
                near_line(c, x + math.cos(e) * long * n / 6, y + math.sin(e) * long * n / 6, x + math.cos(e) * long * (n + 1) / 6, y + math.sin(e) * long * (n + 1) / 6, w * (1 - n / 7) * (0.5 + 0.5 * thin), tone)
    if i > 4:
        c.on &= shards((i - 4) * 0.26, 20, 7)
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2, (22, 19, 15, 10)[i], (6.6, 5.6, 4.6, 3.4)[i], (3, -3, 2, 0)[i], (BLUE, CYAN, WHITE))
    c.ink(INK)
    return c


def foam(i):
    c = Canvas()
    for x, y, r in ((-10, 2, 8), (0, -5, 10), (11, 1, 7), (3, 6, 7)):
        q, away = r * (0.8, 1, 0.8, 0.46)[i], 1 + 0.25 * i
        disc(c, OX + x * away, OY + y * away, q, ((1, AZURE), (0.84, PALE)))
        disc(c, OX + x * away - 1, OY + y * away - 2, q * 0.6, ((1, WHITE),))
    c.ink(INK)
    return c


def main():
    counts = {'pool': (pool, 8), 'fin': (fin, 4), 'serpent': (serpent, 8), 'burst': (burst, 7), 'drop': (drop, 4), 'foam': (foam, 4)}
    bake('storm-eye', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'back': [(wall, i, False) for i in range(9)], 'front': [(wall, i, True) for i in range(9)]})


if __name__ == '__main__':
    main()
