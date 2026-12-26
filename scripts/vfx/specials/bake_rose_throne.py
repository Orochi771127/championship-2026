"""Bakes the throne of the rose lady's special (UL39, move 565) into the pixel part pack `rose-throne`.

    python scripts/vfx/specials/bake_rose_throne.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back              the back of the throne behind the foe, of thorny stems, with a crown of seven buds: grows (4), the buds light
                    one by one (8), all open (2), withers (5); the pivot is the floor under the foe
  arms              the two stems that hold the foe, before it: close (4), hold (1), wither (4)
  bloom             a rose seen from the front, opening (6); large, for the blow, hollow after three
  lash              the crack of a whip of thorns across the foe (4)
  moon              a thin crescent over the throne: comes (3), stands (1), goes (3)
  petal-r, -p       a red and a pink petal, rocking (6 each); leaf (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, near_line, rgb, tongue

INK, MOSS, GREEN, LEAF, LIME = rgb('2a1018', '2f5a1c', '5a8a24', '86b030', 'c4dc5c')
WINE, CRIMSON, ROSE, PINK, PALE = rgb('7c1228', 'c01e3c', 'e8405a', 'ff9cb0', 'ffe0e4')
BROWN, STRAW = rgb('5c3a24', 'a0764a')
MOONLIT, WHITE = rgb('ffe9b0', 'fffdf4')


def rose(c, x, y, r, open_=1.0, lit=True, turn=0.0):
    """Petals in three rounds about a curled heart."""
    tones = ((WINE, CRIMSON, ROSE), (CRIMSON, ROSE, PINK), (ROSE, PINK, PALE)) if lit else ((BROWN, WINE, WINE), (WINE, WINE, CRIMSON), (WINE, CRIMSON, CRIMSON))
    for ring, (count, far, size) in enumerate(((6, 0.62, 0.5), (5, 0.38, 0.42), (4, 0.18, 0.32))):
        for k in range(count):
            a = turn + k / count * math.tau + ring * 0.5
            px, py, q = x + math.cos(a) * r * far * open_, y + math.sin(a) * r * far * open_, r * size
            for share, tone, off in ((1.0, INK, 0), (0.9, tones[ring][0], 0), (0.76, tones[ring][1], 0.1), (0.42, tones[ring][2], 0.34)):
                qx, qy = px + math.cos(a) * q * off, py + math.sin(a) * q * off
                c.dot(qx, qy, q + 2, lambda X, Y: np.hypot(X - qx, Y - qy) <= q * share, tone)
    q = r * 0.2
    c.dot(x, y, q + 2, lambda X, Y: np.hypot(X - x, Y - y) <= q, tones[0][0])
    c.dot(x, y, q + 2, lambda X, Y: np.hypot(X - x + q * 0.2, Y - y + q * 0.2) <= q * 0.62, tones[1][1])


def stem(c, points, wide, grown=1.0, dry=False):
    """A stem along a curve, thinner to its tip, thorns on both sides and here and there a leaf."""
    tones = (BROWN, BROWN, STRAW) if dry else (MOSS, GREEN, LEAF)
    n = 34
    curve = []
    for k in range(n + 1):
        t = k / n
        a, b, d, e = points
        s = 1 - t
        curve.append((s ** 3 * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * d[0] + t ** 3 * e[0], s ** 3 * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * d[1] + t ** 3 * e[1]))
    last = max(2, int(n * grown))
    for k in range(3, last, 4):
        (x0, y0), (x1, y1) = curve[k - 1], curve[k]
        a = math.atan2(y1 - y0, x1 - x0) + (1 if k % 8 < 4 else -1) * 1.15
        tongue(c, x1, y1, a, 12 + wide, 3.4, 0, (tones[0], tones[2]))
    for off, share, tone in ((0, 1.0, tones[0]), (-0.7, 0.7, tones[1]), (-1.5, 0.26, tones[2])):
        for k in range(last):
            w = wide * (1 - 0.55 * k / n) * share
            near_line(c, curve[k][0] + off, curve[k][1] + off * 0.5, curve[k + 1][0] + off, curve[k + 1][1] + off * 0.5, w, tone)
    if not dry:
        for k in (9, 17, 26):
            if k < last:
                x, y = curve[k]
                tongue(c, x, y, -math.pi / 2 + (1 if k % 2 else -1) * 1.1, 24, 7, 4, (MOSS, LEAF, LIME))
    return curve[last]


CROWN = [(-88, 104), (-66, 146), (-36, 174), (0, 186), (36, 174), (66, 146), (88, 104)]  # from the floor up


def back(i):
    c = Canvas()
    grown = (0.3, 0.6, 0.86, 1)[i] if i < 4 else 1
    dry = i > 13
    gone = max(0, i - 14) / 4.8
    rng = random.Random(3)
    for s in (-1, 1):
        for x0, bow, x1, y1, w in ((86, 118, 10, 178, 8), (62, 104, 44, 168, 7), (40, 20, 78, 122, 6), (18, 60, -18, 164, 5.4)):
            stem(c, [(OX + s * x0, OY + 2), (OX + s * bow, OY - 60), (OX + s * (bow * 0.9), OY - y1 * 0.8), (OX + s * x1, OY - y1)], w, grown, dry)
    if i > 1:
        for k, (x, up) in enumerate(CROWN):
            order = (3, 2, 4, 1, 5, 0, 6).index(k)
            lit = i >= 4 + order
            size = 26 if k == 3 else 21 if k in (2, 4) else 18
            size *= (0.6, 0.8)[i - 2] if i < 4 else 1 if not i in (12, 13) else 1.14
            if dry and rng.random() < gone * 0.7:
                continue
            for a in (-2.6, -0.5):
                tongue(c, OX + x, OY - up + 4, a, size * 1.35, 7, 3, (BROWN, STRAW) if dry else (MOSS, LEAF, LIME))
            rose(c, OX + x, OY - up, size * (0.72 if not lit else 1), 1 if lit else 0.5, lit and not dry, k * 0.4)
    c.ink(INK)
    if gone:
        c.on &= shards(gone, 20, 9)
        c.ink(INK)
    if not c.on.any():
        c.dot(OX, OY - 4, 4, lambda X, Y: np.hypot(X - OX, Y - OY + 4) < 3, BROWN)
    return c


def arms(i):
    c = Canvas()
    shut = (0.35, 0.65, 0.9, 1, 1)[i] if i < 5 else 1
    dry, gone = i > 4, max(0, i - 5) / 3.4
    for s in (-1, 1):
        end = stem(c, [(OX + s * 74, OY + 12), (OX + s * 108, OY - 34), (OX + s * 70, OY - 66), (OX + s * 6, OY - 40)], 7, shut, dry)
        stem(c, [(OX + s * 56, OY + 16), (OX + s * 92, OY + 2), (OX + s * 60, OY - 22), (OX - s * 2, OY - 10)], 6, shut, dry)
        if i > 2 and not dry:
            rose(c, end[0] + s * 8, end[1], 13, 1, True, s)
    c.ink(INK)
    if gone:
        c.on &= shards(gone, 18, 4)
        c.ink(INK)
    if not c.on.any():
        c.dot(OX, OY, 4, lambda X, Y: np.hypot(X - OX, Y - OY) < 3, BROWN)
    return c


def bloom(i):
    c = Canvas()
    t = i / 5
    if i < 3:
        rose(c, OX, OY, (46, 74, 96)[i], (0.6, 0.85, 1)[i], True, i * 0.12)
    else:
        far = (58, 84, 108)[i - 3]
        for ring, count, tones in ((1, 12, (WINE, CRIMSON, ROSE)), (0.6, 9, (CRIMSON, ROSE, PINK))):
            for k in range(count):  # single petals, each turned a little as it flies
                a = k / count * math.tau + ring
                long, wide = (62, 48, 27)[i - 3] * (0.62 + 0.38 * ring), (19, 14, 8)[i - 3] * (0.7 + 0.3 * ring)
                tongue(c, OX + math.cos(a) * far * ring, OY + math.sin(a) * far * ring, a + (i - 3) * (0.2 + 0.55 * math.sin(k * 2.3 + ring * 5)), long, wide, 9 * (-1) ** k, tones)
    c.ink(INK)
    return c


def lash(i):
    c = Canvas()
    span = ((-1, 0.1), (-1, 1), (-0.5, 1), (0.3, 1))[i]
    pts = [(OX + 118 * u, OY - 50 * u + 34 * math.sin(u * 2.4) - 10) for u in np.linspace(span[0], span[1], 26)]
    n = len(pts) - 1
    for off, share, tone in ((0, 1, MOSS), (-0.8, 0.7, LEAF), (-1.6, 0.34, WHITE)):
        for k in range(n):
            w = (8.4, 8.4, 6, 3.4)[i] * math.sin(math.pi * min(1, 0.12 + 0.86 * k / n)) * share
            near_line(c, pts[k][0], pts[k][1] + off, pts[k + 1][0], pts[k + 1][1] + off, max(0.6, w), tone)
    for k in range(2, n, 3):
        tongue(c, *pts[k], -math.pi / 2 + (0.5 if k % 2 else math.pi - 0.5), 15, 3.6, 0, (MOSS, LIME))
    c.ink(INK)
    return c


def moon(i):
    c = Canvas()
    k = (0.4, 0.75, 0.95, 1, 0.8, 0.5, 0.25)[i]
    d, e = np.hypot(XX - OX, YY - OY), np.hypot(XX - OX - 17, YY - OY + 8)
    c.put((d < 40) & (e > 37), STRAW)
    c.put((d < 38) & (e > 38.4), MOONLIT)
    c.put((d < 38) & (e > 38.4) & (np.hypot(XX - OX - 5, YY - OY + 3) > 36), WHITE)
    a = np.degrees(np.arctan2(YY - OY - 0, XX - OX))
    c.on &= np.abs((a - 155 + 180) % 360 - 180) < 125 * k
    c.ink(INK)
    return c


def petal(kind, i):
    c = Canvas()
    a = math.radians((20, 0, -22, -36, -18, 6)[i])
    tongue(c, OX - math.cos(a) * 9, OY - math.sin(a) * 9, a, 19, (7.4, 8, 6.4, 3.8, 6.4, 7.6)[i], (4, 0, -4, -6, -3, 1)[i], ((WINE, CRIMSON, ROSE), (CRIMSON, PINK, PALE), (MOSS, LEAF, LIME))[kind])
    c.ink(INK)
    return c


def main():
    counts = {'back': (back, 19), 'arms': (arms, 9), 'bloom': (bloom, 6), 'lash': (lash, 4), 'moon': (moon, 7)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('rose-throne', {**clips, 'petal-r': [(petal, 0, i) for i in range(6)], 'petal-p': [(petal, 1, i) for i in range(6)], 'leaf': [(petal, 2, i) for i in range(4)]})


if __name__ == '__main__':
    main()
