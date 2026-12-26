"""Bakes the mound and the drill of the rock dinosaur's special (UL28, move 579) into the pixel part pack `drill-horn`.

    python scripts/vfx/specials/bake_drill_horn.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mound             the floor swells up where something digs along under it: earth thrown aside, fire in the cracks (4)
  crack             the floor breaks open round the pivot, seen from above (4)
  drill             a horn of stone as high as a tower, turns: comes up (3), whole and turning (4), goes to pieces (5); 12
  burst             fire and stone, hollow after two pictures (7)
  rock, ember       stones (4) and embers (4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, ray, rgb, tongue

INK, EARTH, CLAY, DUST, SAND = rgb('24140f', '55342a', '8a5a44', 'b98a68', 'e6c49a')
BONE, CREAM, SHADE = rgb('e2c69a', 'fff0cc', '9a7050')
RED, FIRE, SUN, PALE = rgb('b8321a', 'ff7a1e', 'ffc23c', 'fff4bc')


def mound(i):
    c = Canvas()
    for k in range(9):  # clods in a heap
        x = OX - 52 + k * 13
        h = 34 * math.sin(math.pi * (k + 0.6) / 9.4) + 4 * ((k + i) % 3)
        c.poly([(x - 14, OY + 5), (x - 9, OY - h * 0.75), (x + 1, OY - h), (x + 11, OY - h * 0.6), (x + 15, OY + 5)], (CLAY, EARTH, DUST)[(k + i) % 3])
        c.poly([(x - 9, OY - h * 0.75), (x + 1, OY - h), (x + 3, OY - h * 0.55), (x - 6, OY - h * 0.4)], (DUST, CLAY, SAND)[(k + i) % 3])
    for k in range(4):
        x = OX - 32 + k * 20 + (i % 2) * 5
        near_line(c, x, OY + 1, x + 5, OY - 9, 3.4, RED)
        near_line(c, x + 5, OY - 9, x - 1, OY - 19, 3, FIRE)
        near_line(c, x, OY + 1, x + 5, OY - 9, 1.4, SUN)
    c.ink(INK)
    return c


def crack(i):
    c = Canvas()
    grow = (0.5, 0.8, 1, 1)[i]
    for width, tone in ((9, INK), (5.4, RED), (3, FIRE), (1.2, PALE if i == 2 else SUN)):
        for k in range(9):
            a = k * math.tau / 9 + 0.2
            x, y = OX, OY
            for q in range(4):
                b = a + (0.35 if (q + k) % 2 else -0.35)
                nx, ny = x + math.cos(b) * 27 * grow, y + math.sin(b) * 27 * grow * 0.38
                near_line(c, x, y, nx, ny, max(0.8, width * (1 - q * 0.22)), tone)
                x, y = nx, ny
    c.put(np.hypot(XX - OX, (YY - OY) / 0.38) < 34 * grow, INK)
    c.put(np.hypot(XX - OX, (YY - OY) / 0.38) < 27 * grow, RED)
    c.put(np.hypot(XX - OX, (YY - OY) / 0.38) < 17 * grow, FIRE)
    return c


def drill(i):
    c = Canvas()
    high, wide, turn = 200, 50, i % 4
    y = OY - YY
    k = np.clip(1 - y / high, 0, 1)
    w = wide * k ** 0.86
    x = XX - OX
    on = (y > 0) & (y < high) & (np.abs(x) <= w)
    round_ = np.clip(x / np.maximum(w, 1), -1, 1)
    c.put(on, BONE)
    c.put(on & (round_ < -0.35), CREAM)
    c.put(on & (round_ > 0.42), SHADE)
    # the thread winds up round it
    thread = ((y + x * 0.42 * 1 + 8 * np.sqrt(1 - round_ ** 2) - turn * 8.5) % 34)
    c.put(on & (thread < 11), CLAY)
    c.put(on & (thread < 7), EARTH)
    c.put(on & (thread < 7) & (round_ < 0.1) & (thread > 3), FIRE)
    c.put(on & (thread > 11) & (thread < 14) & (round_ < 0.3), CREAM)
    for s in range(6):  # teeth stick out along the thread
        yy = 22 + s * 34 - ((turn * 8.5) % 34)
        ww = wide * max(0, 1 - yy / high) ** 0.86
        for side in (-1, 1):
            q = yy + (17 if side > 0 else 0)
            ww2 = wide * max(0, 1 - q / high) ** 0.86
            if 4 < q < high - 26:
                c.poly([(OX + side * (ww2 - 4), OY - q + 7), (OX + side * (ww2 + 13), OY - q - 7), (OX + side * (ww2 - 6), OY - q - 8)], DUST)
                c.poly([(OX + side * (ww2 - 4), OY - q + 3), (OX + side * (ww2 + 13), OY - q - 7), (OX + side * (ww2 - 6), OY - q - 8)], SAND)
    c.put((y > high - 20) & on, SUN)
    c.put((y > high - 12) & on, PALE)
    if i < 3:
        moved = (140, 74, 24)[i]
        c.on, c.rgb = np.roll(c.on, moved, 0), np.roll(c.rgb, moved, 0)
        c.on[:moved] = False
        c.on &= YY <= OY
    for q in range(9):  # torn floor at its foot
        px = OX - 60 + q * 15
        hh = 15 + 9 * ((q * 7) % 3)
        lean = (q - 4) * 4
        c.poly([(px - 9, OY + 6), (px + lean, OY - hh), (px + 9, OY + 6)], CLAY if q % 2 else EARTH)
        c.poly([(px - 9, OY + 6), (px + lean, OY - hh), (px - 1, OY + 6)], DUST if q % 2 else CLAY)
    if i > 6:
        c.on &= shards((i - 6) * 0.19, 25, 6)
    c.ink(INK)
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 66, 78, 87, 94, 99, 102)[i]
    thick = (44, 66, 26, 17, 10, 6, 3)[i]
    for k in range(15):
        if i > 3 and k % 3 == i % 3:
            continue
        a = k * math.tau / 15 + 0.1
        ray(c, OX, OY, a, r1 - 6, r1 + (28, 44, 40, 31, 21, 13, 7)[i] * (1 if k % 2 else 0.6), 0.16, (CLAY, SAND) if k % 3 == 0 else (RED, SUN))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, RED), (0.76, FIRE), (0.5, SUN), (0.24, PALE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, SUN)
        c.put(r <= r1 * 0.56, PALE)
    return c


def rock(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-11, -3), p(-4, -10), p(8, -7), p(12, 3), p(2, 10), p(-9, 7)], EARTH if i % 2 else CLAY)
    c.poly([p(-11, -3), p(-4, -10), p(8, -7), p(1, 0)], CLAY if i % 2 else DUST)
    near_line(c, *p(-2, 1), *p(4, 7), 1.6, FIRE)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (4.4, 3.6, 2.6, 1.6)[i]
    c.put(np.hypot(XX - OX, YY - OY) <= r, RED if i > 1 else FIRE)
    c.put(np.hypot(XX - OX, YY - OY) <= r * 0.6, SUN)
    return c


def main():
    counts = {'mound': (mound, 4), 'crack': (crack, 4), 'drill': (drill, 12), 'burst': (burst, 7), 'rock': (rock, 4), 'ember': (ember, 4)}
    bake('drill-horn', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
