"""Bakes the gate in the sky of the azure dragon's special (UL02, move 592) into the pixel part pack `sky-gate`.

    python scripts/vfx/specials/bake_sky_gate.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  gate              a round gate, armed like the dragon, seen from above: its rings come (4), its blades draw back (4),
                    lights run inwards (4), it fires (2), it goes to pieces (5); 19
  beam              the light that falls out of it: a thread, two full, then hollow so that the foe is seen (8)
  aim               its picture on the floor under the foe: opens (4), lit (2), goes out (3)
  splash            light thrown up from the floor, open in the middle (7)
  halo, mote, bit   a ring that runs down the light (5), sparks of it (4), pieces of the gate (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, COAL, SLATE, NAVY, BLUE, SKY = rgb('0b0d18', '1d2133', '363c57', '0f2f9c', '1f5cf0', '4aa6ff')
CYAN, ICE, WHITE, GOLD, SAND, BRONZE = rgb('38e4f4', 'b4f6ff', 'ffffff', 'f2c879', 'fbe5b4', 'b07a36')
FLAT, DEEP = 0.44, 16


def ring(dy=0):
    x, y = XX - OX, (YY - OY - dy) / FLAT
    return np.hypot(x, y), np.degrees(np.arctan2(y, x)) % 360


def claws(c, r, size, shown):
    """Eight golden claws round the rim, those at the back first."""
    for k in sorted(range(8), key=lambda q: math.sin(math.radians(q * 45 + 22.5))):
        a = math.radians(k * 45 + 22.5)
        if k / 8 >= shown:
            continue
        x, y, ox, oy = OX + math.cos(a) * r, OY + math.sin(a) * r * FLAT, math.cos(a), math.sin(a) * FLAT
        px, py = -math.sin(a) * 13, math.cos(a) * 13 * FLAT
        tip = (x + ox * size, y + oy * size - 15)
        c.poly([(x - px, y - py), (x + px, y + py), (x + px * 0.8, y + py * 0.8 + 11), tip], BRONZE)
        c.poly([(x - px, y - py), (x + px * 0.5, y + py * 0.5), tip], GOLD)
        c.poly([(x - px * 0.5, y - py * 0.5), (x, y), tip], SAND)


def gate(i):
    c = Canvas()
    come, wide = (min(3, i), 0) if i < 4 else (3, (0.2, 0.48, 0.78, 1)[min(i - 4, 3)])
    lit = 0 if i < 4 else i - 7 if 8 <= i < 12 else 5 if i in (12, 13) else 0
    R = 118 if i != 12 else 122
    r, a = ring()
    low, _ = ring(DEEP)
    wall = (low <= R) & (r > R) & (YY > OY - 4)
    if come == 0:  # first only the light of its outline
        c.put(np.abs(r - R) < 5, CYAN)
        c.put(np.abs(r - R) < 2.4, WHITE)
        return c
    claws(c, R - 4, 26, (0, 0.5, 1, 1)[come])
    c.put(wall, COAL)
    c.put(wall & (low > R - 5), INK)
    c.put(wall & (np.abs((a % 45) - 22.5) < 3), BRONZE)
    c.put(wall & (np.abs(low - R + 9) < 2.2) & (np.abs((a % 45) - 22.5) > 9), CYAN if lit else NAVY)
    outer = (r <= R) & (r > 90)
    c.put(outer, SLATE)
    c.put(outer & (r > R - 5), GOLD)
    c.put(outer & (r < 95), BRONZE)
    c.put(outer & (np.abs(a % 45) < 1.6), INK)
    c.put(outer & (np.abs(r - 104) < 4.4) & (np.abs((a % 45) - 22.5) < 11), CYAN if lit in (1, 5) else NAVY)
    c.put(outer & (np.abs(r - 105) < 2) & (np.abs((a % 45) - 22.5) < 9), WHITE if lit in (1, 5) else BLUE)
    if come >= 2:
        mid = (r <= 90) & (r > 64)
        c.put(mid, NAVY)
        c.put(mid & (r > 85), COAL)
        c.put(mid & (np.abs((a + 11) % 30 - 15) < 11) & (np.abs(r - 75) < 7), BLUE if lit not in (2, 5) else SKY)
        c.put(mid & (np.abs((a + 11) % 30 - 15) < 8) & (np.abs(r - 76.5) < 3), SKY if lit not in (2, 5) else WHITE)
    if come >= 3:
        inner = r <= 64
        hole = 58 * wide
        c.put(inner, COAL)
        swirl = (a + r * 1.1) % 60
        c.put(inner & (swirl < 34), SLATE)
        c.put(inner & (np.abs(swirl - 34) < 3), GOLD)
        c.put(inner & (swirl < 2.4), INK)
        c.put(inner & (r > 59), GOLD)
        c.put(r <= hole + 5, INK)
        c.put(r <= hole, NAVY)
        c.put(r <= hole - 6, BLUE)
        depth = ring(-5)[0]
        if lit:
            for q, tone in ((0.86, SKY), (0.62, CYAN), (0.42, ICE), (0.24, WHITE)):
                c.put((depth <= hole * q * (0.55 + 0.12 * min(lit, 4))) & (r <= hole), tone)
        else:
            c.put((np.abs(depth - hole * 0.6) < 2.4) & (r <= hole), SKY)
    if i >= 14:
        keep = shards((i - 13) * 0.2, 26, 5)
        c.on &= keep
    c.ink(INK)
    return c


LONG = 208


def beam(i):
    """From the gate (top) to the floor (pivot). Its middle opens after the second full picture."""
    c = Canvas()
    y = (OY - YY) / LONG
    on = (y >= 0) & (y <= 1)
    x = np.abs(XX - OX) + 1.2 * (np.sin(YY * 0.9 + i) > 0.55)
    foot = np.sqrt(np.clip(1 - (XX - OX) ** 2 / 60 ** 2, 0, 1)) * 16  # a round foot
    on |= (y < 0) & (YY - OY < foot)
    wide = (5, 46, 50, 52, 53, 54, 55, 56)[i]
    if i == 0:
        c.put(on & (x < 6), SKY)
        c.put(on & (x < 3), WHITE)
        return c
    if i < 3:
        for q, tone in ((1, BLUE), (0.86, SKY), (0.7, CYAN), (0.5, ICE), (0.3, WHITE)):
            c.put(on & (x < wide * q), tone)
        return c
    thick = (17, 12, 8, 5, 2.4)[i - 3]
    gap = np.ones_like(on) if i < 5 else np.sin(YY * 0.09 + i * 2) > -0.75 + 0.45 * (i - 5)
    edge = on & (x < wide) & (x > wide - thick) & gap
    c.put(edge, BLUE)
    c.put(edge & (x > wide - thick * 0.8) & (x < wide - thick * 0.14), CYAN)
    c.put(edge & (x > wide - thick * 0.6) & (x < wide - thick * 0.3), WHITE)
    rng = random.Random(i)
    for _ in range(9 - i):  # threads of light that still run down
        px, top, long = OX + rng.uniform(-36, 36), OY - LONG * rng.uniform(0.35, 1), rng.uniform(30, 60)
        c.put((np.abs(XX - px) < 1.8) & (YY > top) & (YY < top + long), ICE)
    return c


def aim(i):
    c, (r, a) = Canvas(), ring()
    grow = (0.35, 0.7, 0.94, 1, 1, 1, 1, 1, 1)[i]
    R = 92 * grow
    hot = i in (4, 5)
    for q, w in ((R, 5), (R * 0.76, 2.6), (R * 0.42, 3)):
        c.put(np.abs(r - q) < w, CYAN if hot else SKY)
        c.put(np.abs(r - q) < w * 0.4, WHITE if hot else ICE)
    c.put((np.abs((a + i * 9) % 45 - 22.5) < 8) & (np.abs(r - R * 0.88) < 4.5), GOLD)
    c.put((np.abs((a - i * 9) % 60 - 30) < 3) & (r > R * 0.46) & (r < R * 0.72), SKY)
    if i > 5:
        c.on &= shards((i - 5) * 0.27, 18, 8)
    return c


def splash(i):
    """Sheets of light to both sides; from the third picture on the middle is free."""
    c, rng = Canvas(), random.Random(12)
    high, out = (0.6, 1, 1.06, 1, 0.84, 0.6, 0.34)[i], (0.5, 0.8, 1, 1.16, 1.3, 1.42, 1.5)[i]
    for k in range(17):
        u = k / 16 * 2 - 1
        if i > 1 and abs(u) < (0.3, 0.42, 0.52, 0.6, 0.7)[i - 2]:
            continue
        a = -math.pi / 2 + u * 1.12
        long = (40 + 52 * rng.random()) * high * (1.15 - 0.3 * abs(u))
        tongue(c, OX + u * 62 * out, OY + 10 * (1 - u * u), a, long, (13 - 1.2 * i), 0.24 * (1 if u > 0 else -1), (BLUE, CYAN, WHITE))
    c.ink(NAVY)
    return c


def halo(i):
    c, (r, _) = Canvas(), ring()
    R, w = (40, 50, 58, 64, 68)[i], (8, 7, 5, 3.4, 1.8)[i]
    c.put(np.abs(r - R) < w, SKY)
    c.put(np.abs(r - R) < w * 0.5, WHITE if i < 3 else ICE)
    return c


def mote(i):
    c, r = Canvas(), (4.6, 6, 4.4, 2.4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    c.put(x + y * 0.5 <= r, CYAN)
    c.put(x + y * 0.5 <= r * 0.5, WHITE)
    return c


def bit(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-9, -5), p(6, -7), p(10, 3), p(-4, 7)], SLATE)
    c.poly([p(-9, -5), p(6, -7), p(7, -4), p(-8, -1)], GOLD)
    c.poly([p(-3, 1), p(4, 0), p(3, 4), p(-2, 4)], CYAN)
    c.ink(INK)
    return c


def main():
    counts = {'gate': (gate, 19), 'beam': (beam, 8), 'aim': (aim, 9), 'splash': (splash, 7), 'halo': (halo, 5), 'mote': (mote, 4), 'bit': (bit, 4)}
    bake('sky-gate', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
