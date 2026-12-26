"""Bakes the golden-armoured whale of the whale's own special (AW34, move 395) into the pixel part pack `whale-spout`.

    python scripts/vfx/specials/bake_whale_spout.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool          sea on the floor: spreads (3), rolls (3), runs off (3); 9
  whale         the giant whale behind the foe, head at the left, tail up at the right; the pivot is 130 above the water: comes
                up (3), breathes (2), draws in (1), blows (2), dives (3); 11
  fountain      its spout, the pivot is the blowhole: bubbles up (2), stands and falls like an umbrella (3), falls in (3); 8
  arrow         an arrow of water, the pivot is its point: falls (2), stands in the floor (2), bursts (3); 7
  burst         the blow: arrows and foam thrown out, hollow (7)
  drop, foam    what flies (4 and 4)
"""
import math
import random

import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NIGHT, NAVY, ROYAL, BLUE, SKY = rgb('0a0e26', '121c48', '1c3070', '2c4ea0', '4078d2', '78b2f2')
DEEP, SEA, WAVE, AQUA, PALE, WHITE = rgb('123a8a', '1c62c4', '2494ec', '40c8fa', 'a6ecff', 'f8ffff')
BRONZE, OCHRE, GOLD, SUN = rgb('6c4420', 'b07c34', 'e2ae58', 'fbe6a8')
DUST, STONE, CREAM, MILK = rgb('86788a', 'beb0b0', 'ece0d2', 'fffaf0')
WATER = ((1, DEEP), (0.84, SEA), (0.62, WAVE), (0.42, AQUA), (0.24, PALE), (0.1, WHITE))
SPRAY = ((1, SEA), (0.84, WAVE), (0.64, AQUA), (0.42, PALE), (0.22, WHITE))
FLOOR = OY + 130


def light(mask, round_=40):
    """How bright each pixel of a rounded body is, light from the upper left."""
    d = distance_transform_edt(mask)
    z = gaussian_filter(np.sqrt(np.maximum(round_ ** 2 - np.clip(round_ - d, 0, None) ** 2, 0)), 1.6)
    gy, gx = np.gradient(z)
    return (0.5 * gx + 0.68 * gy + 0.54) / np.sqrt(1 + gx * gx + gy * gy)


def puff(c, mask, tones, round_=40, cuts=(0.12, 0.38, 0.62, 0.84, 0.96)):
    lum = light(mask, round_)
    c.put(mask, tones[0])
    for cut, tone in zip(cuts, tones[1:]):
        c.put(mask & (lum > cut), tone)


def shape(points):
    c = Canvas()
    c.poly(points, WHITE)
    return c.on


def flames(c, rows, tones=WATER):
    for share, tone in tones:
        for x, y, a, long, wide, curl in rows:
            tongue(c, x, y, a, long * (0.5 + 0.5 * share), wide * share, curl * (0.5 + 0.5 * share), (tone,))


def pool(i):
    c = Canvas()
    r = (84, 130, 164, 172, 172, 172, 168, 152, 128)[i]
    flat, turn = 0.36, i * 0.9
    a, d = np.arctan2((YY - OY) / flat, XX - OX), np.hypot(XX - OX, (YY - OY) / flat) / r
    rim = 1 + 0.045 * np.sin(a * 9 + turn) + 0.03 * np.sin(a * 5 - turn * 1.4)
    on = d < rim
    c.put(on, SEA)
    c.put(on & (d < 0.9), DEEP)
    c.put(on & (d < 0.46), NAVY)
    # Rows of low waves that run across it, not a whirl.
    v = (YY - OY) / flat / 17 + 0.5 * np.sin(XX / 23 + turn) + 0.22 * np.sin(XX / 9 - turn * 2)
    crest = v - np.floor(v)
    broken = np.sin(XX / 17 + np.floor(v) * 2.4 + turn)
    c.put(on & (d < 0.92) & (crest < 0.34) & (broken > -0.2), SEA)
    c.put(on & (d < 0.92) & (crest < 0.22) & (broken > 0.1), WAVE)
    c.put(on & (d < 0.92) & (crest < 0.12) & (broken > 0.45), PALE)
    c.put(on & (d > rim - 0.1), WAVE)
    c.put(on & (d > rim - 0.06), WHITE)
    if i > 5:
        c.on &= shards((i - 5) * 0.27, 26, 3)
    c.ink(INK)
    return c


def antler(c, x, y, a, long, turn):
    """A branch of golden coral."""
    rows = []
    for k in range(5):
        q = x + math.cos(a) * long / 5, y + math.sin(a) * long / 5
        rows.append((x, y, *q, 7 - 0.9 * k))
        if k in (1, 2, 3):
            b = a - turn * (1 if k != 2 else -1) * 0.95
            m = q[0] + math.cos(b) * long * 0.2, q[1] + math.sin(b) * long * 0.2
            rows.append((*q, *m, 5 - 0.6 * k))
            rows.append((*m, m[0] + math.cos(b + turn * 0.6) * long * 0.13, m[1] + math.sin(b + turn * 0.6) * long * 0.13, 4 - 0.6 * k))
        x, y = q
        a += turn * 0.09
    for more, off, share, tone in ((2.4, 0, 1, INK), (0, 0, 1, OCHRE), (0, 0.22, 0.74, GOLD), (0, 0.46, 0.32, SUN)):
        for x0, y0, x1, y1, r in rows:
            near_line(c, x0 - off * r, y0 - off * r, x1 - off * r, y1 - off * r, r * share + more, tone)


def gem(c, x, y, r):
    for share, dx, tone in ((1.24, 0, INK), (1.08, 0, OCHRE), (1.0, -1, GOLD), (0.78, 0, BRONZE), (0.66, 0, NAVY), (0.56, 0, WAVE), (0.4, -1, AQUA), (0.18, -2, WHITE)):
        c.dot(x + dx, y + dx, r * share + 1, lambda X, Y: np.hypot(X - x - dx, Y - y - dx) < r * share, tone)


def band(c, body, x0, lean, wide, low=60):
    """A golden band of its armour, bent round the body."""
    line = XX - (OX + x0 + lean * np.sqrt(np.clip(1 - ((YY - FLOOR + 6) / 158) ** 2, 0, 1)))
    c.put(body & (np.abs(line) < wide + 2.4), INK)
    c.put(body & (np.abs(line) < wide), OCHRE)
    c.put(body & (line > -wide) & (line < wide * 0.55), GOLD)
    c.put(body & (line > -wide * 0.8) & (line < -wide * 0.1) & (YY < FLOOR - low), SUN)


def whale(i):
    c = Canvas()
    down = (112, 62, 20, 0, 3, 8, -7, -3, 34, 82, 122)[i]
    fat = (1, 1, 1, 1, 1.01, 1.06, 0.97, 1, 1, 1, 1)[i]
    wag = (0, 5, 9, 0, -5, -12, 9, 5, -8, -16, -22)[i]
    x, y = (XX - OX) / fat, YY - FLOOR - down

    # The tail behind: a bent stem and two flukes.
    stem, n = [], 40
    for k in range(n + 1):
        t = k / n
        stem.append((OX + 84 + 30 * math.sin(t * 1.5) + wag * t * t, FLOOR + down + 34 - 216 * t, 39 * (1 - t) ** 0.8 + 11))
    s = Canvas()
    for (x0, y0, r0), (x1, y1, r1) in zip(stem, stem[1:]):
        near_line(s, x0, y0, x1, y1, r0, WHITE)
    c.put(s.on, ROYAL)
    c.ink(INK)
    puff(c, s.on, (NIGHT, NAVY, ROYAL, BLUE, SKY), 30)
    side = Canvas()  # the pale side of it
    for (x0, y0, r0), (x1, y1, r1) in zip(stem, stem[1:]):
        near_line(side, x0 + r0 * 0.7, y0, x1 + r1 * 0.7, y1, r0 * 0.42, WHITE)
    c.put(side.on & s.on, STONE)
    for k in range(4, 38, 5):
        px, py, r = stem[k]
        near_line(c, px + r * 0.4, py + 3, px + r, py - 2, 1.2, DUST)
    for k in (15, 29):
        px, py, r = stem[k]
        near_line(c, px - r, py + 4, px + r, py - 4, 6, INK)
        near_line(c, px - r + 1, py + 4, px + r - 1, py - 4, 4, OCHRE)
        near_line(c, px - r + 2, py + 3, px + r * 0.4, py - 3, 2.4, GOLD)
    px, py, _ = stem[-1]
    for sx in (-1, 1):
        lobe = [(0, 16), (sx * 9, -14), (sx * 28, -32), (sx * 54, -44), (sx * 70, -58), (sx * 80, -78), (sx * 87, -52), (sx * 80, -24), (sx * 60, -4), (sx * 34, 8), (sx * 16, 20)]
        tilt = 0.12 * wag / 12
        turned = lambda q, grow=1.0, mx=sx * 48, my=-22: (px + (mx + (q[0] - mx) * grow) * math.cos(tilt) - (my + (q[1] - my) * grow) * math.sin(tilt), py + (mx + (q[0] - mx) * grow) * math.sin(tilt) + (my + (q[1] - my) * grow) * math.cos(tilt))
        whole = shape([turned(q) for q in lobe])
        t = Canvas()
        t.put(whole, OCHRE)
        t.ink(INK)
        c.put(t.on, INK)
        puff(c, whole, (OCHRE, OCHRE, GOLD, GOLD, SUN), 14)
        inner = shape([turned(q, 0.8) for q in lobe])
        puff(c, inner, (STONE, STONE, CREAM, CREAM, MILK), 16)
        core = shape([turned(q, 0.54, sx * 38, -14) for q in lobe])
        puff(c, core, (NIGHT, NAVY, ROYAL, BLUE), 12)
    gem(c, px, py + 6, 14)

    # Coral on its head, behind the skull.
    for ax, ay, a, long, turn in ((-112, -118, -2.2, 66, 1), (-84, -138, -1.95, 84, 1), (6, -142, -1.12, 74, -1)):
        antler(c, OX + ax * fat, FLOOR + down + ay, a, long, turn)

    # The body: blunt head at the left, falls off to the right.
    u = np.clip((x + 172) / 300, 0, 1)
    top = np.where(u < 0.4, np.clip(1 - np.clip(1 - u / 0.4, 0, 1) ** 2.5, 0, 1) ** 0.42, np.cos((np.clip(u, 0.4, 1) - 0.4) / 0.6 * math.pi / 2) ** 0.72) * 150 * fat
    body = (x > -172) & (x < 128) & (y > -top) & (YY < FLOOR + 60)
    t = Canvas()
    t.put(body, NAVY)
    t.ink(INK)
    c.put(t.on, INK)
    puff(c, body, (NIGHT, NAVY, ROYAL, BLUE, SKY), 88, (0.22, 0.5, 0.74, 0.93))
    # Long lights on the wet skin.
    for a0, a1, depth, w, tone in ((-142, -96, 26, 3.4, SKY), (-136, -112, 36, 2, PALE), (44, 92, 22, 3, SKY), (-60, -52, 12, 2, PALE)):
        c.put(body & (x > a0) & (x < a1) & (np.abs(y + top - depth) < w * np.sqrt(np.clip(1 - ((x - (a0 + a1) / 2) / ((a1 - a0) / 2)) ** 2, 0, 1))), tone)
    # The cream jaw with its folds, under a line that smiles.
    lip = -44 + 0.0032 * (x + 150) ** 2 - 14 * np.exp(-((x + 172) / 16) ** 2)
    jaw = body & (y > lip) & (x < 0)
    c.put(body & (y > lip - 3) & (x < 0), INK)
    puff(c, jaw, (DUST, STONE, CREAM, CREAM, MILK), 40)
    c.put(jaw & (np.abs(((y - lip * 0.7) + 0.05 * x) % 11 - 5) < 1.1) & (x > -160), STONE)
    # Armour.
    band(c, body & (y < lip - 3), -88, -30, 7)
    band(c, body, 14, 14, 9)
    band(c, body, 66, 24, 7)
    glow = np.abs(y + top * 0.62 - 6 * np.sin(x / 13)) < 3.4
    c.put(body & glow & (x > 30) & (x < 74), INK if i == 5 else WAVE)
    c.put(body & (np.abs(y + top * 0.62 - 6 * np.sin(x / 13)) < 1.6) & (x > 32) & (x < 72), WHITE if i in (5, 6) else AQUA)
    gem(c, OX + 26 * fat, FLOOR + down - 74, 15)
    # Its eye.
    ex, ey = OX - 124 * fat, FLOOR + down - 66
    for r, tone in ((19, INK), (16.5, OCHRE), (15, GOLD), (11.5, INK)):
        c.dot(ex, ey, r + 6, lambda X, Y: np.hypot((X - ex) * 0.86, Y - ey) < r, tone)
    if i == 5:  # shut tight while it draws in
        near_line(c, ex - 9, ey - 3, ex, ey + 3, 2, AQUA)
        near_line(c, ex, ey + 3, ex + 9, ey - 3, 2, AQUA)
    else:
        disc(c, ex, ey, 9, ((1, WAVE), (0.8, AQUA)))
        disc(c, ex - 1, ey + 1, 4.6, ((1, INK),))
        disc(c, ex - 4, ey - 4, 2.6, ((1, WHITE),))
    # The blowhole in its golden collar.
    bx, by = OX - 40 * fat, FLOOR + down - 150 * fat
    c.dot(bx, by, 34, lambda X, Y: np.hypot((X - bx) / 26, (Y - by) / 9.5) < 1, INK)
    c.dot(bx, by, 34, lambda X, Y: np.hypot((X - bx) / 23.5, (Y - by) / 7.6) < 1, OCHRE)
    c.dot(bx - 1, by - 1, 34, lambda X, Y: np.hypot((X - bx + 1) / 21, (Y - by + 1) / 6) < 1, SUN)
    c.dot(bx, by, 34, lambda X, Y: np.hypot((X - bx) / 17, (Y - by) / 4.6) < 1, INK)

    # The sea that it lies in: cut off below a line of waves, foam on them.
    line = FLOOR + 5 + 3.4 * np.sin(XX / 13 + i * 1.3) + 2 * np.sin(XX / 6 - i)
    c.on &= (YY < line) & (YY > 8)
    on, k = c.on.copy(), np.arange(XX.shape[1])
    share = np.convolve(on[int(FLOOR) - 3:int(FLOOR) + 4].any(0), np.ones(33) / 33, 'same')
    touch = share > 0.03
    if touch.any():
        near = touch[k][None, :].repeat(XX.shape[0], 0)
        full = np.clip(share * 1.7, 0, 1)[k][None, :]  # it runs out thin at both ends
        line = line + (1 - full) * 9
        base = line + (17 + 3 * np.sin(XX / 17)) * full
        c.put(near & (YY >= line - 1) & (YY < base - 5 * np.abs(np.sin(XX / 19))), SEA)
        c.put(near & (YY >= line - 1) & (YY < line + 9 * full), WAVE)
        c.put(near & (YY >= line - (4 + 3 * np.sin(XX / 5 + i)) * full) & (YY < line + 4 * full), WHITE)
        c.put(near & (YY >= line + 4 * full) & (YY < line + 6.4 * full), PALE)
    if i in (0, 1, 2, 8, 9, 10):  # water that it pushes up
        rng, columns = random.Random(4), np.nonzero(touch)[0]
        rows = []
        if len(columns):
            lo, hi = columns.min() + 14, columns.max() - 14
            for q in range(13):
                f = q / 12
                rows.append((lo + (hi - lo) * f, FLOOR + 12, -math.pi / 2 + (f - 0.5) * 1.3, rng.uniform(24, 46), 9, 9 * (f - 0.5)))
            flames(c, rows)
    c.ink(INK)
    return c


def fountain(i):
    """Streams that rise from one mouth, bend over and end in points."""
    c = Canvas()
    tall = (46, 100, 142, 148, 144, 128, 104, 74)[i]
    reach = (0.16, 0.6, 1, 1.05, 1.02, 1.08, 1.14, 1.2)[i]
    thick = (1, 1.1, 1, 1, 1, 0.74, 0.5, 0.28)[i]
    base = OY + 34
    lines = []
    for k in range(13):
        u = (k / 12 - 0.5) * 2
        u += 0.05 * math.sin(k * 2.4 + i * 2)
        high = tall * (1 - 0.3 * u * u) * (0.93 + 0.07 * math.sin(k * 1.7 + i * 2.1))
        far = u * 132 * reach
        end = (0.5, 0.6, 0.84 + 0.08 * math.sin(k * 2.9 + i * 2.1), 0.84 + 0.08 * math.sin(k * 2.9 + i * 2.1), 0.84 + 0.08 * math.sin(k * 2.9 + i * 2.1), 0.94, 1.02, 1.08)[i]
        start = max(0, (i - 4) * 0.2)
        pts = []
        for q in range(27):
            t = start + (end - start) * q / 26
            h = 4 * high * t * (1 - t) if t > 0.5 or i > 0 else high * (1 - (1 - 2 * t) ** 2)
            grow = (1 - q / 26) ** 0.6 * 0.8 + 0.2 * (1 - q / 26)
            pts.append((OX + far * t ** 1.25, base - h, (9.5 + 3.2 * math.sin(math.pi * t)) * thick * max(grow, 0.02)))
        lines.append((abs(u), pts))
    lines.sort(key=lambda q: -q[0])
    for share, tone in WATER:
        for _, pts in lines:
            for (x0, y0, r0), (x1, y1, r1) in zip(pts, pts[1:]):
                if r0 * share > 0.55:
                    near_line(c, x0, y0, x1, y1, r0 * share, tone)
        if i < 5 and share > 0.2:  # the thick column in the middle
            c.put((YY < base + 6) & (YY > base - tall * 0.74 * (0.7 + 0.3 * share)) & (np.abs(XX - OX) < (17 + 5 * ((base - YY) / tall) ** 2) * thick * share), tone)
    for k in range(3):  # strands that climb in it
        q = (base - YY) / max(tall, 1)
        a = q * 9 - i * 2.1 + k * 2.1
        c.put(c.on & (q > 0.02) & (q < 0.72) & (np.abs(XX - OX) < 24) & (np.abs(XX - OX - 14 * np.sin(a)) < 1.8 * np.cos(a)) & (np.cos(a) > 0), WHITE)
    if i < 5:  # foam round the blowhole
        for k in range(-2, 3):
            disc(c, OX + k * 9.5, base + 4 - abs(k), 9 - abs(k) * 1.4, ((1, WAVE), (0.86, PALE), (0.62, WHITE)))
    if i > 5:
        c.on &= shards((i - 5) * 0.26, 18, 5)
    c.ink(INK)
    return c


def dart(c, x, y, a, long, wide, tones=(SEA, AQUA, PALE, WHITE)):
    """An arrow of water with its point at (x, y), flying along `a`: head, shaft and three feathers of spray."""
    ux, uy = math.cos(a), math.sin(a)
    at = lambda k, s: (x - ux * k * long - uy * s * wide, y - uy * k * long + ux * s * wide)
    outline = [at(0, 0), at(0.3, 1), at(0.25, 0.36), at(0.66, 0.3), at(0.8, 0.86), at(1.02, 1.05), at(0.92, 0.42), at(1.06, 0), at(0.92, -0.42), at(1.02, -1.05), at(0.8, -0.86), at(0.66, -0.3), at(0.25, -0.36), at(0.3, -1)]
    c.poly(outline, tones[0])
    lit = 1 if (-uy) * -0.6 + ux * -0.8 > 0 else -1
    side = outline[:8] if lit > 0 else [outline[0]] + outline[:6:-1]
    c.poly(side, tones[1])
    c.poly([at(0.05, 0), at(0.24, lit * 0.62), at(0.21, lit * 0.1), at(0.8, lit * 0.1), at(0.8, -0.02), at(0.2, -0.1)], tones[2])
    c.poly([at(0.08, lit * 0.06), at(0.2, lit * 0.42), at(0.19, lit * 0.06), at(0.5, lit * 0.06), at(0.5, lit * 0.0)], tones[3])


def arrow(i):
    c = Canvas()
    down = math.pi / 2 - 0.13
    if i < 2:
        for k, (off, far) in enumerate(((-7, 48), (6, 60), (0, 74))):  # what it draws after it
            tongue(c, OX + off - 10, OY - 66, -math.pi / 2 - 0.13, far - 8 * ((i + k) % 2), 4.4, 3, (SEA, AQUA, PALE))
        dart(c, OX, OY, down, 84, 15)
    elif i < 4:
        lean = down + (0.07 if i == 2 else -0.06)
        dart(c, OX, OY + 8, lean, 84, 15)
        c.on &= YY < OY + 2
        rows = [(OX + u * 13, OY + 3, -math.pi / 2 + u * 1.0, 17 - 3 * abs(u) + 4 * (i == 2), 5, 4 * u) for u in (-1.6, -0.8, 0, 0.8, 1.6)]
        flames(c, rows)
        c.dot(OX, OY + 2, 32, lambda X, Y: np.hypot((X - OX) / 27, (Y - OY - 3) / 6.4) < 1, WAVE)
        c.dot(OX, OY + 2, 32, lambda X, Y: (np.hypot((X - OX) / 23, (Y - OY - 3) / 4.8) < 1), PALE)
        c.dot(OX, OY + 2, 32, lambda X, Y: (np.hypot((X - OX) / 17, (Y - OY - 3) / 3) < 1), SEA)
    else:
        k, rng = i - 4, random.Random(6)
        rows = []
        for q in range(9):
            u = (q / 8 - 0.5) * 2
            a = -math.pi / 2 + u * 1.25
            start = (4, 20, 38)[k]
            rows.append((OX + math.cos(a) * start * 1.1, OY - 6 + math.sin(a) * start - 4 * k, a, rng.uniform(26, 44) * (1, 0.8, 0.46)[k], (10, 8, 5)[k], 8 * u))
        flames(c, rows)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(23)
    r = (36, 60, 80, 94, 104, 112, 118)[i]
    thin = (1, 1, 0.94, 0.8, 0.62, 0.42, 0.24)[i]
    a, d = np.arctan2((YY - OY) / 0.86, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.86)
    rows = []
    for k in range(13):
        b = k / 13 * math.tau + 0.2
        start = r * (0.1 if i < 2 else 0.6 + 0.05 * i)
        rows.append((OX + math.cos(b) * start, OY + math.sin(b) * start * 0.86, b, r * rng.uniform(0.34, 0.6) * thin, 19 * thin, 15 if k % 2 else -15))
    for share, tone in SPRAY:
        flames(c, rows, ((share, tone),))
        if i < 2:
            disc(c, OX, OY, r * 0.82 * share ** 0.5, ((1, tone),))
        else:
            inner = r * (0.54 + 0.06 * i) + 4 * np.sin(a * 13 + 1)
            c.put((d > inner + 6 * (1 - share) * thin) & (d < inner + 22 * thin * share), tone)
    c.ink(INK)
    for k in range(9):  # arrows that fly out of it
        b = (k + 0.5) / 9 * math.tau + rng.uniform(-0.12, 0.12)
        far = r * (1.22 + 0.05 * i)
        if i < 6:
            t = Canvas()
            dart(t, OX + math.cos(b) * far, OY + math.sin(b) * far * 0.9, math.atan2(math.sin(b) * 0.9, math.cos(b)), 48 * (0.5 + 0.5 * thin), 11 * (0.4 + 0.6 * thin))
            t.ink(INK)
            c.rgb[t.on], c.on[t.on] = t.rgb[t.on], True
    if i > 4:
        c.on &= shards((i - 4) * 0.26, 20, 7)
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2, (22, 19, 15, 10)[i], (6.6, 5.6, 4.6, 3.4)[i], (3, -3, 2, 0)[i], (SEA, AQUA, WHITE))
    c.ink(INK)
    return c


def foam(i):
    c = Canvas()
    for k, (x, y, r) in enumerate(((-9, 2, 8), (0, -4, 10), (10, 1, 7), (3, 5, 7))):
        q = r * (0.8, 1, 0.8, 0.46)[i]
        spread = 1 + 0.25 * i
        disc(c, OX + x * spread, OY + y * spread, q, ((1, WAVE), (0.84, PALE)))
        disc(c, OX + x * spread - 1, OY + y * spread - 2, q * 0.6, ((1, WHITE),))
    c.ink(INK)
    return c


def main():
    counts = {'pool': (pool, 9), 'whale': (whale, 11), 'fountain': (fountain, 8), 'arrow': (arrow, 7), 'burst': (burst, 7), 'drop': (drop, 4), 'foam': (foam, 4)}
    bake('whale-spout', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
