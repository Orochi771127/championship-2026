"""Bakes the howl of the blood wolf's special (AW50, move 451) into the pixel part pack `blood-moon`.

    python scripts/vfx/specials/bake_blood_moon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  moon              the red moon that rises at its back (4), full (1), beats at each howl (2), burns out from one side (5)
  cloud             a dark bar of cloud across the moon (2)
  howl-<angle>      a crescent of the howl on its way, for every 15 degrees (3)
  head-<angle>      the wolf's head the howls grow into, for every 15 degrees between 60 up and 60 down: rushing, jaws wide
                    (2) and shut (1)
  bite              the teeth that are left when it has shut on the foe: closed (1), springing apart (5), hollow
  drop              red sparks (4)
"""
import math
import random

import numpy as np

from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, rgb, seen_length, tongue

INK, NIGHT, WINE, BLOOD, RED = rgb('17101a', '33202e', '6a1024', 'a8182e', 'dd2a36')
CORAL, ROSE, BONE, WHITE = rgb('ff5a4a', 'ff9a7e', 'f1dcc0', 'fff6ea')
R = 88


def moon(i):
    c = Canvas()
    size = (0.34, 0.62, 0.88, 1, 1, 1.05, 1.02, 1, 1, 1, 1, 1)[i]
    r = R * size
    d = np.hypot(XX - OX, YY - OY)
    rng = random.Random(6)
    if i in (5, 6):
        for k in range(20):
            a = k * math.tau / 20
            tongue(c, OX + math.cos(a) * (r - 3), OY + math.sin(a) * (r - 3), a, (20, 13)[i - 5] * rng.uniform(0.7, 1.3), 7, 0, (RED, CORAL))
    body = d < r
    c.put(body, WINE)
    c.put(np.hypot(XX - OX + r * 0.05, YY - OY + r * 0.06) < r * 0.93, BLOOD)
    c.put(np.hypot(XX - OX + r * 0.13, YY - OY + r * 0.15) < r * 0.8, RED)
    c.put(np.hypot(XX - OX + r * 0.27, YY - OY + r * 0.3) < r * 0.5, CORAL)
    c.put(np.hypot(XX - OX + r * 0.36, YY - OY + r * 0.4) < r * 0.24, ROSE)
    for x, y, q in ((0.3, -0.28, 0.17), (-0.24, 0.3, 0.2), (0.36, 0.36, 0.12), (-0.52, -0.06, 0.1), (0.02, 0.02, 0.1), (0.62, 0.04, 0.09), (0.05, 0.66, 0.11)):
        e = np.hypot(XX - OX - x * r, YY - OY - y * r)
        c.put(body & (e < q * r), WINE)
        c.put(body & (e < q * r) & (np.hypot(XX - OX - x * r - 2.4, YY - OY - y * r - 2.4) < q * r * 0.86), BLOOD)
    if i > 6:  # the shadow eats it
        k = (i - 6) / 5.5
        c.on &= np.hypot(XX - OX - r * 2.3 * (1 - k) - 6, YY - OY - r * 0.7 * (1 - k)) > r * 1.06
    if not c.on.any():
        c.dot(OX - R * 0.8, OY, 4, lambda X, Y: np.hypot(X - OX + R * 0.8, Y - OY) < 3, RED)
    c.ink(INK)
    return c


def cloud(i):
    c = Canvas()
    y = YY - OY + 3 * np.sin(XX * 0.05 + i)
    for y0, w, h, tone in ((0, 98, 7, NIGHT), (-7, 56, 6, NIGHT), (6, 62, 5, INK), (-2, 80, 2.4, WINE)):
        x0 = 14 * (1 if y0 < 0 else -1) + i * 5
        c.put(np.abs((XX - OX - x0) / w) ** 2.4 + np.abs((y - y0) / h) ** 2 < 1, tone)
    return c


def howl(angle, i):
    c, a, seen = Canvas(), math.radians(angle), seen_length(angle)
    x = ((XX - OX) * math.cos(a) + (YY - OY) * math.sin(a)) / seen
    y = -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    half = 54
    k = np.sqrt(np.clip(1 - (y / half) ** 2, 0, 1))
    bow = -34 * (y / half) ** 2
    # Torn at the back like fur, smooth at the front.
    torn = 9 * np.abs(((y + i * 5) / 9) % 2 - 1)
    for w, tone in ((1, WINE), (0.72, RED), (0.44, CORAL), (0.2, WHITE)):
        c.put((np.abs(y) < half) & (x - bow < 9 * k * w) & (x - bow > -(17 + torn) * k * w), tone)
    c.ink(INK)
    return c


UPPER = [(-64, -8), (-52, -34), (-46, -62), (-30, -42), (-14, -64), (-6, -38), (14, -30), (46, -26), (70, -16), (76, -5), (68, 0), (30, -2), (4, 6), (-26, 8), (-58, 10)]
LOWER = [(-54, 4), (-22, 2), (8, 6), (34, 8), (56, 10), (60, 17), (46, 24), (14, 26), (-14, 24), (-40, 20)]


def head(angle, i):
    """Seen from its side, looking to the right; the pivot is the middle of the mouth."""
    c, a = Canvas(), math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)
    gape = (0.42, 0.5, 0.0)[i]
    size = 1.12

    def at(points, turn=0.0):
        out = []
        for x, y in points:
            dx, dy = x + 40, y  # the jaws turn about their joint
            x, y = -40 + dx * math.cos(turn) - dy * math.sin(turn), dx * math.sin(turn) + dy * math.cos(turn)
            out.append((OX + size * (x * ca - y * sa), OY + size * (x * sa + y * ca)))
        return out

    rng = random.Random(i + 3)
    for n in range(15):  # the mane is the howl itself, streaming back
        t = n / 14
        (x, y), = at([(-44 - 6 * math.sin(t * math.pi), -46 + 78 * t)])
        tongue(c, x, y, a + math.pi + (0.5 - t) * 0.8, (58 + 34 * rng.random()) * (0.75 + 0.5 * math.sin(t * math.pi)), 11, rng.uniform(-8, 8), (WINE, BLOOD, RED) if n % 2 else (NIGHT, WINE, BLOOD))
    if gape:  # the red of the throat
        c.poly(at([(-40, 0), (22, -22), (30, 4), (20, 28)]), INK)
        c.poly(at([(-34, 0), (6, -11), (10, 4), (4, 17)]), BLOOD)
    c.poly(at(LOWER, gape * 0.9), NIGHT)
    c.poly(at([(-46, 10), (-10, 12), (26, 14), (52, 16), (44, 22), (12, 24), (-16, 22)], gape * 0.9), INK)
    c.poly(at([(-40, 5), (0, 6), (54, 11), (52, 14), (0, 11)], gape * 0.9), WINE)
    c.poly(at(UPPER, -gape * 0.55), NIGHT)
    c.poly(at([(-50, -30), (-44, -54), (-33, -38)], -gape * 0.55), RED)
    c.poly(at([(-26, -40), (-15, -57), (-10, -36)], -gape * 0.55), RED)
    c.poly(at([(-56, -6), (-30, -24), (0, -26), (44, -21), (66, -13), (30, -13), (-4, -12), (-28, -4)], -gape * 0.55), BLOOD)
    c.poly(at([(-6, -30), (14, -26), (46, -22), (66, -14), (44, -18), (12, -21)], -gape * 0.55), RED)
    c.poly(at([(64, -16), (76, -11), (74, -4), (66, -6)], -gape * 0.55), INK)
    c.poly(at([(-14, -24), (6, -20), (-2, -14), (-14, -17)], -gape * 0.55), WHITE)  # the eye
    c.poly(at([(-6, -21), (3, -19), (-2, -16)], -gape * 0.55), CORAL)
    for x, long in ((66, 17), (54, 9), (44, 12), (33, 9), (22, 11), (11, 8)):
        c.poly(at([(x - 4.4, -3), (x + 4.4, -4), (x - 1, -4 + long)], -gape * 0.55), WHITE if long > 10 else BONE)
    for x, long in ((56, 16), (46, 9), (36, 10), (26, 8), (16, 9)):
        c.poly(at([(x - 4, 11), (x + 4, 12), (x - 1, 11 - long)], gape * 0.9), WHITE if long > 12 else BONE)
    c.ink(INK)
    return c


def bite(i):
    c = Canvas()
    apart = (0, 10, 20, 32, 42, 50)[i]
    left = (1, 1, 0.92, 0.72, 0.46, 0.22)[i]
    for s in (-1, 1):
        for n in range(9):
            u = (n - 4) / 4
            x = OX + u * 72
            y = OY + s * (apart + 6 - 15 * (1 - u * u)) + s * 26 * (1 - 0.5 * abs(u))
            long = (46 if n % 4 == 0 and n not in (0, 8) else 32 if n % 2 == 0 else 24) * left
            w = 9 * (0.55 + 0.45 * left)
            y0 = y + s * 8 * (1 - left)
            c.poly([(x - w, y0), (x + w, y0), (x - u * 6, y0 - s * long)], ROSE)
            c.poly([(x - w * 0.66, y0), (x + w * 0.3, y0), (x - u * 6, y0 - s * long * 0.86)], WHITE)
            c.poly([(x - w - 1, y0), (x + w + 1, y0), (x + w * 0.4, y0 + s * 7 * left), (x - w * 0.4, y0 + s * 7 * left)], RED)
    c.ink(WINE)
    return c


def drop(i):
    c = Canvas()
    tongue(c, OX, OY + 7, -math.pi / 2 + 0.4 * math.sin(i * 1.7), (18, 15, 11, 7)[i], (5, 4.6, 3.8, 2.6)[i], 3 * math.cos(i * 2), (BLOOD, CORAL, WHITE) if i < 2 else (WINE, RED))
    c.ink(INK)
    return c


def main():
    clips = {'moon': [(moon, i) for i in range(12)], 'cloud': [(cloud, i) for i in range(2)]}
    clips.update({f'howl-{a}': [(howl, a, i) for i in range(3)] for a in ANGLES})
    clips.update({f'head-{a}': [(head, a, i) for i in range(3)] for a in ANGLES if abs(a) <= 60})
    clips.update({'bite': [(bite, i) for i in range(6)], 'drop': [(drop, i) for i in range(4)]})
    bake('blood-moon', clips)


if __name__ == '__main__':
    main()
