"""Bakes the drill of the blue-beak bird's special (MA17, move 189) into the pixel part pack `feather-drill`.

    python scripts/vfx/specials/bake_feather_drill.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  drill-<angle>     a drill as long as two partners: a golden beak with a screw thread, a white collar, rings of blue and golden
                    feathers, a yellow crest behind: turns (3), breaks (1), for every 15 degrees on the screen; 4 each. The pivot is
                    its middle, its point is 116 from there along the floor
  gale              wind and feathers that whirl round the bird (4), the pivot is on the floor
  burst             the first blow: feathers and wind, hollow (7)
  plume             a loose feather that turns, blue (4) and golden (4)
  spark             (4)
"""
import math
import random

import numpy as np

from bake_thunder_paw import unit
from bake_toy_fortress import Works
from breakup import shards
from pixel_kit import ANGLES, OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb, tongue

INK, NIGHT, NAVY, ROYAL, BLUE, AZURE = rgb('0c0e20', '151a4c', '1f2f92', '2458cc', '26a0f0', '8cdcff')
UMBER, BRONZE, GOLD, SUN, CREAM = rgb('6a420c', 'b8801a', 'f2bc2c', 'ffdc50', 'fff6b8')
SLATE, MIST, SNOW, WHITE = rgb('7c88b8', 'bccae8', 'eef4ff', 'ffffff')
DARK, LIGHT, BRASS, PALE = (NIGHT, NAVY, ROYAL, ROYAL, BLUE), (NAVY, ROYAL, BLUE, BLUE, AZURE), (UMBER, BRONZE, GOLD, SUN, CREAM), (SLATE, MIST, SNOW, WHITE, WHITE)
LONG = 232


def drill(angle, i):
    a = math.radians(angle)
    f = unit((math.cos(a), 0, math.sin(a) / .6))
    s, u = np.array((-f[2], 0, f[0])), np.array((0, 1.0, 0))
    w, turn, tail = Works(), math.radians(40 * (i % 3)), -f * LONG / 2
    out = lambda b: s * math.cos(b) + u * math.sin(b)
    # Behind: the long feathers of its crest, blown outwards.
    for k in range(12):
        b = turn + k / 12 * math.tau
        lie, tones = unit(-f * .86 + out(b) * .62 + out(b + math.pi / 2) * .35), BRASS if k % 4 else PALE
        across = unit(np.cross(lie, out(b)))
        for far, long, wide in ((26, 34, 11.5), (54 if k % 2 else 44, 24, 8)):
            w.egg(tail + f * 38 + out(b) * 34 + lie * far, np.stack([lie * long, across * wide, unit(np.cross(across, lie)) * 6]), tones, 40 + k, lambda q, t=tones: ((np.abs(q[1]) < .13, (t[0], t[1], t[1], t[2], t[2])),))
    # In its back the wind that turns it.
    w.tube(tail + f * 26, f, 112, 44, 34, DARK, 1, lambda end, q, b, r: (
        ((end == 1) & (((b + turn) * 3 / math.tau + r * .035) % 1 < .5), BLUE), ((end == 1) & (((b + turn) * 3 / math.tau + r * .035) % 1 < .2), WHITE), ((end == 1) & (r < 6), WHITE)))
    # Its body: rings of broad feathers that lie over one another and wind round it; the front rings lie on top.
    for ring, (at, r, tones) in enumerate(((44, 50, (LIGHT, DARK)), (72, 49, (BRASS, LIGHT)), (99, 44, (LIGHT, DARK)), (122, 37, (BRASS, LIGHT)))):
        for k in range(6):
            b = turn + k / 6 * math.tau + ring * .5
            o, side = out(b), out(b + math.pi / 2)
            lie = unit(-f + side * .34 + o * .26)
            across = unit(np.cross(lie, o))
            thick, vane = unit(np.cross(across, lie)) * 8, lambda q, t=tones[k % 2]: ((np.abs(q[1]) < .1, (t[1], t[2], t[3], t[4], t[4])),)
            w.egg(tail + f * at + o * (r - 7), np.stack([lie * 30, across * (r * .5), thick]), tones[k % 2], 60 + ring * 6 + k, vane)
            w.egg(tail + f * at + o * (r - 6) + lie * 21, np.stack([lie * 24, across * (r * .3), thick]), tones[k % 2], 60 + ring * 6 + k, vane)
    # A white collar like its brow, then the beak with three threads of gold.
    w.tube(tail + f * 128, f, 13, 37, 33, PALE, 90, lambda end, q, b, r: ((((b - turn) * 9 / math.tau) % 1 < .2, SLATE),))
    w.tube(tail + f * 140, f, LONG - 140, 29, 1.5, (UMBER, UMBER, BRONZE, GOLD, GOLD), 91)
    for start in range(3):
        for k in range(64):
            t = k / 63
            r = 29 * (1 - t) + 1
            b = turn + start * math.tau / 3 + t * 7.6
            w.egg(tail + f * (141 + (LONG - 142) * t) + out(b) * r * .92, np.eye(3) * max(1.6, 7.4 * (1 - t) ** .8), BRASS, 92 + start)
    c = w.canvas()
    if i == 3:
        c.on &= shards(.4, 26, 5)
        c.ink(INK)
    return c


def feather(c, x, y, a, long, wide, tones, bend=.4):
    """A loose feather: a vane with a notch, light on its upper left half, a quill."""
    n, pts = 14, []
    for k in range(n + 1):
        pts.append((x, y, a))
        a += bend / n
        x, y = x + math.cos(a) * long / n, y + math.sin(a) * long / n
    def side(sign, share, more=0.0):
        row = []
        for k, (px, py, b) in enumerate(pts):
            q = wide * share * math.sin(max(0, (k / n - .12) / .88) ** .7 * math.pi) ** .7 * (.5 if k == 9 and sign > 0 else 1) + more
            row.append((px - math.sin(b) * q * sign, py + math.cos(b) * q * sign))
        return row
    c.poly(side(-1, 1, 2.2) + side(1, 1, 2.2)[::-1], INK)
    b = pts[n // 2][2]
    lit = -1 if math.sin(b) * -.6 + math.cos(b) * .8 > 0 else 1
    c.poly(side(-1, 1) + side(1, 1)[::-1], tones[1])
    c.poly(side(lit, 1) + [(p[0], p[1]) for p in pts][::-1], tones[2])
    c.poly(side(lit, .5)[3:-3] + [(p[0], p[1]) for p in pts][3:-3][::-1], tones[3])
    for p, q in zip(pts, pts[1:]):
        near_line(c, p[0], p[1], q[0], q[1], 1, tones[4])


def plume(tones, i):
    c, a = Canvas(), i * math.pi / 2 + .5
    long, wide = (38, 36, 38, 30)[i], (8, 5, 8, 6)[i]
    feather(c, OX - math.cos(a + .2) * long / 2, OY - math.sin(a + .2) * long / 2, a, long, wide, tones, .5 if i % 2 else -.4)
    c.ink(INK)
    return c


def gale(i):
    """Rings of wind, wider towards the top, with feathers that ride on them."""
    c = Canvas()
    for n, (y, r) in enumerate(((-4, 50), (-40, 66), (-80, 82), (-122, 96))):
        start = i * math.tau / 8 + n * 1.9
        for arm in range(2):
            row = [(start + arm * math.tau / 2 + k * .125, k / 18) for k in range(19)]
            for more, tone in ((3, INK), (1, (NAVY, BRONZE)[n % 2]), (0, (BLUE, GOLD)[n % 2]), (-2.2, WHITE)):
                for (b, t), (d, q) in zip(row, row[1:]):
                    w = 7.4 * math.sin(math.pi * (t + .03) * .97) + more
                    if w > .6:
                        near_line(c, OX + math.cos(b) * r, OY + y + math.sin(b) * r * .36, OX + math.cos(d) * r, OY + y + math.sin(d) * r * .36, w, tone)
    for k in range(9):
        b, y = i * math.tau / 8 + k * 2.2, -10 - k * 14
        r = 54 + k * 5.4
        feather(c, OX + math.cos(b) * r, OY + y + math.sin(b) * r * .36, b + math.pi * .62, 34, 7, LIGHT if k % 2 else BRASS, .6)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(16)
    r = (52, 82, 92, 100, 107, 113, 117)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.1, .1) + i * .07
        start = r * (.2 if i < 2 else .5 + .065 * i)
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .88
        if k % 3 == 0:
            tongue(c, x, y, a, r * rng.uniform(.7, 1) * (1 if i < 5 else .7), (13, 14, 12, 10, 8, 5, 3.4)[i], 22, (BLUE, AZURE, WHITE))
        elif i < 6:
            feather(c, x, y, a - .2, r * (.86, .84, .74, .66, .54, .4)[i], (16, 17, 15, 13, 10, 7)[i], LIGHT if k % 3 == 1 else BRASS, .5)
        else:
            tongue(c, x, y, a, 26, 3.4, 5, (ROYAL, AZURE) if k % 3 == 1 else (BRONZE, SUN))
    if i < 2:
        disc(c, OX, OY, r * .72, ((1, GOLD), (.84, SUN), (.6, WHITE)), .92)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (9, 7, 5, 3.4)[i]
    for rr, tone in ((r, SUN if i % 2 else BLUE), (r * .5, WHITE)):
        c.put((np.abs(XX - OX) ** .7 + np.abs(YY - OY) ** .7) < rr ** .7 * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {f'drill-{angle}': [(drill, angle, i) for i in range(4)] for angle in ANGLES}
    bake('feather-drill', {**clips, 'gale': [(gale, i) for i in range(4)], 'burst': [(burst, i) for i in range(7)], 'plume': [(plume, tones, i) for tones in (LIGHT, BRASS) for i in range(4)], 'spark': [(spark, i) for i in range(4)]})


if __name__ == '__main__':
    main()
