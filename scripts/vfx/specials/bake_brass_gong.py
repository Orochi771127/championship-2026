"""Bakes the gong of the golden lion's special (UL34, move 553) into the pixel part pack `brass-gong`.

    python scripts/vfx/specials/bake_brass_gong.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  gong-side, -slant, -front   a gong in its frame, taller than he is, its face turned to where it will sound; the pivot is the
                    middle of the face: built (3), hanging (1), struck (1), shaking (3), breaking up (5)
  wave-<angle>      one ring of sound on its way, for every 15 degrees (3)
  ring              the sound shutting in on the foe and bursting (8), hollow
  dent              the two fists' mark of light on the gong (4)
  note-a, -b        brass splinters that ring as they fly (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, near_line, ray, rgb, seen_length

INK, BROWN, BRONZE, AMBER, GOLD, SUN, WHITE = rgb('1c1626', '6e3d16', 'a8651e', 'e09a2c', 'ffc648', 'ffe9a0', 'fffaf0')
NAVY, BLUE, SKY = rgb('1c2c78', '2f55d8', '7fb0ff')
R = 74
VIEWS = {'side': 0.42, 'slant': 0.74, 'front': 1.0}


def gong(view, i):
    c, flat, gone = Canvas(), VIEWS[view], max(0, i - 7) / 5.6
    shake = (0, 0, 0, 0, 5, -4, 3, -2, 0, 0, 0, 0, 0)[i]
    w = R * flat
    # The frame: two blue posts with gold feet and a beam with turned-up ends.
    wide, rise = w + 15, (0.45, 0.8, 1)[min(i, 2)]
    parts = [((OX - wide, OY + 96), (OX - wide, OY + 96 - 190 * rise), 6.5), ((OX + wide, OY + 96), (OX + wide, OY + 96 - 190 * rise), 6.5)]
    if i >= 1:
        parts.append(((OX - wide - 14, OY - 92), (OX + wide + 14, OY - 92), 7.5))
    for off, share, tone in ((0, 1, NAVY), (-1.2, 0.66, BLUE), (-2.6, 0.24, SKY)):
        for p, q, r in parts:
            near_line(c, p[0] + off, p[1] + off * 0.6, q[0] + off, q[1] + off * 0.6, r * share, tone)
    for s in (-1, 1):
        for y, half, tall in ((OY + 94, 15, 7), (OY + 60, 9, 4), (OY - 60, 9, 4)):
            on = (np.abs(XX - OX - s * wide) < half) & (np.abs(YY - y) < tall)
            c.put(on, AMBER)
            c.put(on & (YY < y), GOLD)
        if i >= 1:
            x = OX + s * (wide + 14)
            c.poly([(x - s * 6, OY - 100), (x + s * 13, OY - 118), (x + s * 8, OY - 85), (x - s * 6, OY - 84)], AMBER)
            c.poly([(x - s * 4, OY - 99), (x + s * 11, OY - 115), (x + s * 5, OY - 94)], SUN)
            near_line(c, OX + s * w * 0.55, OY - 88, OX + s * w * 0.55 + shake * 0.5, OY - R * 0.82, 1.8, SUN)
    # The disc with its rim behind it.
    if i >= 2 or i == 1:
        size = (0, 0.6, 1)[min(i, 2)]
        x0 = OX + shake * flat
        d = lambda dx, r: np.hypot((XX - x0 - dx) / flat, YY - OY) <= r * size
        depth = -9 * (1 - flat)
        c.put(d(depth, R + 1), BROWN)
        for r, tone in ((R, BRONZE), (R - 5, GOLD), (R - 11, BROWN), (R - 13, AMBER), (R * 0.56, BRONZE), (R * 0.52, GOLD), (R * 0.26, AMBER), (R * 0.21, SUN)):
            c.put(d(0, r), tone)
        # Light over the upper left, and the lion's sun on the boss.
        a = np.arctan2(YY - OY, (XX - x0) / flat)
        rr = np.hypot((XX - x0) / flat, YY - OY) / size
        c.put((rr < R - 14) & (rr > R * 0.6) & (np.abs(a + 2.3) < 0.42), SUN)
        c.put((rr < R - 14) & (rr > R * 0.6) & (np.abs(a - 0.85) < 0.5), BRONZE)
        c.put((rr < R - 20) & (rr > R * 0.62) & (np.abs((np.degrees(a) % 45) - 22.5) < 3.4), BROWN)
        if i == 4:
            c.put((rr < R * 0.5), WHITE)
            c.put((rr < R - 13) & (rr > R * 0.66) & (rr < R * 0.74), WHITE)
        if 4 < i < 8:
            wave = (rr - i * 9) % 24
            c.put((rr < R - 13) & (wave < 5), SUN)
    c.ink(INK)
    if gone:
        c.on &= shards(gone, 26, 11)
        c.ink(INK)
    if not c.on.any():
        c.dot(OX, OY, 4, lambda X, Y: np.hypot(X - OX, Y - OY) < 3, GOLD)
    return c


def wave(angle, i):
    """A crescent of sound seen from the side it goes to, with a ripple in it."""
    c, a, seen = Canvas(), math.radians(angle), seen_length(angle)
    x = ((XX - OX) * math.cos(a) + (YY - OY) * math.sin(a)) / seen
    y = -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    half = 66
    bow = -26 * (y / half) ** 2 + 2.6 * np.sin(y * 0.33 + i * 2.1)
    k = np.sqrt(np.clip(1 - (y / half) ** 2, 0, 1))
    for off, w, tones in ((0, 10, (AMBER, GOLD, SUN, WHITE)), (-19, 5.4, (BRONZE, AMBER, GOLD)), (-33, 3, (BRONZE, AMBER))):
        for n, tone in enumerate(tones):
            c.put((np.abs(y) < half * (1 + off * 0.008)) & (np.abs(x - bow - off) < w * k * (1 - n * 0.27)), tone)
    c.ink(BROWN)
    return c


def ring(i):
    c = Canvas()
    a = np.arctan2(YY - OY, XX - OX)
    d = np.hypot(XX - OX, (YY - OY) / 0.94) + 3.4 * np.sin(a * 12 + i * 1.7)
    if i < 3:
        r, w = (92, 72, 50)[i], (4, 6, 9)[i]
        c.put(np.abs(d - r) < w, AMBER)
        c.put(np.abs(d - r) < w * 0.66, SUN)
    else:
        t = (i - 3) / 4
        for r, w in ((52 + 44 * t, 11 * (1 - 0.8 * t)), (38 + 40 * t, 5 * (1 - 0.7 * t))):
            on = np.abs(d - r) < w
            if t > 0.5:
                on &= np.sin(a * 9 + r) > -0.6 + (t - 0.5) * 2
            c.put(on, AMBER)
            c.put(on & (np.abs(d - r) < w * 0.62), GOLD)
            c.put(on & (np.abs(d - r) < w * 0.3), WHITE)
        for k in range(8):
            ray(c, OX, OY, k * math.pi / 4 + 0.39, 62 + 42 * t, 62 + 42 * t + 26 * (1 - t), 0.09, (GOLD, WHITE))
    c.ink(BROWN)
    return c


def dent(i):
    c = Canvas()
    r1 = (30, 44, 52, 56)[i]
    for y in (-17, 17):
        for k in range(8):
            ray(c, OX, OY + y, k * math.pi / 4 + 0.2, (3, 14, 26, 38)[i], r1 * (1 if k % 2 else 0.62), (0.4, 0.26, 0.15, 0.08)[i], (GOLD, WHITE))
        if i == 0:
            c.dot(OX, OY + y, 14, lambda X, Y: np.hypot(X - OX, Y - OY - y) < 12, WHITE)
    c.ink(BRONZE)
    return c


def note(kind, i):
    c, t = Canvas(), i * math.pi / 4 + 0.3
    x, y = (XX - OX) * math.cos(t) + (YY - OY) * math.sin(t), -(XX - OX) * math.sin(t) + (YY - OY) * math.cos(t)
    if kind == 0:  # a small cymbal
        c.put(np.hypot(x / 11, y / 5) < 1, AMBER)
        c.put(np.hypot(x / 9, (y + 1) / 3.6) < 1, GOLD)
        c.put(np.hypot(x / 3.4, (y + 1) / 2.4) < 1, SUN)
    else:
        c.put((np.abs(x) / 11 + np.abs(y) / 5 < 1), GOLD)
        c.put((np.abs(x) / 11 + np.abs(y) / 5 < 1) & (y < 0), SUN)
    c.ink(INK)
    return c


def main():
    clips = {f'gong-{view}': [(gong, view, i) for i in range(13)] for view in VIEWS}
    clips.update({f'wave-{a}': [(wave, a, i) for i in range(3)] for a in ANGLES})
    clips.update({'ring': [(ring, i) for i in range(8)], 'dent': [(dent, i) for i in range(4)], 'note-a': [(note, 0, i) for i in range(4)], 'note-b': [(note, 1, i) for i in range(4)]})
    bake('brass-gong', clips)


if __name__ == '__main__':
    main()
