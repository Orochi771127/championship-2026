"""Bakes the balloon of the puffer fish's special (UL25, move 528) into the pixel part pack `puffer-balloon`.

    python scripts/vfx/specials/bake_puffer_balloon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ball              a puffer fish as big as a cart, looks left, its belly at the pivot: a little one (1), swells (3), full (3),
                    flat on the floor (2), empty and wobbling (3); 12
  splash            a crown of ink and water round the pivot (6)
  burst             blue and ink, hollow after two pictures (7)
  blot              the ink on the floor (3)
  drop, bubble      drops of ink and water (4) and bubbles (4)
"""
import math

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, NIGHT, NAVY, BLUE, SKY, FOAM = rgb('0d1230', '1a1f56', '1f3f9e', '2f86e8', '86dcff', 'ecfbff')
CREAM, SAND, PINK = rgb('fff4dc', 'e6c9a0', 'ff9ab0')
BRONZE, GOLD, SUN = rgb('946214', 'eeb236', 'ffe48a')
WHITE = rgb('ffffff')[0]


def ball(i):
    c = Canvas()
    w, h = ((26, 22), (44, 40), (62, 58), (76, 72), (80, 76), (82, 74), (79, 78), (98, 52), (90, 62), (64, 44), (50, 34), (36, 24))[i]
    cx, cy = OX, OY - h
    limp = i > 8
    spikes = 5 + (i > 0) * 4 + (i > 2) * 3
    long = 0 if limp else min(20, w * 0.3)
    for k in range(spikes * 2):  # spikes all round
        a = k * math.pi / spikes + 0.12
        x, y = cx + math.cos(a) * w * 0.94, cy + math.sin(a) * h * 0.94
        tip = (cx + math.cos(a) * (w + long), cy + math.sin(a) * (h + long))
        if tip[1] > OY + 6:
            tip = (tip[0], OY + 6)
        b = a + math.pi / 2
        if long:
            c.poly([(x + math.cos(b) * 6, y + math.sin(b) * 6), tip, (x - math.cos(b) * 6, y - math.sin(b) * 6)], BLUE if math.sin(a) < 0.2 else SAND)
            c.poly([(x + math.cos(b) * 5, y + math.sin(b) * 5), tip, (x, y)], SKY if math.sin(a) < 0.2 else CREAM)
    # tail fin and side fin
    s = w / 80
    flap = (0, 5, -5)[i % 3]
    c.poly([(cx + w - 6, cy - 4), (cx + w + 34 * s, cy - 30 * s + flap), (cx + w + 24 * s, cy), (cx + w + 34 * s, cy + 28 * s + flap)], GOLD)
    c.poly([(cx + w - 6, cy - 3), (cx + w + 29 * s, cy - 23 * s + flap), (cx + w + 20 * s, cy), (cx + w + 29 * s, cy + 21 * s + flap)], SKY)
    q = np.hypot((XX - cx) / w, (YY - cy) / h)
    c.put(q <= 1, BLUE)
    c.put((q <= 1) & (np.hypot((XX - cx + w * 0.18) / w, (YY - cy + h * 0.22) / h) > 0.94), NAVY)
    belly = (q <= 1) & (YY - cy > h * (-0.04 + 0.2 * np.sin((XX - cx) / w * 1.6 + 0.4)))
    c.put(belly, CREAM)
    c.put(belly & (np.hypot((XX - cx + w * 0.16) / w, (YY - cy + h * 0.2) / h) > 0.98), SAND)
    c.put((q <= 1) & (np.hypot((XX - cx + w * 0.42) / (w * 0.34), (YY - cy + h * 0.62) / (h * 0.16)) <= 1), SKY)
    for k in range(5):  # spots on the back, small spikes on the belly
        x, y = cx + w * (0.02 + 0.18 * k), cy - h * (0.62 - 0.03 * k * k)
        c.dot(x, y, 8, lambda X, Y: np.hypot(X - x, Y - y) <= 4.4 * s, NAVY)
    if not limp:
        for k in range(6):
            x, y = cx - w * 0.5 + k * w * 0.21, cy + h * (0.42 + 0.17 * (k % 2))
            c.poly([(x - 4 * s, y - 3 * s), (x + 4 * s, y - 3 * s), (x, y + 7 * s)], SAND)
    # face
    ex, ey, r = cx - w * 0.5, cy - h * 0.16, 15 * s
    disc(c, ex, ey, r, ((1, INK), (0.86, WHITE), (0.62, NAVY), (0.4, INK)))
    if limp:
        c.dot(ex, ey, r + 1, lambda X, Y: Y < ey + 1, NAVY)
    else:
        c.dot(ex - r * 0.3, ey - r * 0.3, 5, lambda X, Y: np.hypot(X - ex + r * 0.3, Y - ey + r * 0.3) <= r * 0.24, WHITE)
    near_line(c, ex - r, ey - r * 1.1, ex + r, ey - r * (0.7 if limp else 1.6), 3.2 * s, INK)
    mx, my = cx - w * 0.86, cy + h * 0.14
    disc(c, mx, my, 11 * s, ((1, INK), (0.8, PINK), (0.46, INK)))
    c.dot(cx - w * 0.36, cy + h * 0.16, 10, lambda X, Y: np.hypot((X - cx + w * 0.36) / 1.6, Y - cy - h * 0.16) <= 4.4 * s, PINK)
    # golden antlers
    ax, ay = cx - w * 0.3, cy - h * 0.93
    for side in (-1, 1):
        x0 = ax + side * 9 * s
        pts = [(x0, ay + 4), (x0 + side * 9 * s, ay - 16 * s), (x0 + side * 5 * s, ay - 34 * s)]
        for width, tone in ((8, INK), (5, GOLD), (2, SUN)):
            for u, v in ((0, 1), (1, 2)):
                near_line(c, *pts[u], *pts[v], width * s, tone)
            near_line(c, *pts[1], pts[1][0] + side * 14 * s, pts[1][1] - 9 * s, width * s * 0.9, tone)
    if i in (1, 2, 3):
        for k in (-1, 1):
            near_line(c, cx - w - 26, cy + k * 12, cx - w - 8, cy + h * 0.14 + k * 4, 2, FOAM)
    c.ink(INK)
    return c


def splash(i):
    c = Canvas()
    r, high = (34, 58, 80, 96, 108, 116)[i], (40, 66, 72, 56, 32, 12)[i]
    for back in (True, False):
        for k in range(13):
            a = (k + 0.5) / 13 * math.pi + (math.pi if back else 0)
            x, y = OX + math.cos(a) * r, OY + math.sin(a) * r * 0.32
            tongue(c, x, y, -math.pi / 2 + math.cos(a) * 0.55, high * (0.7 + 0.3 * ((k * 5) % 3) / 2), 11 - i, 6 * math.cos(a), (NIGHT, NAVY if k % 3 else BLUE, SKY if k % 3 else FOAM))
    q = np.hypot((XX - OX) / r, (YY - OY) / (r * 0.32))
    c.put(np.abs(q - 1) < 0.1, NAVY)
    c.put(np.abs(q - 1) < 0.04, SKY)
    if i > 3:
        c.on &= np.sin(XX * 0.5 + YY * 0.33 + i) + np.sin(YY * 0.6 - XX * 0.21) > -1.5 + 0.8 * (i - 3)
    return c


def burst(i):
    c = Canvas()
    r1 = (44, 66, 78, 87, 94, 99, 102)[i]
    thick = (44, 66, 26, 17, 10, 6, 3)[i]
    for k in range(14):
        if i > 3 and k % 3 == i % 3:
            continue
        a = k * math.tau / 14 + 0.16
        tongue(c, OX + math.cos(a) * (r1 - 8), OY + math.sin(a) * (r1 - 8), a, (26, 42, 38, 30, 21, 13, 7)[i] * (1 if k % 2 else 0.6), (13, 16, 12, 9, 7, 5, 3)[i], 0, (NIGHT, NAVY, SKY) if k % 2 else (NAVY, BLUE, FOAM))
    r, a = np.hypot(XX - OX, YY - OY), np.arctan2(YY - OY, XX - OX)
    edge = r1 + 3 * np.sin(a * 9 + i)
    on = (r <= edge) & (r > edge - thick)
    if i > 3:
        on &= np.sin(a * 7 + i) > -0.9 + 0.4 * (i - 3)
    for share, tone in ((1, NIGHT), (0.72, NAVY), (0.46, BLUE), (0.24, FOAM)):
        c.put(on & (r > edge - thick * share), tone)
    if i < 2:
        c.put(r <= r1 * 0.76, SKY)
        c.put(r <= r1 * 0.56, FOAM)
    return c


def blot(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / 0.36
    r, a = np.hypot(x, y), np.arctan2(y, x)
    edge = (54, 84, 92)[i] * (1 + 0.1 * np.sin(a * 5 + 1) + 0.07 * np.sin(a * 9))
    c.put(r < edge, NIGHT)
    c.put(r < edge * 0.86, NAVY)
    c.put((r < edge * 0.86) & (np.hypot(x + 14, y + 26) < edge * 0.5), BLUE)
    c.put(np.hypot(x + 24, (y + 40)) < edge * 0.16, SKY)
    return c


def drop(i):
    c, r = Canvas(), (7, 5.4, 4, 2.6)[i]
    c.put(np.hypot(XX - OX, YY - OY) <= r, NIGHT if i % 2 == 0 else NAVY)
    c.poly([(OX - r * 0.8, OY - r * 0.4), (OX, OY - r * 2.2), (OX + r * 0.8, OY - r * 0.4)], NIGHT if i % 2 == 0 else NAVY)
    c.put(np.hypot(XX - OX + r * 0.3, YY - OY + r * 0.2) <= r * 0.42, SKY)
    return c


def bubble(i):
    c, r = Canvas(), (4, 7, 9, 11)[i]
    d = np.hypot(XX - OX, YY - OY)
    c.put(np.abs(d - r) < 1.2, SKY)
    if i == 3:
        c.on &= np.sin(np.arctan2(YY - OY, XX - OX) * 5) > 0
    c.put(np.hypot(XX - OX + r * 0.4, YY - OY + r * 0.4) < r * 0.24, FOAM)
    return c


def main():
    counts = {'ball': (ball, 12), 'splash': (splash, 6), 'burst': (burst, 7), 'blot': (blot, 3), 'drop': (drop, 4), 'bubble': (bubble, 4)}
    bake('puffer-balloon', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
