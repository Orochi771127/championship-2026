"""Bakes the furnace gun of the armoured flame lizard's special (GR01, move 61) into the pixel part pack `plate-furnace`.

    python scripts/vfx/specials/bake_plate_furnace.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  furnace-<way>     a furnace on clawed feet, built of its own dark back plates; the plates before its mouth unfold one after the
                    other. UR (seen from behind), R, DR, D: rises (2), opens (3), glows (2), white (1), shot (1), to pieces (3); 12
  shell             a red-hot plate that tumbles through the air (4)
  burst             the blow: fire that tears open in four arms, hollow (7)
  shard             one of the four hot plates that fly out of it, cooling (6)
  flame, ember      the running fuse, loose flames and sparks (5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, ease, grown, near_line, rgb, tongue

INK, PITCH, COAL, SLATE, ASH, PALE = rgb('140c14', '261c28', '3a2d3a', '54444f', '75626a', 'a08c8c')
BLOOD, RED, ORANGE, AMBER, YOLK, WHITE = rgb('7a1c1c', 'd8361e', 'f7701c', 'ffa62c', 'ffdf66', 'fffbe2')
BRONZE, GOLD, BONE, CREAM = rgb('8a5c24', 'd2a04a', 'cdb089', 'f6e2c0')
DARK, HOT = (PITCH, COAL, SLATE, ASH, PALE), (BLOOD, RED, ORANGE, AMBER, YOLK)
WAYS = {'UR': -40, 'R': 20, 'DR': 52, 'D': 90}
VIEW, LIGHT = np.array((0, 0.6, 0.8)), np.array((-0.58, 0.66, 0.48))
unit = lambda v: v / (np.linalg.norm(v) or 1)
flat = lambda p: (OX + p[0], OY - p[1] * 0.8 + p[2] * 0.6)  # x right, y up, z towards the viewer


def solid(c, faces, ink=INK):
    """Faces of one plate with one dark line round all of them."""
    s = Canvas()
    for points, tone in faces:
        s.poly([flat(p) for p in points], tone)
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def plate(c, root, d, n, long, wide, tones, mark=None, inner=None, rim=None):
    """A pointed plate from `root` along `d`, its face to `n`, with a ridge down the middle."""
    s = np.cross(d, n)
    at = lambda k, w, h=0: root + d * long * k + s * wide * w + n * h * wide
    if n @ VIEW < 0:  # its hollow side
        solid(c, [([at(0, -.6), at(.36, -1), at(1, 0), at(.36, 1), at(0, .6)], inner[0]), ([at(.06, -.36), at(.36, -.62), at(.86, 0), at(.36, .62), at(.06, .36)], inner[1]), ([at(.02, -.1), at(.36, -.12), at(.74, 0), at(.36, .12), at(.02, .1)], inner[0])])
        return
    faces = [([at(-.03, -.8), at(.36, -1.26), at(1.1, 0), at(.36, 1.26), at(-.03, .8)], rim)] if rim is not None else []
    for side in (-1, 1):
        look = unit(np.cross(at(.36, 0, .42) - at(0, 0, .2), at(.36, side) - at(0, 0, .2)) * side * -1)
        look = look if look @ n > 0 else -look
        k = min(3 if tones is DARK else 4, max(0, int(0.9 + 2.7 * (look @ LIGHT))))
        faces.append(([at(0, 0, .3), at(0, side * .6), at(.36, side), at(1, 0), at(.36, 0, .42)], tones[k]))
        faces.append(([at(.02, side * .1, .3), at(.36, side * .1, .42), at(.9, 0), at(.36, side * .34, .28), at(.04, side * .26, .2)], tones[min(4, k + 1)]))
        if mark is not None and side < 0:
            faces.append(([at(.42, side * .92), at(.6, side * .2, .24), at(.78, side * .3), at(.62, side * .56)], mark))
    solid(c, faces)


def furnace(way, i):
    c, a = Canvas(), math.radians(WAYS[way])
    tilt = math.radians(14)
    A = np.array((math.cos(a) * math.cos(tilt), math.sin(tilt), math.sin(a) * math.cos(tilt)))
    S = unit(np.cross(A, (0, 1, 0)))
    U = np.cross(S, A)
    rise, wide_open, heat = (0.6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)[i], (0, 0, .36, .7, 1, 1, 1, 1, 1, 1, 1, 1)[i], (0, 0, 1, 2, 2, 3, 4, 5, 1, 1, 0, 0)[i]
    jobs, back = [], -16 if i == 8 else 0
    around = lambda k: U * math.cos(k) + S * math.sin(k)
    mid = np.array((0, -36.0 * (1 - rise), 0)) + A * back
    # The belly: rings of plates that lie over each other like the ones on its back, tips to the rear.
    for j, (s, r, n, long) in enumerate(((36, 50, 11, 50), (10, 60, 10, 54), (-20, 55, 9, 54), (-46, 38, 7, 50))):
        for k in range(n):
            o = around((k + 0.5 * (j % 2)) / n * math.tau)
            d = unit(-A + o * (0.30 if j < 3 else -0.1))
            root = mid + A * s + o * r
            jobs.append(((root + d * long * 0.4) @ VIEW, 'plate', root, d, unit(o + A * 0.26), long, 21, DARK, (RED if heat < 3 else ORANGE) if (k + j) % 3 == 0 else None, (PITCH, COAL)))
    # The plates before the mouth: shut they are a bud, open they stand round it like a crown.
    for k in range(8):
        o = around((k + 0.5) / 8 * math.tau)
        t = ease(min(1, max(0, wide_open * 2.1 - k * 0.15)))
        bend = -0.62 + t * 1.72
        d = unit(A * math.cos(bend) + o * math.sin(bend))
        n = unit(o * math.cos(bend) - A * math.sin(bend))
        root = mid + A * 40 + o * 45
        inside = ((RED, PITCH), (RED, PITCH), (ORANGE, PITCH), (ORANGE, COAL), (AMBER, BLOOD), (YOLK, RED))[heat]
        jobs.append(((root + d * 26) @ VIEW + (2 if t > 0.5 else 14), 'plate', root, d, n, 66, 23, DARK, ORANGE if heat > 2 else RED, inside, (None, None, ORANGE, ORANGE, AMBER, YOLK)[heat]))
    jobs.append(((mid + A * 34) @ VIEW, 'mouth'))
    # Feet with claws.
    if i < 10:
        for u, v in ((-30, -34), (-30, 34), (30, 34), (30, -34)):
            ground = np.array((A[0], 0, A[2]))
            foot = unit(ground) * u + S * v + np.array((0, -84.0, 0))
            jobs.append(((foot + (0, 22, 0)) @ VIEW - 8, 'foot', foot, unit(ground)))
    # Its fire: out of the back and the top, like the mane.
    if heat and i < 10:
        rng = random.Random(i + 5)
        for k in range(7):
            x, y = flat(mid + U * 54 - A * (k * 13 - 20) + S * rng.uniform(-22, 22))
            tongue(c, x, y + 8, -math.pi / 2 - A[0] * 0.5 + rng.uniform(-.3, .3), (26 + 7 * heat) * rng.uniform(.8, 1.2), 11, rng.uniform(-9, 9), (RED, ORANGE, YOLK))
        c.ink(INK)
    for job in sorted(jobs, key=lambda q: q[0]):
        if job[1] == 'plate':
            plate(c, *job[2:])
        elif job[1] == 'foot':
            (x, y), (hx, hy) = flat(job[2]), (job[3][0], job[3][2] * .6)
            s = Canvas()
            near_line(s, x, y - 26, x, y - 2, 14, COAL)
            near_line(s, x - 4, y - 28, x - 4, y - 8, 7, SLATE)
            near_line(s, x, y, x + hx * 11, y + hy * 11, 10, COAL)
            for q in (-1, 0, 1):
                bx, by = x + hx * 15 - hy * q * 10, y + hy * 15 + hx * q * 6 + 2
                near_line(s, bx, by, bx + hx * 7, by + hy * 7, 4.4, BONE)
                near_line(s, bx - 1, by - 1, bx + hx * 5, by + hy * 5 - 1, 2.6, CREAM)
            c.put(grown(s.on), INK)
            c.rgb[s.on] = s.rgb[s.on]
        elif A @ VIEW > -0.05 and wide_open:
            m = mid + A * 40
            def rim(r, deep, tone, squeeze=1.0):
                c.poly([flat(m - A * deep + around(k / 40 * math.tau) * r * squeeze) for k in range(40)], tone)
            rim(52, 0, INK); rim(50, 0, BRONZE); rim(47.5, -1, GOLD); rim(43, 0, INK)
            shades = ((BLOOD, BLOOD, RED), (BLOOD, BLOOD, RED, ORANGE), (BLOOD, RED, ORANGE, AMBER), (RED, ORANGE, AMBER, YOLK), (RED, AMBER, YOLK, WHITE), (AMBER, YOLK, WHITE, WHITE))[heat]
            for k, tone in enumerate(shades):
                rim(41 - k * 9, 4 + k * 5, tone)
            if heat < 5:  # coals in the bottom of it
                for k in range(-3, 4):
                    x, y = flat(m - A * 5 - U * (33 - abs(k) * 3.4) + S * k * 9.5)
                    c.dot(x, y, 8, lambda X, Y: np.abs(X - x) * .8 + np.abs(Y - y) < 7.6, INK)
                    c.dot(x, y, 8, lambda X, Y: np.abs(X - x) * .8 + np.abs(Y - y) < 5.6, COAL if k % 2 else BLOOD)
                    c.dot(x - 1, y - 2, 5, lambda X, Y: np.abs(X - x + 1) + np.abs(Y - y + 2) < 2.6, ORANGE)
    if i == 0:  # it breaks out of the floor
        c.on &= YY < OY + 42
        for k in range(13):
            u = (k / 12 - .5) * 2
            c.poly([(OX + u * 78 - 10, OY + 50 - 8 * u * u), (OX + u * 84, OY + 22 + 9 * ((k * 5) % 3)), (OX + u * 78 + 10, OY + 50 - 8 * u * u)], SLATE if k % 2 else COAL)
    if i > 8:
        c.on &= shards((i - 8) * 0.25, 30, 5)
    c.ink(INK)
    return c


def turned(i, count, tones, size, wild):
    """A plate that turns over itself."""
    c, a = Canvas(), i / count * math.tau
    d = np.array((math.cos(a), math.sin(a) * .9, .3 * math.sin(a * 2)))
    d = unit(d)
    n = unit(np.cross(np.cross(d, (0.3 * math.cos(a), .5, .9)), d))
    if wild:
        for k in range(9):
            b = k / 9 * math.tau + .3 * i
            tongue(c, OX + math.cos(b) * size * .26, OY + math.sin(b) * size * .26, b + .3, size * (.4 if k % 2 else .3), 10, 5, (RED, ORANGE, AMBER))
        c.ink(BLOOD)
    plate(c, -d * size * .5, d, n, size, size * .36, tones, WHITE if wild else None, (tones[1], tones[3]))
    c.ink(INK)
    return c


def shell(i):
    return turned(i, 4, (RED, ORANGE, AMBER, YOLK, WHITE), 92, True)


def shard(i):
    return turned(i, 6, HOT if i < 3 else (PITCH, BLOOD, RED, ORANGE, AMBER) if i < 5 else (PITCH, COAL, BLOOD, RED, ORANGE), 46, False)


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (50, 76, 84, 92, 100, 107, 112)[i]
    for k in range(20):
        arm = k % 5 == 0
        a = math.pi / 4 + k / 20 * math.tau + (0 if arm else rng.uniform(-.1, .1))
        start, long = r * (.2 if i < 2 else .5 + .07 * i), r * ((1.02 if arm else rng.uniform(.4, .66)) if i < 5 else .5) * (1.25 if arm and i < 2 else 1)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, long, (20, 21, 19, 15, 11, 7, 4)[i] * (1.25 if arm else .8), 9 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (PITCH, RED, ORANGE))
    if i < 2:
        for share, tone in ((.84, ORANGE), (.68, YOLK), (.46, WHITE)):
            q = np.abs(XX - OX) ** 1.4 + np.abs((YY - OY) / .9) ** 1.4
            c.put(q < (r * share) ** 1.4, tone)
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    for s, tall in ((-7, .6), (7, .7), (0, 1)):
        tongue(c, OX + s, OY + 12, -math.pi / 2 + s * .03, (24, 34, 38, 30, 18)[i] * tall, (9, 11, 10, 7, 4)[i], (7, -7, 8, -8, 6)[i], (RED, ORANGE, YOLK) if i < 3 else (BLOOD, RED, ORANGE))
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (5.4, 4.4, 3.4, 2.4)[i]
    for share, tone in ((1, RED), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    clips = {f'furnace-{way}': [(furnace, way, i) for i in range(12)] for way in WAYS}
    for name, maker, n in (('shell', shell, 4), ('burst', burst, 7), ('shard', shard, 6), ('flame', flame, 5), ('ember', ember, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('plate-furnace', clips)


if __name__ == '__main__':
    main()
