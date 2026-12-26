"""Bakes the volcano of the earth-flame dragon's special (MA34, move 215) into the pixel part pack `small-volcano`.

    python scripts/vfx/specials/bake_small_volcano.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  crack             the floor tears open round the place, red light in the cracks (4)
  mount             a volcano of dark crags with the glowing back plates of its master on its flanks, the pivot is 90 above the
                    floor: pushes out of the ground (4), stands (3), its veins glow (3), lava runs down (3 longer and longer, 3 full),
                    it falls to pieces (5); 21
  fountain          lava out of the crater, the pivot is the crater: shoots up (2), stands (3), sinks (3); 8
  smoke             a billow of smoke (6)
  bomb              a glowing rock that turns over (4)
  burst             the blow: molten rock thrown out, hollow (7)
  pool              lava on the floor round the foe: spreads (3), glows (2), cools and breaks (4); 9
  lump, ember       small rocks and sparks (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, PITCH, COAL, SLATE, STONE, ASH = rgb('170f14', '2a2027', '40323a', '5c4a52', '7e6a70', 'a99490')
RUST, RED, ORANGE, AMBER, YOLK, WHITE = rgb('6e1f18', 'd2331a', 'fb6a1a', 'ffa62c', 'ffd84e', 'fffbe0')
BONE, SAND = rgb('ffe9b8', 'f0a45c')
FLOOR, TALL, BASE, RIM, FLAT = OY + 90, 192, 152, 35, 0.3


def cells(U, V, size, seed):
    """Crags: for each point its own number, its middle, and how far the next one is."""
    rng = np.random.default_rng(seed)
    n = 60
    px, py, luck = rng.random((n, n)), rng.random((n, n)), rng.random((n, n))
    gx, gy = np.floor(U / size).astype(int), np.floor(V / size).astype(int)
    near, nxt = np.full(U.shape, 1e9), np.full(U.shape, 1e9)
    mu, mv, own = np.zeros(U.shape), np.zeros(U.shape), np.zeros(U.shape)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, n - 1), np.clip(gy + dy, 0, n - 1)
            cu, cv = (gx + dx + px[iy, ix]) * size, (gy + dy + py[iy, ix]) * size
            d = np.hypot(U - cu, V - cv)
            closer = d < near
            nxt = np.where(closer, near, np.minimum(nxt, d))
            mu, mv, own = np.where(closer, cu, mu), np.where(closer, cv, mv), np.where(closer, luck[iy, ix], own)
            near = np.where(closer, d, near)
    return mu, mv, own, nxt - near


def half(t):
    return RIM + (BASE - RIM) * np.clip(1 - t, 0, 1.3) ** 1.28


def plates(c, sunk, hot):
    """The back plates of its master, dark with a glowing edge, along both flanks."""
    for s in (-1, 1):
        for t, long, lean in ((0.1, 40, 0.95), (0.3, 50, 0.78), (0.52, 48, 0.58), (0.73, 38, 0.42), (0.9, 26, 0.3)):
            x, y = OX + s * half(t) * 0.86, FLOOR - TALL * t + sunk
            a = -math.pi / 2 + s * lean
            p = lambda k, w: (x + math.cos(a) * k - math.sin(a) * w * s, y + math.sin(a) * k + math.cos(a) * w * s)
            c.poly([p(-8, -15), p(long * 0.45, -17), p(long + 3, 4), p(long * 0.3, 17), p(-8, 15)], INK)
            c.poly([p(-6, -13), p(long * 0.45, -14), p(long, 3), p(long * 0.3, 14), p(-6, 13)], COAL if s > 0 else SLATE)
            c.poly([p(-6, -13), p(long * 0.45, -14), p(long, 3), p(long * 0.4, -5), p(-6, -3)], (RED, ORANGE, AMBER)[hot])
            c.poly([p(4, -12), p(long * 0.45, -13), p(long * 0.86, 0), p(long * 0.44, -9)], (ORANGE, AMBER, YOLK)[hot])


def mount(i):
    c = Canvas()
    sunk = (150, 96, 44, 10)[i] if i < 4 else 0
    heat = 0 if i < 7 else 1 if i < 10 else 2
    run = 0 if i < 10 else (0.34, 0.62, 0.86)[i - 10] if i < 13 else 1
    plates(c, sunk, heat)
    t = (FLOOR + sunk - YY) / TALL
    for _ in range(4):
        w = half(t)
        t = (FLOOR + sunk - YY + FLAT * w * np.sqrt(np.clip(1 - ((XX - OX) / w) ** 2, 0, 1))) / TALL
    w = half(t)
    u = (XX - OX) / (w + 3 * np.sin(YY * 0.31) + 2.4 * np.sin(YY * 0.17 + np.sign(XX - OX)))
    phi = np.arcsin(np.clip(u, -1, 1))
    rock = (np.abs(u) < 1) & (t < 1) & (t > -0.02)
    mu, mv, own, gap = cells(phi * 74 + 200, t * 112 + 40, 15, 8)
    cp, ct = (mu - 200) / 74, (mv - 40) / 112
    ridge = np.sin(cp * 7.3 + 1.4) * 0.6 + np.sin(cp * 13 + ct * 3) * 0.4
    light = 0.4 - 0.36 * np.sin(cp) + 0.24 * ridge + 0.34 * (own - 0.5) + 0.16 * (ct - 0.4)
    light = light + 0.13 * np.sign((mu - phi * 74 - 200) * 0.6 - (mv - t * 112 - 40) * 0.8)
    for lo, tone in ((-9, PITCH), (0.14, COAL), (0.4, SLATE), (0.7, STONE), (0.94, ASH)):
        c.put(rock & (light > lo), tone)
    c.put(rock & (gap < 1.5), INK if heat == 0 else PITCH)
    # Fire in the joints near the top; the hotter it is, the further down.
    deep = (0.84, 0.6, 0.42)[heat] + 0.1 * np.sin(cp * 9)
    c.put(rock & (gap < 2.7) & (t > deep) & (own > 0.2), RUST if heat == 0 else RED)
    c.put(rock & (gap < 1.4) & (t > deep + 0.06) & (own > 0.2), RED if heat == 0 else ORANGE)
    # Rivers of lava from notches in the rim.
    if run:
        for k, (at, wide, far) in enumerate(((-1.02, 7, 0.8), (-0.52, 9.5, 1), (0.02, 11, 0.6), (0.5, 9, 0.94), (1.04, 7.5, 0.84))):
            end = 1 - run * far
            path = at * (0.86 + 0.2 * (1 - t)) + 0.09 * np.sin(t * 11 + k * 2) + 0.05 * np.sin(t * 23 + k)
            off = np.abs(phi - path) * w * np.cos(phi)
            head = np.clip((t - end) / 0.07, 0, 1) ** 0.5
            thick = wide * (0.72 + 0.5 * (1 - t) + 0.16 * np.sin(t * 30 + i * 2 + k)) * head
            on = rock & (t > end)
            c.put(on & (off < thick + 2.6), INK)
            for share, tone in ((1, RED), (0.76, ORANGE), (0.5, AMBER), (0.26, YOLK)):
                c.put(on & (off < thick * share), tone)
            c.put(on & (off < thick * 0.5) & (np.sin(t * 46 + i * 2.1 + k * 3) > 0.62), WHITE)
    # The crater: a torn rim, its far wall, the light in it.
    y0 = FLOOR + sunk - TALL
    a = np.arctan2((YY - y0) / FLAT, XX - OX)
    d = np.hypot(XX - OX, (YY - y0) / FLAT) / RIM + 0.05 * np.sin(a * 7) + 0.03 * np.sin(a * 12)
    for lim, tone in ((1.12, INK), (1.05, STONE), (0.98, SLATE), (0.86, INK), (0.8, (RUST, RED, ORANGE)[heat]), (0.62, (RED, ORANGE, AMBER)[heat]), (0.4, (RED, AMBER, YOLK)[heat])):
        c.put(d < lim, tone)
    c.put((d < 1.05) & (d > 0.92) & (XX < OX), ASH)
    r = float(half(sunk / TALL)) + 5
    # What is still in the ground is not seen; crags lie round its foot.
    c.on &= YY < FLOOR + FLAT * r * np.sqrt(np.clip(1 - ((XX - OX) / (r + 8)) ** 2, 0, 1))
    for n in range(17):
        q = math.pi * (n + 0.5) / 17
        x, y, s = OX - math.cos(q) * r, FLOOR + math.sin(q) * r * FLAT - 2, (8, 13, 10, 15)[n % 4] * (1 if i > 3 else 1.3)
        c.poly([(x - s - 2, y + 7), (x - s * 0.5 - 1, y - s * 0.8 - 2), (x + s * 0.4, y - s - 2), (x + s + 2, y + 7)], INK)
        c.poly([(x - s, y + 5), (x - s * 0.5, y - s * 0.8), (x + s * 0.4, y - s), (x + s, y + 5)], COAL)
        c.poly([(x - s, y + 5), (x - s * 0.5, y - s * 0.8), (x + s * 0.4, y - s), (x - s * 0.1, y + 5)], SLATE if n % 3 else STONE)
        if i < 4 and n % 2:
            tongue(c, x + s, y + 5, -math.pi / 2, 14, 4, 3, (RED, AMBER))
    if i > 15:
        c.on &= shards((0.14, 0.34, 0.54, 0.72, 0.88)[i - 16], 32, 6)
    c.ink(INK)
    return c


def crack(i):
    c, rng = Canvas(), random.Random(6)
    r = (52, 92, 124, 134)[i]
    for k in range(11):
        a = k / 11 * math.tau + rng.uniform(-0.2, 0.2)
        x, y, turn = OX, OY, a
        pts = [(x, y)]
        for n in range(5):
            turn = a + rng.uniform(-0.55, 0.55)
            x, y = x + math.cos(turn) * r / 5, y + math.sin(turn) * r / 5 * 0.4
            pts.append((x, y))
        for wide, tone in ((6.4, INK), (4, RED), (2.2, AMBER if i else ORANGE)):
            for n, (p, q) in enumerate(zip(pts, pts[1:])):
                near_line(c, *p, *q, max(0.7, wide * (1 - n * 0.19)), tone)
    disc(c, OX, OY, r * 0.26, ((1, INK), (0.84, RED), (0.62, ORANGE), (0.36, YOLK)), 0.42)
    for k in range(9):  # slabs that tip up
        a = k / 9 * math.tau + 0.3
        x, y, s = OX + math.cos(a) * r * 0.46, OY + math.sin(a) * r * 0.19, (7, 10, 12, 12)[i]
        c.poly([(x - s, y + 4), (x - s * 0.3, y - s * 0.9), (x + s, y + 3)], INK)
        c.poly([(x - s + 2, y + 3), (x - s * 0.3, y - s * 0.9 + 2), (x + s - 2, y + 2)], SLATE if k % 2 else STONE)
    c.ink(INK)
    return c


def fountain(i):
    """Many streams out of one mouth: steep ones in the middle, low ones to the sides; each ends in drops."""
    c, rng = Canvas(), random.Random(3)
    high, fat = (92, 158, 186, 180, 190, 150, 104, 62)[i], (9, 11, 11, 11, 11, 8.5, 6, 3.6)[i]
    k0, k1 = (0, 0, 0, 0, 0, 0.22, 0.42, 0.56)[i], (0.46, 0.8, 1, 1, 1, 1, 1, 1)[i]
    drops = []
    for n in range(19):
        lean = (n / 18 - 0.5) * 2
        out, up = lean * 104 + rng.uniform(-9, 9), 1 - 0.56 * abs(lean) ** 1.3 + rng.uniform(-0.1, 0.03)
        end = k1 * (0.52 + 0.4 * abs(lean) + rng.uniform(-0.05, 0.08))
        for q in np.linspace(k0 * end, end, 44):
            x, y = OX + out * q + 5 * lean, OY + 5 - high * up * (1 - (1 - q * 1.7) ** 2)
            size = fat * (1.1 - 0.62 * q / end) * (1 + 0.3 * math.sin(q * 26 + n * 2.3 + i * 2.1))
            drops.append((x, y, max(1.4, size)))
        for m in range(3):  # drops that came loose at its end
            q = end + 0.07 + 0.075 * m
            drops.append((OX + out * q + 5 * lean, OY + 5 - high * up * (1 - (1 - q * 1.7) ** 2), max(1.6, fat * (0.5 - 0.11 * m))))
    drops = [p for p in drops if p[1] < OY + 60]
    for share, dx, dy, tone in ((1, 0, 0, RED), (0.72, -0.06, -0.06, ORANGE), (0.48, -0.1, -0.12, AMBER), (0.28, -0.12, -0.14, YOLK)):
        for x, y, r in drops:
            disc(c, x + dx * r, y + dy * r, max(0.9, r * share), ((1, tone),))
    for lean in (-0.16, 0.14, 0):
        tongue(c, OX + lean * 30, OY + 8, -math.pi / 2 + lean, high * (0.6 if lean else 0.78), fat * 1.2, 7 * math.sin(i * 2 + lean * 9), (YOLK, WHITE))
    c.ink(INK)
    return c


def billow(c, puffs, tones):
    """The same billows again and again, each time less of them, higher and more to the left: one lit body."""
    for (share, dx, dy), tone in zip(((1.1, 0, 0.08), (0.95, -0.05, -0.08), (0.7, -0.16, -0.26), (0.42, -0.26, -0.46)), tones):
        for x, y, r in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), 0.94)


def smoke(i):
    c, rng = Canvas(), random.Random(12)
    r, spread = (12, 17, 21, 22, 21, 19)[i], (9, 15, 20, 24, 27, 29)[i]
    puffs = []
    for k in range(11):
        a, far = k * 2.4 + 0.1 * i, spread * (k / 10) ** 0.6
        puffs.append((OX + math.cos(a) * far * 1.12, OY + math.sin(a) * far * 0.78, r * rng.uniform(0.5, 0.95) * (1.1 if k < 3 else 0.85)))
    billow(c, sorted(puffs, key=lambda p: -p[2]), ((RED if i < 2 else PITCH), COAL, SLATE, STONE))
    if i > 3:
        c.on &= shards((0.36, 0.7)[i - 4], 17, 9)
    c.ink(INK)
    return c


def rock(c, x, y, r, a, hot):
    pts = [(x + math.cos(a + k * math.tau / 9) * r * q, y + math.sin(a + k * math.tau / 9) * r * q) for k, q in enumerate((1, 0.9, 1.02, 0.86, 1, 0.94, 1.04, 0.88, 0.96))]
    c.poly(pts, PITCH)
    mid = [(x + math.cos(a + k * math.tau / 5 + 0.3) * r * 0.4, y + math.sin(a + k * math.tau / 5 + 0.3) * r * 0.4) for k in range(5)]
    for k in range(9):
        p, q, m = pts[k], pts[(k + 1) % 9], mid[int(k * 5 / 9)]
        lit = -((p[0] + q[0]) / 2 - x) * 0.6 - ((p[1] + q[1]) / 2 - y) * 0.8
        c.poly([p, q, m], (COAL, SLATE, STONE, ASH)[min(3, max(0, int(1.5 + lit / r * 2)))])
    c.poly(mid, SLATE)
    if r < 16:  # small ones: a lit side and one glowing crack
        for wide, tone in ((2.2, RED), (1.1, YOLK)):
            near_line(c, *pts[1], *mid[1], wide, tone)
            near_line(c, *mid[1], *pts[5], wide, tone)
        return
    for k in range(9):
        for wide, tone in ((r * 0.1, RED), (r * 0.045, YOLK if hot else AMBER)):
            near_line(c, *pts[k], *mid[int(k * 5 / 9)], max(0.8, wide), tone)
    for k in range(5):
        for wide, tone in ((r * 0.1, ORANGE), (r * 0.045, WHITE if hot else YOLK)):
            near_line(c, *mid[k], *mid[(k + 1) % 5], max(0.8, wide), tone)


def bomb(i):
    c = Canvas()
    for k in range(10):
        b = k / 10 * math.tau + i * 0.37
        tongue(c, OX + math.cos(b) * 18, OY + math.sin(b) * 18, b + 0.35, 30 if (k + i) % 2 else 23, 10, 6, (RED, ORANGE, YOLK))
    c.ink(RUST)
    rock(c, OX, OY, 27, i * math.pi / 2 * 0.9 + 0.2, True)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(31)
    r = (42, 74, 88, 98, 106, 113, 119)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.12, 0.12)
        start = r * (0.2 if i < 2 else 0.56 + 0.05 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.5, 0.92) * (1 if i < 5 else 0.6), (18, 19, 16, 13, 9, 6, 3.6)[i], 7 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (RUST, RED, ORANGE))
    if i < 2:
        disc(c, OX, OY, r * 0.8, ((1, AMBER), (0.76, YOLK), (0.52, WHITE)), 0.9)
    c.ink(INK)
    if i > 1:
        for k in range(9):
            a = k / 9 * math.tau + 0.35
            far = r * (0.86 + 0.07 * i)
            rock(c, OX + math.cos(a) * far, OY + math.sin(a) * far * 0.84, (0, 0, 13, 12, 10, 8, 5)[i], a + i, False)
        c.ink(INK)
    return c


def pool(i):
    c = Canvas()
    grow, cold = (0.45, 0.76, 1, 1, 1, 1, 1, 1, 1)[i], max(0, i - 4)
    a = np.arctan2((YY - OY) / 0.36, XX - OX)
    d = np.hypot(XX - OX, (YY - OY) / 0.36) / (142 * grow) + 0.07 * np.sin(a * 5 + 1) + 0.05 * np.sin(a * 9) + 0.03 * np.sin(a * 16 + 2)
    c.put(d < 1, RED if cold < 2 else RUST)
    c.put((d < 0.93) & (cold < 3), ORANGE if cold < 1 else RED)
    mu, mv, own, gap = cells((XX - OX) + 300, (YY - OY) / 0.5 + 300, 25, 3)
    c.put((d < 0.88) & (gap > (7.5, 6, 5, 4.4, 5, 3.6, 2.8, 2.6, 2.4)[i]) & (own < 0.42 + 0.15 * cold), SLATE if cold else COAL)
    c.put((d < 0.84) & (gap > 9) & (own < 0.42 + 0.15 * cold), STONE if cold else SLATE)
    vein = np.sin((XX - OX) * 0.09 + 2 * np.sin((YY - OY) * 0.16 + i * 0.6)) + 0.5 * np.sin((XX - OX) * 0.2 - (YY - OY) * 0.3)
    if cold < 2:
        c.put((d < 0.86) & (own >= 0.42 + 0.15 * cold) & (vein > 0.15), AMBER if cold < 1 else ORANGE)
        c.put((d < 0.8) & (own >= 0.42 + 0.15 * cold) & (vein > 0.8), YOLK)
    if cold:
        c.on &= shards((0, 0.16, 0.4, 0.62, 0.82)[cold], 26, 4)
    c.ink(INK)
    return c


def lump(i):
    c = Canvas()
    rock(c, OX, OY, 11.5, i * 1.4, False)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.6, 4.6, 3.4, 2.3)[i]
    for share, tone in ((1, RED), (0.72, AMBER), (0.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'crack': (crack, 4), 'mount': (mount, 21), 'fountain': (fountain, 8), 'smoke': (smoke, 6), 'bomb': (bomb, 4), 'burst': (burst, 7), 'pool': (pool, 9), 'lump': (lump, 4), 'ember': (ember, 4)}
    bake('small-volcano', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
