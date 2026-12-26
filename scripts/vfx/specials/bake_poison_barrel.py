"""Bakes the barrel of slime of the rotten-mud slime monster's special (MA26, move 300) into the pixel part pack `poison-barrel`.

    python scripts/vfx/specials/bake_poison_barrel.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  barrel            a barrel as big as a house in yellow and brown stripes, with iron hoops: rolls (4), tips over (3), pours (2),
                    is empty and falls to pieces (4); 13
  fall              the slime that pours down behind the foe, its pivot is on the floor: comes down (3), flows (3), thins (3); 9
  mound             the slime round the foe's feet: swells (3), bubbles (3), sinks (4); 10
  slick             a flat puddle: spreads (3), dries (2); 5
  burst             the blow: slime, hollow (7)
  bubble            swells (4), bursts (1); 5
  glob              (4)
"""
import math
import random

import numpy as np

from bake_root_hands import LIGHT, VIEW, Scene, fling, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, rgb, tongue

INK, SOOT, UMBER, RUST, CLAY, TAN = rgb('170d0c', '2f1a16', '55301f', '84492f', 'b2694a', 'dc9a74')
OCHRE, AMBER, YOLK, LEMON, PALE = rgb('9a5c10', 'dc9614', 'ffcf22', 'ffec4e', 'fffbc0')
MOSS, OLIVE, SLIME, LIME, ACID, FOAM = rgb('2c3410', '5c6c12', '96a81a', 'cfde2c', 'f0fa62', 'ffffe0')
YELLOW, STRIPE, IRON = (OCHRE, AMBER, YOLK, LEMON, PALE), (SOOT, SOOT, UMBER, RUST, CLAY), (UMBER, RUST, CLAY, TAN, PALE)
WET = (OLIVE, SLIME, LIME, ACID, FOAM)
RAY = VIEW.T @ np.array((0, 0, 1.0))  # to the viewer
FLAT = np.tensordot(VIEW.T, np.stack((XX - OX, YY - OY, np.zeros_like(XX))), 1)


def cylinder(s, at, axis, r, half, who, paint):
    """A round body along `axis`; `paint(turn, along)` gives rows of (mask, tones); turn is measured round the axis."""
    q = FLAT - np.asarray(at, float)[:, None, None]
    e0 = unit(np.cross(axis, (.31, .2, .93)))
    e1 = np.cross(axis, e0)
    a0, a1 = np.tensordot(e0, q, 1), np.tensordot(e1, q, 1)
    b0, b1 = e0 @ RAY, e1 @ RAY
    qa, qb, qc = b0 * b0 + b1 * b1, 2 * (a0 * b0 + a1 * b1), a0 * a0 + a1 * a1 - r * r
    root = qb * qb - 4 * qa * qc
    d = (-qb + np.sqrt(np.maximum(root, 0))) / (2 * qa)
    along = np.tensordot(axis, q, 1) + d * (axis @ RAY)
    on = (root > 0) & (np.abs(along) < half) & (d > s.deep)
    c0, c1 = (a0 + d * b0) / r, (a1 + d * b1) / r
    lit = c0 * (LIGHT @ (VIEW @ e0)) + c1 * (LIGHT @ (VIEW @ e1))
    tone = np.digitize(lit, (-.1, .24, .62, .88))
    for mask, tones in paint(np.arctan2(c1, c0) / math.tau, along):
        at_ = on & mask
        s.rgb[at_] = np.array(tones)[tone[at_]]
    s.deep[on], s.who[on] = d[on], who


def lid(s, at, face, r, who, paint):
    n = face @ RAY
    if n < .05:
        return
    q = FLAT - np.asarray(at, float)[:, None, None]
    d = -np.tensordot(face, q, 1) / n
    p = q + RAY[:, None, None] * d
    side = unit(np.cross(face, (.1, .9, .4)))
    u, v = np.tensordot(side, p, 1), np.tensordot(np.cross(side, face), p, 1)
    on = (np.hypot(u, v) < r) & (d + 3 > s.deep)
    for mask, tone in paint(u, v):
        s.rgb[on & mask] = tone
    s.deep[on], s.who[on] = d[on], who


#       which way its mouth looks: to the side, down, to the viewer; how far it is turned round itself
POSES = [((.88, .02, .47), k / 12) for k in range(4)] + [((.8, -.3, .55), .36), ((.62, -.6, .62), .4), ((.36, -.64, .72), .42), ((.31, -.66, .72), .42), ((.39, -.63, .72), .42)]


def keg(i):
    s = Scene()
    way, turn = POSES[min(i, 8)]
    A, open_ = unit(way), i > 3
    R, H = 50, 72

    def coat(t, x):
        t = t + turn
        yield np.ones_like(t, bool), YELLOW
        yield (np.abs(x) > 24) & (((t * 9 + np.abs(x) * .031) % 1) < .5), STRIPE
        t3 = (t * 3) % 1 - .5  # its mark, three times round: a dark drop with a pale eye, and bubbles
        w = t3 / 3 * math.tau * R
        yield (np.hypot(w, (x + 3) * 1.0) < 15) | (np.abs(w) < (17 - x) * .62) & (x > 0) & (x < 20), STRIPE
        yield np.hypot(w + 4, x + 5) < 6, (AMBER, LIME, ACID, FOAM, FOAM)
        yield (np.hypot(np.abs(w) - 24, x + 6) < 5) | (np.hypot(np.abs(w) - 28, x - 9) < 3.4), STRIPE
        yield np.abs(np.abs(x) - 23.4) < 1.6, STRIPE
    cylinder(s, (0, 0, 0), A, R, H, 2, coat)
    for k, x in enumerate((-H + 5, -24, 24, H - 5)):
        def hoop(t, y, end=k in (0, 3)):
            yield np.ones_like(t, bool), IRON
            yield (((t + turn) * 12) % 1 < .2) & (np.abs(y) < 2.6) & end, (SOOT, SOOT, UMBER, UMBER, RUST)
        cylinder(s, A * x, A, R + (5 if k in (0, 3) else 3.4), 7 if k in (0, 3) else 3.6, 3 + k, hoop)

    def end(u, v):
        d = np.hypot(u, v)
        yield d < 99, RUST
        yield (u * .6 + v * .6 < 12), CLAY
        yield np.abs(d - R * .93) < 2, UMBER
        if open_:
            yield d < R * .88, MOSS
            yield (d < R * .82) & (v < R * .5), OLIVE
            yield (np.hypot(u, v + 7) < R * .7), SLIME
            yield (np.hypot(u + 4, v + 12) < R * .5), LIME
            yield (np.hypot(u + 8, v + 18) < R * .24), ACID
        else:
            for k in range(6):
                b = k / 6 * math.tau + turn * math.tau
                yield np.hypot(u - math.cos(b) * R * .72, v - math.sin(b) * R * .72) < 4, UMBER
            yield np.abs(d - R * .5) < 1.6, UMBER
            yield np.hypot(u - 13, v + 8) < 9, UMBER
            yield np.hypot(u - 12, v + 9) < 6.6, TAN
    lid(s, A * (H + 2), A, R + 5, 9, end)
    c = s.canvas()
    # Slime that runs down its coat from the mouth.
    if i < 4:
        rng = random.Random(2)
        for k in range(4):
            p = VIEW @ (A * (H - 8 - k * 30) + np.array((0, -R * .72, R * .62)))
            long = (24, 15, 28, 18)[k] + 4 * math.sin(i * 1.6 + k)
            x, y = OX + p[0], OY + p[1]
            tongue(c, x, y - 9, 1.57, long * 1.4, 8, 0, (OLIVE, LIME, ACID))
            disc(c, x, y - 9 + long, 5.4, ((1, OLIVE), (.76, SLIME), (.44, ACID)))
    c.ink(INK)
    return fling(c, (.2, .46, .7, .92)[i - 9], 30, 4, (OX, OY), 80, 120, 430) if i > 8 else c


def fall(i):
    """The curtain: it is wide at the floor, lumps run down in it, and it ends in heavy drops."""
    c = Canvas()
    TOP, LOW = OY - 186, OY + 6
    down = (.36, .74, 1, 1, 1, 1, 1, 1, 1)[i]
    lost = (0, 0, 0, 0, 0, 0, .34, .62, .82)[i]
    k = np.clip((YY - TOP) / (LOW - TOP), 0, 1)
    wide = 44 + (46 + 22 * lost) * k ** 1.7 + 7 * np.sin(k * 9 - i * 2.1) + 4 * np.sin(k * 21 + i * 1.3)
    q = (XX - OX - 5 * np.sin(k * 5 + i)) / wide
    lobes = .5 * np.sin(q * 8.4 + 1.3) + .5 * np.sin(q * 15 + .4)
    ends = down * (1 if i > 1 else .84 + .16 * lobes - .22 * q * q)
    begins = lost + (1 - lost) * (.75 * q * q + .16 * np.sin(q * 6 + i) + .1) if lost else -1  # it slumps to a heap
    on = (np.abs(q) < 1) & (k < ends + 1e-9) & (YY < LOW + 14 * np.sqrt(np.clip(1 - q * q, 0, 1))) & (YY >= TOP) & (k > begins)
    run = .8 * np.sin(q * 6.4 + 1.1 * np.sin(k * 6 - i * 2.1)) + .4 * np.sin(q * 15 + k * 5) - .75 * q
    lump = np.sin(k * 13 - i * 2.1 + 2.6 * np.sin(q * 5))
    c.put(on, SLIME)
    c.put(on & (run + .5 * lump < -.62), OLIVE)
    c.put(on & (run + .5 * lump < -1.42), MOSS)
    c.put(on & (run + .5 * lump > .3), LIME)
    c.put(on & (run + .6 * lump > 1.02), ACID)
    c.put(on & (run + .6 * lump > 1.62), FOAM)
    c.put(on & (q > .8), OLIVE)
    c.put(on & (np.abs(q + .86) < .05) & (lump > -.4), ACID)
    for m, (x, y, r) in enumerate(((-.5, .3, 7), (.42, .52, 9), (-.12, .74, 8), (.6, .84, 6), (-.62, .62, 6))):  # brown clots, as on its master
        y = (y + i * .13) % 1
        px, py = OX + x * (44 + 46 * y ** 1.7), TOP + y * (LOW - TOP)
        if i < 7 and y < down * .9 and y > lost + .1:
            c.dot(px, py, r * 1.4, lambda X, Y: np.hypot((X - px) / 1.0, (Y - py) / 1.3) + .12 * r * np.sin(X * .7) < r, UMBER)
            c.dot(px - 1, py - 2, r, lambda X, Y: np.hypot(X - px + 1, (Y - py + 2) / 1.3) < r * .55, RUST)
    if i < 2:  # heavy drops at its ends
        for x in (-.62, -.2, .3, .72):
            px = OX + x * (44 + 46 * down ** 1.7)
            py = TOP + (LOW - TOP) * down * (.98 - .22 * x * x)
            disc(c, px, py, 12, ((1, OLIVE), (.8, SLIME), (.56, LIME)))
            disc(c, px - 3, py - 3, 4, ((1, FOAM),))
    c.ink(INK)
    return c


def mass(c, puffs, tones=(OLIVE, SLIME, LIME, ACID)):
    """Lumps of slime as one lit body: all of them dark, then less of them and lighter, up to the left."""
    for share, up, tone in zip((1, .84, .58, .28), (0, .1, .26, .46), tones):
        for x, y, r in puffs:
            disc(c, x - up * r * .7, y - up * r * .8, r * share, ((1, tone),), .8)


def mound(i):
    """Slime that lies round the feet: a bank that is high at the sides and low before the foe."""
    c = Canvas()
    g = (.45, .8, 1.1, 1, 1, 1, .84, .64, .42, .2)[i]
    spread = (.62, .86, 1.04, 1.06, 1.06, 1.06, 1.08, 1.1, 1.1, 1.08)[i]
    puffs, luck = [], random.Random(9)
    for k in range(26):
        u = (k / 25 - .5) * 2
        r = (8 + 15 * abs(u) ** 1.4 * (1 if abs(u) < .9 else .66)) * luck.uniform(.62, 1.22) * g + (1.3 * math.sin(k * 2.3 + i * 1.9) if 2 < i < 6 else 0)
        puffs.append((OX + u * 112 * spread, OY + 24 - 27 * u * u + luck.uniform(-6, 4) * g, r))
    for x, y, r in puffs:  # it runs out to the front
        disc(c, x, y + r * .5, r * 1.12, ((1, MOSS),), .5)
    mass(c, puffs)
    rng = random.Random(5)
    for k in range(6):
        u = (-.9, -.6, -.3, .2, .55, .86)[k]
        x, y, r = OX + u * 112 * spread, OY + 20 - 26 * u * u - 6 * g, rng.uniform(4, 6.4) * g
        if k % 2:
            disc(c, x, y, r, ((1, UMBER), (.55, RUST)), .7)
        elif (i + k) % 3:
            disc(c, x, y - 2, r * 1.15, ((1, OLIVE), (.8, ACID), (.5, LIME)))
            disc(c, x - r * .4, y - 2 - r * .4, r * .3, ((1, FOAM),))
    if i > 7:
        c.on &= shards((i - 7) * .2, 16, 3)
    c.ink(INK)
    return c


def slick(i):
    c = Canvas()
    r = (44, 82, 116, 104, 70)[i]
    a, d = np.arctan2((YY - OY) / .4, XX - OX), np.hypot(XX - OX, (YY - OY) / .4)
    edge = r * (1 + .1 * np.sin(a * 5 + 1) + .07 * np.sin(a * 8 + i) + .04 * np.sin(a * 15))
    for share, dy, tone in ((1, 0, OLIVE), (.95, -1.6, SLIME), (.78, -2.4, LIME), (.7, -1.4, SLIME)):
        c.put(np.hypot(XX - OX, (YY - OY - dy) / .4) < edge * share, tone)
    c.put((np.abs(d / edge - .56) < .05) & (np.sin(a * 2 + i) > .2), LIME)
    c.put((np.abs(d / edge - .84) < .035) & (a < -1.8) & (a > -2.8), FOAM)
    for k in range(5):
        b = k * 1.3 + .5
        x, y = OX + math.cos(b) * r * .5, OY + math.sin(b) * r * .2
        disc(c, x, y, r * .07, ((1, UMBER),), .55)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (54, 92, 104, 114, 121, 126, 129)[i]
    for row in (0, 1):
        for k in range(12):  # heavy arms with a drop at the end of each
            a = (k + .5 * row) / 12 * math.tau + rng.uniform(-.15, .15)
            start = r * (.1 if i < 2 else .5 + .06 * i)
            long = (r * rng.uniform(.72, 1.2) - start * .5) * (.66 if row else .9) * (1 if i < 3 else 1 - .13 * (i - 2))
            wide, curl = (21, 24, 20, 15, 11, 7, 4)[i] * (.76 if row else 1), long * rng.choice((-.22, .22))
            tones = (SLIME, LIME, FOAM) if row else (OLIVE, SLIME, ACID)
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, long, wide, curl, tones)
            if not row and i:
                d = start + long * .9
                x, y, w = OX + math.cos(a) * d - math.sin(a) * curl * .8, OY + math.sin(a) * d * .86 + math.cos(a) * curl * .8, wide * .5
                disc(c, x, y, w, ((1, OLIVE), (.8, SLIME), (.5, LIME)))
                disc(c, x - w * .3, y - w * .3, w * .28, ((1, FOAM),))
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        for share, tone in ((.76, LIME), (.6, ACID), (.4, FOAM)):
            c.put(np.hypot(XX - OX, (YY - OY) / .88) < r * share * (1 + .07 * np.sin(a * 6 + i) + .05 * np.sin(a * 11)), tone)
    c.ink(INK)
    return c


def bubble(i):
    c, r = Canvas(), (5, 8, 11, 14, 15)[i]
    if i < 4:
        disc(c, OX, OY, r, ((1, OLIVE), (.86, LIME), (.66, SLIME)))
        c.put((np.abs(np.hypot(XX - OX, YY - OY) - r * .72) < r * .13) & (XX > OX) & (YY > OY), ACID)
        disc(c, OX - r * .36, OY - r * .36, r * .28, ((1, FOAM),))
    else:
        for k in range(8):
            a = k / 8 * math.tau + .2
            disc(c, OX + math.cos(a) * r, OY + math.sin(a) * r, 3.6 if k % 2 else 2.6, ((1, LIME), (.6, FOAM)))
    c.ink(INK)
    return c


def glob(i):
    c, r = Canvas(), (12, 10, 7.6, 5)[i]
    a = (.9, 1.3, 1.7, 2.1)[i]
    tongue(c, OX + math.cos(a) * r, OY + math.sin(a) * r, a + math.pi, r * 2.8, r, 2, (OLIVE, SLIME, LIME))
    disc(c, OX + math.cos(a) * r * .3, OY + math.sin(a) * r * .3, r, ((1, OLIVE), (.82, SLIME), (.56, LIME)))
    disc(c, OX - r * .3, OY - r * .1, r * .24, ((1, FOAM),))
    c.ink(INK)
    return c


def main():
    counts = {'barrel': (keg, 13), 'fall': (fall, 9), 'mound': (mound, 10), 'slick': (slick, 5), 'burst': (burst, 7), 'bubble': (bubble, 5), 'glob': (glob, 4)}
    bake('poison-barrel', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
