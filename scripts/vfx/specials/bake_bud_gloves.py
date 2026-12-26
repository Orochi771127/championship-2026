"""Bakes the flower fists of the thorn-flower queen's special (MA46, move 238) into the pixel part pack `bud-gloves`.

    python scripts/vfx/specials/bake_bud_gloves.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  arm               a thorny vine with a closed bud for a fist that strikes to the right, the pivot is its foot: comes out of the
                    floor (3), keeps its guard (2), draws back (1), shoots forward (1), hits (1), goes to pieces (4); 12
  flower            the bud, open, seen from the front, thorns round it: opens (3), shines (1), stands (2), its petals leave (5); 11
  lip               the petals before the foe's feet: open (2), stand (2), leave (3); 7
  pow               the light of a blow, hollow (7)
  petal, thorn      (6 and 4)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK = rgb('1c1420')[0]
PINK = rgb('8c2454', 'cc4680', 'f07aa4', 'ffa6c0', 'ffd6de')
ROSE = rgb('6c1a48', 'a83068', 'd85088', 'f47ca4', 'ffb0c6')
HOT = rgb('d85088', 'f47ca4', 'ffb0c6', 'ffe0e6', 'ffffff')
LEAF = rgb('1e3426', '2f5034', '5a7a30', '94ac40', 'c8d868')
VINE = rgb('1e3426', '2f5034', '46683a', '7c9a3c', 'b4c858')
GOLD = rgb('8a5414', 'cc8c20', 'f4bc3c', 'ffdc72', 'fff6c4')


def blade(c, x, y, angle, long, wide, tones, curl=0.0, full=.62, rib=True):
    """A petal or a leaf from its root to its point: a lit half and a dark one, a light edge, its own dark outline."""
    if long < 5 or wide < 2:
        return
    s = Canvas()
    ux, uy = math.cos(angle), math.sin(angle)
    k = ((XX - x) * ux + (YY - y) * uy) / long
    q = np.clip(k, 0, 1)
    side = -(XX - x) * uy + (YY - y) * ux - curl * q * q
    half = wide * np.where(q < full, np.sin(np.clip(q / full, 0, 1) ** .8 * math.pi / 2) * .9 + .1, np.cos(np.clip((q - full) / (1 - full), 0, 1) * math.pi / 2) ** .8)
    on = (k >= 0) & (k <= 1) & (np.abs(side) <= half)
    # The half that looks to the upper left is the light one.
    lit = 1 if (-uy * -.6 + ux * -.8) > 0 else -1
    u = side * lit / np.maximum(half, 1)
    s.put(on, tones[1])
    s.put(on & (u > -.42), tones[2])
    s.put(on & (u > .06) & (q > .12), tones[3])
    s.put(on & (u > .5) & (q > .3) & (q < .93), tones[4])
    s.put(on & (q < .2 + .1 * np.cos(side * .5)), tones[1])
    s.put(on & (q < .1 + .07 * np.cos(side * .6)), tones[0])
    if rib:
        s.put(on & (np.abs(side) < .9) & (q > .12) & (q < .8), tones[1])
        for f in (.34, .5, .66):
            s.put(on & (np.abs(q - f - np.abs(side) / long * .8) < .9 / long) & (np.abs(side) < half * .62), tones[1])
    c.put(grown(s.on), INK)
    c.rgb[s.on], c.on[s.on] = s.rgb[s.on], True


def spine(c, x, y, angle, long, wide, tones=GOLD):
    """A thorn."""
    ux, uy = math.cos(angle), math.sin(angle)
    p = lambda a, b: (x + ux * a - uy * b, y + uy * a + ux * b)
    s = Canvas()
    s.poly([p(-1, -wide), p(long * .4, -wide * .6), p(long, 0), p(long * .4, wide * .6), p(-1, wide)], tones[1])
    lit = 1 if (uy * .6 - ux * .8) > 0 else -1
    s.poly([p(-1, wide * lit), p(long * .4, wide * .6 * lit), p(long, 0), p(-1, 0)], tones[2])
    s.poly([p(1, wide * .7 * lit), p(long * .4, wide * .5 * lit), p(long * .7, 0), p(1, wide * .3 * lit)], tones[3])
    c.put(grown(s.on), INK)
    c.rgb[s.on], c.on[s.on] = s.rgb[s.on], True


def stalk(c, row, r0, r1):
    """A vine along a row of points, light on its upper left side."""
    n = len(row)
    for grow, off, tone in ((1.6, 0, INK), (0, 0, VINE[1]), (-.24, -.16, VINE[2]), (-.55, -.32, VINE[3]), (-.8, -.42, VINE[4])):
        for k, (p, q) in enumerate(zip(row, row[1:])):
            r = r0 + (r1 - r0) * k / n
            rr = r + grow if grow > 0 else r * (1 + grow)
            if tone is VINE[4] and k % 4 > 1:
                continue
            near_line(c, p[0] + off * r, p[1] + off * r, q[0] + off * r, q[1] + off * r, rr, tone)


def bud(c, x, y, a, size, squash=1.0, bright=False):
    """The fist: a closed bud with its point to `a`, thorns for knuckles, dark leaves behind. (x, y): where the vine ends."""
    ux, uy = math.cos(a), math.sin(a)
    at = lambda f, s: (x + (ux * f * squash - uy * s / squash ** .5) * size, y + (uy * f * squash + ux * s / squash ** .5) * size)
    pink, rose = (HOT, PINK) if bright else (PINK, ROSE)
    w = 1 / squash ** .5
    for s in (-1, 1):  # leaves that stand off
        blade(c, *at(4, s * 8), a + s * 1.0, 56 * size, 14 * size * w, LEAF, s * 10 * size)
    for f, s, turn, long, wide, tones in ((8, -17, -.2, 78, 21, rose), (8, 17, .2, 78, 21, rose), (4, 0, 0, 92, 24, rose)):
        blade(c, *at(f, s), a + turn * w, long * size * squash, wide * size * w, tones, -turn * 60 * size, .5)
    for s in (-27, -10, 10, 27):  # knuckles
        spine(c, *at(58 - abs(s) * .5, s), a + s * .013, 44 * size, 7 * size)
    for f, s, turn, long, wide, tones, curl in ((2, -20, .05, 74, 20, pink, 12), (2, 20, -.05, 74, 20, pink, -12), (0, 1, -.03, 76, 21, pink, 5)):
        blade(c, *at(f, s), a + turn, long * size * squash, wide * size * w, tones, curl * size, .52)
    for s, turn, long in ((-19, -.2, 40), (19, .2, 40), (0, 0, 46)):  # the cup
        blade(c, *at(-6, s * .8), a + turn, long * size * squash, 13 * size * w, LEAF, -turn * 34 * size, .45)


def curve(p0, p1, p2, p3, n=22):
    out = []
    for k in range(n + 1):
        t = k / n
        b = ((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3)
        out.append(tuple(OX + sum(w * p[0] for w, p in zip(b, (p0, p1, p2, p3))) if j == 0 else OY + sum(w * p[1] for w, p in zip(b, (p0, p1, p2, p3))) for j in (0, 1)))
    return out


#        the bends of the vine, where the bud sits, its way, its size, pressed together
POSES = (((-8, -14), (-8, -22), (0, -28), -80, .42, 1), ((-24, -30), (-34, -60), (-10, -70), -40, .7, 1), ((-40, -36), (-62, -96), (-22, -104), -6, .94, 1),
         ((-44, -34), (-72, -100), (-26, -106), 6, 1, 1), ((-48, -34), (-78, -92), (-28, -99), 10, 1, 1),
         ((-30, -46), (-120, -110), (-74, -112), 16, 1, .9), ((-6, -46), (6, -62), (52, -56), 2, 1.06, 1.14), ((-10, -50), (4, -66), (54, -56), 2, 1.12, .74))


def arm(i):
    c = Canvas()
    b1, b2, end, way, size, squash = POSES[i] if i < 8 else POSES[4]
    a = math.radians(way)
    row = curve((0, 4), b1, b2, end)
    # Thorns and leaves along it, then the vine over their roots.
    for k in range(2, len(row) - 3, 3):
        (x, y), (x2, y2) = row[k], row[k + 1]
        t = math.atan2(y2 - y, x2 - x)
        s = 1 if (k // 3) % 2 else -1
        spine(c, x, y, t + s * 1.2, (16 + 7 * (k % 2)) * min(1, size + .2) + 7, 5.4)
    if i > 1:
        for k, s in ((5, -1), (11, 1), (15, -1)):
            (x, y), (x2, y2) = row[k], row[k + 1]
            blade(c, x, y, math.atan2(y2 - y, x2 - x) + s * .9, 36, 10, LEAF, s * 8)
    stalk(c, row, 10 * min(1, size + .2), 7 * min(1, size + .2))
    if i == 6:  # air along its way
        for s, back, long in ((-42, -6, 74), (40, 2, 66), (-54, 26, 44)):
            x, y = OX + end[0] + back, OY + end[1] + s
            near_line(c, x - long, y, x, y, 1.6, PINK[3])
            near_line(c, x - long * .5, y, x, y, 2.4, PINK[4])
    bud(c, OX + end[0], OY + end[1], a, size, squash, i == 7)
    # Earth at its foot.
    for k in range(9):
        u = (k / 8 - .5) * 2
        x, y, up = OX + u * 30, OY + 8 - 9 * u * u, (9, 16, 12)[k % 3] * (1.3 if i < 3 else 1)
        c.poly([(x - 8, y + 4), (x - 2 + u * 7, y - up), (x + 8, y + 4)], INK)
        c.poly([(x - 6.4, y + 3), (x - 2 + u * 7, y - up + 2), (x + 6.4, y + 3)], LEAF[1] if k % 2 else VINE[0])
        c.poly([(x - 6.4, y + 3), (x - 2 + u * 7, y - up + 2), (x - 1, y + 3)], LEAF[2])
    c.ink(INK)
    if i > 7:
        c = wilt(c, (i - 7) / 4.6, 5)
    return c


def wilt(c, k, seed):
    """It falls to bits like a dry flower: pieces that shrink and sink."""
    from breakup import shards
    out = Canvas()
    on = c.on & shards(k, 30, seed)
    ys, xs = np.nonzero(on)
    ty = np.round(ys + 26 * k * k * (1 + .4 * np.sin(xs * .05))).astype(int)
    ok = (ty > 1) & (ty < 438)
    out.rgb[ty[ok], xs[ok]], out.on[ty[ok], xs[ok]] = c.rgb[ys[ok], xs[ok]], True
    out.ink(INK)
    return out


def flower(i):
    c = Canvas()
    open_ = (.42, .72, 1.06, 1, 1, .98)[i] if i < 6 else 1
    gone, sway = max(0, i - 5) / 5.4, (0, 0, 0, 0, .05, -.03)[i] if i < 6 else 0
    lit = i in (2, 3)
    rng = np.random.default_rng(3)
    def ring(n, r0, long, wide, tones, turn, order, maker=blade, **more):
        for k in range(n):
            a = -math.pi / 2 + (k + turn) / n * math.tau + sway
            luck = rng.random()
            t = min(1, max(0, gone * 1.7 - luck * .7 - order * .06))
            r = r0 * open_ + 74 * t
            y = math.sin(a) * r + 46 * t * t
            size = open_ * (1 - t) ** .7
            if size > .16:
                maker(c, OX + math.cos(a + .3 * t) * r, OY + y, a + t * (1.2 if k % 2 else -1.2), long * size, wide * size, tones, **more)
    ring(10, 40, 98, 15, LEAF, .5, 3)
    ring(10, 62, 78, 7.4, GOLD, .5, 2, spine)
    ring(9, 22, 104, 32, ROSE if not lit else PINK, 0, 2, full=.66)
    ring(9, 18, 82, 28, PINK if not lit else HOT, .5, 1, full=.66)
    ring(7, 14, 58, 21, ROSE if not lit else PINK, .2, 0, full=.64)
    if gone < .75:  # the golden heart
        r = 22 * open_ * (1 - gone)
        for k in range(12):
            a = k / 12 * math.tau
            spine(c, OX + math.cos(a) * r * .8, OY + math.sin(a) * r * .8, a, r * .95, r * .2)
        for g, off, tone in ((1.1, 0, INK), (1, 0, GOLD[1]), (.84, -.08, GOLD[2]), (.55, -.2, GOLD[3]), (.25, -.3, GOLD[4])):
            c.dot(OX + r * off, OY + r * off, r * 1.3, lambda X, Y: np.hypot(X - OX - r * off, Y - OY - r * off) < r * g, tone)
    c.ink(INK)
    return c


def lip(i):
    c = Canvas()
    open_, gone = (.5, .85, 1, 1, 1, 1, 1)[i], max(0, i - 3) / 3.6
    sway = .04 if i == 3 else 0
    for k, (x, a, long, tones) in enumerate(((-66, 2.62, 58, ROSE), (66, .52, 58, ROSE), (-40, 2.2, 52, PINK), (40, .94, 52, PINK), (0, 1.57, 40, PINK))):
        size = open_ * (1 - gone) ** .8
        if size < .2:
            continue
        d = 1 if x > 0 else -1 if x < 0 else 0
        px, py = OX + x * .72 * open_ + d * 40 * gone, OY - 8 + 7 * (1 - abs(x) / 70) + 18 * gone * gone
        spine(c, px + d * 6, py, a - d * .42, 46 * size, 5 * size)
        blade(c, px, py, a + sway * d + gone * d, long * size, 19 * size, tones, d * -8 * size, .6)
    c.ink(INK)
    return c


def pow_(i):
    c, rng = Canvas(), random.Random(4)
    r = (52, 86, 92, 101, 109, 116, 121)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.07, .07)
        r0 = r * (.1 if i < 2 else .5 + .08 * i)
        long, wide = r * rng.uniform(.95, 1.25) * (1.1 if k % 3 == 0 else .9) - r0, (12, 13, 11, 8.6, 6.4, 4.4, 2.8)[i]
        x, y = OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .9
        p = lambda f, s: (x + math.cos(a) * f - math.sin(a) * s, y + (math.sin(a) * f + math.cos(a) * s) * .9)
        for share, tone in ((1, PINK[1] if k % 3 else GOLD[1]), (.72, PINK[3] if k % 3 else GOLD[2]), (.4, PINK[4] if k % 3 else GOLD[4])):
            c.poly([p(0, 0), p(long * .3, -wide * share), p(long * (.5 + .5 * share), 0), p(long * .3, wide * share)], tone)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        lobes = .8 + .2 * np.abs(np.cos(a * 4.5))
        for share, tone in ((.72, PINK[2]), (.58, PINK[4]), (.4, GOLD[4])):
            c.put(d < r * share * lobes, tone)
    c.ink(INK)
    return c


def petal(i):
    c = Canvas()
    a, wide = i * 1.05 + .3, (9, 6, 3.4, 8, 5, 9)[i]
    long = 26
    blade(c, OX - math.cos(a) * long / 2, OY - math.sin(a) * long / 2, a, long, wide, PINK if i % 2 else ROSE, 6, .6, False)
    c.ink(INK)
    return c


def thorn(i):
    c, a = Canvas(), i * math.pi / 2 + .5
    spine(c, OX - math.cos(a) * 9, OY - math.sin(a) * 9, a, 22, 5)
    c.ink(INK)
    return c


def main():
    counts = {'arm': (arm, 12), 'flower': (flower, 11), 'lip': (lip, 7), 'pow': (pow_, 7), 'petal': (petal, 6), 'thorn': (thorn, 4)}
    bake('bud-gloves', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
