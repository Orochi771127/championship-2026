"""Bakes the stone egg of the blazing-crest rooster's special (MA30, move 208) into the pixel part pack `stone-egg`.

    python scripts/vfx/specials/bake_stone_egg.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  tiles      the floor turns to slabs of stone, from the middle outwards (5), lies (1), goes to pieces (3); 9
  egg        behind the foe, the pivot is 90 above the floor: two half shells rise and close (4), closed (1), the carved eye
             over its opening lights up (2), cracked (2), flies to pieces (5); 14
  cup        the edge of the shell before the feet of the foe: rises and closes (4), lies (1), to pieces (3); 8
  head       a giant rooster's head, the tip of its beak is 80 to the right of the pivot and 60 below it: comes together (3), looks (2), draws back (1), pecks (1),
             the beak is in (1), goes to feathers (4); 12
  burst      the blow: splinters of shell and light, hollow (7)
  shard, plume, dust   what flies (4, 4 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, SOOT, STONE, SLATE, ASH, BONE, CHALK = rgb('17131c', '2a2530', '433e4a', '635e68', '8b8589', 'b3aca8', 'd6cec2', 'f4eee0')
WINE, CRIMSON, RED, CORAL = rgb('5e0f1e', 'a8182a', 'f52c38', 'ff7a64')
RUST, AMBER, GOLD, SUN, WHITE = rgb('8a4a10', 'd98a16', 'ffc526', 'ffea82', 'ffffff')
COAL, IRON, CREAM = rgb('252029', '4a4250', 'f3dfb0')
FLOOR = OY + 90
FOOT, TALL, HALF = FLOOR + 14, 232, 99


def girth(h):
    """Half the width of the egg at a share `h` of its height."""
    q = np.where(h < 0.4, (0.4 - h) / 0.4, (h - 0.4) / 0.6)
    return HALF * np.sqrt(np.clip(1 - np.abs(q) ** np.where(h < 0.4, 2.0, 1.72), 0, 1))


def tiles(i):
    c = Canvas()
    reach = (0.3, 0.55, 0.78, 0.94, 1, 1, 1, 1, 1)[i]
    for row in range(-4, 5):
        for col in range(-6, 7):
            rng = random.Random(row * 31 + col * 7 + 400)
            x, y = (col + (row % 2) * 0.5) * 32, row * 14.4
            far = math.hypot(x / 172, y / 64) + rng.uniform(-0.09, 0.09)
            if far > reach:
                continue
            new = far > reach - 0.2 and i < 4
            lift = 5 if new else 1.5 if rng.random() < 0.3 else 0
            corner = [(x + dx + rng.uniform(-2, 2), y + dy + rng.uniform(-1.2, 1.2)) for dx, dy in ((-14.5, -5.6), (12.5, -6.2), (15, 5.4), (-13, 6))]
            p = [(OX + a, OY + b - lift) for a, b in corner]
            down = [(a, b + 5 + lift) for a, b in p]
            c.poly([p[3], p[2], down[2], down[3]], SOOT)
            c.poly([p[2], p[1], down[1], down[2]], NIGHT)
            tone = (SLATE, ASH, SLATE, STONE)[rng.randrange(4)]
            c.poly(p, GOLD if new and i < 3 else tone)
            lit = SUN if new and i < 3 else BONE if tone is ASH else ASH if tone is SLATE else SLATE
            near_line(c, *p[0], *p[1], 1.3, lit)
            near_line(c, *p[0], *p[3], 1, lit)
            if rng.random() < 0.45:
                q = p[0][0] + rng.uniform(8, 20), p[0][1] + 1
                near_line(c, *q, q[0] + rng.uniform(-5, 5), q[1] + 6, 0.8, SOOT)
    if i > 5:
        c.on &= shards((i - 5) * 0.27, 20, 3)
    c.ink(INK)
    return c


def zigzag(x, step, high, salt=0.0):
    return high * (np.abs((x / step + salt) % 1 - 0.5) * 2 + 0.5 * np.abs((x / step * 0.61 + salt * 2) % 1 - 0.5) * 2)


def opening(x):
    """The hole in the front: how far up and down it goes at `x`."""
    k = np.clip(1 - np.abs(x / 64) ** 2.4, 0, 1)
    top = 40 + 104 * k ** 0.7 + zigzag(x, 23, 15, 0.2)
    return np.where(np.abs(x) < 64, top, 0)


def carve(c, on, x, y, lit):
    """The carved eye above the opening."""
    cx, cy = 0, FOOT - 0.835 * TALL
    X, Y = x - cx, y - cy
    lid = 15 * np.clip(1 - np.abs(X / 34) ** 1.8, 0, 1)
    rim = on & (np.abs(X) < 38) & (np.abs(Y) < lid + 5)
    c.put(rim, SOOT)
    c.put(rim & (np.abs(Y + 1.5) < lid + 2.5), BONE if lit else ASH)
    eye = on & (np.abs(X) < 33) & (np.abs(Y) < lid)
    c.put(eye, INK if lit < 2 else WINE)
    if lit:
        r = np.hypot(X, Y)
        for size, tone in ((14, CRIMSON), (12, AMBER), (9.4, GOLD), (6, SUN if lit > 1 else GOLD)):
            c.put(eye & (r < size), tone)
        c.put(eye & (np.abs(X) < 2.6 - 0.12 * np.abs(Y)), INK)
    else:
        c.put(eye & (np.abs(Y) < 1.6), SOOT)
        c.put(eye & (np.hypot(X, Y) < 10), STONE)
        c.put(eye & (np.hypot(X, Y) < 6), SOOT)


def egg_body(i, front):
    c = Canvas()
    level, gap = ((0.24, 40), (0.52, 27), (0.84, 12), (1.2, 4))[i] if i < 4 else (1.2, 0)
    side = np.where(XX < OX, -1, 1)
    x = XX - OX - side * gap
    x = np.where(x * side < 0, 999, x)
    h = (FOOT - YY) / TALL
    w = girth(h)
    s = np.clip(x / np.maximum(w, 1), -1, 1)
    on = (h > 0) & (h < 1) & (np.abs(x) < w)
    on &= h < level - zigzag(XX, 27, 0.09) + 0.12 * np.abs(s)
    if front:
        on &= YY > FOOT - 25 - 34 * np.abs(s) ** 2.6 + zigzag(x, 21, 12, 0.4)
        c.put(on, STONE)
    v = (h - 0.42) * 1.7
    light = -0.52 * s + 0.62 * v + 0.55 * np.sqrt(np.clip(1 - s * s * 0.9 - v * v * 0.5, 0, 1))
    c.put(on, SOOT)
    grain = 0.05 * np.sin(XX * 0.31 + 2 * np.sin(YY * 0.17)) + 0.04 * np.sin(YY * 0.43 + XX * 0.09)
    for edge, tone in ((-0.28, STONE), (0.12, SLATE), (0.46, ASH), (0.8, BONE), (0.98, CHALK)):
        c.put(on & (light + grain > edge), tone)
    # Rows of feathers cut into the shell, and speckles.
    lat, lon = h * TALL / 25, np.arcsin(s) * 5.4
    row = np.floor(lat)
    q = np.abs((lon + (row % 2) * 0.5) % 1 - 0.5) * 2
    cut = np.abs((lat % 1) - 0.18 - 0.5 * q ** 2) < 0.055
    c.put(on & cut & (light > -0.2), STONE)
    c.put(on & cut & (light > 0.5), SLATE)
    c.put(on & cut & (light < -0.1), NIGHT)
    if front:
        lip = on & ~np.roll(on, 5, 0)
        c.put(lip, BONE)
        c.put(on & ~np.roll(on, 2, 0), CHALK)
        return c, on
    # The hole: the thick edge of the shell, then the hollow with a little light on its far wall.
    up = FOOT - YY
    hole = on & (up < opening(x))
    edge = on & (up < opening(x * 0.9) + 8) & (np.abs(x) < 71)
    c.put(edge & ~hole, INK)
    c.put(edge & ~hole & (up < opening(x * 0.92) + 5.5) & (np.abs(x) < 69), BONE)
    c.put(edge & ~hole & (x > 40) & (up < opening(x * 0.92) + 5.5) & (np.abs(x) < 69), CHALK)
    c.put(hole, INK)
    c.put(hole & (np.hypot((x - 12) / 60, (up - 62) / 82) < 0.93), NIGHT)
    c.put(hole & (np.hypot((x - 20) / 46, (up - 58) / 72) < 0.86), SOOT)
    c.put(hole & (np.hypot((x - 28) / 30, (up - 60) / 60) < 0.8), STONE)
    if i > 3:
        carve(c, on & ~hole, XX - OX, YY, (0, 1, 2, 2, 2)[min(i - 4, 4)])
    else:
        c.put(on & (np.abs(x) < 3), CHALK if i < 3 else BONE)
    top = on & ~np.roll(on, 4, 0)
    if i < 3:
        c.put(top, BONE)
    return c, on & ~hole


def crack(c, shell, n, r, seed):
    """Cracks that run down from where the beak went in."""
    rng, whole = random.Random(seed), Canvas()
    whole.rgb, whole.on = c.rgb.copy(), c.on.copy()
    lines = []
    for k in range(n):
        x, y, a = OX - 14, FOOT - TALL + 16, 0.15 + k * (math.pi - 0.3) / max(1, n - 1)
        for step in range(9):
            b = a + rng.uniform(-0.75, 0.75)
            a += (math.pi / 2 - a) * 0.14
            q = x + math.cos(b) * 21, y + math.sin(b) * 21
            lines.append((x, y, *q, r * (1 - step / 12)))
            x, y = q
    for more, tone in ((1.8, INK), (0, GOLD), (-1.2, WHITE)):
        for x0, y0, x1, y1, w in lines:
            if w + more > 0.5:
                near_line(c, x0, y0, x1, y1, w + more, tone)
    c.rgb[~shell], c.on = whole.rgb[~shell], whole.on


def apart(src, q, size, cx, cy, reach=0.62):
    """The picture in lumps that fly outwards and fall, each on its own way."""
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
    keep = src.on & (nxt - near > 1 + 12 * q ** 1.4)
    for k in np.unique(who[keep]):
        own = luck.ravel()[k]
        if own < q * 0.8 - 0.2:
            continue
        ys, xs = np.nonzero(keep & (who == k))
        x, y = xs.mean() - cx, ys.mean() - cy
        dx, dy = x * reach * q * (0.6 + 0.7 * own), y * 0.4 * q - 30 * q + 92 * q * q
        tx, ty = np.round(xs + dx).astype(int), np.round(ys + dy).astype(int)
        ok = (tx > 3) & (tx < 436) & (ty > 3) & (ty < 436)
        out.rgb[ty[ok], tx[ok]], out.on[ty[ok], tx[ok]] = src.rgb[ys[ok], xs[ok]], True
    return out


def egg(i):
    c, shell = egg_body(min(i, 7), False)
    if i == 7:
        crack(c, shell, 5, 1.7, 4)
    if i > 7:
        crack(c, shell, 9, 2.8, 4)
    if i > 8:
        c = apart(c, (0.12, 0.32, 0.54, 0.76, 0.97)[i - 9], 34, OX, FLOOR - 70)
    c.ink(INK)
    return c


def cup(i):
    c, _ = egg_body(min(i, 4), True)
    if i > 4:
        c = apart(c, (0.18, 0.46, 0.8)[i - 5], 26, OX, FLOOR, 0.5)
    c.ink(INK)
    return c


def head(i):
    """It looks to the right; turned about the tip of its beak."""
    c = Canvas()
    tilt = math.radians((24, 24, 24, 24, 26, 8, 56, 60, 52, 48, 46, 44)[i])
    wide = (0.16, 0.16, 0.16, 0.16, 0.2, 0.5, 0.3, 0.04, 0.05, 0.05, 0.05, 0.05)[i]  # how far the beak is open
    p = lambda x, y: (OX + 80 + x * math.cos(tilt) - y * math.sin(tilt), OY + 60 + x * math.sin(tilt) + y * math.cos(tilt))
    def plume(x, y, a, long, w, curl, tones):
        tongue(c, *p(x, y), math.radians(a) + tilt, long, w, curl, tones)
    # The comb: feathers like flames, blown back.
    comb = ((-92, -30, -190, 104, 18, 18), (-88, -36, -176, 126, 20, 26), (-80, -42, -161, 130, 20, 30), (-72, -45, -145, 112, 19, 30), (-64, -45, -126, 80, 16, 24))
    for more, tones in ((3, (INK,)), (0, (CRIMSON, RED, CORAL))):
        for x, y, a, long, w, curl in comb:
            plume(x, y, a, long + more * 2, w + more, curl, tones)
    # The neck: black feathers that end ragged.
    neck = [(-88 - 6 * k, 8 + 11 * k * (1 if k % 2 else -0.35), 172 - 13 * k, 84 - 6 * k) for k in range(5)] + [(-80, 34, 118, 58), (-94, 26, 138, 70)]
    for more, tones in ((3, (INK,)), (0, (COAL, IRON))):
        for x, y, a, long in neck:
            plume(x, y, a, long + more * 2, 19 + more, -8, tones)
    # Skull.
    x, y = p(-82, -4)
    disc(c, x, y, 47, ((1, INK), (0.94, COAL)))
    disc(c, *p(-86, -12), 40, ((1, IRON),))
    disc(c, *p(-80, -2), 40, ((1, COAL),))
    # Red skin round the eye, wattles.
    for more, tones in ((2.6, (INK,)), (0, (CRIMSON, RED))):
        plume(-56, 20, 96, 52 + 2 * more, 14 + more, -10, tones)
        plume(-72, 24, 104, 40 + 2 * more, 12 + more, -8, tones)
    disc(c, *p(-68, 0), 31, ((1, CRIMSON), (0.88, RED)))
    disc(c, *p(-74, -10), 16, ((1, CORAL),))
    # The beak: a hook of gold above, a short one below.
    low = wide * 26
    lower = [(-52, 9), (-30, 9 + low * 0.7), (-9, 7 + low * 1.3), (-28, 21 + low * 1.2), (-50, 24 + low * 0.4)]
    c.poly([p(a * 1.0 + (2 if a > -30 else -2), b + (2.4 if b > 14 else -2)) for a, b in lower], INK)
    c.poly([p(*q) for q in lower], RUST)
    c.poly([p(*q) for q in (lower[0], lower[1], lower[2], (-30, 14 + low), (-50, 16 + low * 0.3))], AMBER)
    c.poly([p(-54, -2), p(-22, 4), p(-14, 6 + low * 0.8), p(-52, 13 + low * 0.2)], WINE)
    upper = [(-60, -22), (-46, -29), (-28, -27), (-12, -17), (-3, -4), (0, 0), (-4, 16), (-10, 9), (-22, 5), (-54, 7)]
    c.poly([p(a + (2.6 if a > -30 else -1), b + (-2.8 if b < 0 else 2.4)) for a, b in upper], INK)
    c.poly([p(*q) for q in upper], AMBER)
    c.poly([p(*q) for q in ((-60, -21), (-46, -28), (-28, -26), (-12, -16), (-4, -3), (-20, -5), (-54, -3))], GOLD)
    c.poly([p(*q) for q in ((-54, -22), (-44, -26), (-28, -24), (-16, -15), (-34, -17))], SUN)
    c.poly([p(*q) for q in ((-42, -15), (-33, -16), (-35, -11))], RUST)
    # The brow of pale feathers and the evil eye under it.
    ex, ey = p(-73, -13)
    hot = i in (4, 5, 6)
    disc(c, ex, ey, 14.5, ((1, INK), (0.84, AMBER if not hot else GOLD), (0.62, GOLD if not hot else SUN), (0.36, SUN if not hot else WHITE)))
    near_line(c, *p(-73, -22), *p(-73, -4), 2.4, INK)
    for more, tones in ((2.4, (INK,)), (0, (ASH, CREAM, CHALK))):
        plume(-54, -20, -166, 62 + 2 * more, 9 + more, -10, tones)
    if hot:  # its look: a star of light
        for k in range(4):
            a = k * math.pi / 2 + 0.35
            tongue(c, ex, ey, a, 34 if i == 4 else 26, 3.4, 0, (GOLD, WHITE))
    if i < 3:
        c.on &= shards((0.72, 0.46, 0.2)[i], 26, 9)
    if i > 7:
        c = apart(c, (0.14, 0.36, 0.62, 0.9)[i - 8], 27, *p(-90, 0), 0.5)
    c.ink(INK)
    return c


def splinter(c, x, y, a, long, wide, tones):
    n = -math.sin(a) * wide, math.cos(a) * wide
    mid = x + math.cos(a) * long * 0.36, y + math.sin(a) * long * 0.36
    tip = x + math.cos(a) * long, y + math.sin(a) * long
    upper = 1 if n[0] + n[1] < 0 else -1
    c.poly([(x, y), (mid[0] + n[0], mid[1] + n[1]), tip, (mid[0] - n[0], mid[1] - n[1])], tones[0])
    c.poly([(x, y), (mid[0] + n[0] * upper, mid[1] + n[1] * upper), tip], tones[1])


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (32, 58, 76, 90, 101, 110, 117)[i]
    grow = (1, 1, 0.94, 0.8, 0.64, 0.48, 0.32)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.12 if i < 2 else 0.56 + 0.06 * i)
        stone = k % 2
        splinter(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.6, 1) * grow, (13 if stone else 9) * grow, (STONE, BONE) if stone else (AMBER, SUN))
    if i < 2:
        for share, tone in ((0.84, GOLD), (0.62, SUN), (0.42, WHITE)):
            c.poly([(OX + math.cos(k * math.pi / 8) * r * share * (1 if k % 2 else 0.66), OY + math.sin(k * math.pi / 8) * r * share * (1 if k % 2 else 0.66)) for k in range(16)], tone)
    c.ink(INK)
    return c


def shard(i):
    """A piece of the shell, bent, that turns over."""
    c, a, w = Canvas(), i * 1.1 + 0.3, (1, 0.62, 0.86, 0.5)[i]
    q = [(OX + (math.cos(a + t) * r) * w, OY + math.sin(a + t) * r) for t, r in ((0, 16), (0.9, 11), (1.8, 15), (3.1, 12), (4.2, 15), (5.3, 10))]
    c.poly(q, STONE if i % 2 else SLATE)
    c.poly([(OX + (x - OX) * 0.72 - 2, OY + (y - OY) * 0.72 - 2) for x, y in q], ASH if i % 2 else BONE)
    near_line(c, OX - 4, OY - 3, OX + 3, OY + 5, 0.9, STONE)
    c.ink(INK)
    return c


def feather(i):
    c, a = Canvas(), (0.4, 1.3, 2.3, 3.4)[i]
    tongue(c, OX - math.cos(a) * 15, OY - math.sin(a) * 15, a, 32, 7.5, (5, -5, 6, -6)[i], (CRIMSON, RED, CORAL) if i % 2 else (COAL, IRON, CRIMSON))
    c.ink(INK)
    return c


def dust(i):
    c, r = Canvas(), (8, 13, 17, 16, 11)[i]
    puffs = [(0, 0, 1), (-0.9, 0.2, 0.66), (0.9, 0.24, 0.6), (-0.3, -0.7, 0.6), (0.5, -0.56, 0.5)]
    for dx, dy, share, tone in ((0, 0, 1, STONE), (-0.08, -0.1, 0.86, ASH), (-0.2, -0.24, 0.6, BONE)):
        for x, y, s in puffs:
            disc(c, OX + (x + dx) * r, OY + (y + dy) * r * 0.8, r * s * share, ((1, tone),))
    if i > 2:
        c.on &= shards((i - 2) * 0.3, 10, 2)
    c.ink(SOOT)
    return c


def main():
    counts = {'tiles': (tiles, 9), 'egg': (egg, 14), 'cup': (cup, 8), 'head': (head, 12), 'burst': (burst, 7), 'shard': (shard, 4), 'plume': (feather, 4), 'dust': (dust, 5)}
    bake('stone-egg', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
