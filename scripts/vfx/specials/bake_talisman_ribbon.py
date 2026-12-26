"""Bakes the talisman ribbons of the light-ribbon fox's special (GR38, move 130) into the pixel part pack `talisman-ribbon`.

    python scripts/vfx/specials/bake_talisman_ribbon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  band              a piece of the flying ribbon, one sign on it, turned by 15 degrees a picture; 12
  tip               its swallow-tailed head, one picture per angle (-90 to 90); 13
  back, front       the two ribbons wound round the foe, what is behind it and what is before it; the pivot is on the floor:
                    winds up (4), slides round (3), torn (3); 10 each
  blade             a ribbon that stands up stiff as a sword, its foot is 100 below the pivot, it leans to the left: unrolls (3), its five
                    signs light up (6), drawn back (1), swings (1), lies across (1), burns away from the tip (4); 16
  cut               the blow: two crossing strokes of light, hollow (6)
  scrap, spark      burning bits of paper, light (5 and 4)
"""
import math
import random

import numpy as np
from PIL import Image, ImageDraw

from breakup import shards
from pixel_kit import ANGLES, H, OX, OY, W, XX, YY, Canvas, bake, clamp, ease, grown, rgb, tongue

INK, UMBER, BRASS, GOLD, SUN = rgb('1a1424', '7c4a1c', 'c88a2c', 'f6c04c', 'fff0a4')
DUSK, SAND, PAPER, CREAM, WHITE = rgb('8c7484', 'cbb09c', 'eedcc0', 'fff2dc', 'ffffff')
NAVY, BLUE, AZURE, SKY, ICE = rgb('1c2c78', '3050d0', '4c8cff', '8cd8ff', 'e2fbff')
# Signs that were never written anywhere: an eye, a branch, a drop, a wave, a sun.
SIGNS = [[row for row in s.split()] for s in (
    '...#... ..#.#.. .#...#. #..#..# .#...#. ..#.#.. ...#... #.....# .#####.',
    '#.....# ##...## .##.##. ...#... ..###.. .#.#.#. ...#... ..#.#.. ...#...',
    '..###.. .#...#. #..#..# #.###.# #..#..# .#...#. ..#.#.. ...#... .#.#.#.',
    '.##.##. #..#..# ...#... .#####. #..#..# #..#..# .#...#. ..#.#.. ...#...',
    '#..#..# .#.#.#. ..###.. ###.### ..###.. .#.#.#. #..#..# ....... ..###..')]


class Band:
    """A ribbon along a line of points, each with its half width as a vector; `back`: where one sees its other side."""

    def __init__(self, x, y, wx, wy):
        self.x, self.y, self.wx, self.wy = (np.asarray(v, float) for v in (x, y, wx, wy))
        self.s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(self.x), np.diff(self.y)))])
        self.long = self.s[-1]

    def at(self, s, q):
        f = lambda v: np.interp(s, self.s, v)
        return float(f(self.x) + f(self.wx) * q), float(f(self.y) + f(self.wy) * q)

    def strip(self, d, a, b, q0, q1, colour):
        steps = np.linspace(a, b, max(2, int((b - a) / 4) + 2))
        d.polygon([self.at(s, q0) for s in steps] + [self.at(s, q1) for s in steps[::-1]], fill=(*map(int, colour), 255))

    def draw(self, c, a=0.0, b=None, back=False, signs=(), lit=0, ends=True, hot=False, cell=3.4):
        """`signs`: [(where along it, which sign, lit or not)]."""
        b = self.long if b is None else b
        if b - a < 2:
            return
        im = Image.new('RGBA', (W, H))
        d = ImageDraw.Draw(im)
        rim, edge, shine = (BRASS, GOLD, SUN) if not back else (UMBER, BRASS, GOLD)
        if hot:
            rim, edge, shine = GOLD, SUN, WHITE
        low, mid, high = (SAND, PAPER, CREAM) if not back else (DUSK, DUSK, SAND)
        for q0, q1, tone in ((-1, 1, rim), (-.95, .82, edge), (-.95, -.86, shine), (-.72, .72, UMBER), (-.66, .66, low), (-.66, .34, mid), (-.6, -.1, high)):
            self.strip(d, a, b, q0, q1, tone)
        for where, which, on in signs:
            half = float(np.interp(where, self.s, np.hypot(self.wx, self.wy)))
            rows, g = SIGNS[which % len(SIGNS)], cell
            if where - 5 * g < a or where + 5 * g > b or half < cell * 3.6:
                continue
            for more, tone in ((.1, BLUE if on else NAVY), (-.5, SKY if on else None)):
                if tone is None:
                    continue
                for r, row in enumerate(rows):
                    for k, v in enumerate(row):
                        if v == '#':
                            s0, q0 = where + (4 - r) * g, (k - 3) * g
                            e = g * (0.5 + more * .5)
                            d.polygon([self.at(s0 + i * e, (q0 + j * e) / half) for i, j in ((-1, -1), (-1, 1), (1, 1), (1, -1))], fill=(*map(int, tone), 255))
        art = np.array(im)
        on = art[..., 3] > 0
        if ends:
            c.put(grown(on), INK)
        else:  # only its long sides: the next piece goes on
            side = Image.new('RGBA', (W, H))
            e = ImageDraw.Draw(side)
            half = float(np.hypot(self.wx[0], self.wy[0]))
            self.strip(e, a, b, -1 - 1.6 / half, 1 + 1.6 / half, INK)
            c.put(np.array(side)[..., 3] > 0, INK)
        c.put(on, INK)
        c.rgb[on] = art[..., :3][on]


def straight(angle, long, half):
    a = math.radians(angle)
    k = np.linspace(-.5, .5, 9)
    x, y = OX + math.cos(a) * long * k, OY + math.sin(a) * long * k
    nx, ny = -math.sin(a), math.cos(a)
    if ny < 0 or abs(ny) < 1e-6 and nx < 0:
        nx, ny = -nx, -ny
    return Band(x, y, np.full(9, nx * half), np.full(9, ny * half))


def band(i):
    c = Canvas()
    b = straight(i * 15, 27, 15)
    b.draw(c, signs=[(13.5, i % 2, True)], ends=False, cell=2.1)
    return c


def tip(angle):
    c = Canvas()
    b = straight(angle, 60, 15)
    b.draw(c, signs=[(22, 2, True)], cell=2.7)
    a = math.radians(angle)
    ux, uy = math.cos(a), math.sin(a)
    along, across = (XX - OX) * ux + (YY - OY) * uy, np.abs(-(XX - OX) * uy + (YY - OY) * ux)
    c.on &= along < 13 + across * 1.15  # the swallow tail
    c.ink(INK)
    c.put(c.on & (along > 7 + across * 1.15) & (along < 11 + across * 1.15) & (across < 13), GOLD)
    return c


COILS = ((30, 0, 1), (76, math.pi, -1))  # height over the floor, where it begins, which way round


def coil(front, i):
    c = Canvas()
    turn = (0.45, 0.75, 1.05, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3, 1.3)[i] * math.tau
    slide = (i - 3) * 13 if i > 3 else 0
    for high, begin, way in COILS:
        n = 160
        k = np.linspace(0, 1, n) * turn
        a = begin + way * k + math.pi * .5
        lift = high + 8 * np.sin(a * way + 1) + (k / (1.3 * math.tau) - .5) * 30
        wide = 74 + 5 * np.sin(k * .5) + (7 * (i - 6) if i > 6 else 0)
        x, y = OX + np.cos(a) * wide, OY - lift + np.sin(a) * wide * .3
        near = np.sin(a) > 0
        half = np.where(near, 9.5, 14) * np.clip(np.minimum(k + .1, turn - k + .1) * 3, .25, 1)
        ribbon = Band(x, y, half * 0.12 * np.cos(a), half)
        # In pieces, one per half turn.
        cuts = np.flatnonzero(np.diff(near.astype(int))) + 1
        for p, q in zip([0, *cuts], [*cuts, n]):
            if near[min(p, n - 1)] != front or q - p < 3:
                continue
            s0, s1 = ribbon.s[p], ribbon.s[q - 1]
            signs = [(s, int(s // 34), True) for s in np.arange(-34 + slide % 34 + 12, ribbon.long, 34)] if not front else []
            ribbon.draw(c, s0, s1, back=False if front else True, signs=[], cell=2)
            if front:  # small lights instead of signs: it is narrow here
                for s in np.arange(slide % 26, ribbon.long, 26):
                    if s0 + 8 < s < s1 - 8:
                        px, py = ribbon.at(s, 0)
                        c.dot(px, py, 8, lambda X, Y: np.abs(X - px) * .9 + np.abs(Y - py) < 6, BLUE)
                        c.dot(px, py, 6, lambda X, Y: np.abs(X - px) * .9 + np.abs(Y - py) < 3.4, ICE)
    if i > 6:
        c.on &= shards((i - 6) * .27, 20, 5 + front)
        c.ink(INK)
    return c


LEAN = {'stand': -7, 'back': -21, 'swing': 14, 'across': 52}
LONG, HALF, FOOT = 232, 24, OY + 100


def blade(i):
    c = Canvas()
    lean = math.radians(LEAN['stand' if i < 9 else 'back' if i == 9 else 'swing' if i == 10 else 'across'])
    grown_to = (0.36, 0.7, 1)[i] if i < 3 else 1
    lit = clamp(i - 3, 0, 5) if i < 9 else 5
    # From the floor it comes as a loose ribbon with one twist in it; above that it is stiff.
    n = 120
    k = np.linspace(0, 1, n)
    along = k * LONG * grown_to
    loose = np.clip(1 - along / 62, 0, 1)
    side = 30 * loose ** 1.4 * np.sin(loose * 3.6) + (3 * np.sin(along / 20 + i) if i < 3 else 0)
    ux, uy = math.sin(lean), -math.cos(lean)
    vx, vy = -uy, ux
    x, y = OX + ux * along + vx * side, FOOT + uy * along + vy * side
    half = HALF * np.clip(np.cos(np.clip((along - 8) / 44, 0, 1) * math.pi), -1, 1) * -1
    half = np.where(along > 52, HALF, half)
    half = np.where(np.abs(half) < 3, 3 * np.where(half < 0, -1, 1), half)
    b = Band(x, y, vx * half, vy * half)
    flat = int(np.argmax(half > 0))
    b.draw(c, 0, b.s[flat], back=True)
    first = b.s[flat] + 34
    b.draw(c, b.s[flat], b.long, signs=[(first + q * 33.5, q, q < lit) for q in range(5)], hot=i in (9, 10, 11), cell=3.7)
    # Ground to a point, with a fold down its middle.
    px, py = (XX - OX) * ux + (YY - FOOT) * uy, (XX - OX) * vx + (YY - FOOT) * vy
    end = LONG * grown_to
    point = px > end - np.abs(py + 5) * 1.75 + 2
    c.on &= ~(point & (px > 40))
    ridge = c.on & (px > end - 5 - np.abs(py + 5) * 1.75) & (px > 60)
    c.put(ridge, SUN if i in (9, 10, 11) else GOLD)
    if i > 11:  # it burns down from the tip
        rng = random.Random(i)
        left = end * (0.80, 0.56, 0.32, 0.12)[i - 12]
        wave = 9 * np.sin(py * .22 + i) + 5 * np.sin(py * .6 + 2 * i)
        for reach, tone in ((16, UMBER), (10, BRASS), (5, SUN)):
            c.put(c.on & (px > left + wave - reach), tone)
        c.on &= px < left + wave
        c.ink(INK)
        f = Canvas()
        for q in range(9):
            v = (q / 8 - .5) * 44
            bx, by = OX + ux * (left - 4) + vx * v, FOOT + uy * (left - 4) + vy * v
            tongue(f, bx, by, math.atan2(uy, ux) * .5 - math.pi / 4 + rng.uniform(-.3, .3), rng.uniform(26, 50) * (1 if i < 15 else .7), 8, rng.uniform(-8, 8), (BLUE, SKY, ICE) if q % 2 else (BRASS, GOLD, SUN))
        c.put(grown(f.on), INK)
        c.put(f.on, INK)
        c.rgb[f.on] = f.rgb[f.on]
        return c
    c.ink(INK)
    return c


def cut(i):
    """Two strokes that cross: broad in the middle of their way, pointed at both ends, and they open from the heart outwards."""
    c = Canvas()
    for sign in (1, -1):
        a = math.radians(38) * sign
        u, v = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
        long = (120, 172, 184, 190, 194, 196)[i]
        bow = v + 20 * sign * (1 - (u / long) ** 2) - 10 * sign
        thick = (15, 21, 17, 12, 8, 4)[i] * np.clip(1 - (np.abs(u) / long) ** 1.7, 0, 1)
        open_ = np.abs(u) > (0, 0, 44, 62, 82, 104)[i] + 7 * np.sin(v * .8)
        for share, tone in ((1, BLUE), (.74, GOLD if sign > 0 else SKY), (.5, SUN if sign > 0 else ICE), (.26, WHITE)):
            c.put((np.abs(bow + thick * .3 * (1 - share)) < thick * share) & open_, tone)
    rng = random.Random(3)
    for k in range(16):  # splinters of light between them
        a = k / 16 * math.tau + rng.uniform(-.12, .12)
        r = (30, 58, 78, 94, 108, 118)[i] * rng.uniform(.8, 1.2)
        tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r * .86, a, (44, 50, 44, 34, 24, 14)[i] * rng.uniform(.7, 1.1), (9, 9, 8, 6, 5, 3)[i], 0, (BLUE, SKY, ICE) if k % 2 else (BRASS, GOLD, SUN))
    c.ink(INK)
    return c


def scrap(i):
    c = Canvas()
    b = straight(20 + i * 38, 30 - i * 2, 13 * (1, .55, .9, .5, .7)[i])
    b.draw(c, signs=[(15 - i, i, False)], cell=2.2)
    if i:
        a = XX - OX + (YY - OY) * .5 + 4 * np.sin(YY * .5)
        lim = 20 - i * 7
        c.put(c.on & (a > lim - 7), BRASS)
        c.put(c.on & (a > lim - 3), SUN)
        c.on &= a < lim
        for k in range(3):
            tongue(c, OX + lim * .6 - k * 5, OY - 2 + k * 3, -1.3 + k * .3, 20 - i * 2, 5, 4, (BRASS, GOLD, SUN) if k != 1 else (BLUE, SKY, ICE))
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (8, 6.4, 5, 3.4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, BLUE), (.7, SKY), (.42, WHITE)):
        c.put(np.sqrt(x) + np.sqrt(y) < math.sqrt(r * share * 1.7), tone)
        c.put(x + y < r * share * .7, tone)
    c.ink(INK)
    return c


def main():
    counts = {'band': (band, 12), 'blade': (blade, 16), 'cut': (cut, 6), 'scrap': (scrap, 5), 'spark': (spark, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('talisman-ribbon', {**clips, 'tip': [(tip, a) for a in ANGLES], 'back': [(coil, False, i) for i in range(10)], 'front': [(coil, True, i) for i in range(10)]})


if __name__ == '__main__':
    main()
