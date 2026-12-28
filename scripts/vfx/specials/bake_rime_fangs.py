"""Bakes the ice of the 3v3 moves 冰牙連咬 (pb-144) and 凍結光束 (pb-113) into the pixel part pack `rime-fangs`.

    python scripts/vfx/specials/bake_rime_fangs.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  gape-rear         a mouth of ice grows wide open (3): the row of teeth that will stand behind the foe
  gape-front        the row in front
  snap-rear         it shuts (2), stands (1), breaks (4); 7
  snap-front        the same for the row in front
  chip              one splinter of ice, turning (4)
  ray-start, ray-loop, ray-end     a beam of cold, one tile of 64 to the right of the pivot, the same at both ends (3, 4, 3)
  rime-bloom        crystals shoot up round the feet of what the beam meets: grow (4), stand (2), break (4); 10. The pivot is the floor
  rime-flare        where the beam leaves the partner: a star of frost (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NAVY, BLUE, SKY, ICE, PALE, WHITE = rgb('0e2348', '1f4f94', '3a8fd6', '74c4f2', 'aee6fb', 'e2f9ff', 'ffffff')


def crystal(c, x, y, a, long, wide, tones=(NAVY, BLUE, SKY, ICE, WHITE), blunt=0.0):
    """A pointed crystal from its root: a dark side, a lit side, a bright facet and an edge of light."""
    ux, uy = math.cos(a), math.sin(a)
    p = lambda k, w: (x + ux * long * k - uy * wide * w, y + uy * long * k + ux * wide * w)
    s = 1 if uy * 0.6 - ux * 0.8 > 0 else -1  # which side looks up to the left
    out = lambda k, w: (x + ux * (long * k + (2.4 if k > 0.5 else -1.4)) - uy * (wide * w + math.copysign(1.8, w) * (w != 0)), y + uy * (long * k + (2.4 if k > 0.5 else -1.4)) + ux * (wide * w + math.copysign(1.8, w) * (w != 0)))
    c.poly([out(0, -0.72), out(0.3, -1), out(1, 0), out(0.3, 1), out(0, 0.72)], INK)
    c.poly([p(0, -0.72), p(0.3, -1), p(1, 0), p(0.3, 1), p(0, 0.72)], tones[1])
    c.poly([p(0, -0.72 * s), p(0.3, -s), p(1, 0), p(0.26, -0.3 * s), p(0, -0.24 * s)], tones[0])
    c.poly([p(0, 0.72 * s), p(0.3, s), p(1, 0), p(0.26, 0.06 * s), p(0, 0.1 * s)], tones[2])
    c.poly([p(0.05, 0.66 * s), p(0.3, 0.92 * s), p(0.9, 0.04 * s), p(0.3, 0.46 * s)], tones[3])
    near_line(c, *p(0.3, 0.84 * s), *p(0.72, 0.32 * s), 0.9, tones[4])


# how far each row stands from the middle, size of the teeth, share of the picture that is gone
BITE = ((58, 0.45, 0), (66, 0.8, 0), (70, 1, 0), (44, 1.04, 0), (14, 1.06, 0), (18, 1.04, 0), (20, 1.02, 0.24), (22, 1, 0.46), (24, 1, 0.68), (26, 1, 0.86))


def bite(i, front):
    c = Canvas()
    gap, size, gone = BITE[i]
    for up in (1, -1):  # the upper row hangs, the lower row stands
        teeth = [(-3, 0.62), (-2, 1.16), (-1, 0.72), (0, 0.62), (1, 0.72), (2, 1.16), (3, 0.62)] if front else [(-2.5, 0.6), (-1.5, 0.7), (-0.5, 0.56), (0.5, 0.56), (1.5, 0.7), (2.5, 0.6)]
        depth = 1 if front else -1
        root = lambda u: (OX + u * 21 * size, OY - up * (gap + 25 * size - 2.1 * u * u * size) + depth * (15 - 1.5 * u * u) * 0.5 * size)
        for u, h in teeth:
            x, y = root(u)
            crystal(c, x, y, up * math.pi / 2 - up * u * 0.07, 60 * h * size, 10.5 * size * (0.8 + 0.3 * h), (NAVY, BLUE, SKY, ICE, WHITE) if front else (INK, NAVY, BLUE, SKY, ICE))
        ends = [root(u / 4) for u in range(-13, 14)]
        for k in range(9):  # the jaw is grown together from crystals that point away from the teeth
            u = (k - 4) * 0.78
            x, y = root(u)
            crystal(c, x, y + up * 3 * size, -up * math.pi / 2 + up * u * 0.2, (27, 18, 23)[k % 3] * size, 8.4 * size, (INK, NAVY, BLUE, SKY, ICE) if not front else (NAVY, BLUE, SKY, PALE, WHITE))
        for w, dy, tone in ((6.6, 0, INK), (5, 0, NAVY if not front else BLUE), (3, -1.4, BLUE if not front else ICE)):
            for p, q in zip(ends, ends[1:]):
                near_line(c, p[0], p[1] + dy * size, q[0], q[1] + dy * size, w * size, tone)
    if i in (4, 5) and front:  # the crack of light where the rows meet
        for k in range(12):
            a = k / 12 * math.tau + 0.1
            tongue(c, OX + math.cos(a) * 14, OY + math.sin(a) * 10, a, (58, 40)[i - 4] * (1 if k % 2 else 0.6), (5, 3.4)[i - 4], 0, (SKY, PALE, WHITE))
    if gone:
        c.on &= shards(gone, 22, 5 + front)
    c.ink(INK)
    return c


def chip(i):
    c = Canvas()
    crystal(c, OX - 9 * math.cos(i * 0.8 + 0.3), OY - 9 * math.sin(i * 0.8 + 0.3), i * 0.8 + 0.3, 20, (6, 4.6, 3.4, 4.6)[i])
    c.ink(INK)
    return c


def ray(i, stage):
    c = Canvas()
    half = {'start': (3, 8, 13), 'loop': (15, 16, 15, 14), 'end': (11, 6, 2.6)}[stage][i]
    beat = {'start': i / 4, 'loop': i / 4, 'end': i / 4}[stage] * math.tau
    x, y = (XX - OX) / 64 * math.tau, YY - OY
    on = (XX > OX) & (XX < OX + 64)
    edge = half * (1 + 0.1 * np.sin(x * 2 - beat) + 0.06 * np.sin(x * 3 + beat * 2))
    teeth = half * 0.34 * np.clip(np.sin(x * 4 - beat * 1) * 2 - 1, 0, 1)  # needles of rime along both sides
    for grow, tone in ((2.2, INK), (0, BLUE)):
        c.put(on & (np.abs(y) < edge + teeth + grow), tone)
    for share, tone in ((0.82, SKY), (0.6, ICE), (0.4, PALE), (0.22, WHITE)):
        c.put(on & (np.abs(y - half * 0.1 * np.sin(x - beat)) < edge * share), tone)
    if half > 6:
        for s, tone in ((0, WHITE), (math.pi, BLUE)):  # two threads wind round the core
            w = np.sin(x + s - beat) * half * 0.86
            c.put(on & (np.abs(y - w) < half * 0.11) & (np.cos(x + s - beat) > -0.3), tone)
    return c


GROUND = ((-52, -8, 0.5, -0.5), (-34, 4, 0.8, -0.3), (-15, 11, 0.6, -0.12), (8, 13, 0.72, 0.08), (28, 7, 0.95, 0.24), (50, -4, 0.62, 0.46), (-30, -16, 0.9, -0.24), (0, -20, 0.74, 0.02), (30, -17, 1.0, 0.2))


def bloom(i):
    c = Canvas()
    grow, gone = (0.26, 0.62, 0.92, 1.06, 1, 1, 1, 1, 1, 1)[i], (0, 0, 0, 0, 0, 0, 0.26, 0.48, 0.7, 0.87)[i]
    r = 74 * min(1, 0.4 + grow * 0.6)
    d = np.hypot((XX - OX) / r, (YY - OY) / (r * 0.42)) + 0.07 * np.sin(np.arctan2((YY - OY) / 0.42, XX - OX) * 9)
    for reach, tone in ((1, NAVY), (0.95, SKY), (0.84, ICE), (0.6, PALE)):  # the frozen floor
        c.put(d < reach, tone)
    for x, y, h, lean in sorted(GROUND, key=lambda g: g[1]):
        for k, (dx, dh, w) in enumerate(((-7, 0.55, 5.5), (7, 0.62, 5.5), (0, 1, 8.5))):  # three to a bunch
            crystal(c, OX + x + dx, OY + y + 2, -math.pi / 2 + lean + dx * 0.05, 62 * h * dh * grow, w)
    if gone:
        c.on &= shards(gone, 22, 13)
    c.ink(INK)
    return c


def flare(i):
    c = Canvas()
    for k in range(12):
        a = k / 12 * math.tau + i * 0.13
        tongue(c, OX, OY, a, (40 if k % 2 else 25) * (1, 1.14, 0.96, 1.08)[(i + k) % 4], 6, 0, (BLUE, ICE, WHITE))
    disc(c, OX, OY, 17, ((1, SKY), (0.8, PALE), (0.56, WHITE)))
    c.ink(INK)
    return c


if __name__ == '__main__':
    bake('rime-fangs', {
        'gape-rear': [(bite, i, False) for i in range(3)], 'gape-front': [(bite, i, True) for i in range(3)],
        'snap-rear': [(bite, i, False) for i in range(3, 10)], 'snap-front': [(bite, i, True) for i in range(3, 10)], 'chip': [(chip, i) for i in range(4)],
        'ray-start': [(ray, i, 'start') for i in range(3)], 'ray-loop': [(ray, i, 'loop') for i in range(4)], 'ray-end': [(ray, i, 'end') for i in range(3)],
        'rime-bloom': [(bloom, i) for i in range(10)], 'rime-flare': [(flare, i) for i in range(4)],
    })
