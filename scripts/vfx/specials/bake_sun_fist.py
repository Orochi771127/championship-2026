"""Bakes the lion god's fist of the solar lion's special (move 584) into the pixel part pack `sun-fist`.

    python scripts/vfx/specials/bake_sun_fist.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

The sun ring, the sun stamped on the foe, the feathers and the burning line come from sun_parts.py. New here:
  gate-side/slant/front   the ring swings round to stand before the lion (3), turns (4), breaks up (5); how wide it looks
                          depends on where he strikes
  core                    the glow that gathers in the ring
  fist-<angle>            the giant gauntlet with its mane of fire (3); grow-<angle> as it comes out of the ring (3)
"""
import math
import random

import numpy as np

from pixel_kit import ANGLES, INK, OX, OY, XX, YY, Canvas, bake, disc, ease, near_line, seen_length, tongue
from sun_parts import GOLD, LIGHT, ORANGE, RED, WHITE, ray, shared

STEEL, SHADE = np.array((214, 206, 226), np.uint8), np.array((150, 132, 168), np.uint8)
WIDE = {'side': 0.36, 'slant': 0.7, 'front': 1.0}


def gate(i, view):
    c = Canvas()
    thin = 1 + (WIDE[view] - 1) * ease((i + 1) / 3) if i < 3 else WIDE[view]
    gone, turn = max(0, i - 6) / 6, (i - 3) / 4 * math.tau / 6 if 3 <= i < 7 else 0
    rng = random.Random(19)
    r = 62
    for k in range(12):
        a, out = turn + k / 12 * math.tau, 1 + 0.5 * gone
        r0, r1, half = r * 0.98 * out, r * out + (27 if k % 2 == 0 else 17) * (1 - 0.7 * gone), 0.17 * (1 - 0.5 * gone)
        drop = 34 * gone * gone + rng.uniform(-16, 16) * gone
        p = lambda q, b: (OX + math.cos(b) * q * thin, OY + math.sin(b) * q + drop)
        c.poly([p(r0, a - half), p(r1, a), p(r0, a + half)], ORANGE)
        c.poly([p(r0, a - half), p(r1 * 0.97, a), p(r0, a)], GOLD)
    d, around = np.hypot((XX - OX) / thin, YY - OY - 26 * gone * gone), np.arctan2(YY - OY, (XX - OX) / thin)
    wide = 9 * (1 - 0.5 * gone)
    # Seen from the side the band keeps its thickness: measure it along the screen, not in the squeezed ring.
    slope = np.hypot(np.cos(around) / thin, np.sin(around))
    off = (d - r * (1 + 0.4 * gone)) / slope
    on = np.abs(off) <= wide / 2
    if gone:
        on &= np.sin(around * 6 + 1) > -1.05 + 1.7 * gone
    c.put(on, ORANGE)
    c.put(on & (off < wide * 0.24), GOLD)
    c.put(on & (np.abs(off + wide * 0.1) < wide * 0.2), WHITE)
    c.ink()
    return c


def core(i):
    c, r = Canvas(), (7, 12, 17, 22, 26, 23)[i]
    for k in range(10):
        ray(c, OX, OY, k / 10 * math.tau + i * 0.3, r * 0.8, r * (1.75 if k % 2 == 0 else 1.4), 0.26, (ORANGE, GOLD))
    disc(c, OX, OY, r, ((1, GOLD), (0.8, LIGHT), (0.55, WHITE)))
    c.ink()
    return c


def fist(i, angle, size=1.0):
    """A gauntlet like his own, seen from the thumb's side, striking along `angle`. The pivot is the middle of the hand."""
    c, a, k = Canvas(), math.radians(angle), seen_length(angle)
    rng = random.Random(i * 17 + 3)
    def p(f, z):
        f, z = f * k * size, z * size
        return OX + math.cos(a) * f + math.sin(a) * z, OY + math.sin(a) * f - math.cos(a) * z
    # The mane: fire all round the wrist, longest straight back.
    back = a + math.pi
    for n in range(13):
        open_ = (n - 6) / 6 * 1.32 * (1 if n % 2 else -1)
        long = (112 - 56 * abs(open_)) * (0.85 + 0.3 * rng.random()) * size * (k if abs(open_) < 0.7 else 1)
        x, y = p(-30 + 10 * abs(open_), 24 * open_)
        tongue(c, x, y, back + open_ * 1.02, long, (15 - 2 * abs(open_)) * size, (rng.random() - 0.5) * 18, (RED, ORANGE, GOLD))
    def bar(f0, z0, f1, z1, r, colours):
        """A rounded bar with an outline of its own, lit from above."""
        (x0, y0), (x1, y1) = p(f0, z0), p(f1, z1)
        near_line(c, x0, y0, x1, y1, r * size + 1.1, INK)
        for share, lift, colour in colours:
            near_line(c, x0 - 0.12 * r * lift, y0 - 0.3 * r * lift * size, x1 - 0.12 * r * lift, y1 - 0.3 * r * lift * size, r * share * size, colour)
    plate = ((1, 0, SHADE), (0.84, 0.35, STEEL), (0.56, 0.9, WHITE))
    gold = ((1, 0, ORANGE), (0.8, 0.4, GOLD), (0.42, 1, LIGHT))
    bar(-44, 23, -44, -23, 11, gold)           # the cuff
    bar(-17, 13, -17, -12, 24, plate)          # the back of the hand
    for n, reach in enumerate((25, 30, 28, 21)):
        bar(4, 27 - 18 * n, reach, 27 - 18 * n, 9.4, plate)
    for n, reach in enumerate((25, 30, 28, 21)):  # gold on the knuckles
        bar(reach + 3, 30 - 18 * n, reach + 3, 24 - 18 * n, 5.0, gold)
    bar(-12, -25, 13, -11, 9.6, plate)         # the thumb
    x, y = p(-20, 9)
    for n in range(10):
        ray(c, x, y, a + n / 10 * math.tau + i * 0.2, 7 * size, 17 * size, 0.33)
    disc(c, x, y, 9.5 * size, ((1, ORANGE), (0.84, GOLD), (0.5, WHITE)))
    c.ink()
    return c


def main():
    clips = shared()
    clips['core'] = [(core, i) for i in range(6)]
    for view in WIDE:
        clips[f'gate-{view}'] = [(gate, i, view) for i in range(12)]
    for a in ANGLES:
        clips[f'fist-{a}'] = [(fist, i, a) for i in range(3)]
        clips[f'grow-{a}'] = [(fist, i, a, s) for i, s in enumerate((0.42, 0.66, 0.88))]
    bake('sun-fist', clips)


if __name__ == '__main__':
    main()
