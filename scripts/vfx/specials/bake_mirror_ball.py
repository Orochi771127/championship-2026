"""Bakes the dance floor of the baboon singer's special (UL33, move 553) into the pixel part pack `mirror-ball`.

    python scripts/vfx/specials/bake_mirror_ball.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ball              the mirror ball on its chain: turning (6), flashing on the beat (2), breaking up (5); the pivot is its middle
  floor             a dance floor of lit tiles round the foe: laid from the middle (4), four beats (4), going out (4)
  lights            four coloured lights out of the ball, whose place is the pivot: wide apart (2), closing in (3), all on one
                    spot 150 px below it (2); drawn half through
  boom              the last beat: rings and bars of sound (7), hollow after one
  note-a, -b, tile  what flies off (4 each)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, ray, rgb

INK, PLUM, VIOLET, MAGENTA, PINK = rgb('1a1026', '3a1c5c', '7a2fd0', 'd23bea', 'ff9af4')
BRONZE, GOLD, SUN, WHITE = rgb('a8701c', 'f6b92e', 'ffe58c', 'ffffff')
TEAL, CYAN, LIME, CORAL = rgb('1a86b8', '46dcff', '8cf06a', 'ff5a6c')
GREY, SILVER = rgb('8d86a8', 'd9d6ea')
LAMPS = (MAGENTA, CYAN, SUN, LIME)
R = 46


def ball(i):
    c, gone = Canvas(), max(0, i - 7) / 5.6
    near_line(c, OX, OY - R - 4, OX, OY - 118, 2.4, GREY)
    for k in range(9):
        c.dot(OX, OY - R - 10 - k * 7.4, 4, lambda X, Y: np.hypot(X - OX, Y - OY + R + 10 + k * 7.4) < 2.6, SILVER)
    c.poly([(OX - 12, OY - R + 3), (OX - 8, OY - R - 8), (OX + 8, OY - R - 8), (OX + 12, OY - R + 3)], GOLD)
    x, y = (XX - OX) / R, (YY - OY) / R
    d = np.hypot(x, y)
    on = d < 1
    z = np.sqrt(np.clip(1 - d * d, 0, 1))
    lat = np.degrees(np.arcsin(np.clip(y, -1, 1)))
    lon = np.degrees(np.arctan2(x, z)) + i * 5
    row = np.floor((lat + 90) / 18).astype(int)
    col = np.floor((lon + 360) / 22.5).astype(int)
    light = -x * 0.55 - y * 0.7 + z * 0.35 + 0.34 * np.sin(row * 12.9 + col * 78.2 + (i % 6) * 0)
    flash = i in (6, 7)
    for low, tone in ((-9, PLUM), (-0.35, VIOLET), (0.0, GREY), (0.32, SILVER), (0.68, WHITE)):
        c.put(on & (light + (0.35 if flash else 0) > low), tone)
    pick = (row * 7 + col * 3) % 11
    for n, tone in ((1, MAGENTA), (4, CYAN), (8, SUN)):
        c.put(on & (pick == n) & (light > -0.5), tone)
    seam = (np.abs((lat + 90) % 18 - 0) < 1.9) | ((np.abs((lon + 360) % 22.5) < 2.2 / np.maximum(0.3, z)) & (z > 0.25))
    c.put(on & seam, INK)
    c.put((d < 1.05) & (d > 0.97), INK)
    if flash or i % 3 == 0:
        for dx, dy, q in ((-16, -18, 22), (17, 6, 13)):
            for k in range(4):
                ray(c, OX + dx, OY + dy, k * math.pi / 2, 0, q * (1.7 if flash else 1), 0.26, (WHITE, WHITE))
    c.ink(INK)
    if gone:
        c.on &= shards(gone, 15, 8)
        c.ink(INK)
    if not c.on.any():
        c.dot(OX, OY, 3, lambda X, Y: np.hypot(X - OX, Y - OY) < 2, SILVER)
    return c


def floor(i):
    """Tiles of 30 px on the floor, seen from above at a slant, in a round of radius 4."""
    c = Canvas()
    u, v = (XX - OX) / 30, (YY - OY) / 30 / 0.46
    a, b = np.floor(u + 0.5), np.floor(v + 0.5)
    r = np.hypot(a, b)
    reach = (1.2, 2.3, 3.4, 4.3)[i] if i < 4 else 4.3
    hole = -1 if i < 8 else (1.1, 2.1, 3.1, 4.05)[i - 8]
    on = (r < reach) & (r > hole)
    fu, fv = u + 0.5 - a, v + 0.5 - b
    rim = np.minimum(np.minimum(fu, 1 - fu), np.minimum(fv, 1 - fv) * 0.9)
    c.put(on, INK)
    which = (a * 2 + b * 3 + i * 5).astype(int) % 6
    lit = (a + b + i).astype(int) % 2 == 0
    tones = {0: (VIOLET, MAGENTA, PINK), 1: (TEAL, CYAN, WHITE), 2: (BRONZE, GOLD, SUN), 3: (VIOLET, MAGENTA, PINK), 4: (rgb('3f9a3c')[0], LIME, WHITE), 5: (rgb('a8283c')[0], CORAL, PINK)}
    c.put(on & (rim > 0.05), PLUM)
    for n, (dark, mid, pale) in tones.items():
        m = on & (which == n)
        c.put(m & (rim > 0.09) & ~lit, dark)
        c.put(m & (rim > 0.05) & lit, dark)
        c.put(m & (rim > 0.1) & lit, mid)
        c.put(m & (rim > 0.2) & lit & (fu + fv < 0.86), pale)
    edge = on & ~np.roll(on, -6, axis=0)
    c.put(np.roll(on, 7, axis=0) & ~on & (v > 0), PLUM)  # it has a thickness
    c.put(edge & (v > 0), GOLD)
    c.ink(INK)
    return c


def lights(i):
    c = Canvas()
    spread = (150, 118, 78, 44, 20, 0, 0)[i]
    for k, tone in enumerate(LAMPS):
        s = (k - 1.5) / 1.5
        foot = OX + s * spread
        wide = 26 if i < 5 else (44, 38)[i - 5] - 7 * k
        if i >= 5:
            foot = OX
        c.poly([(OX - 4, OY + 8), (OX + 4, OY + 8), (foot + wide, OY + 150), (foot - wide, OY + 150)], tone)
        c.put(np.hypot((XX - foot) / wide, (YY - OY - 150) / (wide * 0.44)) < 1, tone)
        c.put(np.hypot((XX - foot) / wide / 0.7, (YY - OY - 150) / (wide * 0.44) / 0.7) < 1, WHITE)
        if i < 5:
            c.poly([(OX - 1, OY + 8), (OX + 1, OY + 8), (foot + wide * 0.3, OY + 146), (foot - wide * 0.3, OY + 146)], WHITE if k % 2 else SUN)
    return c


def boom(i):
    c = Canvas()
    if i == 0:
        c.put(np.hypot(XX - OX, YY - OY) < 34, MAGENTA)
        c.put(np.hypot(XX - OX, YY - OY) < 27, WHITE)
    t = i / 6
    a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, YY - OY)
    k = np.floor((a + math.pi) / math.tau * 32)
    level = 0.45 + 0.55 * np.abs(np.sin(k * 2.4 + i * 0.9))  # bars like those of a loudspeaker's lamp, all round
    r0 = 38 + 52 * ease(t)
    long = 62 * level * (1 - 0.82 * t)
    inside = np.abs(((a + math.pi) / math.tau * 32) % 1 - 0.5) < 0.34
    on = inside & (d > r0) & (d < r0 + long)
    step = ((d - r0) // 8).astype(int)
    c.put(on & ((d - r0) % 8 < 6.4), MAGENTA)
    c.put(on & ((d - r0) % 8 < 6.4) & (step < 5), GOLD)
    c.put(on & ((d - r0) % 8 < 6.4) & (step < 3), CYAN)
    c.put(on & ((d - r0) % 8 < 6.4) & (step < 1), WHITE)
    ring = np.abs(d - r0 + 7) < 4.4 * (1 - 0.8 * t)
    c.put(ring, PINK)
    c.put(np.abs(d - r0 + 7) < 2 * (1 - 0.8 * t), WHITE)
    c.ink(INK)
    return c


def note(kind, i):
    c, s = Canvas(), (0, 3, 0, -3)[i]
    tone, pale = ((GOLD, SUN), (MAGENTA, PINK))[kind]
    heads = ((-3, 9),) if kind == 0 else ((-9, 9), (7, 6))
    for x, y in heads:
        c.dot(OX + x, OY + y, 8, lambda X, Y: np.hypot((X - OX - x) / 6, (Y - OY - y) / 4.6) < 1, tone)
        c.dot(OX + x - 1, OY + y - 1, 5, lambda X, Y: np.hypot((X - OX - x + 1.6) / 2.6, (Y - OY - y + 1.4) / 1.8) < 1, pale)
        near_line(c, OX + x + 4.6, OY + y - 1, OX + x + 4.6 + s, OY + y - 21, 1.6, tone)
    if kind == 0:
        c.poly([(OX + 1 + s, OY - 13), (OX + 11 + s, OY - 6), (OX + 8 + s, OY + 1), (OX + 1 + s, OY - 6)], tone)
    else:
        c.poly([(OX - 6 + s, OY - 13), (OX + 13 + s, OY - 16), (OX + 13 + s, OY - 10), (OX - 6 + s, OY - 7)], tone)
    c.ink(INK)
    return c


def tile(i):
    c, a = Canvas(), i * 0.4 + 0.2
    flat = (1, 0.7, 0.35, 0.7)[i]
    p = [(OX + math.cos(a + k * math.pi / 2) * 8, OY + math.sin(a + k * math.pi / 2) * 8 * flat) for k in range(4)]
    c.poly(p, SILVER)
    c.poly(p[:3], WHITE if i % 2 else CYAN)
    c.ink(INK)
    return c


def main():
    counts = {'ball': (ball, 13), 'floor': (floor, 12), 'lights': (lights, 7), 'boom': (boom, 7), 'tile': (tile, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('mirror-ball', {**clips, 'note-a': [(note, 0, i) for i in range(4)], 'note-b': [(note, 1, i) for i in range(4)]})


if __name__ == '__main__':
    main()
