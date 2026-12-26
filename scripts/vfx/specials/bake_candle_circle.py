"""Bakes the ring of candles of the candle spirit's special (GR11, move 84) into the pixel part pack `candle-circle`.

    python scripts/vfx/specials/bake_candle_circle.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  seal              the ring of wax and gold on the floor: is poured (3), glows (3), goes out in crumbs (4); 10
  candle, stub      a tall and a short candle with a red bow, foot at the pivot: grows out of the floor (3), unlit (1), burns
                    (4), blown out with a curl of smoke (2), breaks (4); 14 each
  pearl             a pearl of flame (4)
  pillar            the pillar of fire: shoots up (3), twists (4), comes apart (5); 12
  coil              the two ribbons of it that pass before the foe (4 turns, then thin 2)
  puff              the spirit's breath, a curl of air (4)
  burst             the blow: a crown of flames that opens (7)
  drop, ember       wax and sparks (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, BARK, UMBER = rgb('2a1014', '5a3426', '8a4c22')
SHADE, DUSK, CREAM, WAX, WHITE = rgb('9a6a68', 'cfa99c', 'f0d8c8', 'fdf1e4', 'fffdf2')
BRASS, GOLD, SHINE = rgb('a8661a', 'e8a42c', 'ffdc6c')
WINE, RED, ROSE = rgb('7a1c2a', 'c03a40', 'e8685c')
FIRE, ORANGE, AMBER, YOLK = rgb('c83c1c', 'f4741e', 'ffb03a', 'ffe27a')
SMOKE, MIST = rgb('8c7c80', 'c8bcb8')


def seal(i):
    c = Canvas()
    grow, tone = (0.45, 0.8, 1, 1, 1, 1, 1, 1, 1, 1)[i], (0, 0, 0, 1, 2, 1, 0, 0, 0, 0)[i]
    q = np.hypot(XX - OX, (YY - OY) / 0.42) / grow
    a = np.arctan2((YY - OY) / 0.42, XX - OX)
    wave = 3.4 * np.sin(a * 9 + 1)
    for lo, hi, col in ((98, 113, SHADE), (100, 111, CREAM), (103, 107, GOLD if not tone else SHINE)):
        c.put((q > lo + wave) & (q < hi + wave), col)
    # A sun of eight flames inside the ring.
    for k in range(8):
        b = k * math.tau / 8 + math.pi / 8
        d = np.abs((a - b + math.pi) % math.tau - math.pi)
        for wide, r0, r1, col in ((0.24, 40, 96, BRASS), (0.16, 46, 88, (GOLD, AMBER, YOLK)[tone])):
            c.put((q > r0) & (q < r1) & (d < wide * np.sin(np.clip((q - r0) / (r1 - r0), 0, 1) * math.pi) ** 0.8), col)
    c.put((q > 27) & (q < 34), BRASS)
    c.put((q > 28.5) & (q < 32), (GOLD, SHINE, WHITE)[tone])
    if i > 5:
        c.on &= shards((i - 5) * 0.21, 20, 3)
    c.ink(INK)
    return c


def blaze(c, x, y, s, i):
    """The flame on a wick, with the hook at its top that the spirit's own flame has."""
    sway = (-5, 2, 6, -1)[i % 4]
    tongue(c, x - 5 * s, y + 3, -math.pi / 2 - 0.42, 26 * s, 8 * s, 6, (FIRE, ORANGE))
    tongue(c, x + 6 * s, y + 3, -math.pi / 2 + 0.5, (28, 24, 21, 25)[i % 4] * s, 8 * s, -7, (FIRE, ORANGE))
    tongue(c, x, y + 6, -math.pi / 2 + sway * 0.012, (52, 56, 50, 54)[i % 4] * s, 15 * s, sway * 1.6 + 6, (FIRE, ORANGE, AMBER))
    tongue(c, x, y + 5, -math.pi / 2, 30 * s, 8.5 * s, sway * 0.6, (YOLK, WHITE))


def stick(i, tall, half, seed):
    c, rng = Canvas(), random.Random(seed)
    up = (0.34, 0.72, 1.06)[i] if i < 3 else 1
    top = OY - tall * up
    # The brass dish it stands in.
    for w, h, dy, tone in ((half + 15, 9, 0, BRASS), (half + 13, 7, -1.5, GOLD), (half + 7, 4, -3, BRASS)):
        c.dot(OX, OY + dy, w + 2, lambda X, Y: np.hypot((X - OX) / w, (Y - OY - dy) / h) <= 1, tone)
    c.poly([(OX - half - 9, OY - 4), (OX - half + 2, OY - 7), (OX - half + 4, OY - 5), (OX - half - 7, OY - 1)], SHINE)
    # The body, light from the left; its foot is round.
    for a, b, tone in ((-1, 1, SHADE), (-1, 0.62, DUSK), (-0.92, 0.26, CREAM), (-0.72, -0.14, WAX), (-0.6, -0.4, WHITE)):
        x = (XX - OX) / half
        c.put((x >= a) & (x <= b) & (YY > top) & (YY < OY - 2 + 5 * np.sqrt(np.clip(1 - x * x, 0, 1))), tone)
    # Wax that ran down in tongues from the brim.
    n = 7
    for k in range(n):
        u = (k / (n - 1) - 0.5) * 2
        long = (10 + rng.random() * tall * 0.34) * up
        x, w = OX + u * (half - 1), 5.2
        for dx, dw, tone in ((0, 0, SHADE), (-0.8, -1.4, CREAM if u > 0.3 else WAX)):
            near_line(c, x + dx, top + 2, x + dx, top + long, w + dw, tone)
    for w, h, dy, tone in ((half + 5, 8, 0, SHADE), (half + 4, 6.6, -1, WAX), (half - 2, 4.6, -0.5, CREAM), (half - 7, 2.8, 0, (AMBER if 4 <= i < 8 else DUSK))):
        c.dot(OX, top + dy, w + 2, lambda X, Y: np.hypot((X - OX) / w, (Y - top - dy) / h) <= 1, tone)
    near_line(c, OX, top, OX + 1, top - 9, 2.2, BARK)
    near_line(c, OX + 1, top - 8, OX + 3, top - 11, 1.8, INK if i < 8 else ORANGE)
    # A red bow with a gold clasp, like its cape.
    if i > 1:
        y = OY - tall * 0.36
        c.put((np.abs(XX - OX) <= half + 1) & (np.abs(YY - y - 3 * np.sqrt(np.clip(1 - ((XX - OX) / (half + 1)) ** 2, 0, 1))) < 5), WINE)
        c.put((XX - OX >= -half) & (XX - OX <= half * 0.4) & (np.abs(YY - y - 3 * np.sqrt(np.clip(1 - ((XX - OX) / (half + 1)) ** 2, 0, 1)) + 1) < 3), RED)
        for s in (-1, 1):
            c.poly([(OX, y + 3), (OX + s * 17, y - 8), (OX + s * 20, y + 4), (OX + s * 15, y + 12)], WINE)
            c.poly([(OX + s * 2, y + 2), (OX + s * 15, y - 5), (OX + s * 17, y + 4)], ROSE if s < 0 else RED)
            c.poly([(OX, y + 4), (OX + s * 13, y + 25), (OX + s * 5, y + 22), (OX + s * 2, y + 27)], RED if s < 0 else WINE)
        disc(c, OX, y + 3, 6, ((1, BRASS), (0.76, GOLD), (0.34, SHINE)))
    if 4 <= i < 8:
        blaze(c, OX + 1, top - 7, half / 17, i)
    if i > 9:
        c.on &= shards((i - 9) * 0.22, 17, seed)
    if i in (8, 9):  # blown out: a curl of smoke
        lift, px, py = (0, 9)[i - 8], OX + 2, top - 13
        for k in range(1, 15):
            q = k / 14
            x, y = OX + 2 + 9 * math.sin(q * 7 + i) * q, top - 13 - lift - 34 * q
            if k > 1:
                near_line(c, px, py, x, y, (3.4 - 2.4 * q) * (1 if i == 8 else 0.7), MIST if k % 5 else SMOKE)
            px, py = x, y
    c.ink(INK)
    return c


def candle(i):
    return stick(i, 98, 17, 4)


def stub(i):
    return stick(i, 46, 18, 7)


def pearl(i):
    c = Canvas()
    for k in range(7):  # its mantle of small flames, turning
        a = k * math.tau / 7 + i * 0.22
        tongue(c, OX + math.cos(a) * 7, OY + math.sin(a) * 7, a - 0.5, 15 if (k + i) % 2 else 19, 6, 6, (FIRE, ORANGE))
    disc(c, OX, OY, 13, ((1, ORANGE), (0.84, AMBER)))
    disc(c, OX - 1, OY - 1, 9.6, ((1, YOLK), (0.76, WAX)))
    disc(c, OX - 3.4, OY - 3.6, 3.4, ((1, WHITE),))
    c.dot(OX + 3, OY + 4, 6, lambda X, Y: (np.hypot(X - OX, Y - OY) < 8) & (np.hypot(X - OX + 3, Y - OY + 3) > 9), AMBER)
    c.ink(INK)
    return c


TALL = 206


def pillar(i):
    """Three ropes of flame wound round each other: bright before its glowing heart, torn when it goes out."""
    c, rng = Canvas(), random.Random(6)
    tall, turn, gone = (92, 160, TALL)[min(i, 2)], i * math.pi / 6 * 1.0, max(0, i - 6)
    slim = (0.7, 0.95, 1.1, 1, 1, 1, 1, 1.04, 1.1, 1.18, 1.26, 1.34)[i]
    fat = (0.8, 1, 1.1, 1, 1, 1, 1, 0.8, 0.6, 0.42, 0.28, 0.16)[i]
    reach = lambda q: (33 + 26 * math.exp(-q * 8) + 9 * math.sin(q * 5.2 + 0.6)) * slim * (1 if q < 0.8 else 1 - (q - 0.8) * 2.6)
    axis = lambda q: OX + 7 * math.sin(q * 5 + turn * 3) * (0.2 + q)
    if gone < 2:  # what glows inside
        for share, tone in ((1, FIRE), (0.78, ORANGE), (0.5, AMBER), (0.26, YOLK)):
            for n in range(60):
                q = n / 59 * 0.88
                w = reach(q) * share * (0.94 if gone else 1) * min(1, 0.55 + q * 7)
                near_line(c, axis(q) - w + 5, OY + 7 - q * tall, axis(q) + w - 5, OY + 7 - q * tall, 5, tone)
    # Three great flames at its head, two at its foot.
    if gone < 4:
        for n, (dx, lean, long) in enumerate(((-18, -0.4, 40), (18, 0.42, 36), (0, 0.05, 56))):
            y = OY - tall * 0.8
            tongue(c, axis(0.84) + dx * slim, y, -math.pi / 2 + lean + 0.08 * math.sin(i * 1.9 + n), min(long * (1 + 0.14 * math.sin(i * 2.3 + n * 2)) * (1 - gone * 0.16), y - 8), 14 * fat, 9 * math.sin(n + i * 1.3), (FIRE, ORANGE, YOLK))
        for d in (-1, 1):
            tongue(c, OX + d * 38 * slim, OY + 8, -math.pi / 2 + d * 0.95, 40 * fat + 4, 12 * fat, -d * 12, (FIRE, ORANGE, AMBER))
    rows = []
    for rope in range(3):
        for n in range(64):
            q = n / 63 * 0.9
            a = q * 8.4 + rope * math.tau / 3 - turn * 2
            rows.append((math.sin(a) > 0, rope, n, q, a))
    for front in (False, True):
        for rope in range(3):
            for share, tone in ((1, FIRE), (0.8, ORANGE), (0.52, AMBER), (0.3, YOLK), (0.13, WHITE)) if front else ((1, FIRE), (0.5, ORANGE)) if gone > 1 else ():
                last = None
                for at_front, r0, n, q, a in rows:
                    if r0 != rope:
                        continue
                    torn = min(1, 1.5 + 1.5 * math.sin(n * 0.42 + rope * 2 + i) - gone * 0.3) if gone else 1
                    if at_front != front or torn <= 0:
                        last = None
                        continue
                    p = (axis(q) - math.cos(a) * reach(q), OY + 6 - q * tall + math.sin(a) * reach(q) * 0.24)
                    if last:
                        near_line(c, *last, *p, max(0.7, (17 - 5 * q) * fat * (0.12 + 0.88 * abs(math.sin(a)) ** 0.8) * min(1, 0.3 + q * 9) * torn * share), tone)
                    last = p
            if front:  # flames that peel off where a rope goes round the edge
                for at_front, r0, n, q, a in rows:
                    if r0 == rope and gone < 4 and n % 5 == 2 and abs(math.cos(a)) > 0.86 and 0.06 < q:
                        d = -1 if math.cos(a) > 0 else 1
                        tongue(c, axis(q) + d * (reach(q) - 4), OY + 4 - q * tall, -math.pi / 2 + d * 0.6, 32 * fat + 5, 9 * fat, -d * 9, (FIRE, ORANGE, AMBER))
    c.ink(INK)
    return c


def coil(i):
    c = Canvas()
    turn, w0 = i * math.pi / 2, (6.5, 6.5, 6.5, 6.5, 4, 2.2)[i]
    for tones, r in ((FIRE, 1), (AMBER, 0.66), (WHITE, 0.3)):
        for s in (0, math.pi):
            last = None
            for n in range(70):
                q = n / 69
                a = q * 8.2 - turn + s
                if math.sin(a) < 0.12:  # only what is before the foe
                    last = None
                    continue
                w = w0 * math.sin(a) * r
                p = (OX - math.cos(a) * (58 - 12 * q), OY + 12 - q * 128 + math.sin(a) * 9)
                if last and w > 0.7:
                    near_line(c, *last, *p, w, tones)
                last = p
    c.ink(INK)
    return c


def puff(i):
    c = Canvas()
    r, turn = (15, 20, 24, 25)[i], i * 1.2
    for tone, w in ((SMOKE, 6.4), (MIST, 4.6), (WHITE, 2)):
        last = None
        for n in range(22):
            q = n / 21
            a, d = turn + q * 5.4, r * (1 - 0.8 * q)
            p = (OX + math.cos(a) * d, OY + math.sin(a) * d * 0.8)
            if last:
                near_line(c, *last, *p, max(0.8, w * (0.5 + 0.7 * math.sin(math.pi * (q * 0.8 + 0.1))) * (1, 1, 0.8, 0.5)[i]), tone)
            last = p
    c.ink(BARK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (34, 56, 70, 82, 92, 100, 106)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.2 if i < 2 else 0.58 + 0.06 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.8, a + 0.3, r * rng.uniform(0.6, 0.95) * (1 if i < 5 else 0.55), (16, 16, 13, 11, 9, 6, 4)[i], 14, (FIRE, ORANGE, YOLK) if i < 5 else (WINE, FIRE, ORANGE))
    if i < 2:
        disc(c, OX, OY, r * 0.8, ((1, AMBER), (0.78, YOLK), (0.52, WHITE)), 0.9)
    c.ink(INK)
    return c


def drop(i):
    c, r = Canvas(), (7, 6, 5, 3.4)[i]
    tongue(c, OX, OY + r, -math.pi / 2 + (-0.3, 0, 0.3, 0)[i], r * 3.2, r, 2, (SHADE, CREAM, WHITE))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.4, 4.4, 3.4, 2.3)[i]
    for share, tone in ((1, FIRE), (0.72, AMBER), (0.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'seal': (seal, 10), 'candle': (candle, 14), 'stub': (stub, 14), 'pearl': (pearl, 4), 'pillar': (pillar, 12), 'coil': (coil, 6), 'puff': (puff, 4), 'burst': (burst, 7), 'drop': (drop, 4), 'ember': (ember, 4)}
    bake('candle-circle', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
