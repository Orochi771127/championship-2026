"""Bakes the feather whip of the macaw's special (AW23, move 373) into the pixel part pack `rainbow-whip`.

    python scripts/vfx/specials/bake_rainbow_whip.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  row               seven feathers side by side, red to violet, the piece the whip is laid of like a roof; it points to -105 degrees
                    (up and a little back), and on in steps of 15 to 150 (18)
  tail              the end of the whip: the seven feathers long and spread, for the same directions (18)
  blade             a feather as a sword that stands with its point in the floor, one for each colour (7)
  broken            the same going to pieces (7)
  burst             the blow: feathers of all colours fly apart, hollow (6)
  plume             a loose feather, one for each colour (7)
  glint             sparks (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb

INK, UMBER, BRONZE, GOLD, CREAM = rgb('231617', '6a4420', 'c48a2c', 'fcd52e', 'fff6d0')
WHITE = rgb('ffffff')[0]
# Red, orange, yellow, green, cyan, blue, violet: dark, middle, light, bright.
HUES = [rgb(*row) for row in (('850c15', 'dc312f', 'fb5d4d', 'ffb09c'), ('a83c0c', 'f2701c', 'ff9c40', 'ffd49a'), ('a8700c', 'f4b81c', 'fcd94e', 'fff3b0'),
                              ('0c6438', '24a852', '5cd876', 'c4f8bc'), ('0a6a90', '14b4dc', '5ce4f8', 'd0fcff'), ('0a2c80', '0a66d8', '4a9cf8', 'b4dcff'), ('45187c', '8038c8', 'b070f0', 'e4c8ff'))]
WAYS = range(-105, 151, 15)


def onto(c, s, ink):
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def quill(c, x, y, a, long, wide, curl, hue, point=0.24, ink=None):
    """A feather from its root at (x, y): lit on the side that looks to the upper left, with a pale shaft and cut barbs."""
    dark, mid, light, bright = hue
    ux, uy = math.cos(a), math.sin(a)
    k = ((XX - x) * ux + (YY - y) * uy) / long
    q = np.clip(k, 0, 1)
    b = -(XX - x) * uy + (YY - y) * ux - curl * q * q
    w = wide * np.where(q < 1 - point, 0.62 + 0.38 * np.sin(q / (1 - point) * math.pi / 2), np.sqrt(np.clip(1 - ((q - 1 + point) / point) ** 2, 0, 1)))
    on = (k >= 0) & (k <= 1) & (np.abs(b) <= w)
    if not on.any():
        return
    s, sign = Canvas(), 1 if uy * 0.6 - ux * 0.8 > 0 else -1  # +1: the side with growing b is the lit one
    s.put(on, mid)
    s.put(on & (b * sign > w * 0.12), light)
    s.put(on & (b * sign < -w * 0.62), dark)
    barb = (k * long - np.abs(b) * 1.1) % 12
    s.put(on & (barb < 1.5) & (np.abs(b) > w * 0.3), np.where((b * sign > 0)[on & (barb < 1.5) & (np.abs(b) > w * 0.3)][:, None], mid, dark))
    s.put(on & (np.abs(b) < max(0.9, wide * 0.11)) & (k < 0.9), bright)
    onto(c, s, dark if ink is None else ink)


def row(way):
    c, a = Canvas(), math.radians(way)
    for j in (0, 6, 1, 5, 2, 4, 3):
        b = (j - 3) * 9.2
        quill(c, OX - math.cos(a) * 14 - math.sin(a) * b, OY - math.sin(a) * 14 + math.cos(a) * b, a, 58 - 2.2 * abs(j - 3), 6.6, 0, HUES[j])
    c.ink(INK)
    return c


def tail(way):
    c, a = Canvas(), math.radians(way)
    for j in (0, 6, 1, 5, 2, 4, 3):
        b = (j - 3) * 8
        quill(c, OX - math.cos(a) * 14 - math.sin(a) * b, OY - math.sin(a) * 14 + math.cos(a) * b, a + (j - 3) * 0.075, 134 - 9 * abs(j - 3), 9.4, (j - 3) * 5, HUES[j], 0.4)
    c.ink(INK)
    return c


def blade(j, gone=0.0):
    """The pivot is where it stands in the floor."""
    c, (dark, mid, light, bright) = Canvas(), HUES[j]
    x, y = XX - OX, YY - OY
    t = np.clip((y + 104) / 112, 0, 1)  # 0 at the guard, 1 at the point below the floor
    w = np.where(t < 0.55, 9 + 6.5 * np.sin(t / 0.55 * math.pi / 2), 15.5 * (1 - np.clip((t - 0.55) / 0.45, 0, 1) ** 1.6))
    lean = 3 * np.sin(t * math.pi)
    b = x + lean
    on = (y > -104) & (y < 8) & (np.abs(b) < w)
    c.put(on, mid)
    c.put(on & (b < -w * 0.1), light)
    c.put(on & (b < -w * 0.66), bright)
    c.put(on & (b > w * 0.6), dark)
    barb = (y - np.abs(b) * 1.0 + 200) % 15
    c.put(on & (barb < 1.7) & (np.abs(b) > w * 0.35) & (t < 0.8), dark)
    c.put(on & (np.abs(b) < 1.8) & (t < 0.86), WHITE)
    # Two barbs that stand off, like a guard, and the golden shaft with a small gem.
    for side in (-1, 1):
        quill(c, OX + side * 3, OY - 92, math.pi / 2 - side * 1.98, 28, 6, side * -6, HUES[j])
    c.put((np.abs(x) < 3.2) & (y > -132) & (y < -92), BRONZE)
    c.put((x > -3.2) & (x < 0.4) & (y > -132) & (y < -92), GOLD)
    for r, tone in ((9, UMBER), (7.4, GOLD), (4.6, dark), (3.4, light)):
        c.put(np.abs(x) + np.abs(y + 95) < r, tone)
    c.put(np.hypot(x, y + 133) < 4.6, GOLD)
    c.put(np.hypot(x + 1.2, y + 134) < 2, CREAM)
    c.on &= y < 3 + 1.5 * np.sin(x * 0.9)
    if gone:
        c.on &= shards(gone, 15, 3 + j)
    c.ink(INK)
    if not gone:  # the floor it broke
        for k, (u, h) in enumerate(((-17, 7), (-9, 11), (10, 12), (18, 6))):
            c.poly([(OX + u - 5, OY + 5), (OX + u * 1.3, OY + 5 - h), (OX + u + 5, OY + 6)], INK)
            c.poly([(OX + u - 3, OY + 4), (OX + u * 1.25, OY + 7 - h), (OX + u + 3, OY + 5)], light if k % 2 else mid)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(9)
    r = (58, 92, 98, 107, 116, 122)[i]
    for k in range(28):
        arm = k % 4 == 0
        a = k / 28 * math.tau + rng.uniform(-.05, .05)
        start = r * (.16 if i < 2 else .5 + .08 * i)
        long = r * ((.92 if i < 2 else .74 - .08 * i) if arm else rng.uniform(.34, .5) * (1.3 if i < 2 else 1 - .1 * i))
        quill(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, a, max(9, long), (17, 17, 13, 10, 7, 4.6)[i] * (1.15 if arm else .72), 0, HUES[(k * 2 + k // 7) % 7], .62)
    if i < 2:
        q = np.abs(XX - OX) ** 1.3 + np.abs((YY - OY) / .92) ** 1.3
        for share, tone in ((.62, GOLD), (.52, CREAM), (.4, WHITE)):
            c.put(q < (r * share) ** 1.3, tone)
    c.ink(INK)
    return c


def plume(j):
    c, a = Canvas(), (.5, 2.4, -.4, 1.1, 2.9, .1, 1.8)[j]
    quill(c, OX - math.cos(a) * 17, OY - math.sin(a) * 12, math.atan2(math.sin(a) * 12, math.cos(a) * 17), 36, 7, 6 if j % 2 else -6, HUES[j], .5)
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (15, 12, 8, 5)[i]
    for share, tone in ((1, GOLD), (.7, CREAM), (.42, WHITE)):
        c.put((np.abs(XX - OX) / (r * share)) ** .62 + (np.abs(YY - OY) / (r * share)) ** .62 < 1, tone)
    c.ink(BRONZE)
    return c


def main():
    clips = {'row': [(row, w) for w in WAYS], 'tail': [(tail, w) for w in WAYS], 'blade': [(blade, j) for j in range(7)], 'broken': [(blade, j, .5) for j in range(7)]}
    for name, maker, n in (('burst', burst, 6), ('plume', plume, 7), ('glint', glint, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('rainbow-whip', clips)


if __name__ == '__main__':
    main()
