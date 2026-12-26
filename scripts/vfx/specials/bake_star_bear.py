"""Bakes the bear of stars of the plush bear knight's special (AW43, move 425) into the pixel part pack `star-bear`.

    python scripts/vfx/specials/bake_star_bear.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  bear              a giant sitting bear, the pivot is 178 over the floor between its feet: its stars light up (2), golden lines join them (2),
                    it fills with night-blue cloth and stitches (2), it sits and twinkles (2), leans to the foe with happy eyes (2),
                    comes apart at its seams (3); 13
  arms              its two arms: at rest (1), wide open (1), closing (1), hugging what is before it (1), to pieces (2); 6
  burst             the blow: small gold and blue stars, hollow (7)
  star              a plump star that turns (4)
  heart, spark      (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, clamp, grown, near_line, rgb

INK, NIGHT, NAVY, ROYAL, BLUE, AZURE = rgb('12122e', '1a1e52', '26307c', '3448a8', '4a68d4', '7a9cf4')
UMBER, BROWN, HONEY, GOLD, SUN, PALE = rgb('5c3410', '9c621c', 'd8963a', 'fcc452', 'ffe28c', 'fff8d8')
SAND, CREAM, WHITE, ROSE = rgb('e0bc90', 'fcecd2', 'ffffff', 'f08c8c')
CLOTH, FUR, PELT = (NIGHT, NAVY, ROYAL, BLUE), (BROWN, HONEY, GOLD, SUN), (HONEY, SAND, CREAM, WHITE)
FLOOR = 178  # this far under the pivot


def lay(c, part, ink=INK):
    """One solid thing over all before it, with its own dark line."""
    c.put(grown(part.on), ink)
    c.put(part.on, ink)
    c.rgb[part.on] = part.rgb[part.on]


def star(c, x, y, r, turn=0.0, tones=(HONEY, GOLD, SUN, PALE), ink=INK, thin=.5):
    s = Canvas()
    p = lambda k, share: (x + math.sin(turn + k * math.pi / 5) * r * share * (1 if k % 2 == 0 else thin), y - math.cos(turn + k * math.pi / 5) * r * share * (1 if k % 2 == 0 else thin))
    s.poly([p(k, 1) for k in range(10)], tones[1])
    for k in range(5):  # each point has a light and a dark side
        s.poly([(x, y), p(2 * k, 1), p(2 * k + 1, 1)], tones[0])
        s.poly([(x, y), p(2 * k, 1), p(2 * k - 1, 1)], tones[2])
    s.poly([p(k, .46) for k in range(10)], tones[3])
    lay(c, s, ink)


def pad(c, x, y, rx, ry, tones, turn=0.0, sky=None, more=None):
    """A stuffed part: an oval lit from the upper left; `sky`: small stars in the cloth."""
    s, ca, sa = Canvas(), math.cos(turn), math.sin(turn)
    X, Y = ((XX - x) * ca + (YY - y) * sa) / rx, (-(XX - x) * sa + (YY - y) * ca) / ry
    q = X * X + Y * Y
    sx, sy = (XX - x) / rx, (YY - y) / ry
    lit = -.5 * sx - .62 * sy + .6 * np.sqrt(np.maximum(1 - q, 0))
    s.put(q < 1, tones[0])
    for lim, tone in zip((-.12, .34, .84), tones[1:]):
        s.put((q < 1) & (lit > lim), tone)
    if sky:
        rng = random.Random(sky)
        for _ in range(int(rx * ry / 240)):
            a, r, w = rng.uniform(0, math.tau), math.sqrt(rng.random()) * .86, rng.choice((1.2, 1.2, 2.4))
            px, py = x + math.cos(a) * rx * r, y + math.sin(a) * ry * r
            s.put((q < 1) & (np.abs(XX - px) + np.abs(YY - py) < w * 1.3), PALE if w > 2 else AZURE)
    if more:
        more(s, q < 1)
    lay(c, s)


def seam(c, points, tone=GOLD, gap=9):
    """A row of stitches along a line."""
    left = 0.0
    for (x0, y0), (x1, y1) in zip(points, points[1:]):
        long = math.hypot(x1 - x0, y1 - y0) or 1
        k = left
        while k < long:
            e = min(long, k + gap * .55)
            near_line(c, x0 + (x1 - x0) * k / long, y0 + (y1 - y0) * k / long, x0 + (x1 - x0) * e / long, y0 + (y1 - y0) * e / long, 1.3, tone)
            k += gap
        left = k - long


def oval(x, y, rx, ry, a0, a1, n=20):
    return [(x + math.cos(a0 + (a1 - a0) * k / n) * rx, y + math.sin(a0 + (a1 - a0) * k / n) * ry) for k in range(n + 1)]


# The stars of the bear: ears, head, shoulders, hips, feet; and the lines between them.
STARS = ((-68, -276), (-30, -262), (30, -262), (68, -276), (-76, -206), (76, -206), (-40, -158), (40, -158), (-94, -108), (94, -108), (-72, -58), (72, -58), (-102, -16), (102, -16), (-52, -10), (52, -10), (0, -186))
LINES = ((0, 1), (1, 2), (2, 3), (0, 4), (3, 5), (4, 6), (5, 7), (6, 7), (6, 8), (7, 9), (8, 10), (9, 11), (6, 10), (7, 11), (10, 14), (11, 15), (10, 12), (11, 13), (12, 14), (13, 15), (1, 16), (2, 16), (14, 15))


def body(i):
    c = Canvas()
    glad, lean, flash = i in (8, 9), 12 if i in (8, 9) else 0, i == 7
    at = lambda x, y: (OX + x, OY + FLOOR + y)
    cloth = CLOTH
    for s in (-1, 1):  # ears
        pad(c, *at(s * 60, -258 + lean), 30, 29, FUR)
        pad(c, *at(s * 59, -254 + lean), 17, 16, PELT)
    pad(c, *at(0, -84), 86, 84, cloth, 0, 5)
    lay(c, tummy(at))
    for s in (-1, 1):  # legs, the soles to the viewer
        pad(c, *at(s * 74, -34), 43, 37, cloth, s * .3, 8 + s)
        pad(c, *at(s * 92, -32), 33, 32, FUR)
        pad(c, *at(s * 93, -28), 20, 18, PELT)
        for k in (-1, 0, 1):
            pad(c, *at(s * 93 + k * 14, -51 + abs(k) * 4), 6, 6, PELT)
        c2 = Canvas()
        near_line(c2, *at(s * 93 - 7, -35), *at(s * 93 + 7, -21), 2.4, BLUE)
        near_line(c2, *at(s * 93 + 7, -35), *at(s * 93 - 7, -21), 2.4, BLUE)
        c.put(c2.on, BLUE)
    # The head.
    hx, hy = 0, -206 + lean

    def face(s, on):
        q = lambda x, y: at(hx + x, hy + y)
        patch = on & (XX > OX + 8 + 5 * np.sin((YY - OY) / 9)) & (YY < OY + FLOOR + hy + 4)
        half = {tuple(NIGHT): BROWN, tuple(NAVY): HONEY, tuple(ROYAL): GOLD, tuple(BLUE): SUN}
        old = s.rgb.copy()
        for dark, light in half.items():
            s.rgb[patch & (old == dark).all(-1)] = light
        s.rgb[patch & ((old == PALE).all(-1) | (old == AZURE).all(-1))] = SUN
    pad(c, *at(hx, hy), 82, 68, cloth, 0, 21, face)
    seam(c, [at(hx + 8 + 5 * math.sin((y + FLOOR + hy) / 9), hy + y) for y in range(-64, 6, 4)] + [at(hx + 8 + k, hy + 4) for k in range(4, 70, 6)], UMBER, 8)
    pad(c, *at(hx, hy + 26), 35, 27, PELT)
    pad(c, *at(hx, hy + 13), 12, 9, (INK, NIGHT, NAVY, AZURE))
    s = Canvas()
    near_line(s, *at(hx, hy + 21), *at(hx, hy + 30), 1.6, UMBER)
    for d in (-1, 1):
        for p, q in zip(*(lambda w: (w, w[1:]))(oval(OX + hx + d * 9, OY + FLOOR + hy + 29, 9, 8 + 3 * glad, .1, math.pi - .1, 8))):
            near_line(s, *p, *q, 1.6, UMBER)
    c.put(s.on, UMBER)
    for d in (-1, 1):
        x, y = at(hx + d * 42, hy - 3)
        pad(c, *at(hx + d * 55, hy + 24), 12, 8, (ROSE, ROSE, ROSE, CREAM) if d > 0 else (BLUE, AZURE, AZURE, CREAM))
        if glad:  # eyes shut with joy
            s = Canvas()
            for p, q in zip(*(lambda w: (w, w[1:]))(oval(x, y - 1, 14, 12, math.pi + .15, math.tau - .15, 10))):
                near_line(s, *p, *q, 2.8, PALE if d < 0 else INK)
            lay(c, s)
        else:  # one button, one star
            pad(c, x, y, 16, 16, (UMBER, HONEY, GOLD, SUN) if d < 0 else (INK, NIGHT, NAVY, ROYAL))
            star(c, x, y, 13 if flash else 11, 0, (SUN, PALE, WHITE, WHITE) if flash else (HONEY, GOLD, SUN, PALE), INK, .45)
    # A scarf with a big star on it.
    s = Canvas()
    s.poly([at(-56, -158 + lean * .6), at(0, -140 + lean * .6), at(56, -158 + lean * .6), at(62, -142 + lean * .6), at(0, -122 + lean * .6), at(-62, -142 + lean * .6)], HONEY)
    s.poly([at(-56, -158 + lean * .6), at(0, -140 + lean * .6), at(56, -158 + lean * .6), at(58, -152 + lean * .6), at(0, -132 + lean * .6), at(-59, -150 + lean * .6)], SUN)
    lay(c, s)
    star(c, *at(0, -132 + lean * .6), 19, 0)
    return c


def tummy(at):
    s = Canvas()
    for share, tone in ((1, NAVY), (.92, ROYAL)):
        s.dot(*at(0, -72), 60, lambda X, Y: np.hypot((X - at(0, 0)[0]) / 54, (Y - at(0, -72)[1]) / 54) < share, tone)
    seam(s, oval(*at(0, -72), 46, 46, 0, math.tau, 40), GOLD, 11)
    return s


def bear(i):
    c = Canvas()
    at = lambda x, y: (OX + x, OY + FLOOR + y)
    if i >= 4:
        c = body(i)
        if i == 4:  # it fills from below
            line = OY + FLOOR - 150 + 9 * np.sin((XX - OX) / 11) + 5 * np.sin((XX - OX) / 5)
            c.put(c.on & (np.abs(YY - line) < 5), SUN)
            c.on &= YY > line - 5
            c.ink(INK)
        if i == 5:
            c.put(c.on & (np.abs(YY - (OY + FLOOR - 236) - 8 * np.sin((XX - OX) / 11)) < 6), SUN)
    if i < 6:
        far = (0, 0, .55, 1, 1, 1)[i]
        for k, (a, b) in enumerate(LINES):
            t = clamp(far * 1.6 - .6 * k / len(LINES))
            if t > 0 and not (i > 3 and STARS[a][1] > -140):
                (x0, y0), (x1, y1) = at(*STARS[a]), at(*STARS[b])
                s = Canvas()
                near_line(s, x0, y0, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 2.6, GOLD)
                near_line(s, x0, y0, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 1.2, PALE)
                lay(c, s, NAVY)
        for k, (x, y) in enumerate(STARS):
            if i == 0 and k % 2:
                continue
            star(c, *at(x, y), (12 if k % 3 else 15) * (1.15 if i == 1 else 1), .2 * (k % 3 - 1))
    elif i < 10:
        for x, y in STARS[:4]:
            star(c, *at(x * 1.12, y - 10 + (12 if i > 7 else 0)), 11 if i % 2 else 8, .2)
    c.ink(INK)
    if i > 9:
        c.on &= shards((i - 9) * .25, 36, 7)
        c.ink(INK)
    return c


def arms(i):
    c = Canvas()
    at = lambda x, y: (OX + x, OY + FLOOR + y)
    #                 elbow       paw
    pose = (((94, -92), (88, -56)), ((128, -146), (166, -196)), ((112, -96), (92, -66)), ((92, -76), (47, -52)), ((92, -76), (47, -52)), ((92, -76), (47, -52)))[i]
    for s in (-1, 1):
        root, elbow, paw = (s * 64, -128), (s * pose[0][0], pose[0][1]), (s * pose[1][0], pose[1][1])
        n = 9
        path = [((1 - t) ** 2 * root[0] + 2 * t * (1 - t) * elbow[0] + t * t * paw[0], (1 - t) ** 2 * root[1] + 2 * t * (1 - t) * elbow[1] + t * t * paw[1]) for t in np.linspace(0, 1, n)]
        for grow, tone, off in ((1, NIGHT, 0), (.86, NAVY, -1.5), (.6, ROYAL, -4), (.26, BLUE, -8)):  # the sleeve, layer by layer
            part = Canvas()
            for k, ((x0, y0), (x1, y1)) in enumerate(zip(path, path[1:])):
                x0, y0, x1, y1 = *at(x0, y0), *at(x1, y1)
                near_line(part, x0 + off * .7, y0 + off, x1 + off * .7, y1 + off, 23 * grow, tone)
            if grow == 1:
                lay(c, part)
            else:
                c.put(part.on & c.on, tone)
        x, y = at(*path[4])
        star(c, x, y, 9, .2 * s)
        px, py = at(*paw)
        a = math.atan2(path[-1][1] - path[-3][1], path[-1][0] - path[-3][0])
        cuff = Canvas()
        qx, qy = px - math.cos(a) * 13, py - math.sin(a) * 13
        near_line(cuff, qx - math.sin(a) * 19, qy + math.cos(a) * 19, qx + math.sin(a) * 19, qy - math.cos(a) * 19, 7, HONEY)
        near_line(cuff, qx - math.sin(a) * 17, qy + math.cos(a) * 17, qx + math.sin(a) * 17, qy - math.cos(a) * 17, 4, SUN)
        lay(c, cuff)
        pad(c, px, py, 25, 24, PELT)
        if i in (1, 2):
            pad(c, px, py + 3, 12, 10, (BLUE, AZURE, AZURE, CREAM))
            for k in (-1, 0, 1):
                pad(c, px + k * 11, py - 13 + abs(k) * 3, 5, 5, (BLUE, AZURE, AZURE, CREAM))
        else:
            line = Canvas()
            for k in (-1, 1):
                near_line(line, px - s * 24 + 0, py + k * 7, px - s * 15, py + k * 6, 1.3, BROWN)
            c.put(line.on & c.on, BROWN)
    c.ink(INK)
    if i > 3:
        c.on &= shards((i - 3) * .3, 28, 3)
        c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(6)
    r = (54, 92, 106, 116, 124, 130, 134)[i]
    if i < 2:
        star(c, OX, OY, r * 1.35, .2, (NAVY, ROYAL, BLUE, BLUE), INK, .62)
        star(c, OX, OY, r * 1.2, -.42, (HONEY, GOLD, SUN, SUN), INK, .62)
        star(c, OX, OY, r * .8, .2, (SUN, PALE, WHITE, WHITE), HONEY, .66)
    else:
        for k in range(12):  # rays of the clap
            a = k / 12 * math.tau + .26
            p = lambda q, b=a: (OX + math.cos(b) * q, OY + math.sin(b) * q * .92)
            if r * 1.06 - r * (.5 + .1 * i) > 4:
                w = (6, 5, 4, 3, 2.4)[i - 2]
                for share, tone in ((1, HONEY if k % 2 else BLUE), (.5, PALE)):
                    near_line(c, *p(r * (.5 + .09 * i)), *p(r * 1.12), w * share, tone)
        c.ink(INK)
        for k in range(20):
            a = k / 20 * math.tau + rng.uniform(-.1, .1)
            q = r * rng.uniform(.62, 1.16) + 3 * i
            star(c, OX + math.cos(a) * q, OY + math.sin(a) * q * .92, (18, 17, 14, 11, 7)[i - 2] * rng.uniform(.6, 1.1), a + i * .3, (NAVY, ROYAL, BLUE, AZURE) if k % 3 == 0 else (HONEY, GOLD, SUN, PALE))
    c.ink(INK)
    return c


def small_star(i):
    c = Canvas()
    star(c, OX, OY, 12, i * math.tau / 20, (HONEY, GOLD, SUN, PALE) if i % 2 == 0 else (ROYAL, BLUE, AZURE, WHITE))
    c.ink(INK)
    return c


def heart(i):
    c, r = Canvas(), (9, 11, 9, 5.5)[i]
    x, y = (XX - OX) / r, (OY - YY) / r + .1
    f = (x * x + y * y - .62) ** 3 - x * x * y ** 3 * 1.1
    c.put(f < 0, BLUE if i % 2 else GOLD)
    c.put((f < 0) & (x + y * .4 > .4), ROYAL if i % 2 else HONEY)
    c.put(np.hypot(x + .38, y - .4) < .22, WHITE)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (8, 6.6, 5, 3.4)[i]
    for share, tone in ((1, HONEY), (.74, SUN), (.4, WHITE)):
        c.put(np.sqrt(np.abs(XX - OX)) + np.sqrt(np.abs(YY - OY)) < math.sqrt(r * share) * 1.28, tone)
    c.ink(INK)
    return c


def main():
    counts = {'bear': (bear, 13), 'arms': (arms, 6), 'burst': (burst, 7), 'star': (small_star, 4), 'heart': (heart, 4), 'spark': (spark, 4)}
    bake('star-bear', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
