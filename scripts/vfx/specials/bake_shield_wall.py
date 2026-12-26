"""Bakes the star shields and the sword of the star knight's special (AW03, move 326) into the pixel part pack `shield-wall`.

    python scripts/vfx/specials/bake_shield_wall.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  shield, turned    a tall shield, navy and gold with a cyan star, from the front and half from the side; its lower point is 66
                    below the pivot: rises out of light (2), stands (1), its star lights up (2), to pieces (3); 8 each
  sword             the giant sword, its point down to the right: made of light (2), shines (3), white (1), to pieces (3); 9
  burst             the blow: a star of light with four long arms, hollow (7)
  mark              a star on the floor (5)
  glint, chip       sparks and splinters (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, NIGHT, NAVY, ROYAL, AZURE = rgb('0e1220', '1a2448', '2a3c80', '4460b8', '7c9ce8')
UMBER, BRONZE, GOLD, STRAW, CREAM = rgb('4c3820', '8a6a38', 'cda458', 'f2d490', 'fff6da')
STEEL, SILVER, PEARL, WHITE = rgb('6c7488', 'aab2c4', 'dce2ee', 'ffffff')
TEAL, CYAN, ICE = rgb('1c8cc0', '40e4ff', 'c4faff')


def kite(X, Y, s=1.0):
    """Inside of the shield, `s` times its size: a crest in the middle of the top, a long point below."""
    x, t = np.abs(X) / s, (Y / s + 60) / 126
    q = np.clip(t, 0, 1)
    wide = np.where(q < 0.3, 34 + 11 * np.sin(q / 0.3 * math.pi / 2), 45 * (1 - np.clip((q - 0.3) / 0.7, 0, 1) ** 1.75))
    return (t < 1) & (x < wide) & (Y / s > -60 + 11 * np.clip(x / 34, 0, 1.3) ** 0.7 - 6 * np.clip(1 - x / 9, 0, 1))


def star(X, Y, r, thin=0.55):
    return (np.abs(X) / r) ** thin + (np.abs(Y) / r) ** thin < 1


def shield(turn, i):
    c, lit = Canvas(), (0, 0, 0, 1, 2, 2, 2, 2)[i]
    squeeze, off = (0.66, 7) if turn else (1.0, 0)
    x, y = (XX - OX) / squeeze, YY - OY
    # Golden points that stand off: a crown on the top, one at each side.
    for a, long, wide in ((-90, 92, 11), (-118, 80, 9), (-62, 80, 9), (172, 58, 9), (8, 58, 9)):
        ux, uy = math.cos(math.radians(a)) * squeeze, math.sin(math.radians(a))
        px, py = -uy, ux
        for w, tone in ((wide, BRONZE), (wide * 0.62, GOLD), (wide * 0.26, STRAW)):
            c.poly([(OX + ux * 26 + px * w, OY + uy * 26 + py * w), (OX + ux * long, OY + uy * long), (OX + ux * 26 - px * w, OY + uy * 26 - py * w)], tone)
    c.ink(INK)
    if turn:  # its thickness
        c.put(kite((XX - OX - 6) / squeeze, y, 1.03), INK)
        c.put(kite((XX - OX - 5) / squeeze, y), BRONZE)
    c.put(kite(x, y, 1.04), INK)
    left = XX - OX < -off + 2
    def layer(s, dark, light):
        on = kite(x, y, s)
        c.put(on, dark)
        c.put(on & left, light)
        return on
    layer(1, BRONZE, GOLD)
    c.put(kite(x, y, 1) & ~kite(x + 1.6, y + 2.2, 0.985), STRAW)
    c.put(kite(x, y, 0.9), INK)
    layer(0.86, NIGHT, NAVY)
    on = kite(x, y, 0.86)
    c.put(on & (y < -6 - np.abs(x) * 0.5) & left, ROYAL)
    c.put(on & (np.abs((x + y * 0.5) % 21 - 10) < 1.2) & (y > 4), NAVY)
    if turn:
        x = x + off
    d = np.abs(x) / 25 + np.abs(y + 4) / 44
    for share, dark, light in ((1.12, INK, INK), (1, BRONZE, GOLD), (0.84, STEEL, SILVER), (0.62, NIGHT, NAVY)):
        c.put(d < share, dark)
        c.put((d < share) & (x < 1), light)
    big = (0, 0, 0, 8, 18)[min(i, 4)]
    if big:
        c.put(star(x, y + 4, 36 + big), CYAN)
    for r, tone in ((24 + big, TEAL if lit < 2 else CYAN), (19 + big, CYAN if lit < 2 else ICE), (11 + big, ICE if lit < 2 else WHITE), (5 + big, WHITE)):
        c.put(star(x, y + 4, r, 0.7), tone)
    if i < 2:  # light that hardens from below
        edge = OY + (34, -26)[i] + 6 * np.sin(XX * 0.35)
        gone, seam = c.on & (YY < edge), c.on & (YY >= edge) & (YY < edge + 12)
        c.put(c.on & (YY >= edge) & (YY < edge + 30), CYAN)
        c.put(seam, WHITE)
        rim = gone & ~kite((XX - OX) / squeeze, y, 0.93)
        c.on &= ~gone | rim
        c.put(rim, ICE)
    if i > 4:
        c.on &= shards((i - 4) * 0.24, 19, 7 + turn)
    c.ink(INK)
    return c


TURN = math.radians(42)


def sword(i):
    c = Canvas()
    ux, uy = math.cos(TURN), math.sin(TURN)
    a, b = (XX - OX) * ux + (YY - OY) * uy, -(XX - OX) * uy + (YY - OY) * ux  # along (the point at +190), across (+ = lower left)
    white = i == 5
    # The blade: a long leaf, a groove of navy down the middle with cyan light in it.
    k = np.clip((a + 78) / 268, 0, 1)
    wide = np.where(k < 0.72, 21 + 5 * np.sin(k / 0.72 * math.pi) - 3 * k, 18.8 * (1 - np.clip((k - 0.72) / 0.28, 0, 1) ** 1.5))
    blade = (a > -80) & (a < 190) & (np.abs(b) < wide)
    c.put((a > -80) & (a < 193) & (np.abs(b) < wide + 2.2), INK)
    c.put(blade, SILVER)
    c.put(blade & (b < 0), PEARL)
    c.put(blade & (b < -wide * 0.66), WHITE)
    c.put(blade & (b > wide * 0.66), STEEL)
    groove = (a > -74) & (a < 118) & (np.abs(b) < 8 * (1 - np.clip((a - 60) / 58, 0, 1)) ** 0.8)
    c.put((a > -78) & (a < 126) & (np.abs(b) < 10.4 * (1 - np.clip((a - 60) / 66, 0, 1)) ** 0.8), NAVY)
    c.put(groove, TEAL)
    c.put(groove & (np.abs(b) < 5), CYAN)
    c.put(groove & (np.abs(b + 1) < 2) & ((a * 1.0 + i * 13) % 39 < 26), ICE)
    shine = (a + b * 0.8 - (i * 62 - 40)) % 186  # a band of light that runs down
    c.put(blade & ~groove & (shine < 15), WHITE)
    c.put(blade & ~groove & (shine > 20) & (shine < 25), WHITE)
    # Guard: two golden wings with navy between, a star in the middle; grip and pommel.
    for side in (-1, 1):
        for n, (long, lean, w) in enumerate(((78, 0.42, 13), (58, 0.12, 12), (40, -0.25, 11))):
            dx, dy = math.sin(lean), side * math.cos(lean)
            def at(p, q):
                p2, q2 = -84 + dx * p + dy * q * side, dy * p - dx * q * side
                return OX + p2 * ux - q2 * uy, OY + p2 * uy + q2 * ux
            for grow, dark in ((3, INK), (0, BRONZE), (-4, GOLD), (-8, STRAW)):
                if w + grow > 2:
                    c.poly([at(-4, -w - grow), at(long * 0.6, -w * 0.7 - grow), at(long + grow * 1.6, 5), at(long * 0.55, w * 0.7 + grow), at(-4, w + grow)], dark)
    grip = (a > -140) & (a < -84) & (np.abs(b) < 8)
    c.put((a > -142) & (a < -84) & (np.abs(b) < 10.4), INK)
    c.put(grip, NAVY)
    c.put(grip & (b < -1), ROYAL)
    c.put(grip & ((a - b * 0.6) % 11 < 3), GOLD)
    for px, r in ((-86, 25), (-150, 17)):
        q = np.hypot(a - px, b)
        for share, tone in ((1.12, INK), (1, BRONZE), (0.84, GOLD), (0.62, NAVY)):
            c.put(q < r * share, tone)
        c.put((q < r) & (q > r * 0.84) & (b < -2), STRAW)
        c.put(star(XX - OX - px * ux, YY - OY - px * uy, r * 0.62, 0.75), CYAN)
        c.put(star(XX - OX - px * ux, YY - OY - px * uy, r * 0.3, 0.9), WHITE)
    if white:
        c.put((a > -78) & (a < 191) & (np.abs(b) < wide + 5), CYAN)
        c.put((a > -78) & (a < 190) & (np.abs(b) < wide + 1), ICE)
        c.put(blade & (np.abs(b) < wide * 0.7), WHITE)
    if i < 2:
        body = c.on.copy()
        inner = body.copy()
        for _ in range(4):
            inner &= np.roll(inner, 1, 0) & np.roll(inner, -1, 0) & np.roll(inner, 1, 1) & np.roll(inner, -1, 1)
        c.put(body & ~inner, ICE)
        c.put(inner, CYAN)
        c.put(inner & ((np.abs(b) < wide * 0.45) & (a > -80) | (np.hypot(a + 86, b) < 15)), WHITE)
        c.on &= a < (-10 if i == 0 else 120) + 16 * np.cos(b * 0.32)
    if i > 5:
        c.on &= shards((i - 5) * 0.24, 22, 3)
    c.ink(INK if i > 1 else TEAL)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (58, 90, 96, 104, 112, 119, 124)[i]
    for k in range(24):
        arm = k % 6 == 0
        a = k / 24 * math.tau + math.radians(42 if arm else 40) + (0 if arm else rng.uniform(-0.07, 0.07))
        start = r * (0.2 if i < 2 else 0.5 + 0.07 * i)
        long = r * (1.25 - 0.1 * i if arm else rng.uniform(0.34, 0.56)) * (1 if i < 4 or arm else 0.7)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start, a, long, (22, 20, 16, 13, 10, 7, 4)[i] * (1.1 if arm else 0.7), 0, (ROYAL, CYAN, WHITE) if arm or k % 2 else (BRONZE, GOLD, CREAM))
    if i < 2:
        for r2, tone in ((1.5, CYAN), (1.22, ICE), (0.92, WHITE)):
            c.put(star(XX - OX, YY - OY, r * r2, 0.8), tone)
    c.ink(NIGHT)
    return c


def mark(i):
    c, r = Canvas(), (12, 24, 34, 28, 16)[i]
    x, y = XX - OX, (YY - OY) / 0.5
    c.put(star(x, y, r * 1.5, 0.6), ROYAL)
    c.put(star(x, y, r * 1.2, 0.6), CYAN)
    c.put(star(x, y, r * 0.8, 0.7), WHITE)
    c.ink(NIGHT)
    return c


def glint(i):
    c, r = Canvas(), (13, 10, 7, 4)[i]
    for share, tone in ((1, CYAN), (0.62, WHITE)):
        c.put(star(XX - OX, YY - OY, r * share, 0.62), tone)
    c.ink(NAVY)
    return c


def chip(i):
    c, a = Canvas(), i * 0.9 + 0.3
    p = lambda b, r: (OX + math.cos(a + b) * r, OY + math.sin(a + b) * r)
    dark, light = ((NAVY, ROYAL), (BRONZE, STRAW), (STEEL, WHITE), (BRONZE, GOLD))[i]
    c.poly([p(0, 10), p(1.9, 6), p(3.2, 8), p(4.6, 6)], dark)
    c.poly([p(0, 9), p(3.2, 7), p(4.6, 5)], light)
    c.ink(INK)
    return c


def main():
    counts = {'sword': (sword, 9), 'burst': (burst, 7), 'mark': (mark, 5), 'glint': (glint, 4), 'chip': (chip, 4)}
    bake('shield-wall', {'shield': [(shield, 0, i) for i in range(8)], 'turned': [(shield, 1, i) for i in range(8)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
