"""Bakes the bowling bomb of the bean robot's special (AW26, move 382) into the pixel part pack `bomb-alley`.

    python scripts/vfx/specials/bake_bomb_alley.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  bomb-<way>        a round bomb with four eyes like its master's belly, a cream cap and a burning fuse; it rolls to the right (R),
                    down to the right (DR), towards the viewer (D), 40 degrees each picture; backwards it rolls away (9 each)
  board             one board of the lane, an arrow of light on it; the lane runs to -90 degrees on the floor (away from the
                    viewer), and on in steps of 15 to 90 (13)
  lamp              a lamp beside the lane: dark, lit, bright (3)
  pin               a pin of light: grows (2), stands (1), white (1); its foot at the pivot
  tumble            a pin that flies, 45 degrees each picture (8)
  burst             the blow: fire in an orange ring, hollow (7)
  shell, spark, puff   pieces of the bomb, sparks, smoke (4 each)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, PITCH, COAL, SLATE, STONE, FOG = rgb('0b060c', '221a24', '39343c', '554e58', '7d7680', 'aca4ac')
CLAY, SAND, CREAM, PALE, WHITE = rgb('a8896c', 'd8bf9c', 'f3e2cb', 'fdf4e2', 'ffffff')
RUST, BURNT, ORANGE, AMBER, YOLK, LIGHT = rgb('7c2c0c', 'c4500c', 'f4810e', 'ffa838', 'ffd768', 'fff3bc')
BLUE = rgb('4b5fa0')[0]
X, Y = XX - OX, YY - OY
R = 63
WAYS = {'R': 0, 'DR': 45, 'D': 90}
unit = lambda v: np.array(v, float) / np.linalg.norm(v)


def onto(c, s, ink=INK):
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def turn(axis, phi):
    x, y, z = axis
    k = np.array(((0, -z, y), (z, 0, -x), (-y, x, 0)))
    return np.eye(3) + math.sin(phi) * k + (1 - math.cos(phi)) * k @ k


def bomb(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    spin = turn((math.sin(a), 0, -math.cos(a)), math.radians(40 * i - 24))
    sx, sy = X / R, -Y / R
    q = sx * sx + sy * sy
    deep = np.sqrt(np.clip(1 - q, 0, 1))
    n = np.stack([sx, sy * .8 + deep * .6, -sy * .6 + deep * .8], -1)
    body = n @ spin  # the same point on the bomb as it was made: y is the pole with the fuse
    lit = n @ unit((-.56, .72, .46))
    on = q < 1
    def paint(where, tones, shift=0.0):
        step = np.clip(np.floor((lit + .42 + shift) / 1.36 * len(tones)), 0, len(tones) - 1).astype(int)
        for k, tone in enumerate(tones):
            c.put(on & where & (step == k), tone)
    # The fuse, before or behind the ball.
    pole = spin @ np.array((0, 1.0, 0))
    screen = lambda p: (OX + p[0] * R, OY - (p[1] * .8 - p[2] * .6) * R)
    lean = spin @ np.array((0, 0, 1.0))
    def fuse():
        s = Canvas()
        points = [screen(pole * (1 + .42 * k / 8) + lean * .2 * math.sin(k / 8 * 2.6)) for k in range(9)]
        for tone, r in ((SAND, 4.4), (CREAM, 2.6)):
            for p, p2 in zip(points, points[1:]):
                near_line(s, *p, *p2, r, tone)
        for k in range(1, 8, 2):
            s.dot(*points[k], 4, lambda A, B: np.abs(A - points[k][0] + B - points[k][1]) < 1.2, CLAY)
        onto(c, s)
        s, (x, y) = Canvas(), points[-1]
        for k in range(5):
            b = -math.pi / 2 + (k - 2) * .62 + .2 * math.sin(i * 2.3 + k)
            tongue(s, x, y + 3, b, (22, 30, 38, 28, 20)[(k + i) % 5 if k != 2 else 2], 8, 4 * math.sin(i * 1.9 + k), (BURNT, AMBER, LIGHT))
        s.put(np.abs(XX - x) + np.abs(YY - y) < 8, YOLK); s.put(np.abs(XX - x) + np.abs(YY - y) < 5, WHITE)
        onto(c, s, RUST)
    before = pole @ np.array((0, .6, .8)) > -.1
    if not before:
        fuse()
    c.put(np.hypot(X, Y) < R + 1.4, INK)
    paint(True, (INK, PITCH, COAL, SLATE, STONE))
    c.put(on & (np.abs(np.abs(body[..., 1]) - .5) < .022), INK)
    for k in range(4):  # seams between the eyes, and the eyes
        b = math.radians(45 + 90 * k)
        side = body @ np.array((math.cos(b), 0, math.sin(b)))
        edge = np.abs(body @ np.array((-math.sin(b), 0, math.cos(b))))
        c.put(on & (side > 0) & (edge < .02) & (np.abs(body[..., 1]) < .5), INK)
        for v in (-.28, .28):
            d = np.linalg.norm(body - unit((math.cos(b), v, math.sin(b))), axis=-1)
            paint(d < .075, (CLAY, SAND, CREAM, PALE))
        b = math.radians(90 * k)
        d = np.linalg.norm(body - np.array((math.cos(b), 0, math.sin(b))), axis=-1)
        for reach, tones in ((.55, (INK,)), (.515, (CLAY, SAND, CREAM, PALE, PALE)), (.37, (INK,)), (.335, (RUST, BURNT, ORANGE, AMBER, YOLK)), (.165, (INK,)), (.135, (COAL, SLATE, STONE))):
            paint(d < reach, tones)
    for pole_side, reach in ((1, .66), (-1, .5)):
        d = np.linalg.norm(body - np.array((0, pole_side, 0)), axis=-1)
        paint(d < reach + .08, (INK,)); paint(d < reach + .04, (RUST, BURNT, ORANGE, AMBER, YOLK)); paint(d < reach - .07, (INK,)); paint(d < reach - .1, (CLAY, SAND, CREAM, PALE, WHITE))
        if pole_side < 0:
            paint(d < .2, (INK,)); paint(d < .16, (BURNT, ORANGE, AMBER))
        else:
            paint(d < .28, (INK,)); paint(d < .24, (PITCH, COAL, SLATE, STONE))
    # A gleam, and light from below on its rim.
    g = np.hypot((sx + .46) * 1.0 + (sy - .56) * .6, (sy - .56) * 1.3 - (sx + .46) * .5)
    c.put(on & (g < .15), WHITE)
    c.put(on & (np.hypot(sx + .22, sy - .74) < .05), WHITE)
    c.put(on & (q > .885) & (lit < -.12) & (sx + sy * -.6 > .3), BURNT)
    if before:
        fuse()
    c.ink(INK)
    return c


def board(way):
    c, a = Canvas(), math.radians(way)
    p = lambda u, v, z=0: (OX + math.cos(a) * u - math.sin(a) * v, OY + (math.sin(a) * u + math.cos(a) * v) * .6 - z)
    slab = lambda u, v, z: [p(-u, -v, z), p(u, -v, z), p(u, v, z), p(-u, v, z)]
    for z, tone in ((-5, INK), (-3, PITCH), (-1, COAL)):
        c.poly(slab(16, 50, z), tone)
    c.poly(slab(16, 50, 1), BURNT)
    c.poly(slab(14.4, 48.4, 1), AMBER)
    c.poly(slab(12, 45.4, 1), COAL)
    c.poly(slab(11, 44.6, 1), LIGHT)
    for v in (-1, 1):  # the gutters
        c.poly([p(-11, v * 36, 1), p(11, v * 36, 1), p(11, v * 44.6, 1), p(-11, v * 44.6, 1)], AMBER)
        c.poly([p(-11, v * 35, 1), p(11, v * 35, 1), p(11, v * 37, 1), p(-11, v * 37, 1)], BURNT)
        c.poly([p(-11, v * 25, 1), p(-6, v * 25, 1), p(-6, v * 14, 1), p(-11, v * 14, 1)], YOLK)
        c.poly([p(5, v * 32, 1), p(11, v * 32, 1), p(11, v * 20, 1), p(5, v * 20, 1)], YOLK)
    c.poly([p(-11, -15, 1), p(-2, -15, 1), p(11, 0, 1), p(-2, 15, 1), p(-11, 15, 1), p(1, 0, 1)], BURNT)
    c.poly([p(-8, -13, 1), p(-2.6, -13, 1), p(9, 0, 1), p(-2.6, 13, 1), p(-8, 13, 1), p(3.4, 0, 1)], ORANGE)
    c.ink(INK)
    return c


def lamp(i):
    c = Canvas()
    c.put((np.abs(X) < 6) & (Y > -8) & (Y < 5 + np.sqrt(np.clip(36 - X * X, 0, 99)) * .3), COAL)
    c.put((np.abs(X) < 6) & (X < -1) & (Y > -8) & (Y < 5), SLATE)
    r = (9, 9, 11.5)[i]
    if i == 2:
        for k in range(8):
            b = k / 8 * math.tau + .2
            tongue(c, OX + math.cos(b) * 9, OY - 13 + math.sin(b) * 9, b, 13, 4, 0, (AMBER, LIGHT))
    q = np.hypot(X, Y + 13)
    tones = ((PITCH, COAL, SLATE), (BURNT, ORANGE, YOLK), (AMBER, YOLK, WHITE))[i]
    c.put(q < r, tones[0]); c.put(np.hypot(X + 1, Y + 14) < r * .82, tones[1]); c.put(np.hypot(X + 2.4, Y + 15.6) < r * .46, tones[2])
    c.put((np.abs(X) < 8) & (np.abs(Y + 5) < 2.2), CREAM)
    c.ink(INK)
    return c


def pinshape(c, x, y, white, cut=0.0):
    """`x` across, `y` up from its foot, 92 high."""
    t = np.clip(y / 92, 0, 1)
    w = np.interp(t, (0, .06, .2, .36, .52, .68, .76, .86, .94, 1), (8, 10, 16.4, 19, 15.4, 8, 7.6, 11, 9, 0))
    on = (y > 0) & (y < 92) & (np.abs(x) < w) & (t > cut)
    c.put(on, AMBER if not white else YOLK)
    c.put(on & (np.abs(x + 1) < w - 2.4), YOLK if not white else LIGHT)
    c.put(on & (np.abs(x + 1.6) < w - 4.6), LIGHT if not white else WHITE)
    c.put(on & (np.abs(x + 3.4) < w * .42), WHITE)
    for lo, hi in ((.625, .665), (.705, .745)):
        c.put(on & (t > lo) & (t < hi), ORANGE)
        c.put(on & (t > lo) & (t < hi) & (x < -2), AMBER)
    c.put(on & (np.hypot(x, (y - 31)) < 8), ORANGE)
    c.put(on & (np.hypot(x, (y - 31)) < 5.6), COAL)
    c.put(on & (np.hypot(x + 1, (y - 32)) < 2.8), YOLK)


def pin(i):
    c = Canvas()
    if i < 2:  # light that takes its shape from below
        t = -Y / 92
        for w, tone in ((1, AMBER), (.66, LIGHT), (.34, WHITE)):
            c.put((t > 0) & (t < (.55, 1.0)[i] * (1 - .1 * w)) & (np.abs(X) < w * (12 + 5 * np.sin(np.clip(t, 0, 1) * 3)) * (1 - np.clip(t / (.55, 1.0)[i], 0, 1) ** 3)), tone)
        c.ink(BURNT)
    else:
        pinshape(c, X, -Y, i == 3)
        c.ink(RUST)
    return c


def tumble(i):
    c, a = Canvas(), i / 8 * math.tau
    x, y = X * math.cos(a) + Y * math.sin(a), X * math.sin(a) - Y * math.cos(a)
    pinshape(c, x, y + 44, False)
    c.ink(RUST)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(11)
    r = (58, 94, 100, 109, 117, 123, 127)[i]
    for k in range(30):
        arm = k % 5 == 0
        a = k / 30 * math.tau + .3 + (0 if arm else rng.uniform(-.07, .07))
        start = r * (.2 if i < 2 else .48 + .07 * i)
        long = r * ((1.0 if arm else rng.uniform(.42, .66)) * (1 if i < 2 else .84 - .08 * i))
        tones = (BURNT, AMBER, LIGHT) if i < 3 else (RUST, ORANGE, YOLK) if i < 5 else (PITCH, BURNT, AMBER)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .9, a, long, (19, 20, 18, 15, 11, 8, 5)[i] * (1.15 if arm else .9), 0 if arm else rng.uniform(-12, 12), tones)
    if 1 < i < 6:  # the ring
        q = np.hypot(X, Y / .9)
        ring = r * (.5 + .085 * i)
        wide = (13, 12, 9, 6)[i - 2]
        for share, tone in ((1, BURNT), (.68, ORANGE), (.34, YOLK)):
            c.put(np.abs(q - ring - 2 * np.sin(np.arctan2(Y, X) * 9)) < wide * share, tone)
    if i < 2:
        q = np.hypot(X, Y / .9) * (1 + .05 * np.sin(np.arctan2(Y, X) * 9))
        for share, tone in ((.78, ORANGE), (.66, YOLK), (.5, LIGHT), (.36, WHITE)):
            c.put(q < r * share, tone)
    c.ink(INK)
    return c


def shell(i):
    """A piece of the ball's wall."""
    c, a = Canvas(), (.4, 1.7, 3.3, 4.6)[i]
    x, y = X * math.cos(a) + Y * math.sin(a), -X * math.sin(a) + Y * math.cos(a)
    q, b = np.hypot(x, y + 20), np.arctan2(x, y + 20)
    on = (q < 34) & (q > 23 - 2 * np.sin(b * 9)) & (np.abs(b + .1 * np.sin(q)) < .56 + .1 * np.sin(q * .9))
    c.put(on, COAL); c.put(on & (q > 30.5), SLATE if i % 2 else CREAM); c.put(on & (q < 26), BURNT); c.put(on & (np.abs(b) < .2) & (q > 28), ORANGE)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (13, 10, 7, 4.4)[i]
    for share, tone in ((1, ORANGE), (.7, YOLK), (.42, WHITE)):
        c.put((np.abs(X) / (r * share)) ** .66 + (np.abs(Y) / (r * share)) ** .66 < 1, tone)
    c.ink(RUST)
    return c


def puff(i):
    c, rng = Canvas(), random.Random(2 + i)
    spots = [(rng.uniform(-13, 13), rng.uniform(-9, 9), rng.uniform(9, 13) * (1, 1.12, .84, .5)[i]) for _ in range(6)]
    for dx, shrink, tone in ((0, 1, PITCH), (1.4, .84, COAL), (2.8, .62, SLATE), (4, .36, STONE if i else AMBER)):
        for x, y, r in spots:
            c.put(np.hypot(X - x + dx, Y - y + dx) < r * shrink, tone)
    c.ink(INK)
    return c


def main():
    clips = {f'bomb-{way}': [(bomb, way, i) for i in range(9)] for way in WAYS}
    clips['board'] = [(board, w) for w in range(-90, 91, 15)]
    for name, maker, n in (('lamp', lamp, 3), ('pin', pin, 4), ('tumble', tumble, 8), ('burst', burst, 7), ('shell', shell, 4), ('spark', spark, 4), ('puff', puff, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('bomb-alley', clips)


if __name__ == '__main__':
    main()
