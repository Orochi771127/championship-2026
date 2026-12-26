"""Bakes the snowman of the snow-crystal dragon's special (GR36, move 128) into the pixel part pack `snow-dragon`.

    python scripts/vfx/specials/bake_snow_dragon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  dragon            a snowman twice as tall as a partner in the shape of a little dragon: a heap (1), its body (1), a head (1),
                    then horns of ice, coal eyes, wings and a scarf (2), it breathes (1), cracks (2), flies to pieces (6); 14.
                    The pivot is 90 above the floor
  drift             low heaps of snow before the foe: grow (3), lie (1), are blown away (3)
  gust              a billow of the breath: gets wider and thins out (6)
  spear-<angle>     a crystal in the breath, for every 15 degrees (1)
  burst             the blow: spikes of ice, hollow (7)
  cloud             a cloud of snow with a hole where the foe stands (8)
  flake, crystal, lump    what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, NAVY, BLUE, AZURE, SKY, ICE = rgb('121a34', '1e2c5e', '2c4790', '2478e6', '38acff', '86dcff', 'd2f6ff')
DUSK, LILAC, PALE, SNOW, WHITE = rgb('8288be', 'b2b6de', 'd8dcf2', 'f2f4fc', 'ffffff')
COAL, SOOT = rgb('1c1a2a', '4a4866')
FLOOR = OY + 90


def ball(c, x, y, rx, ry, line=True):
    """A ball of snow: its shade to the lower right in blue, light from the upper left, grains on it."""
    if line:
        c.dot(x, y, max(rx, ry) + 4, lambda X, Y: np.hypot((X - x) / (rx + 2), (Y - y) / (ry + 2)) < 1, NAVY)
    on = np.hypot((XX - x) / rx, (YY - y) / ry) < 1
    for dx, dy, share, tone in ((0, 0, 1, DUSK), (-0.05, -0.06, 0.95, LILAC), (-0.12, -0.13, 0.87, PALE), (-0.2, -0.22, 0.75, SNOW), (-0.3, -0.34, 0.48, WHITE)):
        c.put(on & (np.hypot((XX - x) / rx - dx, (YY - y) / ry - dy) < share), tone)
    rng = random.Random(int(x * 3 + y))
    for _ in range(int(rx * ry / 330)):
        a, r = rng.random() * math.tau, rng.random() ** 0.5 * 0.84
        px, py = x + math.cos(a) * rx * r, y + math.sin(a) * ry * r
        c.put(on & (np.abs(XX - px) < 2.2) & (np.abs(YY - py) < 1), PALE if math.cos(a - 0.9) < 0.3 else DUSK)


def icicle(c, x, y, a, long, wide, bend=0.0, hot=False):
    """A horn of ice, bent, in facets: root at (x, y)."""
    n, left, right, mid = 10, [], [], []
    for k in range(n + 1):
        b, w = a + bend * k / n, wide * (1 - k / n) ** 0.8
        nx, ny = -math.sin(b), math.cos(b)
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
        mid.append((x, y))
        x, y = x + math.cos(b) * long / n, y + math.sin(b) * long / n
    more = 1 + 2 / max(wide, 1)
    edge = [(m[0] + (p[0] - m[0]) * more, m[1] + (p[1] - m[1]) * more) for p, m in zip(left + right[::-1], mid + mid[::-1])]
    c.poly(edge, INK)
    near_line(c, *mid[n // 2], *mid[-1], 2, INK)
    c.poly(left + right[::-1], BLUE if not hot else AZURE)
    lit = left if (left[1][0] + left[1][1]) < (right[1][0] + right[1][1]) else right
    c.poly(lit + mid[::-1], SKY if not hot else ICE)
    c.poly(lit[:6] + [(p[0] * 0.5 + m[0] * 0.5, p[1] * 0.5 + m[1] * 0.5) for p, m in zip(lit[:6], mid[:6])][::-1], ICE if not hot else WHITE)


def wing(c, side, lift):
    root = (OX + side * 52, FLOOR - 104)
    tips = [(OX + side * (118 + 4 * lift), FLOOR - 188 - 5 * lift), (OX + side * (142 + 3 * lift), FLOOR - 148 - 3 * lift), (OX + side * 138, FLOOR - 106), (OX + side * 104, FLOOR - 82)]
    skin = [root]
    for p, q in zip(tips, tips[1:]):
        skin += [p, ((p[0] + q[0]) / 2 - side * 15, (p[1] + q[1]) / 2 + 3)]
    skin += [tips[-1], (OX + side * 50, FLOOR - 76)]
    mx, my = sum(p[0] for p in skin) / len(skin), sum(p[1] for p in skin) / len(skin)
    c.poly([(mx + (p[0] - mx) * 1.07, my + (p[1] - my) * 1.07) for p in skin], INK)
    c.poly(skin, NAVY)
    c.poly([root, *skin[1:4], (OX + side * 70, FLOOR - 100)], BLUE)
    c.poly([root, skin[1], skin[2], (OX + side * 78, FLOOR - 122)], AZURE)
    for p, r in zip(tips, (6, 5, 4.4, 4)):
        near_line(c, *root, *p, r + 1.6, INK)
        near_line(c, *root, *p, r, PALE)
        near_line(c, root[0] - 1.5, root[1] - 1.5, p[0] - 1.5, p[1] - 1.5, r * 0.55, WHITE)
        icicle(c, *p, math.atan2(p[1] - root[1], p[0] - root[0]), 15, 5)


def figure(stage, wave=0, crack=0):
    """`stage`: 1 a heap, 2 the body, 3 a head on it, 4 all that makes it a dragon."""
    c = Canvas()
    if stage == 1:
        for x, h, rx, ry in ((-62, 12, 50, 26), (64, 10, 46, 24), (0, 30, 74, 46), (-22, 58, 40, 30)):
            ball(c, OX + x, FLOOR - h, rx, ry)
        return c
    full = stage > 3
    if full:
        for side in (-1, 1):
            wing(c, side, wave)
        # The tail comes round its right side, a crystal at its end.
        for x, h, r in ((84, 26, 27), (110, 25, 23), (132, 36, 19), (144, 54, 15)):
            ball(c, OX + x, FLOOR - h, r, r * 0.92)
        for x, h, a in ((100, 46, -1.9), (122, 48, -2.0)):
            icicle(c, OX + x, FLOOR - h, a, 20, 7)
        icicle(c, OX + 144, FLOOR - 66, -1.9, 34, 12, 0.5)
    ball(c, OX, FLOOR - 60, 82, 64)
    ball(c, OX - 74, FLOOR - 13, 33, 21)
    ball(c, OX + 74, FLOOR - 13, 33, 21)
    if full:
        for side in (-1, 1):
            for k in (-1, 0, 1):
                icicle(c, OX + side * 74 + k * 17, FLOOR - 7, math.pi / 2 - k * 0.3, 15, 6)
    if stage == 2:
        return c
    hy = FLOOR - 160 - wave * 2
    if full:
        # Ears of ice like its master's plumes, horns, a crest.
        for side in (-1, 1):
            for a, long, h in ((0.32, 40, 0), (-0.08, 48, -10), (-0.5, 42, -20)):
                icicle(c, OX + side * 50, hy - 2 + h, a if side > 0 else math.pi - a, long, 11)
            icicle(c, OX + side * 32, hy - 38, -math.pi / 2 + side * 0.78, 72, 13, -side * 0.95)
        for x, long in ((-15, 34), (15, 34), (0, 48)):
            icicle(c, OX + x, hy - 46, -math.pi / 2 + x * 0.02, long, 10)
    ball(c, OX, hy, 62, 53)
    if full:
        # The scarf.
        n = 0
        for r, tone in ((15, INK), (12.6, NAVY), (11, BLUE)):
            last = None
            for k in range(17):
                u = k / 8 - 1
                p = OX + u * 58, FLOOR - 108 + 13 * (1 - u * u) + 2
                if last:
                    near_line(c, *last, *p, r, tone)
                last = p
        for k in range(-4, 5):
            u = k / 4.6
            x, y = OX + u * 58, FLOOR - 108 + 13 * (1 - u * u) + 2
            near_line(c, x - 2, y - 8, x + 2, y + 8, 2.6, ICE if k % 2 else AZURE)
        for off, tone in ((0, INK), (2.4, NAVY), (4, BLUE)):
            fl = 5 * wave
            c.poly([(OX - 40 + off, FLOOR - 104 + off * 0.4), (OX - 16 - off, FLOOR - 98 + off * 0.4), (OX - 60 - off * 0.6 + fl, FLOOR - 40 - off), (OX - 94 + off + fl, FLOOR - 48 - off * 0.4)], tone)
        for t in (0.3, 0.62):
            near_line(c, OX - 40 - 50 * t + 4, FLOOR - 104 + 54 * t, OX - 20 - 42 * t, FLOOR - 98 + 56 * t, 2.6, ICE)
        for k in range(4):
            near_line(c, OX - 88 + k * 8.6 + 5 * wave, FLOOR - 45 + k * 1.8, OX - 91 + k * 9 + 7 * wave, FLOOR - 35 + k * 2, 2, AZURE)
        disc(c, OX - 28, FLOOR - 98, 13, ((1, INK), (0.84, BLUE), (0.5, SKY)))
    # The muzzle, eyes and mouth of coal.
    ball(c, OX, hy + 22, 38, 24)
    if full:
        for side in (-1, 1):
            x, y = OX + side * 28, hy - 10
            c.dot(x, y, 14, lambda X, Y: np.hypot((X - x) / 10, (Y - y) / 12.4) < 1, COAL)
            c.dot(x, y + 3, 14, lambda X, Y: np.hypot((X - x) / 7, (Y - y - 4) / 6.4) < 1, SOOT)
            disc(c, x - 3, y - 5, 3.8, ((1, WHITE),))
            disc(c, OX + side * 11, hy + 12, 3.8, ((1, COAL),))
            near_line(c, x - side * 9, y - 17, x + side * 9, y - 20, 2.4, NAVY)
        for k in range(-3, 4):
            disc(c, OX + k * 9, hy + 33 - 0.9 * k * k, 3.6, ((1, COAL), (0.4, SOOT)))
        for side in (-1, 1):
            c.poly([(OX + side * 15, hy + 34), (OX + side * 24, hy + 32), (OX + side * 20, hy + 46)], INK)
            c.poly([(OX + side * 16.4, hy + 34), (OX + side * 22.4, hy + 33), (OX + side * 20, hy + 43)], ICE)
    if crack:
        rng, lines = random.Random(3), []
        on = c.on.copy()
        for k in range(9 if crack > 1 else 5):
            x, y, a = OX + rng.uniform(-14, 14), FLOOR - rng.uniform(70, 170), k * 2.4
            for n in range(7 if crack > 1 else 5):
                b = a + rng.uniform(-0.8, 0.8)
                q = x + math.cos(b) * 17, y + math.sin(b) * 17
                lines.append((x, y, *q))
                x, y = q
        r = 2.4 if crack > 1 else 1.4
        for more, tone in ((r + 1.5, NAVY), (r, SKY if crack > 1 else BLUE), (r * 0.5, WHITE if crack > 1 else BLUE)):
            for line in lines:
                near_line(c, *line, more, tone)
        c.on &= on
    return c


def apart(src, q, size=27):
    """The figure in lumps that fly outwards and fall, each on its own way."""
    rng, out = np.random.default_rng(7), Canvas()
    n = 440 // size + 2
    px, py, luck = rng.random((n, n)), rng.random((n, n)), rng.random((n, n))
    gx, gy = (XX // size).astype(int), (YY // size).astype(int)
    near, nxt, who = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, n - 1), np.clip(gy + dy, 0, n - 1)
            d = np.hypot(XX - (gx + dx + px[iy, ix]) * size, YY - (gy + dy + py[iy, ix]) * size)
            closer = d < near
            nxt = np.where(closer, near, np.minimum(nxt, d))
            who, near = np.where(closer, iy * n + ix, who), np.where(closer, d, near)
    keep = src.on & (nxt - near > 1 + 11 * q ** 1.4)
    for k in np.unique(who[keep]):
        own = luck.ravel()[k]
        if own < q * 0.8 - 0.22:
            continue
        ys, xs = np.nonzero(keep & (who == k))
        x, y = xs.mean() - OX, ys.mean() - (FLOOR - 80)
        dx, dy = x * 0.62 * q * (0.6 + 0.7 * own), y * 0.4 * q - 34 * q + 96 * q * q
        tx, ty = np.round(xs + dx).astype(int), np.round(ys + dy).astype(int)
        ok = (tx > 3) & (tx < 436) & (ty > 3) & (ty < 436)
        out.rgb[ty[ok], tx[ok]], out.on[ty[ok], tx[ok]] = src.rgb[ys[ok], xs[ok]], True
    return out


def dragon(i):
    if i < 8:
        c = figure((1, 2, 3, 4, 4, 4, 4, 4)[i], (0, 0, 0, 1.6, 0, 1, 0, 1)[i], (0, 0, 0, 0, 0, 0, 1, 2)[i])
    else:
        c = apart(figure(4, 1, 2 if i < 11 else 1), (0.12, 0.32, 0.52, 0.7, 0.86, 1)[i - 8])
    c.ink(INK)
    return c


def drift(i):
    c = Canvas()
    g = (0.4, 0.75, 1, 1, 1, 1, 1)[i]
    for n in range(13):
        u = (n / 12 - 0.5) * 2
        r = (8 + 14 * abs(u) ** 1.5 + 2.6 * math.sin(n * 2.3)) * g
        ball(c, OX + u * 116, OY + 6 - 15 * u * u, r * 1.3, r * 0.8, False)
    if i > 3:
        c.on &= shards((i - 3) * 0.25, 15, 2)
    c.ink(NAVY)
    return c


def billow(c, puffs, tones):
    for share, dx, dy, tone in zip((1.08, 0.95, 0.74, 0.46), (0, -0.04, -0.13, -0.24), (0.08, -0.07, -0.24, -0.44), tones):
        for x, y, r in puffs:
            disc(c, x + dx * r, y + dy * r, r * share, ((1, tone),), 0.94)
            if share < 0.9:
                disc(c, x + (dx + 0.42) * r, y + (dy + 0.1) * r, r * share * 0.62, ((1, tone),), 0.9)


def gust(i):
    c, rng = Canvas(), random.Random(5)
    r = (9, 15, 21, 25, 24, 18)[i]
    puffs = [(OX, OY, r)] + [(OX + math.cos(k * 1.05 + i * 0.5) * r * 0.86, OY + math.sin(k * 1.05 + i * 0.5) * r * 0.78, r * rng.uniform(0.44, 0.7)) for k in range(6)]
    billow(c, puffs, (AZURE, LILAC, SNOW, WHITE))
    if 0 < i < 4:
        star(c, OX - r * 0.3, OY - r * 0.1, r * 0.42, i)
    if i > 3:
        c.on &= shards((i - 3) * 0.3, 12, 3)
    c.ink(BLUE)
    return c


def spear(angle):
    c, a = Canvas(), math.radians(angle)
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    for off, far in ((-9, -14), (9, -20)):
        icicle(c, *p(far, off), a, 24, 4)
    whole = [p(-30, 0), p(-12, -8), p(34, 0), p(-12, 8)]
    c.poly([p(-34, 0), p(-13, -10.4), p(39, 0), p(-13, 10.4)], INK)
    c.poly(whole, BLUE)
    upper = -8 if math.cos(a) >= 0 else 8
    c.poly([p(-30, 0), p(-12, upper), p(34, 0)], SKY)
    c.poly([p(-24, upper * 0.2), p(-12, upper * 0.8), p(14, upper * 0.2)], WHITE)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(18)
    r = (36, 66, 82, 94, 104, 112, 118)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.08, 0.08)
        start = r * (0.16 if i < 2 else 0.56 + 0.055 * i)
        icicle(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.55, 0.95) * (1, 1, 0.92, 0.78, 0.6, 0.44, 0.28)[i], (10, 12, 11, 9, 7, 5, 3.4)[i], 0, k % 2 == 0)
    if i < 2:
        disc(c, OX, OY, r * 0.72, ((1, SKY), (0.84, ICE), (0.6, WHITE)), 0.92)
    c.ink(INK)
    return c


def cloud(i):
    c, rng = Canvas(), random.Random(41)
    ring, fat = (68, 79, 89, 97, 104, 110, 115, 119)[i], (24, 31, 33, 31, 26, 19, 12, 6)[i]
    puffs = []
    for k in range(30):
        a = k / 30 * math.tau + rng.uniform(-0.12, 0.12)
        s = (rng.uniform(0.88, 1.2) if k % 3 == 0 else rng.uniform(0.44, 0.78)) * (0.78 if math.sin(a) > 0.3 else 1.04)
        far = ring * (1 if k % 3 == 0 else rng.choice((0.9, 1.0, 1.22)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.8 - 6, fat * s))
    billow(c, puffs, (BLUE, LILAC, PALE, WHITE))
    for k, (x, y, r) in enumerate(puffs):
        if k % 5 == 2 and r > 6:
            star(c, x, y - r * 0.2, min(10, r * 0.7))
    c.ink(NAVY)
    return c


def star(c, x, y, r, turn=0.0):
    """A snowflake with six arms."""
    for w, tone in ((max(1.6, r * 0.2) + 1.4, BLUE), (max(1, r * 0.15), WHITE)):
        for k in range(6):
            a = turn + k * math.pi / 3
            ex, ey = x + math.cos(a) * r, y + math.sin(a) * r
            near_line(c, x, y, ex, ey, w, tone)
            for s in (-1, 1):
                near_line(c, x + math.cos(a) * r * 0.58, y + math.sin(a) * r * 0.58, x + math.cos(a + s * 0.42) * r * 0.92, y + math.sin(a + s * 0.42) * r * 0.92, w * 0.8, tone)


def flake(i):
    c = Canvas()
    star(c, OX, OY, (13, 13, 10, 7)[i], (0, 0.5, 0.2, 0.7)[i])
    c.ink(NAVY)
    return c


def crystal(i):
    c, a = Canvas(), i * math.pi / 4 + 0.3
    icicle(c, OX, OY, a, 15, 6)
    icicle(c, OX, OY, a + math.pi, 10, 6)
    c.ink(INK)
    return c


def lump(i):
    c, a = Canvas(), i * 1.4
    for dx, dy, r in ((0, 0, 10), (math.cos(a) * 7, math.sin(a) * 6, 7), (math.cos(a + 2.4) * 7, math.sin(a + 2.4) * 6, 6)):
        ball(c, OX + dx, OY + dy, r, r * 0.9, False)
    c.ink(NAVY)
    return c


def main():
    counts = {'dragon': (dragon, 14), 'drift': (drift, 7), 'gust': (gust, 6), 'burst': (burst, 7), 'cloud': (cloud, 8), 'flake': (flake, 4), 'crystal': (crystal, 4), 'lump': (lump, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('snow-dragon', {**clips, **{f'spear-{a}': [(spear, a)] for a in ANGLES}})


if __name__ == '__main__':
    main()
