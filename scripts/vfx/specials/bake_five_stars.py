"""Bakes the five shuriken of the star-colour fighter's special (MA36, move 223) into the pixel part pack `five-stars`.

    python scripts/vfx/specials/bake_five_stars.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  fly-<n>           a giant shuriken with a star in its hub, spinning; gold, azure, rose, green, violet (3 each)
  set-<n>           the same, stuck in the floor, the pivot is the floor: dark (1), lit (1), to pieces (2); 4 each
  sign              the star on the floor that joins the five places: line after line (5), full of night sky (3), white (1),
                    to pieces (3); 12
  nova              the blow: a five-pointed star in the five colours, hollow (7)
  streak            the way of a shuriken through the air, turned by 15 degrees a picture (12)
  star, mote        small stars in the five colours, sparks (5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb

INK, NIGHT, NAVY, BLUE, WHITE = rgb('0c0e28', '181c4a', '262e74', '3c4cae', 'ffffff')
BRASS, GOLD, SUN, CREAM = rgb('8a4c14', 'e49a1e', 'ffcf42', 'fff2b0')
HUES = (rgb('8a4c14', 'e8981c', 'ffcf42', 'fff4b8'), rgb('143c90', '2478e0', '5cc0ff', 'd0f4ff'), rgb('8c1648', 'e23672', 'ff80aa', 'ffdce8'), rgb('0e5c42', '1eb06a', '6cec9c', 'dcffe6'), rgb('3e1c84', '8048dc', 'b892ff', 'f0e2ff'))
PLACES = [(math.cos(math.radians(-90 + 72 * k)) * 138, math.sin(math.radians(-90 + 72 * k)) * 84) for k in range(5)]
ORDER = (0, 2, 4, 1, 3, 0)


def star(c, x, y, r, tone, turn=-math.pi / 2, thin=0.42, flat=1.0):
    c.poly([(x + math.cos(turn + k * math.pi / 5) * r * (1 if k % 2 == 0 else thin), y + math.sin(turn + k * math.pi / 5) * r * (1 if k % 2 == 0 else thin) * flat) for k in range(10)], tone)


def shuriken(c, x, y, turn, r, hue, lit=False, squash=1.0, lean=0.0):
    """Four hooked blades, each with a bright and a dark side and a white edge, and a night-blue hub with a golden star."""
    deep, mid, light, pale = hue if not lit else (hue[1], hue[2], hue[3], WHITE)
    def at(far, a, grow=0):
        far = far + grow
        px, py = math.cos(turn + a) * far, math.sin(turn + a) * far
        return x + px * squash + lean * py, y + py
    curve = lambda pts, grow=0: [at(f * r, a, grow) for f, a in pts]
    front = ((0.3, -0.62), (0.52, -0.56), (0.76, -0.36), (1, 0))       # the leading edge bows out
    rear = ((1, 0), (0.7, 0.06), (0.5, 0.26), (0.36, 0.62))            # the other one is hollow
    for k in range(4):
        b = k * math.pi / 2
        own = lambda pts: tuple((f, a + b) for f, a in pts)
        c.poly(curve(own(front), 3.4) + curve(own(rear[1:]), 3.4) + [(x, y)], INK)
    for k in range(4):
        b = k * math.pi / 2
        own = lambda pts: tuple((f, a + b) for f, a in pts)
        up = -math.cos(turn + b - 0.4) * 0.6 - math.sin(turn + b - 0.4) * 0.8  # this side looks up to the light, or not
        a, d = (light, mid) if up > 0 else (mid, deep)
        c.poly(curve(own(front)) + [(x, y)], a)
        c.poly([at(r, b), *curve(own(rear[1:])), (x, y)], d)
        c.poly(curve(own(front)) + curve(own(((0.72, -0.27), (0.5, -0.44), (0.3, -0.5)))), pale if up > -0.4 else light)
        near_line(c, *at(r * 0.34, b - 0.06), *at(r * 0.84, b - 0.02), 1.1, deep if up > 0 else INK)
        disc(c, *at(r * 0.52, b - 0.2), r * 0.06, ((1, INK),))
    hub = r * 0.33
    for share, tone in ((1.14, INK), (1, GOLD), (0.9, SUN), (0.76, INK), (0.7, NIGHT if not lit else BLUE)):
        c.put(np.hypot((XX - x - lean * (YY - y)) / squash, YY - y) < hub * share, tone)
    star(c, x, y + 1, hub * 0.66, GOLD if not lit else CREAM)
    star(c, x - 0.6, y, hub * 0.46, SUN if not lit else WHITE)


def fly(n, i):
    c = Canvas()
    shuriken(c, OX, OY, i * math.pi / 6 + 0.2, 56, HUES[n])
    c.ink(INK)
    return c


def stuck(n, i):
    c = Canvas()
    side = 1 if PLACES[n][0] >= -1 else -1
    shuriken(c, OX + side * 8, OY - 47, math.radians(90 + side * (10 + 3 * n)), 70, HUES[n], i == 1, 0.92, side * -0.12)
    c.on &= YY < OY + 3 + 2 * np.sin(XX * 0.7)
    # Broken floor where it went in, in the light of its colour.
    for k in range(7):
        u = (k / 6 - 0.5) * 2
        px, py, s = OX + side * 2 + u * 30, OY + 7 - 6 * abs(u), (9, 6, 10, 7)[(k + n) % 4]
        c.poly([(px - s - 1, py + 4), (px + u * 7, py - s * 1.1), (px + s + 1, py + 4)], INK)
        c.poly([(px - s + 1, py + 3), (px + u * 7, py - s * 1.1 + 3), (px + s - 1, py + 3)], NAVY)
        c.poly([(px - s + 1, py + 3), (px + u * 7, py - s * 1.1 + 3), (px, py + 3)], BLUE if i != 1 else HUES[n][2])
    if i > 1:
        c.on &= shards((0.3, 0.66)[i - 2], 21, n + 2)
    c.ink(INK)
    return c


def sign(i):
    c = Canvas()
    runs, full = min(i + 1, 5), i > 4
    pts = [(OX + PLACES[k][0], OY + PLACES[k][1]) for k in ORDER]
    if full:  # the night sky of its cloak fills the star
        inner = 0.382
        shape = []
        for k in range(10):
            a, r = math.radians(-90 + 36 * k), 1 if k % 2 == 0 else inner
            shape.append((OX + math.cos(a) * 138 * r, OY + math.sin(a) * 84 * r))
        s = Canvas()
        s.poly(shape, NIGHT)
        c.put(s.on, NIGHT if i < 8 else CREAM)
        far = np.hypot(XX - OX, (YY - OY) / 0.61)
        cloud = np.sin(XX * 0.05 + 1.3 * np.sin(YY * 0.08) + i) + np.sin(YY * 0.13 - XX * 0.03)
        if i != 8:
            c.put(s.on & (cloud > 0.3), NAVY)
            c.put(s.on & (cloud > 1.1), BLUE)
            rng = random.Random(4)
            for k in range(46):
                x, y = rng.uniform(OX - 110, OX + 110), rng.uniform(OY - 66, OY + 66)
                if s.on[int(y), int(x)]:
                    r = (1.4, 2.4, 4.4)[(k + i) % 3]
                    c.dot(x, y, r + 1, lambda X, Y: (np.abs(X - x) * np.abs(Y - y) < 0.7) & (np.abs(X - x) + np.abs(Y - y) < r), CREAM if k % 3 else WHITE)
    wide = 7.5 if not full else (8.5, 9.6, 8.5, 12, 8, 7, 6)[i - 5]
    for grow, tone in ((3, 0), (0, 1), (-2.6, 2), (-5, 3)):
        for k in range(runs):
            (x0, y0), (x1, y1) = pts[k], pts[k + 1]
            hue = HUES[ORDER[k]]
            colour = INK if tone == 0 else WHITE if i == 8 else (hue[1], hue[2], WHITE)[tone - 1]
            for q in np.linspace(0, 1, 150):  # flat on the floor: thinner where it runs away from the viewer
                swell = 0.72 + 0.28 * abs(math.sin(q * 9 + i * 1.4 + k)) if full else 0.8
                disc(c, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, max(0.8, (wide + grow) * swell), ((1, colour),), 0.7)
    if not full:  # the light at the head of the line
        star(c, *pts[runs], 17, INK, flat=0.8)
        star(c, *pts[runs], 13, HUES[ORDER[runs - 1]][3], flat=0.8)
    if i > 8:
        c.on &= shards((0.26, 0.54, 0.8)[i - 9], 24, 12)
    c.ink(INK)
    return c


def nova(i):
    """A star that opens: each point in one colour, a bright and a dark side."""
    c = Canvas()
    r = (70, 112, 132, 144, 154, 162, 168)[i]
    hole = (0, 0, 0.36, 0.48, 0.6, 0.72, 0.83)[i]
    thin = 0.46
    p = lambda k, far, grow=0: (OX + math.cos(math.radians(-90 + 36 * k)) * (far + grow), OY + math.sin(math.radians(-90 + 36 * k)) * (far + grow))
    for ring_, scale in ((1, 1), (0, 0.72)) if i < 2 else ((1, 1),):
        for k in range(5):
            deep, mid, light, pale = HUES[k]
            tip, left, right = p(2 * k, r * scale), p(2 * k - 1, r * thin * scale), p(2 * k + 1, r * thin * scale)
            sun = k in (0, 4, 3)
            c.poly([tip, left, (OX, OY)], (light if sun else mid) if ring_ else pale)
            c.poly([tip, right, (OX, OY)], (mid if sun else deep) if ring_ else light)
            if ring_:  # cut like a gem: a lit rim on both sides, a dark step inside
                for side, rim, step in ((left, pale if sun else light, mid if sun else deep), (right, light if sun else mid, deep)):
                    q = lambda f, g: (OX + ((tip[0] * f + side[0] * (1 - f)) - OX) * g, OY + ((tip[1] * f + side[1] * (1 - f)) - OY) * g)
                    c.poly([q(1, 1), q(0, 1), q(0, 0.88), q(0.9, 0.93)], rim)
                    c.poly([q(0.6, 0.8), q(0, 0.78), q(0, 0.64), q(0.5, 0.7)], step)
            m = p(2 * k, r * scale * 0.94)
            near_line(c, OX, OY, *m, (3.4, 4, 3.4, 2.8, 2, 1.6, 1.2)[i], WHITE if ring_ else CREAM)
    if i < 2:
        for share, tone in ((0.36, CREAM), (0.27, WHITE)):
            star(c, OX, OY, r * share * 1.6, tone, thin=0.5)
    if hole:
        cut = Canvas()
        star(cut, OX, OY, r * hole, WHITE, thin=0.46 + 0.22 * hole)
        c.on &= ~cut.on
        c.on &= np.hypot(XX - OX, YY - OY) > r * hole * 0.62
    # Smaller stars between its points.
    for k in range(5):
        x, y = p(2 * k + 1, r * (0.7 + 0.05 * i))
        size = (0, 13, 17, 16, 14, 10, 6)[i]
        if size:
            star(c, x, y, size + 3, INK)
            star(c, x, y, size, SUN)
            star(c, x - 1, y - 1, size * 0.6, CREAM)
    c.ink(INK)
    c.ink(INK)
    return c


def streak(i):
    c, a = Canvas(), math.radians(i * 15)
    ux, uy = math.cos(a), math.sin(a)
    for grow, tone in ((3, NAVY), (0, GOLD), (-2.4, CREAM), (-4.6, WHITE)):
        for q in np.linspace(-1, 1, 90):
            r = 8.4 * (1 - abs(q) ** 1.6) + grow
            if r > 0.7:
                disc(c, OX + ux * q * 112, OY + uy * q * 112, r, ((1, tone),))
    c.ink(INK)
    return c


def small(i):
    c = Canvas()
    star(c, OX, OY, 12, HUES[i][1], -math.pi / 2 + i * 0.3)
    star(c, OX - 0.8, OY - 0.8, 7.6, HUES[i][2], -math.pi / 2 + i * 0.3)
    disc(c, OX - 1, OY - 1, 2.4, ((1, WHITE),))
    c.ink(INK)
    return c


def mote(i):
    c, r = Canvas(), (9, 7.4, 5.4, 3.6)[i]
    for share, tone in ((1, GOLD), (0.66, CREAM), (0.34, WHITE)):
        c.put((np.abs(XX - OX) * np.abs(YY - OY) < 5 * share * share) & (np.abs(XX - OX) + np.abs(YY - OY) < r * (0.4 + 0.6 * share)), tone)
    c.ink(INK)
    return c


def main():
    counts = {'sign': (sign, 12), 'nova': (nova, 7), 'streak': (streak, 12), 'star': (small, 5), 'mote': (mote, 4)}
    bake('five-stars', {**{f'fly-{n}': [(fly, n, i) for i in range(3)] for n in range(5)}, **{f'set-{n}': [(stuck, n, i) for i in range(4)] for n in range(5)}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
