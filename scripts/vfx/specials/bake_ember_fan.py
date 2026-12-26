"""Bakes the folding fan of the dawn-flame giant bird's special (MA48, move 247) into the pixel part pack `ember-fan`.

    python scripts/vfx/specials/bake_ember_fan.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  fan               a folding fan of its own wing feathers on golden ribs, a sun for a rivet; the pivot is 80 above the rivet:
                    shut (1), opens (3), stands and burns (2), leans to the right (2), white hot (1), its feathers leave (4); 13
  band              a band of fire that a sweep leaves behind, from the upper right to the lower left: is drawn (3), burns (2); 5
  bow               both bands tied to a bow: is pulled tight (2), white (1), burns (2), burns up (4); 9
  burst             the blow: fire, hollow (7)
  plume, ember      loose feathers (6), sparks (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, ease, grown, near_line, rgb, tongue

INK = rgb('1c0e12')[0]
CREAM = rgb('d8a878', 'f6dcb4', 'fff4dc')
UMBER = rgb('24161e', '40282e', '64444a')
RED = rgb('a82418', 'e23c20', 'ff6a3a')
ORANGE = rgb('d86010', 'f88c1c', 'ffb03c')
YELLOW = rgb('f0a01c', 'ffc63c', 'ffe684')
WHITE = rgb('ffd460', 'fff0a8', 'ffffff')
GOLD = rgb('8a5010', 'd8921c', 'ffc83c', 'ffe88c', 'fffbe0')
FLAME, PALE = rgb('d83418', 'f8781c', 'ffc83c'), rgb('f8781c', 'ffc83c', 'fff6c0')
RIVET, LONG = OY + 80, 178


def plume(c, x, y, angle, long, wide, hot=False, curl=0.0, flame=0.0, phase=0.0):
    """One wing feather, root at (x, y): cream, dark, red, orange, a yellow tip; its left half is the light one."""
    if long < 8:
        return
    ux, uy = math.cos(angle), math.sin(angle)
    if flame:
        f = Canvas()
        for turn, size in ((-.05, .8), (.045, .72), (0, 1)):
            tongue(f, x + ux * long * .82, y + uy * long * .82, angle + turn + .03 * math.sin(phase + angle * 3), long * .18 + flame * size, wide * .72, 5 * math.sin(phase + angle * 7), PALE if hot else FLAME)
        c.put(grown(f.on), INK)
        c.rgb[f.on], c.on[f.on] = f.rgb[f.on], True
    s = Canvas()
    k = ((XX - x) * ux + (YY - y) * uy) / long
    q = np.clip(k, 0, 1)
    side = -(XX - x) * uy + (YY - y) * ux - curl * q * q
    half = wide * np.where(q < .74, .3 + .7 * np.sin(np.clip(q / .74, 0, 1) * math.pi / 2), np.sqrt(np.clip(1 - (np.maximum(q - .74, 0) / .26) ** 2.2, 0, 1)))
    half = np.where((np.abs((q * 9 + .5 * np.sign(side)) % 1 - .5) < .07) & (q > .4) & (q < .9), half - 2.4, half)  # small gaps in its edge
    on = (k >= 0) & (k <= 1) & (np.abs(side) <= half)
    lit = 1 if (-uy * -.6 + ux * -.8) > 0 else -1
    u = side * lit / np.maximum(half, 1)
    zone = q + .1 * np.abs(u) - .05
    for lo, tones in ((-1, CREAM), (.27, UMBER), (.41, RED), (.64, ORANGE), (.83, YELLOW)):
        if hot:
            tones = {id(CREAM): WHITE, id(UMBER): RED, id(RED): ORANGE, id(ORANGE): YELLOW, id(YELLOW): WHITE}[id(tones)]
        at = on & (zone > lo)
        s.put(at, tones[0])
        s.put(at & (u > -.3), tones[1])
        s.put(at & (u > .48), tones[2])
    s.put(on & (np.abs(side) < 1.1) & (q < .88), RED[0] if not hot else YELLOW[1])
    c.put(grown(s.on), INK)
    c.rgb[s.on], c.on[s.on] = s.rgb[s.on], True


def sun(c, x, y, r, hot=False, spin=0.0):
    """The sun of its breast."""
    s = Canvas()
    for k in range(12):
        a = k / 12 * math.tau + spin
        far, w = r * (1.75 if k % 2 == 0 else 1.45), .2
        p = lambda d, b: (x + math.cos(a + b) * d, y + math.sin(a + b) * d)
        s.poly([p(r * .8, -w), p(far, 0), p(r * .8, w)], GOLD[1] if not hot else GOLD[3])
        s.poly([p(r * .8, -w), p(far, 0), p(r * .8, 0)], GOLD[2] if not hot else GOLD[4])
    c.put(grown(s.on), INK)
    c.rgb[s.on], c.on[s.on] = s.rgb[s.on], True
    disc(c, x, y, r + 1.4, ((1, INK),))
    disc(c, x, y, r, ((1, GOLD[1]), (.86, GOLD[2])))
    disc(c, x - r * .12, y - r * .12, r * .62, ((1, GOLD[3]), (.6, GOLD[4])))


def fan(i):
    c = Canvas()
    spread = (.05, .34, .7, 1.04, 1, 1, .96, 1, 1.02, 1, 1, 1, 1)[i]
    lean = math.radians((0, 0, 0, 0, 0, 0, 24, 46, 0, 0, 0, 0, 0)[i])
    hot, burn = i == 8, (0, 0, 8, 18, 15, 18, 13, 12, 22, 10, 7, 4, 0)[i]
    gone, n = max(0, i - 8) / 5.4, 11
    rng = np.random.default_rng(4)
    luck = rng.random(n)
    order = range(n) if lean >= 0 else range(n - 1, -1, -1)
    for k in order:  # the feathers, each over the one before it
        u = (k / (n - 1) - .5) * 2
        a = -math.pi / 2 + u * 1.2 * spread + lean
        t = min(1, max(0, gone * 1.6 - luck[k] * .6))
        r = 52 + 70 * t
        long = (LONG - 52 - 9 * u * u + (4 if k % 2 else 0)) * (1 - t) ** .7
        if t < .94:
            plume(c, OX + math.cos(a) * r, RIVET + math.sin(a) * r + 60 * t * t, a + t * u * .9, long, (18.5 if spread > .3 else 12) * (1 - .5 * t), hot, 0, burn * (1 + .3 * math.sin(k * 2.3 + i * 1.9)), i * 1.7)
    if gone < .8:
        for k in range(n):  # golden ribs with a rail that joins them
            u = (k / (n - 1) - .5) * 2
            a = -math.pi / 2 + u * 1.2 * spread + lean
            far = 66 * (1 - gone)
            x, y = OX + math.cos(a) * far, RIVET + math.sin(a) * far
            near_line(c, OX, RIVET, x, y, 5.2, INK)
            near_line(c, OX, RIVET, x, y, 3.6, GOLD[1])
            near_line(c, OX - 1, RIVET - 1, x - 1, y - 1, 1.4, GOLD[3])
            disc(c, x, y, 7.4, ((1, INK), (.8, GOLD[2])))
            disc(c, x - 1, y - 1, 3, ((1, GOLD[4]),))
        sun(c, OX, RIVET, 17 * (1 - gone * .6), hot, i * .13)
    c.ink(INK)
    return c


FIRE = [RED[0], FLAME[0], FLAME[1], FLAME[2], YELLOW[2]]
WARM = [FLAME[0], FLAME[1], FLAME[2], YELLOW[2], WHITE[2]]


def teeth(v, lean=1.0):
    """The edge of a fire: tongues that rise slowly and fall off sharply; `v` counts them."""
    t = (v * lean) % 1
    n = np.floor(v * lean)
    return np.minimum(t / .72, (1 - t) / .28) ** 1.5 * (.62 + .38 * np.sin(n * 2.4))


def band(i):
    """A stroke of fire, thick at its head (lower left), torn along its upper edge."""
    c = Canvas()
    end = (.4, .74, 1, 1, 1)[i]
    thin = 1 if i < 3 else .92
    tones = WARM if i == 2 else FIRE
    t = (OX + 150 - XX) / 300 / end  # 0 at the upper right, 1 at its head
    q = np.clip(t, 0, 1)
    way = q * end * math.pi
    mid = OY - 80 * np.cos(way) + 8 * np.sin(way * 2)
    half = 31 * thin * (np.sin(np.clip(q * .8, 0, 1) * math.pi) ** .8 if i < 3 else np.sin(q * math.pi) ** .7) * np.where(q > .9, np.sqrt(np.clip(1 - ((np.maximum(q, .9) - .9) / .1) ** 2, 0, 1)), 1)
    v = (mid - YY) / np.maximum(half, .5)  # up is positive
    up = .62 + .95 * teeth(XX / 34 + i * .37, -1) * np.clip(q * 5, 0, 1)
    low = -.7 - .34 * teeth(XX / 52 + i * .5 + .3, -1)
    on = (t > 0) & (t < 1) & (half > 1.4) & (v < up) & (v > low)
    deep = np.minimum((up - v) / 1.1, (v - low) / .72)  # how far inside
    flow = .13 * np.sin(XX * .045 + v * 3.4 + i) + .06 * np.sin(XX * .11 - v * 5)
    for lo, tone in zip((-1, .16, .36, .62, .9), tones):
        c.put(on & (deep + flow * (lo > 0) > lo), tone)
    streak = (np.abs(v - .1 - .3 * np.sin(XX * .02 + 1)) < .06) | (np.abs(v + .3 + .1 * np.sin(XX * .03)) < .05)
    c.put(on & streak & (np.sin(XX * .06 + i * 2) > -.2) & (q > .12) & (q < .9), tones[4])
    c.ink(INK)
    return c


def sheaf(c, angle, spread, far, count, phase, tones, side, left=1.0, hole=False, fork=False):
    """A loop or a tail of the bow: fire that comes out of the knot in folds, with a torn edge."""
    x, y = (XX - OX) * side, YY - OY
    r, a = np.hypot(x, y), np.arctan2(y, x) - angle
    k = a / spread
    edge = far * np.clip(1 - np.abs(k) ** 2.6, 0, 1) ** .5 * (.8 + .22 * teeth(k * count / 2 + phase, 1))
    if fork:
        edge *= .74 + .3 * np.abs(k) ** .8
    on = (np.abs(k) < 1) & (r < edge)
    f = r / np.maximum(edge, 1)
    fold = np.sin(k * 6.2 + .7)
    if left < 1:  # it burns up from the knot outwards, in tongues
        on &= f > (1 - left) * 1.15 + .2 * teeth(k * count / 2 + phase * 2 + .3)
    heat = np.minimum((1 - f) * 3.1, 1.02 - .34 * (f < .34) * (1 - f / .34)) + .2 * fold * np.clip(1.25 - f, 0, 1) - .16 * np.clip(np.abs(k) - .5, 0, 1)
    c.put(grown(on), INK)
    for lo, tone in zip((-9, .22, .5, .78, 1.02), tones):
        c.put(on & (heat > lo), tone)
    crease = (np.abs(k * 3 - np.round(k * 3)) * r * spread / 3 < 1.1) & (f < .62) & (f > .16) & (np.abs(k) < .9)
    c.put(on & crease, tones[0])
    if hole and left == 1:  # one looks into the loop
        u, v = (x * math.cos(angle) + y * math.sin(angle) - far * .5) / (far * .27), (-x * math.sin(angle) + y * math.cos(angle)) / (far * .15)
        eye = np.hypot(u, v / np.clip(.55 + .45 * u, .2, 1))
        c.put(eye < 1.12, tones[0])
        c.put(eye < 1, UMBER[1])
        c.put((eye < 1) & (v < -.1 - .3 * u), RED[0])
        c.put((eye < 1) & (v < -.42 - .2 * u), RED[1])


def bow(i):
    c = Canvas()
    tight = (.66, 1.04, 1, .97, 1, 1.02, 1.04, 1.06, 1.08)[i]
    left = (1, 1, 1, 1, 1, .84, .66, .5, .36)[i]
    tones, phase = WARM if i in (1, 2) else FIRE, i * .36
    for side in (-1, 1):
        sheaf(c, 1.02, .27, 138 * tight, 5, phase + .4, tones, side, left, False, True)
    for side in (-1, 1):
        sheaf(c, -.24, .82, 176 * tight, 9, phase, tones, side, left, True)
    if left > .6:
        r = 25 * tight * left
        for share, dx, tone in ((1.12, 0, INK), (1, 0, tones[0]), (.88, -.06, tones[1]), (.7, -.12, tones[2]), (.46, -.18, tones[3]), (.2, -.24, tones[4])):
            c.dot(OX + dx * r, OY + dx * r, r * 1.5, lambda X, Y: np.abs((X - OX - dx * r) / 1.05) ** 2.6 + np.abs((Y - OY - dx * r) / 1.25) ** 2.6 < (r * share) ** 2.6, tone)
        for x in (-.36, .3):
            near_line(c, OX + x * r, OY - r * .8, OX + x * r * .6, OY + r * .8, 1.2, tones[0])
    if left < 1:
        c.on &= shards((1 - left) * .9, 34, 6)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(31)
    r = (46, 80, 90, 100, 108, 115, 120)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.1, .1)
        start, big = r * (.2 if i < 2 else .58 + .06 * i), k % 4 == 0
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a + .2, r * rng.uniform(.5, .74) * (1.25 if big else 1) * (1 if i < 4 else .66), (18, 20, 16, 13, 10, 7, 4)[i], 12, FLAME if i < 5 else (RED[0], ORANGE[1]))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        lobes = .84 + .16 * np.cos(a * 9 + i)
        for share, tone in ((.8, FLAME[1]), (.68, YELLOW[1]), (.5, WHITE[2])):
            c.put(d < r * share * lobes, tone)
    c.ink(INK)
    return c


def loose(i):
    c, a = Canvas(), i * math.tau / 6 + .4
    long = (44, 40, 36, 44, 40, 36)[i]
    plume(c, OX - math.cos(a) * long / 2, OY - math.sin(a) * long / 2, a, long, (9, 6.5, 5, 9, 6.5, 5)[i], False, 7, 7, i)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 5, 3.8, 2.6)[i]
    for share, tone in ((1, FLAME[0]), (.74, FLAME[2]), (.4, WHITE[2])):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'fan': (fan, 13), 'band': (band, 5), 'bow': (bow, 9), 'burst': (burst, 7), 'plume': (loose, 6), 'ember': (ember, 4)}
    bake('ember-fan', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
