"""Bakes the wolves of lightning of the thunder war wolf's special (MA69, move 622) into the pixel part pack `thunder-pack`.

    python scripts/vfx/specials/bake_thunder_pack.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  run               a wolf of lightning at full gallop, seven ways from straight away to straight towards the viewer (30 degrees
                    on the floor from one to the next, the right half), four pictures each; 28
  leap              the same wolf in the air: up with its jaws open (1), down on the foe (1), seven ways; 14
  ring              the ring of thunder that they run on the floor: three arcs (1), longer (1), closed (3), breaks (2); 7
  boom              a wolf turns back into a stroke of lightning (4)
  burst             the blow: fangs and forked lightning, hollow (7)
  spark             (4)
"""
import math
import random

import numpy as np

from bake_root_hands import Scene, VIEW, over, unit
from bake_thunder_paw import jag
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, NAVY, DEEP, BLUE, CYAN, SKY, WHITE = rgb('0a0c1c', '16224a', '105088', '149cd4', '22e0fc', '9cf6ff', 'ffffff')
COAL, SLATE, STEEL = rgb('2c2840', '4b435b', '7a7490')
UMBER, BRASS, GOLD, SUN, PALE = rgb('6e3e14', 'c08024', 'fcc84a', 'ffe58a', 'fffbe0')
WINE, ROSE = rgb('6a1c4a', 'e8709a')
BODY, BRIGHT, DARK, GILT = (DEEP, BLUE, CYAN, CYAN, SKY), (BLUE, CYAN, SKY, WHITE, WHITE), (INK, COAL, SLATE, STEEL, SKY), (UMBER, BRASS, GOLD, SUN, PALE)
WAYS = tuple(range(-90, 91, 30))

#        up, nose up (degrees), fore paws (forward from the shoulder, up), hind paws (forward from the hip, up), jaws open
GALLOP = ((2, -7, (6, 15), (26, 4), 0.3), (4, 9, (36, 34), (-22, 1), 0.3), (11, 3, (50, 36), (-46, 26), 0.6), (3, -9, (24, 2), (-26, 36), 0.4))
LEAPS = ((0, 20, (50, 30), (-50, 12), 1.0), (0, -13, (52, 12), (-46, 44), 1.2))


def wolf(way, pose):
    s, a = Scene(), math.radians(way)
    F, U = np.array((math.cos(a), 0, math.sin(a))), np.array((0.0, 1, 0))
    S = np.cross(F, U)
    up, nose, fore, hind, jaws = pose
    p = math.radians(nose)
    f, u = F * math.cos(p) + U * math.sin(p), U * math.cos(p) - F * math.sin(p)
    at = lambda x, y, z=0.0: U * (62 + up) + f * x + u * (y - 62) + S * z
    egg = lambda x, y, z: np.array((f * x, u * y, S * z))

    def bone(p0, p1, r0, r1, tones, who):
        n = max(3, int(np.linalg.norm(p1 - p0) / 2))
        for k in range(n + 1):
            s.egg(p0 + (p1 - p0) * k / n, np.eye(3) * (r0 + (r1 - r0) * k / n), tones, who)

    # Trunk: a deep chest, a thin loin, strong hips; a dark back over it.
    def back(q):
        yield q[1] > 0.5 - 0.22 * np.sign(np.sin(q[0] * 9)) * (q[1] < 0.72), DARK
    s.egg(at(24, 62), egg(32, 25, 19), BODY, 1, back)
    s.egg(at(-12, 63), egg(32, 18, 15), BODY, 1, back)
    s.egg(at(-38, 62), egg(22, 20, 17), BODY, 1, back)
    s.egg(at(34, 53), egg(20, 20, 15), BRIGHT, 1)
    # Legs.
    for side in (-1, 1):
        for k, (x, paw, knee) in enumerate(((34, fore, -7), (-42, hind, -13))):
            hip = at(x, 54, side * 13)
            foot = hip * np.array((1, 0, 1)) + F * (paw[0] + side * 7 * (1 if k else -1)) + U * (max(7, paw[1] + 7 + side * 3 * (paw[1] > 6)))
            if pose in LEAPS:
                foot = hip + f * (paw[0] + side * 6) + u * (paw[1] - 46)
            mid = (hip + foot) / 2 + f * (knee if k else 6) + u * 4
            who = 10 + k * 4 + (side > 0) * 2
            bone(hip, mid, 15 if k else 12.5, 8.5, BODY, who)
            bone(mid, foot, 8, 5.6, BODY, who)
            s.egg(foot + F * 4, np.array((F * 11, U * 6.5, S * 8)), BRIGHT, who + 1)
            for j in (-1, 0, 1):
                s.egg(foot + F * 13 + S * j * 5 - U * 2, np.eye(3) * 3, GILT, who + 1)
    # Neck and head.
    bone(at(40, 68), at(60, 86), 18, 14, BODY, 2)
    s.egg(at(68, 92), egg(18, 16, 15), BODY, 3)
    s.egg(at(66, 98), egg(15, 11, 11), DARK, 3)
    s.egg(at(86, 89 + 2 * jaws), egg(18, 7.6, 8.4), BODY, 3)
    s.egg(at(86, 86 + 2 * jaws), egg(16, 6, 8.6), BRIGHT, 3)
    s.egg(at(102, 92 + 2 * jaws), np.eye(3) * 4, (INK, INK, NAVY, SLATE, SKY), 4)
    low = at(74, 82) + (f * math.cos(0.5 * jaws + 0.1) - u * math.sin(0.5 * jaws + 0.1)) * 15
    s.egg(low, egg(16, 4.6, 7) + np.array((-u * 7 * jaws, f * 1.5 * jaws, S * 0)), BRIGHT, 5)
    if jaws > 0.5:
        s.egg(low + u * 4, egg(12, 3.4, 5), (WINE, WINE, ROSE, ROSE, ROSE), 6)
        for x in (84, 91, 98):
            for z in (-6, 6):
                s.spike(at(x, 82 + 2 * jaws, z), -u, 7, 2.6, 7, (SKY, WHITE, WHITE, WHITE, WHITE), n=5)
    for z in (-1, 1):
        s.spike(at(62, 102, z * 9), u - f * 0.35 + S * z * 0.25, 30, 8.4, 20 + z, BODY, fat=0.7)
        s.spike(at(66, 103, z * 9), u - f * 0.35 + S * z * 0.25, 22, 5, 20 + z, (NAVY, NAVY, COAL, COAL, SLATE), fat=0.7)
        slant = np.array(((f - u * 0.45) * 7, (u + f * 0.45) * 3.6, S * 4))  # narrow eyes under a heavy brow
        s.egg(at(78, 96, z * 10.5), slant, (INK,) * 5, 23)
        s.egg(at(79, 95.6, z * 12), slant * 0.66, (GOLD, SUN, PALE, PALE, WHITE), 24)
        s.spike(at(67, 104, z * 11), f - u * 0.5, 20, 4.4, 32 + z, DARK, fat=0.5)
        s.spike(at(62, 84, z * 12), -f * 0.9 + S * z * 0.6 - u * 0.35, 26, 9, 26 + z, BRIGHT)
    s.spike(at(72, 107), u * 0.5 - f, 26, 5, 30, GILT)  # its gold crest
    # The mane and the back: tufts like strokes of lightning.
    for row, (x, y, long) in enumerate(((58, 100, 36), (48, 94, 40), (36, 86, 40), (22, 82, 36), (6, 79, 30), (-10, 77, 26), (-26, 77, 24))):
        for z in ((-0.7, 0.7) if row % 2 else (-1, 0, 1)):
            s.spike(at(x, y - 5 * abs(z), z * 11), -f + u * (0.66 - 0.05 * row) + S * z * 0.5, long, 10.5 - 0.6 * row, 40 + row * 3 + int(z * 1.4) + 1, (DARK, BRIGHT, BODY)[(row + (z == 0)) % 3], bend=u * 9)
    # The tail: one long stroke that swings.
    swing = {0: 14, 1: 4, 2: -10, 3: 2}.get(GALLOP.index(pose) if pose in GALLOP else 1)
    s.spike(at(-56, 70), -f + u * 0.5, 66, 14, 70, DARK, bend=u * swing + f * 0, fat=0.6)
    s.spike(at(-66, 77), -f + u * 0.45, 62, 10, 71, BRIGHT, bend=u * (swing + 6), fat=0.6)
    s.spike(at(-60, 66), -f + u * 0.2, 40, 9, 72, BODY, bend=u * (swing - 6))
    c = s.canvas()
    # Current that hangs behind it and round its paws.
    flat, rng, d = (lambda v: (OX + v[0], OY + (VIEW @ v)[1])), random.Random(int(way + 90) + int(nose * 3)), Canvas()
    for k in range(6):
        y0 = (84, 60, 40, 72, 28, 50)[k]
        p0 = at(-34 - rng.uniform(0, 20), y0, rng.uniform(-14, 14))
        jag(d, *flat(p0), *flat(p0 - F * rng.uniform(36, 66) + U * rng.uniform(-14, 12) + S * rng.uniform(-14, 14)), 3.4, rng, (BLUE, CYAN, WHITE) if k % 3 else (BRASS, SUN, WHITE), 5, 0.2, True, True)
    d.put(grown(d.on) & ~d.on, INK)
    out = Canvas()
    front = math.sin(a) < -0.1  # going away from the viewer: the current is nearer than the wolf
    for part in ((c, d) if front else (d, c)):
        out.rgb[part.on], out.on[part.on] = part.rgb[part.on], True
    # A thin light round it.
    rim = grown(out.on) & ~out.on
    out.put(rim, CYAN)
    out.ink(INK)
    return out


def ring(i):
    c, rng = Canvas(), random.Random(i * 3 + 1)
    span = (60, 96, 121, 121, 121, 100, 62)[i]
    d = Canvas()
    for tones, r, wide, wild in (((DEEP, BLUE, CYAN), 161, 9, 9), ((BRASS, SUN, WHITE), 141, 7, 12), ((BLUE, CYAN, WHITE), 151, 12, 8)):
        for third in range(3):
            pts, n = [], 13
            for k in range(n + 1):
                a = math.radians(third * 120 + 90 + (i % 3) * 9 - span * (1 - k / n) + (0 if span < 120 else 4))
                q = r + (wild if k % 2 else -wild) * rng.uniform(0.3, 1) * (0 if k in (0, n) and span > 119 else 1)
                pts.append((OX + math.cos(a) * q, OY + math.sin(a) * q * 0.6))
            for share, tone in zip((1, 0.62, 0.3), tones):
                for p, q in zip(pts, pts[1:]):
                    w = wide * (1, 1, 1, 1, 1, 0.8, 0.5)[i] * share
                    from_ = np.array(p)
                    d.poly([(p[0] - w * 0.3, p[1] - w * 0.6), (q[0] - w * 0.3, q[1] - w * 0.6), (q[0] + w * 0.3, q[1] + w * 0.6), (p[0] + w * 0.3, p[1] + w * 0.6)], tone)
                    c.rgb[d.on], c.on[d.on] = d.rgb[d.on], True
            if i < 6:  # strokes that jump up from it
                for _ in range(3):
                    a = math.radians(third * 120 + 90 - rng.uniform(4, min(span, 112)))
                    x, y = OX + math.cos(a) * r, OY + math.sin(a) * r * 0.6
                    if tones[2] is WHITE:
                        jag(c, x, y, x + rng.uniform(-12, 12), y - rng.uniform(16, 34), 3.2, rng, tones, 4, 0.24, True, True)
    if i == 6:
        c.on &= shards(0.4, 20, 5)
    c.ink(INK)
    return c


def boom(i):
    c, rng = Canvas(), random.Random(i + 40)
    r = (44, 60, 66, 68)[i]
    for k in range(9):
        a = k / 9 * math.tau + rng.uniform(-0.2, 0.2)
        r0 = r * (0, 0.12, 0.42, 0.66)[i]
        jag(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * 0.86, OX + math.cos(a) * r * rng.uniform(0.9, 1.25), OY + math.sin(a) * r * rng.uniform(0.8, 1.05), (9, 8, 5.4, 3.2)[i], rng, (BLUE, CYAN, WHITE) if k % 3 else (BRASS, SUN, WHITE), 5, 0.17, True, True)
    if i < 2:
        for share, tone in ((0.56, CYAN), (0.42, SKY), (0.28, WHITE)):
            a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, YY - OY)
            c.put(d < r * share * (0.7 + 0.6 * np.abs((a / math.tau * 9) % 1 - 0.5)), tone)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(33)
    r = (60, 98, 110, 119, 126, 131, 135)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.06, 0.06)
        r0, r1 = r * (0.1 if i < 2 else 0.46 + 0.08 * i), r * rng.uniform(1.0, 1.24)
        if k % 2:
            jag(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * 0.86, OX + math.cos(a) * r1, OY + math.sin(a) * r1 * 0.86, (11, 12, 10, 7.6, 5.6, 4, 2.6)[i], rng, (BLUE, CYAN, WHITE) if k % 3 else (BRASS, GOLD, PALE), 5, 0.13, True, i < 5)
    c.ink(INK)
    for k in range(9):  # fangs
        a, s = k / 9 * math.tau, Canvas()
        r0 = r * (0.2 if i < 2 else 0.62 + 0.06 * i)
        tongue(s, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * 0.86, a, r * (0.72 if i < 5 else 0.5), (17, 18, 16, 13, 10, 7, 4)[i], 16, (BLUE, SKY, WHITE))
        over(c, s, INK)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / 0.86)
        jags = 0.7 + 0.3 * np.abs((a / math.tau * 12 + 0.3 * i) % 1 - 0.5) * 2
        for share, tone in ((0.8, CYAN), (0.64, SKY), (0.46, WHITE)):
            c.put(d < r * share * jags, tone)
    c.ink(INK)
    return c


def spark(i):
    c, rng = Canvas(), random.Random(i + 7)
    a, r = i * 1.2 + 0.7, (18, 15, 12, 8)[i]
    jag(c, OX - math.cos(a) * r, OY - math.sin(a) * r, OX + math.cos(a) * r, OY + math.sin(a) * r, (4.4, 3.8, 3, 2.2)[i], rng, (BRASS, SUN, WHITE) if i == 1 else (BLUE, CYAN, WHITE), 4, 0.27)
    c.ink(INK)
    return c


def main():
    counts = {'ring': (ring, 7), 'boom': (boom, 4), 'burst': (burst, 7), 'spark': (spark, 4)}
    bake('thunder-pack', {'run': [(wolf, way, pose) for way in WAYS for pose in GALLOP], 'leap': [(wolf, way, pose) for way in WAYS for pose in LEAPS], **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
