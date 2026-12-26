"""Bakes the snow globe of the frost-prayer mage's special (MA38, move 303) into the pixel part pack `snow-globe`.

    python scripts/vfx/specials/bake_snow_globe.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  drift             snow that gathers on the floor in the shape of a star: grows (3), lies (2), blows away (3); 8
  back              a giant snow globe with a winter's night in it, behind the foe; the pivot is the middle of the glass, 78 above
                    the floor: its foot comes up (2), the glass closes from below (3), it stands (3), storm (3), frozen (1), goes
                    to pieces (4); 16
  front             what of it is before the foe: the edge and the shine of the glass, from when it closes (3), stands (3), frost
                    creeps in from the edge while the storm blows (3), white all over and cracked (1); 10
  burst             the blow: ice and snow thrown out, hollow (7)
  gust              a streak of driven snow in the globe (4)
  flake, shard      snowflakes, pieces of the glass (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, ROYAL, AZURE, SKY, ICE, MIST, WHITE = rgb('0f1538', '1c2f86', '2f52c4', '4f8cf0', '86bcfa', 'b8e0ff', 'e0f2ff', 'ffffff')
BRONZE, OCHRE, GOLD, SUN, CREAM = rgb('6e4414', 'b27a22', 'f0b43c', 'ffdc74', 'fff6cc')
SHADE, STONE, PEARL, IVORY = rgb('6a6c96', 'a6a6c4', 'dcdaea', 'fbf8fa')
PINE, FIR, TEAL = rgb('143c50', '1f6068', '3a9088')
LOG, WALL, BOARD, ROOF = rgb('4a2830', '7e4838', 'b0704a', '8a3a4a')
R, LIP, FLAT, RIM = 126, 92, 0.3, 94


def star(c, x, y, r, tone, flat=1.0):
    """A star of four points, as on its hat."""
    c.dot(x, y, r + 1, lambda X, Y: np.sqrt(np.abs(X - x) / r) + np.sqrt(np.abs(Y - y) / (r * flat)) < 1.08, tone)


def foot(c, down=0):
    """The carved foot: white stone, a blue band with golden stars, golden mouldings, golden paws."""
    for s, px in ((-1, 96), (1, 96), (-1, 40), (1, 40)):
        x, y = OX + s * px, OY + LIP + 40 + down + 36 * math.sqrt(1 - (px / 122) ** 2)
        for r, tone, d in ((13, INK, 0), (10.6, OCHRE, 0), (8.4, GOLD, -1.6), (4, SUN, -4)):
            disc(c, x + d * .6, y + d, r, ((1, tone),), .8)
        for k in (-5, 0, 5):
            near_line(c, x + k, y + 3, x + k, y + 8, .9, BRONZE)
    for z in range(0, 57):
        r = float(np.interp(z, (0, 5, 9, 12, 16, 38, 42, 47, 50, 56), (120, 124, 120, 111, 106, 99, 102, 106, 103, 97)))
        y = OY + LIP + (56 - z) * .76 + down
        x0, x1, y0, y1 = int(OX - r - 2), int(OX + r + 3), max(0, int(y - r * FLAT - 2)), min(440, int(y + r * FLAT + 3))
        at = np.s_[y0:y1, x0:x1]
        u = (XX[at] - OX) / r
        on = np.hypot(u, (YY[at] - y) / (r * FLAT)) <= 1
        a = np.arcsin(np.clip(u, -1, 1))
        flute = .16 * np.sin(a * 21) * (16 < z < 38)
        light = .62 - .5 * u + .06 * np.sqrt(np.clip(1 - u * u, 0, 1)) + .02 * (z % 14)
        gold, blue = z in (9, 10, 11, 12, 39, 40, 41, 42), 16 <= z < 38
        tones = (BRONZE, OCHRE, GOLD, SUN, CREAM) if gold else (INK, NIGHT, ROYAL, AZURE, SKY) if blue else (SHADE, STONE, PEARL, IVORY, WHITE)
        colour = np.array(tones)[np.digitize(light + flute * .6, (.16, .42, .78, 1.02))]
        if z in (8, 13, 15, 38, 43):
            colour[:] = INK
        c.rgb[at][on], c.on[at][on] = colour[on], True
    for k in range(-4, 5):  # stars round the band, each with a stone between
        a = k * .34
        x, y = OX + math.sin(a) * 103, OY + LIP + 22 + down + math.cos(a) * 103 * FLAT
        star(c, x, y, 11.5 if k % 2 == 0 else 7, INK)
        star(c, x, y, 9.4 if k % 2 == 0 else 5, GOLD if k % 2 == 0 else SKY)
        if k % 2 == 0:
            star(c, x - .8, y - .8, 6, CREAM)


def fir(c, x, y, tall, wide):
    c.poly([(x - 3, y), (x + 3, y), (x + 3, y - 8), (x - 3, y - 8)], LOG)
    for grow, side in ((2, 0), (0, 1)):
        for k in range(4):
            top, low = y - tall + k * tall * .2 - grow, y - 5 - (3 - k) * tall * .21 + grow * .6
            w = wide * (.42 + .19 * k) + grow
            pts = [(x, top), (x + w, low), (x + w * .5, low - 3), (x, low + 3), (x - w * .5, low - 3), (x - w, low)]
            if not side:
                c.poly(pts, INK)
                continue
            c.poly(pts, FIR)
            c.poly([(x, top), (x + w, low), (x + w * .5, low - 3), (x + 1, low + 2)], PINE)
            c.poly([(x, top), (x - w, low), (x - w * .55, low - 5), (x + w * .1, top + (low - top) * .5)], WHITE)  # snow on its boughs
            c.poly([(x, top), (x + w * .72, low - 5), (x + w * .3, low - 8), (x, top + (low - top) * .4)], ICE)
            c.poly([(x - w * .7, low - 3), (x - w * .5, low - 3), (x, low + 2), (x - w * .1, low - 4)], TEAL)


def cottage(c, x, y, lit, i):
    """A log cottage under a thick roof of snow, light in its window."""
    c.poly([(x - 27, y + 2), (x - 27, y - 25), (x, y - 48), (x + 27, y - 25), (x + 27, y + 2)], INK)
    c.poly([(x - 25, y), (x - 25, y - 24), (x, y - 45), (x + 25, y - 24), (x + 25, y)], WALL)
    c.poly([(x - 25, y), (x - 25, y - 24), (x, y - 45), (x, y)], BOARD)
    for k in range(5):
        near_line(c, x - 25, y - 3 - k * 5.4, x + 25, y - 3 - k * 5.4, .7, LOG)
    c.poly([(x + 9, y - 36), (x + 9, y - 58), (x + 19, y - 58), (x + 19, y - 30)], INK)
    c.poly([(x + 11, y - 36), (x + 11, y - 56), (x + 17, y - 56), (x + 17, y - 30)], ROOF)
    c.poly([(x + 8, y - 57), (x + 20, y - 57), (x + 18, y - 62), (x + 10, y - 62)], WHITE)
    roof = [(x - 36, y - 18), (x - 34, y - 27), (x, y - 58), (x + 34, y - 27), (x + 36, y - 18), (x + 28, y - 18), (x, y - 43), (x - 28, y - 18)]
    c.poly([(p[0] * 1 + (2 if p[0] > x else -2 if p[0] < x else 0), p[1] + (2 if p[1] > y - 30 else -2)) for p in roof], INK)
    c.poly(roof, ICE)
    c.poly([(x - 36, y - 18), (x - 34, y - 27), (x, y - 58), (x + 6, y - 52), (x - 28, y - 23)], WHITE)
    glow = (OCHRE, SUN, CREAM)[lit]
    for wx, w, h in ((-13, 7, 7), (13, 0, 0)):
        if w:
            c.poly([(x + wx - w - 2, y - 7), (x + wx + w + 2, y - 7), (x + wx + w + 2, y - 23), (x + wx - w - 2, y - 23)], LOG)
            c.poly([(x + wx - w, y - 9), (x + wx + w, y - 9), (x + wx + w, y - 21), (x + wx - w, y - 21)], glow)
            near_line(c, x + wx, y - 21, x + wx, y - 9, .8, LOG)
            near_line(c, x + wx - w, y - 15, x + wx + w, y - 15, .8, LOG)
    c.poly([(x + 5, y), (x + 5, y - 19), (x + 12, y - 23), (x + 18, y - 19), (x + 18, y)], LOG)
    c.poly([(x + 7, y), (x + 7, y - 18), (x + 12, y - 21), (x + 16, y - 18), (x + 16, y)], ROOF)
    disc(c, x + 14, y - 9, 1.6, ((1, SUN),))
    for k in range(4):  # smoke from its chimney
        disc(c, x + 15 + k * 4 + 2 * math.sin(i + k), y - 66 - k * 8, 3.4 + k * 1.1, ((1, SKY), (.7, ICE)))


GROW = (0, 0, .3, .62, .9)  # how far up the glass has closed
GONE = (.12, .34, .58, .8)


def ferns(x, y, seed=0):
    """How frost grows on glass: feathers that point to the middle."""
    a, d = np.arctan2(y, x), np.hypot(x, y) / R
    big = np.abs(((a / math.tau * 13 + .5 * np.sin(d * 4 + seed)) % 1) - .5) * 2
    fine = np.abs(((d * 13 - big * 2.4 + .4 * np.sin(a * 5)) % 1) - .5) * 2
    return a, d, big, fine


def globe(i, front):
    c = Canvas()
    x, y = XX - OX, YY - OY
    d = np.hypot(x, y) / R
    up = GROW[i] if i < 5 else 1
    down = (34, 8)[i] if i < 2 else 0
    storm, broken = max(0, i - 7) if i < 11 else 3, i - 12
    if not front:
        foot(c, down)
    lip = OY + LIP + down + RIM * FLAT * np.sqrt(np.clip(1 - (x / RIM) ** 2, 0, 1))
    inside = (YY < lip) & (np.abs(x) < R)
    level = OY + 100 - up * 232 + 4 * np.sin(XX * .13 + i) + 3 * np.sin(XX * .29)
    glass = (d < 1) & inside & (YY > level)
    heap = 90 - 13 * np.cos(x * .045 + .6) * (np.abs(x) / 100) ** .8 + 2 * np.sin(x * .11)  # the snow before the foe
    base = (np.hypot(x / RIM, (YY - OY - LIP - down) / (RIM * FLAT)) < 1) if i < 2 else np.zeros_like(glass)
    if not front:
        # Night sky in bands, stars, far mountains.
        c.put(glass, INK)
        sky = glass & (d < .97)
        wave = y + 5 * np.sin(x * .04 + 1) + 3 * np.sin(x * .09 + i * .4)
        for lo, tone in ((-999, NIGHT), (-74, ROYAL), (-34, AZURE), (4, SKY)):
            c.put(sky & (wave > lo), tone if storm < 2 else {id(NIGHT): ROYAL, id(ROYAL): AZURE, id(AZURE): SKY, id(SKY): ICE}[id(tone)])
        aurora = wave + 46 + 14 * np.sin(x * .05 + i * .5)
        c.put(sky & (np.abs(aurora) < 6 + 2 * np.sin(x * .16 + i)), AZURE if storm < 2 else SKY)
        c.put(sky & (np.abs(aurora + 2) < 2.4 + np.sin(x * .16 + i)), ICE)
        rng = random.Random(5)
        for k in range(24):
            sx, sy = rng.uniform(-100, 100), rng.uniform(-116, -30)
            if math.hypot(sx, sy) < R * .9 and OY + sy > OY + 100 - up * 232 + 8:
                star(c, OX + sx, OY + sy, (3, 5, 8)[(k + i) % 3] if k % 4 == 0 else 3, CREAM if k % 3 else SUN)
        for peak, at, wide, tone, cap in ((-22, -34, 40, AZURE, WHITE), (-44, 6, 46, AZURE, WHITE), (-16, 46, 40, AZURE, WHITE), (-30, -84, 42, AZURE, WHITE), (-34, 88, 44, AZURE, WHITE)):
            edge = peak + np.abs(x - at) * (52 - peak) / wide * .74 + 3 * np.sin(x * .4)
            c.put(sky & (y > edge) & (y < 60), ROYAL if storm < 2 else SKY)
            c.put(sky & (y > edge) & (y < 60) & (x < at + 5 * np.sin(y * .3)), tone if storm < 2 else ICE)
            c.put(sky & (y > edge) & (y < peak + 24 + 6 * np.sin(x * .5)), ICE)
            c.put(sky & (y > edge) & (y < peak + 24 + 6 * np.sin(x * .5)) & (x < at), cap)
        ground = 42 + 5 * np.sin(x * .05 + 2) + 6 * (x / 100) ** 2
        s = Canvas()  # what stands on the snow; it grows with the glass
        s.put(sky & (y > ground), MIST)
        if up > .25:
            full = min(1, (up - .1) / .5)
            fir(s, OX + 38, OY + 50, 74 * full, 21)
            fir(s, OX - 103, OY + 56, 58 * full, 17)
            fir(s, OX + 96, OY + 60, 66 * full, 19)
            if full > .6:
                cottage(s, OX - 66, OY + 66, (i % 2) + 1 if i > 4 else 1, i)
            fir(s, OX + 69, OY + 72, 98 * full, 28)
        c.put(s.on & sky, INK)
        c.rgb[s.on & sky] = s.rgb[s.on & sky]
        snow = sky & (y > ground + 24 + 6 * np.sin(x * .07))
        c.put(snow, WHITE)
        c.put(snow & (y > 78 + 6 * np.sin(x * .06 + 1)), MIST)
        c.put(snow & (np.hypot(x / 52, (y - 79) / 12) < 1), ICE)  # the foe's shadow
    if not front:
        body = ((glass & (y > heap)) | base) if i > 1 else base
        c.put(body, MIST)
        c.put(body & (y - down > heap + 5 + 3 * np.sin(x * .09)), WHITE)
        c.put(body & (y - down > heap + 19 + 3 * np.sin(x * .07 + 2)) & (x > -20), ICE)
        if i > 1:
            c.put(glass & (np.abs(y - heap) < 1.2) & (np.abs(x) > 44), ICE)
    if i > 1:  # the edge of the glass, bright at the upper left, a reflex at the lower right
        a = np.arctan2(y, x)
        ring = inside & (YY > level)
        c.put(ring & (d < 1.012) & (d > .955), INK)
        c.put(ring & (d < 1) & (d > .962), np.array(SKY))
        c.put(ring & (d < 1) & (d > .962) & (np.abs(a + 2.3) < .9), WHITE)
        if up < 1:
            c.put((d < 1) & inside & (np.abs(YY - level) < 3.4), WHITE)
            c.put((d < 1) & inside & (np.abs(YY - level - 4) < 1.4), SKY)
        if front:
            for r0, r1, a0, a1, tone in ((.8, .9, -2.75, -2.05, WHITE), (.8, .88, -1.92, -1.74, WHITE), (.86, .91, .34, .92, ICE), (.7, .74, -2.62, -2.3, ICE)):
                c.put(glass & (d > r0) & (d < r1) & (a > a0) & (a < a1), tone)
    if front and storm:  # frost creeps in from the edge
        a, d, big, fine = ferns(x, y)
        hole = (0, .9, .74, .58)[storm] if i < 11 else -1
        reach = hole + .26 * big
        ice = glass & (d > reach) & (d < .97)
        c.put(ice, ICE)
        c.put(ice & (fine > .34), MIST)
        c.put(ice & (fine > .62) | (ice & (big < .12)), WHITE)
        c.put(glass & (d > reach) & (d < reach + .022) & (d < .97), WHITE)
        c.put(ice & (d > .84) & (fine < .22), SKY)
        if i >= 11:  # white all over, and cracked
            rng = random.Random(9)
            for k in range(9):
                b = k / 9 * math.tau + rng.uniform(-.2, .2)
                px, py, turn = OX - 8, OY + 6, b
                for n in range(6):
                    turn = b + rng.uniform(-.7, .7)
                    qx, qy = px + math.cos(turn) * 24, py + math.sin(turn) * 24
                    if math.hypot(qx - OX, qy - OY) > R * .97 or qy > OY + 98:
                        break
                    near_line(c, px, py, qx, qy, 3.2 - n * .4, AZURE)
                    near_line(c, px, py, qx, qy, 1.7 - n * .2, NIGHT)
                    px, py = qx, qy
    if not front and i >= 11:
        c.put(glass & (d < .97), ICE)
        c.put(glass & (d < .97) & (np.sin(x * .1 + y * .16) > .2), MIST)
    if broken >= 0:
        c.on &= shards(GONE[broken], 34, 6)
    c.ink(INK)
    return c


def drift(i):
    c = Canvas()
    r = (58, 104, 144, 146, 144, 144, 140, 134)[i]
    a = np.arctan2((YY - OY) / .4, XX - OX)
    d = np.hypot(XX - OX, (YY - OY) / .4) / r
    edge = .74 + .2 * np.abs(np.cos(a * 4)) ** 3 + .05 * np.sin(a * 11 + i)
    c.put(d < edge, SKY)
    for shrink, tone in ((.05, ICE), (.13, MIST), (.27, WHITE)):
        c.put(np.hypot(XX - OX + 3, (YY - OY + 3) / .4) / r < edge - shrink, tone)
    c.put((np.abs(np.sin(d * 11 - a * 2)) < .16) & (d < edge - .2), ICE)
    for k in range(8):  # golden points of light in its tips
        b = k * math.pi / 4
        star(c, OX + math.cos(b) * r * .82, OY + math.sin(b) * r * .82 * .4, 8 if (k + i) % 2 else 5.5, GOLD, .8)
        star(c, OX + math.cos(b) * r * .82, OY + math.sin(b) * r * .82 * .4, 4, CREAM, .8)
    if i > 4:
        c.on &= shards((.24, .52, .8)[i - 5], 22, 4)
    c.ink(INK)
    return c


def crystal(c, x, y, a, long, wide):
    """A splinter of ice with a bright and a dark side."""
    p = lambda f, w: (x + math.cos(a) * long * f - math.sin(a) * wide * w, y + math.sin(a) * long * f + math.cos(a) * wide * w)
    c.poly([p(-.05, 0), p(.3, -1.2), p(1.05, 0), p(.3, 1.2)], INK)
    up = -math.sin(a) * -.6 - math.cos(a) * .8 < 0
    c.poly([p(0, 0), p(.3, 1), p(1, 0)], AZURE if up else ICE)
    c.poly([p(0, 0), p(.3, -1), p(1, 0)], ICE if up else AZURE)
    s = -1 if up else 1
    c.poly([p(.05, .06 * s), p(.3, .7 * s), p(.8, .05 * s)], WHITE)


def burst(i):
    c, rng = Canvas(), random.Random(38)
    r = (46, 80, 94, 104, 112, 119, 124)[i]
    for k in range(13):
        a = k / 13 * math.tau + rng.uniform(-.12, .12)
        start = r * (.2 if i < 2 else .58 + .05 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * rng.uniform(.5, .8) * (1 if i < 5 else .6), (19, 20, 17, 13, 9, 6, 3.6)[i], 9 * (1 if k % 2 else -1), (SKY, ICE, WHITE))
    c.ink(INK)
    for k in range(14):
        a = (k + .5) / 14 * math.tau + rng.uniform(-.12, .12)
        start = r * (.26 if i < 2 else .64 + .08 * i)
        crystal(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * rng.uniform(.5, .86) * (1 if i < 4 else .66), (12, 13, 11, 9, 7, 5, 3.4)[i])
    if i < 2:
        disc(c, OX, OY, r * .74, ((1, SKY), (.86, ICE), (.7, MIST), (.5, WHITE)), .9)
    c.ink(INK)
    return c


def gust(i):
    """Driven snow: a bent band of flakes, thick in the middle."""
    c, rng = Canvas(), random.Random(i + 20)
    for k in range(56):
        q = rng.uniform(-1, 1)
        x, y, r = OX + q * 58, OY + 15 * q * q + rng.gauss(0, 5) * (1.2 - abs(q)), rng.uniform(1.6, 4.4) * (1.15 - .7 * abs(q))
        disc(c, x, y, max(1.2, r), ((1, ICE if k % 3 else SKY),))
        disc(c, x - .6, y - .8, max(.8, r * .66), ((1, WHITE),))
    return c


def flake(i):
    c = Canvas()
    if i < 2:  # a crystal of six arms
        r = (9, 6.4)[i]
        for grow, tone in ((1.6, ROYAL), (0, WHITE)):
            for k in range(3):
                a = k * math.pi / 3 + .26
                near_line(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, 1.2 + grow, tone)
                if i == 0:
                    for s in (-1, 1):
                        x, y = OX + s * math.cos(a) * r * .6, OY + s * math.sin(a) * r * .6
                        for t in (-.9, .9):
                            near_line(c, x, y, x + s * math.cos(a + t) * 3.4, y + s * math.sin(a + t) * 3.4, .8 + grow, tone)
    else:
        r = (4.2, 2.8)[i - 2]
        disc(c, OX, OY, r + 1.2, ((1, AZURE),))
        disc(c, OX, OY, r, ((1, ICE), (.7, WHITE)))
    return c


def shard(i):
    c, a = Canvas(), i * 1.45 + .3
    pts = [(OX + math.cos(a + k * 2.1 + .3 * (k == 1)) * r, OY + math.sin(a + k * 2.1 + .3 * (k == 1)) * r) for k, r in enumerate((17, 12, 14))]
    c.poly(pts, SKY)
    c.poly([pts[0], pts[1], ((pts[1][0] + pts[2][0]) / 2, (pts[1][1] + pts[2][1]) / 2)], ICE)
    near_line(c, *pts[0], *pts[1], 1.5, WHITE)
    near_line(c, OX - 4, OY + 3, OX + 5, OY - 5, 1.1, WHITE)
    c.ink(INK)
    return c


def main():
    counts = {'drift': (drift, 8), 'burst': (burst, 7), 'gust': (gust, 4), 'flake': (flake, 4), 'shard': (shard, 4)}
    bake('snow-globe', {'back': [(globe, i, False) for i in range(16)], 'front': [(globe, i, True) for i in range(2, 12)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
