"""Bakes the mirror and the black fire of the succubus queen's special (AW48, move 441) into the pixel part pack `black-mirror`.

    python scripts/vfx/specials/bake_black_mirror.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mirror            a tall mirror in a frame of thorns with the horns and wings of its mistress, the pivot is the middle of the
                    glass, LOW above the floor: comes up (3), dark glass (2), a shadow stands in it (1), its eyes open (2), it burns
                    (3), the glass cracks (2), is out (1), the frame goes to pieces (4); 18
  brier             thorns on the floor before it: grow (3), stand (1), to pieces (2)
  fire              one flame of black fire (6)
  burst             the blow: splinters of glass and black flames, hollow (7)
  shard, ember      a splinter that turns over, a spark (4, 4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NIGHT, PLUM, GRAPE, MAUVE, LILAC = rgb('120a18', '2a1c34', '453252', '68507a', '9680a8', 'd4c0dc')
WINE, CERISE, ROSE, PINK, BLUSH = rgb('5e1038', 'a81c58', 'ee3484', 'ff7cb2', 'ffd4e6')
UMBER, CLAY, SAND, CREAM, WHITE = rgb('654a3a', '9a785a', 'cfae88', 'f0dcb8', 'fffaf0')
SOOT, DUSK, VIOLET, ORCHID, GLEAM = rgb('0c0612', '381a4c', '5a2c78', '8a4cb0', 'c898ee')
FRAME, TRIM, GEM = (NIGHT, PLUM, GRAPE, MAUVE, LILAC), (UMBER, CLAY, SAND, CREAM, WHITE), (WINE, CERISE, ROSE, PINK, BLUSH)
UP, LOW, WIDE, TALL = np.array((0, 1.0, 0)), 130, 58, 98


def outline(t, more=0.0):
    """The rim of the glass: an oval that ends in a point."""
    s = np.sin(t)
    return np.cos(t) * (WIDE + more), s * (TALL + more) + 18 * np.maximum(0, s) ** 7


def inside(more=0.0):
    x, y = XX - OX, OY - YY
    top = 18 * np.maximum(0, np.clip(y / (TALL + more), 0, 1)) ** 7
    return np.hypot(x / (WIDE + more), (y - top) / (TALL + more)) < 1


def wing(c, side):
    """One wing of a bat, fingers of black over a skin of rose."""
    p = lambda x, y: (OX + side * x, OY - y)
    root, tips = (62, 34), ((104, 92), (128, 44), (118, -2), (92, -34))
    skin = [p(*root), p(*tips[0])]
    for a, b in zip(tips, tips[1:]):
        skin += [p((a[0] + b[0]) / 2 * .88 + root[0] * .12, (a[1] + b[1]) / 2 * .9 + root[1] * .1), p(*b)]
    skin.append(p(58, -40))
    c.poly(skin, CERISE if side < 0 else WINE)
    c.poly([p(66, 34), p(100, 82), p(112, 60), p(118, 44), p(104, 22), p(76, 10)], ROSE if side < 0 else CERISE)
    if side < 0:
        c.poly([p(74, 42), p(100, 76), p(106, 60)], PINK)
    for k, (x, y) in enumerate(tips):
        for r, tone in ((5.4, INK), (4, PLUM), (2, GRAPE if side > 0 else MAUVE)):
            near_line(c, *p(*root), *p(x, y), r - k * .4, tone)
    x, y = p(*tips[0])
    tongue(c, x, y, -math.pi / 2 - side * .4, 22, 5, 5 * side, (UMBER, SAND, CREAM))


def shadow(c, glass, i):
    """The shadow of the foe in the glass; it wakes and burns."""
    d = Canvas()
    breath = (0, 2, 0, 3, 1, 4)[i % 6]
    ell = lambda x, y, a, b: d.put(np.hypot((XX - OX - x) / a, (OY - YY - y) / b) < 1, SOOT)
    ell(0, 34 + breath, 25, 27)
    ell(0, -34, 42, 48)
    ell(0, -4 + breath / 2, 38, 22)
    ell(-36, -28, 13, 40); ell(36, -28, 13, 40)
    for x, tall in ((-8, 26), (4, 36)):  # smoke drifts from its head
        tongue(d, OX + x, OY - 46 - breath, -math.pi / 2 + x * .016, tall, 6, (12, -11)[i % 2], (SOOT, SOOT))
    if i >= 3:  # black fire on it
        rng = random.Random(i)
        for k in range(15):
            x = -46 + k * 6.6
            h = 34 + 34 * math.cos(x / 34) if abs(x) < 50 else 20
            tongue(d, OX + x, OY - (48 if abs(x) < 24 else 8) + rng.uniform(-6, 26), -math.pi / 2 + rng.uniform(-.2, .2), h * rng.uniform(.8, 1.3), 12, rng.uniform(-14, 14), (ORCHID if k % 3 else ROSE, DUSK, SOOT))
    ring = grown(grown(d.on)) & glass
    c.put(ring, ORCHID if i < 3 else ROSE)
    on = d.on & glass
    c.rgb[on], c.on[on] = d.rgb[on], True
    if i >= 1:
        big = (0, 1, 1.15, 1.3, 1.5, 1.3)[i]
        for side in (-1, 1):
            x, y = OX + side * 10.5, OY - 36 - breath
            for r, tone in ((1, CERISE), (.8, ROSE), (.45, BLUSH)):
                eye = (np.abs(XX - x) / (8.4 * big * r) + np.abs(YY - y - side * (XX - x) * -.42) / (4.6 * big * r)) < 1
                c.put(eye & glass, tone)


def crack(c, glass, much):
    rng = random.Random(8)
    for k in range(9 if much else 5):
        a, x, y = k / (9 if much else 5) * math.tau + .3, OX + 5, OY - 22
        for step in range(5 if much else 3):
            b = a + rng.uniform(-.5, .5)
            nx, ny = x + math.cos(b) * 27, y + math.sin(b) * 30
            d = Canvas()
            near_line(d, x, y, nx, ny, 2.6 - step * .3, WHITE)
            c.put(grown(d.on) & glass, VIOLET); c.put(d.on & glass, WHITE if step < 2 else GLEAM)
            if much and step == 1:
                near_line(d, nx, ny, nx + math.cos(b + 1.2) * 26, ny + math.sin(b + 1.2) * 26, 1.4, GLEAM)
                c.put(d.on & glass, GLEAM)
            x, y = nx, ny


def mirror(i):
    c, glass = Canvas(), inside(2)
    for side in (-1, 1):
        wing(c, side)
    c.ink(INK)
    # The glass, dark, with a slanting sheen.
    if i < 13:
        band = (XX - OX) * .8 + (YY - OY) * .55 + (0, 0, 0, 0, 26, 0, 9, 0, 0, 0, 0, 0, 0)[i]
        c.put(glass, DUSK)
        c.put(glass & (np.hypot((XX - OX + 10) / 60, (YY - OY + 16) / 92) < .82), VIOLET)
        c.put(glass & (np.abs(band + 58) < 9), ORCHID); c.put(glass & (np.abs(band + 40) < 4), ORCHID)
        c.put(glass & (np.abs(band - 60) < 5), VIOLET)
        if i >= 5:
            shadow(c, glass, min(i - 5, 5))
        else:
            c.put(glass & (np.abs(band + 60) < 4), GLEAM)
        if i >= 11:
            crack(c, glass, i > 11)
    else:  # splinters are left in the frame
        x, y = XX - OX, YY - OY
        a = np.arctan2(y / TALL, x / WIDE)
        left = np.hypot(x / WIDE, y / TALL) > .74 + .22 * np.abs((a / math.tau * 17) % 1 - .5) * 2 + .06 * np.sin(a * 5)
        c.put(glass, INK)
        c.on[glass & ~grown(left)] = False
        c.put(glass & left, VIOLET); c.put(glass & left & (x + y < -20), ORCHID)
    # The frame.
    s = Scene(INK, .1)
    t = np.linspace(-math.pi / 2, math.pi * 1.5, 150)
    x, y = outline(t, 9)
    s.limb([(p, q, 0) for p, q in zip(x, y)], [9.4] * 150, 1, FRAME, 2.4)
    x, y = outline(t, 1)
    s.limb([(p, q, 5) for p, q in zip(x, y)], [3.6] * 150, 2, TRIM, 2)
    for k in range(26):  # thorns, long and short
        a = -math.pi / 2 + (k + .5) / 26 * math.tau
        p, q = outline(np.array(a), 14)
        out = unit((math.cos(a) * 1.25, math.sin(a), 0))
        turn = np.array((-out[1], out[0], 0)) * (1 if math.cos(a) > 0 else -1)
        long = 30 if k % 2 else 19
        s.spike((p, q, 2), out + turn * .3, long, 6.4, 3 + k % 2, lambda v: FRAME if v < .62 else TRIM, bend=turn * 11, fat=.8)
    for k in range(9):  # a stem of thorns winds round it
        a = -math.pi / 2 + (k - 4) * .28
        p, q = outline(np.array(a), 11)
        s.egg((p, q, 9), (np.array((6, 9, 0)) if k % 2 else np.array((8, -6, 0)), (3, 4, 1) if k % 2 else (3, 4, 1), (0, 0, 4)), GEM if k == 4 else TRIM, 6)
    for side in (-1, 1):  # her horns, a gem between them; claws for feet
        s.spike((side * 17, TALL + 24, 4), (side * .9, .62, 0), 74, 13, 8 + side, lambda v: FRAME, bend=(-side * 34, 34, 0), fat=.7)
        s.spike((side * 19, TALL + 27, 12), (side * .9, .66, 0), 46, 6.4, 11, GEM, bend=(-side * 15, 17, 0), fat=.7)
        for k in range(3):
            s.spike((side * (28 + k * 9), -TALL - 4 + k * 5, 4), (side * (.3 + k * .3), -1, .2), 36 - k * 4, 8, 12 + k, FRAME if k != 1 else TRIM, bend=(-side * 8, 0, 6), fat=.7)
    s.egg((0, TALL + 28, 10), ((12, 0, 0), (0, 16, 0), (0, 0, 8)), TRIM, 15)
    s.egg((0, TALL + 28, 16), ((8, 0, 0), (0, 11, 0), (0, 0, 7)), GEM, 16)
    f = s.canvas()
    c.rgb[f.on], c.on[f.on] = f.rgb[f.on], True
    if i < 3:
        down = (196, 118, 44)[i]
        c.rgb, c.on = np.roll(c.rgb, down, 0), np.roll(c.on, down, 0)
        c.on &= (YY < OY + LOW) & (YY > down)
        c.ink(INK)
    if i > 13:
        c.on &= shards((i - 13) * .22, 34, 6)
        c.ink(INK)
    return c


def brier(i):
    s, rng = Scene(INK, .3), random.Random(2)
    reach = (.4, .74, 1, 1, 1, 1)[i]
    for k, (x0, x1, z, high) in enumerate(((-112, 6, 0, 26), (112, -12, 5, 23), (-70, 72, 12, 15))):
        n = 40
        pts = [np.array((x0 + (x1 - x0) * t, high * abs(math.sin(t * math.pi * 2.5)) * (1 - .3 * t), z + 8 * math.cos(t * 7))) for t in np.linspace(0, reach, n)]
        s.limb(pts, [6 * (1 - .5 * t) for t in np.linspace(0, 1, n)], 1 + k, FRAME)
        for j in range(2, n, 5):
            s.spike(pts[j], (rng.uniform(-.7, .7), 1, .3), 17, 4.6, 5 + k, lambda v: FRAME if v < .5 else TRIM, fat=.8)
        if reach > .9 and k < 2:
            p = pts[n - 1] + (0, 5, 4)
            for q in range(5):  # a rose at its end
                b = q / 5 * math.tau
                s.egg(p + np.array((math.cos(b) * 6, math.sin(b) * 5, 2)), 6.4, GEM, 9)
            s.egg(p + np.array((0, 0, 8)), 4.6, (WINE, WINE, CERISE, ROSE, ROSE), 10)
    c = s.canvas()
    if i > 3:
        c.on &= shards((i - 3) * .36, 22, 3)
        c.ink(INK)
    return c


def fire(i):
    c, r = Canvas(), (.5, .86, 1, 1, .8, .46)[i]
    sway = (8, -10, 12, -12, 10, -8)[i]
    tip = [(-17, .62), (17, .7), (-7, .84), (0, 1.1)]
    for layer in range(3):
        for k, (x, tall) in enumerate(tip):
            tones = ((ROSE, ORCHID)[k % 2], DUSK, SOOT)[layer]
            tongue(c, OX + x * r, OY + 16 - layer * 2, -math.pi / 2 + x * .012, 96 * tall * r * (1 - .17 * layer), 20 * r * (1 - .24 * layer) + 1, sway * (1 if k % 2 else -.8), (tones,))
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (62, 98, 110, 119, 126, 131, 134)[i]
    for k in range(22):
        a, kind = k / 22 * math.tau + rng.uniform(-.06, .06), k % 2
        start = r * (.16 if i < 2 else .45 + .08 * i)
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .92
        w = (20, 22, 19, 15, 11, 7, 4.4)[i]
        if kind == 0:
            tongue(c, x, y, a, r * (.86 if i < 5 else .46), w, 13 * (1 if k % 4 else -1), (ROSE, DUSK, SOOT) if k % 4 else (ORCHID, DUSK, SOOT))
        else:  # splinters of the glass
            long = r * (.66 if i < 5 else .4)
            p = lambda f, z: (x + math.cos(a) * long * f - math.sin(a) * w * .62 * z, y + math.sin(a) * long * f + math.cos(a) * w * .62 * z)
            c.poly([p(0, -.3), p(.36, -1), p(1, 0), p(.5, .9), p(.1, .5)], VIOLET)
            c.poly([p(0, -.3), p(.36, -1), p(1, 0), p(.4, .1)], GLEAM)
            c.poly([p(.2, -.3), p(.4, -.7), p(.72, -.2)], WHITE)
    if i < 2:
        ang, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .92)
        jag = .72 + .28 * np.abs((ang / math.tau * 11 + .2) % 1 - .5) * 2
        for share, tone in ((.94, ORCHID), (.78, GLEAM), (.56, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def shard(i):
    c, a = Canvas(), i * .8 + .3
    w = (1, .55, .9, .3)[i]
    p = lambda f, z: (OX + math.cos(a) * f * 17 - math.sin(a) * z * 10 * w, OY + math.sin(a) * f * 17 + math.cos(a) * z * 10 * w)
    c.poly([p(-1, -.2), p(-.1, -1), p(1, .1), p(.1, 1)], VIOLET)
    c.poly([p(-1, -.2), p(-.1, -1), p(1, .1)], (GLEAM, ORCHID, GLEAM, WHITE)[i])
    c.poly([p(-.5, -.2), p(-.1, -.7), p(.3, -.2)], WHITE)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (8, 6.6, 5, 3.4)[i]
    for share, tone in ((1, ROSE if i % 2 else ORCHID), (.68, PINK if i % 2 else GLEAM), (.36, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    bake('black-mirror', {name: [(maker, i) for i in range(n)] for name, maker, n in (('mirror', mirror, 18), ('brier', brier, 6), ('fire', fire, 6), ('burst', burst, 7), ('shard', shard, 4), ('ember', ember, 4))})


if __name__ == '__main__':
    main()
