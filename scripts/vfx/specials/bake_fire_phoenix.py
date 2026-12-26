"""Bakes the phoenix of fire of the phoenix priest's special (AW09, move 337) into the pixel part pack `fire-phoenix`.

    python scripts/vfx/specials/bake_fire_phoenix.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  ring              a golden sun ring with fire on it, lying in the air: is drawn (4), burns (2), flares (1), scatters (2); 9
  bird-<way>        the phoenix in flight, seen from above at a slant, on its way to -90 (away from the viewer), -60 ... 90 (towards
                    him) degrees on the screen; wings up, level, down; 3 each
  open              it stands in the air, breast to the viewer, wings thrown open: opens (1), open (2), white (1), burns away (4); 8
  burst             the blow: fire and feathers, hollow (7)
  plume, flame, ember   what flies (4, 5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, WINE, BLOOD, RED, ORANGE, AMBER, YOLK, WHITE = rgb('240c10', '5a1218', '96181c', 'dc2c20', 'fa6a1c', 'ffa42c', 'ffdc50', 'fffbe0')
UMBER, BRASS, GOLD, TEAL, AQUA, MINT = rgb('6a3a14', 'b8761e', 'f0b430', '0e7078', '26b8b4', 'a4f6e6')
WAYS = (-90, -60, -30, 0, 30, 60, 90)
VIEW = np.array((0, .6, .8))
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)
flat = lambda p: (OX + p[0], OY - p[1] * .8 + p[2] * .6)  # x right, y up, z towards the viewer


def feather(c, root, d, n, long, wide, tones, eye=False):
    """One long feather of fire: a dark edge, bands to its heart, a notched tip; `eye`: with a jewel near its end."""
    s = np.cross(d, n)
    shape = ((0, .3), (.2, .72), (.45, 1), (.7, .92), (.88, .55), (1, 0))
    def band(share, k0, k1):
        row = [(k0 + (k1 - k0) * k, w * share) for k, w in shape]
        return [flat(root + d * long * k + s * wide * w) for k, w in row] + [flat(root + d * long * k - s * wide * w) for k, w in row[::-1]]
    edge = Canvas()
    edge.poly(band(1, 0, 1), INK)
    for x, y in [flat(root), flat(root + d * long)]:
        near_line(edge, *flat(root), *flat(root + d * long), 1.4, INK)
    c.put(grown(edge.on), INK)
    c.put(edge.on, tones[0])
    for share, k0, k1, tone in ((.66, 0, .9, tones[1]), (.34, 0, .74, tones[2])):
        c.poly(band(share, k0, k1), tone)
    if eye:
        x, y = flat(root + d * long * .74)
        for r, tone in ((9.5, INK), (8, GOLD), (5.4, TEAL), (3.8, AQUA)):
            c.dot(x, y, r, lambda X, Y: np.hypot(X - x, (Y - y) * 1.15) < r, tone)
        c.dot(x - 1.4, y - 1.4, 3, lambda X, Y: np.hypot(X - x + 1.4, Y - y + 1.4) < 1.6, MINT)


HOT = ((RED, ORANGE, YOLK), (BLOOD, RED, AMBER), (ORANGE, AMBER, WHITE))
LIT = ((AMBER, YOLK, WHITE), (ORANGE, YOLK, WHITE), (YOLK, WHITE, WHITE))


def bird(c, F, U, beat, look, size=1.0, tones=HOT, spread=1.0, sweep=0.0):
    """The whole bird. F: to its head, U: out of its back, `beat`: how high the wings are, `look`: where the beak points."""
    F, U = unit(F), unit(U)
    S, jobs = np.cross(F, U), []
    add = lambda root, d, n, long, wide, kind, eye=False, up=0: jobs.append(((root + d * long * .5) @ VIEW + up, root * size, d, n, long * size, wide * size, tones[kind], eye))
    # Tail: five long plumes, the three in the middle with jewels.
    for k in (-2, 2, -1, 1, 0):
        d = unit(-F + S * k * .2 - U * .05 * abs(k))
        add(-F * 34 + S * k * 4, d, U, 128 - 20 * abs(k), 11, 0 if k % 2 else 1, abs(k) < 2, -6)
    for k in (-1, 1):
        add(-F * 26, unit(-F + S * k * .3), U, 46, 11, 2, False, -2)
    for side in (-1, 1):
        def tip(a):  # to the side, turned up by the beat
            return S * side * math.cos(a) + U * math.sin(a)
        inner, outer = tip(beat), tip(beat * (1.5 if beat > 0 else 1.25) + (.12 if beat > 0 else -.1))
        n0, n1 = unit(np.cross(F, inner) * -side), unit(np.cross(F, outer) * -side)
        shoulder = F * 14 + S * side * 9
        elbow = shoulder + inner * 40 * spread + F * 10
        wrist = elbow + outer * 36 * spread + F * 4
        for k in range(8):  # hand feathers, fanned from the wrist
            t = k / 7
            a = .42 - 1.66 * t - sweep
            d = unit(outer * math.cos(a) * spread + F * math.sin(a))
            add(wrist - outer * 9 * t * k * .3, d, n1, 74 - 20 * t, 11.5, k % 2, False, -.5 * k)
        for k in range(7):  # arm feathers
            t = k / 6
            root = wrist + (shoulder - wrist) * (.12 + .84 * t)
            add(root, unit(-F * .94 + (outer * (1 - t) + inner * t) * .42), n0, 56 - 8 * t, 11.5, (k + 1) % 2, False, -4)
        for k in range(8):  # the upper row, lighter
            t = k / 7
            root = wrist + (shoulder - wrist) * t + n0 * 3 + F * 2
            a = .5 - 1.35 * min(1, t * 1.6 + .1)
            add(root, unit(outer * max(0, math.cos(a)) * (1 - t * .5) + F * math.sin(a)), n0, 33, 9, 2, False, 8)
        jobs.append(((elbow + n0 * 4) @ VIEW + 13, 'arm', shoulder * size, elbow * size, wrist * size))
    jobs.append((F @ VIEW * 6 + 14, 'body'))
    for job in sorted(jobs, key=lambda q: q[0]):
        if job[1] is not None and isinstance(job[1], str):
            if job[1] == 'arm':
                a, b, w = (flat(p) for p in job[2:])
                for r, tone, up in ((7.4, INK, 0), (5.8, BRASS, 0), (4.4, GOLD, -1), (2, WHITE, -2)):
                    near_line(c, a[0], a[1] + up, b[0], b[1] + up, r * size, tone)
                    near_line(c, b[0], b[1] + up, w[0], w[1] + up, r * size * .9, tone)
                continue
            s = Canvas()
            row = [(-36, 7), (-20, 15), (0, 19), (16, 17), (30, 11), (44, 10)]
            pts = [(flat((F * k + U * (6 if k > 30 else 0)) * size), r * size) for k, r in row]
            for share, dx, dy, tone in ((1, 0, 0, tones[1][0]), (.86, -1, -1, tones[0][1]), (.62, -3, -3.4, AMBER), (.36, -5, -6, WHITE)):
                for (p, r), (q, w) in zip(pts, pts[1:]):
                    for m in range(7):
                        k = m / 6
                        x, y, rr = p[0] + (q[0] - p[0]) * k + dx, p[1] + (q[1] - p[1]) * k + dy, (r + (w - r) * k) * share
                        s.dot(x, y, rr, lambda X, Y: np.hypot(X - x, Y - y) < rr, tone)
            # The head: beak, crest of gold, a jewel for an eye.
            B = unit(look)
            head = (F * 54 + U * 8) * size
            hx, hy = flat(head)
            for k in (-1, 1, 0):
                feather(c if B @ VIEW < 0 else s, head - B * 4 * size, unit(-B * .8 + np.cross(B, (0, 1, .001)) * k * .5 + np.array((0, .75 - .2 * abs(k), 0))), VIEW, (40 - 8 * abs(k)) * size, 6.5 * size, (BRASS, GOLD, WHITE))
            for r, dx, tone in ((13, 0, INK), (11.6, 0, ORANGE), (9.4, -1.4, YOLK), (6, -2.6, WHITE)):
                s.dot(hx + dx, hy + dx, r * size, lambda X, Y: np.hypot(X - hx - dx, Y - hy - dx) < r * size, tone)
            bx, by = flat(head + B * 27 * size)
            by += 4 * size
            ux, uy = unit((bx - hx, by - hy)) if math.hypot(bx - hx, by - hy) > 2 else (0, 1)
            for w, back, tone in ((9.4, 4, INK), (7.4, 6, BRASS), (4.6, 7, GOLD)):
                s.poly([(hx + ux * back - uy * w * size, hy + uy * back + ux * w * size), (bx + ux * (2 if tone is INK else 0), by + uy * (2 if tone is INK else 0)), (hx + ux * back + uy * w * size, hy + uy * back - ux * w * size)], tone)
            if B @ VIEW > -.2:
                for q in (-1, 1):
                    side = np.cross(B, (0, 1, .001))
                    p = head + (B * 5 + unit(side) * q * 7 + np.array((0, 3, 0))) * size
                    if unit(side) * q @ VIEW > -.35:
                        ex, ey = flat(p)
                        for r, tone in ((3.6, INK), (2.3, AQUA)):
                            s.dot(ex, ey, r * size, lambda X, Y: np.abs(X - ex) * .7 + np.abs(Y - ey) < r * size, tone)
            c.put(grown(s.on), INK)
            c.rgb[s.on] = s.rgb[s.on]
        else:
            feather(c, *job[1:])


def flight(way, i):
    c, a, p = Canvas(), math.radians(way), math.radians(-8)
    F = np.array((math.cos(a) * math.cos(p), math.sin(p), math.sin(a) * math.cos(p)))
    U = np.array((-math.cos(a) * math.sin(p), math.cos(p), -math.sin(a) * math.sin(p)))
    bird(c, F, U, (.72, .12, -.42)[i], F + np.array((0, -.15, 0)), .92, sweep=(.05, 0, .22)[i])
    c.ink(INK)
    return c


def spread(i):
    c = Canvas()
    j = min(i, 3)
    beat, wide, size = (.8, .3, .5, .26)[j], (.8, 1.1, 1.1, 1.14)[j], (1.12, 1.3, 1.3, 1.34)[j]
    F, U = np.array((0, .94, -.1)), np.array((0, -.1, -1.0))
    # A crown of flames behind it, open below.
    rng = random.Random(i)
    if i < 5:
        for k in range(13):
            a = math.pi * (1 + (k + .5) / 13) + rng.uniform(-.08, .08)
            r = (40, 66, 66, 80, 84)[i]
            tongue(c, OX + math.cos(a) * r, OY - 6 + math.sin(a) * r, a, rng.uniform(44, 66), 13, 9 * (1 if k % 2 else -1), (BLOOD, RED, ORANGE) if i < 3 else (RED, ORANGE, YOLK))
        c.ink(INK)
    bird(c, F, U, beat, (0, -.35, .9), size, LIT if i == 3 else HOT, wide, sweep=-.35)
    if i > 3:
        c.on &= shards((i - 3) * .22, 26, 6)
    c.ink(INK)
    return c


def ring(i):
    c, rng = Canvas(), random.Random(i * 3)
    turn, flare = (.27, .52, .78, 1, 1, 1, 1, 1, 1)[i], (0, 0, 0, 0, 0, 0, 1, 2, 3)[i]
    x, y = XX - OX, (YY - OY) / .56
    a, d = (np.arctan2(y, x) + math.pi * .5) % math.tau, np.hypot(x, y)
    r = (74, 74, 74, 74, 74, 74, 80, 92, 104)[i]
    n = 26
    for k in range(n):
        t = (k + .5) / n
        if t > turn:
            continue
        b = t * math.tau - math.pi * .5
        fresh = max(0, 1 - (turn - t) * 6) if i < 3 else 0
        long = (15 + 13 * fresh + (12 if k % 3 == 0 else 0)) * rng.uniform(.8, 1.25) * (1, 1.6, 1.3, .9)[flare]
        rr = r + 3
        tongue(c, OX + math.cos(b) * rr, OY + math.sin(b) * rr * .56, math.atan2(math.sin(b) * .56 - .75, math.cos(b)), long * 1.35, 8 - flare, 6 * (1 if (k + i) % 2 else -1), (RED, ORANGE, YOLK))
    c.ink(INK)
    band = a < turn * math.tau
    thick = (8, 8, 8, 8, 8, 8, 9, 6, 3)[i]
    for w, tone in ((thick + 2.4, INK), (thick, BRASS), (thick - 2, GOLD), (thick - 5, WHITE)):
        if w > 0:
            c.put(band & (np.abs(d - r) < w), tone)
    c.put(band & (np.abs(d - r) < thick - 2) & (np.sin(a * 24) > .72), BRASS)
    if flare < 2:
        for k in range(8):  # rays of the sun on its inner side and jewels between them
            b = k / 8 * math.tau - math.pi * .5 + .02
            if k / 8 > turn - .04:
                continue
            px, py = OX + math.cos(b) * r, OY + math.sin(b) * r * .56
            c.dot(px, py, 11, lambda X, Y: np.hypot(X - px, (Y - py) * 1.3) < 9.4, INK)
            for q, tone in ((7.8, GOLD), (5.6, TEAL), (4.4, AQUA)):
                c.dot(px, py, 11, lambda X, Y: np.hypot(X - px, (Y - py) * 1.3) < q, tone)
            c.dot(px - 1.5, py - 1.5, 4, lambda X, Y: np.hypot(X - px + 1.5, Y - py + 1.5) < 1.7, MINT)
    else:
        c.on &= shards((flare - 1) * .34, 18, 2)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(8)
    r = (44, 74, 86, 96, 104, 111, 116)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.08, .08)
        start = r * (.25 if i < 2 else .56 + .05 * i)
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .86
        if k % 3 == 0 and i > 0:  # a feather among the flames
            feather(c, np.array((math.cos(a) * start, -math.sin(a) * start * .86 / .8, 0)), unit((math.cos(a), -math.sin(a), 0)), np.array((0, 0, 1.0)), r * .62 * (1 if i < 5 else .7), (0, 13, 13, 11, 8, 6, 4)[i], (BRASS, GOLD, WHITE) if k % 2 else (BLOOD, RED, AMBER))
        else:
            tongue(c, x, y, a, r * rng.uniform(.6, .95) * (1 if i < 5 else .6), (20, 20, 17, 14, 10, 7, 4)[i], 10 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (WINE, RED, ORANGE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .88)
        jag = .8 + .2 * np.abs((a / math.tau * 12) % 1 - .5) * 2
        for share, tone in ((.86, AMBER), (.68, YOLK), (.48, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def plume(i):
    c, a = Canvas(), (.5, 1.5, 2.5, 3.6)[i]
    d = unit((math.cos(a), math.sin(a), .2))
    feather(c, -d * 15, d, unit((.3 * math.sin(a), .4, 1)), 31, (7, 5, 7.5, 4)[i], (BLOOD, RED, AMBER) if i % 2 else (RED, ORANGE, YOLK))
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    for s, tall in ((-7, .6), (7, .7), (0, 1)):
        tongue(c, OX + s, OY + 12, -math.pi / 2 + s * .03, (24, 34, 38, 30, 18)[i] * tall, (9, 11, 10, 7, 4)[i], (7, -7, 8, -8, 6)[i], (RED, ORANGE, YOLK) if i < 3 else (WINE, RED, ORANGE))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.4, 4.4, 3.4, 2.4)[i]
    for share, tone in ((1, RED), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {'ring': [(ring, i) for i in range(9)], **{f'bird{way}': [(flight, way, i) for i in range(3)] for way in WAYS}}
    for name, maker, n in (('open', spread, 8), ('burst', burst, 7), ('plume', plume, 4), ('flame', flame, 5), ('ember', ember, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('fire-phoenix', clips)


if __name__ == '__main__':
    main()
