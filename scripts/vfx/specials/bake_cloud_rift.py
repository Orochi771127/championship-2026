"""Bakes the sea of clouds of the sky dragon's special (MA08, move 168) into the pixel part pack `cloud-rift`.

    python scripts/vfx/specials/bake_cloud_rift.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  cloud-b           the back of a bank of clouds 330 wide: gathers (3), drifts (2), goes (4); 9
  cloud-f           its front, that hides what swims in it: gathers (3), drifts (2), a slit is torn in it (3), stands open with
                    light behind (2), goes (4); 14
  dragon            the back of a dragon that swims from left to right through two waves, head, wing, fins of gold, tail (14)
  fall              a waterfall of thin blades from the slit, 226 long, the pivot at its top: begins (2), falls (4), ends (3); 9
  burst             the blow: crescents of wind that cut outwards, hollow (7)
  gust              the wind that runs away over the floor (6)
  blade, puff       (4 and 5)
"""
import math
import random

import numpy as np

from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NAVY, DEEP, BLUE, AZURE, CYAN, ICE, WHITE = rgb('0a1230', '14286e', '1a409e', '2064dc', '2f94f0', '52d4f4', 'b0f6ff', 'ffffff')
UMBER, BRONZE, GOLD, SUN = rgb('6e4414', 'c0801e', 'f8bc3e', 'ffe68e')
STONE, BONE, CREAM = rgb('8e8690', 'd2c8c4', 'f4ece4')
MIST, HAZE, FOAM, SNOW = rgb('5c7cba', '90b4e8', 'c8e0fa', 'f6fcff')


def over(c, s, ink=INK):
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def billows(c, puffs, tones, blobs=((1, 0, 0), (.86, -.06, -.12), (.62, -.16, -.3), (.34, -.26, -.46))):
    """The same billows again and again, each time less of them, higher and more to the left: one lit body, no beads."""
    for (share, dx, dy), tone in zip(blobs, tones):
        for x, y, r in puffs:
            if r > 2:
                c.dot(x + dx * r, y + dy * r, r * share + 1, lambda X, Y: np.hypot(X - x - dx * r, (Y - y - dy * r) / .84) < r * share, tone)
                if share < 1:
                    c.dot(x + (dx + .46) * r, y + (dy + .12) * r, r * share * .6, lambda X, Y: np.hypot(X - x - (dx + .46) * r, (Y - y - (dy + .12) * r) / .84) < r * share * .52, tone)


def bank(seed, count, half, top, low, fat, grow, out):
    """Billows of a long bank: high in the middle, small ones at the ends."""
    rng, puffs = random.Random(seed), []
    for row, (n, lift, size) in enumerate(((count, 0, 1), (count - 3, 1, .86))):
        for k in range(n):
            u = ((k + .5) / n - .5) * 2 * (.9 if not row else .7) + rng.uniform(-.03, .03)
            r = fat * size * (1 - .5 * abs(u) ** 2.2) * rng.uniform(.82, 1.2) * grow
            y = low + (top - low) * lift * (1 - u * u) + rng.uniform(-4, 4)
            puffs.append((OX + u * half * out, OY + y, r))
    return sorted(puffs, key=lambda p: p[1])


def cloud_b(i):
    c = Canvas()
    grow, out = (.45, .75, 1, 1.03, 1, .86, .64, .4, .2)[i], (.5, .82, 1, 1, 1.01, 1.04, 1.1, 1.16, 1.2)[i]
    billows(c, bank(3 + (i == 3), 9, 162, -42, -14, 32, grow, out), (NAVY, MIST, HAZE, FOAM))
    c.ink(INK)
    return c


def cloud_f(i):
    c = Canvas()
    grow, out = (.45, .75, 1, 1.03, 1, 1, 1, 1, 1, 1.02, .84, .62, .38, .2)[i], (.5, .82, 1, 1, 1.01, 1.01, 1.02, 1.03, 1.04, 1.04, 1.08, 1.13, 1.18, 1.22)[i]
    torn = (0, 0, 0, 0, 0, .3, .66, 1, 1.12, 1.04, .9, .5, 0, 0)[i]
    billows(c, bank(8 + (i == 3), 11, 166, 0, 22, 29, grow, out), (NAVY, HAZE, FOAM, SNOW))
    for x, y, r in bank(5, 8, 128, 40, 38, 15, grow, out):  # its underside hangs in shade
        c.dot(x, y, r, lambda X, Y: np.hypot(X - x, (Y - y) / .7) < r, MIST)
        c.dot(x - 2, y - 4, r, lambda X, Y: np.hypot(X - x + 2, (Y - y + 4) / .7) < r * .76, HAZE)
    if torn:
        x, y = XX - OX, YY - OY - 20 + (XX - OX) * .05
        saw = 1.7 * np.sin(XX * .13) + 1.5 * np.sin(XX * .29 + 1) + .8 * np.sin(XX * .61)
        long = 122 * min(1, .4 + torn * .6)
        gap = (17 * torn + saw * torn) * np.clip(1 - (x / long) ** 2, 0, 1) ** .8
        inside = np.abs(x) < long
        c.put(inside & (gap > 1.6) & (y > -gap - 5) & (y < gap + 3), WHITE)
        for more, tone in ((2, INK), (0, DEEP), (-2.6, AZURE), (-6, CYAN), (-9.6, ICE)):
            c.put(inside & (gap > 1.6) & (np.abs(y) < gap + more), tone)
        streak = np.sin(XX * .53 + i * 2) + np.sin(XX * .23 + 2)  # blades that stand ready in it
        c.put(inside & (np.abs(y - 1) < gap - 4) & (streak > 1.1), WHITE)
        c.put(inside & (np.abs(y + 1) < gap - 3) & (streak < -1.4), BLUE)
    c.ink(INK)
    return c


WAVE = 160  # from one wave to the next


def track():
    xs = np.arange(-160, 160, .5)
    ys = 16 - 70 * np.abs(np.sin(math.pi * (xs + 160) / WAVE)) ** .86
    steps = np.r_[0, np.cumsum(np.hypot(np.diff(xs), np.diff(ys)))]
    return xs, ys, steps


def dragon(i):
    c, (xs, ys, steps) = Canvas(), track()
    head, total = 60 + i * 58, steps[-1]
    at = lambda s: (OX + float(np.interp(s, steps, xs)), OY + float(np.interp(s, steps, ys)))
    long = 400
    def frame(s):
        (x0, y0), (x1, y1) = at(s - 5), at(s + 5)
        a = math.atan2(y1 - y0, x1 - x0)
        return (*at(s), math.cos(a), math.sin(a))
    thick = lambda d: 17 if d < 50 else 17 + 8 * math.sin(min(1, (d - 50) / 200) * math.pi) if d < 250 else max(3, 17 * (1 - (d - 250) / 165))
    seen = lambda s: 4 < s < total - 4
    # Tail: a fan of blades.
    s = head - long
    if seen(s):
        x, y, ux, uy = frame(s)
        t = Canvas()
        for k, (turn, l, tones) in enumerate(((-.8, 46, (BRONZE, GOLD, SUN)), (.75, 44, (BRONZE, GOLD, SUN)), (-.36, 54, (DEEP, AZURE, CYAN)), (.34, 52, (DEEP, BLUE, CYAN)), (0, 58, (DEEP, CYAN, ICE)))):
            f = Canvas()
            tongue(f, x + ux * 6, y + uy * 6, math.atan2(-uy, -ux) + turn, l, 10, 6, tones)
            over(t, f)
        over(c, t)
    # Fins of gold along its back and, between them, feathers; then the body over their roots.
    for d in range(long - 40, 40, -15):
        s = head - d
        if not seen(s):
            continue
        x, y, ux, uy = frame(s)
        r = thick(d)
        f = Canvas()
        feather = (d // 15) % 3 == 0
        a = math.atan2(-ux * .82 - uy * .3, uy * .82 - ux * .75)
        tongue(f, x + uy * r * .5, y - ux * r * .5, a, r * .5 + (40 if feather else 27) * (.55 + .45 * r / 25), 9 if feather else 7.4, -6, (DEEP, AZURE, ICE) if feather else (BRONZE, GOLD, SUN))
        over(c, f)
    body = [(head - d, thick(d)) for d in np.arange(long, 8, -2.5) if seen(head - d)]
    spots = [(*frame(s), r, s) for s, r in body]
    for share, up, tone in ((1, 0, NAVY), (.88, .06, DEEP), (.7, .2, BLUE), (.36, .46, AZURE)):
        for x, y, ux, uy, r, s in spots:
            px, py = x + uy * r * up * .5 - r * up * .3, y - ux * r * up * .5 - r * up * .55
            c.dot(px, py, r, lambda X, Y: np.hypot(X - px, Y - py) < r * share, tone)
    for x, y, ux, uy, r, s in spots:  # belly plates, scales
        for lo, hi, tone in ((.42, .98, BONE if int(s / 9) % 2 else CREAM), (.98, 1.06, STONE)):
            near_line(c, x - uy * r * lo, y + ux * r * lo, x - uy * r * hi, y + ux * r * hi, 1.8, tone)
        if int(s / 2.5) % 5 == 0 and r > 10:
            for w in (-.1, -.46):
                qx, qy = x - uy * r * w, y + ux * r * w
                near_line(c, qx, qy, qx - ux * 4 + uy * 3, qy - uy * 4 - ux * 3, 1.1, CYAN if w < -.3 else AZURE)
    # A folded wing on its shoulder.
    s = head - 118
    if seen(s) and seen(s - 40):
        x, y, ux, uy = frame(s)
        w = Canvas()
        for k in range(5):
            f = Canvas()
            a = math.atan2(-uy, -ux) + .92 - k * .19
            tongue(f, x + uy * 12 - ux * k * 2, y - ux * 12 - uy * k * 2, a, 78 - k * 7, 10, -8, (DEEP, BLUE, AZURE) if k % 2 else (DEEP, AZURE, CYAN))
            tongue(f, x + uy * 12 + math.cos(a) * 44, y - ux * 12 + math.sin(a) * 44, a, 28 - k * 3, 5, -3, (CYAN, ICE))
            over(w, f)
        f = Canvas()
        tongue(f, x + ux * 14 + uy * 9, y + uy * 14 - ux * 9, math.atan2(-uy, -ux) + .06, 74, 9, -5, (BRONZE, GOLD, SUN))
        over(w, f)
        over(c, w)
    # Its head.
    if seen(head + 10):
        x, y, ux, uy = frame(head)
        p = lambda f, u: (x + ux * f + uy * u, y + uy * f - ux * u)
        t = Canvas()
        for turn, l, u in ((2.72, 48, 12), (2.98, 56, 8), (3.3, 40, 2)):  # crest
            f = Canvas()
            a = math.atan2(uy, ux) - turn
            tongue(f, *p(0, u), a, l, 8, 6, (BRONZE, GOLD, SUN))
            over(t, f)
        f = Canvas()
        f.poly([p(-16, -14), p(-14, 13), p(6, 19), p(20, 13), p(20, -9), p(4, -17)], DEEP)
        f.poly([p(-13, -2), p(-12, 12), p(6, 17), p(19, 11), p(12, 0)], BLUE)
        f.poly([p(12, 11), p(24, 9), p(44, 5), p(49, -1), p(45, -6), p(14, -5)], BONE)
        f.poly([p(14, 11), p(26, 8), p(43, 4), p(46, 0), p(20, 2)], CREAM)
        f.poly([p(10, -7), p(43, -8), p(38, -14), p(12, -16)], STONE)
        near_line(f, *p(13, -6), *p(44, -7), 1.3, INK)
        f.poly([p(2, 7), p(12, 9), p(11, 2), p(3, 2)], ICE)
        f.poly([p(6, 7), p(11, 8), p(10, 2), p(7, 2)], INK)
        near_line(f, *p(0, 10), *p(14, 11), 2, GOLD)
        near_line(f, *p(42, 2), *p(43, 1), 1.4, INK)
        over(t, f)
        f = Canvas()
        tongue(f, *p(2, 15), math.atan2(uy, ux) - 2.5, 44, 7, 7, (BRONZE, GOLD, SUN))
        over(t, f)
        over(c, t)
    c.on &= (YY < OY + 34) & (np.abs(XX - OX) < 172)  # the rest is deep in the clouds
    c.ink(INK)
    return c


def needle(c, x, y, long, wide, tones, lean=0.0):
    """One thin blade that falls: a long point below, a short one above."""
    for share, tone in zip((1, .62, .28), tones):
        w, l = wide * share, long * (.6 + .4 * share)
        y0 = y + (long - l) * .7
        c.poly([(x + lean * l, y0 + l), (x - w, y0 + l * .34), (x - w * .2, y0), (x + w * .3, y0), (x + w, y0 + l * .3)], tone)


def fall(i):
    c, rng = Canvas(), random.Random(12)
    tall, start, end = 206, (0, 0, 0, 0, 0, 0, .26, .48, .66)[i], (.4, .8, 1, 1, 1, 1, 1, 1, 1)[i]
    for depth, count, long, wide, tones in ((0, 46, (56, 92), 6.4, (NAVY, DEEP, BLUE)), (1, 40, (44, 84), 5, (DEEP, AZURE, CYAN)), (2, 34, (36, 78), 4, (BLUE, CYAN, WHITE))):
        s = Canvas()
        for k in range(count):
            u, phase, l, w = rng.uniform(-1, 1), rng.random(), rng.uniform(*long), wide * rng.uniform(.7, 1.15)
            t = (phase + i / 4) % 1
            y = -8 + t * (tall - l * .4)
            if y < start * tall - l * .4 or y + l > end * tall + 6 or y + l > tall + 6 and depth < 2 and rng.random() < .5:
                continue
            l = min(l, tall + 8 - y)
            x = OX + u * (64 + 20 * (y + l * .5) / tall)
            f = Canvas()
            needle(f, x, OY + y, l, w, tones, u * .06)
            over(s, f, INK if depth < 2 else DEEP)
        c.rgb[s.on], c.on[s.on] = s.rgb[s.on], True
    c.ink(INK)
    return c


def crescent(c, x, y, a, r, fat, tones, wide=1.0):
    """A cut of wind that flies along `a`: a crescent open to the back."""
    f, s = (XX - x) * math.cos(a) + (YY - y) * math.sin(a), -(XX - x) * math.sin(a) + (YY - y) * math.cos(a)
    for share, tone in zip((1, .7, .36), tones):
        q = 1 - (s / (r * wide * (.7 + .3 * share))) ** 2
        front = -(s / r) ** 2 * r * .62 / wide
        c.put((q > 0) & (f < front + fat * .1) & (f > front - fat * share * np.clip(q, 0, 1)), tone)


def burst(i):
    c, rng = Canvas(), random.Random(4)
    r = (46, 78, 92, 103, 112, 120, 126)[i]
    for k in range(13):
        a = k / 13 * math.tau + rng.uniform(-.1, .1)
        d = r * rng.uniform(.8, 1.04) * (.5 if i < 2 else 1)
        f = Canvas()
        crescent(f, OX + math.cos(a) * d, OY + math.sin(a) * d * .86, a + (.95 if k % 2 else 1.25), (24, 34, 36, 34, 31, 26, 19)[i] * rng.uniform(.8, 1.15), (16, 22, 17, 13, 9, 6, 3.4)[i], (DEEP, CYAN, WHITE) if k % 3 else (BRONZE, GOLD, SUN))
        over(c, f)
    if i < 2:
        a = np.arctan2(YY - OY, XX - OX)
        jags = .7 + .3 * np.abs((a / math.tau * 13 + .4 * i) % 1 - .5) * 2
        for share, tone in ((.96, AZURE), (.78, CYAN), (.58, ICE), (.4, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .86) < r * share * jags, tone)
    c.ink(INK)
    return c


def gust(i):
    """Three arms of wind that turn away over the floor."""
    c = Canvas()
    dx, dy = XX - OX, (YY - OY) / .4
    d, a = np.hypot(dx, dy), np.arctan2(dy, dx)
    r, w = (50, 84, 112, 134, 150, 162)[i], (13, 15, 13, 10, 6.6, 3.6)[i]
    arm = ((a + d * .012 - i * .5) / math.tau * 5) % 1
    thick = w * np.sin(np.clip(arm / .86, 0, 1) * math.pi) ** .7 * (arm < .86)
    off = np.abs(d - r - (arm - .5) * 26)
    for share, tone in ((1, DEEP), (.7, CYAN), (.32, WHITE)):
        c.put(off < thick * share, tone)
    c.ink(INK)
    return c


def blade(i):
    c = Canvas()
    needle(c, OX, OY - 30, (62, 52, 60, 46)[i], (4.6, 3.8, 3.2, 4)[i], (DEEP, CYAN, WHITE) if i % 2 == 0 else (BLUE, ICE, WHITE))
    c.ink(INK)
    return c


def puff(i):
    c, r = Canvas(), (13, 15, 14, 10, 6)[i]
    billows(c, [(OX - r * .7, OY + 2, r * .7), (OX + r * .7, OY + 3, r * .66), (OX, OY - 2, r)], (NAVY, HAZE, FOAM, SNOW))
    c.ink(INK)
    return c


def main():
    counts = {'cloud-b': (cloud_b, 9), 'cloud-f': (cloud_f, 14), 'dragon': (dragon, 14), 'fall': (fall, 9), 'burst': (burst, 7), 'gust': (gust, 6), 'blade': (blade, 4), 'puff': (puff, 5)}
    bake('cloud-rift', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
