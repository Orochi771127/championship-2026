"""Bakes the water tower of the red barrel robot's special (AW08, move 341) into the pixel part pack `water-tower`.

    python scripts/vfx/specials/bake_water_tower.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  tower             a rusty red city water tower with silver hoops on four legs, behind the foe; it stands on the floor 112 below
                    the pivot: comes up out of the floor (3), stands (2), poison shines through its seams (2), its legs give way
                    (2), falls to pieces (4); 13
  wheel             the golden cog that is its valve, turning (6)
  rain              the curtain of poison under the tank, from 6 below the pivot to the floor: starts (2), falls (4), ends (3); 9
  burst             the blow: a crown of poison, hollow (7)
  puddle            poison on the floor: spreads (3), bubbles (3), dries (3); 9
  splash, drop      where a drop lands, and drops in the air (5 and 3)
  scrap, fume       bits of the tower and green smoke (5 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, SOOT, IRON, STEEL, SILVER, WHITE = rgb('16100e', '38302e', '625856', '948a8a', 'c8c0c4', 'fffaf4')
MAROON, BRICK, RED, SCARLET, PINK = rgb('5c1414', '8e1e1c', 'c42a28', 'e8483a', 'ff8c70')
UMBER, RUST, AMBER = rgb('5a2e16', '94501e', 'c87a30')
BRONZE, OCHRE, GOLD, CREAM = rgb('8a5a10', 'd09c18', 'f8d42c', 'fff4a0')
PINE, MOSS, GREEN, LIME, PALE = rgb('1c4a10', '389018', '66d810', '9cff2c', 'e8ffb0')
FLOOR = OY + 112
#        rises          stands  shines  gives way  pieces
DOWN = (178, 96, 24, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
DROP = (0, 0, 0, 0, 0, 0, 0, 14, 44, 52, 62, 76, 92)
TILT = (0, 0, 0, 0, 0, 0, 0, 4, 11, 13, 14, 15, 16)


def noise(u, v, seed=0.0):
    return (np.sin(u * 0.13 + seed) * np.cos(v * 0.17 - seed) + 0.6 * np.sin(u * 0.31 - v * 0.23 + 2 * seed) + 0.4 * np.cos(u * 0.57 + v * 0.49 + seed)) / 2


def beam(c, x0, y0, x1, y1, r, tones):
    near_line(c, x0, y0, x1, y1, r + 1.8, INK)
    near_line(c, x0, y0, x1, y1, r, tones[0])
    near_line(c, x0 - r * .35, y0 - r * .2, x1 - r * .35, y1 - r * .2, r * .5, tones[1])


def tower(i):
    c = Canvas()
    down, drop, lit = DOWN[i], DROP[i], i in (5, 6)
    turn = math.radians(TILT[i])
    ox, oy = OX + drop * 0.5, OY - 64 + down + drop  # the middle of the tank
    def world(u, v):
        return ox + u * math.cos(turn) - v * math.sin(turn), oy + u * math.sin(turn) + v * math.cos(turn)
    base = FLOOR + down
    # Legs: two behind, two before; they buckle outward at the knee.
    knees = {}
    def leg(foot, depth, head, side, tones, r):
        hx, hy = world(head, 48)
        fx, fy = OX + foot, base - depth
        kx, ky = (hx + fx) / 2 + side * drop * 0.72, (hy + fy) / 2 + drop * 0.12
        knees[foot] = ((hx, hy), (kx, ky), (fx, fy))
        beam(c, hx, hy, kx, ky, r, tones)
        beam(c, kx, ky, fx, fy, r, tones)
        c.poly([(fx - 13, fy + 1), (fx - 9, fy - 8), (fx + 9, fy - 8), (fx + 13, fy + 1)], INK)
        c.poly([(fx - 10, fy - 1), (fx - 7, fy - 6), (fx + 7, fy - 6), (fx + 10, fy - 1)], tones[1])
    for side in (-1, 1):
        leg(side * 50, 20, side * 34, side, (SOOT, IRON), 4)
    def brace(a, b, r, tones):
        (h0, k0, f0), (h1, k1, f1) = knees[a], knees[b]
        mid = lambda p, q, t: (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
        beam(c, *mid(h0, k0, .1), *mid(k1, f1, .05), r, tones)
        beam(c, *mid(h1, k1, .1), *mid(k0, f0, .05), r, tones)
        beam(c, *mid(k0, f0, .05), *mid(k1, f1, .05), r, tones)
    brace(-50, 50, 1.6, (SOOT, IRON))
    for side in (-1, 1):
        leg(side * 88, 0, side * 56, side, (IRON, SILVER if side < 0 else STEEL), 6)
    brace(-88, 88, 2.2, (RUST, AMBER))
    for (h, k, f) in knees.values():
        c.dot(k[0], k[1], 9, lambda X, Y: np.hypot(X - k[0], Y - k[1]) < 6.4, INK)
        c.dot(k[0], k[1], 9, lambda X, Y: np.hypot(X - k[0], Y - k[1]) < 4.6, OCHRE)
        c.dot(k[0], k[1], 9, lambda X, Y: np.hypot(X - k[0] + 1, Y - k[1] + 1) < 2.4, CREAM)
    # The tank, in its own measures: u across, v down.
    dx, dy = XX - ox, YY - oy
    u, v = dx * math.cos(turn) + dy * math.sin(turn), -dx * math.sin(turn) + dy * math.cos(turn)
    t = Canvas()
    n = np.clip(u / 74, -1, 1)
    bow = np.sqrt(1 - n ** 2)
    w = v - 9 * bow
    shade = -0.62 * n + 0.72 * bow
    # Pan with holes below: a shower for a whole street.
    pan = np.hypot(u / 84, (v - 60) / 15) < 1
    t.put(np.hypot(u / 84, (v - 64) / 15) < 1, SOOT)
    t.put(pan, STEEL)
    t.put(pan & (u < -14), SILVER)
    t.put(np.hypot(u / 78, (v - 61) / 11.5) < 1, IRON)
    for k in range(-5, 6):
        for j in (-1, 0, 1):
            hx, hy = k * 13 + (j % 2) * 6, 63 + j * 6
            t.put((np.hypot(hx / 72, (hy - 61) / 10) < 1) & (np.hypot(u - hx, (v - hy) * 1.7) < 3.4), INK if i < 5 else GREEN if not lit else PALE)
    bowl = (np.abs(u) < 74 - np.clip(w - 38, 0, 30) * 1.6) & (w > 30) & (w < 50)
    t.put(bowl, SOOT)
    t.put(bowl & (shade > 0.3), IRON)
    t.put(bowl & (shade > 0.75), STEEL)
    body = (np.abs(u) < 74) & (w > -50) & (w < 40)
    t.put(body, MAROON)
    for level, tone in ((0.02, BRICK), (0.34, RED), (0.78, SCARLET), (0.925, PINK)):
        t.put(body & (shade > level), tone)
    plate = ((np.arcsin(n) * 7 / math.pi + 0.5 * (w > -5)) % 1)
    t.put(body & (np.abs(plate - 0.5) < 0.035), MAROON if not lit else LIME)
    rust = noise(u, w * 0.8, 1.7)
    streak = noise(u * 2.3, 4.0, 0.6) * 24
    eaten = body & ((rust > 0.46) | ((w > 0) & (w < 4 + streak)) | ((w < 0) & (w > -46) & (w < -44 + streak)))
    t.put(eaten, RUST)
    t.put(eaten & (shade > 0.5), AMBER)
    t.put(body & (rust > 0.7), UMBER)
    for at, wide in ((-45, 5.5), (-3, 4.5), (36, 6)):  # silver hoops with rivets
        hoop = (np.abs(u) < 76) & (np.abs(w - at) < wide)
        t.put((np.abs(u) < 77) & (np.abs(w - at) < wide + 1.6), INK)
        t.put(hoop, IRON)
        t.put(hoop & (shade > 0.1), STEEL)
        t.put(hoop & (shade > 0.55), SILVER)
        t.put(hoop & (shade > 0.55) & (w - at < -wide * 0.4), WHITE)
        t.put(hoop & (np.abs((np.arcsin(n) * 14 / math.pi) % 1 - 0.5) < 0.11) & (np.abs(w - at) < 1.6), INK)
    for x in (-47, 47):  # glasses that show the poison in it
        for grow, tone in ((5, INK), (3.4, OCHRE), (0.6, INK), (-0.6, PINE)):
            t.put((np.abs(u - x) < 9 + grow) & (np.abs(w - 17) < 13 + grow), tone)
        fill = (np.abs(u - x) < 8) & (np.abs(w - 17) < 12) & (w > (10 if i < 3 else 6) + 2 * np.sin(u * 0.7 + i * 2))
        t.put(fill, GREEN if not lit else LIME)
        t.put(fill & (u - x < -2), LIME if not lit else PALE)
    # The roof: a cone of tin plates with a crown on its point.
    high = -50 - v + 9 * bow
    k = np.clip(high / 42, 0, 1)
    roof = (high > 0) & (v > -96) & (np.abs(u) < 84 * (1 - k ** 0.9) + 2) & (high < 43)
    roof |= (np.abs(u) < 84) & (np.abs(high) < 4)
    m = np.clip(u / (84 * (1 - k ** 0.9) + 3), -1, 1)
    t.put(roof, SOOT)
    for level, tone in ((-0.62, IRON), (-0.12, STEEL), (0.36, SILVER)):
        t.put(roof & (-m > level), tone)
    t.put(roof & (np.abs((m * 3.5) % 1 - 0.5) < 0.05), INK)
    t.put(roof & (noise(u * 1.4, v, 3.3) > 0.5), RUST)
    t.put(roof & (high < 3) & (high > -4), OCHRE)
    t.put(roof & (high < 3) & (high > 0) & (u < 20), GOLD)
    for grow, tone in ((2, INK), (0, OCHRE), (-2.4, GOLD)):
        pts = [(-15, -88), (-21, -112), (-9, -102), (0, -120), (9, -102), (21, -112), (15, -88)]
        t.poly([world(px * (1 + grow / 18), py + (grow if py > -90 else -grow)) for px, py in pts], tone)
    c.put(grown(t.on), INK)
    c.rgb[t.on] = t.rgb[t.on]
    # A ladder down one leg.
    if i < 9:
        lx, ly = world(66, 40)
        for s in (-5, 5):
            near_line(c, lx + s, ly, OX + 112 + s, base - 4, 1.4, INK if s > 0 else OCHRE)
        for q in range(9):
            f = (q + 0.5) / 9
            x, y = lx + (OX + 112 - lx) * f, ly + (base - 4 - ly) * f
            near_line(c, x - 5, y, x + 5, y, 1.2, OCHRE)
    if down:  # it breaks out of the street
        c.on &= YY < FLOOR + 1
        for q in range(17):
            f = (q / 16 - .5) * 2
            h = (30, 24, 14)[i] * (0.6 + 0.4 * ((q * 5) % 3))
            c.poly([(OX + f * 98 - 10, FLOOR + 6), (OX + f * 108, FLOOR - h), (OX + f * 98 + 10, FLOOR + 6)], (IRON, STEEL, SOOT)[q % 3])
    if i > 8:
        c.on &= shards((i - 8) * 0.19, 26, 4)
    c.on &= YY < FLOOR + 8
    c.ink(INK)
    return c


def wheel(i):
    c = Canvas()
    x, y, a0 = XX - OX, YY - OY, i / 6 * math.tau / 4
    r, a = np.hypot(x, y), np.arctan2(y, x) - a0
    teeth = 25 + 5 * (np.cos(a * 8) > 0.1)
    ring = (r < teeth) & ((r > 14) | (np.abs(np.sin(a * 2)) * r < 4.2) | (r < 8))
    c.put(ring, OCHRE)
    c.put(ring & (x * 0.6 + y * 0.8 < -2), GOLD)
    c.put(ring & (r > 15) & (r < 18), BRONZE)
    c.put(ring & (r > 21) & (r < 23.5) & (x * 0.6 + y * 0.8 < -9), CREAM)
    c.put(ring & (x * 0.6 + y * 0.8 > 15), BRONZE)
    for rad, tone in ((8.5, INK), (7, RED), (4, PINK)):
        c.put(r < rad, tone)
    c.ink(INK)
    return c


def rain(i):
    """Threads and long drops side by side, no two alike."""
    c, rng = Canvas(), random.Random(21)
    top, floor = OY + 6, OY + 114
    span = floor - top
    for k in range(23):
        x = OX + (k - 11) * 7.3 + rng.uniform(-1.5, 1.5)
        speed, phase, w, first = rng.choice((1, 1, 2)), rng.random(), rng.choice((2.6, 3.4, 4.6)), rng.uniform(0.75, 1.1)
        edge = 9 * (1 - ((k - 11) / 11.5) ** 2)
        for j in range(2):
            head = ((phase + j * 0.5 + (i % 4) * 0.25 * speed) % 1) * 1.35
            long = rng.uniform(0.42, 0.66)
            lo, hi = head - long, head
            if i < 2:
                lo, hi = max(lo, 0), min(hi, (0.36, 0.82)[i] * first)
            if i > 5:
                lo = max(lo, (0.3, 0.58, 0.82)[i - 6] * first)
            lo, hi = max(lo, 0), min(hi, 1)
            if hi - lo < 0.06:
                continue
            y0, y1 = top + edge + lo * span, top + edge * (1 - hi) + hi * span - 3
            for grow, tone in ((1.6, PINE), (0, GREEN if k % 3 else MOSS), (-1.2, LIME if k % 3 else GREEN)):
                r = w + grow
                on = (YY > y0 - grow) & (YY < y1) & (np.abs(XX - x) < r * np.clip((YY - y0 + grow) / 26, 0.12, 1))
                on |= np.hypot(XX - x, (YY - y1) * 0.8) < r * 1.12
                c.put(on, tone)
            c.put(np.hypot(XX - x + 0.8, YY - y1 + 1) < w * 0.5, PALE)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(11)
    r = (50, 80, 88, 97, 106, 113, 119)[i]
    n = 22
    for k in range(n):
        a = k / n * math.tau + rng.uniform(-0.1, 0.1)
        up = 0.75 + 0.35 * max(0, -math.sin(a))
        start = r * (0.26 if i < 2 else 0.52 + 0.065 * i)
        long = r * rng.uniform(0.38, 0.72) * up * (1 if i < 4 else 0.6)
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * 0.9
        w = (21, 20, 14, 11, 8, 6, 4)[i]
        tongue(c, x, y, a, long, w, 8 * (1 if k % 2 else -1), (PINE, GREEN, LIME) if k % 4 else (MOSS, LIME, PALE))
        if i > 1:
            q, s = start + long + 5 + 2 * i, (6, 6, 6.5, 5.6, 4.6, 3.8, 3)[i] * (1 if k % 2 else 0.7)
            bx, by = OX + math.cos(a) * q, OY + math.sin(a) * q * 0.9
            for share, tone in ((1, MOSS), (0.74, LIME), (0.34, PALE)):
                c.put(np.hypot(XX - bx, YY - by) < s * share, tone)
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        q = np.hypot(XX - OX, (YY - OY) / 0.9) / (1 + 0.09 * np.sin(a * 9 + i))
        for share, tone in ((0.8, GREEN), (0.66, LIME), (0.46, PALE)):
            c.put(q < r * share, tone)
    c.ink(INK)
    return c


def puddle(i):
    c = Canvas()
    grow, dry = (0.42, 0.72, 0.94, 1, 1, 1, 1, 0.94, 0.8)[i], max(0, i - 5)
    x, y = XX - OX, (YY - OY) / 0.38
    a = np.arctan2(y, x)
    r = np.hypot(x, y) / (112 * grow * (1 + 0.1 * np.sin(a * 3 + 1) + 0.07 * np.sin(a * 5 - 0.6) + 0.04 * np.sin(a * 8 + 2)))
    for share, tone in ((1, PINE), (0.93, MOSS), (0.82, GREEN)):
        c.put(r < share, tone)
    c.put((r < 0.8) & (r > 0.72) & (y < 0), LIME)
    wave = noise(x * 1.1 + i * 6, y * 1.4, 0.8 + i * 0.3)
    c.put((r < 0.72) & (wave > 0.3), MOSS)
    c.put((r < 0.72) & (wave < -0.42), LIME)
    for k, (bx, by, s) in enumerate(((-52, -6, 9), (22, 12, 11), (58, -8, 8), (-14, -15, 7), (-30, 14, 7))):
        s = s * grow * (0.5, 1, 1.25)[(i + k) % 3]
        if dry > 1:
            continue
        for share, tone in ((1.2, PINE), (1, GREEN), (0.72, LIME)):
            c.put(np.hypot(XX - OX - bx * grow, YY - OY - by * grow + s * 0.4) < s * share, tone)
        c.put(np.hypot(XX - OX - bx * grow + s * 0.3, YY - OY - by * grow + s * 0.7) < s * 0.24, PALE)
    if dry:
        c.on &= shards(dry * 0.22, 19, 8)
    c.ink(INK)
    return c


def splash(i):
    c = Canvas()
    r, tall = (7, 13, 18, 22, 25)[i], (10, 24, 26, 17, 7)[i]
    for k in range(7):
        a = -math.pi / 2 + (k - 3) * 0.36
        x = OX + math.sin((k - 3) * 0.36) * r * 1.2
        tongue(c, x, OY - (0 if i < 3 else 4), a, tall * (1 - 0.1 * abs(k - 3)), (6, 6, 5, 4, 2.6)[i], 3 * (k - 3), (MOSS, LIME, PALE))
    c.put((np.abs(np.hypot(XX - OX, (YY - OY) / 0.36) - r) < (4, 4, 3.4, 2.6, 1.8)[i]) & (YY > OY - 1), GREEN)
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    s = (6, 5, 4)[i]
    y = YY - OY
    on = (np.hypot(XX - OX, y) < s) | ((y < 0) & (y > -s * 4) & (np.abs(XX - OX) < s * 0.94 * np.clip(1 + y / (s * 4), 0, 1)))
    c.put(on, GREEN)
    c.put(on & (XX < OX), LIME)
    c.put(np.hypot(XX - OX + s * .3, y + s * .2) < s * 0.36, PALE)
    c.ink(PINE)
    return c


def scrap(i):
    c, a = Canvas(), i * 1.25 + 0.5
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r)
    if i == 4:  # a cog
        r, b = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
        on = (r < 8.5 + 3 * (np.cos(b * 6) > 0)) & (r > 3.4)
        c.put(on, OCHRE)
        c.put(on & (XX + YY < OX + OY), GOLD)
    else:
        dark, light, edge = ((BRICK, SCARLET, PINK), (IRON, SILVER, WHITE), (RUST, AMBER, OCHRE), (MAROON, RED, SCARLET))[i]
        c.poly([p(0, 14), p(1.2, 9), p(2.9, 13), p(4.3, 10)], dark)
        c.poly([p(0, 12), p(2.9, 11), p(4.3, 8)], light)
        c.poly([p(2.9, 13), p(4.3, 10), p(3.6, 7)], edge)
    c.ink(INK)
    return c


def fume(i):
    c = Canvas()
    s, thin = (9, 14, 17, 18, 15)[i], (0, 0, 0.12, 0.34, 0.62)[i]
    for k, (dx, dy, r) in enumerate(((-0.7, 0.2, 0.7), (0.6, 0.3, 0.75), (0, -0.4, 1), (0.9, -0.5, 0.5))):
        x, y = OX + dx * s, OY + dy * s
        for share, tone, sx in ((1, PINE, 0), (0.8, MOSS, -1), (0.45, GREEN, -3)):
            c.put(np.hypot(XX - x - sx, YY - y - sx) < s * r * share * (1 - 0.4 * thin), tone)
    if thin:
        c.on &= shards(thin * 0.7, 11, 5)
    c.ink(INK)
    return c


def main():
    counts = {'tower': (tower, 13), 'wheel': (wheel, 6), 'rain': (rain, 9), 'burst': (burst, 7), 'puddle': (puddle, 9), 'splash': (splash, 5), 'drop': (drop, 3), 'scrap': (scrap, 5), 'fume': (fume, 5)}
    bake('water-tower', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
