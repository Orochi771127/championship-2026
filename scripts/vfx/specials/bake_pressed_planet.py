"""Bakes the pressed planet of the bean-star cub's special (GR40, move 614) into the pixel part pack `pressed-planet`.

    python scripts/vfx/specials/bake_pressed_planet.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  planet            a small planet with a ring: comes together (2), turns (3), is pressed and glows (3); 8
  press             one of the two crescents of star power that press it, on its left: comes (1), presses (2), bursts (1); 4
  star              what is left of it: a tiny, blinding star (4)
  giant, hoop       the planet at its full size and the near half of its ring: springs open (2), white hot (1), turns (3), cracks
                    (1), goes to pieces (3); 10 each
  burst             the blow, hollow (7)
  rock, mote        its pieces (6) and star dust (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, UMBER, BROWN, OCHRE, AMBER, HONEY, CREAM = rgb('1e1218', '4a2a2c', '86502e', 'c47c30', 'f0aa3c', 'ffd477', 'fff0c4')
WINE, DUSK, FAWN, SAND = rgb('3a1e30', '6a4440', 'a8785c', 'dcb48a')
RED, ORANGE, YOLK, WHITE = rgb('b8401c', 'f07a20', 'ffe668', 'fffdec')
GROUND, SEA = np.array((WINE, UMBER, BROWN, OCHRE, AMBER, HONEY, CREAM)), np.array((INK, WINE, UMBER, DUSK, FAWN, SAND, CREAM))
WARM = np.array((UMBER, RED, ORANGE, AMBER, YOLK, WHITE, WHITE))
HOT = np.array((ORANGE, AMBER, YOLK, YOLK, WHITE, WHITE, WHITE))
LIGHT = np.array((-.52, -.6, .61))
TILT, FLAT, SLOPE = .36, .27, math.radians(-15)


def spots(count, seed, small, large):
    rng = random.Random(seed)
    out = []
    while len(out) < count:
        z, a = rng.uniform(-.9, .9), rng.uniform(0, math.tau)
        p, r = np.array((math.cos(a) * math.sqrt(1 - z * z), z, math.sin(a) * math.sqrt(1 - z * z))), rng.uniform(small, large)
        if all(math.acos(max(-1, min(1, float(p @ q)))) > r + s for q, s in out):
            out.append((p, r))
    return out


CRATERS = spots(22, 3, .1, .27)


def globe(c, r, turn, heat=0, squeeze=1.0, cracks=0.0):
    """A ball with craters and dark plains that turns about a leaning axis, lit from the upper left."""
    x, y = (XX - OX) / (r * squeeze), (YY - OY) / (r * (2 - squeeze))
    on = x * x + y * y < 1
    z = np.sqrt(np.maximum(0, 1 - x * x - y * y))
    lit = x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]
    # To the ball's own places.
    u, v = x * math.cos(TILT) + y * math.sin(TILT), -x * math.sin(TILT) + y * math.cos(TILT)
    p = np.stack([u * math.cos(turn) + z * math.sin(turn), v, -u * math.sin(turn) + z * math.cos(turn)])
    rise = np.zeros_like(x)
    for q, s in CRATERS:
        d = np.arccos(np.clip(np.tensordot(q, p, 1), -1, 1)) / s
        # Which side of the bowl: the wall towards the light is dark, the other one catches it.
        qx, qz = q[0] * math.cos(turn) - q[2] * math.sin(turn), q[0] * math.sin(turn) + q[2] * math.cos(turn)
        cx, cy = qx * math.cos(TILT) - q[1] * math.sin(TILT), qx * math.sin(TILT) + q[1] * math.cos(TILT)
        slope = ((x - cx) * LIGHT[0] + (y - cy) * LIGHT[1]) / (np.hypot(x - cx, y - cy) + 1e-6)
        rise = np.where(d < .74, -1, rise)
        rise = np.where((d < .74) & (d > .42) & (slope > .1), -2, rise)
        rise = np.where((d >= .74) & (d < 1) & (slope > -.1), 1, rise)
        rise = np.where((d >= .74) & (d < 1) & (slope < -.45), -1, rise)
        rise = np.where((d < .74) & (d > .46) & (slope < -.35), 0, rise)
    plain = np.sin(p[0] * 3.1 + 1.2 * np.sin(p[1] * 3)) + np.sin(p[2] * 3.7 + p[1] * 2) + .35 * np.sin(p[0] * 9 + p[1] * 7) > .75
    tone = np.clip(np.digitize(lit, (-.28, .02, .3, .58, .86)) + rise, 0, 6).astype(int)
    colour = np.where(plain[..., None], SEA[tone], GROUND[tone])
    if heat:
        colour = (WARM if heat == 1 else HOT)[np.clip(tone + (1 if heat == 3 else 0), 0, 6)]
    c.rgb[on], c.on[on] = colour[on], True
    # The glow of the air along the lit edge.
    edge = on & (x * x + y * y > (1 - 3 / r) ** 2) & (lit > -.05)
    c.put(edge, HONEY if not heat else WHITE)
    if cracks:
        gap = ~shards(cracks, r * .5, 5) & on
        c.put(grown(gap) & on, ORANGE)
        c.put(gap, YOLK)
    return on


def ring(c, r, near, turn, heat=0):
    x, y = XX - OX, YY - OY
    u, v = x * math.cos(SLOPE) + y * math.sin(SLOPE), (-x * math.sin(SLOPE) + y * math.cos(SLOPE)) / FLAT
    d = np.hypot(u, v) / r
    half = v > 0 if near else v <= 0
    rows = ((1.3, 1.78, INK), (1.32, 1.42, FAWN), (1.42, 1.5, SAND), (1.53, 1.68, AMBER), (1.56, 1.62, HONEY), (1.68, 1.76, OCHRE)) if not heat else ((1.3, 1.78, RED), (1.33, 1.75, YOLK), (1.42, 1.66, WHITE))
    for a, b, tone in rows:
        c.put((d > a) & (d < b) & half, tone)
    # Lumps of ice and stone in it that go round.
    if not heat:
        a = np.arctan2(v, u) - turn
        c.put((d > 1.33) & (d < 1.5) & half & (np.sin(a * 17) > .86), CREAM)
        c.put((d > 1.54) & (d < 1.75) & half & (np.sin(a * 23 + 1) > .88), CREAM if near else SAND)
        c.put((d > 1.54) & (d < 1.75) & half & (np.sin(a * 23 + 2.6) > .9), BROWN)


def planet(i):
    c = Canvas()
    heat, squeeze = (0, 0, 0, 0, 0, 1, 2, 3)[i], (1, 1, 1, 1, 1, .92, .84, .78)[i]
    ring(c, 50, False, i * .5, heat > 1)
    globe(c, 50, i * .42, heat, squeeze, .1 if heat == 1 else 0)
    ring(c, 50, True, i * .5, heat > 1)
    if i < 2:
        c.on &= shards((.62, .3)[i], 17, 2)
    c.ink(INK if heat < 2 else RED)
    return c


def star_shape(c, x, y, r, tones, slim=1.0, turn=0.0):
    """Four long points and four short ones."""
    for share, tone in tones:
        for a, long in ((0, 1), (math.pi / 4, .62)):
            ca, sa = math.cos(a + turn), math.sin(a + turn)
            u, v = np.abs((XX - x) * ca + (YY - y) * sa), np.abs(-(XX - x) * sa + (YY - y) * ca)
            c.put(np.sqrt(u) + np.sqrt(v) < np.sqrt(r * share * long) * 1.04, tone)
        c.put(np.hypot(XX - x, YY - y) < r * share * .3 * slim, tone)


def press(i):
    """A crescent on the left, open to the right, with a star for a boss."""
    c = Canvas()
    for grow, tone in ((0, BROWN), (3, OCHRE), (6, AMBER), (10, HONEY), (14, CREAM)):
        r0, r1 = 70 - grow, 62 + grow * .55
        c.put((np.hypot(XX - OX - 16, YY - OY) < r0) & (np.hypot(XX - OX - 38, YY - OY) > r1) & (XX < OX + 14 - grow), tone)
    for up in (-1, 1):  # two more thin ones behind it: the pressure
        r = 84
        c.put((np.hypot(XX - OX - 16, YY - OY) < r) & (np.hypot(XX - OX - 24, YY - OY) > r - 4) & (np.abs((YY - OY) * up - 34 - 6 * (i % 2)) < 22), AMBER if i % 2 else HONEY)
    s = Canvas()
    star_shape(s, OX - 44, OY, 34 + 5 * (i % 2), ((1, ORANGE), (.7, YOLK), (.44, WHITE)))
    c.put(grown(s.on), INK)
    c.put(s.on, INK)
    c.rgb[s.on] = s.rgb[s.on]
    if i in (0, 3):
        c.on &= shards(.42, 15, 4 + i)
    c.ink(INK)
    return c


def star(i):
    c = Canvas()
    star_shape(c, OX, OY, (44, 54, 48, 60)[i], ((1, RED), (.86, AMBER), (.64, YOLK), (.42, WHITE)), 1.25, (0, .1, 0, -.1)[i])
    c.ink(UMBER)
    return c


SIZE, LOST = (.46, .86, 1.08, 1, 1, 1, 1, 1, 1, 1), (0, 0, 0, 0, 0, 0, 0, .3, .58, .84)


def giant(i):
    c = Canvas()
    r, heat = 106 * SIZE[i], (3, 3, 2, 0, 0, 0, 0, 0, 0, 0)[i]
    ring(c, r, False, i * .16, heat > 1)
    globe(c, r, .3 + max(i, 3) * .16, heat, 1, .16 if i > 5 else 0)
    if i > 6:
        c.on &= shards(LOST[i], 44, 5)
    c.ink(INK if heat < 2 else RED)
    return c


def hoop(i):
    c = Canvas()
    heat = i < 3
    ring(c, 106 * SIZE[i], True, i * .16, heat)
    if i > 6:
        c.on &= shards(LOST[i], 26, 9)
    c.ink(INK if not heat else RED)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (60, 92, 98, 104, 110, 115, 119)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.06, .06)
        arm = k % 5 == 0
        start, long = r * (.1 if i < 2 else .54 + .06 * i), r * ((1.04 if arm else rng.uniform(.4, .7)) if i < 4 else .62 if arm else .4)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .9, a, long, (17, 19, 17, 13, 10, 7, 4)[i] * (1.2 if arm else .9), 0, (RED, AMBER, WHITE) if arm else ((BROWN, AMBER, CREAM) if k % 2 else (RED, ORANGE, YOLK)))
    if i < 2:
        star_shape(c, OX, OY, r * 1.5, ((.8, YOLK), (.6, WHITE)), 1.4)
    c.ink(INK)
    return c


def rock(i):
    """A lump with facets that turns over; one side of it is still hot."""
    c, rng = Canvas(), random.Random(21)
    turn = i / 6 * math.tau
    rim = [(math.cos(k / 8 * math.tau + turn) * (15 + rng.uniform(-3.5, 5)), math.sin(k / 8 * math.tau + turn) * (15 + rng.uniform(-3.5, 5))) for k in range(8)]
    hub = (math.cos(turn + 1) * 3 - 2, math.sin(turn + 1) * 3 - 2)
    for k in range(8):
        a, b = rim[k], rim[(k + 1) % 8]
        n = np.array((a[0] + b[0], a[1] + b[1]))
        lit = float(n @ LIGHT[:2] / np.linalg.norm(n))
        tone = (RED, ORANGE)[k % 2] if k in (2, 3) else (UMBER, BROWN, OCHRE, AMBER, HONEY)[int(np.digitize(lit, (-.5, -.1, .3, .62)))]
        c.poly([(OX + p[0], OY + p[1]) for p in (hub, a, b)], tone)
        if k in (2, 3):
            c.poly([(OX + p[0], OY + p[1]) for p in (hub, ((a[0] + hub[0]) / 2, (a[1] + hub[1]) / 2), ((b[0] + hub[0]) / 2, (b[1] + hub[1]) / 2))], YOLK)
    c.ink(INK)
    return c


def mote(i):
    c = Canvas()
    star_shape(c, OX, OY, (17, 13, 10, 7)[i], ((1, OCHRE), (.72, HONEY), (.45, WHITE)))
    c.ink(INK)
    return c


def main():
    counts = {'planet': (planet, 8), 'press': (press, 4), 'star': (star, 4), 'giant': (giant, 10), 'hoop': (hoop, 10), 'burst': (burst, 7), 'rock': (rock, 6), 'mote': (mote, 4)}
    bake('pressed-planet', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
