"""Bakes the hell gate of the scythe bearer's special (AW18, move 359) into the pixel part pack `fire-scythe`.

    python scripts/vfx/specials/bake_fire_scythe.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

Two pillars of fire carry a black iron beam; from it hangs his own scythe, as tall as the gate, and swings like a pendulum.
  pillar            rises (5), burns (4), sinks (4)
  beam              falls into place (3), stands (1), breaks (5)
  scythe            burns into being, hanging back (4); then one picture for every 13 degrees of the swing (13); breaks up (5)
  wind              the burning arc the blade leaves in the air (5)
  cut               the cut on the foe, thin so the foe is seen (6)
  crack             the glowing crack in the floor under it (6)
  ember             (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, clamp, ease, near_line, ray, rgb, tongue

INK, IRON, STEEL, SILVER, SHINE = rgb('0a0609', '2e262f', '5a4a5b', 'bfb8c1', 'f4eef4')
RED, FIRE, ORANGE, GOLD, PALE = rgb('921628', 'd8401c', 'f96c07', 'f8b35a', 'ffe9b0')
LONG = 168  # from the beam to the blade
SWING = [-78 + 13 * i for i in range(13)]


def pillar(i):
    c, rng = Canvas(), random.Random(i * 7 + 1)
    tall = (0.2, 0.5, 0.82, 1.08, 1.0)[i] if i < 5 else 1.0 if i < 9 else (0.8, 0.52, 0.28, 0.12)[i - 9]
    wide = 1.0 if i < 9 else (0.9, 0.7, 0.5, 0.3)[i - 9]
    top = 178 * tall
    # Flames licking off both sides, then the body of the pillar with a pale heart.
    for n in range(int(3 + 9 * tall)):
        y = OY - 6 - rng.random() * top * 0.86
        for side in (1, -1):
            tongue(c, OX + side * 8 * wide, y, -math.pi / 2 + side * (0.5 + 0.35 * rng.random()), (26 + 20 * rng.random()) * wide, 8 * wide, side * -6, (RED, FIRE, ORANGE))
    lean = 5 * math.sin(i * 1.7)
    tongue(c, OX, OY + 4, -math.pi / 2, top + 30, 25 * wide, lean, (FIRE, ORANGE, GOLD))
    tongue(c, OX, OY + 2, -math.pi / 2, top * 0.86, 12 * wide, -lean, (GOLD, PALE))
    for n in range(5):
        a = math.pi + n / 4 * math.pi
        tongue(c, OX, OY + 4, a, 30 * wide * (0.8 + 0.4 * rng.random()), 8 * wide, 0, (RED, FIRE, ORANGE))
    c.ink(INK)
    return c


def star(c, x, y, r, turn=0.0):
    """The four-pointed ember star of his armour."""
    for k in range(4):
        ray(c, x, y, turn + k * math.pi / 2, r * 0.18, r, 0.62 if r < 8 else 0.7, (ORANGE, GOLD))
    c.dot(x, y, r * 0.42, lambda X, Y: np.hypot(X - x, Y - y) <= r * 0.36, PALE)


def beam(i):
    c = Canvas()
    half, gone = 78, max(0, i - 3) / 5
    y = OY + (-26, 5, 0, 0)[min(i, 3)]
    for n in range(-3, 4):
        r = random.Random(n * 5 + 40)
        x0, y0 = OX + n * half / 3.5, y
        tilt = 0
        if gone:
            x0, y0, tilt = x0 + n * 7 * gone, y0 + 150 * gone * gone * (0.7 + 0.5 * r.random()), r.uniform(-1.4, 1.4) * gone
        a, h = math.cos(tilt), math.sin(tilt)
        w = 11.6 * (1 - 0.45 * gone)
        near_line(c, x0 - a * w, y0 - h * w, x0 + a * w, y0 + h * w, 9.5, INK)
        near_line(c, x0 - a * w, y0 - h * w, x0 + a * w, y0 + h * w, 8, IRON)
        near_line(c, x0 - a * w, y0 - h * w - 3, x0 + a * w, y0 + h * w - 3, 3, STEEL)
    if not gone:
        for side in (1, -1):  # gold horns at both ends
            for up, long in ((0.9, 34), (0.35, 26)):
                tongue(c, OX + side * half, y, -math.pi / 2 + side * (math.pi / 2 - up), long, 8, side * -8, (GOLD, PALE))
        for n in (-2, -1, 1, 2):
            near_line(c, OX + n * 26, y - 8, OX + n * 26, y + 8, 2.6, GOLD)
        star(c, OX, y, 19)
    c.ink(INK)
    return c


def scythe(i):
    """The pivot is where it hangs. Straight down is 0 degrees; the blade points the way it swings."""
    c = Canvas()
    if i < 4:
        turn, shown, gone = SWING[0], (0.3, 0.58, 0.84, 1)[i], 0
    elif i < 17:
        turn, shown, gone = SWING[i - 4], 1, 0
    else:
        turn, shown, gone = SWING[-1], 1, (i - 16) / 5.5
    t = math.radians(turn)
    rng = random.Random(3)
    def p(deg, r):
        a = t + math.radians(deg)
        return OX + math.sin(a) * r, OY + math.cos(a) * r
    def torn(x, y, seed):
        """Where a piece has got to while it all breaks up."""
        r = random.Random(seed)
        return x + r.uniform(-30, 30) * gone, y + (90 * gone * gone - r.uniform(0, 34) * gone)
    reach = LONG * shown
    # The pole, in eight pieces.
    for n in range(8):
        r0, r1 = n / 8 * LONG, (n + 1) / 8 * LONG - (6 * gone)
        if r0 > reach or (gone and random.Random(n).random() < gone * 0.8 - 0.1):
            continue
        (x0, y0), (x1, y1) = torn(*p(0, r0), n), torn(*p(0, min(r1, reach)), n)
        near_line(c, x0, y0, x1, y1, 5, IRON)
        near_line(c, x0 - 1.6, y0 - 0.6, x1 - 1.6, y1 - 0.6, 1.3, STEEL)
    for n, r in enumerate((24, 92, 112)):
        if r < reach and gone < 0.6:
            star(c, *torn(*p(0, r), n * 2), 11)
    if shown == 1:
        R, A = np.hypot(XX - OX, YY - OY), np.degrees(np.arctan2(XX - OX, YY - OY)) - turn
        span = 58
        k = np.clip((A + 9) / (span + 9), 0, 1)
        outer, inner = LONG + 15 - 15 * k ** 2.2, LONG - 25 + 22 * k ** 1.5
        on = (A > -9) & (A < span) & (R < outer - np.where(A < 0, (A / 3.4) ** 2, 0)) & (R > inner + np.where(A < 0, (A / 3.4) ** 2, 0))
        if gone:  # it burns away from the tip
            on &= (A < span * (1.05 - 1.25 * gone)) & shards(gone * 0.8, 19, 4)
        # Teeth of gold fire along its back.
        for n in range(8):
            deg = -6 + n * 7.6
            if gone and deg > span * (1 - 1.3 * gone):
                continue
            x, y = p(deg, LONG + 9 - 14 * (deg / span) ** 2 * (deg > 0))
            a = math.atan2(y - OY, x - OX)
            tongue(c, x, y, a + 0.75, (31 if n % 2 == 0 else 22) * (1 - 0.05 * n) * (1 - 0.6 * gone), 8.5, 7, (ORANGE, GOLD, GOLD))
        c.put(on, IRON)
        c.put(on & (R > outer - 5), GOLD)
        c.put(on & (R < inner + (outer - inner) * 0.46) & (A > 4), SILVER)
        c.put(on & (R < inner + (outer - inner) * 0.2) & (A > 4), SHINE)
        if gone < 0.5:
            star(c, *p(0, LONG - 4), 23, t)
    elif shown > 0.2:  # the end still burns
        x, y = p(0, reach)
        for n in range(7):
            tongue(c, x, y, n / 7 * math.tau + i, 24, 7, 4, (FIRE, ORANGE, GOLD))
    if not c.on.any():
        star(c, OX, OY, 5)
    c.ink(INK)
    return c


def wind(i):
    c, t = Canvas(), i / 5
    R, A = np.hypot(XX - OX, YY - OY), np.degrees(np.arctan2(XX - OX, YY - OY))
    a0, a1 = (-66 + 34 * i, 20 + 16 * i)
    k = np.clip((A - a0) / (a1 - a0), 0, 1)
    wide = (34, 30, 22, 13, 6)[i] * np.sin(k ** 1.6 * math.pi / 2)
    on = (A > a0) & (A < a1) & (np.abs(R - (LONG - 6)) < wide)
    if i > 1:
        on &= np.sin(A * 0.35 + R * 0.22) > -1.1 + 0.42 * (i - 1)
    c.put(on, FIRE)
    c.put(on & (np.abs(R - LONG + 2) < wide * 0.66), ORANGE)
    c.put(on & (np.abs(R - LONG - 2) < wide * 0.34), GOLD if i > 1 else PALE)
    c.ink(RED)
    return c


def cut(i):
    c = Canvas()
    wide, half = (11, 8, 6, 4.4, 3, 1.6)[i], (52, 74, 80, 80, 78, 70)[i]
    x = (XX - OX) / half
    bend = OY - 12 + 20 * x * x
    on = (np.abs(x) < 1) & (np.abs(YY - bend) < wide * (1 - np.abs(x) ** 2))
    if i > 2:
        on &= np.sin(XX * 0.33) > -0.9 + 0.5 * (i - 2)
    c.put(on, ORANGE)
    c.put(on & (np.abs(YY - bend) < wide * 0.55 * (1 - np.abs(x) ** 2)), PALE)
    if not c.on.any():
        c.dot(OX, OY, 3, lambda X, Y: np.hypot(X - OX, Y - OY) < 2, ORANGE)
    c.ink(RED)
    return c


def crack(i):
    c, rng, lines = Canvas(), random.Random(12), []
    grow, wide = min(1, (i + 1) / 2), (4.6, 4.6, 3.8, 2.9, 2, 1.2)[i]
    for a, long in ((0.05, 86), (math.pi - 0.08, 82), (0.75, 40), (2.5, 38), (-0.6, 42), (-2.5, 36)):
        x, y, steps = OX, OY, 5
        for n in range(max(1, int(steps * grow))):
            a2 = a + (0.55 if n % 2 else -0.55) * rng.uniform(0.5, 1.2)
            x1, y1 = x + math.cos(a2) * long / steps, y + math.sin(a2) * long / steps * 0.6
            lines.append((x, y, x1, y1, wide * (1 - n / steps * 0.75)))
            x, y = x1, y1
    for grown, tone in ((1.5, INK), (0, FIRE if i > 2 else ORANGE), (-1.9, GOLD if i > 1 else PALE)):
        for x, y, x1, y1, w in lines:
            if w + grown > 0.7:
                near_line(c, x, y, x1, y1, w + grown, tone)
    return c


def ember(i):
    c, r = Canvas(), (3.8, 3.2, 2.4, 1.5)[i]
    d = np.abs(XX - OX) + np.abs(YY - OY)
    c.put(d <= r * 1.5, FIRE if i > 1 else ORANGE)
    c.put(d <= r * 0.8, ORANGE if i > 1 else PALE)
    c.ink(RED)
    return c


def main():
    counts = {'pillar': (pillar, 13), 'beam': (beam, 9), 'scythe': (scythe, 22), 'wind': (wind, 5), 'cut': (cut, 6), 'crack': (crack, 6), 'ember': (ember, 4)}
    bake('fire-scythe', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
