"""Bakes the pinball table of the golden cannon robot's special (AW36, move 405) into the pixel part pack `pinball-table`.

    python scripts/vfx/specials/bake_pinball_table.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  table         the field on the floor, with lamps and arrows: folds open (2), lamps run (3), all lit (1), to pieces (3); 9
  board         the high back of it that stands behind the foe, the pivot is 110 above its foot: comes up (2), lamps run (3),
                all lit (1), to pieces (3); 9
  bumper        a golden bumper, the pivot is its foot: comes up (1), waits (1), is hit (2), to pieces (2); 6
  flipper       the left flipper, the pivot is its pin: hangs (1), swings (1), up (1), swings back (1), to pieces (1); 5
  ball          the steel ball that spins (4)
  burst         the blow: a star of gold with nuts and sparks, hollow (7)
  bit, spark    what flies (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, PITCH, COAL, ASH, STONE = rgb('160f16', '2a222e', '453a4a', '6e6272', 'a699ac')
BRONZE, OCHRE, GOLD, SUN, SHINE = rgb('6e4312', 'b47a1e', 'e8a830', 'fbd058', 'fff2b0')
DUST, CREAM, MILK = rgb('cbbcc4', 'efe4dc', 'fffaf2')
BRICK, EMBER, ORANGE = rgb('8a2c10', 'd8541a', 'fb8c28')
IRON, STEEL, SILVER, FROST, WHITE = rgb('2c3444', '56667a', '8ea0b2', 'ccd8e2', 'ffffff')


def lamp(c, x, y, r, on, flat=1.0):
    disc(c, x, y, r + 1.6, ((1, INK),), flat)
    disc(c, x, y, r, ((1, ORANGE), (0.8, SUN), (0.5, WHITE)) if on else ((1, BRICK), (0.66, EMBER)), flat)


def table(i):
    c = Canvas()
    grow = (0.4, 0.78, 1, 1, 1, 1, 1, 1, 1)[i]
    flat, r = 0.44, 176 * grow
    x, y = XX - OX, (YY - OY) / flat
    u, v = np.abs(x) / r, y / r
    whole = (u ** 3.4 + np.abs(v) ** 3.4) < 1
    body = np.zeros_like(whole)
    body[10:] = whole[:-10]
    c.put(body | whole, BRONZE)  # the edge of the thick plate
    c.put(body & ~whole & (np.sin(x / 7) > 0.2), OCHRE)
    c.ink(INK)
    s = (u ** 3.4 + np.abs(v) ** 3.4)
    c.put(whole, OCHRE)
    c.put(whole & (s < 0.93), GOLD)
    c.put(whole & (s < 0.93) & (s > 0.84) & (v < 0.1), SUN)
    c.put(s < 0.78, INK)
    c.put(s < 0.72, PITCH)
    # The picture on it: rays from the middle, a ring, arrows that point at the foe.
    a, d = np.arctan2(y, x), np.hypot(x, y) / max(r, 1)
    field = s < 0.7
    c.put(field & (np.sin(a * 12) > 0), COAL)
    for lo, hi, tone in ((0.46, 0.52, OCHRE), (0.475, 0.505, SUN), (0.2, 0.235, EMBER)):
        c.put(field & (d > lo) & (d < hi), tone)
    lit = i % 3
    for k in range(8):
        b = (k + 0.5) / 8 * math.tau
        on = i == 5 or i > 1 and (k + lit) % 3 == 0
        p = lambda rr, w: (OX + (math.cos(b) * rr - math.sin(b) * w) * grow, OY + (math.sin(b) * rr + math.cos(b) * w) * flat * grow)
        c.poly([p(46, 0), p(74, -17), p(68, 0), p(74, 17)], INK)
        c.poly([p(50, 0), p(71, -12), p(66, 0), p(71, 12)], SUN if on else EMBER)
        if on:
            c.poly([p(54, 0), p(66, -6), p(64, 0), p(66, 6)], WHITE)
    if i > 1:
        for k in range(18):
            b = k / 18 * math.tau
            q = (abs(math.cos(b)) ** 3.4 + abs(math.sin(b)) ** 3.4) ** (-1 / 3.4) * 0.965
            lamp(c, OX + math.cos(b) * r * q, OY + math.sin(b) * r * q * flat, 4.4, i == 5 or (k + i) % 3 == 0, 0.8)
    if i > 5:
        c.on &= shards((i - 5) * 0.26, 30, 3)
    c.ink(INK)
    return c


FOOT = OY + 110


def board(i):
    c = Canvas()
    up = (0.34, 0.76, 1, 1, 1, 1, 1, 1, 1)[i]
    down = (1 - up) * 210
    x, y = XX - OX, YY - FOOT - down
    lit = i % 3
    # Two legs, then the frame: straight sides, a round top with shoulders.
    for s in (-1, 1):
        for w, tone in ((13, INK), (10.6, BRONZE), (8.4, OCHRE), (4, SUN)):
            c.put((np.abs(x - s * 92 + (1.4 if tone is SUN else 0)) < w) & (y > -70) & (y < 0), tone)
    def frame(grow):
        side = np.abs(x) < 122 + grow
        low = y < -34 + grow
        crown = np.where(np.abs(x) < 78, -196 - 34 * np.sqrt(np.clip(1 - (x / 78) ** 2, 0, 1)), -176 - 14 * np.sqrt(np.clip(1 - ((np.abs(x) - 98) / 26) ** 2, 0, 1)))
        return side & low & (y > crown - grow)
    c.put(frame(2.6), INK)
    c.put(frame(0), BRONZE)
    c.put(frame(-3), OCHRE)
    c.put(frame(-3) & ((x < -100) | (y < -170)), GOLD)
    c.put(frame(-5) & ((x < -112) | (y < -190) & (x < 40)), SUN)
    c.put(frame(-15), INK)
    glass = frame(-18)
    # The picture behind the glass: rays, and the mouth of its master's cannon in the middle.
    cy = -158
    a, d = np.arctan2(y - cy, x), np.hypot(x, y - cy)
    c.put(glass, CREAM)
    c.put(glass & (np.sin(a * 9 + 0.3) > 0), GOLD if i != 5 else SUN)
    c.put(glass & (np.sin(a * 9 + 0.3) > 0) & (d > 92), OCHRE if i != 5 else GOLD)
    c.put(glass & (np.sin(a * 9 + 0.3) <= 0) & (d > 92), DUST if i != 5 else MILK)
    for rr, tone in ((56, INK), (53, OCHRE), (50, GOLD), (42, INK), (39.5, MILK), (30, INK), (28, COAL)):
        c.put(glass & (d < rr), tone)
    c.put(glass & (d < 50) & (d > 42) & (a < -1.2) & (a > -3), SHINE)
    for k in range(10):  # plates round the mouth
        b = k / 10 * math.tau + 0.2
        c.dot(OX + math.cos(b) * 34.6, FOOT + down + cy + math.sin(b) * 34.6, 6, lambda X, Y: np.abs(X - OX - math.cos(b) * 34.6) + np.abs(Y - FOOT - down - cy - math.sin(b) * 34.6) < 5.4, ORANGE if k % 2 else OCHRE)
    hot = (EMBER, ORANGE, SUN, WHITE) if i == 5 else (BRICK, EMBER, ORANGE, SUN)
    for rr, tone in zip((24, 18, 12, 6), hot):
        c.put(glass & (d < rr), tone)
    # Five stars of light below, that fill up from left to right.
    for w, h, tone in ((92, 19, INK), (89, 16, PITCH), (89, 5, COAL)):
        c.dot(OX, FOOT + down - 74, 96, lambda X, Y: (np.abs(X - OX) < w) & (np.abs(Y - FOOT - down + 74) < h), tone)
    for k in range(5):
        px, py, on = OX - 72 + k * 36, FOOT + down - 74, i == 5 or i > 1 and k <= lit + 1
        star = lambda r: [(px + math.sin(q * math.pi / 5) * r * (1 if q % 2 == 0 else 0.46), py + 1 - math.cos(q * math.pi / 5) * r * (1 if q % 2 == 0 else 0.46)) for q in range(10)]
        c.poly(star(15), ORANGE if on else BRICK)
        c.poly(star(11.5), SUN if on else EMBER)
        if on:
            c.poly(star(7), WHITE)
    for x0, w in ((-86, 9), (-68, 4)):  # light on the glass
        c.put(glass & (np.abs(x - x0 + (y + 140) * 0.5) < w) & (y < -100) & (d > 58), MILK)
    # Lamps round the frame and the knob on its crown.
    path = [(-114, -44 - 27 * k) for k in range(5)] + [(-84, -181)] + [(-70 * math.cos(b), -196 - 27 * math.sin(b)) for b in np.linspace(0.35, math.pi - 0.35, 6)] + [(84, -181)] + [(114, -152 + 27 * k) for k in range(5)] + [(114 - 28.5 * k, -42) for k in range(1, 8)]
    for k, (lx, ly) in enumerate(path):
        lamp(c, OX + lx, FOOT + down + ly, 4.6, i == 5 or (k + lit) % 3 == 0)
    ky = FOOT + down - 232
    c.poly([(OX - 24, ky + 8), (OX - 14, ky - 6), (OX + 14, ky - 6), (OX + 24, ky + 8)], INK)
    c.poly([(OX - 21, ky + 6), (OX - 12, ky - 5), (OX + 12, ky - 5), (OX + 21, ky + 6)], OCHRE)
    c.poly([(OX - 18, ky + 5), (OX - 11, ky - 4), (OX - 1, ky - 4), (OX - 3, ky + 5)], SUN)
    disc(c, OX, ky - 20, 19, ((1, INK), (0.88, OCHRE)))
    disc(c, OX - 1, ky - 21, 15.4, ((1, GOLD),))
    disc(c, OX - 3, ky - 24, 10, ((1, SUN), (0.56, SHINE)))
    if i < 2:  # it comes up out of the floor
        c.on &= YY < FOOT + 2
        for k in range(15):
            u = k / 14 * 2 - 1
            c.poly([(OX + u * 122 - 11, FOOT + 8), (OX + u * 132, FOOT - 16 - 9 * ((k * 5) % 3)), (OX + u * 122 + 11, FOOT + 8)], (COAL, OCHRE, ASH)[k % 3])
    if i > 5:
        c.on &= shards((i - 5) * 0.26, 32, 6)
    c.ink(INK)
    return c


def bumper(i):
    c = Canvas()
    sink, squash, hot = (34, 0, 9, 3, 0, 0)[i], (1, 1, 1.18, 1.06, 1, 1)[i], i in (2, 3)
    x, y = (XX - OX) / squash, YY - OY - 6
    def tier(cy, rx, ry, tones, high=0):
        """One round of it: side and top."""
        side = ((np.abs(x) < rx) & (y > cy) & (y < cy + high)) | (np.hypot(x / rx, (y - cy - high) / ry) < 1)
        c.put(side, tones[0])
        lum = -x / rx
        for cut, tone in zip((-0.5, 0.15, 0.62), tones[1:4]):
            c.put(side & (lum > cut), tone)
        c.put(np.hypot(x / rx, (y - cy) / ry) < 1, tones[4])
    metal = (BRONZE, OCHRE, GOLD, SUN, GOLD)
    for grow, cy, rx, ry, high, tones in ((2.6, -4, 36, 13, 6, (INK,) * 5), (0, -4, 36, 13, 6, (PITCH, COAL, ASH, STONE, COAL))):
        tier(cy, rx + grow, ry + grow, tones, high)
    tier(-34 + sink, 25, 9, (INK,) * 5, 30 - sink)
    tier(-34 + sink, 22.6, 8, (DUST, CREAM, MILK, MILK, MILK) if not hot else (ORANGE, SUN, SHINE, WHITE, SHINE), 28 - sink)
    for k in range(3):  # bands on its neck
        if sink < 20:
            c.put((np.hypot(x / 22.6, 1e-9) < 1) & (np.abs(y - (-22 + sink * 0.7 + k * 8) - 7 * np.sqrt(np.clip(1 - (x / 22.6) ** 2, 0, 1))) < 1.6), EMBER if hot else COAL)
    top = -52 + sink
    tier(top, 44.6, 17.6, (INK,) * 5, 11)
    tier(top, 42, 15.4, metal, 10)
    disc(c, OX, OY + 6 + top - 1, 37 * squash, ((1, SUN), (0.92, OCHRE), (0.86, MILK if not hot else WHITE), (0.62, INK), (0.57, EMBER if not hot else ORANGE), (0.4, ORANGE if not hot else SUN), (0.22, SUN if not hot else WHITE)), 0.37)
    for k in range(8):  # a star of lamps on its cap
        b = k / 8 * math.tau + 0.2
        disc(c, OX + math.cos(b) * 27.4 * squash, OY + 5 + top + math.sin(b) * 10, 2.7, ((1, SUN if hot else EMBER),), 0.8)
    c.put((np.hypot((x + 20) / 12, (y - top - 5 + 0.12 * x) / 1.7) < 1), SHINE)
    if i == 0:
        c.on &= YY < OY + 10
    if hot:  # it flashes
        for k in range(9):
            b = -math.pi + k / 8 * math.pi
            r = 52 if i == 2 else 60
            tongue(c, OX + math.cos(b) * r, OY + top + math.sin(b) * r * 0.62, b, 20 if i == 2 else 13, 5.6 if i == 2 else 3.6, 0, (ORANGE, SUN, WHITE))
    if i > 3:
        c.on &= shards((i - 3) * 0.34, 17, 4)
    c.ink(INK)
    return c


def flipper(i):
    c = Canvas()
    a = math.radians((24, -4, -32, -4, 24)[i])
    ux, uy, long = math.cos(a), math.sin(a) * 0.8, 84
    n = 26
    for more, dy, tones in ((2.6, 7, (INK,)), (0, 7, (BRONZE,)), (0, 3, (OCHRE,)), (2.6, 0, (INK,)), (0, 0, (GOLD,))):
        for k in range(n + 1):
            t = k / n
            disc(c, OX + ux * long * t, OY + uy * long * t + dy, 19 - 10.5 * t + more, ((1, tones[0]),), 0.7)
    for k in range(n + 1):  # the rubber round it is dark, the plate cream
        t = k / n
        disc(c, OX + ux * long * t, OY + uy * long * t - 1, 14.5 - 8.4 * t, ((1, COAL),), 0.7)
    for k in range(n + 1):
        t = 0.02 + k / n * 0.95
        disc(c, OX + ux * long * t - 1, OY + uy * long * t - 2, 12 - 7.6 * t, ((1, MILK if i != 2 else WHITE),), 0.7)
    near_line(c, OX + ux * 24, OY + uy * 24 - 1, OX + ux * 66, OY + uy * 66 - 1, 2.4, ORANGE)
    disc(c, OX, OY - 2, 8.6, ((1, INK), (0.78, OCHRE), (0.56, SUN)), 0.75)
    if i in (1, 2):  # the sweep under it
        for k, tone in enumerate((ORANGE, SUN, SHINE)):
            pts = []
            for q in range(9):
                b = a + math.radians(12) + math.radians(38 if i == 2 else 18) * q / 8
                pts.append((b, 1))
            outer = [(OX + math.cos(b) * (long + 5 - 5 * k), OY + math.sin(b) * 0.8 * (long + 5 - 5 * k) + 8) for b, _ in pts]
            inner = [(OX + math.cos(b) * (long - 24 + 7 * k + 20 * q / 8), OY + math.sin(b) * 0.8 * (long - 24 + 7 * k + 20 * q / 8) + 8) for q, (b, _) in enumerate(pts)]
            c.poly(outer + inner[::-1], tone)
    if i == 4:
        c.on &= shards(0.4, 16, 5)
    c.ink(INK)
    return c


def ball(i):
    c, r = Canvas(), 24
    x, y = XX - OX, YY - OY
    d = np.hypot(x, y)
    lum = (-0.5 * x - 0.66 * y) / r + 0.56 * np.sqrt(np.clip(1 - (d / r) ** 2, 0, 1))
    on = d < r
    for cut, tone in ((-9, IRON), (-0.12, STEEL), (0.22, SILVER), (0.58, FROST), (0.92, WHITE)):
        c.put(on & (lum > cut), tone)
    # A golden band round it, that turns.
    a = i * math.pi / 4 + 0.3
    across = -x * math.sin(a) + y * math.cos(a)
    bend = 7 * np.sqrt(np.clip(1 - ((x * math.cos(a) + y * math.sin(a)) / r) ** 2, 0, 1))
    for w, tone in ((5.6, INK), (4, OCHRE), (2.4, SUN)):
        c.put(on & (np.abs(across - bend) < w), tone)
    c.put(on & (d > r - 3) & (y > 6), STEEL)
    c.put(np.hypot(x + 9, y + 11) < 4.4, WHITE)
    c.ink(INK)
    return c


def nut(c, x, y, r, a):
    p = lambda q, k: (x + math.cos(a + k * math.pi / 3) * q, y + math.sin(a + k * math.pi / 3) * q)
    c.poly([p(r + 1.8, k) for k in range(6)], INK)
    c.poly([p(r, k) for k in range(6)], OCHRE)
    c.poly([p(r, k) for k in (2, 3, 4, 5)], SUN)
    c.poly([p(r * 0.78, k) for k in range(6)], GOLD)
    disc(c, x, y, r * 0.42, ((1, INK),))


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (40, 70, 90, 104, 114, 122, 128)[i]
    thin = (1, 1, 0.9, 0.72, 0.52, 0.34, 0.2)[i]
    n = 15
    high = [rng.uniform(0.72, 1.05) if k % 2 else rng.uniform(1.1, 1.36) for k in range(n)]
    # A star with sharp points, its heart cut out as it grows.
    for share, tone in ((1, BRICK), (0.88, EMBER), (0.75, ORANGE), (0.6, SUN), (0.42, SHINE), (0.26, WHITE)):
        pts = []
        for k in range(n):
            b0, b1 = k / n * math.tau, (k + 0.5) / n * math.tau
            far = r * (0.62 + (high[k] - 0.62) * (0.35 + 0.65 * share)) * (share ** 0.25 if i < 2 else 1 - 0.16 * (1 - share))
            low = r * 0.66 * (share ** 0.4 if i < 2 else 1 - 0.08 * (1 - share))
            pts += [(OX + math.cos(b0) * far, OY + math.sin(b0) * far * 0.88), (OX + math.cos(b1) * low, OY + math.sin(b1) * low * 0.88)]
        if i < 2:
            pts = [(OX + (px - OX) * share ** 0.5, OY + (py - OY) * share ** 0.5) for px, py in pts]
        c.poly(pts, tone)
    if i > 1:
        a, d = np.arctan2((YY - OY) / 0.88, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.88)
        hole = r * (1 - 0.46 * thin) * (0.66 + 0.02 * i) + 5 * np.cos(a * n)
        c.put((d < hole + 5) & c.on, ORANGE)
        c.on &= d > hole
    c.ink(INK)
    for k in range(9):
        b = (k + 0.5) / 9 * math.tau + rng.uniform(-0.2, 0.2)
        far = r * (1.06 + 0.07 * i)
        if i < 6:
            nut(c, OX + math.cos(b) * far, OY + math.sin(b) * far * 0.88, 8.6 * (0.45 + 0.55 * thin), b * 3 + i * 0.5)
    if i > 4:
        c.on &= shards((i - 4) * 0.25, 20, 7)
    c.ink(INK)
    return c


def bit(i):
    c = Canvas()
    if i % 2:
        nut(c, OX, OY, 8.4, i * 0.5)
    else:  # a bulb of the frame
        a = i * 0.7 + 0.4
        near_line(c, OX, OY, OX - math.cos(a) * 9, OY - math.sin(a) * 9, 4, OCHRE)
        disc(c, OX + math.cos(a) * 3, OY + math.sin(a) * 3, 7, ((1, ORANGE), (0.78, SUN), (0.4, WHITE)))
    c.ink(INK)
    return c


def spark(i):
    """A small star of light with four points."""
    c = Canvas()
    r = (15, 12, 9, 6)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, ORANGE), (0.7, SUN), (0.4, WHITE)):
        c.put((x / (r * share)) ** 0.62 + (y / (r * share)) ** 0.62 < 1, tone)
    c.ink(INK)
    return c


def main():
    counts = {'table': (table, 9), 'board': (board, 9), 'bumper': (bumper, 6), 'flipper': (flipper, 5), 'ball': (ball, 4), 'burst': (burst, 7), 'bit': (bit, 4), 'spark': (spark, 4)}
    bake('pinball-table', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
