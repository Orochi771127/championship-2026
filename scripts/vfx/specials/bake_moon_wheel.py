"""Bakes the moon of the crescent bearer's special (UL17, move 587) into the pixel part pack `moon-wheel`.

    python scripts/vfx/specials/bake_moon_wheel.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  moon              a full moon opens behind her (5), stands (1), and its bright edge comes off (4), then it goes out (4)
  wheel             the crescent that came off it, as tall as she is, one picture for every 30 degrees of its turn (12)
  blur              the round streak the crescent leaves while it turns, same 12 turns
  furrow            the cut it leaves in the floor, for every 15 degrees (5 each)
  cut               the crescent of light on the foe, thin so the foe is seen (6)
  shard             little moons and splinters (2 kinds, 4 each)
"""
import math

import numpy as np

from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, ray, rgb, seen_length

INK, NIGHT, DUSK, VIOLET, LILAC = rgb('1a1426', '3b2f5c', '6a4fa8', 'a973e2', 'd3b0f6')
CREAM, IVORY, WHITE = rgb('e9d6c0', 'fdeedb', 'fffaf2')
R = 74


def round_(x, y, r):
    return np.hypot(XX - x, YY - y) <= r


def moon(i):
    c = Canvas()
    if i < 5:  # a slit that opens to a full moon
        open_, dark, r = (0.1, 0.34, 0.66, 0.92, 1)[i], 0, R * (0.9, 0.96, 1, 1.05, 1)[i]
    elif i < 6:
        open_, dark, r = 1, 0, R
    elif i < 10:
        open_, dark, r = 1, (0.34, 0.68, 0.9, 1)[i - 6], R
    else:
        open_, dark, r = 1, 1, R * (0.94, 0.78, 0.5, 0.2)[i - 10]
    disc = (np.abs(XX - OX) <= r * open_ * np.sqrt(np.clip(1 - ((YY - OY) / r) ** 2, 0, 1))) & (np.abs(YY - OY) < r)
    c.put(disc, CREAM)
    c.put(disc & round_(OX - 5, OY - 6, r * 0.93), IVORY)
    c.put(disc & round_(OX - 12, OY - 13, r * 0.7), WHITE)
    for x, y, q in ((22, -24, 11), (-28, 14, 14), (14, 26, 9), (-10, -36, 7), (38, 8, 6), (-44, -16, 6)):  # its seas
        c.put(disc & round_(OX + x * open_, OY + y, q), CREAM)
        c.put(disc & round_(OX + x * open_ + 2, OY + y + 2, q * 0.66), LILAC)
    if dark:  # night comes over it from the left: only the rim that turns into the crescent stays
        shade = disc & round_(OX - (1 - dark) * 90, OY, r * 1.02)
        c.put(shade, NIGHT)
        c.put(shade & round_(OX - (1 - dark) * 90 - 6, OY - 6, r * 0.86), DUSK if i < 9 else NIGHT)
        for x, y in ((-30, -20), (12, -34), (24, 18), (-16, 30), (-46, 8), (40, -8)):
            c.put(shade & (np.abs(XX - OX - x) + np.abs(YY - OY - y) < 2.4), LILAC)
    c.ink(INK)
    return c


def turned(deg):
    a = math.radians(deg)
    return (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)


def wheel(i):
    """At turn 0 its horns point left and its back is to the right."""
    c, (x, y) = Canvas(), turned(i * 30)
    out, hole = np.hypot(x, y), np.hypot(x + 27, y)
    on = (out <= 70) & (hole > 58)
    c.put(on, IVORY)
    c.put(on & (out <= 62) & (hole <= 82), VIOLET)
    c.put(on & (out <= 62) & (hole <= 82) & (hole > 74), DUSK)
    c.put(on & (out > 66), WHITE)
    c.put(on & (hole < 62), CREAM)
    # The bead that held it to the staff.
    a = math.radians(i * 30)
    bx, by = OX + math.cos(a) * 24, OY + math.sin(a) * 24
    for r, tone in ((9, INK), (7.4, IVORY), (4.6, VIOLET), (2, WHITE)):
        c.dot(bx, by, 10, lambda X, Y: np.hypot(X - bx, Y - by) <= r, tone)
    c.ink(INK)
    return c


def blur(i):
    """Three thinning arcs behind the horns, for a wheel that turns clockwise."""
    c, (x, y) = Canvas(), turned(i * 30)
    out, angle = np.hypot(x, y), np.degrees(np.arctan2(y, x))
    for r, wide, start, long, tone in ((68, 6, -78, 120, LILAC), (58, 4, -70, 96, VIOLET), (76, 2.6, -84, 84, IVORY)):
        k = ((start - angle) % 360) / long
        c.put((k <= 1) & (np.abs(out - r) <= wide * (1 - k)), tone)
    return c


def furrow(angle, i):
    c, wide, a = Canvas(), (5, 5, 3.8, 2.4, 1.2)[i], math.radians(angle)
    x, y = turned(angle)
    k = x / (40 * seen_length(angle))
    off = np.abs(y - 1.6 * np.sin(x * 0.21))
    on = (np.abs(k) < 1) & (off < wide * (1 + 0.35 * abs(math.sin(a))) * np.sqrt(np.clip(1 - k * k, 0, 1)))
    if i > 2:
        on &= np.sin(x * 0.3 + 1) > -0.7 + 0.4 * (i - 3)
    c.put(on, VIOLET if i > 1 else LILAC)
    c.put(on & (off < wide * 0.42), LILAC if i > 1 else WHITE)
    c.ink(NIGHT)
    return c


def cut(i):
    c = Canvas()
    grow, thin = (0.72, 1, 1.06, 1.1, 1.13, 1.16)[i], (17, 12, 8, 5.4, 3.4, 1.8)[i]
    x, y = turned(-24)
    r = 78 * grow
    on = (np.hypot(x, y) <= r) & (np.hypot(x + thin * 1.5, y) > r - thin * 0.35) & (x > -8)
    if i > 2:
        on &= np.sin(np.degrees(np.arctan2(y, x)) * 0.3) > -0.9 + 0.42 * (i - 3)
    c.put(on, VIOLET)
    c.put(on & (np.hypot(x, y) <= r - thin * 0.16), LILAC)
    c.put(on & (np.hypot(x, y) <= r - thin * 0.3) & (np.hypot(x + thin * 1.5, y) > r - thin * 0.1), WHITE)
    c.ink(NIGHT)
    if i < 2:  # four short lights where it entered
        for k in range(4):
            ray(c, OX, OY, k * math.pi / 2 + 0.4, 5, (26, 38)[i], 0.5, (LILAC, WHITE))
    return c


def shard(kind, i):
    c, r = Canvas(), (7.5, 7, 5.4, 3.2)[i]
    x, y = turned(i * 70 + 20)
    if kind == 0:
        on = (np.hypot(x, y) <= r) & (np.hypot(x + r * 0.55, y) > r * 0.78)
        c.put(on, IVORY if i < 3 else LILAC)
    else:
        c.put(np.abs(x) / 1.0 + np.abs(y) * 2.6 <= r, LILAC)
        c.put(np.abs(x) / 1.0 + np.abs(y) * 2.6 <= r * 0.5, WHITE)
    c.ink(NIGHT)
    return c


def main():
    counts = {'moon': (moon, 14), 'wheel': (wheel, 12), 'blur': (blur, 12), 'cut': (cut, 6)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('moon-wheel', {**clips, **{f'furrow-{a}': [(furrow, a, i) for i in range(5)] for a in ANGLES}, 'shard-a': [(shard, 0, i) for i in range(4)], 'shard-b': [(shard, 1, i) for i in range(4)]})


if __name__ == '__main__':
    main()
