"""Bakes the ball of yarn and the paw of the holy-bell cat's special (MA42, move 231) into the pixel part pack `yarn-ball`.

    python scripts/vfx/specials/bake_yarn_ball.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ball-<way>        a giant ball of yarn, 160 across, that rolls to R, DR, D: a sixth of a turn a picture; 6 each. Backwards it
                    rolls to the other side
  loose             the ball comes apart into loops (3)
  bell              a cat's bell of gold, turned by 45 degrees a picture (8)
  chime             the sound of it, arcs left and right (3)
  cord              a piece of thread on the floor, 46 long, turned by 22.5 degrees a picture (8)
  back, front       the thread round the foe, behind and before it, the pivot is the floor under it: one, two, three, four turns
                    (4), pulled tight (1), snapped (2); 7 each
  paw               her paw out of a golden anklet full of light, the pivot is the anklet: light (1), comes out (1), is raised (2),
                    strikes (1), hits (1), is through (1), goes back (1); 8
  rake              four cuts of its claws (4)
  burst             the blow, hollow (5)
  snip, glint       (4 and 3)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NIGHT, SLATE, GREY, ASH = rgb('17121f', '34304a', '55526e', '7e7c98', 'a8a6be')
DUSK, LILAC, MIST, FROST = rgb('6470b4', '93a2ea', 'bcc8fa', 'e2e8ff')
SAND, CREAM, SNOW, WHITE = rgb('b4a898', 'e2dac8', 'f8f4e6', 'ffffff')
ROSE, PINK, BLUSH = rgb('b85a64', 'f49a94', 'ffc8bc')
UMBER, BRASS, GOLD, SUN, PALE = rgb('7a4a14', 'c07c1c', 'f4b024', 'ffd85c', 'fff4b8')
BLUE, IVORY, AMBER = (NIGHT, DUSK, LILAC, MIST, FROST), (SLATE, SAND, CREAM, SNOW, WHITE), (UMBER, BRASS, GOLD, SUN, PALE)
FUR, PAD, STRIPE, CLAW = (DUSK, LILAC, CREAM, SNOW, WHITE), (ROSE, ROSE, PINK, BLUSH, WHITE), (NIGHT, SLATE, GREY, ASH, ASH), (BRASS, GOLD, SUN, PALE, WHITE)
VIEW = np.array(((1, 0, 0), (0, -.8, .6), (0, .6, .8)))  # from x right, y up, z to the viewer: to the screen and its depth
LIGHT = np.array((-.48, -.64, .6))
WAYS = {'R': 0, 'DR': 45, 'D': 90}
unit = lambda v: np.asarray(v, float) / np.linalg.norm(v)


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


class Scene:
    """Round solids, seen from above at a slant, in a few flat tones with a dark line where one ends before another."""

    def __init__(self):
        self.deep, self.who, self.rgb = np.full(XX.shape, -1e9), np.zeros(XX.shape, int), np.zeros((*XX.shape, 3), np.uint8)

    def egg(self, at, axes, tones, who, paint=None):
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
        q = k + g[:, None, None] * d
        n = np.tensordot(m.T, q, 1)
        lit = np.tensordot(LIGHT, n / (np.linalg.norm(n, axis=0) + 1e-9), 1)
        tone = np.digitize(lit, (-.3, .12, .58, .88))
        colour = np.array(tones)[tone]
        if paint:
            for mask, other in paint(q):
                colour[mask] = np.array(other)[tone[mask]]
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


# How it is wound, the uppermost first: round which axis, from where to where, how many threads, of what colour.
WOUND = (((.2, .9, .5), -.2, .2, 5, AMBER), ((.9, -.3, .35), -.34, .22, 7, IVORY), ((-.5, .5, .75), -.26, .42, 9, BLUE), ((.75, .65, -.2), -.5, .16, 9, IVORY),
         ((-.2, .35, -.9), -.45, .45, 11, BLUE), ((.6, -.75, -.4), -.6, .5, 14, IVORY), ((0, 1, 0), -1.1, 1.1, 28, BLUE))
R = 80


def ball(way, i):
    c, h, t = Canvas(), math.radians(WAYS[way]), i / 6 * math.tau
    axis = np.array((math.sin(h), 0, -math.cos(h)))  # it rolls about this
    x, y = (XX - OX) / R, (YY - OY) / R
    rough = 1 + .012 * np.sin(np.arctan2(y, x) * 34 + i)
    on = np.hypot(x, y) < rough
    z = np.sqrt(np.clip(1 - x * x - y * y, 0, 1))
    n = np.stack((x, y, z))
    lit = np.tensordot(LIGHT, n, 1)
    w = np.tensordot(VIEW.T, n, 1)
    # The point of the ball that is seen there, turned back.
    cr = np.cross(axis, w, axisb=0, axisc=0)
    p = w * math.cos(t) - cr * math.sin(t) + axis[:, None, None] * np.tensordot(axis, w, 1) * (1 - math.cos(t))
    free = on.copy()
    c.put(on, NIGHT)
    for a, lo, hi, count, tones in WOUND:
        lat = np.tensordot(unit(a), p, 1)
        u = (lat - lo) / (hi - lo)
        c.put(free & (u > -.09) & (u < 1.09), INK)
        here = free & (u > 0) & (u < 1)
        q = u * count
        cord = 1 - np.abs(q % 1 - .5) * 2  # 1 in the middle of a thread
        twist = np.sin(np.tensordot(unit(np.cross(a, (.3, .5, .8))), p, 1) * 42 + np.floor(q) * 2)
        tone = np.digitize(lit + .34 * (cord - .5) + .1 * twist, (-.18, .22, .58, .9))
        c.rgb[here] = np.array(tones)[tone][here]
        c.rgb[here & (cord < .2)] = tones[0]
        free &= ~((u > -.09) & (u < 1.09))
    c.ink(INK)
    c.ink(SUN)
    c.ink(BRASS)
    return c


def strand(c, points, r, tones, step=6):
    """A thread through the points, twisted: dark, light, and lighter turns."""
    s = Canvas()
    for tone, share, off in ((tones[1], 1, 0), (tones[2], .74, -.2), (tones[3], .4, -.4)):
        for (x0, y0), (x1, y1) in zip(points, points[1:]):
            near_line(s, x0, y0 + off * r, x1, y1 + off * r, r * share, tone)
    gone = 0
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        gone += math.hypot(x1 - x0, y1 - y0)
        if gone > step:
            gone = 0
            near_line(s, x1 - r * .5, y1 + r * .8, x1 + r * .5, y1 - r * .8, .7, tones[0])
    over(c, s)


def loose(i):
    c, rng = Canvas(), random.Random(6)
    r = (96, 128, 156)[i]
    for k in range((15, 12, 8)[i]):
        a, long, wide = k * 2.4 + rng.uniform(-.3, .3), r * rng.uniform(.5, .95), r * rng.uniform(.18, .4) * (-1 if k % 2 else 1)
        cx, cy = OX + math.cos(a) * r * (.1 + .16 * i), OY + math.sin(a) * r * (.1 + .16 * i) * .9
        pts = []
        for j in range(21):
            t = (j / 20 * (1.7 - .3 * i) - .3) * math.pi
            u, v = math.sin(t * .5 + .2) * long, math.sin(t * 2) * wide * .6
            pts.append((cx + math.cos(a) * (u - long * .3) - math.sin(a) * v, cy + (math.sin(a) * (u - long * .3) + math.cos(a) * v) * .9))
        strand(c, [(min(434, max(6, px)), min(434, max(6, py))) for px, py in pts], (5, 4.4, 3.6)[i], (BLUE, IVORY, AMBER)[k % 3])
    c.ink(INK)
    return c


def bell(i):
    c, a = Canvas(), i * math.pi / 4
    x, y, r = XX - OX, YY - OY, 30
    f, s = x * math.sin(a) - y * math.cos(a), x * math.cos(a) + y * math.sin(a)  # towards its loop, across
    s0 = Canvas()
    s0.put((np.hypot(f - r - 5, s) < 11) & (np.hypot(f - r - 6, s) > 4.6), GOLD)
    s0.put((np.hypot(f - r - 5, s) < 11) & (np.hypot(f - r - 6, s) > 7.5) & (x * .5 + y < 0), SUN)
    over(c, s0)
    s0 = Canvas()
    d = np.hypot(x, y)
    s0.put(d < r, UMBER)
    lit = (-x * .55 - y * .7) / r
    for lim, tone in ((-.62, BRASS), (-.2, GOLD), (.34, SUN)):
        s0.put((d < r - .5) & (lit > lim), tone)
    s0.put(np.hypot(x + 11, y + 13) < 6.5, WHITE)
    s0.put(np.hypot(x + 9, y + 10) < 5, PALE)
    s0.put((d < r) & (np.abs(f - 3) < 5), BRASS)
    s0.put((d < r) & (np.abs(f - 4) < 3) & (lit > -.3), PALE)
    s0.put((d < r) & (np.abs(s) < 3.4) & (f < -5) & (f > -r), INK)
    s0.put((np.abs(s) < 6.6) & (np.abs(f + 10) < 6.6) & (np.hypot(s, f + 10) < 6.6), INK)
    over(c, s0)
    c.ink(INK)
    return c


def chime(i):
    c, r = Canvas(), (54, 78, 102)[i]
    d, a = np.hypot(XX - OX, YY - OY), np.abs(np.arctan2(YY - OY, np.abs(XX - OX)))
    for off, thick, span in ((0, (8, 7, 5)[i], .62), (22, (6, 5, 3.4)[i], .46)):
        taper = np.clip(1 - (a / span) ** 2, 0, 1)
        for share, tone in ((1, GOLD), (.6, PALE), (.28, WHITE)):
            c.put((np.abs(d - r - off) < thick * taper * share) & (a < span), tone)
    c.ink(BRASS)
    return c


def cord(i):
    c, a = Canvas(), i * math.pi / 8
    pts = []
    for j in range(13):
        t = j / 12 - .5
        w = 3.6 * math.sin(t * math.tau)
        pts.append((OX + math.cos(a) * t * 48 - math.sin(a) * w, OY + math.sin(a) * t * 48 + math.cos(a) * w))
    strand(c, pts, 4.4, BLUE)
    return c


def wrap(front, i):
    """Turns of thread round the foe, each a little crooked."""
    c, rng = Canvas(), random.Random(3)
    turns, tight = min(4, i + 1), (1, 1, 1, 1, .86, 1.2, 1.5)[i]
    for k in range(turns):
        high, tilt = (30, 62, 14, 88)[k], (.2, -.24, .1, -.12)[k]
        wide = (64, 63, 60, 50)[k] * tight
        tones = (BLUE, IVORY, AMBER, BLUE)[k]
        for turn in range(1 if front else 2):
            row = []
            for j in range(25):
                t = j / 24 * math.pi
                x = math.cos(t) * wide
                row.append((OX + x, OY - high - turn * 9 + x * tilt * (1 if turn == 0 else .6) + (1 if front else -1) * math.sin(t) * wide * .3))
            if i > 4:  # snapped: a gap, and the ends whip out
                cut = 9 + rng.randrange(6)
                for part, sign in ((row[:cut - i + 4], 1), (row[cut + i - 4:], -1)):
                    ends = [(x + (abs(j - (len(part) - 1 if sign > 0 else 0)) < 5) * (5 - abs(j - (len(part) - 1 if sign > 0 else 0))) * 2.4 * sign * -1 * (i - 4), y - (abs(j - (len(part) - 1 if sign > 0 else 0)) < 5) * (5 - abs(j - (len(part) - 1 if sign > 0 else 0))) * 4) for j, (x, y) in enumerate(part)]
                    if len(ends) > 2 and turn == 0:
                        strand(c, ends, 4 - (i - 5) * .8, tones)
            else:
                strand(c, row, 4.8, WHITE_HOT if i == 4 else tones)
    c.ink(INK)
    return c


WHITE_HOT = (BRASS, SUN, PALE, WHITE, WHITE)
#        arm points to (0 right, 90 up), how far it is out of the anklet, toes spread
POSES = ((196, 0, 0), (180, .5, .4), (164, 1, .7), (156, 1, 1.15), (204, 1, 1.1), (236, 1, 1), (262, 1, .9), (244, .5, .4))


def paw(i):
    s = Scene()
    turn, out, spread = POSES[i]
    a = math.radians(turn)
    # The arm lies in the plane of the picture, pads to the viewer.
    X0, Y0, Z0 = VIEW[0], VIEW[1], VIEW[2]
    F = X0 * math.cos(a) - Y0 * math.sin(a)
    N = unit(Z0 - F * .12)
    S = np.cross(F, N)
    back = 118 * (1 - out)
    at = lambda x, f, n: S * x + F * (f - back) * .84 + N * n
    egg = lambda x, f, n: np.array((S * x, F * f, N * n))
    if i:
        def marks(q):
            yield (np.abs(q[1] * 1.6 % 1 - .5) < .2) & (np.abs(q[0]) > .42), STRIPE
        for f in range(int(back), 116, 5):  # the arm, thicker to the elbow
            tone = STRIPE if f % 45 < 12 and f < 100 else FUR
            s.egg(at(0, f, 0), egg(37 - 6 * math.sin(f / 116 * math.pi), 12, 30), tone, 1)
        for k in range(12):  # tufts at the wrist
            b = k / 12 * math.tau
            o = S * math.cos(b) + N * math.sin(b) * .8
            if 92 > back:
                s.spike(at(0, 92, 0) + o * 27, F * .9 + o * .5, 30, 11, 20 + k, FUR if k % 3 else BLUE)
        s.egg(at(0, 140, 0), egg(52, 42, 27), FUR, 2, marks)
        for k, (x, f, b) in enumerate(((-51, 160, -.42), (-19, 180, -.13), (19, 180, .13), (51, 160, .42))):
            x, b = x * (.86 + .16 * spread), b * (.6 + .8 * spread)
            d = unit(F * math.cos(b) + S * math.sin(b))
            g = np.array((np.cross(d, N) * 20, d * 28, N * 22))
            s.egg(at(x, f, 0), g, FUR if k % 3 else BLUE, 3 + k)
            s.egg(at(x, f, 15) + d * 2, np.array((np.cross(d, N) * 12.5, d * 16, N * 11)), PAD, 10 + k)
            if spread > .5:
                s.spike(at(x, f, 5) + d * 21, d + N * .12, 32 * spread, 9.5, 14 + k, CLAW, bend=N * 14, fat=.72)
        s.egg(at(0, 138, 17), egg(25, 20, 14), PAD, 18)
        for x in (-19, 0, 19):
            s.egg(at(x, 126 if x else 131, 17), egg(14, 14, 13), PAD, 18)
    c = s.canvas()
    # The anklet: a golden ring with a blue stone, full of light, the arm comes out of it.
    fx, fy = math.cos(a), -math.sin(a)
    along = lambda X, Y: (X - OX) * fx + (Y - OY) * fy
    across = lambda X, Y: -(X - OX) * fy + (Y - OY) * fx
    f, w = along(XX, YY), across(XX, YY)
    if i:
        c.on &= f > np.sqrt(np.clip(1 - (w / 46) ** 2, 0, 1)) * 13
    size = .72 if i == 0 else 1
    rear = Canvas()
    for k in range(11):
        b = (k / 10 - .5) * 2.3
        tongue(rear, OX - fx * 4 - fy * math.sin(b) * 34, OY - fy * 4 + fx * math.sin(b) * 34, math.atan2(-fy, -fx) - b, (44 if k % 2 else 64) * size, 8, 4, (GOLD, PALE, WHITE))
    e = lambda r, t: np.hypot(f / (r * .34), w / r) < t
    ring = Canvas()
    for r, tone in ((52, UMBER), (50.5, BRASS), (49, GOLD), (46, SUN), (42, BRASS), (40, INK), (38.5, PALE), (32, WHITE)):
        ring.put(e(r * size, 1), tone)
    out_ = Canvas()
    over(out_, rear, BRASS)
    over(out_, ring)
    over(out_, c)
    # Its near rim lies over the arm.
    near = Canvas()
    rim = e(52 * size, 1) & ~e(40 * size, 1) & (f > 0)
    near.put(rim, BRASS)
    near.put(rim & e(49.5 * size, 1), GOLD)
    near.put(rim & e(46 * size, 1), SUN)
    for sign in (-1, 0, 1):
        x, y = OX + fx * 15.6 * (1 - .2 * abs(sign)) * size - fy * sign * 26 * size, OY + fy * 15.6 * (1 - .2 * abs(sign)) * size + fx * sign * 26 * size
        near.dot(x, y, 9, lambda X, Y: np.abs(X - x) + np.abs(Y - y) < 8 * size, INK)
        near.dot(x, y, 9, lambda X, Y: np.abs(X - x) + np.abs(Y - y) < 6 * size, LILAC)
        near.dot(x - 1, y - 1, 9, lambda X, Y: np.abs(X - x + 1) + np.abs(Y - y + 1) < 3 * size, WHITE)
    over(out_, near)
    out_.ink(INK)
    return out_


def rake(i):
    """Four cuts from the upper left to the lower right, bowed."""
    c = Canvas()
    for k in range(4):
        off = (k - 1.5) * 27
        grow, thin = (.5, 1, 1, 1)[i], (9, 9.5, 6.4, 3)[i] * (1 if k in (1, 2) else .8)
        pts = []
        for j in range(25):
            t = (j / 24 * grow - .5) * (188 if k in (1, 2) else 160)
            u = t / 94
            pts.append((OX + t * .58 + off * .86 + 13 * (1 - u * u), OY + t * .82 - off * .46 - 9 * (1 - u * u), max(0, 1 - abs(j / 24 * 2 - 1) ** 2.2)))
        for share, tone in ((1, GOLD), (.62, PALE), (.34, WHITE)):
            for p, q in zip(pts, pts[1:]):
                w = thin * share * (p[2] + q[2]) / 2
                if w > .5:
                    near_line(c, p[0], p[1], q[0], q[1], w, tone)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r, thin = (62, 104, 122, 138, 150)[i], (1, 1.05, .9, .6, .32)[i]
    for k in range(18):
        a = k / 18 * math.tau + .1
        start = r * (.12 if i < 2 else .44 + .08 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, r * (.98 if k % 3 == 0 else .7) * (1 if i < 2 else .62), 19 * thin * (1.1 if k % 3 == 0 else .85), 0, ((BRASS, SUN, WHITE), (DUSK, LILAC, WHITE), (LILAC, FROST, WHITE))[k % 3])
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        for share, tone in ((.86, SUN), (.7, PALE), (.52, WHITE)):
            c.put(d < r * share * (.84 + .16 * np.cos(a * 9)), tone)
    c.ink(INK)
    return c


def snip(i):
    c, a = Canvas(), i * .8 + .3
    pts = []
    for j in range(11):
        t = j / 10 - .5
        w = 9 * math.sin(t * math.pi * 1.7 + i)
        pts.append((OX + math.cos(a) * t * 34 - math.sin(a) * w, OY + math.sin(a) * t * 34 + math.cos(a) * w))
    strand(c, pts, 3.6, (BLUE, IVORY, AMBER, BLUE)[i])
    return c


def glint(i):
    c, r = Canvas(), (13, 9, 5)[i]
    for grow, tone in ((1, GOLD), (.68, PALE), (.36, WHITE)):
        c.put((np.abs(XX - OX) / (r * grow)) ** .7 + (np.abs(YY - OY) / (r * grow)) ** .7 < 1, tone)
    c.ink(BRASS)
    return c


def main():
    counts = {'loose': (loose, 3), 'bell': (bell, 8), 'chime': (chime, 3), 'cord': (cord, 8), 'paw': (paw, 8), 'rake': (rake, 4), 'burst': (burst, 5), 'snip': (snip, 4), 'glint': (glint, 3)}
    bake('yarn-ball', {**{f'ball-{way}': [(ball, way, i) for i in range(6)] for way in WAYS}, 'back': [(wrap, False, i) for i in range(7)], 'front': [(wrap, True, i) for i in range(7)],
                       **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
