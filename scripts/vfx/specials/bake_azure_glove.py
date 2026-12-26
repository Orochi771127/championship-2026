"""Bakes the boxing ring and the gloves of the blue-fist wolf's special (GR06, move 72) into the pixel part pack `azure-glove`.

    python scripts/vfx/specials/bake_azure_glove.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ring-back         the mat, two corner posts and three glowing ropes behind the foe: rises (3), stands (2), bulges (1),
                    to pieces (4); 10
  ring-front        the two near posts and two thin ropes before it, the same 10
  jab, hook         a glove of shadow with a burning rim, straight or from above; its knuckles are at the pivot: flies (2),
                    strikes (1), to pieces (4); 7 each
  upper             a blue glove bigger than the foe that breaks upwards out of the mat, its wrist at the pivot: (3), then to
                    pieces (5); 8
  pow               the blow: a star that opens, hollow after two pictures (7)
  scrap, spark      pieces of the glove and sparks (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NIGHT, NAVY, COBALT, BLUE = rgb('0b0f22', '131c40', '1d2c6c', '2a44b4', '3f6cf0')
SKY, CYAN, ICE, WHITE = rgb('7fb2ff', '3fdcea', 'b4f8f6', 'ffffff')
BROWN, GOLD, SUN, PEARL, MIST = rgb('8a4e1c', 'e89a34', 'ffd27a', 'f2ecee', 'b9b4cc')
REAL, SHADE = (NAVY, COBALT, BLUE, SKY), (NIGHT, NAVY, rgb('24408f')[0], rgb('3a63b8')[0])


def glove(c, x, y, angle, s, tones, thumb=1, flat=1.0, cuff=True, lit=False):
    tones = ((COBALT, BLUE, SKY, ICE) if tones is REAL else (NAVY, COBALT, BLUE, CYAN)) if lit else tones
    """A boxing glove whose knuckles touch (x, y) and that strikes along `angle`; `thumb` is the side the thumb is on."""
    ux, uy = math.cos(angle), math.sin(angle)
    U = ((XX - x) * ux + (YY - y) * uy) / s / flat
    V = ((XX - x) * uy - (YY - y) * ux) / s * thumb * flat
    lu, lv = (-.6 * ux - .8 * uy), (-.6 * uy + .8 * ux) * thumb  # where the light comes from, along the glove and across it

    def egg(u0, v0, ru, rv, turn=0.0):
        a, b = math.cos(turn), math.sin(turn)
        def inside(k):
            du, dv = U - u0 - lu * (1 - k) * ru * .5, V - v0 - lv * (1 - k) * rv * .5
            return np.hypot((du * a + dv * b) / ru, (-du * b + dv * a) / rv) <= k
        return inside

    if cuff:
        for half, u0, u1, tone in ((29, -136, -98, tones[0]), (25, -134, -102, MIST if tones[0] is not NIGHT else tones[1])):
            c.put((U > u0) & (U < u1) & (np.abs(V) < half + (U + 117) ** 2 * .008), tone)
        shine = (V * lv + U * 0 > 4)
        c.put((U > -133) & (U < -103) & (np.abs(V) < 23) & shine, PEARL if tones is REAL else tones[2])
        for u in (-131, -104):
            band = (np.abs(U - u) < 5.4) & (np.abs(V) < 33)
            c.put(band, BROWN if tones is REAL else CYAN)
            c.put(band & (np.abs(U - u) < 3.6), GOLD if tones is REAL else CYAN)
            c.put(band & (np.abs(U - u) < 3.6) & (V * lv > 8), SUN if tones is REAL else ICE)
        for k in (-1, 0, 1):  # laces
            c.put((np.abs(U + 117 - V * .5 * k) < 1.7) & (np.abs(V) < 13), COBALT if tones is REAL else CYAN)
    fist, palm, heel = egg(-43, -2, 43, 43), egg(-62, 5, 44, 38), egg(-84, 1, 34, 34)
    for k, tone in zip((1, .84, .62, .36), tones):
        c.put(fist(k) | palm(k) | (heel(k) if k > .5 else fist(k)), tone)
    # The seam where the fingers bend, and the thumb over it.
    for r in (62, 101):
        c.put((np.abs(np.hypot(U + 102, V + 34) - r) < 1.3) & (V < (12 if r > 90 else 20)) & (fist(.97) | palm(.97)), tones[0])
    finger = egg(-58, 36, 34, 16, -.14)
    c.put(grown(grown(finger(1))) & (fist(1) | palm(1)), tones[0])
    for k, tone in zip((1, .8, .55, .3), tones):
        c.put(finger(k), tone)
    gloss = egg(-36 + lu * 20, -4 + lv * 22, 11, 6, .5)
    c.put(gloss(1), ICE if tones is REAL else tones[3])
    c.put(gloss(.6), WHITE if tones is REAL else CYAN)


def rimmed(c):
    """A shadow has a burning edge: cyan outside, then ink."""
    c.put(grown(grown(c.on)) & ~c.on, CYAN)
    c.ink(INK)


def shadow(i, angle):
    c, a = Canvas(), math.radians(angle)
    if i < 3:
        for k in range(7):  # it tears fire along behind it
            v = (k - 3) * 11
            r = random.Random(k + i * 9).uniform(.7, 1.1)
            tongue(c, OX - math.cos(a) * 122 + math.sin(a) * v, OY - math.sin(a) * 122 - math.cos(a) * v, a + math.pi + v * .008, (64, 74, 40)[i] * r * .8, 8, 6 * (1 if k % 2 else -1), (COBALT, BLUE, CYAN))
        c.ink(INK)
    s = Canvas()
    glove(s, OX, OY, a, (.92, .94, .98)[min(i, 2)], SHADE, 1, (1, 1.04, .86)[min(i, 2)], lit=i == 2)
    if i > 2:
        s.on &= shards((i - 2) * .22, 20, 9)
    rimmed(s)
    c.put(s.on, INK)
    c.rgb[s.on] = s.rgb[s.on]
    return c


def upper(i):
    c = Canvas()
    high = (126, 178, 206)[min(i, 2)]
    if i < 4:
        for k in range(9):  # wind and fire round its wrist
            u = (k - 4) * 9 + math.copysign(54, k - 4.1)
            r = random.Random(k + i).uniform(.7, 1.1)
            tongue(c, OX + u, OY + 4, -math.pi / 2 + u * .0022, (120, 185, 150, 80)[i] * r * (1 - abs(abs(k - 4) - 2) * .14), 6.5, 0, (COBALT, BLUE, CYAN))
        c.ink(INK)
    s = Canvas()
    glove(s, OX, OY - high, -math.pi / 2, 1.44, REAL, -1, (1.04, 1.03, 1)[min(i, 2)], lit=i == 0)
    s.on &= YY < OY + 4
    for k in range(11):  # the torn mat
        u = (k / 10 - .5) * 2
        s.poly([(OX + u * 62 - 10, OY + 12 - 6 * u * u), (OX + u * 74, OY - 12 - 7 * ((k * 5) % 3)), (OX + u * 62 + 10, OY + 12 - 6 * u * u)], COBALT if k % 2 else NAVY)
    if i > 2:
        s.on &= shards((i - 2) * .18, 27, 3)
    s.ink(INK)
    c.on &= ~grown(s.on) if i < 4 else c.on
    c.put(s.on, INK)
    c.rgb[s.on] = s.rgb[s.on]
    return c


FAR, NEAR = ((-92, -30), (92, -30)), ((-116, 34), (116, 34))


def post(c, x, y, high):
    if high < 4:
        return
    for r, off, tone in ((8, 0, NAVY), (6, -.8, COBALT), (3, -2.6, BLUE), (1.2, -3.6, SKY)):
        near_line(c, OX + x + off, OY + y - 4, OX + x + off, OY + y - high, r, tone)
    for h in (2, high - 2):
        c.put((np.abs(XX - OX - x) < 11) & (np.abs(YY - OY - y + h) < 5), BROWN)
        c.put((np.abs(XX - OX - x) < 9.5) & (np.abs(YY - OY - y + h) < 3.6), GOLD)
        c.put((np.abs(XX - OX - x + 4) < 4) & (np.abs(YY - OY - y + h + 1) < 2), SUN)


def rope(c, p, q, bow, r, glow):
    for s, tone in ((1, COBALT), (.74, CYAN), (.36, WHITE if glow else ICE)):
        for k in range(12):
            f = lambda t: (OX + p[0] + (q[0] - p[0]) * t, OY + p[1] + (q[1] - p[1]) * t + bow * math.sin(math.pi * t))
            near_line(c, *f(k / 12), *f((k + 1) / 12), max(.6, r * s), tone)


def ring(i, near):
    c = Canvas()
    rise, glow, gone = (.35, .75, 1, 1, 1, 1, 1, 1, 1, 1)[i], i in (4, 5), max(0, i - 5) * .22
    high = 128 * rise
    if not near:
        flat = [(FAR[0][0] - 14, FAR[0][1] - 6), (FAR[1][0] + 14, FAR[1][1] - 6), (NEAR[1][0] + 16, NEAR[1][1] + 9), (NEAR[0][0] - 16, NEAR[0][1] + 9)]
        mid = lambda k: [(OX + x * k, OY + 2 + (y - 2) * k) for x, y in flat]
        c.poly([(x, y + 7) for x, y in mid(1)], NIGHT)
        c.poly(mid(1), NAVY)
        c.poly(mid(.95), CYAN if glow else BLUE)
        c.poly(mid(.9), COBALT)
        c.poly(mid(.52), BLUE)
        c.poly(mid(.44), COBALT)
        for x, y in FAR:
            post(c, x, y, high)
        for h in ((.34, .62, .9) if rise > .5 else ()):
            y = high * h
            rope(c, (FAR[0][0], FAR[0][1] - y), (FAR[1][0], FAR[1][1] - y), -12 if i == 5 else 3, 3.4, glow)
            for s in (0, 1):
                rope(c, (FAR[s][0], FAR[s][1] - y), (NEAR[s][0], NEAR[s][1] - y), 3, 3.4, glow)
    else:
        for h in ((.34, .62) if rise > .5 else ()):
            y = high * h
            rope(c, (NEAR[0][0], NEAR[0][1] - y), (NEAR[1][0], NEAR[1][1] - y), 12 if i == 5 else 5, 2.6, glow)
        for x, y in NEAR:
            post(c, x, y, high)
    c.ink(INK)
    if gone:
        c.on &= shards(gone, 22, 3 + near)
        c.ink(INK)
    return c


def pow_(i):
    c, rng = Canvas(), random.Random(14)
    r = (64, 92, 98, 106, 114, 120, 124)[i]
    if i < 2:
        for s, tone in ((1, COBALT), (.88, CYAN), (.7, ICE), (.5, WHITE)):
            c.poly([(OX + math.cos(k / 24 * math.tau) * r * s * q, OY + math.sin(k / 24 * math.tau) * r * s * q * .94) for k in range(24) for q in [(1 if k % 4 == 1 else .82) if k % 2 else .56]], tone)
    else:
        for k in range(16):
            a, big = k / 16 * math.tau + .1, k % 2 == 0
            start, end, w = r * (.56 + .06 * (i - 2)), r * (1.1 if big else .86) + 6 * i, (.15, .12, .09, .06, .035)[i - 2]
            p = lambda q, b: (OX + math.cos(a + b) * q, OY + math.sin(a + b) * q * .94)
            c.poly([p(start, 0), p(start * 1.12, -w), p(end, 0), p(start * 1.12, w)], COBALT if big else BLUE)
            c.poly([p(start * 1.04, 0), p(start * 1.13, -w * .66), p(end * .95, 0), p(start * 1.13, w * .66)], CYAN)
            c.poly([p(start * 1.08, 0), p(start * 1.14, -w * .34), p(end * .84, 0), p(start * 1.14, w * .34)], WHITE)
    c.ink(INK)
    return c


def scrap(i):
    c, a = Canvas(), i * .9 + .2
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a))
    c.poly([p(-11, -6), p(2, -10), p(12, 0), p(3, 9), p(-9, 6)], COBALT)
    c.poly([p(-9, -5), p(2, -8), p(8, -1), p(-4, 2)], BLUE)
    c.poly([p(-7, -4), p(1, -6), p(2, -3), p(-5, -1)], SKY)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (11, 9, 6.5, 4)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for s, tone in ((1, BLUE), (.76, CYAN), (.46, WHITE)):
        c.put((x * y < r * s * 1.1) & (x + y < r * s * 1.3), tone)
    c.ink(INK)
    return c


def main():
    clips = {'ring-back': [(ring, i, False) for i in range(10)], 'ring-front': [(ring, i, True) for i in range(10)],
             'jab': [(shadow, i, 0) for i in range(7)], 'hook': [(shadow, i, 42) for i in range(7)]}
    for name, maker, n in (('upper', upper, 8), ('pow', pow_, 7), ('scrap', scrap, 4), ('spark', spark, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('azure-glove', clips)


if __name__ == '__main__':
    main()
