"""Bakes the furrows and the three horns of the lava rhino's special (AW21, move 367) into the pixel part pack `triple-rails`.

    python scripts/vfx/specials/bake_triple_rails.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  rail, cold, scar  a piece of a furrow full of lava, 72 long on the floor, turned by 15 degrees a picture; the same gone dark, and
                    broken up (12 each)
  plough            the head of a furrow: rocks pushed up round the point of a horn (3)
  horn-side         a giant horn of black rock with a golden point, left of the foe: breaks out (2), stands (1), its seams glow
                    (2), leans in (1), strikes (1), stays (1), crumbles (2); 10
  horn-back         the same behind the foe; it leans to the viewer; 10
  burst             the blow: hot splinters, hollow (7)
  rock, ember       what flies (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb

INK, PITCH, COAL, SLATE, STEEL, ASH = rgb('160e12', '2a2028', '3f343e', '5a4e5a', '7a6c78', 'a698a2')
BLOOD, RED, ORANGE, AMBER, YOLK, CREAM, WHITE = rgb('6e1a10', 'c83a0c', 'ff7410', 'ffae2c', 'ffd35c', 'fff0b4', 'ffffff')
UMBER = rgb('a85a14')[0]
STONE, HORN, POINT = (PITCH, COAL, SLATE, STEEL, ASH), (UMBER, ORANGE, AMBER, YOLK, CREAM), (ORANGE, AMBER, YOLK, CREAM, WHITE)
HOT, WHITEHOT = (AMBER, YOLK, CREAM, WHITE, WHITE), (YOLK, CREAM, WHITE, WHITE, WHITE)
DOWN = .42
VIEW = np.array(((1, 0, 0), (0, -math.sqrt(1 - DOWN ** 2), DOWN), (0, DOWN, math.sqrt(1 - DOWN ** 2))))
LIGHT = np.array((-.56, -.6, .57))
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)


def crystal(faces, rings, tones, n=6, twist=0.0, seam=None, rng=None):
    """A bent cone with flat sides. `rings`: (middle, radius) from the foot to the point; `tones` and `seam` for each piece of it."""
    rows = []
    for j, (mid, r) in enumerate(rings):
        d = unit(np.subtract(rings[min(j + 1, len(rings) - 1)][0], rings[max(j - 1, 0)][0]))
        side = unit(np.cross(d, (0, 0, 1.0)))
        up = np.cross(side, d)
        rows.append([np.asarray(mid, float) + (side * math.cos(a) + up * math.sin(a)) * r * (1 if rng is None or j in (0, len(rings) - 1) else rng.uniform(.9, 1.12)) for a in (k * math.tau / n + twist + j * .16 for k in range(n))])
    for j in range(len(rows) - 1):
        for k in range(n):
            p = [rows[j][k], rows[j][(k + 1) % n], rows[j + 1][(k + 1) % n], rows[j + 1][k]]
            normal = unit(np.cross(p[1] - p[0], p[3] - p[0] if np.linalg.norm(p[3] - p[0]) > .1 else p[2] - p[0]))
            out = sum(p) / 4 - (np.asarray(rings[j][0]) + np.asarray(rings[j + 1][0])) / 2
            normal = normal if normal @ out > 0 else -normal
            v = VIEW @ normal
            if v[2] <= 0:
                continue
            tone = min(4, max(0, int(1.5 + 2.7 * (v @ LIGHT))))
            flat = [VIEW @ q for q in p]
            faces.append((sum(q[2] for q in flat) / 4, [(OX + q[0], OY + q[1]) for q in flat], tones[j][tone], tones[j][min(4, tone + 1)], seam[j] if seam else None))


def paint(c, faces, floor=None):
    """All faces from the back to the front, each with a lighter edge to the light; seams of lava between the pieces."""
    s = Canvas()
    for _, p, tone, pale, seam in sorted(faces, key=lambda f: f[0]):
        s.poly(p, tone)
        near_line(s, *p[3], *p[0], .8, pale)
        if seam is not None:
            near_line(s, *p[0], *p[1], 2.7, seam[0])
            near_line(s, *p[0], *p[1], 1.2, seam[1])
    if floor is not None:
        s.on &= floor
    c.put(grown(s.on), INK)
    c.rgb[s.on] = s.rgb[s.on]


#        how far it is out (0-1), how far it leans in (degrees), its heat (0-4)
STATES = ((.24, -10, 1), (.66, -14, 1), (1, -12, 0), (1, -12, 2), (1, -13, 3), (1, 4, 3), (1, 23, 4), (1, 22, 1), (1, 22, 0), (1, 22, 0))


def horn(kind, i):
    c, (out, lean, heat) = Canvas(), STATES[i]
    rng, faces = random.Random(5 if kind == 'side' else 9), []
    a = math.radians(lean)
    long = 236 if kind == 'side' else 226
    lines = ((RED, ORANGE), (ORANGE, AMBER), (ORANGE, YOLK), (AMBER, CREAM), (YOLK, WHITE))[heat]
    if heat == 0:
        lines = (BLOOD, RED)

    def at(k, off=0.0):
        bend = a + .34 * (k - .45)  # it hooks a little to the way it leans
        run = long * k - long * (1 - out)
        d = (math.sin(bend), math.cos(bend), 0) if kind == 'side' else (0, math.cos(bend), math.sin(bend))
        return np.array((d[0] * run + off, d[1] * run, d[2] * run))
    share = (0, .15, .3, .44, .56, .68, .8, .91, 1)
    thick = (46, 43, 37, 33, 27, 21.5, 15, 8, .6)
    horns = POINT if heat < 3 else HOT if heat == 3 else WHITEHOT
    tones = [STONE] * 4 + [HORN if heat < 4 else HOT] * 2 + [horns] * 2
    crystal(faces, [(at(k), r) for k, r in zip(share, thick)], tones, 7, .2, [lines if j < 5 else None for j in range(8)], rng)
    # Plates of rock that grow on it, points to the outside.
    for k, side, r, reach in ((.1, -1, 21, 70), (.2, 1, 17, 52), (.33, -1, 16, 56), (.46, -1, 11, 40)):
        foot = at(k) + np.array((side * thick[1] * (.62 if kind == 'side' else .8) * (1 - k), 0, 12))
        way = unit((side * .55 + math.sin(a), 1, .18))
        crystal(faces, [(foot, r), (foot + way * reach * .5, r * .72), (foot + way * reach, .6)], [STONE, HORN if k > .3 or heat > 2 else STONE], 5, .4)
    above = np.ones_like(XX, bool) if out == 1 else YY < OY + 15 - 10 * np.abs((XX - OX) / 56) ** 2
    paint(c, faces, above)
    # Cracks in the big faces, with lava in them.
    if heat and out > .5:
        for k in range(7):
            q = rng.uniform(.06, .48)
            x, y, _ = VIEW @ (at(q, rng.uniform(-20, 20)) + np.array((0, 0, 30)))
            x, y = OX + x, OY + y
            b = rng.uniform(-2.6, -.5)
            for _ in range(3):
                nx, ny = x + math.cos(b) * 11, y + math.sin(b) * 11
                if c.on[int(min(439, max(0, ny))), int(min(439, max(0, nx)))]:
                    near_line(c, x, y, nx, ny, 2, lines[0])
                    near_line(c, x, y, nx, ny, .9, lines[1])
                x, y, b = nx, ny, b + rng.choice((-.9, .9))
    # The broken floor at its foot.
    slabs = []
    for k in range(13):
        b = k / 13 * math.tau
        r = 54 + 6 * (k % 3)
        foot = np.array((math.cos(b) * r, -4, math.sin(b) * r * .82 + 4))
        way = unit((math.cos(b) * .8, .9 + .4 * (k % 2), math.sin(b) * .5))
        tall = (32, 40, 30, 28, 30, 30, 40, 32, 28, 28)[i] * (1 if k % 2 else .72)
        slabs.append((math.sin(b), foot, way, tall))
    for part in (0, 1):
        faces = []
        for depth, foot, way, tall in slabs:
            if (depth > -.2) == bool(part):
                crystal(faces, [(foot, 15), (foot + way * tall * .55, 11), (foot + way * tall, .8)], [STONE, STONE], 4, .5)
        if part:
            if i < 8:
                glow = Canvas()
                e = np.hypot((XX - OX) / 60, (YY - OY - 5) / 26)
                for lim, tone in ((1.04, INK), (.98, lines[0]), (.84, lines[1])):
                    glow.put((e < lim) & (YY > OY + 6), tone)
                c.put(glow.on, INK)
                c.rgb[glow.on] = glow.rgb[glow.on]
            paint(c, faces)
        else:
            back = Canvas()
            paint(back, faces)
            back.ink(INK)
            free = back.on & ~c.on
            c.rgb[free], c.on[free] = back.rgb[free], True
    c.ink(INK)
    if i > 7:
        c.on &= shards((.3, .66)[i - 8], 34, 5)
        c.ink(INK)
    return c


def furrow(kind, i):
    c, a = Canvas(), math.radians(i * 15)
    x, y = XX - OX, (YY - OY) / .6
    f, s = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a)
    w = f / 72 * math.tau
    left, right = 1 + .16 * np.sin(w * 3 + 1) + .1 * np.sin(w * 5), 1 + .15 * np.sin(w * 2 + 2) + .12 * np.sin(w * 6 + 1)
    e = np.abs(s) / np.where(s < 0, left, right)
    tones = ((INK, SLATE, COAL, RED, ORANGE, AMBER, CREAM), (INK, SLATE, COAL, PITCH, BLOOD, RED, ORANGE), (INK, SLATE, COAL, PITCH, PITCH, BLOOD, BLOOD))[('rail', 'cold', 'scar').index(kind)]
    for lim, tone in zip((27, 25, 21, 16.5, 12.5, 8.5, 4), tones):
        c.put((e < lim) & (np.abs(f) < 38), tone)
    lit = (e > 18) & (e < 25) & (np.abs(f) < 38) & (np.abs((f / 72 * 5 + s * .02) % 1 - .5) < .3)
    c.put(lit & ((s * math.cos(a) - f * 0) < 0), STEEL)
    c.put((e > 12.5) & (e < 21) & (np.abs((f / 72 * 4 + .3) % 1 - .5) < .07) & (np.abs(f) < 38), INK)
    # Clods thrown up along both sides.
    p = lambda ff, ss, up=0: (OX + ff * math.cos(a) - ss * math.sin(a), OY + (ff * math.sin(a) + ss * math.cos(a)) * .6 - up)
    for ff, ss, r in ((-24, -26, 10), (2, 27, 11), (22, -25, 9), (-14, 26, 7)):
        m = p(ff, ss)
        c.poly([(m[0] - r, m[1] + 4), (m[0] - r * .3, m[1] - r * 1.15), (m[0] + r, m[1] + 4)], INK)
        c.poly([(m[0] - r + 2, m[1] + 3), (m[0] - r * .3, m[1] - r * 1.15 + 3), (m[0] + r - 2, m[1] + 3)], COAL)
        c.poly([(m[0] - r + 2, m[1] + 3), (m[0] - r * .3, m[1] - r * 1.15 + 3), (m[0] - 1, m[1] + 3)], STEEL)
    if kind == 'scar':
        c.on &= shards(.5, 15, 4)
        c.ink(INK)
    return c


def plough(i):
    c, faces, rng = Canvas(), [], random.Random(i)
    tall = (58, 66, 61)[i]
    crystal(faces, [((0, -6, 0), 21), ((-2, tall * .42, 0), 16), ((-1, tall * .7, 0), 9), ((3, tall, 0), .6)], [HORN, POINT, HOT], 6, .3 + i * .2, [(ORANGE, YOLK), None, None])
    for k in range(9):
        b = k / 9 * math.tau + i * .24
        foot, way = np.array((math.cos(b) * 27, -3, math.sin(b) * 22)), unit((math.cos(b), 1.1, math.sin(b) * .6))
        h = rng.uniform(22, 36)
        crystal(faces, [(foot, 11), (foot + way * h * .5, 8), (foot + way * h, .6)], [STONE, STONE], 4, .4 + k)
    paint(c, faces)
    c.ink(INK)
    return c


def splinter(c, x, y, a, long, wide, tones, flat=.92):
    p = lambda f, w: (x + math.cos(a) * f * long - math.sin(a) * w * wide, y + (math.sin(a) * f * long + math.cos(a) * w * wide) * flat)
    c.poly([p(0, -.5), p(.3, -1), p(1, .1), p(.42, 1), p(.02, .6)], tones[0])
    up = -1 if math.cos(a) > 0 else 1
    c.poly([p(0, up * .5), p(.3, up), p(1, .1), p(.34, 0), p(.02, 0)], tones[1])
    c.poly([p(.05, up * .36), p(.3, up * .72), p(.66, up * .3), p(.32, up * .16)], tones[2])


def burst(i):
    c, rng = Canvas(), random.Random(17)
    r = (64, 106, 117, 125, 131, 134, 136)[i]
    start = r * ((.1, .16)[i] if i < 2 else .47 + .07 * i)
    for k in range(22):
        a = k / 22 * math.tau + rng.uniform(-.07, .07)
        long = (r * rng.uniform(.86, 1.24) - start * .55) * (1 if i < 3 else 1 - .14 * (i - 2))
        kind = ((RED, ORANGE, YOLK), (ORANGE, YOLK, WHITE), (COAL, STEEL, ASH))[k % 3]
        splinter(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, a, long * (.8 if k % 3 == 2 else 1), (17, 19, 16, 13, 9, 6, 4)[i], kind)
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .92)
        jag = .66 + .34 * np.abs((a / math.tau * 9 + .1) % 1 - .5) * 2
        for share, tone in ((.92, AMBER), (.76, CREAM), (.54, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def rock(i):
    c, faces = Canvas(), []
    a = i * .8
    d = np.array((math.cos(a), math.sin(a), .3)) * 13
    crystal(faces, [(-d, 3), (-d * .4, 11), (d * .5, 9), (d, 2)], [STONE, STONE, HORN if i % 2 else STONE], 5, a, [None, (ORANGE, YOLK), None])
    paint(c, faces)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (8, 6.6, 5, 3.4)[i]
    for share, tone in ((1, RED), (.74, AMBER), (.42, WHITE)):
        c.put(np.abs(XX - OX) * (1, .7, 1.2, 1)[i] + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {kind: [(furrow, kind, i) for i in range(12)] for kind in ('rail', 'cold', 'scar')}
    clips.update({f'horn-{kind}': [(horn, kind, i) for i in range(10)] for kind in ('side', 'back')})
    clips.update({name: [(maker, i) for i in range(n)] for name, maker, n in (('plough', plough, 3), ('burst', burst, 7), ('rock', rock, 4), ('ember', ember, 4))})
    bake('triple-rails', clips)


if __name__ == '__main__':
    main()
