"""Bakes the claw that holds the sun, for the black dragon's special (UL06, move 484), into the pixel part pack `sun-grip`.

    python scripts/vfx/specials/bake_sun_grip.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  grip              a dragon's claw as big as a house, points down: opens (3), closes on a small sun (2), the sun grows in it
                    (3), burns (2), is pressed (2), all of it goes to pieces (5); 17
  corona            the crown of fire round the sun (4)
  burst             the sun lets go: solid for two pictures, hollow after them (7)
  scorch            the floor under it: glows (3), burns in the shape of a sun (2), cools (4); 9
  flare, scale      tongues of fire (6) and black scales with a golden edge (4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, COAL, IRON, STEEL = rgb('120a10', '261a22', '46313b', '74505a')
WINE, RED, FIRE, SUN, PALE = rgb('7c1118', 'd92a1c', 'ff7a1a', 'ffc638', 'fff4b8')
BRONZE, GOLD, LIGHT = rgb('8a5112', 'e2a02a', 'ffe07a')


def ball(c, x, y, r, turn=0.0):
    X, Y = XX - x, YY - y
    d, a = np.hypot(X, Y), np.arctan2(Y, X)
    for share, tone in ((1, RED), (0.93, FIRE), (0.8, SUN)):
        c.put(d <= r * share, tone)
    swirl = np.sin(a * 3 + d * 0.16 + turn) + 0.5 * np.sin(a * 5 - d * 0.1 - turn * 2)
    c.put((d <= r * 0.88) & (swirl > 0.86), FIRE)
    c.put((d <= r * 0.7) & (swirl < -0.5), PALE)
    c.put(np.hypot(X + r * 0.24, Y + r * 0.28) <= r * 0.24, PALE)


def finger(c, points, w, long):
    """Scaled finger through `points`, the claw at its end is `long`."""
    for grow, tone in ((2.4, INK), (0, COAL)):
        for k in range(len(points) - 1):
            near_line(c, *points[k], *points[k + 1], w * (1 - 0.12 * k) + grow, tone)
    for k in range(len(points) - 1):
        (x0, y0), (x1, y1) = points[k], points[k + 1]
        near_line(c, x0 - w * 0.3, y0 - w * 0.2, x1 - w * 0.3, y1 - w * 0.2, w * 0.42 * (1 - 0.12 * k), IRON)
        for q in (0.3, 0.7):  # a golden plate over each bone
            x, y = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q
            c.dot(x, y, w + 3, lambda X, Y: (np.hypot(X - x, Y - y) <= w * 0.62) & (Y < y - w * 0.1), BRONZE if q > 0.5 else WINE)
    for (x, y) in points[1:-1]:
        c.dot(x, y, w + 3, lambda X, Y: np.hypot(X - x, Y - y) <= w * 0.72, BRONZE)
        c.dot(x, y, w + 3, lambda X, Y: np.hypot(X - x + 1, Y - y + 1.5) <= w * 0.52, GOLD)
        c.dot(x, y, w + 3, lambda X, Y: np.hypot(X - x + 2, Y - y + 3) <= w * 0.24, LIGHT)
    (x0, y0), (x1, y1) = points[-2], points[-1]
    d = math.hypot(x1 - x0, y1 - y0) or 1
    ux, uy = (x1 - x0) / d, (y1 - y0) / d
    s = 1 if ux < 0 else -1
    tip = (x1 + ux * long + s * uy * long * 0.24, y1 + uy * long - s * ux * long * 0.24)
    c.poly([(x1 - uy * w * 0.95, y1 + ux * w * 0.95), (x1 + uy * w * 0.95, y1 - ux * w * 0.95), tip], BRONZE)
    c.poly([(x1 - uy * w * 0.7, y1 + ux * w * 0.7), (x1 + uy * w * 0.7, y1 - ux * w * 0.7), tip], GOLD)
    c.poly([(x1 - w * 0.62, y1 - 1), (x1 - w * 0.1, y1 - 2), tip], LIGHT)


def grip(i):
    """The pivot is the middle of the sun."""
    c = Canvas()
    open_ = (0.5, 1, 1.2, 0.55, 0.32, 0.5, 0.76, 1, 1, 1, 0.8, 0.62, 0.8, 0.8, 0.8, 0.8, 0.8)[i]
    r = (0, 0, 0, 20, 24, 34, 46, 56, 57, 56, 50, 44, 50, 50, 50, 50, 50)[i]
    top = OY - 84
    out = 34 + 40 * open_
    # The wrist: a golden cuff, and fire where the arm would begin.
    for k in range(7):
        u = (k - 3) / 3
        tongue(c, OX + u * 30, top - 24, -math.pi / 2 + u * 0.5, 44 + 9 * ((k * 3 + i) % 4) - 12 * abs(u), 11, 8 * math.sin(i + k), (RED, FIRE, SUN))
    for s in (-1, 1):  # the two fingers behind the sun
        finger(c, [(OX + s * 14, top), (OX + s * out * 0.62, top + 34), (OX + s * out * 0.56, top + 70)], 10, 26)
    if r:
        ball(c, OX, OY, r, i * 0.7)
    c.put(np.hypot((XX - OX) / 1.25, YY - top + 2) <= 31, INK)
    c.put(np.hypot((XX - OX) / 1.25, YY - top + 2) <= 29, COAL)
    c.put(np.hypot((XX - OX + 8) / 1.4, YY - top + 9) <= 17, IRON)
    for k in range(-2, 3):  # plates on the back of the hand
        x, y = OX + k * 14, top + 5 - abs(k) * 3
        c.poly([(x - 8, y - 12), (x + 8, y - 12), (x + 5, y + 6), (x, y + 11), (x - 5, y + 6)], BRONZE)
        c.poly([(x - 6, y - 11), (x + 5, y - 11), (x + 3, y + 4), (x, y + 8), (x - 3, y + 4)], GOLD if k % 2 else WINE)
        c.poly([(x - 5, y - 11), (x, y - 11), (x - 2, y + 2)], LIGHT if k % 2 else RED)
    c.poly([(OX - 40, top - 36), (OX + 40, top - 36), (OX + 36, top - 16), (OX - 36, top - 16)], BRONZE)
    c.poly([(OX - 38, top - 34), (OX + 36, top - 34), (OX + 33, top - 21), (OX - 35, top - 21)], GOLD)
    c.poly([(OX - 38, top - 34), (OX + 20, top - 34), (OX + 18, top - 30), (OX - 37, top - 30)], LIGHT)
    for k in (-1, 0, 1):
        x = OX + k * 22
        c.dot(x, top - 26, 7, lambda X, Y: np.abs(X - x) + np.abs(Y - top + 26) <= 6, RED)
    for s in (-1, 1):  # the two outer fingers in front of it, and the thumb
        finger(c, [(OX + s * 30, top + 2), (OX + s * out * 1.12, top + 40), (OX + s * out * 0.98, top + 92)], 12, 34)
    finger(c, [(OX, top + 8), (OX + 3, top + 30), (OX + 1, top + 30 + 26 * open_)], 11, 24)
    if i > 11:
        c.on &= shards((i - 11) * 0.19, 26, 4)
    c.ink(INK)
    return c


def corona(i):
    c = Canvas()
    for k in range(18):
        a = k / 18 * math.tau + 0.12 * math.sin(i * 1.6 + k)
        long = 27 + 13 * math.sin(i * math.pi / 2 + k * 2.3)
        tongue(c, OX + math.cos(a) * 58, OY + math.sin(a) * 58, a, long, 8, 9 * (1 if k % 2 else -1), (RED, FIRE, SUN))
    c.on &= np.hypot(XX - OX, YY - OY) > 58
    return c


def burst(i):
    c = Canvas()
    r1 = (46, 68, 78, 87, 94, 99, 102)[i]
    thick = (46, 68, 26, 17, 11, 6, 3)[i]
    n = 20
    for k in range(n):
        if i > 3 and k % 3 == i % 3:
            continue
        a = k / n * math.tau + 0.1
        tongue(c, OX + math.cos(a) * (r1 - 5), OY + math.sin(a) * (r1 - 5), a, (34, 46, 44, 36, 26, 17, 9)[i] * (1 if k % 2 else 0.62), (12, 13, 11, 9, 7, 5, 3)[i], 9 * (1 if k % 2 else -1), (RED, FIRE, SUN))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    on = (r <= r1) & (r > r1 - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, RED), (0.72, FIRE), (0.44, SUN), (0.2, PALE)):
        c.put(on & (r > r1 - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.74, SUN)
        c.put(r <= r1 * 0.56, PALE)
    return c


def scorch(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / 0.44
    r, a = np.hypot(x, y), np.arctan2(y, x)
    size = (0.4, 0.7, 0.9, 1, 1, 1, 1, 1, 1)[i]
    star = 74 + 26 * np.abs(((a / math.tau * 12) % 1) * 2 - 1)
    on = r <= star * size
    hot = i in (3, 4)
    c.put(on, WINE if i < 3 else INK if i > 4 else RED)
    c.put(on & (r <= star * size - 7), COAL if i > 4 else (FIRE if hot else WINE))
    c.put((np.abs(r - 62 * size) < 4) | (np.abs(r - 30 * size) < 3), SUN if hot else FIRE if i < 6 else RED)
    for k in range(12):
        b = k / 12 * math.tau
        near_line(c, OX + math.cos(b) * 34 * size, OY + math.sin(b) * 34 * size * 0.44, OX + math.cos(b) * 58 * size, OY + math.sin(b) * 58 * size * 0.44, 1.6, PALE if hot else FIRE if i < 6 else WINE)
    if i > 5:
        c.on &= shards((i - 5) * 0.23, 20, 7)
    return c


def flare(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2 + 0.3 * math.sin(i * 1.4), (18, 27, 31, 26, 18, 9)[i], (7, 9, 9, 7, 5, 3)[i], 8 * math.sin(i * 1.4), (RED, FIRE, SUN))
    return c


def scale(i):
    c, a = Canvas(), i * 0.8 + 0.3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-8, -7), p(8, -7), p(6, 5), p(0, 11), p(-6, 5)], GOLD)
    c.poly([p(-6, -6), p(6, -6), p(4, 3), p(0, 7), p(-4, 3)], COAL)
    c.poly([p(-5, -6), p(0, -6), p(-2, 2)], IRON)
    c.ink(INK)
    return c


def main():
    counts = {'grip': (grip, 17), 'corona': (corona, 4), 'burst': (burst, 7), 'scorch': (scorch, 9), 'flare': (flare, 6), 'scale': (scale, 4)}
    bake('sun-grip', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
