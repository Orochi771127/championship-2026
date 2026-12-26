"""Bakes the kiln of the ash dragon's special (GR14, move 140) into the pixel part pack `charcoal-kiln`.

    python scripts/vfx/specials/bake_charcoal_kiln.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  kiln              a kiln of charred blocks as big as a house, the foe before its dark mouth: a heap of ash (2), the kiln
                    (2), cold (1), its cracks glow red (3), orange with flames from its chimney (3), white hot (2), its
                    blocks fly apart (6); 19
  rim               low heaps of ash before the foe: grow (3), glow (3), are blown away (4); 10
  burst             the blow: fire from inside (7)
  cloud             a cloud of ash with a hole where the foe stands (8)
  flake, lump, ember    falling ash, blocks with a glowing side, sparks (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, PITCH, COAL, SLATE, STONE = rgb('16101a', '241c2a', '392e40', '564a5c', '7c7080')
ASH, PALE, BONE = rgb('a69a9e', 'cfc4bf', 'f0e6d8')
RUST, RED, ORANGE, AMBER, YOLK, WHITE = rgb('6e2620', 'cf3a1c', 'f46e1e', 'ffa634', 'ffdf6c', 'fffbe2')
HALF, TALL = 112, 172


def cells(size, seed):
    """Blocks: for each pixel the number and the middle of its block, and how far the next one is."""
    rng = np.random.default_rng(seed)
    cols, rows = 440 // size + 3, 440 // size + 3
    px, py = 0.18 + 0.64 * rng.random((rows, cols)), 0.18 + 0.64 * rng.random((rows, cols))
    gx, gy = (XX // size).astype(int), (YY // size).astype(int)
    near, nxt, who = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, cols - 1), np.clip(gy + dy, 0, rows - 1)
            d = np.hypot(XX - (gx + dx + px[iy, ix]) * size, (YY - (gy + dy + py[iy, ix]) * size) * 1.2)
            closer = d < near
            nxt = np.where(closer, near, np.minimum(nxt, d))
            who = np.where(closer, iy * cols + ix, who)
            near = np.where(closer, d, near)
    ids = np.arange(rows * cols)
    mx, my = (ids % cols + px.ravel()) * size, (ids // cols + py.ravel()) * size
    return who, mx[who], my[who], nxt - near, np.random.default_rng(seed + 1).random(rows * cols)[who]


def heap(c, half, tall, seed, glow=0):
    """A heap of ash: soft steps from dark to light, grains in it."""
    h = OY + 6 - YY
    x = (XX - OX) / half
    rough = 3 * np.sin(XX * 0.21 + seed) + 2 * np.sin(XX * 0.47 + seed * 2)
    top = tall * np.clip(1 - np.abs(x) ** 1.7, 0, 1) + rough * np.clip(1 - np.abs(x), 0, 1)
    on = (np.abs(x) < 1) & (h > 0) & (h < top)
    light = h / np.maximum(top, 1) * 0.7 - x * 0.45 + 0.09 * np.sin(XX * 0.33 + YY * 0.4)
    for lo, tone in ((-9, SLATE), (0.06, STONE), (0.34, ASH), (0.66, PALE)):
        c.put(on & (light > lo), tone)
    rng = random.Random(seed)
    for _ in range(int(half * 0.5)):
        u, v = rng.uniform(-0.9, 0.9), rng.random()
        px, py = OX + u * half, OY + 4 - v * tall * max(0, 1 - abs(u) ** 1.7) * 0.9
        c.dot(px, py, 3, lambda X, Y: np.abs(X - px) + np.abs(Y - py) < 2.2, rng.choice((COAL, SLATE, BONE)) if not glow else rng.choice((COAL, RED, AMBER)))


def built(up, heat, i):
    """The kiln, `up` of its height, with its cracks at `heat` (0 cold, 1 red, 2 orange, 3 white)."""
    c = Canvas()
    tall = TALL * up
    who, mx, my, gap, luck = cells(29, 5)
    h, x = OY + 4 - YY, (XX - OX) / HALF
    dome = (h > 0) & (np.abs(x) ** 2.5 + np.clip(h / tall, 0, 9) ** 2.2 < 1)
    # Flames from its flanks, in two rows like the fins of its master, and from the chimney.
    if heat > 1:
        for s in (-1, 1):
            for n in range(4):
                q = 0.36 + n * 0.17
                ex = OX + s * HALF * (1 - q ** 2.2) ** 0.4 * 0.92
                tongue(c, ex, OY - tall * q, -math.pi / 2 + s * (0.86 - n * 0.14) + 0.07 * math.sin(i * 2 + n), (40 if (n + i) % 2 else 33) + 8 * (heat > 2), 13, -s * 11, (RED, ORANGE, YOLK))
        for lean, long in ((-0.34, 40), (0.36, 38), (0.02, 54 if i % 2 else 47)):
            y = OY - tall * 1.02
            tongue(c, OX + lean * 26, y, -math.pi / 2 + lean, min(long, y - 5), 13, 8 * math.sin(i * 1.7 + lean * 5), (RED, ORANGE, YOLK))
    # The blocks: each has its own tone, a light edge up to the left, a dark one down to the right.
    bx, bh = (mx - OX) / HALF, np.clip((OY - my) / tall, 0, 1)
    facet = np.clip(((XX - mx) * 0.6 + (YY - my) * 0.8) / 13, -1, 1)
    light = 0.44 - 0.42 * bx + 0.34 * (bh - 0.4) + 0.24 * (luck - 0.5) - 0.3 * np.where(np.abs(facet) > 0.45, np.sign(facet), 0)
    for lo, tone in ((-9, PITCH), (0.16, COAL), (0.44, SLATE), (0.72, STONE), (0.95, ASH)):
        c.put(dome & (light > lo), tone)
    # Ash that lies on it.
    c.put(dome & (bh > 0.5) & (facet < -0.35) & (luck > 0.45) & (bx < 0.55), PALE)
    wide = (2.4, 3, 4.4, 6)[heat]
    if heat:
        c.put(dome & (gap < wide + 3.4), RUST if heat < 3 else RED)
    hot = np.sin(mx * 0.05 + my * 0.07 + i * 1.1) if heat else 0  # it is not equally hot everywhere
    for share, tone in (((1, INK),), ((1, RED), (0.42, ORANGE)), ((1, RED), (0.74, ORANGE), (0.36, YOLK)), ((1, ORANGE), (0.78, YOLK), (0.46, WHITE)))[heat]:
        c.put(dome & (gap < wide * share * (1 + (0.3 * hot if heat else 0))), tone)
    # Chimney.
    top = OY - tall
    c.poly([(OX - 27, top + 14), (OX - 22, top - 10), (OX + 22, top - 10), (OX + 27, top + 14)], COAL)
    c.poly([(OX - 25, top + 12), (OX - 20, top - 8), (OX + 2, top - 8), (OX + 2, top + 13)], SLATE)
    c.poly([(OX - 22, top + 8), (OX - 18, top - 8), (OX - 10, top - 8), (OX - 13, top + 9)], ASH)
    for w, d, tone in ((25, 7, STONE), (24, 6, ASH), (17, 3.8, (PITCH, RED, AMBER, WHITE)[heat])):
        c.dot(OX, top - 10, w + 2, lambda X, Y: np.hypot((X - OX) / w, (Y - top + 10) / d) <= 1, tone)
    # The mouth: an arch of bigger stones, dark or full of glow.
    if up > 0.6:
        mouth = lambda w, t: (np.abs((XX - OX) / w) ** 2.4 + np.clip(h / t, 0, 9) ** 2.4 < 1) & (h > -1)
        c.put(mouth(62, 106), INK)
        a = np.arctan2(h, (XX - OX) * 1.6)
        ring = mouth(60, 104)
        for k in range(11):
            lo, hi = k / 11 * math.pi + 0.035, (k + 1) / 11 * math.pi - 0.035
            stone = ring & (a > lo) & (a < hi)
            c.put(stone, COAL if k < 3 else SLATE)
            c.put(stone & ~mouth(55, 98) & (k > 2), STONE if k < 7 else ASH)
        c.put(mouth(47, 89), INK)
        for w, t, tone in ((45, 87, (PITCH, RUST, RED, ORANGE)[heat]), (37, 70, (PITCH, PITCH, ORANGE, YOLK)[heat]), (27, 50, (PITCH, PITCH, AMBER, WHITE)[heat])):
            c.put(mouth(w, t), tone)
        if heat in (1, 2):
            for n in range(5):
                tongue(c, OX - 28 + n * 14, OY + 3, -math.pi / 2, 28 + 9 * ((n + i) % 2), 8, 4, (RED, ORANGE) if heat == 1 else (AMBER, YOLK))
    # Ash at its foot.
    for n in range(13):
        u = (n / 12 - 0.5) * 2
        r = 11 + 4 * math.sin(n * 2.4)
        if abs(u) > 0.42:
            disc(c, OX + u * 112, OY + 4, r, ((1, SLATE), (0.84, ASH if u < 0.3 else STONE)), 0.62)
            disc(c, OX + u * 112 - 3, OY + 1.5, r * 0.55, ((1, PALE if u < 0 else ASH),), 0.55)
    return c, who, mx, my, gap, luck


def kiln(i):
    if i < 2:
        c = Canvas()
        heap(c, (62, 92)[i], (34, 78)[i], 3)
        c.ink(INK)
        return c
    if i < 13:
        c = built((0.72, 1.05)[i - 2] if i < 4 else 1, 0 if i < 5 else 1 if i < 8 else 2 if i < 11 else 3, i)[0]
        if i == 2:  # still half under ash
            heap(c, 116, 64, 3)
        c.ink(INK)
        return c
    # Its blocks fly apart, each on its own way, and get smaller.
    k = i - 13
    src, who, mx, my, gap, luck = built(1, 3 if k < 2 else 2 if k < 4 else 1, i)
    out, q = Canvas(), (0.12, 0.32, 0.52, 0.7, 0.85, 1)[k]
    hollow = np.abs((XX - OX) / 47) ** 2.4 + np.clip((OY + 4 - YY) / 89, 0, 9) ** 2.4 < 1  # its mouth is no block
    solid = src.on & ~hollow & (gap > (1, 2.4, 4, 6, 8.4, 11.4)[k])
    for n in np.unique(who[solid]):
        at = solid & (who == n)
        x, y, own = mx[at][0] - OX, OY - my[at][0], luck[at][0]
        if own < q * 0.62 - 0.1 or abs(x) > HALF + 8 or y > TALL + 6 or y < -8:
            continue
        away = math.hypot(x, y - 40) or 1
        dx, dy = x / away * 92 * q * (0.7 + 0.6 * own), -(y - 30) / away * 62 * q * (0.7 + 0.6 * own) + 96 * q * q - 40 * q
        ys, xs = np.nonzero(at)
        tx, ty = np.round(xs + dx).astype(int), np.round(ys + dy).astype(int)
        ok = (tx > 2) & (tx < 437) & (ty > 2) & (ty < 437)
        out.rgb[ty[ok], tx[ok]], out.on[ty[ok], tx[ok]] = src.rgb[ys[ok], xs[ok]], True
    out.ink(INK)
    return out


def rim(i):
    c = Canvas()
    g, heat = (0.4, 0.75, 1)[i] if i < 3 else 1, 0 if i < 4 else i - 3 if i < 6 else 1
    for n in range(15):
        u = (n / 14 - 0.5) * 2
        r = (7 + 15 * abs(u) ** 1.6 * (1 if abs(u) < 0.94 else 0.7) + 2.4 * math.sin(n * 2.1)) * g
        x, y = OX + u * 108, OY + 6 - 13 * u * u
        disc(c, x, y, r + 2, ((1, SLATE),), 0.7)
        disc(c, x - 1, y - 1.4, r, ((1, STONE if u > 0.2 else ASH),), 0.7)
        disc(c, x - r * 0.2, y - r * 0.24, r * 0.58, ((1, ASH if u > 0.2 else PALE),), 0.62)
    rng = random.Random(2)
    for n in range(20):  # bits of charcoal in it, that begin to glow
        u = rng.uniform(-1, 1)
        x, y, s = OX + u * 102, OY + 7 - 13 * u * u - rng.uniform(0, 8) * abs(u), rng.uniform(2.6, 5) * g
        c.poly([(x - s, y), (x - s * 0.3, y - s), (x + s, y - s * 0.4), (x + s * 0.5, y + s * 0.8)], COAL if n % 3 or not heat else (RED, ORANGE)[heat - 1])
        if n % 3 == 0 and heat:
            c.dot(x, y, 2, lambda X, Y: np.abs(X - x) + np.abs(Y - y) < 1.8, YOLK)
    if i > 5:
        c.on &= shards((i - 5) * 0.23, 15, 2)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(14)
    r = (40, 70, 84, 94, 102, 110, 116)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.12, 0.12)
        start = r * (0.2 if i < 2 else 0.58 + 0.05 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.56, 0.9) * (1 if i < 5 else 0.6), (19, 20, 17, 14, 10, 7, 4)[i], 8 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (RUST, RED, ORANGE))
    if i < 2:
        disc(c, OX, OY, r * 0.82, ((1, AMBER), (0.78, YOLK), (0.54, WHITE)), 0.9)
    c.ink(INK)
    return c


def cloud(i):
    """Billows in a ring; what is left of each gets smaller while the ring gets wider."""
    c, rng = Canvas(), random.Random(21)
    ring = (70, 80, 89, 97, 104, 110, 115, 120)[i]
    fat = (24, 31, 33, 31, 26, 19, 12, 6)[i]
    puffs = []
    for k in range(30):
        a = k / 30 * math.tau + rng.uniform(-0.12, 0.12)
        s = (rng.uniform(0.86, 1.2) if k % 3 == 0 else rng.uniform(0.44, 0.78)) * (0.78 if math.sin(a) > 0.3 else 1.04)
        far = ring * (1 if k % 3 == 0 else rng.choice((0.9, 1.0, 1.22)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.8 - 6, fat * s))
    under = (ORANGE, RED, RUST, COAL, COAL, COAL, COAL, COAL)[i]
    # The same billows again and again, each time less of them, higher and more to the left: one lit body, no beads.
    for share, dx, dy, tone in ((1.1, 0, 0.08, under), (0.95, -0.04, -0.08, SLATE), (0.72, -0.14, -0.26, STONE), (0.44, -0.24, -0.46, ASH)):
        for x, y, r in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), 0.94)
            if share < 0.9:
                disc(c, x + (dx + 0.42) * r, y + (dy + 0.1) * r, r * share * 0.62, ((1, tone),), 0.9)
    for x, y, r in puffs:
        if r > fat * 0.8:
            disc(c, x - 0.34 * r, y - 0.6 * r, r * 0.2, ((1, PALE),), 0.7)
    c.ink(INK)
    return c


def flake(i):
    c = Canvas()
    a, w = i * 0.8, (5.4, 3.4, 5, 2.6)[i]
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-8, 0), p(-2, -w), p(7, -w * 0.5), p(8, w * 0.4), p(0, w)], STONE)
    c.poly([p(-7, -0.5), p(-2, -w + 1), p(5, -w * 0.4), p(0, 1)], BONE)
    c.ink(COAL)
    return c


def lump(i):
    c, a = Canvas(), i * math.pi / 2 + 0.3
    pts = [(OX + math.cos(a + k * math.tau / 6) * r, OY + math.sin(a + k * math.tau / 6) * r) for k, r in enumerate((13, 10, 14, 11, 13, 9))]
    c.poly(pts, COAL)
    c.poly([pts[0], pts[1], pts[2], (OX, OY)], AMBER if i % 2 else ORANGE)
    lit = sorted(pts, key=lambda p: p[0] + p[1])[:3]
    c.poly([*lit, (OX - 1, OY - 1)], STONE)
    near_line(c, *pts[3], OX, OY, 1.3, YOLK)
    near_line(c, *pts[5], OX, OY, 1.3, RED)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.6, 4.6, 3.4, 2.3)[i]
    for share, tone in ((1, RED), (0.72, AMBER), (0.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'kiln': (kiln, 19), 'rim': (rim, 10), 'burst': (burst, 7), 'cloud': (cloud, 8), 'flake': (flake, 4), 'lump': (lump, 4), 'ember': (ember, 4)}
    bake('charcoal-kiln', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
