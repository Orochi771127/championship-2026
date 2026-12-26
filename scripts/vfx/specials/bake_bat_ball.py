"""Bakes the ball of bats of the shadow-fang imp's special (GR29, move 114) into the pixel part pack `bat-ball`.

    python scripts/vfx/specials/bake_bat_ball.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool              a shadow in the shape of a bat on the floor: spreads (3), stirs (2), runs dry (3); 8
  bat, dive         a little bat from the front and one that flies to the right (4 each: one beat of the wings)
  form              the swarm closes to a ball: wings, wings, fur, eyes (4)
  ball-<way>        the giant black ball with horns, wings all round and its grin, looking to UR, R, DR, D and U: laughs
                    (2), bares its teeth (1), mouth wide open (1); 4 each
  burst             the blow: black and magenta, hollow (7)
  wisp              black fire behind it (5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, COAL, PLUM, DUSK, MIST = rgb('0c0812', '1c1426', '2e2238', '46344e', '6a5478', '9c88a8')
WINE, PURPLE, MAGENTA, PINK, PALE, BONE, WHITE = rgb('4a1060', '7e1f9c', 'c032e2', 'ea74ff', 'ffd0ff', 'dcd0dc', 'fff8ff')
WAYS = {'UR': (36, -26), 'R': (38, 2), 'DR': (30, 18), 'D': (0, 20), 'U': (24, -50)}  # turned to the right, looks down


def wing(c, x, y, ux, uy, long, lift, tones, side=1):
    """A bat's wing from its shoulder along (ux, uy); `lift` bends it up (1) or down (-1), `side` says where its hem hangs."""
    vx, vy = -uy * side, ux * side
    at = lambda k, w: (x + (ux * k + vx * w) * long, y + (uy * k + vy * w) * long)
    top = [(0, -0.05), (0.2, -0.16 - 0.3 * lift), (0.46, -0.2 - 0.42 * lift), (0.62, -0.1 - 0.36 * lift), (1, 0.06 - 0.1 * lift)]
    hem = [(0.92, 0.24), (0.8, 0.2), (0.72, 0.44), (0.58, 0.28), (0.46, 0.5), (0.32, 0.3), (0.2, 0.44), (0.02, 0.2)]
    c.poly([at(*p) for p in top + hem], tones[0])
    inner = [(0.16, -0.04 - 0.2 * lift), (0.46, -0.06 - 0.36 * lift), (0.9, 0.1 - 0.06 * lift), (0.76, 0.12), (0.7, 0.32), (0.56, 0.18), (0.45, 0.38), (0.3, 0.2), (0.2, 0.3), (0.1, 0.14)]
    c.poly([at(*p) for p in inner], tones[1])
    c.poly([at(*p) for p in [(0.2, -0.04 - 0.2 * lift), (0.46, -0.05 - 0.34 * lift), (0.74, 0.02 - 0.16 * lift), (0.5, 0.1 - 0.12 * lift), (0.26, 0.1)]], tones[2])
    for k, w in ((0.72, 0.4), (0.46, 0.46)):
        near_line(c, *at(0.46, -0.16 - 0.4 * lift), *at(k, w), long * 0.026 + 0.35, tones[0])


def little(c, x, y, long, lift, look=0):
    for s in (1, -1):
        a = -0.12 - 0.5 * lift
        wing(c, x + s * long * 0.1, y, s * math.cos(a), math.sin(a), long, lift * 0.6, (NIGHT, PURPLE, MAGENTA), s)
    r = long * 0.24
    for s in (-1, 1):
        c.poly([(x + s * r * 0.95, y - r * 0.4), (x + s * r * 0.8, y - r * 2), (x + s * r * 0.05, y - r * 0.8)], NIGHT)
    c.dot(x, y, r * 1.4, lambda X, Y: np.hypot(X - x, (Y - y) * 0.86) < r * 1.1, NIGHT)
    c.dot(x, y, r * 1.4, lambda X, Y: np.hypot(X - x + r * 0.2, (Y - y + r * 0.3) * 0.9) < r * 0.8, PLUM)
    for s in (-1, 1):
        ex, ey = x + s * r * 0.42 + look * r * 0.3, y - r * 0.1
        c.poly([(ex - s * r * 0.3, ey - r * 0.02), (ex + s * r * 0.4, ey - r * 0.42), (ex + s * r * 0.2, ey + r * 0.34)], PALE)
    c.poly([(x - r * 0.35 + look * 2, y + r * 0.45), (x + r * 0.35 + look * 2, y + r * 0.45), (x + r * 0.2 + look * 2, y + r * 0.95), (x + look * 2, y + r * 0.55), (x - r * 0.2 + look * 2, y + r * 0.95)], WHITE)


def bat(i):
    c = Canvas()
    little(c, OX, OY + (2, 0, -3, -1)[i], 32, (1, 0.2, -0.9, -0.1)[i])
    c.ink(INK)
    return c


def dive(i):
    """It flies to the right: the far wing behind, the body long, the near wing over it."""
    c = Canvas()
    lift = (1, 0.3, -0.8, 0)[i]
    x, y = OX, OY + (2, 0, -3, -1)[i]
    wing(c, x + 2, y - 2, -0.25, -0.97 if lift > -0.3 else 0.9, 28, lift * 0.3, (NIGHT, WINE, PURPLE), -1 if lift > -0.3 else 1)
    tongue(c, x + 6, y + 1, math.pi + 0.12, 26, 6, 0, (NIGHT, COAL, PLUM))
    c.dot(x + 8, y, 9, lambda X, Y: np.hypot(X - x - 8, (Y - y) * 1.1) < 7.4, NIGHT)
    c.dot(x + 8, y, 9, lambda X, Y: np.hypot(X - x - 7, (Y - y + 2) * 1.2) < 5.4, PLUM)
    c.poly([(x + 3, y - 4), (x + 3, y - 15), (x + 9, y - 6)], NIGHT)
    c.poly([(x + 8, y - 5), (x + 11, y - 14), (x + 13, y - 4)], COAL)
    c.poly([(x + 9, y - 1), (x + 15, y - 4), (x + 13, y + 2)], PALE)
    c.poly([(x + 8, y + 4), (x + 15, y + 3), (x + 12, y + 8)], WHITE)
    wing(c, x - 1, y, -0.42, -0.9 if lift > -0.3 else 0.9, 37, lift * 0.3, (NIGHT, PURPLE, MAGENTA), -1 if lift > -0.3 else 1)
    c.ink(INK)
    return c


def crowd(c, r, i, n, long, seed, tones):
    """Wings that stick out of the ball all round and beat, each with its own outline."""
    rng = random.Random(seed)
    for k in sorted(range(n), key=lambda k: (k * 7) % n):
        a = k / n * math.tau + rng.uniform(-0.12, 0.12) + 0.05 * math.sin(i * math.pi / 2 + k)
        beat = math.sin(i * math.pi / 2 + k * 2.1)
        size = long * rng.uniform(0.85, 1.12)
        side = 1 if math.cos(a) > 0 else -1  # the hems hang down
        w = Canvas()
        wing(w, OX + math.cos(a) * r * 0.8, OY + math.sin(a) * r * 0.8, math.cos(a - side * 0.22 * beat), math.sin(a - side * 0.22 * beat), size, 0.25 + 0.4 * beat, tones, side)
        w.ink(INK)
        c.put(w.on, NIGHT)
        c.rgb[w.on] = w.rgb[w.on]


def fur(c, r, seed):
    """The black body: a ball of shaggy tufts that hang over each other, light on the upper left."""
    rng = random.Random(seed)
    c.put(np.hypot(XX - OX, YY - OY) < r * 0.94, NIGHT)
    tufts = []
    for k in range(150):
        d, a = math.sqrt((k + 0.5) / 150), k * 2.39996
        x, y = d * math.cos(a), d * math.sin(a)
        tufts.append((x + rng.uniform(-0.03, 0.03), y + rng.uniform(-0.03, 0.03), rng.uniform(0.85, 1.2)))
    for x, y, big in sorted(tufts, key=lambda q: -q[1]):
        z = math.sqrt(max(0, 1 - x * x - y * y))
        light = -0.6 * x - 0.68 * y + 0.42 * z
        tones = (INK, NIGHT) if light < -0.05 else (INK, NIGHT, COAL) if light < 0.36 else (NIGHT, COAL, PLUM) if light < 0.78 else (NIGHT, PLUM, DUSK)
        if x * 0.6 + y * 0.8 > 0.74:
            tones = (NIGHT, WINE, PURPLE)
        a = math.atan2(y + 0.55, x * 0.9 + 0.12) + rng.uniform(-0.2, 0.2)
        tongue(c, OX + x * r * 0.9, OY + y * r * 0.9 - r * 0.06, a, r * 0.27 * big, r * 0.085, 4, tones)


def horn(c, x, y, a, long, wide, bend):
    pts = []
    for k in range(13):
        pts.append((x, y, a, wide * (1 - (k / 12) ** 1.4)))
        a += bend / 12
        x, y = x + math.cos(a) * long / 12, y + math.sin(a) * long / 12
    for share, off, tone in ((1, 0, WINE), (0.82, -0.12, PURPLE), (0.56, -0.3, MAGENTA), (0.24, -0.5, PINK)):
        l, r = [], []
        for px, py, b, w in pts:
            mx, my = -math.sin(b), math.cos(b)
            s = -1 if mx * -0.6 + my * -0.8 < 0 else 1
            l.append((px + mx * w * (-off * s - share), py + my * w * (-off * s - share)))
            r.append((px + mx * w * (-off * s + share), py + my * w * (-off * s + share)))
        c.poly(l + r[::-1], tone)


def face(c, r, way, i):
    yaw, down = (math.radians(v) for v in WAYS[way])
    sy, cy, sd, cd = math.sin(yaw), math.cos(yaw), math.sin(down), math.cos(down)
    nx, ny = (XX - OX) / r, (YY - OY) / r
    nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1))
    u = nx * cy - nz * sy
    v = -nx * sy * sd + ny * cd - nz * cy * sd
    w = nx * sy * cd + ny * sd + nz * cy * cd
    seen = (nx * nx + ny * ny < 0.985) & (w > 0.02)
    m = np.abs(u)
    # Eyes: burning wedges under an angry brow.
    brow = -0.17 - (m - 0.1) * 0.62
    for grow, tone in ((0.085, INK), (0.045, PURPLE), (0.012, MAGENTA), (-0.03, PINK), (-0.075, PALE)):
        eye = (np.hypot((m - 0.39) / (0.29 + grow), (v + 0.17) / (0.22 + grow)) < 1) & (v > brow - grow * 0.9)
        c.put(seen & eye, tone)
    c.put(seen & (np.hypot((m - 0.36) / 0.052, (v + 0.12) / 0.15) < 1) & (v > brow + 0.03), INK)
    # The grin from ear to ear, points for teeth.
    open_ = (0.3, 0.4, 0.34, 0.66)[i]
    wide = (0.8, 0.8, 0.84, 0.74)[i]
    q = np.clip(1 - (u / wide) ** 2, 0, 1)
    up = 0.2 - 0.42 * (u / wide) ** 2 - 0.05 * (i == 3)
    low = up + open_ * q ** 0.8
    inside = seen & (m < wide)
    c.put(inside & (v > up - 0.055) & (v < low + 0.055), INK)
    gap = inside & (v > up) & (v < low)
    c.put(gap, WINE)
    mid = (v - up) / np.maximum(low - up, 0.01)
    c.put(gap & (np.abs(mid - 0.5) < 0.32), PURPLE)
    c.put(gap & (np.abs(mid - 0.52) < 0.18), MAGENTA)
    if i == 3:
        c.put(gap & (np.abs(mid - 0.6) < 0.1) & (m < 0.4), PINK)
    saw = np.abs((u * 6.5 + 0.5) % 1 - 0.5) * 2  # 0 at a point, 1 between two
    fang = 1 + 0.7 * ((np.abs(m - 0.385) < 0.08))
    tall = (0.46 if i == 2 else 0.4 if i < 2 else 0.27) * q ** 0.4
    c.put(gap & (mid < tall * fang * (1 - saw)), BONE)
    c.put(gap & (mid < tall * fang * (0.86 - saw)) & ((u * 6.5 + 0.5) % 1 < 0.6), WHITE)
    saw = 1 - saw
    c.put(gap & (1 - mid < tall * 0.9 * (1 - saw)), BONE)


def ball(way, i):
    c = Canvas()
    crowd(c, 84, i, 9, 74, 3, (NIGHT, WINE, PURPLE))
    crowd(c, 82, i + 1, 8, 58, 8, (COAL, PURPLE, MAGENTA))
    yaw, down = WAYS[way]
    if way != 'U':
        shift = math.sin(math.radians(yaw)) * 44
        high = -74 + abs(down) * 0.25 + (14 if way == 'D' else 0)
        horn(c, OX + shift * 0.8 - 38, OY + high + 8, -math.pi / 2 - 0.5, 72, 16, -0.6)
        horn(c, OX + shift * 0.8 + 34 - yaw * 0.16, OY + high + 6, -math.pi / 2 + 0.45, 72, 16, 0.6 if way == 'D' else -0.5)
    fur(c, 84, 4)
    if way == 'U':
        for s in (-1, 1):
            horn(c, OX + 14 + s * 34, OY - 48, -math.pi / 2 + s * 0.4, 66, 15, s * 0.6)
    face(c, 84, way, i)
    c.ink(INK)
    return c


def form(i):
    c = Canvas()
    r = (26, 48, 66, 80)[i]
    crowd(c, r, i, 9, (46, 60, 68, 72)[i], 3, (NIGHT, WINE, PURPLE))
    crowd(c, r * 0.9, i + 1, 8, (36, 46, 54, 56)[i], 8, (COAL, PURPLE, MAGENTA))
    if i > 1:
        fur(c, r, 4)
        crowd(c, r * (0.5 if i == 2 else 0.85), i, (6, 5)[i - 2], 46, 12, (COAL, PURPLE, MAGENTA))
    else:
        c.put(np.hypot(XX - OX, YY - OY) < r * 0.8, NIGHT)
        crowd(c, r * 0.45, i + 1, 5, 40, 5, (COAL, PURPLE, MAGENTA))
    if i == 3:
        for s in (-1, 1):
            c.poly([(OX + 14 + s * 10, OY - 8), (OX + 14 + s * 46, OY - 32), (OX + 14 + s * 34, OY + 2)], MAGENTA)
            c.poly([(OX + 14 + s * 16, OY - 9), (OX + 14 + s * 41, OY - 26), (OX + 14 + s * 32, OY - 2)], PALE)
    c.ink(INK)
    return c


def pool(i):
    c = Canvas()
    grow, gone = (0.42, 0.76, 1, 1.02, 0.99, 1, 1, 1)[i], (0, 0, 0, 0, 0, 0.28, 0.56, 0.8)[i]
    s = Canvas()
    for side in (-1, 1):
        a = 0.1 + 0.05 * (i % 2)
        wing(s, OX + side * 16 * grow, OY - 18 * grow, side * math.cos(a), -math.sin(a), 150 * grow, 0.32 + 0.1 * (i % 2), (NIGHT, NIGHT, NIGHT), side)
    s.put(np.hypot((XX - OX) / 32, (YY - OY) / 46) < grow, NIGHT)
    for side in (-1, 1):
        s.poly([(OX + side * 28 * grow, OY - 22 * grow), (OX + side * 24 * grow, OY - 78 * grow), (OX, OY - 34 * grow)], NIGHT)
    # Laid on the floor: half as high.
    rows = np.clip(((YY - OY) / 0.5 + OY).astype(int), 0, YY.shape[0] - 1)
    flat = s.on[rows, (XX).astype(int)] & (np.abs(YY - OY) < 100)
    near = lambda m, n: np.roll(m, n, 0) & np.roll(m, -n, 0) & np.roll(m, n * 2, 1) & np.roll(m, -n * 2, 1)
    c.put(flat, PURPLE)
    c.put(near(flat, 2), NIGHT)
    c.put(near(flat, 7) & (np.sin(XX * 0.16 + i) * np.cos(YY * 0.3 - i * 0.7) > 0.45), COAL)
    if gone:
        c.on &= shards(gone, 20, 2)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(3)
    r = (44, 72, 74, 84, 93, 100, 106)[i]
    for k in range(24):
        a = k / 24 * math.tau + rng.uniform(-0.12, 0.12)
        start = r * (0.2 if i < 2 else 0.56 + 0.06 * i)
        tones = (NIGHT, COAL, PLUM) if k % 2 else (WINE, MAGENTA, PALE)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.5, 1) * (1 if i < 4 else 0.66), (15, 16, 13, 11, 8, 6, 4)[i], 12 * (1 if k % 4 < 2 else -1), tones)
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        d = np.hypot(XX - OX, (YY - OY) / 0.9) / r / (1 + 0.16 * np.abs(np.sin(5 * a)))
        for share, tone in ((0.76, PURPLE), (0.6, MAGENTA), (0.44, PINK), (0.28, WHITE)):
            c.put(d < share, tone)
    c.ink(INK)
    return c


def wisp(i):
    c = Canvas()
    for k, a in enumerate((-1.9, -1.25, -1.57)):
        tongue(c, OX + (k - 1) * 5, OY + 12, a, (20, 30, 34, 28, 18)[i] * (1 if k == 2 else 0.7), (9, 11, 10, 7, 4)[i], (6, -6, 8, -8, 6)[i], (NIGHT, WINE, MAGENTA) if k == 2 else (NIGHT, COAL, PURPLE))
    c.ink(INK)
    return c


def main():
    clips = {name: [(maker, i) for i in range(n)] for name, maker, n in (('pool', pool, 8), ('bat', bat, 4), ('dive', dive, 4), ('form', form, 4), ('burst', burst, 7), ('wisp', wisp, 5))}
    bake('bat-ball', clips | {f'ball-{way}': [(ball, way, i) for i in range(4)] for way in WAYS})


if __name__ == '__main__':
    main()
