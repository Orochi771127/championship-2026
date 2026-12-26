"""Bakes the scythes and the cut air of the sky mantis' special (MA68, move 611) into the pixel part pack `silent-line`.

    python scripts/vfx/specials/bake_silent_line.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  slit              a crack in the floor full of current: opens (3), closes (2); 5
  scythes           the two giant forelegs of a mantis, blades of steel with current along the edge, behind the foe: come out
                    of the floor tip first (3), raised (1), swing over each other (2), crossed (1), the current flickers (3); 10
  pane              the air round them stands still like a picture: flashes (1), still (1)
  upper, lower      the two halves of that picture, cut along one line: whole (1), to pieces (4); 5 each
  line              the cut: begins (1), whole (1), bright (1), thins out (2); 5
  burst             the blow: splinters of steel and current, most of them along the cut, hollow (7)
  spark, splinter, glint      (4, 4 and 3)

The pivot of `scythes`, `pane`, `upper` and `lower` is 130 above the floor, that of `line` is where it crosses the foe.
"""
import math
import random

import numpy as np

from bake_root_hands import over
from bake_thunder_paw import jag
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, PITCH, PINE, FERN, JADE, LEAF, MINT = rgb('060b0c', '12302a', '14503a', '1d7a50', '30ba3d', '70e07c', 'addeb3')
UMBER, BRONZE, GOLD, SUN = rgb('5a3c12', 'c6942f', 'f6c850', 'ffeea0')
STONE, SAND, CREAM, WHITE = rgb('8f8f86', 'd8c8a8', 'fcf0dc', 'ffffff')
STEEL, FROST = rgb('7fa8b4', 'c4e6ea')
DEEP, TEAL, CYAN, SKY = rgb('0c4a66', '1492b8', '28dcf8', 'aef6ff')
COLD = rgb('0a1e2c', '103444', '165468', '2a8298', '62bccc', 'b6f0f4', 'ffffff')  # the still picture
FLOOR, TILT, LOW = OY + 130, 0.24, 70  # the cut: `LOW` above the floor at the foe, rising to the right


def height(x):
    """How high above the floor the cut is at `x` from the middle."""
    return LOW + TILT * x


class Blade:
    """A foreleg: an arm from the floor to the elbow and the long bent blade that turns about the elbow. `side`: -1 left."""

    def __init__(self, side, elbow, way, share):
        self.side, self.e, self.a, self.long = side, np.array(elbow, float), math.radians(way), 338 * share

    def at(self, t, w):
        """`t` along the blade, `w` across it: -1 its back, 1 its edge."""
        bow = 40 * math.sin(math.pi * min(1, t * 1.02)) ** 1.0 * (self.long / 338)
        wide = (15 + 17 * math.sin(math.pi * min(1, t / 0.62)) if t < 0.31 else 32 * (1 - ((t - 0.31) / 0.69) ** 1.7)) * (0.5 + 0.5 * self.long / 338)
        x, y = self.long * t, bow - w * wide + (6 if w > 0 else 0) * math.sin(math.pi * t)
        return self.screen(self.e[0] + x * math.cos(self.a) - y * math.sin(self.a), self.e[1] + x * math.sin(self.a) + y * math.cos(self.a))

    def screen(self, x, y):
        return OX - self.side * x, FLOOR - y

    def strip(self, c, t0, t1, w0, w1, tone, n=26):
        ts = np.linspace(t0, t1, n)
        f0, f1 = (w if callable(w) else (lambda t, w=w: w) for w in (w0, w1))
        c.poly([self.at(t, f0(t)) for t in ts] + [self.at(t, f1(t)) for t in ts[::-1]], tone)

    def draw(self, c, live, seed):
        s = Canvas()
        # The arm: a plate of gold and cream with a green heart.
        foot, e = np.array((-88.0, -14.0)), self.e
        d = (e - foot) / (np.linalg.norm(e - foot) or 1)
        n, long = np.array((-d[1], d[0])), np.linalg.norm(e - foot)
        put = lambda k, w: self.screen(*(foot + d * long * k + n * w))
        plate = lambda more, a, b: [put(k, w * m) for m, row in ((1, ((a, 15 + more), (0.3, 21 + more), (0.68, 30 + more), (b, 17 + more))), (-1, ((b, 17 + more), (0.68, 25 + more), (0.3, 19 + more), (a, 15 + more)))) for k, w in row]
        s.poly(plate(4, 0, 1.03), UMBER)
        s.poly(plate(2, 0, 1.02), BRONZE)
        s.poly(plate(0, 0, 1.0), GOLD)
        s.poly(plate(-5, 0, 0.95), INK)
        s.poly(plate(-7, 0, 0.94), SAND)
        s.poly([put(k, w) for k, w in ((0, 8), (0.3, 14), (0.66, 22), (0.92, 9), (0.66, 4), (0.3, 2), (0, 0))], CREAM)
        gem = lambda q: [put(0.66 + 0.21 * q * math.cos(b), 14.5 * q * math.sin(b) + 2) for b in np.linspace(0, math.tau, 22)]
        for q, tone in ((1.32, INK), (1.16, GOLD), (1, PITCH), (0.84, FERN), (0.66, JADE)):
            s.poly(gem(q), tone)
        x, y = put(0.74, 7)
        s.dot(x - 2, y - 2, 7, lambda X, Y: np.hypot((X - x + 2) * 0.8, Y - y + 2) < 4.4, LEAF)
        s.dot(x - 3, y - 3, 4, lambda X, Y: np.hypot(X - x + 3, Y - y + 3) < 2, WHITE)
        for k in (0.14, 0.36):  # bands
            s.poly([put(k, 24), put(k + 0.035, 24), put(k + 0.035, -22), put(k, -22)], PINE)
        over(c, s, INK)
        # The blade.
        s = Canvas()
        lit = self.side < 0  # its back looks up to the light on both; the left one is the brighter
        for k in range(15):  # saw teeth along the edge
            t = 0.2 + k * 0.05
            a, b, p = self.at(t, 0.85), self.at(t + 0.044, 0.85), self.at(t + 0.034, 1.42 - 0.24 * t)
            s.poly((a, b, p), FROST)
            s.poly((a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), p), WHITE)
        self.strip(s, 0, 1, -1, 1, SAND)
        self.strip(s, 0, 1, -1, 0.1, CREAM)
        self.strip(s, 0.02, 0.97, 0.16, 1, STEEL)
        self.strip(s, 0.02, 0.98, 0.5, 1, FROST)
        self.strip(s, 0.04, 0.99, 0.78, 1, WHITE)
        self.strip(s, 0.02, 0.96, 0.08, 0.2, STONE)
        self.strip(s, 0, 0.8, -1, lambda t: -0.62 - 0.38 * (t / 0.8) ** 2, GOLD)
        self.strip(s, 0, 0.7, -1, lambda t: -0.84 - 0.16 * (t / 0.7) ** 2, SUN if lit else GOLD)
        self.strip(s, 0, 0.78, lambda t: -0.62 - 0.38 * (t / 0.78) ** 2, lambda t: -0.5 - 0.42 * (t / 0.78) ** 2, BRONZE)
        self.strip(s, 0.1, 0.52, lambda t: -0.44 * math.sin(math.pi * (t - 0.1) / 0.42) - 0.05, lambda t: 0.06 * math.sin(math.pi * (t - 0.1) / 0.42) - 0.05, PITCH)
        self.strip(s, 0.13, 0.48, lambda t: -0.34 * math.sin(math.pi * (t - 0.13) / 0.35) - 0.06, lambda t: 0.0 * t - 0.06, JADE)
        self.strip(s, 0.15, 0.4, lambda t: -0.32 * math.sin(math.pi * (t - 0.13) / 0.35) - 0.06, lambda t: -0.2 * math.sin(math.pi * (t - 0.13) / 0.35) - 0.06, LEAF)
        over(c, s, INK)
        # The elbow.
        x, y = self.screen(*self.e)
        for r, tone in ((19, INK), (17, BRONZE), (15, GOLD), (10, INK), (8.5, TEAL), (6, CYAN), (3, WHITE)):
            c.dot(x, y, r + 1, lambda X, Y: np.abs(X - x) * 0.9 + np.abs(Y - y) * 0.9 < r * 1.16 if r > 9 else np.hypot(X - x, Y - y) < r, tone)
        if live:  # current along the edge
            rng, s = random.Random(seed), Canvas()
            for k in range(4 if live > 1 else 2):
                t = rng.uniform(0.12, 0.7)
                p, q = self.at(t, 1.2), self.at(min(0.98, t + rng.uniform(0.16, 0.26)), rng.uniform(1.1, 1.8))
                jag(s, *p, *q, 3.4, rng, (TEAL, CYAN, WHITE), 5, 0.17, False, True)
            over(c, s, INK)


#         elbow, where the blade points (degrees, 90 is up), how long it looks, current
ARMS = (((-118, -62), 80, 0.5, 0), ((-126, 30), 82, 0.58, 1), ((-134, 104), 84, 0.62, 1), ((-142, 112), 97, 0.62, 2), ((-146, 158), 40, 0.8, 1), ((-150, 192), -4, 0.95, 1),
        ((-150, 204), -33, 1, 2), ((-150, 204), -33, 1, 2), ((-150, 204), -33, 1, 2), ((-150, 204), -33, 1, 2))


def rubble(c):
    for side in (-1, 1):
        for k in range(8):
            u = (k / 7 - 0.5) * 2
            x, y, up = OX + side * 90 + u * 42, FLOOR + 9 * (1 - u * u) + 2, (12, 20, 15)[k % 3]
            c.poly([(x - 9, y + 5), (x - 2 + u * 7, y - up), (x + 9, y + 5)], PITCH)
            c.poly([(x - 9, y + 5), (x - 2 + u * 7, y - up), (x - 1, y + 5)], STONE)
            c.poly([(x + 2, y + 6), (x + 5, y - up * 0.4), (x + 8, y + 6)], CYAN)


def scythes(i, calm=False):
    c = Canvas()
    elbow, way, share, live = ARMS[i]
    live = 0 if calm else live
    if i in (5, 6) and not calm:  # the way the tips of the blades came
        for side in (-1, 1):
            b, span = Blade(side, elbow, way, share), (20, 36)[i - 5]
            for thick, tone in ((0.2, TEAL), (0.14, CYAN), (0.07, SKY)):
                turn = [(math.radians(way + 6 + span * k / 20), k / 20) for k in range(21)]
                arc = [(b.e[0] + math.cos(q) * b.long * w, b.e[1] + math.sin(q) * b.long * w) for q, k in turn for w in (0.98,)]
                back = [(b.e[0] + math.cos(q) * b.long * w, b.e[1] + math.sin(q) * b.long * w) for q, k in turn for w in (0.98 - thick * math.sin(math.pi * min(1, 0.12 + 0.88 * (1 - k))) ** 0.7,)]
                c.poly([b.screen(x, y) for x, y in arc + back[::-1]], tone)
        c.ink(INK)
    for side in (1, -1):
        Blade(side, elbow, way, share).draw(c, live, i * 5 + side)
    c.on &= YY < FLOOR + 6
    rubble(c)
    c.ink(INK)
    return c


def frozen(flash):
    """The scythes and the air round them as one still picture in cold tones."""
    a = scythes(6, True)
    x, y = XX - OX, FLOOR - 136 - YY
    c = Canvas()
    far = (0.98, 0.9, 1.0, 0.93, 0.99, 0.88, 0.97, 0.92, 1.0, 0.9, 0.98, 0.93, 0.99)
    c.poly([(OX + 197 * q * math.cos(k / 13 * math.tau + 0.12), FLOOR - 136 + 150 * q * math.sin(k / 13 * math.tau + 0.12)) for k, q in enumerate(far)], INK)
    on = c.on & (y > -138)
    c = Canvas()
    c.put(on, COLD[0])
    # Layers of air that have stopped.
    f = (y + 7 * np.sin(x / 38 + 0.02 * y) + 0.12 * x) / 21
    c.put(on & (f % 1 < 0.62), COLD[1])
    c.put(on & (f % 1 < 0.2) & (np.sin(np.floor(f) * 3 + x / 47) > -0.1), COLD[2])
    c.put(on & (f % 1 < 0.08) & (np.sin(np.floor(f) * 5 + x / 29) > 0.55), COLD[4])
    grey = a.rgb.astype(float) @ (0.3, 0.59, 0.11)
    tones = np.array(COLD)[np.digitize(grey, (14, 60, 110, 165, 205, 238))]
    near = a.on & on
    c.put(grown(near) & on, COLD[0])
    c.rgb[near] = tones[near] if not flash else a.rgb[near]
    rim = on & ~(np.roll(on, 3, 0) & np.roll(on, -3, 0) & np.roll(on, 3, 1) & np.roll(on, -3, 1))
    c.put(rim, COLD[5] if not flash else WHITE)
    return c


def pane(i):
    c = frozen(i == 0)
    c.ink(INK if i else CYAN)
    return c


def half_(up, i):
    c = frozen(False)
    line = FLOOR - YY - height(XX - OX)
    side = line if up else -line
    c.put(c.on & (side < 7), CYAN)
    c.put(c.on & (side < 4), WHITE)
    c.on &= side > 0
    if i:
        c.on &= shards(i * 0.22, 32, 4 + up)
        c.ink(CYAN if i < 2 else INK)
    c.ink(INK)
    return c


def line(i):
    c = Canvas()
    long, wide = (92, 206, 210, 206, 190)[i], (3, 3.4, 7, 4.4, 2.6)[i]
    norm = math.hypot(1, TILT)
    for share, tone in ((1, TEAL), (0.72, CYAN), (0.4, WHITE)):
        c.put((np.abs(XX - OX) < long) & (np.abs((OY - YY) - TILT * (XX - OX)) / norm < wide * share * np.clip(1 - (np.abs(XX - OX) / long) ** 3, 0, 1)), tone)
    if i > 2:
        c.on &= np.sin((XX - OX) / (9 if i == 3 else 6) + 2 * np.sin((XX - OX) / 31)) > (-0.6 if i == 3 else 0.1)
    c.ink(INK)
    if i == 2:  # needles of light at both ends and in the middle
        for x, r in ((-150, 26), (150, 26)):
            for a in (0, math.pi / 2, math.pi, -math.pi / 2):
                tongue(c, OX + x, OY - TILT * x, a, r, 5, 0, (CYAN, WHITE))
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(21)
    r = (56, 92, 106, 117, 126, 133, 138)[i]
    axis = -math.atan(TILT)
    for k in range(24):
        a = k / 24 * math.tau + rng.uniform(-0.08, 0.08) + axis
        along = abs(math.cos(a - axis)) ** 3  # most of it flies along the cut
        r0, r1 = r * (0.14 if i < 2 else 0.5 + 0.08 * i), r * (1.0 + 0.42 * along) * rng.uniform(0.9, 1.1)
        x0, y0, x1, y1 = OX + math.cos(a) * r0, OY + math.sin(a) * r0 * 0.86, OX + math.cos(a) * r1, OY + math.sin(a) * r1 * 0.86
        if k % 3 == 1:
            jag(c, x0, y0, x1, y1, (9, 9, 7.6, 6, 4.6, 3.4, 2.4)[i], rng, (TEAL, CYAN, WHITE), 5, 0.13, True, i < 5)
        else:
            tongue(c, x0, y0, math.atan2(y1 - y0, x1 - x0), math.hypot(x1 - x0, y1 - y0) * (1 if i < 5 else 0.7), (14, 15, 13, 10, 7, 5, 3)[i], 0, (TEAL, SKY, WHITE) if k % 3 else (BRONZE, CREAM, WHITE))
    if i < 2:
        x, y = XX - OX, YY - OY + TILT * (XX - OX)
        q = np.abs(x) ** 0.8 / (r * 1.25) ** 0.8 + np.abs(y) ** 0.8 / (r * 0.6) ** 0.8
        for share, tone in ((0.95, CYAN), (0.74, SKY), (0.54, WHITE)):
            c.put(q < share, tone)
    c.ink(INK)
    return c


def slit(i):
    c, rng = Canvas(), random.Random(3)
    wide = (0.4, 0.75, 1, 0.8, 0.45)[i]
    for k in range(7):
        a = k / 7 * math.tau + 0.3
        x, y = math.cos(a) * 58 * wide * rng.uniform(0.7, 1.1), math.sin(a) * 26 * wide * rng.uniform(0.7, 1.1)
        jag(c, OX, OY, OX + x, OY + y, (4, 6, 7, 5, 3)[i], rng, (DEEP, TEAL, CYAN) if i > 2 else (TEAL, CYAN, WHITE), 4, 0.2, True, True)
    c.ink(INK)
    return c


def spark(i):
    c, rng = Canvas(), random.Random(i + 12)
    a, r = i * 1.3 + 0.3, (18, 16, 12, 8)[i]
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, (4.2, 3.8, 3, 2.2)[i], rng, (TEAL, CYAN, WHITE), 4, 0.28)
    c.ink(INK)
    return c


def splinter(i):
    c, a = Canvas(), i * 0.8 + 0.4
    p = lambda k, w: (OX + math.cos(a) * k - math.sin(a) * w, OY + math.sin(a) * k + math.cos(a) * w)
    c.poly([p(-13, 0), p(-3, -6), p(15, 0), p(-3, 6)], STEEL)
    c.poly([p(-13, 0), p(-3, -6), p(15, 0)] if math.cos(a) > 0 else [p(-13, 0), p(-3, 6), p(15, 0)], WHITE if i % 2 else CREAM)
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (10, 20, 13)[i]
    for a in range(4):
        tongue(c, OX, OY, a * math.pi / 2, r * (1.3 if a % 2 else 1), 4, 0, (CYAN, WHITE))
    c.dot(OX, OY, 5, lambda X, Y: np.abs(X - OX) + np.abs(Y - OY) < 4, WHITE)
    c.ink(INK)
    return c


def main():
    counts = {'slit': (slit, 5), 'scythes': (scythes, 10), 'pane': (pane, 2), 'line': (line, 5), 'burst': (burst, 7), 'spark': (spark, 4), 'splinter': (splinter, 4), 'glint': (glint, 3)}
    bake('silent-line', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'upper': [(half_, True, i) for i in range(5)], 'lower': [(half_, False, i) for i in range(5)]})


if __name__ == '__main__':
    main()
