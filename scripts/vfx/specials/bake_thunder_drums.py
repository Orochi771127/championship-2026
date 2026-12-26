"""Bakes the arch of thunder drums of the blue-lightning dragon's special (MA51, move 313) into the pixel part pack
`thunder-drums`.

    python scripts/vfx/specials/bake_thunder_drums.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  arch              a dragon's back bent to an arch, with gold horns and claws; the pivot is the floor under its middle: grows from both
                    feet (2), stands (1), goes to pieces (2); 5
  drum              a big drum of blue lacquer with gold studs and a bolt on its skin, turned a little to the right (turned over: to
                    the left): still (1), charged (1), struck (1), rings on (1), to pieces (2); 6
  stick             a white stick with a gold claw: raised (1), down (1); the pivot is where it strikes
  wave              the sound: a jagged ring that widens (5)
  bolt              lightning from above, the pivot is its foot (5)
  burst             the blow: rays of gold, cyan and blue, hollow (7)
  spark             (4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from bake_thunder_paw import jag
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ray, rgb

INK, NAVY, BLUE, AZURE, SKY, MIST = rgb('10123a', '1a2a7c', '1f52c8', '3a86ec', '7cc0f8', 'd0ecff')
DEEP, TEAL, CYAN, ICE, WHITE = rgb('0c4a8c', '1492d8', '36dcff', 'aef6ff', 'ffffff')
UMBER, BRASS, GOLD, SUN, PALE = rgb('7a4a10', 'c08418', 'f8c22c', 'ffe26a', 'fff8cc')
GREY, SILVER, SNOW = rgb('8c94b8', 'c4cce4', 'f0f4ff')
SCALE, METAL, SKIN, LIT = (NAVY, NAVY, BLUE, AZURE, SKY), (UMBER, BRASS, GOLD, SUN, PALE), (GREY, SILVER, SNOW, SNOW, WHITE), (TEAL, CYAN, ICE, WHITE, WHITE)
WIDE, HIGH, BASE = 122, 134, 18  # the arch; the show knows these, too


def arch(i):
    s = Scene(INK, .3, 0)
    done = (.36, .74, 1, 1, 1)[i]
    spot = lambda t: np.array((WIDE * math.cos(t), BASE + HIGH * math.sin(t), -14))
    for b in (-1, 1):
        reach = math.pi / 2 * done
        turn = lambda t: t if b > 0 else math.pi - t
        steps = 74
        for j in range(int(steps * done) + 1):
            t = j / steps * math.pi / 2
            p, o = spot(turn(t)), np.array((math.cos(turn(t)), math.sin(turn(t)), 0))
            r = 15 - 4 * j / steps
            s.egg(p, r, SCALE, 1 + j // 6 % 2)  # rings of scales
            s.egg(p - o * 5 + (0, 0, 8), r * .7, SKIN, 3 + j // 6 % 2)  # its white belly inside
            if j % 12 == 4 and j < steps - 6:
                s.spike(p + o * 9, o + (0, .35, 0), 30, 7, 6, METAL, bend=(0, 12, 0))
            elif j % 12 == 10:
                s.spike(p + o * 8, o + (0, .5, 0), 20, 7, 7, (NAVY, BLUE, AZURE, SKY, SKY), bend=(0, 8, 0))
        if done < 1:  # the growing end is a spark
            s.spike(spot(turn(reach)), (-b * math.sin(reach), math.cos(reach), 0), 26, 12, 8, LIT)
        for z, x in ((-1, -13), (0, 0), (1, 13)):  # claws on the floor
            foot = np.array((b * WIDE + x, 9, 4))
            s.egg(foot, (np.array((8, 0, 0)), np.array((0, 10, 0)), np.array((0, 0, 12))), SCALE, 9)
            s.spike(foot + (0, 0, 9), (x * .03, -.25, 1), 24, 6.4, 10, METAL, bend=(0, -5, 0))
    if done == 1:  # the horns on its top
        top = spot(math.pi / 2)
        s.egg(top + (0, 2, 6), (np.array((25, 0, 0)), np.array((0, 15, 0)), np.array((0, 0, 16))), SCALE, 11)
        for b in (-1, 1):
            s.limb([top + (b * 14, 8, 4), top + (b * 30, 22, 2), top + (b * 32, 44, 0)], (8, 6, 1.5), 12, METAL)
            s.spike(top + (b * 22, 4, 4), (b, .3, 0), 34, 8, 13, SKIN, bend=(0, 12, 0))
    c = s.canvas()
    if i > 2:
        c.on &= shards((i - 2) * .34, 30, 8)
        c.ink(INK)
    return c


ZIG = ((.16, .74), (-.44, -.02), (-.06, .02), (-.26, -.74), (.46, .16), (.08, .1), (.44, .74))  # the bolt on the skin


def drum(i):
    s, r = Scene(INK, .3), 34
    n = unit((.34, .1, 1))
    e = unit(np.cross((0, 1.0, 0), n))
    u = np.cross(n, e)
    hot = i in (1, 2, 3)
    # The barrel, with its bulge, and hoops of gold at both ends.
    k, h = np.meshgrid(np.linspace(0, math.tau, 1100, endpoint=False), np.linspace(0, 1, 110))
    k, h = k.ravel(), h.ravel()
    o = np.cos(k)[:, None] * e + np.sin(k)[:, None] * u
    gold = (h < .13) | (h > .87)
    wide = r + 7 * np.sin(np.pi * h) + 2.4 * gold
    stave = np.where(gold, 1, np.where((k / math.tau * 16) % 1 < .12, 2, 0))
    s.sheet(o * wide[:, None] - n * (h * 40)[:, None], o + n * ((h - .5) * -.8)[:, None], (SCALE, METAL, (INK, INK, NAVY, NAVY, NAVY)), 1, rows=stave)
    # The skin, in a rim of studs.
    p, q = np.meshgrid(np.linspace(-1, 1, 190), np.linspace(-1, 1, 190))
    p, q = p.ravel(), q.ravel()
    d = np.hypot(p, q)
    p, q, d = p[d < 1], q[d < 1], d[d < 1]
    sink = np.where(d < .82, (3, 1, -7, 3, 3, 3)[i] * (1 - d / .82), 0)
    pick = np.where(d > .84, 1, 0)
    if i == 2:
        pick = np.where(d < .8, 3, pick)
        pick = np.where(d < .5, 4, pick)
    if i == 3:
        pick = np.where((d < .8) & ((d * 4.2) % 1 < .42), 3, pick)
    s.sheet((p[:, None] * e + q[:, None] * u) * (r + 1) + n * sink[:, None], np.tile(n, (len(p), 1)) - (p[:, None] * e + q[:, None] * u) * .5, (SKIN, METAL, SKIN, (CYAN,) * 5, (WHITE,) * 5), 2, rows=pick)
    for j in range(14):
        a = j / 14 * math.tau
        s.egg((math.cos(a) * e + math.sin(a) * u) * r * .93 + n * 1.5, 3.4, METAL, 3)
    if i != 2:
        c = s.canvas()
        shape = lambda big, dx=0, dy=0: [s.flat((e * (x * r * big + dx) + u * (y * r * big + dy)) + n * 2) for x, y in ZIG]
        if hot:
            c.poly(shape(1.12), TEAL)
        c.poly(shape(.98), INK); c.poly(shape(.84), CYAN if hot else BLUE); c.poly(shape(.6, -1, 1), WHITE if hot else AZURE)
    else:
        c = s.canvas()
    if i in (1, 2, 3):
        rng, back = random.Random(i), Canvas()
        for j in range((4, 11, 6)[i - 1]):
            a = j / (4, 11, 6)[i - 1] * math.tau + rng.uniform(-.2, .2)
            r0, r1 = r * 1.12, r * (1.5, 1.95, 1.7)[i - 1] * rng.uniform(.9, 1.1)
            jag(back, OX + math.cos(a) * r0, OY + math.sin(a) * r0, OX + math.cos(a) * r1, OY + math.sin(a) * r1, (2.6, 5, 3)[i - 1], rng, (TEAL, CYAN, WHITE) if j % 3 else (BRASS, SUN, WHITE), 3, .22, True)
        back.ink(INK)
        c.put(back.on & ~c.on, INK)
        only = back.on & (back.rgb != INK).any(2)
        c.rgb[only], c.on[only] = back.rgb[only], True
    if i > 3:
        c.on &= shards((i - 3) * .34, 22, 5)
    c.ink(INK)
    return c


def stick(i):
    s, a = Scene(INK, .3), math.radians((62, 24)[i])
    d = np.array((math.cos(a), math.sin(a), .25))
    head = d * 8
    s.limb([head, head + d * 92], (5.6, 4.2), 1, SKIN)
    for k, tones in ((16, METAL), (44, SCALE), (50, SCALE), (56, SCALE), (62, SCALE), (84, METAL)):
        s.limb([head + d * k, head + d * (k + 4)], (7.4, 7.4), 2 + k, tones)
    s.egg(head, 12, METAL, 90)
    side = unit(np.cross(d, (0, 0, 1)))
    for k in (-1, 0, 1):  # it holds with a claw
        s.spike(head + side * k * 8 + d * 4, -d + side * k * .8 + (0, 0, .5), 19, 5, 91, METAL, bend=-side * k * 8)
    c = s.canvas()
    if i == 1:  # the swish behind it
        back = Canvas()
        for r0, w, tone in ((80, 9, TEAL), (80, 5, CYAN), (81, 2, WHITE)):
            b, dist = np.degrees(np.arctan2(OY - YY, XX - OX)), np.hypot(XX - OX, YY - OY)
            back.put((b > 30) & (b < 76) & (np.abs(dist - r0) < w * (1 - (b - 30) / 46)), tone)
        back.ink(INK)
        take = back.on & ~c.on
        c.rgb[take], c.on[take] = back.rgb[take], True
    return c


def wave(i):
    c = Canvas()
    r, w = (40, 54, 66, 76, 84)[i], (10, 9, 7, 5, 3)[i]
    a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, YY - OY)
    zig = np.abs((a / math.tau * 16) % 1 - .5) * 2
    d = d - 8 * zig
    gap = (a / math.tau * 8 + .1) % 1 < (0, 0, .2, .38, .6)[i]
    for share, tone in ((1, TEAL), (.66, CYAN), (.3, WHITE)):
        c.put((np.abs(d - r) < w * share) & ~gap, tone)
    c.ink(INK)
    return c


def bolt(i):
    c, rng = Canvas(), random.Random(3)
    row, x = [(OX, OY)], OX
    for k in range(1, 8):
        x += (15 if k % 2 else -17) * rng.uniform(.7, 1.2)
        row.append((x, OY - k * 28))
    thick = (4, 12, 10, 6, 3)[i]
    if i > 2:
        rows = [row[k:k + 2] for k in range(0, 7, 2)] if i == 3 else [row[1:3], row[4:6]]
    else:
        rows = [row]
    for share, tone in ((1, TEAL), (.68, CYAN), (.36, WHITE)):
        for part in rows:
            for (x0, y0), (x1, y1) in zip(part, part[1:]):
                lean = 3 if share == 1 else 0
                c.poly([(x0 - thick * share + lean, y0), (x0 + thick * share, y0), (x1 + thick * share, y1), (x1 - thick * share, y1)], tone)
    if i in (1, 2):
        for k, side in ((2, 1), (4, -1), (5, 1)):
            jag(c, *row[k], row[k][0] + side * 40, row[k][1] + 34, 4.6, rng, (BRASS, SUN, WHITE) if side > 0 else (TEAL, CYAN, WHITE), 3, .24, True)
        for k in range(7):  # where it strikes
            a = math.pi + k / 6 * math.pi
            x, y = OX + math.cos(a) * 12, OY + math.sin(a) * 4
            c.poly([(x - 6, OY + 3), (OX + math.cos(a) * (44 if k % 2 else 30), OY + math.sin(a) * (24 if k % 2 else 34)), (x + 6, OY + 3)], SUN if k % 2 else ICE)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(9)
    r = (54, 88, 100, 110, 118, 124, 128)[i]
    inner = (.4, .42, .5, .6, .7, .79, .86)[i]
    for k in range(24):
        a, kind = k / 24 * math.tau + .06, k % 3
        ray(c, OX, OY, a, r * inner, r * (1.12, .86, .7)[kind] * rng.uniform(.92, 1.08) + (0 if i < 2 else 8), (.17, .15, .13, .1, .075, .05, .034)[i], ((BRASS, SUN), (TEAL, ICE), (NAVY, AZURE))[kind], .9)
    if i < 2:
        for share, tone in ((.72, CYAN), (.56, ICE), (.4, WHITE)):
            q = [(OX + math.cos(k / 16 * math.tau) * r * share * (1.12 if k % 2 else .8), OY + math.sin(k / 16 * math.tau) * r * share * (1 if k % 2 else .72)) for k in range(16)]
            c.poly(q, tone)
    c.ink(INK)
    return c


def spark(i):
    c, rng = Canvas(), random.Random(i + 12)
    a, r = i * 1.2 + .3, (18, 16, 12, 8)[i]
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, (4.4, 3.8, 3, 2.2)[i], rng, (TEAL, CYAN, WHITE) if i % 2 == 0 else (BRASS, SUN, WHITE), 3, .3)
    c.ink(INK)
    return c


def main():
    counts = {'arch': (arch, 5), 'drum': (drum, 6), 'stick': (stick, 2), 'wave': (wave, 5), 'bolt': (bolt, 5), 'burst': (burst, 7), 'spark': (spark, 4)}
    bake('thunder-drums', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
