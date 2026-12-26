"""Bakes the black sun of the dark dragon's special (UL26, move 530) into the pixel part pack `ink-core`.

    python scripts/vfx/specials/bake_ink_core.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool              ink on the floor: a drop spreads (4), its waves (3), runs back into the middle (4); 11
  core              a ball of ink in golden armour, big as a house: comes out of the ink (4), whole (1), its plates open over a
                    red heart (3), beats (2), draws itself together (2), bursts into drops (4); 16
  ring              the crown of light round it, drawn in to it (6)
  pull              light on its way into it, pointing right, its head at the pivot (4)
  splash            ink thrown up to both sides, open in the middle (7)
  drop, plate       drops of ink (4) and pieces of the armour (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, PITCH, SLATE, VIOLET, LILAC = rgb('07060c', '15121f', '2b2540', '4d3f78', '8d7cc4')
BRONZE, GOLD, SUN, PALE = rgb('8a5516', 'dc9b30', 'ffcf62', 'fff2c0')
BLOOD, RED, HOT = rgb('8c1220', 'f0402c', 'ffb070')
FLAT = 0.44


def pool(i):
    c = Canvas()
    grow = (0.16, 0.46, 0.8, 1, 1, 1, 1, 0.84, 0.6, 0.36, 0.14)[i]
    x, y = XX - OX, (YY - OY) / FLAT
    a = np.arctan2(y, x)
    edge = 108 * grow * (1 + 0.07 * np.sin(a * 5 + i * 0.7) + 0.05 * np.sin(a * 9 - i))
    r = np.hypot(x, y)
    c.put(r <= edge, PITCH)
    c.put((r <= edge) & (r > edge - 5) & (YY < OY), VIOLET)
    for k in range(3):
        q = (0.3 + 0.24 * k + 0.08 * ((i * 2 + k) % 3)) * edge
        c.put((np.abs(r - q) < 2.6) & (np.sin(a * (3 + k) + i * 1.3 + k) > 0.1), SLATE)
        c.put((np.abs(r - q) < 1.4) & (np.sin(a * (3 + k) + i * 1.3 + k) > 0.55), LILAC)
    rng = random.Random(4)
    for k in range(9):  # drops round it
        b, far, q = rng.random() * math.tau, 112 * grow * rng.uniform(1.06, 1.26), rng.uniform(4, 8) * grow
        px, py = OX + math.cos(b) * far, OY + math.sin(b) * far * FLAT
        c.dot(px, py, q + 2, lambda X, Y: np.hypot(X - px, (Y - py) / 0.6) <= q, PITCH)
    c.ink(INK)
    return c


def core(i):
    """The pivot is the middle of the ball."""
    c = Canvas()
    R = 66
    if i in (10, 11):
        R = (54, 34)[i - 10]
    s = R / 66
    x, y = (XX - OX) / s, (YY - OY) / s
    r = np.hypot(x, y)
    open_ = (0, 0, 0, 0, 0, 0.34, 0.7, 1, 1, 1, 0.6, 0.2, 1, 1, 1, 1)[i]
    ball = r <= 66
    c.put(ball, PITCH)
    c.put(ball & (np.hypot(x + 9, y + 11) < 52), SLATE)
    c.put(ball & (np.hypot(x + 15, y + 19) < 32), VIOLET)
    c.put(ball & (np.hypot((x + 25) / 1.5, y + 33) < 7), LILAC)
    c.put(ball & (np.abs(np.hypot(x + 4, y + 4) - 57) < 1.6) & (x + y > 20), VIOLET)
    # The heart behind the plates.
    if open_ > 0:
        q = 34 * open_ * (1.12 if i == 9 else 1)
        for k, tone in ((1.2, INK), (1, BLOOD), (0.76, RED), (0.46, HOT), (0.2, PALE)):
            c.put(np.abs(x) / (0.62 * k) + np.abs(y) / k <= q * 1.25, tone)
    # Armour: three hoops of gold that turn aside when it opens, with claws to the middle.
    for hoop, (deg, shift) in enumerate(((-58, -1), (0, 0), (58, 1))):
        a = math.radians(deg)
        u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
        bow = 30 * open_ + 4
        for side in (-1, 1):
            line = side * bow * np.sqrt(np.clip(1 - (u / 66) ** 2, 0, 1)) + (0 if open_ else side * 1)
            gap = np.abs(v - line)
            on = ball & (gap < 5.4)
            c.put(on, BRONZE)
            c.put(on & (gap < 3.8) & (v < line + 1.6), GOLD)
            c.put(on & (gap < 1.8) & (x + y < 10), SUN)
    for k in range(6):  # spikes on its rim
        a = math.radians(k * 60 + 30)
        ux, uy = math.cos(a), math.sin(a)
        P = lambda q, w: (OX + (ux * q - uy * w) * s, OY + (uy * q + ux * w) * s)
        c.poly([P(58, -10), P(84 + 5 * open_, 0), P(58, 10)], BRONZE)
        c.poly([P(59, -8), P(82 + 5 * open_, 0), P(60, 1)], GOLD)
        c.poly([P(61, -5), P(78, -0.5), P(62, -1)], SUN)
    if i < 4:  # still partly in the ink: the lower part is cut off and drips
        cut = OY + (-44, -14, 18, 48)[i]
        c.on &= YY < cut + 4 * np.sin(XX * 0.2) + 3
        for k in range(-3, 4):
            px = OX + k * 15
            if abs(k * 15) < math.sqrt(max(0, 66 ** 2 - (cut - OY) ** 2)):
                tongue(c, px, cut - 3, math.pi / 2, 16 + 9 * ((k * 5) % 3), 6, 0, (PITCH, SLATE, SLATE))
    if i > 11:
        c.on &= shards((i - 11) * 0.23, 22, 5)
    c.ink(INK)
    return c


def ring(i):
    c = Canvas()
    R = (128, 116, 104, 94, 86, 80)[i]
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    w = (2, 3.4, 4.6, 5, 4, 2.4)[i] * (0.62 + 0.5 * np.sin(a * 6 + i * 0.8))
    c.put(np.abs(r - R) < w, GOLD)
    c.put(np.abs(r - R) < w * 0.5, PALE)
    return c


def pull(i):
    c = Canvas()
    long, w = (26, 40, 34, 18)[i], (3.4, 4, 3, 2)[i]
    tongue(c, OX, OY, math.pi, long, w, 5, (GOLD, SUN, PALE))
    return c


def splash(i):
    c, rng = Canvas(), random.Random(21)
    high, out = (0.62, 1, 1.06, 1, 0.84, 0.58, 0.32)[i], (0.5, 0.8, 1, 1.16, 1.3, 1.42, 1.5)[i]
    for k in range(17):
        u = k / 16 * 2 - 1
        if i > 1 and abs(u) < (0.32, 0.43, 0.53, 0.61, 0.7)[i - 2]:
            continue
        a, long = -math.pi / 2 + u * 1.12, (44 + 52 * rng.random()) * high * (1.14 - 0.3 * abs(u))
        x, y, w = OX + u * 62 * out, OY + 10 * (1 - u * u), 12 - 1.2 * i
        tongue(c, x, y, a, long, w, 14 * (1 if u > 0 else -1), (PITCH, SLATE, VIOLET))
        q = w * 0.62  # a round drop at its end
        px, py = x + math.cos(a) * long * 0.98 + (4 if u > 0 else -4), y + math.sin(a) * long * 0.98
        c.dot(px, py, q + 2, lambda X, Y: np.hypot(X - px, Y - py) <= q, PITCH)
        c.dot(px - q * 0.3, py - q * 0.3, q, lambda X, Y: np.hypot(X - px + q * 0.3, Y - py + q * 0.3) <= q * 0.36, LILAC)
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (5, 7, 5.4, 3.4)[i]
    c.put(np.hypot(XX - OX, YY - OY) <= r, PITCH)
    c.poly([(OX - r * 0.8, OY - r * 0.4), (OX, OY - r * 2.1), (OX + r * 0.8, OY - r * 0.4)], PITCH)
    c.put(np.hypot(XX - OX + r * 0.3, YY - OY + r * 0.2) <= r * 0.4, VIOLET)
    c.put(np.hypot(XX - OX + r * 0.4, YY - OY + r * 0.35) <= r * 0.2, LILAC)
    c.ink(INK)
    return c


def plate(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-11, 4), p(-6, -5), p(6, -6), p(12, 3), p(4, 0), p(-4, 1)], BRONZE)
    c.poly([p(-10, 2), p(-6, -5), p(6, -6), p(10, 0), p(3, -2), p(-4, -1)], GOLD)
    c.poly([p(-6, -3), p(5, -5), p(3, -3)], PALE)
    c.ink(INK)
    return c


def main():
    counts = {'pool': (pool, 11), 'core': (core, 16), 'ring': (ring, 6), 'pull': (pull, 4), 'splash': (splash, 7), 'drop': (drop, 4), 'plate': (plate, 4)}
    bake('ink-core', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
