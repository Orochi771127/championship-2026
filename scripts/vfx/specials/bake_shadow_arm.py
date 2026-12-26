"""Bakes the shadow hand of the dark-wing fiend's special (MA44, move 236) into the pixel part pack `shadow-arm`.

    python scripts/vfx/specials/bake_shadow_arm.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  band              a piece of the arm that its shadow stretches over the floor, 60 long, turned by 15 degrees a picture (12)
  palm-<way>        the flat hand at the end of it, to U, UR, R, DR, D: feels its way (1), claws at the floor (1); 2 each
  hand-b            the hand that stands up out of the shadow behind the foe, dark wings at its wrist, the floor is 100 under the
                    pivot: comes up (3), open (2), closes (1), grips (1), squeezes (1), to pieces (3); 11
  hand-f            its fingers before the foe, from the closing on (6)
  soul              a thorn of soul light with a star in its hilt, 230 long, the pivot is 100 above its point: a star (1), grows (1),
                    hangs (2), stabs (1), to pieces (2); 7
  burst             the blow, hollow (7)
  wisp, glint       (5 and 3)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, PITCH, NIGHT, DUSK, VIOLET, LAVENDER = rgb('0e0915', '1d1429', '322347', '4f3472', '7a50a8', 'b48ae0')
WINE, BLOOD, RED, CORAL = rgb('520c24', 'a01838', 'ee2c50', 'ff7c8c')
GRAPE, MAGENTA, ORCHID, PINK, WHITE = rgb('6a1f8c', 'b83cd0', 'e070f0', 'ffbcf8', 'fff6ff')

SHADE, SOUL, BAND = (PITCH, NIGHT, DUSK, VIOLET, LAVENDER), (GRAPE, MAGENTA, ORCHID, PINK, WHITE), (WINE, BLOOD, RED, CORAL, CORAL)
WAYS = {'U': -90, 'UR': -45, 'R': 0, 'DR': 45, 'D': 90}
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.48, -.64, .6))
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


class Scene:
    """Round solids, seen from above at a slant, in a few flat tones with a dark line where one ends before another."""

    def __init__(self):
        self.deep, self.who, self.rgb = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8)

    def egg(self, at, axes, tones, who):
        a, m = VIEW @ np.asarray(at, float), np.linalg.inv(VIEW @ np.asarray(axes, float).T)
        reach = np.abs(VIEW @ np.asarray(axes, float).T).max() * 1.75 + 2
        x0, x1, y0, y1 = (int(np.clip(v, 0, 440)) for v in (OX + a[0] - reach, OX + a[0] + reach, OY + a[1] - reach, OY + a[1] + reach))
        if x1 <= x0 or y1 <= y0:
            return
        box = np.s_[y0:y1, x0:x1]
        dx, dy = XX[box] - OX - a[0], YY[box] - OY - a[1]
        k = m[:, 0, None, None] * dx + m[:, 1, None, None] * dy
        g = m[:, 2]
        qa, qb, qc = g @ g, 2 * np.tensordot(g, k, 1), (k * k).sum(0) - 1
        root = qb * qb - 4 * qa * qc
        on = root > 0
        d = (-qb + np.sqrt(np.maximum(root, 0))) / (2 * qa)
        on &= d + a[2] > self.deep[box]
        n = np.tensordot(m.T, k + g[:, None, None] * d, 1)
        lit = np.tensordot(LIGHT, n / (np.linalg.norm(n, axis=0) + 1e-9), 1)
        colour = np.array(tones)[np.digitize(lit, (-.16, .28, .66, .9))]
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = (d + a[2])[on], who, colour[on]

    def spike(self, at, way, long, r, who, tones, bend=(0, 0, 0), n=11, fat=.8):
        """Balls that get smaller along a bent line."""
        at, way, bend = np.asarray(at, float), unit(way), np.asarray(bend, float)
        steps = max(n, int(long / 1.5))
        for j in range(steps):
            k = j / steps
            self.egg(at + way * long * k + bend * k * k, np.eye(3) * max(r * (1 - k) ** fat, 1.2), tones, who)

    def canvas(self):
        c = Canvas()
        on = self.who > 0
        line = np.zeros_like(on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            other, deep = np.roll(self.who, step, axis), np.roll(self.deep, step, axis)
            line |= on & (other > 0) & (other != self.who) & (deep > self.deep + 1.5)
        c.rgb[on], c.on[on] = self.rgb[on], True
        c.put(line, INK)
        c.ink(INK)
        return c


def band(i):
    """Flat shadow: only its two long sides have an edge, so that pieces in a row are one arm."""
    c, a = Canvas(), i * math.pi / 12
    x, y = XX - OX, YY - OY
    f, s = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
    wide = 16 * (.72 + .28 * abs(math.cos(a))) + 1.8 * np.sin(f * .21) + 1.2 * np.sin(f * .47 + 1)
    on = np.abs(f) < 32
    c.put(on & (np.abs(s) < wide + 3), VIOLET)
    c.put(on & (np.abs(s) < wide + 1.4), DUSK)
    c.put(on & (np.abs(s) < wide), PITCH)
    c.put(on & (np.abs(s + 2 * np.sin(f * .2)) < wide * .42), NIGHT)
    return c


def palm(way, i):
    """The same on the floor: a wrist, a palm, four long fingers and a thumb."""
    c, a = Canvas(), math.radians(WAYS[way])
    x, y = XX - OX, (YY - OY) / .62
    f, s = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
    far = np.hypot((f + 4) / 24, s / 19) * 14 - 14
    far = np.minimum(far, np.where((f < 0) & (f > -44), np.abs(s) - 12, 99))
    for n, (b, long) in enumerate(((-.62, 52), (-.2, 64), (.2, 62), (.6, 50), (1.35, 34))):
        x0, y0 = 10 * math.cos(b), 17 * math.sin(b)
        for part in range(2):  # a finger with one bend, thin at its end
            q = b * (1 if part == 0 else (1.5 if i == 0 else -.4))
            long_ = long * (.55 if part == 0 else .62 if i == 0 else .5)
            k = np.clip(((f - x0) * math.cos(q) + (s - y0) * math.sin(q)) / long_, 0, 1)
            far = np.minimum(far, np.hypot(f - x0 - k * long_ * math.cos(q), s - y0 - k * long_ * math.sin(q)) - (6.4 - 1.6 * k if part == 0 else 4.8 * (1 - k) + .4))
            x0, y0 = x0 + long_ * math.cos(q), y0 + long_ * math.sin(q)
    for lim, tone in ((3.4, VIOLET), (1.8, DUSK), (0, PITCH), (-5, NIGHT)):
        c.put(far < lim, tone)
    return c


FLOOR = OY + 100
#        sunk, how far it is closed
POSES = ((230, 0), (110, 0), (0, .06), (0, 0), (0, .08), (0, .55), (0, 1), (0, 1.1), (0, 1.1), (0, 1.1), (0, 1.1))
#         knuckle, open: bend and tip, closed: bend and tip, where the claw points (open, closed), side
FINGERS = (((-34, 180, -30), (-74, 226, -22), (-104, 262, -6), (-82, 196, 16), (-78, 140, 50), (-.5, .8, .5), (.4, -1, .1)),
           ((-13, 192, -30), (-26, 248, -22), (-37, 292, -8), (-44, 216, 14), (-47, 166, 52), (-.2, .9, .5), (.08, -1, .1)),
           ((13, 192, -30), (26, 248, -22), (37, 292, -8), (44, 216, 14), (47, 166, 52), (.2, .9, .5), (-.08, -1, .1)),
           ((34, 180, -30), (74, 226, -22), (104, 262, -6), (82, 196, 16), (78, 140, 50), (.5, .8, .5), (-.4, -1, .1)),
           ((-36, 136, -28), (-88, 142, -16), (-126, 174, -4), (-90, 116, 14), (-80, 74, 46), (-.6, .7, .4), (.8, -.35, .2)))


def star(c, x, y, r, tones):
    """The four-pointed star of its blade."""
    for grow, tone in zip((1.18, 1, .7, .4), tones):
        c.put((np.abs(XX - x) / (r * .74 * grow)) ** .66 + (np.abs(YY - y) / (r * grow)) ** .66 < 1, tone)


def wing(c, side, open_):
    """A dark wing at the wrist: three bones, skin between them in torn bows."""
    at = lambda x, y: (OX + side * x, FLOOR - y)
    tips = [(44 + 108 * open_, 246), (54 + 128 * open_, 158), (48 + 100 * open_, 70)]
    root = (14, 78)
    s = Canvas()
    for k, (p, q) in enumerate(zip([(32, 178), *tips], [*tips, (20, 34)])):
        mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        bow = (mx + (root[0] - mx) * .3, my + (root[1] - my) * .3)
        s.poly([at(*root), at(*p), at((p[0] + bow[0]) / 2 - 2, (p[1] + bow[1]) / 2 - 3), at(*bow), at((q[0] + bow[0]) / 2 - 2, (q[1] + bow[1]) / 2 + 3), at(*q)], (DUSK, GRAPE, MAGENTA, GRAPE)[k])
        s.poly([at(*root), at(*p), at(bow[0] * .5 + p[0] * .5 - 4, bow[1] * .5 + p[1] * .5)], (NIGHT, DUSK, GRAPE, DUSK)[k])
    over(c, s)
    for x, y in tips:
        s = Canvas()
        dx, dy = x - root[0], y - root[1]
        far = math.hypot(dx, dy)
        nx, ny = -dy / far, dx / far
        s.poly([at(root[0] + nx * 6, root[1] + ny * 6), at(x + dx * .1, y + dy * .1), at(root[0] - nx * 6, root[1] - ny * 6)], DUSK)
        s.poly([at(root[0] + nx * 6, root[1] + ny * 6), at(x + dx * .1, y + dy * .1), at(*root)], VIOLET)
        over(c, s)


def hand(front, i):
    sunk, shut = POSES[i]
    s = Scene()
    low = np.array((0, -sunk - 125, 0))  # it stands on the floor, 100 under the pivot
    mix = lambda p, q: np.array(p, float) * (1 - shut) + np.array(q, float) * shut
    for n, (base, bend0, tip0, bend1, tip1, way0, way1) in enumerate(FINGERS):
        a, b, d = np.array(base, float), mix(bend0, bend1), mix(tip0, tip1)
        if .2 < shut < .9:  # on its way it swings out
            b, d = b + (np.sign(base[0]) * 14, 10, 0), d + (np.sign(base[0]) * 26, 34, 6)
        for j in range(46):
            t = j / 45
            p = (1 - t) ** 2 * a + 2 * t * (1 - t) * (b * 2 - (a + d) / 2) + t * t * d
            if front and p[2] < 6:
                continue
            r = (14 - 4.6 * t) * (1 + .3 * max(0, 1 - abs(t - .5) / .09) + .26 * max(0, 1 - abs(t - .97) / .08))
            s.egg(p + low, np.eye(3) * r, SHADE, 20 + n * 3 + (t > .5))
        if not front or d[2] > 6:
            s.spike(d + low, mix(way0, way1), 56 if n < 4 else 44, 10.5, 22 + n * 3, SOUL, bend=(0, 0, 10 * (1 - shut)), fat=.72)
    if not front:
        for v in range(-12, 134, 5):
            s.egg(np.array((0, v, -36)) + low, np.eye(3) * (30 - 8 * math.sin(max(0, v) / 134 * math.pi) ** .8), BAND if v in (58, 63, 88, 93) else SHADE, 1 + (v in (58, 63)) + 2 * (v in (88, 93)))
        s.egg(np.array((0, 156, -32)) + low, np.array(((49, 0, 0), (0, 41, 0), (0, 0, 20))), SHADE, 5)
        for x in (-32, -12, 12, 32):
            s.egg(np.array((x, 184 if abs(x) < 20 else 174, -28)) + low, np.eye(3) * 16, SHADE, 6)
    s.who[FLOOR - 14:] = 0
    arm = s.canvas()
    c = Canvas()
    if not front:
        spread = Canvas()
        for side in (-1, 1):
            wing(spread, side, (1 - .35 * min(1, shut)) if i > 1 else .55)
        down = round(sunk * .8)
        if down:
            spread.rgb, spread.on = np.roll(spread.rgb, down, 0), np.roll(spread.on, down, 0)
            spread.on[:down] = False
        spread.on[FLOOR - 14:] = False
        over(c, spread)
    c.put(arm.on, INK)
    c.rgb[arm.on] = arm.rgb[arm.on]
    if not front:
        x, y = OX, FLOOR - (156 - sunk) * .8 - 10
        if sunk < 150:
            star(c, x, y, 30 if i < 5 else 36, (INK, GRAPE, ORCHID, WHITE) if i < 5 else (GRAPE, MAGENTA, PINK, WHITE))
        c.on &= YY < FLOOR - 14
        rng = random.Random(i)
        for k in range(17):  # shadow boils up at its foot
            u = (k / 16 - .5) * 2
            tongue(c, OX + u * 84, FLOOR - 4 - 7 * (1 - u * u) * (1 if k % 2 else -1), -math.pi / 2 + u * .5 + rng.uniform(-.2, .2), (30 + 26 * (1 - abs(u))) * rng.uniform(.8, 1.2) * (1.25 if i < 3 else 1), 12, rng.uniform(-10, 10), (PITCH, NIGHT, DUSK if k % 2 else GRAPE))
    if i > 7:
        c.on &= shards((i - 7) * .29, 30, 5 + front)
    c.ink(INK)
    return c


def soul(i):
    c = Canvas()
    if i == 0:
        star(c, OX, OY - 80, 40, (GRAPE, MAGENTA, PINK, WHITE))
        c.ink(INK)
        return c
    grow, hot = (0, .5, 1, 1, 1.05, 1, 1)[i], i in (3, 4)
    top, point = OY - 104, OY - 104 + 204 * grow
    glow = (MAGENTA, PINK, WHITE, WHITE) if hot else (GRAPE, MAGENTA, PINK, WHITE)
    # Little dark wings and a crown of thorns at its hilt.
    for side in (-1, 1):
        for k, (dx, dy) in enumerate(((58, -46), (62, -14), (44, 14))):
            s = Canvas()
            s.poly([(OX, top - 4), (OX + side * dx * .55, top - 14 + dy * .35), (OX + side * dx * grow, top + dy), (OX + side * dx * .42, top + 10 + dy * .5)], (GRAPE, DUSK, GRAPE)[k])
            s.poly([(OX, top - 4), (OX + side * dx * .55, top - 14 + dy * .35), (OX + side * dx * grow, top + dy)], (MAGENTA, VIOLET, MAGENTA)[k])
            over(c, s)
    s = Canvas()
    wide = 24 * (.6 + .4 * grow)
    rows = [(0, .3), (.1, .8), (.22, 1), (.5, .66), (.62, .78), (.8, .36), (1, 0)]
    side_ = lambda sign, share: [(OX + sign * wide * w * share, top - 22 + (point - top + 22) * t) for t, w in rows]
    s.poly(side_(-1, 1) + side_(1, 1)[::-1], glow[0])
    s.poly(side_(-1, 1) + side_(-1, .1)[::-1], glow[1])
    s.poly(side_(-1, .78) + side_(1, .3)[::-1], glow[2])
    s.poly(side_(-1, .42) + side_(1, .06)[::-1], glow[3])
    for t in (.36, .6):
        y = top - 22 + (point - top + 22) * t
        s.poly([(OX - wide * .8, y - 10), (OX + 2, y + 5), (OX + wide * .8, y - 13), (OX + 2, y + 1)], glow[0])
    over(c, s)
    star(c, OX, top, 34, (INK, MAGENTA, PINK, WHITE))
    if i == 4:  # speed: light torn off at its sides
        for side in (-1, 1):
            for k in range(4):
                tongue(c, OX + side * (26 + 7 * k), top + 120 - 34 * k, -math.pi / 2 + side * .1, 70 - 8 * k, 5, 0, (GRAPE, ORCHID, WHITE))
    if i > 4:
        c.on &= shards((i - 4) * .36, 22, 3)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(23)
    r = (54, 88, 98, 107, 114, 120, 124)[i]
    for k in range(24):
        a, light = k / 24 * math.tau + rng.uniform(-.07, .07), k % 2 == 0
        start = r * (.12 if i < 2 else .54 + .065 * i)
        long, wide = r * (rng.uniform(.72, .98) if light else rng.uniform(.45, .65)) * (1 if i < 4 else .7), (15, 16, 14, 11, 8, 5.4, 3.4)[i] * (1 if light else 1.35)
        if light:  # splinters of soul light
            p = lambda l, w: (OX + math.cos(a) * (start + l) - math.sin(a) * w, OY + (math.sin(a) * (start + l) + math.cos(a) * w) * .9)
            for share, tone in ((1, MAGENTA), (.66, PINK), (.34, WHITE)) if i < 5 else ((1, GRAPE), (.66, MAGENTA), (.34, ORCHID)):
                c.poly([p(0, 0), p(long * .3, wide * share), p(long * (.7 + .3 * share), 0), p(long * .3, -wide * share)], tone)
        else:
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .9, a, long, wide, 14 * (1 if k % 4 == 1 else -1), (PITCH, DUSK, VIOLET))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        for share, tone in ((.8, ORCHID), (.62, PINK), (.44, WHITE)):
            c.put(d < r * share * (.8 + .2 * np.cos(a * 8)), tone)
    c.ink(INK)
    return c


def wisp(i):
    """A rag of shadow that curls up."""
    c = Canvas()
    for s, tall, tones in ((-7, .7, (PITCH, NIGHT, DUSK)), (8, .8, (PITCH, DUSK, VIOLET)), (0, 1, (NIGHT, DUSK, GRAPE))):
        tongue(c, OX + s, OY + 14, -math.pi / 2 + s * .04, (26, 36, 42, 34, 20)[i] * tall, (10, 12, 11, 8, 5)[i], (10, -10, 12, -12, 8)[i], tones)
    c.ink(INK)
    return c


def glint(i):
    c, r = Canvas(), (15, 11, 6)[i]
    star(c, OX, OY, r, (GRAPE, MAGENTA, PINK, WHITE))
    c.ink(INK)
    return c


def main():
    counts = {'band': (band, 12), 'soul': (soul, 7), 'burst': (burst, 7), 'wisp': (wisp, 5), 'glint': (glint, 3)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('shadow-arm', {**clips, **{f'palm-{way}': [(palm, way, i) for i in range(2)] for way in WAYS}, 'hand-b': [(hand, False, i) for i in range(11)], 'hand-f': [(hand, True, i) for i in range(5, 11)]})


if __name__ == '__main__':
    main()
