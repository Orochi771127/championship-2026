"""Bakes the railway gun of the war drake's special (UL35, move 549) into the pixel part pack `rail-cannon`.

    python scripts/vfx/specials/bake_rail_cannon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

What lies along the way is drawn for every 15 degrees on the screen.
  rail-<angle>      one length of track on the floor: glowing (1), laid (1), cooling and breaking (4)
  cannon-<angle>    two black barrels side by side on a wheeled carriage: put together (3), ready (2, the wheels turn),
                    charged (2), fired and thrown back (2), falling apart (4)
  shell-<angle>     the shell and its fire (3)
  muzzle-<angle>    the fire out of the barrels (4)
  blast             on the foe: black and red with a green heart, hollow after two pictures so the foe is seen (9)
  smoke, scrap      a puff (5), a splinter of iron (4 turns)
"""
import math
import random

import numpy as np

from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, ease, near_line, ray, rgb, seen_length, tongue

INK, COAL, IRON, STEEL, ASH = rgb('120c12', '2b2127', '4a3b44', '6f5c68', '9a8b98')
BLOOD, RED, EMBER, HOT, WHITE = rgb('8e1a1e', 'ff3b30', 'ff7a3c', 'ffc07a', 'fff4e2')
SILVER, BONE = rgb('b9b0ba', 'ece6ec')
MOSS, GREEN, LIME = rgb('4b8a12', 'a6f01e', 'e8ffa0')


def frame(angle):
    """The way it points on the screen, and what lies across it on the floor."""
    a = math.radians(angle)
    ux, uy = math.cos(a), math.sin(a)
    floor = math.atan2(uy / 0.6, ux)
    return ux, uy, -math.sin(floor), math.cos(floor) * 0.6, seen_length(angle)


def rail(angle, i):
    c = Canvas()
    ux, uy, wx, wy, seen = frame(angle)
    half, gap = 26 * seen, 15
    rng = random.Random(i)
    for n in range(-1, 2):  # the sleepers
        if i > 3 and rng.random() < (i - 3) * 0.35:
            continue
        x, y = OX + ux * n * 17 * seen, OY + uy * n * 17 * seen
        for w, tone, up in ((4.2, INK, 0), (3, IRON if i else RED, 0), (1.2, STEEL if i else HOT, 1)):
            near_line(c, x - wx * 23, y - wy * 23 - up, x + wx * 23, y + wy * 23 - up, w, tone)
    for side in (1, -1):
        x, y = OX + wx * gap * side, OY + wy * gap * side
        for part in range(4):
            if i > 2 and rng.random() < (i - 2) * 0.27:
                continue
            k0, k1 = -half + part * half / 2, -half + (part + 1) * half / 2
            p, q = (x + ux * k0, y + uy * k0), (x + ux * k1, y + uy * k1)
            tone, top = ((RED, WHITE), (STEEL, BONE), (IRON, SILVER), (IRON, STEEL), (COAL, IRON), (COAL, IRON))[i]
            near_line(c, *p, *q, 3.4, INK)
            near_line(c, *p, *q, 2.4, tone)
            near_line(c, p[0], p[1] - 1.4, q[0], q[1] - 1.4, 1, top)
    if not c.on.any():
        near_line(c, OX - 3, OY, OX + 3, OY, 2, COAL)
    return c


def cannon(angle, i):
    c = Canvas()
    ux, uy, wx, wy, seen = frame(angle)
    built = (0.3, 0.62, 0.92)[i] if i < 3 else 1
    hot = 0 if i < 5 else (i - 4) if i < 7 else 0
    back = (16, 8)[i - 7] if 7 <= i < 9 else 0
    gone = max(0, i - 8) / 4.6
    rng = random.Random(8)
    nose = max(0.0, math.sin(math.radians(angle)))  # how much of the mouth is seen
    order = (-1, 1)  # the far barrel first
    def slip(n):
        """Where a piece has got to while it falls apart."""
        r = random.Random(n * 3 + 1)
        return (r.uniform(-26, 26) * gone, 60 * gone * gone - r.uniform(0, 30) * gone)
    # The wheels on the rails.
    for n in (-1, 1):
        for side in order:
            if gone > 0.5:
                continue
            sx, sy = slip(n * 2 + side)
            x, y = OX + ux * n * 30 * seen + wx * 16 * side + sx, OY + 34 + uy * n * 30 * seen + wy * 16 * side + sy
            for r, tone in ((15, INK), (13, COAL), (10, GREEN), (7, COAL), (4, SILVER)):
                c.dot(x, y, 16, lambda X, Y: np.hypot((X - x) / max(0.45, abs(ux)), Y - y) <= r, tone)
            t = i * 0.8 + n
            near_line(c, x - math.cos(t) * 9 * max(0.45, abs(ux)), y - math.sin(t) * 9, x + math.cos(t) * 9 * max(0.45, abs(ux)), y + math.sin(t) * 9, 1.4, COAL)
    for side in order:
        ox, oy = OX + wx * 17 * side - ux * back * seen, OY + wy * 17 * side - uy * back * seen
        tail, tip, parts, nx, ny = -46 * seen, 66 * seen, 9, -uy, ux
        if ny > 0:
            nx, ny = -nx, -ny  # the lit side is up
        pieces = []
        for n in range(parts):
            k0, k1 = tail + (tip - tail) * n / parts, tail + (tip - tail) * (n + 1) / parts
            if (n + 1) / parts > built + 0.02 or (gone and rng.random() < gone - 0.12):
                continue
            sx, sy = slip(n + side * 20) if gone else (0, 0)
            pieces.append((n, (ox + ux * k0 + sx, oy + uy * k0 + sy), (ox + ux * k1 + sx, oy + uy * k1 + sy), (20, 20, 20, 16, 15, 15, 15, 15, 17.5)[n]))
        # Layer by layer over the whole barrel, so that it is one piece of iron.
        for off, share, more, tone in ((0, 1, 1.8, INK), (0, 1, 0, COAL), (0.2, 0.72, 0, IRON), (0.5, 0.26, 0, STEEL)):
            for n, p, q, wide in pieces:
                near_line(c, p[0] + nx * wide * off, p[1] + ny * wide * off, q[0] + nx * wide * off, q[1] + ny * wide * off, wide * share + more, tone)
        for n, p, q, wide in pieces:
            m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            if n in (0, 5, 7):
                a, b, d = (SILVER, BONE, 6) if n == 0 else (BLOOD, RED, 3.4)
                for off, w, grow, tone in ((0, wide + 1.5, 1.5, INK), (0, wide, 0, a), (wide * 0.3, wide * 0.62, 0, b)):
                    # A hoop: it curves round the barrel.
                    def hoop(X, Y):
                        along, over = (X - m[0]) * ux + (Y - m[1]) * uy, (X - m[0]) * nx + (Y - m[1]) * ny
                        bend = 4 * (0.3 + abs(uy)) * (1 if angle > -10 else -1) * np.sqrt(np.clip(1 - (over / wide) ** 2, 0, 1))
                        return (np.abs(along - bend) <= d + grow) & (np.abs(over - off) <= w)
                    c.dot(*m, wide + 12, hoop, tone)
            if n == 2:  # the green eye of the breech
                e = (m[0] + nx * 4, m[1] + ny * 4)
                for r, tone in ((8, INK), (6, GREEN), (2.6, LIME)):
                    c.dot(*e, 12, lambda X, Y: np.abs(X - e[0]) + np.abs(Y - e[1]) <= r * 1.3, tone)
            if n == parts - 1 and angle > -50:  # the mouth
                flat = 0.34 + 0.6 * nose
                for r, tone in ((18.5, INK), (16.5, RED), (11, INK), (8 if hot else 0, GREEN if hot < 2 else LIME), (4.5 if hot > 1 else 0, WHITE)):
                    def mouth(X, Y):
                        along, over = (X - q[0]) * ux + (Y - q[1]) * uy, -(X - q[0]) * uy + (Y - q[1]) * ux
                        return np.hypot((along - 8) / flat, over) <= r
                    if r:
                        c.dot(*q, 28, mouth, tone)
            elif n == parts - 1 and hot:
                for k in range(5):
                    tongue(c, q[0], q[1], math.radians(angle) + (k - 2) * 0.5, 22 + 8 * hot, 6, 0, (GREEN, LIME))
    if not c.on.any():
        near_line(c, OX - 4, OY, OX + 4, OY, 3, COAL)
    c.ink(INK)
    return c


def shell(angle, i):
    c, a = Canvas(), math.radians(angle)
    ux, uy, wx, wy, seen = frame(angle)
    rng = random.Random(i + 4)
    for k in range(9):
        tongue(c, OX - ux * 14 * seen, OY - uy * 14 * seen, a + math.pi + rng.uniform(-0.42, 0.42), (50 + 44 * rng.random()) * seen, 11, rng.uniform(-9, 9), (BLOOD, RED, EMBER))
    tongue(c, OX, OY, a + math.pi, 74 * seen, 15, 5 * math.sin(i * 2), (EMBER, HOT, WHITE))
    p, q = (OX - ux * 14 * seen, OY - uy * 14 * seen), (OX + ux * 8 * seen, OY + uy * 8 * seen)
    near_line(c, *p, *q, 17, INK)
    near_line(c, *p, *q, 15, COAL)
    near_line(c, p[0], p[1] - 5, q[0], q[1] - 5, 8, IRON)
    for k in range(3):
        r = 13 - k * 4
        near_line(c, q[0], q[1], q[0] + ux * (7 + k * 6) * seen, q[1] + uy * (7 + k * 6) * seen, r, (BLOOD, RED, HOT)[k])
    c.ink(INK)
    return c


def muzzle(angle, i):
    c, a = Canvas(), math.radians(angle)
    seen = seen_length(angle)
    rng = random.Random(i * 5 + 2)
    long, wide = ((52, 15), (92, 19), (104, 13), (110, 7))[i]
    for k in range(9):
        off = (k - 4) * 0.27
        x, y = OX + math.cos(a) * (18 * i) * seen * 0.7, OY + math.sin(a) * (18 * i) * seen * 0.7
        tongue(c, x, y, a + off, long * seen * (1 - 0.13 * abs(k - 4)) * rng.uniform(0.85, 1.05) - 12 * i, wide * (1 - 0.1 * abs(k - 4)), 0, (RED, EMBER, HOT) if i < 3 else (BLOOD, RED))
    if i < 2:
        tongue(c, OX, OY, a, long * 0.62 * seen, wide * 0.8, 0, (HOT, WHITE))
    c.ink(BLOOD)
    return c


def blast(i):
    c = Canvas()
    rng = random.Random(6)
    t = i / 8
    r = 24 + 62 * ease(t * 1.1)
    if i < 2:
        for k in range(12):
            ray(c, OX, OY, k * math.pi / 6, 8, (60, 92)[i] * (1 if k % 2 else 0.7), 0.3, (RED, HOT))
        for q, tone in ((34, RED), (28, HOT), (21, LIME), (13, WHITE)):
            c.dot(OX, OY, 50, lambda X, Y: np.hypot(X - OX, Y - OY) <= q * (1 + 0.25 * i), tone)
    else:
        balls = []
        for k in range(26):
            a = k / 26 * math.tau + 0.12 * rng.random()
            size = (22 * (1 - t) + 5) * rng.uniform(0.6, 1.25)
            far = r * rng.uniform(0.84, 1.1)
            if t > 0.55 and rng.random() < (t - 0.55) * 1.9:
                continue
            balls.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.86 - 14 * t, size))
        tones = ((1, COAL), (0.8, BLOOD), (0.58, RED), (0.34, EMBER), (0.17, HOT)) if t < 0.4 else ((1, COAL), (0.76, IRON), (0.5, BLOOD), (0.26, RED)) if t < 0.65 else ((1, COAL), (0.7, IRON), (0.36, STEEL))
        for share, tone in tones:
            for x, y, size in balls:
                c.dot(x - size * 0.14 * (1 - share), y - size * 0.34 * (1 - share), size + 1, lambda X, Y: np.hypot(X - x + size * 0.14 * (1 - share), Y - y + size * 0.34 * (1 - share)) <= size * share, tone)
        for k in range(8):  # what is thrown out through it
            a = k / 8 * math.tau + 0.35
            ray(c, OX, OY, a, r * 0.98, r + 30 * (1 - t), 0.09, (GREEN, LIME) if k % 2 else (RED, HOT))
    c.ink(INK)
    return c


def smoke(i):
    c, r = Canvas(), (8, 12, 14, 12, 7)[i]
    for share, tone in ((1, COAL), (0.72, IRON), (0.4, STEEL)):
        for dx, dy, q in ((-0.6, 0.15, 0.7), (0.55, 0.2, 0.64), (0, -0.35, 0.86)):
            x, y = OX + dx * r - 1.5 * (1 - share), OY + dy * r - r * 0.35 * (1 - share)
            c.dot(x, y, r + 2, lambda X, Y: np.hypot(X - x, Y - y) <= r * q * share, tone)
    c.ink(INK)
    return c


def scrap(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = [(OX + math.cos(a + b) * r, OY + math.sin(a + b) * r) for b, r in ((0, 9), (1.3, 5), (2.6, 7), (3.9, 6), (5.2, 4))]
    c.poly(p, IRON)
    c.poly(p[:3], RED if i % 2 else STEEL)
    c.ink(INK)
    return c


def main():
    clips = {}
    for name, maker, n in (('rail', rail, 6), ('cannon', cannon, 13), ('shell', shell, 3), ('muzzle', muzzle, 4)):
        for a in ANGLES:
            clips[f'{name}-{a}'] = [(maker, a, i) for i in range(n)]
    for name, maker, n in (('blast', blast, 9), ('smoke', smoke, 5), ('scrap', scrap, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('rail-cannon', clips)


if __name__ == '__main__':
    main()
