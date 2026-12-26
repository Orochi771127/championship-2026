"""Bakes the claw out of the shadow of the dark-plume dawn dragon's special (MA37, move 307) into the pixel part pack `shadow-talon`.

    python scripts/vfx/specials/bake_shadow_talon.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  shade-<way>       the shadow of a huge bird on the floor, flying to R, DR, D, UR, U: wings spread, half, drawn in (3 each)
  pit               the shadow under the foe with fire at its edge: spreads (3), lies (3), goes (3); 9
  claw              a giant bird's foot of black scales with talons of gold, on fire, behind the foe; the pivot is 90 above the
                    floor: comes up shut (3), opens (2), stands open (2), bends over (2), shut (2), goes to pieces (4); 15
  tips              what of it is before the foe, from the bending on (8)
  burst             the blow: black, pink and golden fire, hollow (7)
  plume, ember      loose feathers and sparks (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb, tongue

INK, NIGHT, PLUM, WINE, MAUVE, ROSE = rgb('12060f', '2a0c26', '47143f', '6a1e58', '93367c', 'c2609f')
DEEP, HOT, PINK, BLUSH = rgb('8c1254', 'fb2a8c', 'ff7ab4', 'ffd0e2')
UMBER, BRASS, GOLD, SUN, CREAM = rgb('7a3c14', 'c47a1e', 'f6b436', 'ffe07a', 'fff8d8')
HIDE, HORN = (NIGHT, PLUM, WINE, MAUVE, ROSE), (UMBER, BRASS, GOLD, SUN, CREAM)
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.48, -.64, .6))
DROP = 90
WAYS = {'R': 0, 'DR': 45, 'D': 90, 'UR': -45, 'U': -90}


class Scene:
    """Balls, seen from above at a slant, in a few flat tones with a dark line where one body ends before another."""

    def __init__(self):
        self.deep, self.who, self.rgb = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8)

    def ball(self, at, r, tones, who, stretch=(1, 1, 1)):
        a = VIEW @ np.asarray(at, float)
        cx, cy = OX + a[0], OY + DROP + a[1]
        x0, x1, y0, y1 = (int(np.clip(v, 0, 440)) for v in (cx - r - 2, cx + r + 3, cy - r - 2, cy + r + 3))
        if x1 <= x0 or y1 <= y0:
            return
        box = np.s_[y0:y1, x0:x1]
        dx, dy = (XX[box] - cx) / r, (YY[box] - cy) / r
        q = 1 - dx * dx - dy * dy
        d = np.sqrt(np.maximum(q, 0))
        deep = d * r + a[2]
        on = (q > 0) & (deep > self.deep[box]) & (deep * .6 - (dy * r + a[1]) * .8 > -2)
        tone = np.digitize(LIGHT[0] * dx + LIGHT[1] * dy + LIGHT[2] * d, (-.05, .34, .7, .93))
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = deep[on], who, np.array(tones)[tone][on]

    def canvas(self, front=False):
        c = Canvas()
        on = self.who > 0
        line = np.zeros_like(on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            other, deep = np.roll(self.who, step, axis), np.roll(self.deep, step, axis)
            line |= on & (other > 0) & (other != self.who) & (deep > self.deep + 1.2)
        c.rgb[on], c.on[on] = self.rgb[on], True
        c.put(line, INK)
        if front:
            c.on &= .6 * (YY - OY - DROP) + .8 * self.deep > 2
        return c


def bow(a, b, d, k):
    a, b, d = (np.asarray(v, float) for v in (a, b, d))
    return a * (1 - k) ** 2 + 2 * b * k * (1 - k) + d * k * k


# The four toes: [root bend, end of the flesh, bend of the talon, its tip] for the shut bud, open, bent over, shut on the foe.
OUTER = (((34, 185, -60), (40, 236, -52), (40, 276, -48), (15, 304, -40)), ((78, 186, -66), (116, 232, -56), (150, 262, -44), (138, 304, -14)),
         ((92, 200, -50), (120, 178, -4), (128, 134, 34), (98, 96, 56)), ((98, 176, -46), (104, 112, 4), (102, 58, 40), (48, 50, 62)))
INNER = (((14, 200, -50), (16, 254, -40), (18, 296, -34), (5, 318, -24)), ((26, 214, -66), (50, 276, -58), (66, 322, -44), (52, 344, -10)),
         ((34, 238, -44), (48, 236, 4), (54, 206, 44), (42, 164, 66)), ((38, 218, -36), (44, 182, 14), (46, 138, 52), (20, 112, 64)))
POSE = (0, 0, 0, .5, .92, 1, 1.03, 1.55, 2.2, 3, 2.94, 3, 3, 3, 3)
RISE = (170, 96, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
GONE = (0, .16, .38, .6, .82)


def toe(kind, side, pose):
    k = min(int(pose), 2)
    t = pose - k
    pts = [np.array(a, float) * (1 - t) + np.array(b, float) * t for a, b in zip(kind[k], kind[k + 1])]
    return [p * (side, 1, 1) for p in pts]


def claw(i, front=False):
    pose, s = POSE[i], Scene()
    sunk = np.array((0, RISE[i], 0))
    palm = np.array((0, 168 - 14 * min(1, max(0, pose - 2)), -66 + 8 * max(0, pose - 1))) - sunk
    foot = np.array((0, -30.0, -78)) - sunk
    # The shank: broad scales that lie over each other.
    n = 9
    for k in range(n):
        for q in np.linspace(0, 1, 7):
            at = foot + (palm - foot) * ((k + q) / n)
            s.ball(at, (31 - 9 * math.sin((k + q) / n * math.pi)) * (1.1 - .17 * q), HIDE, 1 + k)
    for x in (-19, 0, 19):
        s.ball(palm + (x, 0, 4), 31 if x == 0 else 27, HIDE, 12)
    edge = []
    for t, (kind, side) in enumerate(((OUTER, -1), (OUTER, 1), (INNER, -1), (INNER, 1))):
        bend, end, hook, tip = (p - sunk for p in toe(kind, side, pose))
        root = palm + (side * (30 if kind is OUTER else 15), 10 if kind is OUTER else 20, 2)
        rows = 6
        for k in range(rows):  # scales over the toe
            for q in np.linspace(0, 1, 8):
                w = (k + q) / rows
                at = bow(root, bend, end, w)
                s.ball(at, (22 - 6 * w + 3.4 * (1 - q)) * (.93 if kind is INNER else 1), HIDE, 20 + t * 20 + k)
                if q == 0 and not front:
                    edge.append((at, side, w))
        s.ball(end, 19 if kind is OUTER else 17.5, HIDE, 20 + t * 20 + 8)  # the knuckle
        for q in np.linspace(0, 1, 46):
            s.ball(bow(end, hook, tip, q), max(1.6, 15.5 * (1 - q) ** .72), HORN if q < .3 else (BRASS, GOLD, SUN, CREAM, CREAM), 20 + t * 20 + 9)
    top = s.canvas(front)
    if i > 10:
        top.on &= shards(GONE[i - 10], 30, 8)
    c = Canvas()
    if not front:  # its fire, behind it: off the shank and off the backs of the toes
        rng = random.Random(i + 40)
        less = 1 if i < 11 else (.9, .7, .5, .3)[i - 11]
        flat = lambda p: (OX + (VIEW @ p)[0], OY + DROP + (VIEW @ p)[1])
        for k in range(9):
            for side in (-1, 1):
                x, y = flat(foot + (palm - foot) * (.16 + k * .1))
                if y < OY + DROP - 26:
                    tongue(c, x + side * 17, y + 6, -math.pi / 2 + side * (.95 + rng.uniform(-.2, .2)), rng.uniform(34, 62) * less, 12, -side * 13, (DEEP, HOT, PINK) if (k + i) % 3 else (BRASS, GOLD, CREAM))
        for n, (at, side, w) in enumerate(edge):
            x, y = flat(at)
            away = math.atan2(y - flat(palm)[1] - 30, x - OX) if pose < 2.4 else math.atan2(-1, side * .9)
            if y < OY + DROP - 26:
                tongue(c, x, y, away + side * .5 + rng.uniform(-.3, .3), min(rng.uniform(36, 64) * less, max(4, y - 6)), 12, side * 9, (DEEP, HOT, PINK) if (n + i) % 4 else (BRASS, GOLD, CREAM))
        c.on &= (XX > 4) & (XX < 436) & (YY > 4)
        c.ink(INK)
    c.put(grown(top.on), INK)
    c.rgb[top.on], c.on[top.on] = top.rgb[top.on], True
    if not front and i < 11:  # fire at its root, out of the shadow
        rng = random.Random(i * 3)
        for k in range(15):
            u = (k / 14 - .5) * 2
            tongue(c, OX + u * 58, OY + 58 + 9 * (1 - u * u), -math.pi / 2 + u * .42, rng.uniform(28, 54) * (1.1 - .4 * abs(u)), 11, 7 * (1 if (k + i) % 2 else -1), (DEEP, HOT, PINK) if k % 3 else (BRASS, GOLD, CREAM))
    c.ink(INK)
    return c


def shade(way, i):
    """A bird seen from above, laid flat on the floor: long fingered wings, a fan of a tail, a hooked head."""
    c, a = Canvas(), math.radians(WAYS[way])
    x, y = (XX - OX) / 1.16, (YY - OY) / .6 / 1.16
    f, s = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
    side = np.abs(s)
    span, sweep = (128, 104, 76)[i], (.18, .42, .86)[i]
    on = np.hypot(f / 48, s / 17) < 1                                        # body
    on |= np.hypot((f - 52) / 17, s / 11) < 1                                # head
    on |= (f > 58) & (f < 82) & (side < 9 * (1 - (f - 58) / 24))             # beak
    on |= (f < -30) & (f > -92 - 9 * np.cos(s * .42)) & (side < 8 + (-30 - f) * .4)  # tail
    lead = 30 + 12 * np.sin(np.clip(side / span, 0, 1) * math.pi) - side * sweep  # the front edge of the wing
    deep = 52 * (1 - (side / span) ** 2.2) + 20 * np.abs(np.sin(side / span * 13)) * (side > span * .3) * (1 - .5 * side / span)
    on |= (side < span) & (f < lead) & (f > lead - deep)
    c.put(on, NIGHT)
    inner = on.copy()
    for _ in range(4):
        inner &= ~grown(~inner)
    c.put(inner, INK)
    c.put(on & ~grown(inner), DEEP)
    rim = on & ~(np.roll(on, 2, 0) & np.roll(on, 2, 1))
    c.put(rim, HOT)
    c.ink(INK)
    return c


def pit(i):
    c = Canvas()
    r = (58, 104, 136, 138, 136, 138, 126, 104, 74)[i]
    a = np.arctan2((YY - OY) / .42, XX - OX)
    d = np.hypot(XX - OX, (YY - OY) / .42) / r
    lick = .1 * np.abs(np.sin(a * 8 + i * 1.1)) ** .7 + .08 * np.abs(np.sin(a * 13 - i * 1.7)) ** .7
    for lim, tone in ((1.06, DEEP), (.98, HOT), (.92, PINK), (.86, INK)):
        c.put(d - lick < lim - .06, tone)
    swirl = np.sin(d * 13 - a * 3 - i * 1.1)
    c.put((d < .72) & (swirl > .3), NIGHT)
    c.put((d < .68) & (swirl > .8), PLUM)
    if i > 5:
        c.on &= shards((.2, .5, .78)[i - 6], 22, 5)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(37)
    r = (44, 78, 92, 102, 110, 117, 122)[i]
    for k in range(21):
        a = k / 21 * math.tau + rng.uniform(-.1, .1)
        start = r * (.2 if i < 2 else .56 + .05 * i)
        tones = ((NIGHT, PLUM, WINE), (DEEP, HOT, PINK), (BRASS, GOLD, CREAM))[k % 3]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * rng.uniform(.62, .98) * (1 if i < 5 else .62), (19, 20, 17, 13, 9, 6, 3.6)[i], 12 * (1 if k % 2 else -1), tones)
    if i < 2:
        disc(c, OX, OY, r * .76, ((1, HOT), (.84, GOLD), (.66, SUN), (.44, CREAM)), .9)
    c.ink(INK)
    return c


def plume(i):
    """A burning feather that turns."""
    c, a = Canvas(), i * .85 + .4
    ux, uy = math.cos(a), math.sin(a)
    wide = (8, 5, 7, 3.4)[i]
    tongue(c, OX - ux * 19, OY - uy * 19, a, 38, wide, 4, (PLUM, WINE))
    tongue(c, OX, OY, a, 21, wide * .9, 3, (HOT, PINK))
    near_line(c, OX - ux * 21, OY - uy * 21, OX + ux * 9, OY + uy * 9, .8, BLUSH)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.8, 4.8, 3.5, 2.3)[i]
    for share, tone in ((1, HOT if i % 2 else BRASS), (.72, PINK if i % 2 else SUN), (.4, CREAM)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'pit': (pit, 9), 'burst': (burst, 7), 'plume': (plume, 4), 'ember': (ember, 4)}
    bake('shadow-talon', {**{f'shade-{way}': [(shade, way, i) for i in range(3)] for way in WAYS}, 'claw': [(claw, i) for i in range(15)], 'tips': [(claw, i, True) for i in range(7, 15)], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
