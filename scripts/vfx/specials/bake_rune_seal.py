"""Bakes the seal and the thunder of the rune beast's special (GR19, move 143) into the pixel part pack `rune-seal`.

    python scripts/vfx/specials/bake_rune_seal.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  aim               four brackets of light on the floor (3)
  stamp             a seal as big as a house, its knob the beast's own rolled tail, pivot in the middle of its foot: whole (1),
                    its marks lit (2), pressed flat by the blow (1), goes to pieces (5); 9
  rune              the spiral it prints on the floor: dark (1), the light runs along it ring by ring (6), all lit (2), white
                    with thunder (2), breaks (5); 16
  bolt              thunder from the sky down to the pivot (6)
  stand-back        thunder that stands up along the lines, the far side (6)
  stand-front       the near side, low (6)
  burst             the blow (6)
  spark, glyph      sparks, and small marks that fly up (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb

INK, NIGHT, PLUM, VIOLET, LILAC, BLOOM = rgb('160c28', '2c1a4c', '4c2c84', '8048c4', 'b486f0', 'e0c8ff')
DUSK, SAND, CREAM, WHITE = rgb('b39ab4', 'ddcbd2', 'fbefe6', 'ffffff')
DEEP, CYAN, PALE, BRONZE, GOLD, SUN = rgb('1f7ec0', '46dcf6', 'c6fbff', '9a6420', 'eab244', 'ffe59a')
FLAT = 0.44


def spiral(x, y, pitch, turn=0.0):
    """How far a point is from the line of a spiral, and how far out it lies."""
    r, a = np.hypot(x, y), np.arctan2(y, x)
    k = np.mod(r / pitch - (a + turn) / math.tau, 1)
    return np.minimum(k, 1 - k) * pitch, r


def aim(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / FLAT
    r, a = np.hypot(x, y), np.arctan2(y, x)
    R = (122, 112, 104)[i]
    near = np.cos(a * 4 + i * 0.5)
    c.put((np.abs(r - R) < 7) & (near > 0.1), CYAN)
    c.put((np.abs(r - R) < 3) & (near > 0.3), WHITE)
    c.put((np.abs(r - R + 17) < 6) & (near > 0.82), LILAC)
    c.put((np.abs(r - R - 15) < 6) & (near > 0.9), CYAN)
    c.ink(PLUM)
    return c


def stamp(i):
    c, lit = Canvas(), i in (1, 2)
    flat = 0.88 if i == 3 else 1
    broad = 1.07 if i == 3 else 1
    X = (XX - OX) / broad
    Y = (YY - OY) / flat
    def drum(half, top, foot, tones, round_=0.24):
        """A round block between two heights, light from the left."""
        q = np.clip(1 - (X / half) ** 2, 0, 1)
        dip = half * round_ * np.sqrt(q)
        side = (np.abs(X) <= half) & (Y <= foot + dip) & (Y >= top)
        for edge, tone in zip((-1.01, -0.86, -0.3, 0.34, 0.74), tones):
            c.put(side & (X / half > edge), tone)
        lid = np.hypot(X / half, (Y - top) / (half * round_)) <= 1
        c.put(lid, tones[1])
        c.put(np.hypot(X / (half * 0.9), (Y - top) / (half * round_ * 0.84)) <= 1, tones[0])
        return side, dip
    # The foot: gold, then the great block with its marks.
    drum(80, -20, -8, (GOLD, SUN, GOLD, BRONZE, BRONZE))
    side, dip = drum(73, -72, -22, (SAND, CREAM, CREAM, SAND, DUSK))
    c.put(side & (np.abs(Y + 24 - dip) < 4), PLUM)
    c.put(side & (np.abs(Y + 70 - dip) < 4), VIOLET)
    for k in range(-2, 3):  # on the block: the spiral of the tail between the beast's square marks
        a = k * 0.55
        cx, w = 73 * math.sin(a), math.cos(a)
        cy = -47 + 17.5 * math.cos(a)
        x, y = (X - cx) / w, Y - cy
        if k % 2 == 0:
            d, r = spiral(x, y, 9, 1)
            c.put(side & (r < 17), PLUM)
            c.put(side & (r < 16) & (d < 2.9), CYAN if lit else VIOLET)
            c.put(side & (r < 14) & (d < 1.2), WHITE if lit else LILAC)
        else:
            for share, tone in ((1, PLUM), (0.74, CYAN if lit else LILAC), (0.36, WHITE if lit else PLUM)):
                c.put(side & (np.maximum(np.abs(x), np.abs(y)) < 11 * share), tone)
    drum(50, -88, -76, (VIOLET, LILAC, VIOLET, PLUM, PLUM))
    drum(26, -114, -88, (PLUM, VIOLET, PLUM, NIGHT, NIGHT))
    for y in (-94, -105):
        c.put((np.abs(X) < 26) & (np.abs(Y - y - 6 * np.sqrt(np.clip(1 - (X / 26) ** 2, 0, 1))) < 1.8), GOLD)
    drum(33, -120, -114, (GOLD, SUN, GOLD, BRONZE, BRONZE))
    # The knob: the rolled tail, cream with a violet spiral.
    x, y = X, Y + 158
    r = np.hypot(x, y)
    for share, dx, dy, tone in ((1, 0, 0, DUSK), (0.95, -2, -2, SAND), (0.86, -4, -4, CREAM)):
        c.put(np.hypot(x - dx, y - dy) < 43 * share, tone)
    d, r = spiral(x, y, 17, 2.4)
    line = (r < 37) & (d < 4.6 * np.clip(r / 16, 0.7, 1))
    c.put(line, VIOLET)
    c.put(line & (d < 2.2) & (x + y < 14), CYAN if lit else LILAC)
    for k in range(5):  # tufts of its fur
        a = -2.5 + k * 0.5
        c.poly([(OX + math.cos(a - 0.12) * 40 * broad, OY + (-158 + math.sin(a - 0.12) * 40) * flat), (OX + math.cos(a + 0.1) * 53 * broad, OY + (-158 + math.sin(a + 0.1) * 53) * flat), (OX + math.cos(a + 0.2) * 40 * broad, OY + (-158 + math.sin(a + 0.2) * 40) * flat)], CREAM)
    if i > 3:
        c.on &= shards((i - 3) * 0.165, 24, 8)
    c.ink(INK)
    return c


def rune(i):
    c = Canvas()
    x, y = XX - OX, (YY - OY) / FLAT
    a = np.arctan2(y, x)
    d, r = spiral(x, y, 31, 0.6)
    R = 118
    run = (0, 0.24, 0.4, 0.56, 0.72, 0.88, 1.1)[min(i, 6)] * R
    hot, lit = i in (9, 10), r < run
    lines = ((r < 96) & (d < 5.6) & (r > 4)) | (np.abs(r - 107) < 6.5)
    ticks = (r > 113) & (r < 128) & (np.cos(a * 12) > 0.8)
    marks = np.zeros_like(lines)
    for k in range(8):  # the beast's square marks between the lines
        b = k * math.pi / 4 + 0.3
        for q in (0.62, 0.36):
            if q < 0.5 and k % 2:
                continue
            m = (b + 0.6) / math.tau % 1
            at = (math.floor(q * R / 31) + 0.5 + m) * 31
            if at > 98:
                at -= 31
            u, v = x - math.cos(b) * at, y - math.sin(b) * at
            marks |= (np.maximum(np.abs(u), np.abs(v)) < 6.5) & (np.maximum(np.abs(u), np.abs(v)) > 2.2)
    all_ = lines | ticks | marks
    c.put(all_, PLUM)
    core = ((r < 95) & (d < 3.2) & (r > 5)) | (np.abs(r - 107) < 3.6) | ticks | marks
    c.put(core, VIOLET)
    c.put(all_ & lit, CYAN if not hot else PALE)
    c.put(all_ & lit & ~core, DEEP if not hot else CYAN)
    thin = ((r < 94) & (d < 1.6) & (r > 6)) | (np.abs(r - 107) < 1.8)
    c.put(thin & lit & ((np.sin(a * 7 + i * 2) > -0.4) | hot), WHITE)
    if 0 < i < 6:  # the head of the light
        c.put(all_ & (np.abs(r - run) < 11), WHITE)
    c.ink(INK)
    if i > 10:
        c.on &= shards((i - 10) * 0.17, 21, 5)
        c.ink(INK)
    return c


def zigzag(c, pts, w, tones, thin=0.0, sky=1.0):
    for share, tone in zip((1.5, 1, 0.42), tones):
        for k in range(len(pts) - 1):
            near_line(c, *pts[k], *pts[k + 1], max(0.6, w * share * (1 - thin * k / len(pts)) * min(1, sky + 0.26 * k)), tone)


def bolt(i):
    """Two that wind round each other, violet and cyan, down to the pivot."""
    c, w = Canvas(), (8, 9.5, 6.4, 4, 2.4, 1.1)[i]
    rng = random.Random(31 + i // 2)
    for s, tones in ((-1, (PLUM, VIOLET, BLOOM)), (1, (DEEP, CYAN, WHITE))):
        pts = [(OX + (0 if k == 8 else s * (1 if k % 2 else -1) * rng.uniform(9, 20)), OY - 204 + 25.5 * k) for k in range(9)]
        zigzag(c, pts, w * (0.8 if s < 0 else 1), tones, 0.2, 0.22)
        for k in (2, 5):
            x, y = pts[k]
            zigzag(c, [(x, y), (x + s * 20, y + 16), (x + s * 16, y + 32), (x + s * 34, y + 46)], w * 0.46, tones, 0.6)
    if i < 3:  # where it meets the floor
        for k in range(9):
            a = math.pi * (1 + k / 8)
            zigzag(c, [(OX, OY), (OX + math.cos(a) * 20, OY + math.sin(a) * 12 - 3), (OX + math.cos(a) * 44, OY + math.sin(a) * 26)], 3.4, (DEEP, CYAN, WHITE), 0.7)
    c.ink(NIGHT)
    return c


def stand(i, near):
    c = Canvas()
    high, w = (0.5, 0.92, 1.08, 1, 0.8, 0.5)[i], (5, 5.4, 4.6, 3.8, 2.6, 1.4)[i]
    rng = random.Random(i * 7 + near)
    n = 5 if near else 7
    for k in range(n):
        a = math.pi * ((k + 0.5) / n + (0 if near else 1))
        x, y = OX + math.cos(a) * 107, OY + math.sin(a) * 107 * FLAT
        tall = (34 if near else 92) * high * rng.uniform(0.72, 1.12)
        m = 4 if near else 6
        pts = [(x + (rng.uniform(4, 11) * (1 if q % 2 else -1) if 0 < q < m else 0) + math.cos(a) * 12 * q / m, y - tall * q / m) for q in range(m + 1)]
        zigzag(c, pts, w * (0.8 if near else 1), (DEEP, CYAN, WHITE) if (k + near) % 2 else (PLUM, LILAC, WHITE), 0.75)
        if i < 4:  # it jumps over to the next one
            b = math.pi * ((k + 1.5) / n + (0 if near else 1))
            if k < n - 1:
                x1, y1 = OX + math.cos(b) * 107, OY + math.sin(b) * 107 * FLAT
                zigzag(c, [(x, y - tall * 0.3), ((x + x1) / 2, (y + y1) / 2 - tall * 0.3 - rng.uniform(4, 13)), (x1, y1 - tall * 0.24)], w * 0.42, (PLUM, LILAC, WHITE))
    c.ink(NIGHT)
    return c


def stand_back(i):
    return stand(i, 0)


def stand_front(i):
    return stand(i, 1)


def burst(i):
    """A star of broken points: open in the middle after two pictures."""
    c, rng = Canvas(), random.Random(12)
    r, hole = (84, 104, 106, 110, 114, 116)[i], (0, 0, 0.5, 0.66, 0.8, 0.9)[i]
    x, y = XX - OX, (YY - OY) / 0.92
    n, far, a = 15, np.hypot(x, y), np.arctan2(y, x) + 0.1 * i
    k = np.mod(a / math.tau * n, 1)
    each = np.array([rng.choice((0.66, 0.8, 1)) for _ in range(n)])[np.floor(np.mod(a / math.tau, 1) * n).astype(int) % n]
    lean = np.where(k < 0.62, k / 0.62, (1 - k) / 0.38)  # every point leans one way
    star = 0.4 + 0.6 * lean ** 2.4 * each
    for share, tone in ((1, PLUM), (0.9, VIOLET), (0.76, DEEP), (0.66, CYAN), (0.5, PALE), (0.38, WHITE)):
        inner = r * (hole + (1 - share) * 0.24) if hole else 0
        c.put((far < r * star * share * (1.04 if hole else 1) + (r * hole * (1 - share) if hole else 0)) & (far > inner), tone)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (7, 9, 6, 3)[i]
    for k in range(2):
        b = i * 0.7 + k * math.pi / 2
        near_line(c, OX - math.cos(b) * r, OY - math.sin(b) * r, OX + math.cos(b) * r, OY + math.sin(b) * r, 1.8, CYAN)
    c.put(np.hypot(XX - OX, YY - OY) <= r * 0.4, WHITE)
    c.ink(PLUM)
    return c


def glyph(i):
    c, a = Canvas(), i * math.pi / 8
    u, v = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    d = np.maximum(np.abs(u), np.abs(v))
    for reach, tone in ((8.5, LILAC if i % 2 else CYAN), (4.6, PLUM), (2.2, WHITE)):
        c.put(d < reach, tone)
    c.ink(INK)
    return c


def main():
    counts = {'aim': (aim, 3), 'stamp': (stamp, 9), 'rune': (rune, 16), 'bolt': (bolt, 6), 'stand-back': (stand_back, 6), 'stand-front': (stand_front, 6), 'burst': (burst, 6), 'spark': (spark, 4), 'glyph': (glyph, 4)}
    bake('rune-seal', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
