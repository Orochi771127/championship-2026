"""Bakes the toy castle of the steel-city guard's special (MA13, move 187) into the pixel part pack `toy-fortress`.

    python scripts/vfx/specials/bake_toy_fortress.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wall-<way>        a castle wall with three towers, its front to R, DR, D, UR, U: comes up out of the floor, and sinks again by the
                    same pictures backwards (4), stands shut (1), one, two, three ports open with a gun in each (3); 8 each,
                    the pivot is the middle of its foot
  shell             a round shell, blue with golden bands, that turns (4)
  muzzle            fire out of a gun (4)
  burst             the blow: fire and smoke with a hole where the foe stands (8)
  puff, brick, spark    dust (5), white and blue bricks (4), sparks (4)
"""
import math
import random

import numpy as np

from bake_thunder_paw import LIGHT, VIEW, Scene, unit
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, rgb, tongue

INK = rgb('12101c')[0]
STONE = rgb('55536a', '8886a0', 'c2c0d0', 'e8e6ee', 'ffffff')
BLUE = rgb('141f56', '20378e', '2f57c4', '5c88ea', 'a8c6ff')
GOLD = rgb('7a4c12', 'c08a18', 'f2c81e', 'ffe550', 'fffac0')
IRON = rgb('1c1a28', '35334a', '565470', '84829c', 'b8b6c8')
RED, ORANGE, AMBER, YOLK, WHITE = rgb('d8401c', 'fb7a22', 'ffb02e', 'ffe25a', 'fffdf0')
SMOKE = rgb('5a5870', '8c8aa0', 'bcbac8', 'e6e4ec')
FRONT = {'R': 22, 'DR': 48, 'D': 90, 'UR': -42, 'U': -90}  # where its front looks on the floor, 90 is to the viewer


class Works(Scene):
    """Boxes and tubes among the round solids: for things that are built. x right, y up, z to the viewer."""

    def cast(self, at, frame, reach):
        """The rays of the pixels near a solid, in its own measures: start, way, and what is cut out of the picture."""
        a = VIEW @ np.asarray(at, float)
        x0, x1, y0, y1 = (int(np.clip(v, 0, 440)) for v in (OX + a[0] - reach, OX + a[0] + reach, OY + a[1] - reach, OY + a[1] + reach))
        if x1 <= x0 or y1 <= y0:
            return None
        box = np.s_[y0:y1, x0:x1]
        dx, dy = XX[box] - OX - a[0], YY[box] - OY - a[1]
        m = frame @ VIEW.T  # rows of `frame`: its axes
        return box, a, dy, m[:, 0, None, None] * dx + m[:, 1, None, None] * dy, m[:, 2]

    def lay(self, box, a, dy, t, on, normal, frame, tones, who, paint):
        deep = t + a[2]
        on = on & (deep > self.deep[box]) & (deep * .6 - (dy + a[1]) * .8 > self.floor)
        lit = np.tensordot(LIGHT, np.tensordot(VIEW @ frame.T, normal, 1), 1)
        tone = np.digitize(lit, (-.12, .3, .66, .9))
        colour = np.array(tones)[tone]
        for mask, other in paint or ():
            colour[mask] = np.array(other)[tone[mask]] if len(np.shape(other)) > 1 else other
        self.deep[box][on], self.who[box][on], self.rgb[box][on] = deep[on], who, colour[on]

    def box(self, at, half, tones, who, frame=np.eye(3), paint=None):
        """`at`: its middle; `paint(face, q)`: face 0-2 is the axis one looks along, q the place in its own measures."""
        got = self.cast(at, frame, float(np.linalg.norm(half)) + 2)
        if not got:
            return
        box, a, dy, o, d = got
        with np.errstate(divide='ignore', invalid='ignore'):
            far = np.stack([(np.sign(d[k] or 1) * half[k] - o[k]) / (d[k] if abs(d[k]) > 1e-9 else 1e-9) for k in range(3)])
            near = np.stack([(-np.sign(d[k] or 1) * half[k] - o[k]) / (d[k] if abs(d[k]) > 1e-9 else 1e-9) for k in range(3)])
        t, face = far.min(0), far.argmin(0)
        normal = np.stack([(face == k) * np.sign(d[k] or 1) for k in range(3)]).astype(float)
        q = o + d[:, None, None] * t
        self.lay(box, a, dy, t, t > near.max(0), normal, frame, tones, who, paint and paint(face, q))

    def tube(self, at, way, long, r0, r1, tones, who, paint=None):
        """A round bar or a cone from `at` along `way`. `paint(end, s, turn, r)`: which end one sees (0 none), how far along, the
        angle round it, how far from its middle line."""
        w = unit(way)
        u = unit(np.cross(w, (0, 1, 0) if abs(w[1]) < .9 else (0, 0, 1)))
        frame = np.stack([u, np.cross(w, u), w])
        got = self.cast(at, frame, long + max(r0, r1) + 2)
        if not got:
            return
        box, a, dy, o, d = got
        k = (r1 - r0) / long
        qa, qb, qc = d[0] ** 2 + d[1] ** 2 - (k * d[2]) ** 2, 2 * (o[0] * d[0] + o[1] * d[1] - (r0 + k * o[2]) * k * d[2]), o[0] ** 2 + o[1] ** 2 - (r0 + k * o[2]) ** 2
        best, end = np.full(dy.shape, -1e9), np.zeros(dy.shape, int)
        root = np.sqrt(np.maximum(qb * qb - 4 * qa * qc, 0))
        for sign in (1, -1):
            t = (-qb + sign * root) / (2 * (qa if abs(qa) > 1e-9 else 1e-9))
            s = o[2] + d[2] * t
            ok = (qb * qb - 4 * qa * qc > 0) & (s >= 0) & (s <= long) & (t > best)
            best = np.where(ok, t, best)
        if abs(d[2]) > 1e-6:
            for n, s, r in ((1, 0, r0), (2, long, r1)):
                t = (s - o[2]) / d[2]
                ok = (np.hypot(o[0] + d[0] * t, o[1] + d[1] * t) <= r) & (t > best)
                best, end = np.where(ok, t, best), np.where(ok, n, end)
        q = o + d[:, None, None] * best
        r = np.hypot(q[0], q[1])
        slope = math.hypot(1, k)
        normal = np.stack([np.where(end == 0, q[0] / (r + 1e-9) / slope, 0), np.where(end == 0, q[1] / (r + 1e-9) / slope, 0), np.where(end == 0, -k / slope, np.where(end == 2, 1.0, -1.0))])
        self.lay(box, a, dy, best, best > -1e8, normal, frame, tones, who, paint and paint(end, q[2], np.arctan2(q[1], q[0]), r))


def bricks(along, up, wide=17, high=11):
    """The joints of a brick wall."""
    row = np.floor(up / high)
    return (up % high < 1.5) | ((along + row % 2 * wide / 2) % wide < 1.5)


def crown(u, v, r):
    """The little crown of its banners."""
    return (np.abs(u) < r) & (v > -r * .7) & (v < -r * .1 + .75 * r * np.abs(((u / r * 1.5 + .5) % 1) * 2 - 1))


def wall(way, i):
    a = math.radians(FRONT[way])
    f, up = np.array((math.cos(a), 0, math.sin(a))), np.array((0, 1.0, 0))
    s = np.array((-f[2], 0, f[0]))
    sunk, open_ = ((150, 104, 58, 22)[i], 0) if i < 4 else (0, i - 4)
    w, frame = Works(0), np.stack([s, up, f])
    at = lambda side, high, out: s * side + up * (high - sunk) + f * out
    # The wall with a walk behind its battlements, and a banner on each half of it.
    def face(axis, q):
        joint = np.where(axis == 2, bricks(q[0], q[1] + 38), np.where(axis == 0, bricks(q[2], q[1] + 38), False))
        yield joint & (axis != 1), STONE[1]
        for x in (-41, 41):
            u, v = q[0] - x, q[1] - 2
            cloth = (axis == 2) & (np.abs(u) < 14) & (v < 26) & (v > -20 + 5 * np.abs((u / 7) % 2 - 1))
            yield cloth, GOLD[2]
            yield cloth & (np.abs(u) < 11) & (v < 23) & (v > -14 + 5 * np.abs((u / 7) % 2 - 1)), BLUE
            yield cloth & crown(u, v - 4, 8), GOLD[3]
    w.box(at(0, 38, 0), (84, 38, 13), STONE, 1, frame, face)
    for k in range(-3, 4):
        for out in (-10, 10):
            w.box(at(k * 24 + (0 if k else 0), 83, out), (7.5, 8, 4), STONE, 2 + (k + 3) * 2 + (out > 0), frame)
    for n, x in enumerate((-82, 0, 82)):
        tall, r, who = 142 if n == 1 else 104, 25 if n == 1 else 22, 30 + n * 20
        w.tube(at(x, 0, 0), up, tall, r + 3, r, STONE, who, lambda end, q, turn, _, r=r: ((bricks(turn * r, q) & (end == 0), STONE[1]), ((np.abs(q - tall + 8) < 3.4) & (end == 0), BLUE)))
        w.tube(at(x, tall, 0), up, 13, r + 1, r + 6, STONE, who + 1)
        for k in range(8):
            b = k * math.tau / 8 + .2 + a
            o = np.array((math.cos(b), 0, math.sin(b)))
            w.box(at(x, tall + 19, 0) + o * (r + 1.6), (6.6, 7.5, 3.6), STONE, who + 2 + k, np.stack([np.array((-o[2], 0, o[0])), up, o]))
        # A blue roof with a golden knob; the tall one carries a crest like its helmet.
        w.tube(at(x, tall + 12, 0), up, 40 if n != 1 else 34, r - 2, 2, BLUE, who + 11, lambda end, q, turn, _: (((turn * 8 / math.tau) % 1 < .16, BLUE[1]),))
        top = at(x, tall + (51 if n != 1 else 46), 0)
        w.egg(top, np.eye(3) * 6, GOLD, who + 12)
        if n == 1:
            for k in range(5):
                w.egg(top + up * (7 + k * 4) - f * (k * k * 1.3), np.stack([s * (8.5 - k * 1.3), up * 8, f * (8.4 - k)]), GOLD, who + 12)
        # The port: a golden frame with a blue shutter, or a hole with a gun in it.
        high, out, lit = (104 if n == 1 else 58) * 1.0, r + 2, n < open_
        def port(axis, q):
            inner = (axis == 2) & (np.abs(q[0]) < 11) & (np.abs(q[1]) < 11)
            yield inner, IRON[0] if lit else BLUE
            if not lit:
                yield inner & crown(q[0], q[1], 7), GOLD[3]
                yield inner & ((np.abs(q[0]) > 9.6) | (np.abs(q[1]) > 9.6)), BLUE[0]
        w.box(at(x, high, out), (15, 15, 6), GOLD, who + 13, frame, port)
        if lit:
            w.box(at(x, high + 17, out + 11), (13, 2, 9), BLUE, who + 14, frame)  # the shutter, folded up
            w.tube(at(x, high, out), f, 34, 9.5, 8.5, IRON, who + 15)
            w.tube(at(x, high, out + 14), f, 5, 11, 11, GOLD, who + 16)
            w.tube(at(x, high, out + 32), f, 8, 11.4, 12, IRON, who + 17, lambda end, q, turn, rr: (((end == 2) & (rr < 8), INK), ((end == 2) & (rr < 5), ORANGE)))
    return w.canvas()


def shell(i):
    w, a = Works(), i * math.pi / 2 + .4
    axis = unit((math.cos(a), math.sin(a), .5))
    def paint(q):
        band = np.abs(axis[0] * q[0] + axis[1] * q[1] + axis[2] * q[2])
        yield band < .3, GOLD
        yield band > .84, STONE
    w.egg((0, 0, 0), np.eye(3) * 17, BLUE, 1, paint)
    return w.canvas()


def muzzle(i):
    c, r = Canvas(), (26, 40, 38, 26)[i]
    for k in range(9):
        a = k / 9 * math.tau + .2 * i
        tongue(c, OX + math.cos(a) * r * (.1 + .24 * i), OY + math.sin(a) * r * (.1 + .24 * i), a, r * (1.1 if k % 2 else .8), (11, 12, 9, 6)[i], 4, (RED, AMBER, YOLK) if i < 3 else (RED, ORANGE))
    if i < 2:
        disc(c, OX, OY, r * .55, ((1, AMBER), (.8, YOLK), (.54, WHITE)))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (54, 84, 88, 97, 105, 112, 118, 122)[i]
    if i > 1:  # smoke round it, lit from the upper left
        fat = (0, 0, 30, 32, 29, 23, 15, 8)[i]
        puffs = [(OX + math.cos(a) * r * k, OY + math.sin(a) * r * k * .84, fat * s) for n in range(24) for a, k, s in ((n / 24 * math.tau + rng.uniform(-.1, .1), rng.choice((.94, 1.04, 1.18)), rng.uniform(.5, 1.1)),)]
        for share, off, tone in ((1, 0, SMOKE[0]), (.84, .1, SMOKE[1]), (.6, .26, SMOKE[2]), (.32, .44, SMOKE[3])):
            for x, y, q in puffs:
                disc(c, x - q * off * .7, y - q * off, q * share, ((1, tone),), .92)
    if i < 6:
        for k in range(16):
            a = k / 16 * math.tau + rng.uniform(-.12, .12)
            start = r * (.2 if i < 2 else .56 + .06 * i)
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * rng.uniform(.5, .84) * (1 if i < 4 else .6), (20, 21, 16, 13, 9, 5)[i], 7 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 4 else (RED, ORANGE))
    if i < 2:
        disc(c, OX, OY, r * .8, ((1, AMBER), (.8, YOLK), (.56, WHITE)), .9)
    c.ink(INK)
    return c


def puff(i):
    c, r = Canvas(), (12, 17, 18, 13, 7)[i]
    row = ((-.8, .2, .7), (.75, .25, .66), (0, -.2, 1), (-.2, .4, .7))
    for share, off, tone in ((1, 0, SMOKE[0]), (.84, .08, SMOKE[1]), (.62, .24, SMOKE[2]), (.34, .42, SMOKE[3])):
        for x, y, q in row:
            disc(c, OX + (x - off * q * .7) * r, OY + (y - off * q) * r, r * q * share, ((1, tone),), .9)
    c.ink(INK)
    return c


def brick(i):
    w, a = Works(), i * .8 + .3
    x, y = np.array((math.cos(a), math.sin(a) * .8, math.sin(a) * .6)), None
    y = unit(np.cross(x, (.3, .2, 1)))
    x = unit(x)
    w.box((0, 0, 0), (11, 6.4, 6), (STONE, BLUE)[i % 2], 1, np.stack([x, y, np.cross(x, y)]))
    return w.canvas()


def spark(i):
    c, r = Canvas(), (7, 5.6, 4.2, 2.8)[i]
    for share, tone in ((1, ORANGE), (.7, YOLK), (.36, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'shell': (shell, 4), 'muzzle': (muzzle, 4), 'burst': (burst, 8), 'puff': (puff, 5), 'brick': (brick, 4), 'spark': (spark, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('toy-fortress', {**{f'wall-{way}': [(wall, way, i) for i in range(8)] for way in FRONT}, **clips})


if __name__ == '__main__':
    main()
