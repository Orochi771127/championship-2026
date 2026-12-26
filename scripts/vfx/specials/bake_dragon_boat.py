"""Bakes the dragon boat of the walrus captain's special (AW15, move 353) into the pixel part pack `dragon-boat`.

    python scripts/vfx/specials/bake_dragon_boat.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  boat-<way>        a boat of water with golden rails, six oars and a carved golden dragon's head with tusks and coral horns; its
                    bow to R, DR, D, UR, U: one stroke of the oars (4), half in the water (1), falls back into water (2); 7 each
  halberd           an oar that stands up out of the water (2), its blade runs full of water to a halberd (2), leans back (1), comes
                    down to the right (2), lies (1), goes to water (3); 11. Its foot is 75 left of and 140 under the pivot
  swell             a patch of water that wells up: spreads (3), ripples (3), draws together (3); 9
  crown-back, -front     the blow: water thrown up in a ring, behind and before the foe (6 each)
  drop, foam        what flies (4 each)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, NAVY, BLUE, AZURE, CYAN, ICE, WHITE = rgb('0c0c20', '1c2058', '2a3a9c', '2c62d8', '2f9cf4', '6cd6ff', 'c0f4ff', 'ffffff')
UMBER, BRONZE, GOLD, SUN, PALE = rgb('6c3c1c', 'b4742c', 'f2aa44', 'ffca72', 'fff0bc')
RUST, CORAL, PEACH = rgb('98301c', 'f8642e', 'ffa870')
GREY, SNOW = rgb('8c88a8', 'dcd8ea')
WATER, BRIGHT, FOAM = (NAVY, BLUE, AZURE, CYAN, ICE), (BLUE, AZURE, CYAN, ICE, WHITE), (AZURE, CYAN, ICE, WHITE, WHITE)
TRIM, CLOTH, REEF, TUSK = (UMBER, BRONZE, GOLD, SUN, PALE), (INK, NIGHT, NAVY, BLUE, AZURE), (RUST, RUST, CORAL, CORAL, PEACH), (GREY, GREY, SNOW, WHITE, WHITE)
UP = np.array((0, 1.0, 0))
WAYS = {'R': 12, 'DR': 48, 'D': 82, 'UR': -40, 'U': -80}


def surface(s, fn, n, m, tones, who, rows=None, both=None, away=None):
    """A bent surface: `fn(u, v)` for u, v from 0 to 1 gives its points; `away`: a function of the points, from where they look away."""
    u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m), indexing='ij')
    p = fn(u, v)
    normal = np.cross(np.gradient(p, axis=0), np.gradient(p, axis=1)).reshape(-1, 3)
    p = p.reshape(-1, 3)
    if away is not None:
        normal *= np.where((normal * (p - away(p))).sum(1) < 0, -1, 1)[:, None]
    s.sheet(p, normal, tones, who, rows=rows(u.ravel(), v.ravel()) if rows else None, both=both)


def boat(way, i):
    a, sunk = math.radians(WAYS[way]), 46 if i == 4 else 0
    s = Scene(INK, .46, 0)
    A, S = np.array((math.cos(a), 0, math.sin(a))), np.array((-math.sin(a), 0, math.cos(a)))
    at = lambda f, z, u: A * f + S * z + UP * (u - sunk)
    beam = lambda q: 35 * (1 - np.abs(q) ** 2.6) ** .7
    top = lambda q: 31 + 25 * np.abs(q) ** 2.6
    many = lambda f, z, u: f[..., None] * A + z[..., None] * S + (u - sunk)[..., None] * UP
    for side in (-1, 1):  # the hull: water that runs along it in bands
        surface(s, lambda u, v: many((u * 2 - 1) * 104, side * beam(u * 2 - 1) * np.sin(v * math.pi / 2) ** .7, top(u * 2 - 1) * (1 - np.cos(v * math.pi / 2)) ** .9), 520, 170, (WATER, BRIGHT, FOAM), 1,
                rows=lambda u, v: np.where(np.abs(v - .55 - .09 * np.sin(u * 19 - i * 1.57)) < .055, 2, np.where(np.abs(v - .74 - .07 * np.sin(u * 23 - i * 1.57 + 2)) < .035, 1, 0)), away=lambda p: at(0, 0, 60)[None])
        rail = [at(q * 104, side * beam(q), top(q)) for q in np.linspace(-1, 1, 30)]
        s.limb(rail, [4.4] * 30, 2, TRIM)
    surface(s, lambda u, v: many((u * 2 - 1) * 98, beam(u * 2 - 1) * (v * 2 - 1) * .95, top(u * 2 - 1) - 11), 420, 170, (CLOTH, WATER), 3, rows=lambda u, v: ((v * 6) % 1 < .16).astype(int), away=lambda p: p - UP)
    for f in (-54, -18, 18, 54):
        s.block(at(f, 0, top(f / 104) - 5), (A * 5, S * beam(f / 104) * .92, UP * 3), TRIM, 4 + f // 36 % 2, 6)
    # The oars: forward and in, through the water, out, back through the air.
    sweep, lift = ((-26, -3), (10, -4), (34, 4), (4, 24), (4, 22), (20, 8), (20, 8))[i]
    for side in (-1, 1):
        for n, f in enumerate((-52, -6, 40)):
            b, t = beam(f / 104), top(f / 104)
            grip, tip = at(f, side * (b - 14), t + 10), at(f - sweep, side * (b + 50), max(4, 6 + lift) + sunk * .7)
            d = unit(tip - grip)
            s.limb([grip, grip * .62 + tip * .38], (3, 3), 10 + n + side * 3, CLOTH)
            s.limb([grip * .62 + tip * .38, tip], (3.2, 3.2), 10 + n + side * 3, TRIM)
            w = unit(np.cross(d, UP))
            m = np.cross(w, d)
            s.egg(tip + d * 14, (d * 23, w * 11, m * 4), TRIM, 20 + n + side * 3)
            s.egg(tip + d * 15 + m * 2.4, (d * 15, w * 6, m * 3), CLOTH, 20 + n + side * 3)
        for f in (-76, -29, 17, 64):  # golden bosses with a blue stone on its side
            q = f / 104
            s.egg(at(f, side * (beam(q) * .97), top(q) * .62), (A * 8.4, UP * 8.4, S * 6), TRIM, 30)
            s.egg(at(f, side * (beam(q) * .97 + 5), top(q) * .62), 4.2, BRIGHT, 31)
    # The dragon: a neck of gold with blue plates, a carved head with a captain's tusks.
    neck = [at(*p) for p in ((92, 0, 40), (110, 0, 58), (118, 0, 80), (112, 0, 104), (120, 0, 122))]
    s.limb(neck, (19, 17, 15, 14, 15), 40, TRIM, 1.2)
    for k, (f, u) in enumerate(((94, 66), (102, 84), (97, 106))):
        s.spike(at(f, 0, u), -A + UP * .5, 26, 9, 41 + k, CLOTH if k % 2 else BRIGHT, bend=UP * 9)
    for q, r in ((neck[1], 17.5), (neck[2] - UP * 2, 15.5), (neck[3] - UP * 3, 14.5)):  # rings of coral round it
        for b in np.linspace(0, math.tau, 26, endpoint=False):
            s.egg(q + S * math.cos(b) * r + (A * .8 - UP * .3) * math.sin(b) * r, 3.4, REEF, 44)
    skull = at(126, 0, 130)
    s.egg(skull, (A * 21, UP * 16, S * 16), TRIM, 46)
    s.block(skull + A * 24 - UP * 1, (A * 19, UP * 8, S * 12), TRIM, 47, 4)
    s.block(skull + A * 17 - UP * 14, (A * 17, UP * 4.4, S * 9.5), TRIM, 48, 4)
    s.egg(skull + A * 42 + UP * 5, (A * 6, UP * 6, S * 11), TRIM, 49)
    s.limb([skull + A * 8 + UP * 15, skull + A * 30 + UP * 9], (5, 3), 58, CLOTH)
    for side in (-1, 1):
        s.egg(skull + A * 9 + S * side * 13 + UP * 5, (A * 6.5, UP * 5.5, S * 5), BRIGHT, 50)
        s.egg(skull + A * 11 + S * side * 17 + UP * 5, 2.6, (INK,) * 5, 51)
        s.spike(skull + A * 32 + S * side * 11 - UP * 7, -UP + A * .22, 34, 6, 52 + side, TUSK, bend=A * 9)
        s.limb([skull + S * side * 9 + UP * 12, skull - A * 14 + S * side * 17 + UP * 28, skull - A * 24 + S * side * 20 + UP * 50], (6, 5, 3.4), 55 + side, REEF)
        s.limb([skull - A * 14 + S * side * 17 + UP * 28, skull - A * 1 + S * side * 23 + UP * 45], (4.4, 3), 55 + side, REEF)
        s.limb([skull - A * 20 + S * side * 19 + UP * 40, skull - A * 40 + S * side * 23 + UP * 46], (4, 2.8), 55 + side, REEF)
        for k in range(3):
            s.spike(skull - A * 12 + S * side * 12 - UP * (k * 9 - 4), -A + S * side * .5 + UP * (.5 - k * .4), 34 - k * 4, 8, 60 + k + side * 3, CLOTH if k % 2 == 0 else BRIGHT, bend=UP * 8)
    # The stern: a wave that curls up and forward.
    tail = [at(*p) for p in ((-92, 0, 42), (-112, 0, 58), (-122, 0, 82), (-114, 0, 106), (-96, 0, 112))]
    s.limb(tail, (18, 16, 13, 10, 6), 70, WATER, 1.2)
    for k, (f, u) in enumerate(((-118, 62), (-130, 84), (-122, 110), (-100, 118))):
        s.spike(at(f, 0, u), (-A + UP * (.2 + k * .5)), 26 - k * 2, 8, 71 + k, FOAM, bend=UP * 8 + A * k * 3)
    # Foam along the waterline and at the bow.
    rng = random.Random(i % 4 + 3)
    for side in (-1, 1):
        for q in np.linspace(-.94, .97, 17):
            s.egg(at(q * 106, side * (beam(q * .98) * .62 + 7), sunk + rng.uniform(0, 5)), rng.uniform(6, 10.5) * (1.3 if i == 4 else 1), FOAM if rng.random() < .5 else BRIGHT, 80)
        for k in range(3):
            s.spike(at(92 - k * 13, side * (15 + k * 6), sunk + 3), S * side - A * .7 + UP * .8, rng.uniform(26, 38), 10, 81 + k, FOAM, bend=-UP * 16)
    c = s.canvas()
    if i > 4:
        c.on &= shards((.3, .68)[i - 5], 30, 5)
        for k in range(26):
            f, u = rng.uniform(-1, 1), rng.uniform(0, 1)
            x, y = s.flat(at(f * 110, rng.uniform(-30, 30), 6 + u * (60, 34)[i - 5]))
            tongue(c, x, y, math.pi / 2 + f * .3, rng.uniform(18, 34), rng.uniform(5, 9), 3 * f, (BLUE, AZURE, ICE))
        c.ink(INK)
    return c


LEAN = (0, 0, 0, 0, -15, 34, 70, 88, 88, 88, 88)


def halberd(i):
    c, a = Canvas(), math.radians(LEAN[i])
    bx, by = OX - 75, OY + 140
    U, V = (XX - bx) * math.sin(a) - (YY - by) * math.cos(a), (XX - bx) * math.cos(a) + (YY - by) * math.sin(a)
    p = lambda u, v: (bx + u * math.sin(a) + v * math.cos(a), by - u * math.cos(a) + v * math.sin(a))
    lit = 1 if LEAN[i] < 45 else -1  # the side of the shaft to the light: its left, and above when it lies
    drop = (110, 40)[i] if i < 2 else 0
    U = U + drop
    fill = (0, 0, .55, 1)[i] if i < 4 else 1  # how much of the blade is water already
    seen = (U - drop > 0)
    on = lambda mask, colour: c.put(mask & seen, colour)
    # The shaft: blue cloth between bands of gold.
    for half, off, k in ((6.4, 0, 0), (4.6, -1 * lit, 1), (2, -2.6 * lit, 2)):
        row = (np.abs(V - off) < half) & (U < 190)
        on(row, (NIGHT, NAVY, BLUE)[k])
        gold = (U % 46 < 13) | (U > 168)
        on(row & gold, (BRONZE, GOLD, PALE)[k])
    if fill < 1:  # the oar's blade
        for share, tone in ((1, BRONZE), (.86, GOLD), (.7, SUN), (.56, NIGHT), (.42, NAVY)):
            k = np.clip((U - 178) / 78, 0, 1)
            on((U > 178) & (U < 178 + 78 * (.5 + share / 2)) & (np.abs(V + (1 - share) * 2) < 19 * share * np.sin(np.clip(k + .06, 0, 1) ** .7 * math.pi) ** .45), tone)
    if fill > 0:
        grow = .62 + .38 * fill
        # The blade: a moon of water, foam along its edge, turned to the side it falls to.
        du, dv = (U - 208) / grow, V / grow
        d, hollow = np.hypot(du, dv - 6), np.hypot(du * .92, dv + 44)
        blade = (d < 66) & (hollow > 58) & (dv > 0)
        run = 2.4 * np.sin(np.arctan2(du, dv) * 9 + i)
        for depth, tone in ((0, WHITE), (6, ICE), (12, CYAN), (22, AZURE), (36, BLUE), (48, NAVY)):
            on(blade & (d < 66 - depth + run * (depth > 0)), tone)
        on(blade & (np.abs(d - 47 - run) < 1.6), CYAN)
        on(blade & (np.abs(d - 30 + run) < 1.6), AZURE)
        # The hook behind, the point on top.
        for tone, k in ((AZURE, 1), (CYAN, .7), (ICE, .36)):
            w = np.clip(-dv / 52, 0, 1)
            on((dv < 0) & (dv > -52 * (.4 + .6 * k)) & (np.abs(du + 26 * w * w) < 17 * k * (1 - w) ** .7), tone)
            t = np.clip((du - 18) / 58, 0, 1)
            on((du > 18) & (du < 18 + 58 * (.4 + .6 * k)) & (np.abs(dv) < 15 * k * np.sin(np.clip(t * .82 + .18, 0, 1) * math.pi) ** .8), (BLUE, CYAN, WHITE)[(1, .7, .36).index(k)])
        # The golden collar with its stone.
        for half, long, tone, off in ((13, 21, UMBER, 0), (11, 19, GOLD, 0), (6, 17, SUN, -3 * lit)):
            on((np.abs(V - off) < half) & (np.abs(U - 206) < long) & (np.abs(V - off) + np.abs(U - 206) < half + long - 5), tone)
        for r, tone in ((9.5, UMBER), (8, BLUE), (6, AZURE)):
            on(np.hypot(U - 206, V) < r, tone)
        x, y = p(206 - drop, 0)
        disc(c, x - 2, y - 2, 2.6, ((1, WHITE),))
    c.ink(INK)
    if i in (5, 6):  # water torn off by the swing
        t = Canvas()
        for k in range(8):
            r, back = 150 + k * 16, math.radians(LEAN[i] - 14 - 3 * (k % 3))
            x, y = bx + r * math.sin(back), by - r * math.cos(back)
            tongue(t, x, y, back + math.pi, 60 + 9 * (k % 3) + k * 3, 9, 18, (BLUE, AZURE, ICE) if k % 2 else (AZURE, CYAN, WHITE))
        t.ink(INK)
        t.on &= ~c.on
        c.put(t.on, INK)
        c.rgb[t.on] = t.rgb[t.on]
    if i < 3:  # what it pulls up with it
        for k in range(7):
            u = k / 3 - 1
            tongue(c, bx + u * 20, by + 8 - 5 * u * u, -math.pi / 2 + u * .7, (54, 40, 22)[i] * (1.1 - .4 * abs(u)), 8, 8 * u, (BLUE, AZURE, ICE))
        c.ink(INK)
    if i > 7:
        c.on &= shards((i - 7) * .27, 26, 4)
        rng = random.Random(i)
        for k in range(16 - (i - 8) * 4):
            x, y = p(rng.uniform(20, 262), rng.uniform(-8, 30))
            disc(c, x, y + rng.uniform(-4, 12), rng.uniform(3, 7) * (1 - .2 * (i - 8)), ((1, BLUE), (.7, CYAN), (.34, WHITE)))
        c.ink(INK)
    return c


def swell(i):
    c = Canvas()
    r = (48, 88, 116, 124, 127, 123, 104, 72, 34)[i]
    a, d = np.arctan2((YY - OY) / .48, XX - OX), np.hypot(XX - OX, (YY - OY) / .48)
    edge = r * (1 + .06 * np.sin(a * 5 + 1) + .05 * np.sin(a * 9 - i * .9) + .03 * np.sin(a * 15 + i * 1.5))
    for share, tone in ((1, ICE), (.93, AZURE), (.86, BLUE), (.7, NAVY), (.46, BLUE)):
        c.put(d < edge * share, tone)
    for q, half, tone in ((.78, .022, CYAN), (.58, .025, AZURE), (.33, .04, AZURE), (.3, .018, CYAN)):
        c.put((np.abs(d / edge - q - .025 * np.sin(a * 6 + i * 1.2)) < half) & (np.sin(a * 3 + q * 17 + i * 1.1) > -.2), tone)
    c.ink(INK)
    for k in range(9):  # it boils
        b = k * 2.4 + .4
        x, y = OX + math.cos(b) * r * .62 * ((k % 3 + 1) / 3), OY + math.sin(b) * r * .3 * ((k % 3 + 1) / 3)
        long = (22, 34, 30, 16, 12, 16, 12, 10, 6)[i] * (1 if (k + i) % 3 else 1.4)
        tongue(c, x, y + 4, -math.pi / 2 + .2 * math.sin(k), long, 7, 3 * math.sin(k * 2), (AZURE, CYAN, WHITE))
    c.ink(INK)
    return c


def crown(row, i):
    c, rng = Canvas(), random.Random(3 if row == 'back' else 8)
    r, high = (62, 88, 104, 114, 122, 128)[i], (150, 196, 178, 130, 78, 34)[i]
    jets = []
    for k in range(15):
        u = (k / 14) * 2 - 1
        b = math.pi * (1 + (u + 1) / 2) if row == 'back' else math.pi * (1 - u) / 2
        x, y = OX + math.cos(b) * r, OY + 60 + math.sin(b) * r * .4
        tall = high * (.62 + .38 * math.cos(u * 1.4)) * rng.uniform(.66, 1.08) * (1 if row == 'back' else .3)
        jets.append((y, x, -math.pi / 2 + math.cos(b) * (.3 + .1 * i), tall, (19, 20, 17, 14, 11, 7)[i] * (1 if row == 'back' else .72), math.cos(b) * (14 + 9 * i), k))
    for y, x, turn, tall, wide, curl, k in sorted(jets):
        tongue(c, x, y, turn, tall, wide, curl, (NAVY, AZURE, ICE) if k % 2 else (BLUE, CYAN, WHITE))
        d = tall * (1.02 + .05 * i)
        if y - d > 12:
            disc(c, x + math.cos(turn) * d - math.sin(turn) * curl, y + math.sin(turn) * d, (6, 6.6, 6, 5, 4.4, 3)[i] * rng.uniform(.7, 1.1), ((1, AZURE), (.66, ICE)))
    if i < 4:  # the foam it stands in
        for k in range(17):
            b = math.pi * (k / 16) + (math.pi if row == 'back' else 0)
            disc(c, OX + math.cos(b) * r, OY + 60 + math.sin(b) * r * .4, rng.uniform(7, 12) * (1 - .16 * i), ((1, AZURE), (.8, CYAN), (.5, WHITE)))
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (10, 8.4, 6.6, 4.6)[i]
    a = (.9, 1.2, 1.6, 2)[i]
    tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a + math.pi, r * 3.1, r, 2, (BLUE, AZURE, CYAN))
    disc(c, OX + math.cos(a) * r * .3, OY + math.sin(a) * r * .3, r, ((1, BLUE), (.8, AZURE), (.5, CYAN)))
    disc(c, OX - r * .2, OY - r * .14, r * .32, ((1, WHITE),))
    c.ink(INK)
    return c


def foam(i):
    c, r = Canvas(), (15, 14, 11, 7)[i]
    for k in range(5 - i // 2):
        b = k * 2.5 + i
        disc(c, OX + math.cos(b) * r * .62, OY + math.sin(b) * r * .42, r * (.5 + .16 * (k % 2)), ((1, AZURE), (.8, ICE), (.5, WHITE)))
    c.ink(INK)
    return c


def main():
    counts = {'halberd': (halberd, 11), 'swell': (swell, 9), 'drop': (drop, 4), 'foam': (foam, 4)}
    bake('dragon-boat', {**{f'boat-{way}': [(boat, way, i) for i in range(7)] for way in WAYS}, **{f'crown-{row}': [(crown, row, i) for i in range(6)] for row in ('back', 'front')}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
