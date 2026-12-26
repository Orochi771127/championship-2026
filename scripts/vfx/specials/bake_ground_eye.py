"""Bakes the evil eye in the floor of the thorn-fang lizard's special (GR07, move 74) into the pixel part pack `ground-eye`.

    python scripts/vfx/specials/bake_ground_eye.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mist              violet mist on the floor: spreads (4), drifts (3), thins out (4); 11
  eye               the eyeball between the lids, behind the foe, the pivot is 90 above the floor: opens (4), stares (3), the
                    pupil narrows (2), the lids close over it (2), shut (1), to pieces (3); 15
  upper, lower      the scaly rims of the two lids with thorns for lashes: open (4), wide (1), close (2), shut (1), shut and
                    lit (1), to pieces (4); 13 each
  bite              the blow: thorns and mist thrown out, hollow (7)
  thorn, wisp       what flies (4 and 5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, rgb, tongue

INK, NIGHT, PLUM, SKIN, DUSK, VIOLET, ORCHID, PALE = rgb('140c1a', '2a1a34', '43304e', '604a6c', '6c3096', '9c42d8', 'd070f4', 'f4c8ff')
MOSS, FERN, ACID, LIME, WHITE = rgb('3c5a10', '7ea816', 'c2ee22', 'e6ff7a', 'fbffdc')
WIDE, FLOOR = 152, OY + 90
OPEN = (0.07, 0.36, 0.74, 1, 1, 0.62, 0.24, 0, 0, 0, 0, 0, 0)  # how far the lids are apart, picture by picture


def edge(u, open_, up):
    """The rim of a lid at `u` (-1 to 1 across), measured from the floor: open it bows away, shut both meet before the foe."""
    k = np.clip(1 - np.abs(u) ** 1.9, 0, 1)
    shut, wide = -58 + 12 * k, -58 - 138 * k ** 0.86 if up else -58 + 80 * k
    return shut + (wide - shut) * open_


def eye(i):
    c = Canvas()
    open_ = (0.07, 0.36, 0.74, 1, 1, 1, 1, 1, 1, 0.62, 0.24, 0.02)[min(i, 11)]
    slit = (15, 20, 26, 30, 28, 31, 29, 13, 6, 5, 4, 4)[min(i, 11)]
    x, y = XX - OX, YY - FLOOR
    u = x / WIDE
    hole = (np.abs(u) < 1) & (y > edge(u, open_, True)) & (y < edge(u, open_, False))
    # The skin of the lids behind it, in folds.
    socket = (np.abs(u) < 1) & (y > edge(u, 1, True)) & (y < edge(u, 1, False))
    if i > 8:
        c.put(socket, NIGHT)
        fold = (y - edge(u, open_, True)) / (edge(u, 1, True) - edge(u, open_, True) - 0.01)
        c.put(socket & ~hole & (np.abs(fold * 4 % 1 - 0.5) < 0.3), PLUM)
        c.put(socket & ~hole & (np.abs(fold * 4 % 1 - 0.6) < 0.09), DUSK)
    c.put(hole, NIGHT)
    c.put(hole & (np.abs(u) < 0.95), DUSK)
    cy = -92
    a, d = np.arctan2(y - cy, x), np.hypot(x / 104, (y - cy) / 112)
    c.put(hole & (d < 1.16), INK)
    streak = 0.055 * np.sin(a * 23 + 0.8 * math.sin(i)) + 0.04 * np.sin(a * 41 + 1)
    for r, tone in ((1.08, MOSS), (0.96, FERN), (0.84, ACID), (0.52, LIME)):
        c.put(hole & (d + streak < r), tone)
    c.put(hole & (d < 0.92) & (np.sin(a * 23) > 0.82) & (d > 0.42), FERN)
    c.put(hole & (d < 1.08) & (d > 0.7) & (a > 0.2) & (a < 1.9) & (np.sin(a * 23) > 0), MOSS)
    # The slit, with light along its edge.
    tall = 116
    q = np.clip(1 - np.abs((y - cy) / tall) ** 1.7, 0, 1)
    for more, tone in ((11, VIOLET), (6, ORCHID), (0, INK)):
        c.put(hole & (np.abs(x) < (slit + more) * q), tone)
    c.put(hole & (np.abs(x + slit * 0.3) < slit * 0.24 * q) & (y < cy + 40), PLUM)
    for px, py, r in ((-50, -142, 15), (-32, -160, 6), (48, -52, 5)):  # wet light
        c.put(hole & (np.hypot((x - px) * 0.8 + (y - py) * 0.4, y - py) < r), WHITE)
    # The shade that the upper lid throws on it.
    c.put(hole & (y < edge(u, open_, True) + 13) & (d >= 0) & (np.abs(x) > slit * q), NIGHT)
    if i > 11:
        c.on &= shards((i - 11) * 0.27, 30, 8)
    c.ink(INK)
    return c


def lash(c, x, y, a, long, wide, tones):
    """A thorn: broad root, bent point, lit on its upper left side."""
    n, left, right, mid = 9, [], [], []
    bend = 0.5 * (1 if math.cos(a) >= 0 else -1) * (1 if math.sin(a) > 0 else -1)
    for k in range(n + 1):
        b, w = a - bend * k / n, wide * (1 - k / n) ** 0.85
        nx, ny = -math.sin(b), math.cos(b)
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
        mid.append((x, y))
        x, y = x + math.cos(b) * long / n, y + math.sin(b) * long / n
    grow = [(p[0] + (p[0] - m[0]) * 1.8 / max(wide, 1), p[1] + (p[1] - m[1]) * 1.8 / max(wide, 1)) for p, m in zip(left + right[::-1], mid + mid[::-1])]
    c.poly(grow, INK)
    c.poly(left + right[::-1], tones[0])
    lit = left if math.sin(a) * 0.6 - math.cos(a) * 0.8 > 0 else right
    c.poly(lit + mid[::-1], tones[1])
    c.poly(lit[:7] + [(p[0] * 0.4 + m[0] * 0.6, p[1] * 0.4 + m[1] * 0.6) for p, m in zip(lit[:7], mid[:7])][::-1], tones[2])


def rim(up, i):
    c = Canvas()
    open_, lit = OPEN[i], i == 8
    n, sign = 11, -1 if up else 1
    # Lashes stand off while it is open and swing over to the other lid when it shuts: seen from the front they are short between.
    swing = math.cos(math.pi * (1 - open_))
    for k in sorted(range(n), key=lambda k: -abs(k - (n - 1) / 2)):
        u = ((k + (0.5 if up else 0)) / (n - (0 if up else 1)) - 0.5) * 1.72
        x, y = OX + u * WIDE, FLOOR + float(edge(u, open_, up)) + sign * 6 * open_
        long = (54 if up else 40) * (1 - 0.45 * u * u) * (0.35 + 0.65 * abs(swing)) * (0.5 if i == 0 else 1) * (1.18 if i > 6 else 1)
        a = math.atan2(sign * swing, u * (1.1 if swing > 0 else 0.35))
        lash(c, x, y, a, long, 9.5 * (1 - 0.3 * abs(u)), (ACID, LIME, WHITE) if lit else (FERN, ACID, LIME))
    x, y = XX - OX, YY - FLOOR
    u = x / WIDE
    base, thick = edge(u, open_, up), (19 if up else 15) * np.clip(1 - np.abs(u) ** 3, 0, 1) + 4
    t = (y - base) * sign / thick  # 0 at the gap, 1 at the outer side
    on = (np.abs(u) < 1.045) & (t > -0.12) & (t < 1)
    c.put((np.abs(u) < 1.055) & (t > -0.24) & (t < 1.12), INK)
    c.put(on, NIGHT)
    scale = np.abs((u * 15 + 0.5 * np.sin(t * 3)) % 1 - 0.5) * 2
    c.put(on & (t + scale * 0.5 < 1.15) & (scale < 0.86), PLUM if not lit else VIOLET)
    c.put(on & (t + scale * 0.7 < 0.95) & (scale < 0.7), SKIN if not lit else ORCHID)
    c.put(on & (t < 0.16), VIOLET)
    c.put(on & (t < 0.04), ORCHID if not lit else PALE)
    if i > 8:
        c.on &= shards((i - 8) * 0.22, 22, 3 + up)
        c.ink(INK)
    return c


def banks(c, x, y, rx, ry, seed, turn, thin):
    """Mist in flat banks: a slow field of waves cut at a few heights, light on the upper edge of every bank."""
    def field(X, Y):
        u, v = (X - x) / 26, (Y - y) / 9
        u = u + 0.9 * np.sin(v * 0.7 + seed + turn) + 0.4 * np.sin(v * 1.7 - turn)
        waves = np.sin(u * 1.1 + turn + seed) * np.cos(v * 0.9 - 0.5 * u + seed) + 0.6 * np.sin(u * 2.1 - v * 0.8 + 2 * turn) + 0.34 * np.cos(u * 3.7 + v * 2.1 + seed)
        far = np.hypot((X - x) / rx, (Y - y) / ry)
        return waves * 0.36 + 0.75 - 1.3 * far ** 2.2 - thin
    f, above, high = field(XX, YY), field(XX, YY - 3.4), field(XX, YY - 7)
    c.put(f > 0, DUSK)
    c.ink(NIGHT)
    c.put(f > 0.28, VIOLET)
    c.put((f > 0) & (above < 0), VIOLET)
    c.put((f > 0.28) & (above < 0.28), ORCHID)
    c.put((f > 0.7) & (high < 0.78), ORCHID)
    c.put((f > 0.7) & (above < 0.7), PALE)


def mist(i):
    c = Canvas()
    grow, thin = (0.36, 0.62, 0.86, 1, 1, 1, 1, 1.04, 1.08, 1.12, 1.16)[i], (0.1, 0.04, 0, 0, 0, 0, 0, 0.2, 0.42, 0.64, 0.84)[i]
    banks(c, OX, OY + 4, 186 * grow, 60 * grow, 1.3, i * 0.42, thin)
    return c


def bite(i):
    c, rng = Canvas(), random.Random(9)
    r = (26, 46, 62, 76, 88, 97, 104)[i]
    for k in range(15):
        a = k / 15 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.25 if i < 2 else 0.62 + 0.06 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.6, 0.95) * (1 if i < 4 else 0.75), (22, 21, 18, 14, 10, 7, 4)[i], 9 * (1 if k % 2 else -1), (NIGHT, DUSK, VIOLET))
    for k in range(12):
        a = (k + 0.5) / 12 * math.tau + rng.uniform(-0.1, 0.1)
        start = r * (0.3 if i < 2 else 0.7 + 0.09 * i)
        lash(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.86, a, r * rng.uniform(0.6, 0.9) * (1 if i < 4 else 0.66), (12, 12, 10, 8, 6, 4.4, 3)[i], (FERN, ACID, WHITE if i < 3 else LIME))
    c.ink(INK)
    return c


def thorn(i):
    c, a = Canvas(), i * 1.57 + 0.5
    lash(c, OX - math.cos(a) * 10, OY - math.sin(a) * 10, a, 22, 5.5, (FERN, ACID, LIME))
    c.ink(INK)
    return c


def wisp(i):
    """A small bank of mist that rolls on and thins out."""
    c = Canvas()
    banks(c, OX, OY, (22, 32, 40, 42, 40)[i], (9, 13, 15, 15, 13)[i], 4.2, i * 0.5, (0, -0.05, 0, 0.2, 0.46)[i])
    return c


def main():
    counts = {'mist': (mist, 11), 'eye': (eye, 15), 'bite': (bite, 7), 'thorn': (thorn, 4), 'wisp': (wisp, 5)}
    bake('ground-eye', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'upper': [(rim, True, i) for i in range(13)], 'lower': [(rim, False, i) for i in range(13)]})


if __name__ == '__main__':
    main()
