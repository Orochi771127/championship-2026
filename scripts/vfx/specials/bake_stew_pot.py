"""Bakes the stew pot of the bog-core monster's special (MA35, move 221) into the pixel part pack `stew-pot`.

    python scripts/vfx/specials/bake_stew_pot.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back, front       a giant black pot with its master's grin, the pivot is the floor in its middle, where the foe stands; `back`
                    is the whole pot with the stew in it, `front` what stands before the foe: comes up (3), stands (3), glows
                    (2), about to burst (2), to pieces (4); 14 each
  lid               its lid, brown like its master's hat, the pivot is the middle of its edge: level (1), tipped (2), tumbling (6); 9
  geyser            the stew that blows it off, the pivot is the rim: up (2), stands (3), sinks (3); 8
  burst             the blow: stew thrown out, hollow (7)
  mire              mud on the floor: spreads (3), bubbles (2), dries up (3); 8
  steam             a puff of green steam (5)
  bit, drop         what was in it: toadstool, bone, root, turnip; drops of stew (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, PITCH, COAL, SLATE, STEEL, SHINE = rgb('0e0b12', '1e1a22', '322d38', '4c4654', '74707f', 'b4b2c4')
UMBER, RUST, CLAY, PEACH, SAND = rgb('5a2a1a', '8c4224', 'b8603a', 'e09468', 'f6c49c')
BOG, MOSS, FERN, LIME, ACID, PALE = rgb('24340c', '46660e', '82ac14', 'bce61e', 'e8ff58', 'fbffd2')
TAUPE, DUST, BONE = rgb('6a5852', '94807a', 'f2e8d0')
GREEN = (MOSS, FERN, LIME, ACID)
FLAT, HIGH = 0.38, 0.86


def profile(z):
    """How wide the pot is at the height z."""
    return float(np.interp(z, (0, 8, 24, 48, 72, 88, 94, 98, 104, 108), (74, 91, 115, 126, 120, 109, 108, 121, 123, 118)))


def ring(c, x, y, r, tone, flat=FLAT):
    c.dot(x, y, r + 2, lambda X, Y: np.hypot(X - x, (Y - y) / flat) <= r, tone)


def pot(i, front):
    c = Canvas()
    sunk = (100, 62, 24)[i] if i < 3 else 0
    heat = 0 if i < 3 else 1 if i < 6 else 2 if i < 8 else 3
    fat = (1.0, 1.0, 1.035)[max(0, i - 7)] if i < 10 else 1.03
    low = OY + sunk
    # Ears: thick loops of clay at both sides.
    for s in (-1, 1):
        for wide, tone in ((10.5, INK), (8, UMBER), (6.4, RUST), (3.6, CLAY), (1.6, PEACH)):
            pts = [(OX + s * (112 + 30 * math.sin(k / 9 * math.pi)) * fat - (2 if wide < 5 else 0), low - 88 + 42 * k / 9 - (2 if wide < 5 else 0)) for k in range(10)]
            for p, q in zip(pts, pts[1:]):
                near_line(c, *p, *q, wide, tone)
    for s, y in ((-1, 14), (1, 14), (0, 30)):  # feet
        for grow, tone in ((3, INK), (0, UMBER), (-4, RUST)):
            c.poly([(OX + s * 60 - 14 - grow, low + y - 8), (OX + s * 60 + 14 + grow, low + y - 8), (OX + s * 64 + 7 + grow, low + y + 14 + grow * 0.6), (OX + s * 64 - 7 - grow, low + y + 14 + grow * 0.6)], tone)
    # The body, ring upon ring from its foot to its rim.
    for z in range(0, 109):
        r, y = profile(z) * fat, low - z * HIGH
        slope = (profile(z + 1.5) - profile(z - 1.5)) / 3
        x0, x1, y0, y1 = int(OX - r - 2), int(OX + r + 3), max(0, int(y - r * FLAT - 2)), min(440, int(y + r * FLAT + 3))
        at = np.s_[y0:y1, x0:x1]
        u = (XX[at] - OX) / r
        on = np.hypot(u, (YY[at] - y) / (r * FLAT)) <= 1
        k = np.sqrt(np.clip(1 - u * u, 0, 1))
        light = 0.36 - 0.52 * u * (1 - 0.25 * k) - 0.2 * slope + 0.14 * k + 0.02 * np.sin(u * 40 + z * 0.9)
        light = light - 0.24 * (z < 10) + 0.12 * ((z > 98) & (z < 106))
        band = 76 <= z < 88
        tones = (UMBER, TAUPE, DUST, SAND, BONE) if band else (PITCH, COAL, SLATE, STEEL, SHINE)
        tone = np.digitize(light, (0.12, 0.44, 0.76, 0.93))
        colour = np.array(tones)[tone]
        if z in (75, 88, 97):
            colour[:] = INK
        elif z in (76, 87):
            colour[:] = UMBER
        c.rgb[at][on], c.on[at][on] = colour[on], True
    top = low - 108 * HIGH
    # Rivets on the band.
    for k in range(-5, 6):
        a = k * 0.29
        x, y = OX + math.sin(a) * 117 * fat, low - 81.5 * HIGH + math.cos(a) * 117 * FLAT * fat
        disc(c, x, y, 4.6, ((1, UMBER), (0.8, SLATE)))
        disc(c, x - 1, y - 1, 2.2, ((1, SHINE),))
    # Its face: two eyes and a grin that shine from inside.
    lit = ((MOSS, FERN, FERN), (FERN, LIME, LIME), (FERN, LIME, ACID), (LIME, ACID, PALE))[heat]
    fx, fy = (XX - OX) / fat, (YY - (low - 36 * HIGH)) / fat - 118 * FLAT * np.sqrt(np.clip(1 - ((XX - OX) / 124) ** 2, 0, 1))
    grin = 13 - 24 * (np.abs(fx) / 62) ** 2.2
    tooth = 5.5 * np.abs((fx / 15.5) % 2 - 1) * np.clip(1.2 - np.abs(fx) / 62, 0, 1)
    mouth = np.minimum(np.minimum(fy - grin + 13 * np.clip(1 - (np.abs(fx) / 62) ** 2, 0, 1) - tooth, grin + 5 - tooth - fy), 62 - np.abs(fx))
    eyes = np.full(fx.shape, -9.0)
    for s in (-1, 1):
        ex, ey = fx - s * 37, fy + 20
        eyes = np.maximum(eyes, np.minimum(9.5 - np.hypot(ex * 0.72, ey), ey + 5 + s * ex * 0.32))
    face = np.maximum(mouth, eyes)
    if i > 0:
        c.put(face > -2.6, INK)
        for lim, tone in zip((0, 1.8, 4), lit):
            c.put(face > lim, tone)
    # Inside: its dark wall and the stew.
    inner, y_in = 107 * fat, top
    hole = np.hypot(XX - OX, (YY - y_in) / FLAT) < inner
    c.put(np.hypot(XX - OX, (YY - y_in) / FLAT) < inner + 2.4, INK)
    c.put(hole, COAL)
    c.put(hole & (XX > OX + 20), SLATE)
    rise = (0, 0, 0, 1, 3, 2, 5, 7, 10, 12)[min(i, 9)]
    a = np.arctan2((YY - top - 13) / FLAT, XX - OX)
    soup = hole & (YY > top + 15 - rise - FLAT * np.sqrt(np.clip(inner ** 2 - (XX - OX) ** 2, 0, None)) + 1.6 * np.sin(XX * 0.12 + i * 1.7))
    c.put(soup, MOSS)
    swirl = np.sin(np.hypot(XX - OX, (YY - top - 8) / FLAT) * 0.13 - a * 2 - i * 1.3) + 0.4 * np.sin(XX * 0.11 + i)
    c.put(soup & (swirl > -0.7), FERN)
    c.put(soup & (swirl > 0.25), LIME)
    c.put(soup & (swirl > 1.0), ACID)
    rng = random.Random(i)
    for k in range(4 + 5 * heat if i > 2 else 0):  # bubbles
        b, far = rng.uniform(0, math.tau), rng.uniform(0.25, 0.86) * inner
        x, y, r = OX + math.cos(b) * far, top + 8 + math.sin(b) * far * FLAT * 0.8, rng.uniform(4, 8 + 2 * heat)
        disc(c, x, y, r, ((1, BOG), (0.84, FERN), (0.68, LIME)), 0.86)
        disc(c, x - r * 0.26, y - r * 0.3, r * 0.3, ((1, PALE),))
    # Stew that runs over the rim.
    if heat:
        for k in range(17):
            b = math.pi * (k + 0.5 + 0.3 * math.sin(k * 5)) / 17
            if (k * 7) % 5 > heat - 0.5:
                continue
            x, y = OX + math.cos(b) * 117 * fat, top + math.sin(b) * 117 * FLAT * fat
            long, r = (12 + 9 * ((k * 3) % 4)) * (0.6 + 0.3 * heat) + 2 * (i % 3), 4.4 + (k % 3)
            long = min(long, 20) if abs(x - OX) < 68 else long
            for grow, tone, dx in ((1.8, BOG, 0), (0, FERN, 0), (-1.4, LIME, -0.6)):
                near_line(c, x + dx, y - 3, x + dx, y + long, max(1, r * 0.72 + grow), tone)
                disc(c, x + dx, y + long, r * 1.08 + grow, ((1, tone),))
            disc(c, x - r * 0.3, y + long - r * 0.3, r * 0.34, ((1, ACID),))
    if i > 9:
        c.on &= shards((0.14, 0.36, 0.6, 0.82)[i - 10], 34, 11)
    if sunk:
        c.on &= YY < OY + 104 * FLAT * np.sqrt(np.clip(1 - ((XX - OX) / 134) ** 2, 0, 1)) + 2
    if front:  # only what stands before the foe
        c.on &= ~(np.hypot(XX - OX, (YY - y_in) / FLAT) < inner) & (YY > top)
    c.ink(INK)
    return c


def turned(src, deg, squash=1.0):
    """The same picture, turned; its edge drawn anew."""
    c, a = Canvas(), math.radians(deg)
    x, y = XX - OX, (YY - OY) / squash
    sx, sy = np.floor(x * math.cos(a) + y * math.sin(a) + OX).astype(int), np.floor(-x * math.sin(a) + y * math.cos(a) + OY).astype(int)
    ok = (sx >= 0) & (sx < 440) & (sy >= 0) & (sy < 440)
    on = ok & src.on[np.clip(sy, 0, 439), np.clip(sx, 0, 439)]
    c.rgb[on], c.on[on] = src.rgb[sy[on], sx[on]], True
    c.ink(INK)
    return c


def hat():
    c = Canvas()
    for k in range(13):  # stew that hangs from its edge
        b = math.pi * (k + 0.5) / 13
        x, y, long = OX + math.cos(b) * 116, OY + math.sin(b) * 116 * FLAT, 8 + 8 * ((k * 3) % 4)
        for grow, tone in ((2, BOG), (0, FERN), (-1.8, LIME)):
            near_line(c, x, y, x, y + long, 4.6 + grow, tone)
    for z in range(0, 42):
        r = float(np.interp(z, (0, 3, 12, 16, 30, 38, 42), (122, 127, 124, 116, 98, 70, 40)))
        y = OY - z
        x0, x1, y0, y1 = int(OX - r - 2), int(OX + r + 3), int(y - r * FLAT - 2), int(y + r * FLAT + 3)
        at = np.s_[y0:y1, x0:x1]
        u = (XX[at] - OX) / r
        on = np.hypot(u, (YY[at] - y) / (r * FLAT)) <= 1
        v = (YY[at] - y) / (r * FLAT)
        grain = 0.09 * np.sin(np.arctan2(v, u) * 22 + 1.5 * np.sin(z * 0.3)) + 0.05 * np.sin(XX[at] * 0.5 + z)
        light = 0.44 - 0.4 * u - 0.12 * v + grain + 0.013 * (z - 14) - (0.2 if z < 4 else 0)
        colour = np.array((UMBER, RUST, CLAY, PEACH, SAND))[np.digitize(light, (0.12, 0.4, 0.74, 0.98))]
        if z in (13, 14):
            colour[:] = UMBER
        c.rgb[at][on], c.on[at][on] = colour[on], True
    for x, y, r in ((-70, 6, 7), (-36, 26, 9), (18, 32, 6.5), (56, 20, 8), (92, 0, 6), (-14, -4, 6), (38, -10, 7), (-94, -14, 5)):  # knotholes
        disc(c, OX + x, OY + y - 16, r, ((1, SAND), (0.88, UMBER), (0.62, INK)), 0.66)
    for x, y, r, long in ((26, -26, 11, 22), (-6, -30, 19, 44)):  # the knob: two stumps
        for grow, tone, dx in ((2.4, INK, 0), (0, UMBER, 0), (-3, RUST, -2), (-6.5, CLAY, -4), (-9.5, PEACH, -6)):
            if r + grow > 1:
                c.poly([(OX + x + dx - r - grow, OY + y), (OX + x + dx - r - grow, OY + y - long), (OX + x + dx + r + grow, OY + y - long), (OX + x + dx + r + grow, OY + y)], tone)
        disc(c, OX + x, OY + y - long, r + 2.4, ((1, INK), (0.88, SAND), (0.66, CLAY), (0.5, PEACH), (0.26, RUST)), 0.46)
    c.ink(INK)
    return c


def lid(i):
    src = hat()
    if i == 0:
        return src
    return turned(src, (0, -9, 9, 25, 80, 140, 190, 250, 310)[i], 1 if i < 3 else (0.9, 0.8, 0.95, 0.9, 0.8, 0.95)[i - 3])


def geyser(i):
    """Thick streams of stew out of the pot, each with drops at its end."""
    c, rng = Canvas(), random.Random(8)
    high, fat = (84, 156, 184, 178, 186, 146, 96, 54)[i], (13, 16, 16, 15, 16, 12, 8, 4.6)[i]
    k0, k1 = (0, 0, 0, 0, 0, 0.2, 0.4, 0.55)[i], (0.44, 0.8, 1, 1, 1, 1, 1, 1)[i]
    streams = []
    for n in range(15):
        lean = (n / 14 - 0.5) * 2 + rng.uniform(-0.05, 0.05)
        out, up, thick = lean * 96 + rng.uniform(-9, 9), 1 - 0.5 * abs(lean) ** 1.4 + rng.uniform(-0.2, 0.02), fat * rng.uniform(0.66, 1.24)
        end, foot = k1 * (0.54 + 0.34 * abs(lean) + rng.uniform(-0.05, 0.08)), OY + 6 + 20 * math.sqrt(max(0, 1 - lean * lean))
        at = lambda q: (OX + 62 * lean + out * q, foot - high * up * (1 - (1 - q * 1.7) ** 2))
        streams.append([(*at(q), max(2, thick * (1.06 - 0.5 * q / end) * (1 + 0.2 * math.sin(q * 19 + n * 2.3 + i * 2.1)))) for q in np.linspace(k0 * end, end, 40)] + [(*at(end + 0.09 + 0.09 * m), max(2, thick * (0.56 - 0.16 * m))) for m in range(2)])
    order = sorted(range(15), key=lambda n: (n * 7) % 15)
    for n in order:  # each stream lies over the ones behind it
        row = [p for p in streams[n] if p[1] < OY + 40]
        for share, dx, dy, tone in ((1.12, 0, 0.06, MOSS), (0.94, -0.03, -0.03, FERN), (0.66, -0.14, -0.14, LIME), (0.3, -0.3, -0.3, ACID)):
            for x, y, r in row:
                disc(c, x + dx * r, y + dy * r, max(0.9, r * share), ((1, tone),))
    drops = [p for row in streams for p in row[-2:] + row[20:21]]
    for x, y, r in drops:
        disc(c, x - 0.4 * r, y - 0.42 * r, max(1, r * 0.16), ((1, PALE),))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(35)
    r = (44, 76, 90, 100, 108, 114, 119)[i]
    arms = [(k / 17 * math.tau + rng.uniform(-0.12, 0.12), rng.uniform(0.5, 0.9), rng.uniform(0.8, 1.25)) for k in range(17)]
    for share, tone in ((1, MOSS), (0.8, FERN), (0.56, LIME), (0.26, ACID)):
        for a, long, wide in arms:
            start, end = r * (0.2 if i < 2 else 0.66 + 0.04 * i), r * (1 + 0.42 * long * (1 if i < 5 else 0.7))
            w = (15, 16, 13, 10.5, 7.6, 5, 3)[i] * wide * share
            for q in np.linspace(0, 1, 12):  # a neck with a fat drop at its end
                far, rr = start + (end - start) * q, w * (0.24 + 0.94 * q ** 1.7 + 0.1 * math.sin(q * 15 + a * 3))
                disc(c, OX + math.cos(a) * far - w * 0.12 * (1 - share), OY + math.sin(a) * far * 0.86 - w * 0.2 * (1 - share), max(0.9, rr), ((1, tone),))
    if i < 2:
        disc(c, OX, OY, r * 0.84, ((1, FERN), (0.86, LIME), (0.66, ACID), (0.42, PALE)), 0.9)
    c.ink(INK)
    return c


def mire(i):
    c = Canvas()
    grow, dry = (0.42, 0.74, 1, 1.02, 1, 1, 0.96, 0.9)[i], max(0, i - 4)
    a = np.arctan2((YY - OY) / 0.36, XX - OX)
    d = np.hypot(XX - OX, (YY - OY) / 0.36) / (150 * grow) + 0.06 * np.sin(a * 5 + 2) + 0.05 * np.sin(a * 8 + 1) + 0.02 * np.sin(a * 17)
    c.put(d < 1, PITCH)
    c.put((d < 0.95) & (YY < OY + 0.3 * (150 * grow) * 0.36 + 40), COAL)
    w = np.sin((XX - OX) * 0.07 + 1.6 * np.sin((YY - OY) * 0.14 + i * 0.5)) + 0.6 * np.sin((XX - OX) * 0.15 - (YY - OY) * 0.3 + i)
    c.put((d < 0.88) & (w > 0.1), MOSS)
    c.put((d < 0.84) & (w > 0.62), FERN)
    c.put((d < 0.8) & (w > 1.15), LIME)
    rng = random.Random(i + 4)
    for k in range(8 if i < 6 else 3):
        b, far = rng.uniform(0, math.tau), rng.uniform(0.2, 0.8) * 150 * grow
        x, y, r = OX + math.cos(b) * far, OY + math.sin(b) * far * 0.36, rng.uniform(4, 9)
        disc(c, x, y, r, ((1, INK), (0.8, MOSS), (0.62, FERN)), 0.8)
        disc(c, x - r * 0.24, y - r * 0.26, r * 0.28, ((1, ACID),))
    if dry:
        c.on &= shards((0.26, 0.54, 0.8)[dry - 1], 25, 4)
    c.ink(INK)
    return c


def steam(i):
    c, rng = Canvas(), random.Random(22)
    r, spread = (10, 15, 18, 18, 16)[i], (7, 12, 17, 21, 24)[i]
    puffs = sorted(((OX + math.cos(k * 2.4) * spread * (k / 9) ** 0.6 * 1.1, OY + math.sin(k * 2.4) * spread * (k / 9) ** 0.6 * 0.8, r * rng.uniform(0.5, 0.95)) for k in range(10)), key=lambda p: -p[2])
    for share, dx, dy, tone in ((1.1, 0, 0.08, MOSS), (0.95, -0.05, -0.08, FERN), (0.72, -0.16, -0.26, LIME), (0.42, -0.26, -0.46, ACID)):
        for x, y, q in puffs:
            disc(c, x + dx * q, y + dy * q, q * share, ((1, tone),), 0.94)
    if i > 2:
        c.on &= shards((0.36, 0.7)[i - 3], 14, 9)
    c.ink(BOG)
    return c


def bit(i):
    c = Canvas()
    if i == 0:  # a toadstool
        c.poly([(OX - 4, OY), (OX + 5, OY), (OX + 7, OY + 14), (OX - 6, OY + 14)], DUST)
        c.poly([(OX - 4, OY), (OX + 1, OY), (OX, OY + 13), (OX - 5, OY + 13)], BONE)
        c.put((np.hypot((XX - OX) / 15, (YY - OY - 2) / 13) < 1) & (YY < OY + 3), RUST)
        c.put((np.hypot((XX - OX + 2) / 11, (YY - OY - 1) / 10) < 1) & (YY < OY), CLAY)
        for x, y in ((-6, -4), (3, -7), (7, -1)):
            disc(c, OX + x, OY + y, 2.3, ((1, BONE),))
    elif i == 1:  # a bone
        for r, tone, d in ((4.4, DUST, 0), (3, BONE, -0.8)):
            near_line(c, OX - 10, OY + 7 + d, OX + 10, OY - 7 + d, r, tone)
            for x, y in ((-14, 5), (-9, 12), (14, -5), (9, -12)):
                disc(c, OX + x, OY + y + d, r + 1.2, ((1, tone),))
    elif i == 2:  # a root with leaves
        tongue(c, OX - 7, OY - 8, 0.9, 34, 9, 2, (RUST, CLAY, PEACH))
        for a in (-2.6, -2.0, -1.4):
            tongue(c, OX - 6, OY - 7, a, 17, 4, 2, (FERN, LIME))
    else:  # a turnip that grins like its master's charm
        disc(c, OX, OY, 14, ((1, RUST), (0.9, CLAY), (0.66, PEACH)), 0.92)
        c.poly([(OX - 3, OY - 11), (OX + 1, OY - 20), (OX + 6, OY - 19), (OX + 4, OY - 11)], MOSS)
        for x in (-5, 5):
            disc(c, OX + x, OY - 2, 2, ((1, INK),))
        for x in range(-6, 7, 2):
            disc(c, OX + x, OY + 6 - (x / 6) ** 2 * 2.6, 1.3, ((1, INK),))
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    r = (8, 6.6, 5, 3.4)[i]
    disc(c, OX, OY, r, ((1, FERN), (0.78, LIME)))
    c.poly([(OX - r * 0.7, OY - r * 0.4), (OX, OY - r * 2), (OX + r * 0.7, OY - r * 0.4)], FERN)
    disc(c, OX - r * 0.3, OY - r * 0.3, r * 0.36, ((1, PALE),))
    c.ink(BOG)
    return c


def main():
    counts = {'lid': (lid, 9), 'geyser': (geyser, 8), 'burst': (burst, 7), 'mire': (mire, 8), 'steam': (steam, 5), 'bit': (bit, 4), 'drop': (drop, 4)}
    bake('stew-pot', {'back': [(pot, i, False) for i in range(14)], 'front': [(pot, i, True) for i in range(14)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
