"""Bakes the carousel of light of the dawn-blade steed's special (MA58, move 265) into the pixel part pack `light-carousel`.

    python scripts/vfx/specials/bake_light_carousel.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  back              a carousel round the foe, seen a little from above: floor and roof with a golden horn on top, and winged
                    unicorns on the poles behind the foe; the pivot is 100 above the floor: rises (3), turns by a sixth of a
                    round (6), turns bright and fast (3), goes to pieces (3); 15
  front             what of it is before the foe: the rim of the floor and thin poles, unicorns only at its sides; the same 15
  horse             one unicorn, big, all light: gathers (1), leaps (2), dives (1), thrusts its horn (2), turns to light (3); 9
  burst             the blow: long rays and feathers of light, hollow (7)
  star, feather     what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, PLUM, TAN, SHELL, IVORY, WHITE = rgb('2a1a3a', '7c6486', 'c4a8a8', 'ecd4c4', 'fff2e0', 'ffffff')
RUST, BRASS, GOLD, SUN, PALE = rgb('8a4a1c', 'c8842c', 'f6b244', 'ffd876', 'fff4c4')
WINE, ROSE, CORAL, PEACH, BLUSH = rgb('8c2c4c', 'cc4a5a', 'f87c70', 'ffaa94', 'ffd8c8')
NAVY, ROYAL, BLUE, SKY, ICE = rgb('24408c', '3868cc', '5a9cf4', '98ccfc', 'd8f0ff')
COAT, GILT, RED, AZURE = (TAN, SHELL, IVORY, WHITE, WHITE), (RUST, BRASS, GOLD, SUN, PALE), (WINE, ROSE, CORAL, PEACH, BLUSH), (NAVY, ROYAL, BLUE, SKY, ICE)
GLOW = (GOLD, SUN, PALE, WHITE, WHITE)
UP, NEAR = .94, .34
VIEW = np.array(((1, 0, 0), (0, -UP, NEAR), (0, NEAR, UP)))
LIGHT = np.array((-.48, -.64, .6))
FLOOR, R, EAVE, TOP = OY + 100, 120, 170, 236  # the floor's middle; how wide; how high the roof begins and ends
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)


class Scene:
    """Round solids in a few flat tones with a dark line where one ends before another."""

    def __init__(self):
        self.deep, self.who, self.rgb = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8)

    def egg(self, at, axes, tones, who):
        a, m = VIEW @ np.asarray(at, float), np.linalg.inv(VIEW @ np.asarray(axes, float).T)
        reach = np.abs(VIEW @ np.asarray(axes, float).T).max() * 1.75 + 2
        x0, x1, y0, y1 = (int(np.clip(v, 0, 440)) for v in (OX + a[0] - reach, OX + a[0] + reach, FLOOR + a[1] - reach, FLOOR + a[1] + reach))
        if x1 <= x0 or y1 <= y0:
            return
        box = np.s_[y0:y1, x0:x1]
        dx, dy = XX[box] - OX - a[0], YY[box] - FLOOR - a[1]
        k = m[:, 0, None, None] * dx + m[:, 1, None, None] * dy
        g = m[:, 2]
        qa, qb, qc = g @ g, 2 * np.tensordot(g, k, 1), (k * k).sum(0) - 1
        root = qb * qb - 4 * qa * qc
        on = root > 0
        d = (-qb + np.sqrt(np.maximum(root, 0))) / (2 * qa)
        on &= d + a[2] > self.deep[box]
        n = np.tensordot(m.T, k + g[:, None, None] * d, 1)
        lit = np.tensordot(LIGHT, n / (np.linalg.norm(n, axis=0) + 1e-9), 1)
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = (d + a[2])[on], who, np.array(tones)[np.digitize(lit, (-.2, .2, .56, .86))][on]

    def spike(self, at, way, long, r, who, tones, bend=(0, 0, 0), fat=.8, thin=.6):
        """Balls that get smaller along a bent line."""
        at, way, bend = np.asarray(at, float), unit(way), np.asarray(bend, float)
        steps = max(5, int(long / 1.6))
        for j in range(steps):
            k = j / steps
            self.egg(at + way * long * k + bend * k * k, np.eye(3) * max(r * (1 - k) ** fat, thin), tones(k) if callable(tones) else tones, who)

    def canvas(self, ink=INK):
        c, on = Canvas(), self.who > 0
        line = np.zeros_like(on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            other, deep = np.roll(self.who, step, axis), np.roll(self.deep, step, axis)
            line |= on & (other > 0) & (other != self.who) & (deep > self.deep + 2)
        c.rgb[on], c.on[on] = self.rgb[on], True
        c.put(line, ink)
        c.ink(INK)
        return c


def unicorn(s, at, yaw, k, who, pitch=0.0, run=0, light=False):
    """A winged unicorn; `yaw`: which way it looks (0 right, 90 to the viewer), `run`: 0 as on a carousel, 1 gathered, 2 stretched."""
    a, p, at = math.radians(yaw), math.radians(pitch), np.asarray(at, float)
    f0, S = np.array((math.cos(a), 0, math.sin(a))), np.array((-math.sin(a), 0, math.cos(a)))
    F, U = f0 * math.cos(p) + np.array((0, math.sin(p), 0)), np.array((0, math.cos(p), 0)) - f0 * math.sin(p)
    way = lambda f, u, t=0: F * f + U * u + S * t
    pos = lambda f, u, t=0: at + way(f, u, t) * k
    egg = lambda f, u, t: np.array((F * f, U * u, S * t)) * k
    coat, gilt, red, blue = (GLOW, GLOW, (GOLD, PEACH, BLUSH, WHITE, WHITE), (SKY, SKY, ICE, WHITE, WHITE)) if light else (COAT, GILT, RED, AZURE)
    s.egg(pos(0, 0), egg(21, 11, 9.5), coat, who)
    s.egg(pos(13, 2), egg(11, 12, 9.6), coat, who)
    s.egg(pos(-14, 1), egg(12, 12, 10), coat, who)
    s.spike(pos(15, 6), way(.62, 1), 24 * k, 8.4 * k, who, coat, fat=.35)
    s.egg(pos(30, 28), np.array((way(.92, -.4) * 9.5, way(.4, .92) * 6, S * 5.2)) * k, coat, who + 1)
    s.egg(pos(38, 24), egg(5, 4.2, 4), coat, who + 1)
    s.egg(pos(32.3, 29.3, 4.5), egg(1.7, 2.5, 1.2), (NAVY, NAVY, NAVY, ROYAL, SKY), who + 1)
    s.egg(pos(32.5, 29.5, -4.6), egg(1.7, 2, 1.2), (NAVY,) * 5, who + 1)
    s.spike(pos(33, 33), way(1, .82), 25 * k, 2.9 * k, who + 2, lambda q: gilt if int(q * 9) % 2 else (gilt[1], gilt[2], gilt[3], gilt[4], WHITE), fat=.8)
    for t in (-3, 3):
        s.spike(pos(24, 33, t), way(-.1, 1, t * .06), 9 * k, 2.6 * k, who + 1, coat)
    for j, (f, u) in enumerate(((25, 35), (20, 30), (16, 23), (12, 16))):  # mane in two colours
        s.spike(pos(f, u), way(-1, .15 - .16 * j), (15 + 2 * j) * k, 5 * k, who + 3 + j % 2, blue if j % 2 else red, way(-3, -9) * k)
    for j, tones in enumerate((blue, red, blue)):
        s.spike(pos(-24, 5 - j * 2), way(-1, .5 - .35 * j), (30 - 3 * j) * k, 5.4 * k, who + 5 + j % 2, tones, way(-6, -22 + 3 * j) * k)
    legs = {0: ((13, .75, -.7, .1, -1), (10, .35, -1, -.5, -.9), (-15, -.3, -1, -.75, -.6), (-18, -.7, -.8, -.4, -1)), 1: ((14, .9, -.3, -.4, -1), (11, .7, -.6, -.6, -.9), (-13, .2, -1, .7, -.7), (-16, 0, -1, .5, -.9)), 2: ((14, 1, -.25, 1, -.1), (11, .9, -.5, 1, -.3), (-16, -1, -.35, -1, -.2), (-18, -.9, -.6, -1, -.4))}[run]
    for j, (f, f1, u1, f2, u2) in enumerate(legs):
        t = 5 if j % 2 else -5
        knee = pos(f, -5, t) + unit(way(f1, u1)) * 13 * k
        s.spike(pos(f, -5, t), way(f1, u1), 14 * k, 5.4 * k, who + 7 + j, coat, fat=.4, thin=2 * k)
        s.spike(knee, way(f2, u2), 13 * k, 3.4 * k, who + 7 + j, coat, fat=.2, thin=1.6 * k)
        s.egg(knee + unit(way(f2, u2)) * 13 * k, np.eye(3) * 3.5 * k, gilt, who + 7 + j)
    for t in (-1, 1):  # wings
        for j in range(5):
            s.spike(pos(5 - j * 3.4, 7, t * 7), way(-.42 - .24 * j, 1.05 - .22 * j, t * .45), (37 - 4 * j) * k, 4.6 * k, who + 12 + (t > 0) * 5 + j, gilt if j == 0 else lambda q: coat if q < .55 else blue, way(-9, 3) * k, fat=.6)


def ring(r, up, a):
    return OX + math.cos(a) * r, FLOOR - up * UP + math.sin(a) * r * NEAR


def pole(c, a, low, high, wide, bright):
    x, y = ring(R * .8, 0, a)
    for w, tone in ((wide + 1.4, INK), (wide, BRASS if not bright else GOLD), (wide * .5, SUN if not bright else WHITE)):
        near_line(c, x - (wide * .3 if tone is not INK and w < wide else 0), y - low, x - (wide * .3 if tone is not INK and w < wide else 0), y - high, w, tone)
    for k in range(int((high - low) / 9)):  # its twist
        if not bright:
            near_line(c, x - wide * .7, y - low - k * 9 - 6, x + wide * .7, y - low - k * 9 - 2, .7, RUST)


#        how far the round is on (in sixths of a round), how high poles and roof are up, how bright, how much is gone
STAGE = ((0, 0, False, 0), (.2, .45, False, 0), (.5, 1.04, False, 0), *((k / 6, 1, False, 0) for k in range(6)), *((k / 3, 1, True, 0) for k in range(3)), (0, 1, True, .24), (.33, 1, True, .52), (.66, 1, True, .78))


def horses(turn, rise, bright, front):
    """Where the six of them are; before the foe only those at the sides are seen, the others have shrunk to light."""
    out = []
    for k in range(6):
        a = (k + turn + .25) / 6 * math.tau
        near = math.sin(a) > 0
        if near != front:
            continue
        size = 1.0 if not near else max(0.0, min(1.0, (abs(math.cos(a)) - .52) * 3.4))
        out.append((a, size, 80 + 11 * math.sin(3 * a)))
    return sorted(out, key=lambda q: math.sin(q[0]))


def riders(c, turn, rise, bright, front):
    for a, size, high in horses(turn, rise, bright, front):
        pole(c, a, 0, EAVE * UP * rise, 2.6 if front else 3, bright)
        if size > .25 and rise > .9:
            s = Scene()
            x, z = math.cos(a) * R * .8, math.sin(a) * R * .8
            unicorn(s, (x, high, z), math.degrees(a) + 90, .98 * size, 1, 6 * math.cos(3 * a), 0, False)
            d = s.canvas()
            c.put(d.on, INK)
            c.rgb[d.on] = d.rgb[d.on]
            px, py = ring(R * .8, high + 15, a)
            near_line(c, px, py, px, py - (EAVE - high - 15) * UP * .3, 1.6, SUN)


def panels(c, r, up, deep, a0, a1, n, turn, tones, scallop=0):
    """A band round it, in fields that turn with it; only its near half is seen."""
    m = n * 8
    for k in range(m):
        a, b = a0 + (a1 - a0) * k / m, a0 + (a1 - a0) * (k + 1) / m
        q = ((a - turn * math.tau / 6) / math.tau * n) % 1
        row = tones[int(((a - turn * math.tau / 6) / math.tau * n) % len(tones))]
        lit = math.cos((a + b) / 2 - math.radians(130))
        tone = row[max(0, min(4, int(1.2 + 2.6 * lit)))]
        (x0, y0), (x1, y1) = ring(r, up, a), ring(r, up, b)
        more = scallop * math.sin(q * math.pi) if scallop else 0
        c.poly([(x0, y0), (x1 + 1, y1), (x1 + 1, y1 + deep + more), (x0, y0 + deep + more)], tone)


def back(i):
    turn, rise, bright, gone = STAGE[i]
    c = Canvas()
    # The floor: a round step with stars of light in it.
    for r, up, tone in ((R + 5, -9, INK), (R + 3, -8, BRASS), (R, 0, BRASS), (R - 3, 0, SUN), (R - 8, 0, ROSE if not bright else PEACH), (R - 11, 0, SHELL if not bright else PALE)):
        c.poly([ring(r, up, k / 60 * math.tau) for k in range(60)], tone)
    for k in range(12):
        a = (k + turn * 2) / 12 * math.tau
        c.poly([ring(R - 12, 0, a), ring(R - 12, 0, a + math.tau / 24), ring(26, 0, a + math.tau / 48)], (PEACH if k % 2 else SKY) if not bright else (BLUSH if k % 2 else ICE))
    if rise > .1:
        riders(c, turn, rise, bright, False)
    if rise > .9 or i == 1:
        base = EAVE * rise
        # The roof: a tent in stripes, its hem with a golden edge, a horn on its top.
        n = 72
        for ring_, (r0, u0, r1, u1) in enumerate(((R + 9, base, R * .56, base + 30), (R * .56, base + 30, 8, base + TOP - EAVE))):
            for k in sorted(range(n), key=lambda k: math.sin((k + .5) / n * math.tau)):
                a, b = k / n * math.tau, (k + 1) / n * math.tau
                field = int(((a - turn * math.tau / 6) / math.tau * 12) % 2)
                lit = math.cos((a + b) / 2 - math.radians(140)) + .12 * ring_
                row = ((TAN, SHELL, IVORY, IVORY, WHITE), RED)[field] if not bright else ((SUN, PALE, WHITE, WHITE, WHITE), (CORAL, PEACH, BLUSH, BLUSH, WHITE))[field]
                c.poly([ring(r0, u0, a), ring(r0, u0, b + .02), ring(r1, u1, b + .02), ring(r1, u1, a)], row[max(0, min(4, int(1.4 + 2.4 * lit)))])
        for r, up, tone in ((R * .56, base + 30, BRASS), (R * .56, base + 31.5, SUN)):
            pts = [ring(r, up, math.pi * k / 40) for k in range(41)]
            for p, q in zip(pts, pts[1:]):
                near_line(c, *p, *q, 1.1, tone)
        hem = Canvas()
        panels(hem, R + 9, base, 13, 0, math.pi, 12, turn, (AZURE, AZURE) if not bright else ((BLUE, SKY, ICE, WHITE, WHITE),) * 2, 9)
        c.put(grown(hem.on), INK)
        c.rgb[hem.on] = hem.rgb[hem.on]
        for up, tone, w in ((base - 1, RUST, 2.6), (base, GOLD, 1.8), (base + .6, PALE, .8)):
            pts = [ring(R + 9, up, math.pi * k / 48) for k in range(49)]
            for p, q in zip(pts, pts[1:]):
                near_line(c, *p, *q, w, tone)
        for k in range(12):  # lamps along the hem
            a = (k + .5 + turn * 2) / 12 * math.tau
            if math.sin(a) > 0:
                x, y = ring(R + 9, base - 3, a)
                c.dot(x, y, 5, lambda X, Y: np.hypot(X - x, Y - y) < 4.4, RUST)
                c.dot(x, y, 5, lambda X, Y: np.hypot(X - x, Y - y) < 3.2, SUN if k % 2 == int(turn * 6) % 2 else WHITE)
        x, y = ring(0, base + TOP - EAVE, 0)
        for w, tone in ((11, INK), (9.4, BRASS), (7.6, GOLD), (4, PALE)):
            c.dot(x - (9.4 - w) * .2, y - (9.4 - w) * .2, 12, lambda X, Y: np.hypot(X - x + (9.4 - w) * .2, Y - y + (9.4 - w) * .2) < w, tone)
        c.poly([(x - 7, y - 5), (x, y - 46), (x + 7, y - 5)], INK)
        for k in range(8):
            w0, w1 = 5.4 * (1 - k / 8), 5.4 * (1 - (k + 1) / 8)
            c.poly([(x - w0, y - 6 - k * 4.6), (x + w0, y - 8 - k * 4.6), (x + w1, y - 11.6 - k * 4.6), (x - w1, y - 10.4 - k * 4.6)], SUN if k % 2 else GOLD)
            c.poly([(x - w0, y - 6 - k * 4.6), (x - w0 * .1, y - 7 - k * 4.6), (x - w1 * .1, y - 11 - k * 4.6), (x - w1, y - 10.4 - k * 4.6)], PALE if k % 2 else SUN)
    if gone:
        c.on &= shards(gone, 28, 6)
    c.ink(INK)
    return c


def front(i):
    turn, rise, bright, gone = STAGE[i]
    c = Canvas()
    rim = Canvas()
    panels(rim, R + 3, -1, 11, 0, math.pi, 12, turn, (RED, COAT) if not bright else ((CORAL, PEACH, BLUSH, WHITE, WHITE), (SUN, PALE, WHITE, WHITE, WHITE)))
    c.put(grown(rim.on), INK)
    c.rgb[rim.on] = rim.rgb[rim.on]
    for up, w, tone in ((1, 2.6, RUST), (1.5, 1.8, GOLD), (2, .8, PALE), (-12, 2, BRASS)):
        pts = [ring(R + 3, up, math.pi * k / 48) for k in range(49)]
        for p, q in zip(pts, pts[1:]):
            near_line(c, *p, *q, w, tone)
    if rise > .1:
        riders(c, turn, rise, bright, True)
    if gone:
        c.on &= shards(gone, 22, 9)
    c.ink(INK)
    return c


#        pitch, legs, how high, how much of it is gone
LEAP = ((24, 1, 0), (16, 2, 0), (2, 1, 0), (-16, 1, 0), (-8, 2, 0), (-6, 2, 0), (-6, 2, .22), (-6, 2, .48), (-6, 2, .74))


def horse(i):
    pitch, run, gone = LEAP[i]
    s = Scene()
    unicorn(s, (-14, 98 / UP, 0), 16, 2.5, 1, pitch, run, False)
    c = s.canvas(PLUM)
    # Light streams off its back.
    d, rng = Canvas(), random.Random(i // 2 + 4)
    for k in range(9):
        x, y, long = OX - rng.uniform(40, 74), OY + rng.uniform(-62, 44), rng.uniform(40, 78) * (1 if run == 2 else .6)
        for w, tone in ((4.6, GOLD), (3, SUN), (1.3, WHITE)):
            for q in range(6):
                near_line(d, x - long * q / 6, y + math.sin(q * 1.3 + k) * 3, x - long * (q + 1) / 6, y + math.sin(q * 1.3 + 1.3 + k) * 3, w * (1 - q / 6.5), tone)
    d.ink(BRASS)
    d.put(c.on, INK)
    d.rgb[c.on] = c.rgb[c.on]
    if gone:
        d.on &= shards(gone, 26, 4)
    d.ink(INK)
    return d


def plume(c, x, y, a, long, wide, tones):
    """A feather of light with a shaft."""
    p = lambda k, w: (x + math.cos(a) * long * k - math.sin(a) * wide * w, y + math.sin(a) * long * k + math.cos(a) * wide * w)
    c.poly([p(0, 0), p(.14, -.6), p(.5, -1), p(.8, -.7), p(1, 0), p(.86, .55), p(.72, .4), p(.68, .85), p(.52, .5), p(.46, 1), p(.3, .5), p(.24, .85), p(.12, .4)], tones[0])
    c.poly([p(0, 0), p(.16, -.4), p(.5, -.7), p(.78, -.46), p(.94, 0)], tones[1])
    c.poly([p(.1, -.1), p(.62, -.36), p(.86, -.06)], tones[2])


def burst(i):
    c, rng = Canvas(), random.Random(9)
    r = (54, 92, 106, 116, 124, 130, 133)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.06, .06)
        far = ((1.24 if k % 6 else 1) if k % 3 == 0 else .72) * rng.uniform(.88, 1.1)
        r0, long = r * (.16 if i < 2 else .5 + .07 * i), r * far * (.95 if i < 3 else .66 if i < 5 else .42)
        x, y = OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .88
        if k % 3 == 0:  # a long ray like a blade
            w = (12, 14, 12, 10, 7.4, 5, 3)[i]
            for share, tone in ((1, BRASS), (.74, SUN), (.4, WHITE)):
                p = lambda q, s: (x + math.cos(a) * long * q - math.sin(a) * w * share * s, y + math.sin(a) * long * q * .95 + math.cos(a) * w * share * s)
                c.poly([p(0, -.3), p(.26, -1), p(.6 + .4 * share, 0), p(.26, 1), p(0, .3)], tone)
        else:
            plume(c, x, y, a, long * 1.18, (10, 12, 12, 10, 8, 6, 4)[i], (CORAL, PEACH, WHITE) if k % 3 == 1 else (BLUE, SKY, WHITE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        jag = .7 + .3 * np.abs((a / math.tau * 12 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.8, GOLD), (.64, SUN), (.46, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def star(i):
    c, r = Canvas(), (12, 10, 7.6, 5)[i]
    for share, tone in ((1, BRASS), (.76, SUN), (.46, WHITE)):
        for turn, long in ((0, 1), (math.pi / 4, .56)):
            for k in range(4):
                a, q, w = turn + k * math.pi / 2, r * share * long, 2.8 * share
                c.poly([(OX - math.sin(a) * w, OY + math.cos(a) * w), (OX + math.cos(a) * q, OY + math.sin(a) * q), (OX + math.sin(a) * w, OY - math.cos(a) * w)], tone)
    c.ink(INK)
    return c


def feather(i):
    c, a = Canvas(), i * .7 - 1
    plume(c, OX - math.cos(a) * 14, OY - math.sin(a) * 14, a, 28, 6.5, (BLUE, SKY, WHITE) if i % 2 else (GOLD, PALE, WHITE))
    c.ink(INK)
    return c


def main():
    counts = {'back': (back, 15), 'front': (front, 15), 'horse': (horse, 9), 'burst': (burst, 7), 'star': (star, 4), 'feather': (feather, 4)}
    bake('light-carousel', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
