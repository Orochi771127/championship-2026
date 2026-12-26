"""The sun of the solar lion, shared by the shows of his moves: ring, burning line, feathers of fire, burst, floor mark, ember."""
import math
import random

import numpy as np

import pixel_kit as kit
from pixel_kit import ANGLES, INK, OX, OY, XX, YY, Canvas, clamp, disc, ease, rgb, seen_length, tongue

RED, ORANGE, GOLD, LIGHT, WHITE = rgb('b8301c', 'f0761e', 'ffbe32', 'ffea8a', 'fffff2')


def ray(c, x, y, angle, r0, r1, half, tones=(ORANGE, GOLD), flat=1.0):
    kit.ray(c, x, y, angle, r0, r1, half, tones, flat)


def sun(c, x, y, r, turn=0.0, count=12, reach=1.42, wide=8.0, flat=1.0, lit=None):
    """A hollow sun ring with long and short rays."""
    for i in range(count):
        if lit is not None and i >= lit:
            continue
        ray(c, x, y, turn + i / count * math.tau, r * 0.98, r * (reach if i % 2 == 0 else 1 + (reach - 1) * 0.6), 0.17, flat=flat)
    d = np.hypot(XX - x, (YY - y) / flat)
    on = np.abs(d - r) <= wide / 2
    c.put(on, GOLD)
    c.put(on & (d > r + wide * 0.18), ORANGE)
    c.put(on & (np.abs(d - r + wide * 0.12) < wide * 0.16), WHITE)


def ring(i):
    c = Canvas()
    if i < 6:
        t = (i + 1) / 6
        r = 60 * (0.12 + 0.95 * ease(t)) if i < 5 else 60
        if i < 2:
            for k in range(8):
                ray(c, OX, OY, k / 8 * math.tau + 0.2, 4, r * 2.1, 0.32, (GOLD, WHITE))
            disc(c, OX, OY, r * 0.8, ((1, LIGHT), (0.7, WHITE)))
        else:
            sun(c, OX, OY, r, turn=-0.5 * (1 - t), reach=1 + 0.42 * clamp((t - 0.3) * 1.8), wide=6 + 6 * (1 - t))
    else:
        sun(c, OX, OY, 60, turn=(i - 6) / 4 * math.tau / 6)
    c.ink()
    return c


def trail(i, angle):
    """Sixty units of the burning line the arrow leaves in the air."""
    c, a, k = Canvas(), math.radians(angle), seen_length(angle)
    t, rng = i / 6, random.Random(77 + i)
    ux, uy = math.cos(a), math.sin(a)
    along, across = ((XX - OX) * ux + (YY - OY) * uy) / k, -(XX - OX) * uy + (YY - OY) * ux
    wave = np.sin(along / 60 * math.tau * 2 + i * 1.3) * 1.6 + np.sin(along / 60 * math.tau * 3 + 2 + i) * 1.1
    half = (13, 11, 8.5, 6, 3.6, 1.8)[i]
    on = np.abs(along) <= 30.5
    if i >= 3:  # it tears
        on &= np.sin(along / 60 * math.tau * 3 + i * 2) > (-0.5, 0.0, 0.5)[i - 3]
    for share, colour in ((1, RED if i > 1 else ORANGE), (0.72, ORANGE if i > 1 else GOLD), (0.44, GOLD if i > 1 else WHITE)):
        c.put(on & (np.abs(across + wave * t * 2) <= half * share), colour)
    if i > 1:
        c.ink()
    return c


def feather(i, kind):
    c, t = Canvas(), i / 9
    long, wide = {'a': (30, 6.4), 'b': (23, 5.4)}[kind]
    a = math.radians({'a': -62, 'b': -118}[kind]) + 0.5 * math.sin(i * 0.9)
    long *= 1 - 0.75 * clamp((t - 0.45) / 0.55)
    thin = 0.55 + 0.45 * abs(math.cos(i * 0.9))
    tones = (ORANGE, GOLD, WHITE) if t < 0.45 else (RED, ORANGE, GOLD) if t < 0.8 else (RED, ORANGE)
    tongue(c, OX - math.cos(a) * long / 2, OY - math.sin(a) * long / 2, a, long, wide * thin, 5 * math.sin(i * 0.9), tones)
    if t < 0.5:  # its quill
        for s in range(4):
            c.put(np.hypot(XX - OX + math.cos(a) * (long / 2 + s), YY - OY + math.sin(a) * (long / 2 + s)) < 1, GOLD)
    if not c.on.any():
        disc(c, OX, OY, 1.6, ((1, ORANGE),))
    c.ink()
    return c


def burst(i):
    """The arrow goes through: a sun opens round the foe, hollow after two pictures, and flies apart."""
    c, t = Canvas(), (i + 1) / 10
    if i == 0:
        for k in range(12):
            ray(c, OX, OY, k / 12 * math.tau, 10, 74 if k % 2 == 0 else 50, 0.2, (GOLD, WHITE))
        disc(c, OX, OY, 27, ((1, LIGHT), (0.74, WHITE)))
    elif i < 5:
        r = (0, 40, 56, 66, 72)[i]
        sun(c, OX, OY, r, turn=0.1 * i, count=16, reach=(0, 1.95, 1.75, 1.55, 1.42)[i], wide=(0, 15, 11, 8, 5.5)[i])
    else:
        g = (i - 4) / 6
        for k in range(16):
            a, r = 0.4 + k / 16 * math.tau, 78 + 34 * ease(g)
            size = (38 if k % 2 == 0 else 25) * (1 - 0.85 * g)
            if size < 3:
                continue
            x, y = OX + math.cos(a) * r, OY + math.sin(a) * r + 10 * g * g
            tongue(c, x, y, a, size, 7.5 * (1 - 0.5 * g), 0, (ORANGE, GOLD, LIGHT) if g < 0.5 else (RED, ORANGE))
    c.ink()
    return c


def mark(i):
    """The sun on the floor: twelve rays light up one after the other, then it goes out."""
    c = Canvas()
    if i < 6:
        sun(c, OX, OY, 46, count=12, lit=(i + 1) * 2, wide=4.4, flat=0.5)
    else:
        for k in range(12):
            g = (i - 5) / 3
            ray(c, OX, OY, k / 12 * math.tau, 46 + 16 * g, 64 + 12 * g, 0.13 * (1 - 0.7 * g), (RED, ORANGE), flat=0.5)
    c.ink(RED if i >= 6 else INK)
    return c


def spark(i):
    c = Canvas()
    r = (3.6, 3.0, 2.3, 1.5)[i]
    d = np.abs(XX - OX) + np.abs(YY - OY)
    c.put(d <= r * 1.5, ORANGE if i > 1 else GOLD)
    c.put(d <= r * 0.8, GOLD if i > 1 else WHITE)
    c.ink(RED)
    return c


def shared():
    """The clips every show of the lion uses."""
    clips = {'ring': [(ring, i) for i in range(10)], 'burst': [(burst, i) for i in range(9)], 'mark': [(mark, i) for i in range(8)], 'spark': [(spark, i) for i in range(4)]}
    for k in 'ab':
        clips[f'feather-{k}'] = [(feather, i, k) for i in range(10)]
    for a in ANGLES:
        clips[f'trail-{a}'] = [(trail, i, a) for i in range(6)]
    return clips
