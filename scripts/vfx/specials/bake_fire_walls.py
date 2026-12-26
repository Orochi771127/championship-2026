"""Bakes the walls of fire of the red-thorn tyrant's special (MA41, move 229) into the pixel part pack `fire-walls`.

    python scripts/vfx/specials/bake_fire_walls.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  wave-<way>        a breaker of fire that rolls on, striped like its hide, golden back thorns along its crest: to U, UR, R, DR, D:
                    rolls (3), breaks down (2); 5 each
  tower             the third one, as tall as a house, seen from the front, the floor is 100 under the pivot: rears up (2), stands
                    and leans over (3), falls on the foe (2), dies down (3); 10
  burst             the blow: fire and golden thorns thrown out, hollow (7)
  scorch            burnt floor behind a wave, glowing, cooling (4)
  flame, thorn, ember  (5, 4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, PITCH, COAL, SLATE = rgb('160a10', '2a1822', '43303c', '64505a')
WINE, BLOOD, RED, ORANGE, AMBER, YOLK, WHITE = rgb('5c0c18', '9c1420', 'e4281e', 'fc6a1c', 'ffa628', 'ffdc5c', 'fffbdc')
UMBER, BRASS, GOLD, SUN, PALE = rgb('7a4412', 'c47a1c', 'f6b22c', 'ffd860', 'fff6bc')
THORN = (UMBER, BRASS, GOLD, SUN, PALE)
FIRE = (WINE, BLOOD, RED, ORANGE, AMBER, YOLK, WHITE)
WAYS = {'U': -90, 'UR': -40, 'R': 20, 'DR': 48, 'D': 90}


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def blade(c, x, y, a, long, wide, bend, tones, n=12, fat=.78):
    """A bent back thorn with a ridge: its upper left face is lit."""
    left, right, mid = [], [], []
    for k in range(n + 1):
        b, w = a + bend * k / n, wide * (1 - k / n) ** fat
        nx, ny = -math.sin(b), math.cos(b)
        left.append((x + nx * w, y + ny * w)), right.append((x - nx * w, y - ny * w)), mid.append((x, y))
        x, y = x + math.cos(b) * long / n, y + math.sin(b) * long / n
    lit, dark = (left, right) if math.sin(a) * .6 - math.cos(a) * .8 > 0 else (right, left)
    part = lambda row, t: [(p[0] * t + m[0] * (1 - t), p[1] * t + m[1] * (1 - t)) for p, m in zip(row, mid)]
    s = Canvas()
    s.poly(lit + dark[::-1], tones[1])
    s.poly(dark + part(dark, .5)[::-1], tones[0])
    s.poly(lit + mid[::-1], tones[2])
    s.poly(lit[1:] + part(lit, .52)[1:][::-1], tones[3])
    s.poly(lit[2:-2] + part(lit, .84)[2:-2][::-1], tones[4])
    over(c, s)


def curve(points, n):
    """A smooth line through the points."""
    p = np.array([points[0], *points, points[-1]], float)
    out = []
    for t in np.linspace(0, len(points) - 1.0001, n):
        k, q = int(t), t % 1
        a, b, c, d = p[k:k + 4]
        out.append(.5 * (2 * b + (c - a) * q + (2 * a - 5 * b + 4 * c - d) * q * q + (3 * b - a - 3 * c + d) * q ** 3))
    return np.array(out)


saw = lambda v: abs(v % 1 - .5) * 2


def breaker(c, way, i, wide, tall, floor, curl=1.0, thorns=9, deep=1.0, seed=1):
    """A wave of fire: its cut (forwards, up) is swept from one end to the other."""
    a = math.radians(way)
    ax, ay, sx, sy = math.cos(a), math.sin(a), -math.sin(a), math.cos(a)
    lip = 60 * curl
    cut = curve([(-66, 0), (-50, 34), (-28, 76), (-4, 106), (lip * .4, 120), (lip * .84, 112), (lip, 90), (lip * .88, 70), (lip * .62, 86), (lip * .3, 84), (4, 60), (2, 28), (14, 0)], 40)
    n, m = 84, len(cut)
    rng = random.Random(seed)
    def point(w, f, v):
        k = 1 - .84 * abs(w) ** 3.2
        rag = 1 + .07 * math.sin(w * 7 + i * 2.1) + .05 * math.sin(w * 13 - i * 2.1)
        x, z = w * wide * sx + f * deep * ax * k, w * wide * sy + f * deep * ay * k
        u = v / 120 * tall * k * rag
        return OX + x, floor + z * .6 - u * .84, z * .8 + u * .6
    grid = [[point(j / n * 2 - 1, *cut[k]) for k in range(m)] for j in range(n + 1)]
    faces = []
    for j in range(n):
        w = (j + .5) / n * 2 - 1
        for k in range(m - 1):
            q = k / (m - 2)
            pts = [grid[j][k], grid[j + 1][k], grid[j + 1][k + 1], grid[j][k + 1]]
            lick = saw(w * 4.7 + .22 * math.sin(q * 11 + i * 2.09) + i / 3)  # tongues of light that run up in it
            fine = saw(w * 11.3 - .3 * math.sin(q * 15 - i * 2.09) - i / 3)
            if q < .34:  # its back, striped like the hide
                heat = 1.2 + q * 5.6 + lick * 1.3 + fine * .5
                stripe = saw(w * 3.4 + .12 * math.sin(q * 16)) < .4 * (1 - (q / .34) ** 2)
            elif q < .6:  # the lip, bright towards its edge; the stripes run out on it
                r = (q - .34) / .26
                heat = 2.7 + r * 2.8 + lick * .9 + fine * .6
                stripe = saw(w * 3.4 + .1 * math.sin(r * 7)) < .32 * max(0, 1 - r * 1.35) ** .8
            else:  # the hollow under it: dark at the top, white hot at the floor
                r = (q - .6) / .4
                heat = -.7 + 4.4 * r ** 1.5 + lick * (.5 + 1.5 * r) + fine * .5
                stripe = saw(w * 3.4 + .12 * math.sin(r * 9)) < .3 * math.sin(math.pi * min(1, r * 1.05)) ** .7
            tone = (PITCH if heat < 2.8 else COAL) if stripe else FIRE[int(min(6, max(0, heat)))]
            faces.append((sum(p[2] for p in pts), [p[:2] for p in pts], tone))
    # Loose fire behind the crest, then the golden thorns, then the wave itself.
    crest = m * 12 // 40
    lean = -ax * .5
    for j in range(17):
        w = (j + .5) / 17 * 2 - 1
        x, y, _ = point(w * .96, *cut[crest - 3])
        tongue(c, x, y + 8, -math.pi / 2 + lean + rng.uniform(-.25, .25), tall * (.3 + .2 * saw(j * .37 + i / 3)) * (1 - .6 * abs(w) ** 2.6), 12 * tall / 120 + 3, rng.uniform(-12, 12), (BLOOD, RED, ORANGE))
    c.ink(INK)
    faces.sort(key=lambda q: q[0])
    body = Canvas()
    for _, pts, tone in faces:
        body.poly(pts, tone)
    spikes = []
    for j in range(thorns):
        w = ((j + .5) / thorns * 2 - 1) * .92
        x, y, z = point(w, *cut[crest + 1])
        spikes.append((z, x, y, (.5 if j % 2 else .72) * min(tall * .62, 96) * (1 - .6 * abs(w) ** 2.8), w))
    away = ay < -.3
    if away:
        over(c, body)
    for z, x, y, long, w in sorted(spikes):
        blade(c, x, y + 7, -math.pi / 2 + lean * 1.1 + w * sx * -.35 * (1 if sx < 0 else -1) * -1, long, long * .26, .42 * (1 if ax >= 0 else -1), THORN)
    if not away:
        over(c, body)
    # Fire along its foot, before it.
    for j in range(15):
        w = (j + .5) / 15 * 2 - 1
        x, y, z = point(w, 20 if ay > -.3 else -62, 0)
        tongue(c, x, y + 5, -math.pi / 2 + ax * .5 + rng.uniform(-.3, .3), (18 + 14 * saw(j * .43 + i / 3)) * (.6 + tall / 300), 8, rng.uniform(-5, 5), (RED, AMBER, WHITE) if j % 2 else (RED, ORANGE, YOLK))
    if ay > -.3:  # the edge of the lip frays into falling fire
        for j in range(23):
            w = ((j + .5) / 23 * 2 - 1) * .94
            x, y, z = point(w, lip * .97, 84)
            tongue(c, x, y - 7 * tall / 120, math.pi / 2 - ax * .5 + rng.uniform(-.2, .2), (15 + 15 * saw(j * .41 + i / 3)) * (.5 + tall / 220) * (1 - .5 * abs(w) ** 3), 5 + tall / 50, rng.uniform(-5, 5), (ORANGE, YOLK, WHITE))
    c.ink(INK)
    return c


def dying(gone, foot, tall, seed):
    """What is left of a fire that burns down: tongues that get shorter, and holes that open above them."""
    high = (foot - YY) / tall
    x = XX * .021 + seed + .16 * np.sin(YY * .035 + seed)
    tongues = .55 * np.abs(x % 1 - .5) * 2 + .45 * np.abs((x * 2.3) % 1 - .5) * 2
    return high < (1.3 - gone * 1.3) * (.1 + 1.25 * tongues ** 1.4)


def wave(way, i):
    c = breaker(Canvas(), WAYS[way], i, 84, (104, 108, 100, 74, 44)[i], OY + 6, (1, 1.06, .96, 1.2, 1.4)[i])
    if i > 2:
        c.on &= dying((i - 2) * .36, OY + 40, 120, 1.3)
        c.ink(INK)
    return c


FLOOR = OY + 100


def tower(i):
    tall, curl, deep = ((80, .6, .8), (150, .5, .9), (214, .55, 1), (220, .66, 1), (216, .8, 1.05), (186, 1.5, 1.25), (110, 2.1, 1.5), (106, 2.1, 1.5), (100, 2.1, 1.5), (92, 2.1, 1.5))[i]
    c = breaker(Canvas(), 90, i, 146, tall, FLOOR - 10, curl, 11, deep, 4)
    if i > 6:
        c.on &= dying((i - 6) * .25, FLOOR + 40, 190, 2.2)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(21)
    r = (56, 90, 100, 110, 119, 126, 131)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.1, .1)
        start = r * (.15 if i < 2 else .46 + .075 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * rng.uniform(.5, .85) * (1 if i < 4 else .76), (23, 24, 21, 17, 13, 9, 5)[i], 16 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (WINE, BLOOD, RED))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .86)
        for share, tone in ((.86, AMBER), (.68, YOLK), (.48, WHITE)):
            c.put(d < r * share * (.84 + .16 * np.sin(a * 10 + i)), tone)
    c.ink(INK)
    if i < 6:
        for k in range(8):
            a = (k + .5) / 8 * math.tau + .1
            start = r * (.4 if i < 2 else .62 + .1 * i)
            blade(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .86, a, r * (.5 if i < 4 else .34), (11, 12, 11, 9, 7, 5)[i], .35, THORN)
    c.ink(INK)
    return c


def scorch(i):
    c, a, d = Canvas(), np.arctan2(YY - OY, XX - OX), np.hypot((XX - OX) / 40, (YY - OY) / 17)
    edge = 1 + .13 * np.sin(a * 7 + 1) + .09 * np.sin(a * 13)
    c.put(d < edge, PITCH)
    vein = np.minimum(np.abs(np.sin(XX * .17 + np.sin(YY * .3) * 1.3)), np.abs(np.sin(YY * .31 + np.sin(XX * .12) * 1.7)))
    for lim, tone in zip((.4, .22), ((ORANGE, YOLK), (RED, AMBER), (BLOOD, RED), (WINE, BLOOD))[i]):
        c.put((d < edge * (.92 - .1 * i)) & (vein < lim * (1 - .15 * i)), tone)
    if i == 3:
        c.on &= shards(.3, 14, 2)
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    for s, tall in ((-7, .6), (7, .7), (0, 1)):
        tongue(c, OX + s, OY + 12, -math.pi / 2 + s * .03, (24, 34, 38, 30, 18)[i] * tall, (9, 11, 10, 7, 4)[i], (7, -7, 8, -8, 6)[i], (RED, ORANGE, YOLK) if i < 3 else (BLOOD, RED, ORANGE))
    c.ink(INK)
    return c


def thorn(i):
    c, a = Canvas(), i * math.pi / 2 + .5
    blade(c, OX - math.cos(a) * 13, OY - math.sin(a) * 13, a, 29, 9, .5, THORN, n=8)
    return c


def ember(i):
    c, r = Canvas(), (5.4, 4.4, 3.4, 2.4)[i]
    for share, tone in ((1, RED), (.72, AMBER), (.4, WHITE)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'tower': (tower, 10), 'burst': (burst, 7), 'scorch': (scorch, 4), 'flame': (flame, 5), 'thorn': (thorn, 4), 'ember': (ember, 4)}
    bake('fire-walls', {**{f'wave-{way}': [(wave, way, i) for i in range(5)] for way in WAYS}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
