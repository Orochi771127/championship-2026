"""Bakes the foot of the bone mammoth's special (UL14, move 507) into the pixel part pack `bone-hoof`.

    python scripts/vfx/specials/bake_bone_hoof.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  shadow            the round shadow that closes in on the foe (6)
  leg               his own foreleg, as high as a tower, its top lost in frost; the pivot is the sole: coming down (2),
                    standing (1), covered with ice (2), breaking up (5)
  crack             the floor under it, split, with ice in the splits (6)
  spike             a tooth of ice out of a split: up (3), stands (1), breaks (3)
  frost             a puff of frost along the floor (6)
  bone, ice         splinters (4 turns each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb

INK, FUR, HIDE, MAUVE = rgb('15101c', '2d2534', '43384c', '5d4f68')
BROWN, SAND, BONE, PALE = rgb('8c7862', 'cdb696', 'efdcbc', 'fff6e2')
NAVY, BLUE, SKY, ICE, WHITE = rgb('1c3f86', '3f86e8', '7cc0ff', 'c9ecff', 'ffffff')


def shadow(i):
    c, r = Canvas(), (96, 88, 80, 73, 67, 62)[i]
    d = np.hypot((XX - OX) / r, (YY - OY) / (r * 0.42))
    fill = (0.16, 0.3, 0.46, 0.64, 0.84, 1)[i]
    c.put((d < 1) & (d > 1 - fill), INK)
    c.put((d < 0.94) & (d > 1 - fill + 0.06), FUR)
    c.put((d < 1.07) & (d > 1), SKY)
    for k in range(3):  # three toes on its front edge
        a = math.radians(50 + k * 40)
        x, y = OX + math.cos(a) * r * 0.98, OY + math.sin(a) * r * 0.42
        c.put(np.hypot((XX - x) / 13, (YY - y) / 6.5) < 1, INK)
    return c


def leg(i):
    c, gone = Canvas(), max(0, i - 4) / 5.6
    iced = 0 if i < 3 else 1 if i == 3 else 2
    squash = 1 if i != 2 else 1.05
    up, x = OY - YY, XX - OX
    k = np.clip(up / 190, 0, 1)
    half = (54 - 17 * np.sin(np.clip(up / 74, 0, 1) * math.pi / 2) + 21 * np.clip((up - 90) / 100, 0, 1) ** 1.3) * squash
    ragged = 176 + 9 * np.sin(x * 0.24 + i) + 5 * np.sin(x * 0.61)
    on = (np.abs(x) < half) & (up > 0) & (up < ragged)
    on &= ~((up < 9) & (np.abs(x) > half - (9 - up) * 0.8))  # a round sole
    keep = np.ones_like(on)
    if gone:
        keep = shards(gone, 27, 5)
        on &= keep
    c.put(on, FUR)
    c.put(on & (x < half * 0.55) & (x > -half * 0.86), HIDE)
    tuft = np.sin(XX * 0.55 + np.floor(YY / 9) * 1.9) > 0.72
    c.put(on & tuft & (YY.astype(int) % 9 < 5) & (up > 30), MAUVE)
    c.put(on & (x > half * 0.62), FUR)
    # Bones over it: a shin plate, two bands, a kneecap.
    def bone(mask, edge):
        c.put(on & edge, INK)
        c.put(on & mask, SAND)
        c.put(on & mask & (np.roll(np.roll(mask, 4, 0), 3, 1)), BONE)
        c.put(on & mask & (np.roll(np.roll(mask, 10, 0), 6, 1)) & (x < 6), PALE)
    for y0, bow, w, thick in ((44, 9, 40, 8), (150, -10, 52, 9)):
        line = up - y0 - bow * (x / 40) ** 2
        bone((np.abs(line) < thick) & (np.abs(x) < w), (np.abs(line) < thick + 2) & (np.abs(x) < w + 2))
    for y0, a, b in ((96, 27, 34),):
        d = np.hypot(x / a, (up - y0) / b)
        bone(d < 1, d < 1.08)
        g = np.abs(x) / 13 + np.abs(up - y0) / 19
        c.put(on & (g < 1.18), INK)
        c.put(on & (g < 1), BLUE)
        c.put(on & (g < 0.74) & (x < 3), SKY)
        c.put(on & (g < 0.32), WHITE)
    for dx in (-33, 0, 33):  # toenails
        d = np.hypot((x - dx) / 15.5, (up - 6) / 17)
        nail = (d < 1) & (up > 0)
        c.put(on & (d < 1.14) & (up > 0), INK)
        c.put(on & nail, SAND)
        c.put(on & nail & (np.hypot((x - dx + 2) / 12, (up - 7) / 14) < 1), BONE)
        c.put(on & nail & (np.hypot((x - dx + 5) / 5, (up - 13) / 5) < 1), PALE)
    if iced:  # ice climbs up it
        high = (46, 104)[iced - 1] + 12 * np.sin(x * 0.3) + 7 * np.sin(x * 0.83 + 1)
        ice = on & (up < high)
        was = c.rgb.copy()
        facet = (np.floor((x + up * 0.7) / 21) * 2 + np.floor((up - x * 0.5) / 29)).astype(int) % 3
        for n, tone in enumerate((SKY, ICE, SKY)):
            c.put(ice & (facet == n), tone)
        c.put(ice & (x > half * 0.5), BLUE)
        c.put(ice & np.all(was == INK, axis=2), BLUE)  # the bones still show through it
        c.put(ice & (up > high - 5), WHITE)
    for n in range(9):  # the top is lost in frost
        a = -1 + n / 4
        px, py, r = OX + a * 50, OY - 178 - 8 * math.cos(a * 1.4) + 3 * math.sin(n * 2 + i), 17 - 5 * abs(a)
        if gone < 0.55:
            for share, tone in ((1, SKY), (0.76, ICE), (0.44, WHITE)):
                c.dot(px, py, r + 1, lambda X, Y: np.hypot(X - px + r * 0.12 * (1 - share), Y - py + r * 0.3 * (1 - share)) <= r * share * (1 - gone), tone)
    if not c.on.any():
        c.dot(OX, OY - 6, 4, lambda X, Y: np.hypot(X - OX, Y - OY + 6) < 3, BONE)
    c.ink(INK)
    return c


def crack(i):
    c, rng, lines = Canvas(), random.Random(31), []
    grow, wide = min(1, (i + 2) / 3), (6.4, 6.4, 6, 4.6, 3, 1.6)[i]
    for k in range(9):
        a, long = k / 9 * math.tau + rng.uniform(-0.15, 0.15), rng.uniform(78, 118)
        x, y, steps = OX + math.cos(a) * 30, OY + math.sin(a) * 13, 5
        for n in range(max(1, round(steps * grow))):
            b = a + (0.5 if (n + k) % 2 else -0.5) * rng.uniform(0.4, 1.1)
            x1, y1 = x + math.cos(b) * long / steps, y + math.sin(b) * long / steps * 0.44
            lines.append((x, y, x1, y1, wide * (1 - n / steps * 0.8)))
            x, y = x1, y1
    for more, tone in ((1.6, INK), (0, NAVY if i > 3 else BLUE), (-1.7, SKY), (-3.4, WHITE)):
        for x, y, x1, y1, w in lines:
            if w + more > 0.7:
                near_line(c, x, y, x1, y1, w + more, tone)
    return c


def spike(i):
    c = Canvas()
    tall, gone = (18, 44, 66, 62, 62, 62, 62)[i], max(0, i - 3) / 3.6
    for dx, h, w, lean in ((-13, 0.56, 8, -9), (13, 0.66, 9, 10), (0, 1, 13, 2)):
        t = tall * h
        p = [(OX + dx - w, OY + 2), (OX + dx - w * 0.5 + lean * 0.4, OY - t * 0.62), (OX + dx + lean, OY - t), (OX + dx + w * 0.6 + lean * 0.4, OY - t * 0.55), (OX + dx + w, OY + 2)]
        for q, tone in ((p, BLUE), ([p[0], p[1], p[2], (OX + dx + 1, OY + 2)], SKY), ([p[1], p[2], (OX + dx + lean * 0.5 - 1, OY - t * 0.3)], WHITE)):
            piece = Canvas()
            piece.poly(q, tone)
            c.put(piece.on & shards(gone, 15, 3), tone)
    if not c.on.any():
        c.dot(OX, OY, 3, lambda X, Y: np.hypot(X - OX, Y - OY) < 2, SKY)
    c.ink(NAVY)
    return c


def frost(i):
    c, r = Canvas(), (9, 14, 17, 17, 13, 7)[i]
    puffs = ((-0.8, 0.1, 0.7), (0.75, 0.12, 0.66), (-0.1, -0.35, 0.92), (0.3, 0.2, 0.7))
    for share, tone in ((1, BLUE), (0.84, SKY), (0.62, ICE), (0.34, WHITE)):
        for dx, dy, q in puffs:
            x, y = OX + dx * r - 1.4 * (1 - share), OY + dy * r - r * 0.32 * (1 - share)
            on = lambda X, Y: np.hypot(X - x, (Y - y) * 1.2) <= r * q * share
            c.dot(x, y, r + 2, on, tone)
    if i > 3:
        c.on &= np.hypot(XX - OX - 3, YY - OY - 2) > r * (0.5 if i == 4 else 0.75)
    return c


def chip(kind, i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = [(OX + math.cos(a + b) * r, OY + math.sin(a + b) * r) for b, r in ((0, 10), (1.2, 5), (2.7, 8), (3.9, 6), (5.2, 5))]
    c.poly(p, SAND if kind == 0 else BLUE)
    c.poly(p[:3], PALE if kind == 0 else ICE)
    c.ink(INK if kind == 0 else NAVY)
    return c


def main():
    counts = {'shadow': (shadow, 6), 'leg': (leg, 10), 'crack': (crack, 6), 'spike': (spike, 7), 'frost': (frost, 6)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('bone-hoof', {**clips, 'bone': [(chip, 0, i) for i in range(4)], 'ice': [(chip, 1, i) for i in range(4)]})


if __name__ == '__main__':
    main()
