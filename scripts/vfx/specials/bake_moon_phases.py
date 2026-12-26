"""Bakes the three moon scythes of the violet rabbit reaper's special (AW11, move 467) into the pixel part pack `moon-phases`.

    python scripts/vfx/specials/bake_moon_phases.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  new, half         a scythe whose blade is the thin or the half moon; the pivot is the lower end of its handle, it leans to the
                    left: dark (1), its light grows (1), shines (2), draws back (1), swings over to the right with a trail (5),
                    to pieces (3); 13 each
  full              the same with the full moon, upright: dark (1), grows (1), shines (2), is eclipsed (2), leans back (2), falls
                    to the right (3), lies (1), lies and is lit (1), to pieces (4); 17
  cut               one cut of light, thin after two pictures (6)
  burst             the blow: slivers of the moon and violet light, hollow (7)
  sliver, mote      what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NIGHT, GRAPE, PLUM, MAUVE = rgb('120a1c', '241634', '3c2456', '5a3a7c', '8258b0')
VIOLET, ORCHID, LILAC, PALE, WHITE = rgb('7a3cc8', 'a86ce8', 'cba4f4', 'ead8ff', 'ffffff')
UMBER, BONE, IVORY = rgb('6c5868', 'bca49c', 'f6e2d2')
HEAD = {'new': 126, 'half': 134, 'full': 146}
CRATERS = ((-22, 16, 11), (12, -24, 9), (20, 18, 13), (-8, -6, 7), (-30, -16, 6), (2, 36, 6), (34, -8, 5))


def frame(deg):
    """u: from the end of the handle outwards, v: across it, to the side it swings to; and the way back to the picture."""
    a = math.radians(deg)
    x, y = XX - OX, YY - OY
    return x * math.sin(a) - y * math.cos(a), x * math.cos(a) + y * math.sin(a), lambda u, v: (OX + u * math.sin(a) + v * math.cos(a), OY - u * math.cos(a) + v * math.sin(a))


def trail(c, deg, back, r1, dark):
    """What a blade leaves in the air: a sickle of light, thick at the blade, along the circle."""
    a = np.degrees(np.arctan2(XX - OX, -(YY - OY)))
    a = (deg - a + 540) % 360 - 180
    r, k = np.hypot(XX - OX, YY - OY), 1 - a / back
    on = (a > 0) & (a < back)
    for w, tone in ((66, GRAPE if dark else VIOLET), (46, VIOLET if dark else ORCHID), (24, ORCHID if dark else PALE), (9, PALE if dark else WHITE)):
        c.put(on & (r < r1) & (r > r1 - w * np.clip(k, 0, 1) ** 1.3), tone)
    c.put(on & (r < r1 - 14) & (r > r1 - 17) & (k > .45), WHITE if not dark else LILAC)
    c.put(on & (r < r1 - 34) & (r > r1 - 36.5) & (k > .62), PALE if not dark else ORCHID)
    c.ink(NIGHT)


def scythe(kind, deg, lit, dark=0.0, sweep=0):
    """`lit`: 0 only a rim, 1 half its light, 2 shines, 3 brighter; `dark`: how far the shadow lies over it."""
    c, (u, v, P) = Canvas(), frame(deg)
    m = HEAD[kind]
    if sweep:
        trail(c, deg + 4, sweep, m + 56, dark > .5)
    # The handle: dark wood, a light down its left side, rings of ivory, a spike at its end.
    s = Canvas()
    top = m - 38 if kind == 'full' else m + 6
    x = P(0, 1)[0] - P(0, -1)[0]
    lite = -1 if x + (P(0, 1)[1] - P(0, -1)[1]) > 0 else 1
    s.put((u > 8) & (u < top - 14 * (kind == 'full')) & (np.abs(v) < 5.6), NIGHT)
    s.put((u > 8) & (u < top - 14 * (kind == 'full')) & (np.abs(v) < 4.4), GRAPE)
    s.put((u > 8) & (u < top - 14 * (kind == 'full')) & (np.abs(v - lite * 2.2) < 1.3), MAUVE)
    s.poly([P(12, -7), P(-9, 0), P(12, 7)], UMBER)
    s.poly([P(12, -5), P(-6, 0), P(12, 1)], IVORY)
    for at in (14, 44, 76) if kind == 'full' else (14, 44, 78, top - 12):
        s.put((np.abs(u - at) < 4.6) & (np.abs(v) < 8.4), UMBER)
        s.put((np.abs(u - at) < 3) & (np.abs(v) < 7.2), BONE)
        s.put((np.abs(u - at) < 3) & (np.abs(v - lite * 3) < 2.6), IVORY)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]
    # The blade.
    s = Canvas()
    if kind == 'new':
        cu, cv, r = 122, 42, 58
        blade = (np.hypot(u - cu, v - cv) < r) & (np.hypot(u - cu + 24, v - cv - 13) > r - 5)
        inside = lambda w: (np.hypot(u - cu, v - cv) < r - w) & (np.hypot(u - cu + 24, v - cv - 13) > r - 5 + w)
    elif kind == 'half':
        cu, cv, r = 134, 6, 57
        blade = (np.hypot(u - cu, v - cv) < r) & (v > cv)
        inside = lambda w: (np.hypot(u - cu, v - cv) < r - w) & (v > cv + w)
    else:
        cu, cv, r = 146, 0, 58
        blade = np.hypot(u - cu, v - cv) < r
        inside = lambda w: np.hypot(u - cu, v - cv) < r - w
    px, py = P(cu, cv)
    shade = ((XX - px) * .6 + (YY - py) * .8) / r  # -1 at the upper left, 1 at the lower right
    d = np.hypot(XX - px, YY - py) / r
    tones = ((NIGHT, NIGHT, GRAPE, GRAPE), (GRAPE, PLUM, MAUVE, ORCHID), (MAUVE, ORCHID, LILAC, PALE), (ORCHID, LILAC, PALE, WHITE))[lit]
    s.put(blade, PLUM if lit == 0 else tones[0])
    if lit:
        s.put(blade & (shade < .5), tones[1])
        s.put(blade & (shade < .12), tones[2])
        s.put(blade & (shade < -.42), tones[3])
    for a, b, w in CRATERS:
        x, y = px + a, py + b
        e = np.hypot(XX - x, (YY - y) * 1.08)
        s.put(inside(7) & (e < w), tones[1] if lit else GRAPE)
        s.put(inside(7) & (e < w) & (np.hypot(XX - x - 2, (YY - y - 2) * 1.08) > w - 1.4), tones[3] if lit else PLUM)
        s.put(inside(7) & (e < w * .55), tones[0] if lit else NIGHT)
    if dark:  # the shadow of the eclipse comes over it from the right, a rim of light stays
        k = np.hypot(XX - px - (1 - dark) * 2.1 * r, YY - py + (1 - dark) * r * .4) < r - 3
        s.put(blade & k, GRAPE)
        s.put(blade & k & (shade < .2) & (d < .92), PLUM)
        s.put(blade & k & (shade < -.3) & (d < .84), VIOLET)
        for a, b, w in CRATERS:
            e = np.hypot(XX - px - a, (YY - py - b) * 1.08)
            s.put(blade & k & (e < w), NIGHT)
            s.put(blade & k & (e < w) & (np.hypot(XX - px - a - 2, YY - py - b - 2) > w - 1.4), MAUVE)
    s.put(blade & ~inside(4), (MAUVE, LILAC, WHITE, WHITE)[lit])  # the edge that cuts
    s.put(blade & ~inside(1.6), (LILAC, PALE, PALE, WHITE)[lit])
    c.put(grown(grown(s.on)) if lit > 1 else grown(s.on), VIOLET if lit > 1 else INK)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]
    # The fitting: a beak of dark bone behind the blade, a clasp over it, a crescent of light in it.
    s = Canvas()
    h = m - 57 if kind == 'full' else m
    if kind != 'full':
        s.poly([P(h - 22, -5), P(h - 6, -20), P(h - 12, -46), P(h + 10, -24), P(h + 18, -2), P(h + 10, 10), P(h - 20, 8)], GRAPE)
        s.poly([P(h + 2, -20), P(h - 8, -40), P(h + 10, -22), P(h + 15, -4), P(h + 6, -6)], BONE)
        s.poly([P(h + 6, -20), P(h + 10, -21), P(h + 14, -6), P(h + 10, -7)], IVORY)
    else:
        for b in (-1, 1):
            s.poly([P(h - 12, b * 4), P(h - 4, b * 20), P(h + 26, b * 38), P(h + 8, b * 14), P(h + 14, 0)], GRAPE)
            s.poly([P(h - 6, b * 10), P(h - 1, b * 19), P(h + 20, b * 33), P(h + 5, b * 13)], BONE if b * lite < 0 else IVORY)
    x, y = P(h, 0)
    for r0, tone in ((11, INK), (9.4, NIGHT)):
        s.dot(x, y, 12, lambda X, Y: np.hypot(X - x, Y - y) < r0, tone)
    s.dot(x, y, 10, lambda X, Y: (np.hypot(X - x, Y - y) < 7.4) & (np.hypot(X - x - 3.4, Y - y + 1.4) > 5.6), WHITE if lit > 1 else ORCHID)
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]
    return c


def leaning(kind, i):
    if i < 4:
        return scythe(kind, -50, (0, 1, 2, 3)[i])
    if i == 4:
        return scythe(kind, -76, 3)
    c = scythe(kind, (-24, 18, 58, 92, 112, 114, 114, 114)[i - 5], 3 if i < 9 else 2, sweep=(58, 96, 112, 84, 40, 0, 0, 0)[i - 5])
    if i > 9:
        c.on &= shards((i - 9) * .26, 22, 4)
        c.ink(INK)
    return c


def full(i):
    if i < 6:
        return scythe('full', 0, (0, 1, 2, 3, 3, 2)[i], (0, 0, 0, 0, .55, 1)[i])
    if i < 8:
        return scythe('full', (-26, -30)[i - 6], 3 - (i - 6), 1)
    c = scythe('full', (6, 44, 74, 80, 80)[min(i - 8, 4)], 2 if i in (8, 9, 11) else 3, 1, sweep=(38, 80, 96, 34, 0)[min(i - 8, 4)])
    if i in (11, 12):  # it breaks along a cut, light in the cracks
        rng = random.Random(6)
        px, py = OX + 146 * math.sin(math.radians(80)), OY - 146 * math.cos(math.radians(80))
        for k in range(7):
            a = k / 7 * math.tau + rng.uniform(-.2, .2)
            x0, y0, q = px, py, a
            for n in range(3):
                q = a + rng.uniform(-.6, .6)
                x1, y1 = x0 + math.cos(q) * 18, y0 + math.sin(q) * 18
                near_line(c, x0, y0, x1, y1, 2.4 - n * .5, ORCHID)
                near_line(c, x0, y0, x1, y1, 1.2 - n * .2, WHITE)
                x0, y0 = x1, y1
    if i > 12:
        c.on &= shards((i - 12) * .2, 26, 8)
        c.ink(INK)
    return c


def cut(i):
    c, a = Canvas(), math.radians(64)
    x, y = XX - OX, YY - OY
    long, wide = (92, 132, 136, 140, 143, 146)[i], (15, 14, 8, 5, 3, 1.6)[i]
    u, v = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
    v = v + (u / long) ** 2 * 26 - 10
    q = np.clip(1 - (u / long) ** 2, 0, 1)
    gap = np.ones_like(q, bool) if i < 3 else np.sin(u * .11 + i) > -.86 + .44 * (i - 3)
    for share, tone in ((1, VIOLET), (.72, LILAC), (.4, WHITE)):
        c.put((np.abs(u) < long) & (np.abs(v) < wide * q * share) & gap, tone)
    c.ink(INK)
    return c


def moon_bit(c, x, y, a, r, tones):
    """A small sickle of the moon, its points to `a`."""
    for k, tone in enumerate(tones):
        rr = r * (1 - k * .16)
        ox, oy = x - math.cos(a) * r * k * .1, y - math.sin(a) * r * k * .1
        c.dot(x, y, r + 1, lambda X, Y: (np.hypot(X - ox, Y - oy) < rr) & (np.hypot(X - ox - math.cos(a) * r * .55, Y - oy - math.sin(a) * r * .55) > r * .86 + k * .6), tone)


def burst(i):
    c, rng = Canvas(), random.Random(21)
    r = (48, 80, 92, 102, 110, 116, 120)[i]
    for k in range(14):
        a = k / 14 * math.tau + rng.uniform(-.1, .1)
        start = r * (.25 if i < 2 else .56 + .05 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * rng.uniform(.6, .95) * (1 if i < 5 else .7), (18, 18, 14, 11, 8, 5, 3)[i], 12 * (1 if k % 2 else -1), (GRAPE, VIOLET, LILAC) if k % 2 else (PLUM, ORCHID, WHITE if i < 5 else PALE))
    c.ink(INK)
    s = Canvas()
    for k in range(9):
        a = (k + .5) / 9 * math.tau + rng.uniform(-.1, .1)
        d = r * rng.uniform(.8, 1.02)
        moon_bit(s, OX + math.cos(a) * d, OY + math.sin(a) * d * .86, a + math.pi + (i * .3 if k % 2 else -i * .3), rng.uniform(13, 21) * (.8, 1, 1, .92, .8, .64, .46)[i], (LILAC, PALE, WHITE))
    c.put(grown(s.on), INK)
    c.put(s.on, WHITE)
    c.rgb[s.on] = s.rgb[s.on]
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        jag = .78 + .22 * np.abs((a / math.tau * 9) % 1 - .5) * 2
        for share, tone in ((.8, ORCHID), (.62, LILAC), (.44, WHITE)):
            c.put(d < r * share * jag, tone)
        c.ink(INK)
    return c


def sliver(i):
    c = Canvas()
    moon_bit(c, OX, OY, i * math.pi / 2 + .5, 12, (ORCHID, PALE, WHITE) if i % 2 else (VIOLET, LILAC, PALE))
    c.ink(INK)
    return c


def mote(i):
    c, r = Canvas(), (8, 6.4, 4.6, 3)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, VIOLET), (.74, LILAC), (.42, WHITE)):
        c.put(np.minimum(x * 3 + y, x + y * 3) < r * share * 1.5, tone)
    c.ink(INK)
    return c


def main():
    clips = {kind: [(leaning, kind, i) for i in range(13)] for kind in ('new', 'half')}
    for name, maker, n in (('full', full, 17), ('cut', cut, 6), ('burst', burst, 7), ('sliver', sliver, 4), ('mote', mote, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('moon-phases', clips)


if __name__ == '__main__':
    main()
