"""Bakes the temple of the sea serpent's special (UL38, move 561) into the pixel part pack `sea-temple`.

    python scripts/vfx/specials/bake_sea_temple.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pillar            a column of water with base and capital: springs up (4), runs (4), falls in (4); the pivot is its foot
  roof              the gable of water with the serpent's golden crown and jewel on it: closes (3), stands (4), comes down as one
                    mass of water (3); the pivot is the middle of its lower edge
  steps             the round steps and the pool in them: spread (3), ripple (4), washed over (3)
  crash             the water strikes: a wall of it, then breakers that part to both sides (7); the pivot is the floor
  drop, foam, scale small bits (4 each)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, NAVY, BLUE, SEA, AQUA = rgb('0c1238', '1c2f96', '2458d8', '28a0f0', '5cdcff')
PALE, WHITE = rgb('c4f6ff', 'ffffff')
BRONZE, GOLD, SUN = rgb('a8741c', 'f4bc34', 'ffe88a')


def pillar(i):
    c = Canvas()
    tall = (46, 96, 138, 160)[i] if i < 4 else 160 if i < 8 else (150, 104, 56, 22)[i - 8]
    fall = max(0, i - 7)
    up = OY - YY
    x = XX - OX
    w = 17 + 1.4 * np.sin(up * 0.12 + i * 1.6) + fall * 4 + 3 * np.clip(1 - up / 26, 0, 1)
    top = tall + (4 * np.sin(x * 0.5 + i * 2) if i < 4 or fall else 0)
    on = (up > -4) & (up < top) & (np.abs(x) < w)
    c.put(on, NAVY)
    c.put(on & (np.abs(x + 1) < w - 3), BLUE)
    for k, (u, tone, wide) in enumerate(((-0.55, AQUA, 2.6), (-0.1, SEA, 4), (0.34, SEA, 3), (0.68, NAVY, 2))):  # flutes, wound a little
        line = np.abs(x - u * w - 2.4 * np.sin(up * 0.07 - i * 1.57 + k)) < wide * (0.7 + 0.3 * np.sin(up * 0.2 + k * 2 - i * 1.57))
        c.put(on & line & (np.abs(x) < w - 3), tone)
    c.put(on & (np.abs(x + w * 0.55) < 1.2) & (np.sin(up * 0.16 - i * 1.57) > 0.1), WHITE)
    if 2 < i < 8:  # capital and base
        for y0, half, tone in ((tall, 27, BLUE), (tall - 7, 22, SEA)):
            c.put((np.abs(x) < half) & (np.abs(up - y0) < 4.4), NAVY)
            c.put((np.abs(x) < half - 2) & (np.abs(up - y0) < 2.6), tone)
        c.put((np.abs(x) < 24) & (np.abs(up - tall - 1) < 1), PALE)
        for s in (-1, 1):
            for r, tone in ((8, NAVY), (6, SEA), (3.4, NAVY), (1.8, PALE)):
                c.put(np.hypot(x - s * 21, up - tall + 7) < r, tone)
    rng = random.Random(i)
    for k in range(7):  # it boils at its foot
        px, r = OX + (k - 3) * (9 + fall * 3), rng.uniform(6, 10)
        py = OY - rng.uniform(-1, 5)
        c.dot(px, py, r + 1, lambda X, Y: np.hypot(X - px, Y - py) < r, SEA)
        c.dot(px, py, r + 1, lambda X, Y: np.hypot(X - px + 1, Y - py + 2) < r * 0.68, WHITE if k % 2 else PALE)
    if i < 4 or fall:
        for k in range(5):
            tongue(c, OX + (k - 2) * 8, OY - tall + 4, -math.pi / 2 + (k - 2) * (0.24 + 0.1 * fall), rng.uniform(16, 30) * (1 if i < 3 or fall else 0.5), 6, 3, (NAVY, SEA, WHITE))
    c.ink(INK)
    return c


def crown(c, x, y, k):
    """His own crown: five golden fins about a blue jewel."""
    for a, long in ((-150, 34), (-122, 44), (-90, 56), (-58, 44), (-30, 34)):
        r = math.radians(a)
        tongue(c, x + math.cos(r) * 8 * k, y + math.sin(r) * 6 * k, r, long * k, 9 * k, 0, (BRONZE, GOLD, SUN))
        tongue(c, x + math.cos(r) * 12 * k, y + math.sin(r) * 10 * k, r, long * 0.5 * k, 4.4 * k, 0, (BLUE, AQUA))
    c.dot(x, y, 16 * k, lambda X, Y: np.hypot(X - x, (Y - y) * 1.1) < 13 * k, BRONZE)
    c.dot(x, y, 16 * k, lambda X, Y: np.hypot(X - x, (Y - y) * 1.1) < 11 * k, GOLD)
    c.dot(x, y, 16 * k, lambda X, Y: np.hypot(X - x, (Y - y) * 1.1) < 7.6 * k, NAVY)
    c.dot(x, y, 16 * k, lambda X, Y: np.hypot(X - x, (Y - y) * 1.1) < 6.2 * k, SEA)
    c.dot(x, y, 16 * k, lambda X, Y: np.hypot(X - x + 2 * k, Y - y + 2 * k) < 2.6 * k, WHITE)


def roof(i):
    c = Canvas()
    shut = (0.4, 0.75, 1)[i] if i < 3 else 1
    fall = max(0, i - 6)
    half, high = 134, 54 - fall * 9
    x, up = XX - OX, OY - YY
    wave = 2.4 * np.sin(x * 0.12 + i * 1.57)
    edge = 14 + high * np.clip(1 - np.abs(x) / half, 0, 1)
    low = -2 - (fall * 26 * (0.6 + 0.4 * np.sin(x * 0.11 + fall)) if fall else 0)
    on = (np.abs(x) < half) & (up > low) & (up < edge + wave) & (np.abs(x) > half * (1 - shut) - 1)
    c.put(on, NAVY)
    c.put(on & (up < edge + wave - 4) & (up > low + 2), BLUE)
    inner = on & (up > 15) & (up < edge + wave - 13)
    c.put(on & ~inner & (up < edge + wave - 4) & (up > 14), SEA)
    c.put(on & (up > 11) & (up < 14), NAVY)
    c.put(on & (np.abs(up - edge - wave + 6) < 1.4), PALE)
    c.put(on & (np.abs(up - 9) < 1.2), AQUA)
    for k in range(-8, 9):  # drops hang along the lower edge
        px = OX + k * 15.4
        if abs(px - OX) > half * (1 - shut) and not fall:
            c.dot(px, OY - 3, 7, lambda X, Y: np.hypot((X - px) / 5.4, (Y - OY + 2) / 6) < 1, SEA)
            c.dot(px, OY - 3, 7, lambda X, Y: np.hypot((X - px + 1) / 2.4, (Y - OY + 3) / 3) < 1, PALE)
    for s in (-1, 1):  # waves curl in the gable
        for m, r in ((56, 11), (84, 7)):
            for q, tone in ((r, AQUA), (r * 0.66, BLUE), (r * 0.36, WHITE)):
                c.put(inner & (np.hypot(x - s * m, up - 15 - r * 0.9) < q), tone)
    if fall:
        for k in range(9):
            px = OX + (k - 4) * 29
            tongue(c, px, OY + 10 + fall * 14, math.pi / 2 + (k - 4) * 0.05, 24 + 15 * fall * (0.6 + 0.4 * math.sin(k * 2.2)), 15, 4, (NAVY, SEA, WHITE))
    if i > 0 and fall < 2:
        crown(c, OX, OY - 14 - high + 2, (0.6, 0.9)[i - 1] if i < 3 else 1 if i % 2 else 1.03)
    c.ink(INK)
    return c


def steps(i):
    c = Canvas()
    t = (0.4, 0.75, 1)[i] if i < 3 else 1 if i < 7 else (0.8, 0.52, 0.26)[i - 7]
    wash = max(0, i - 6)
    for rx, ry, y0, tone in ((156, 46, 8, NAVY), (150, 43, 6, BLUE), (134, 37, 2, NAVY), (129, 34, 0, SEA), (112, 28, 0, NAVY), (108, 26, 0, BLUE)):
        c.put(np.hypot((XX - OX) / (rx * t), (YY - OY - y0) / (ry * t)) < 1, tone)
    d = np.hypot((XX - OX) / (108 * t), (YY - OY) / (26 * t))
    a = np.arctan2((YY - OY) * 4, XX - OX)
    for k in range(3):
        r = ((k + (i % 4) / 4) / 3)
        c.put((d < 1) & (np.abs(d - r) < 0.045) & (np.sin(a * 5 + k) > -0.4), AQUA if k % 2 else PALE)
    if wash:  # the water runs back to the middle, foam on its edge
        for k in range(26):
            a = k / 26 * math.tau
            x, y, q = OX + math.cos(a) * 152 * t, OY + 5 + math.sin(a) * 44 * t, 6 + 3 * (k % 3)
            c.dot(x, y, q + 2, lambda X, Y: np.hypot(X - x, (Y - y) * 1.5) < q, SEA)
            c.dot(x, y, q + 2, lambda X, Y: np.hypot(X - x + 1, (Y - y + 1.5) * 1.5) < q * 0.7, PALE)
    c.ink(INK)
    return c


def crash(i):
    """Out of the pool: a wall of water, then breakers that part to both sides and leave the middle free."""
    c = Canvas()
    rng = random.Random(5)
    high = (100, 160, 150, 128, 98, 62, 32)[i]
    part = (0, 0, 0.42, 0.62, 0.76, 0.88, 0.96)[i]
    for row, (share, lean, wide, tones) in enumerate(((1, 0.62, 26, (NAVY, BLUE, SEA)), (0.78, 0.5, 22, (BLUE, SEA, AQUA)), (0.5, 0.4, 17, (SEA, PALE, WHITE)))):
        n = 13
        for k in range(n):
            u = (k + 0.5 * (row % 2)) / (n - 1) * 2 - 1
            if abs(u) < part or abs(u) > 1.05:
                continue
            long = high * share * (0.72 + 0.4 * rng.random()) * (1 - 0.3 * abs(u)) * (0.6 if i > 3 and k % 2 else 1)
            x, y = OX + u * (84 + 8 * i), OY + 10 * (1 - u * u) + row * 3 - 4
            tongue(c, x, y, -math.pi / 2 + u * lean * (1 + 0.12 * i), long, wide * (1 - 0.09 * i), 26 * u, tones)
    for k in range(17):  # foam at its foot
        u = k / 16 * 2 - 1
        q = rng.uniform(8, 14) * (1 - 0.08 * i)
        x, y = OX + u * (96 + 8 * i), OY + 13 * math.sqrt(max(0, 1 - u * u)) - 2
        if abs(u) >= part - 0.2:
            c.dot(x, y, q + 2, lambda X, Y: np.hypot(X - x, Y - y) < q, SEA)
            c.dot(x, y, q + 2, lambda X, Y: np.hypot(X - x + 1, Y - y + 3) < q * 0.7, WHITE if k % 3 else PALE)
    c.ink(INK)
    return c


def bit(kind, i):
    c = Canvas()
    if kind == 0:
        tongue(c, OX, OY + 4, -math.pi / 2, (20, 17, 12, 7)[i], (6, 5.6, 4.4, 3)[i], 0, (NAVY, SEA, WHITE))
        c.ink(INK)
    elif kind == 1:
        r = (9, 11, 10, 6)[i]
        for dx, dy, q in ((-r * 0.7, 1, 0.6), (r * 0.7, 1, 0.55), (0, -2, 0.8)):
            c.put(np.hypot(XX - OX - dx, YY - OY - dy) < r * q, SEA)
            c.put(np.hypot(XX - OX - dx + 1, YY - OY - dy + 2) < r * q * 0.7, WHITE)
    else:
        a = i * math.pi / 4
        tongue(c, OX - math.cos(a) * 7, OY - math.sin(a) * 7, a, 17, (6, 4, 2, 4)[i], 3, (BRONZE, GOLD, SUN))
        c.ink(INK)
    return c


def main():
    counts = {'pillar': (pillar, 12), 'roof': (roof, 10), 'steps': (steps, 10), 'crash': (crash, 7)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('sea-temple', {**clips, 'drop': [(bit, 0, i) for i in range(4)], 'foam': [(bit, 1, i) for i in range(4)], 'scale': [(bit, 2, i) for i in range(4)]})


if __name__ == '__main__':
    main()
