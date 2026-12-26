"""Bakes the twin barrels and the river of ice of the glacier mech beast's special (UL36, move 555) into the pixel part pack `glacier-gun`.

    python scripts/vfx/specials/bake_glacier_gun.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  gun-<way>         two giant barrels of steel and ice to R, DR, D, UR, U, the pivot is between their roots: crystals (1), half
                    built (1), built (1), charged (2), fires (1), to pieces (2); 8 each
  slab-a, slab-b    a piece of the frozen river with crystals on it: grows (1), stands (1), breaks (2); 4 each
  star              the giant snowflake behind the foe, the pivot is its middle: a bud that turns (2), opens (2), open, light runs
                    over it (2), breaks (4); 10
  burst             the blow: needles of ice, hollow (6)
  frost             a puff of the stream (5)
  flake             small snowflakes and splinters (4)
"""
import math
import random

import numpy as np

from bake_ice_anchor import blade, floe
from bake_root_hands import fling, over
from bake_thunder_paw import unit
from bake_toy_fortress import Works
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, NAVY, STEEL, DUSK = rgb('12101c', '1a2644', '34466e', '5c6c92')
ABYSS, TEAL, AZURE, CYAN, AQUA, PALE, WHITE = rgb('0a3a6a', '0c74ac', '14aee6', '1ce4ff', '92f4ff', 'd6fbff', 'ffffff')
SHELL = rgb('6c6e8c', 'a4a4bc', 'd6d3e0', 'f0eef6', 'ffffff')
JOINT, BRONZE = (INK, NAVY, STEEL, STEEL, DUSK), rgb('5a3418', '94602c', 'd09a58', 'f0c88c', 'fff0d0')
DULL, GLOW = (NAVY, ABYSS, TEAL, AZURE, CYAN), (AZURE, CYAN, AQUA, PALE, WHITE)
CRYSTAL = (TEAL, AZURE, AQUA, PALE, WHITE)
LOOK = {'R': (8, 12, 28), 'DR': (45, 4, 33), 'D': (90, -2, 42), 'UR': (-42, 14, 36), 'U': (-90, 12, 52)}  # degrees on the floor and up, half the gap
UP = np.array((0, 1.0, 0))


def barrel(w, root, way, who, stage, back):
    """One barrel: a white shell with windows, dark joints, a mouth with a ring of light."""
    lit = (AZURE, CYAN, CYAN, AQUA, PALE) if stage in (3, 4, 5) else DULL
    bright = stage in (4, 5)
    at = lambda k: root + way * (k - back)
    def coat(low, high, half):
        def paint(end, s, turn, r):
            for mid in (-math.pi / 2, .2, math.pi - .2):
                b = np.abs((turn - mid + math.pi) % math.tau - math.pi)
                yield (end == 0) & (s > low - 3) & (s < high + 3) & (b < half + .13), JOINT
                yield (end == 0) & (s > low) & (s < high) & (b < half), lit
            yield (end == 0) & (np.abs((turn + .7) % 1.57 - .78) < .035), (SHELL[0],) * 5
        return paint
    w.egg(at(-52), np.stack([way * 18, unit(np.cross(way, UP)) * 29, unit(np.cross(way, np.cross(way, UP))) * 29]), SHELL, who)
    w.tube(at(-52), way, 74, 30, 30, SHELL, who, coat(16, 56, .3))
    w.tube(at(-40), way, 7, 32, 32, JOINT, who + 1)
    w.tube(at(20), way, 9, 26, 26, JOINT, who + 2)
    if stage == 1:
        w.tube(at(28), way, 14, 22, 15, CRYSTAL, who + 3)
        for k in range(5):
            a = k / 5 * math.tau
            o = unit(np.cross(way, UP)) * math.cos(a) + UP * math.sin(a)
            w.spike(at(34) + o * 10, way + o * .3, 34, 10, who + 4, CRYSTAL, fat=1.0)
        return
    w.tube(at(28), way, 54, 24.5, 22.5, SHELL, who + 3, coat(8, 40, .22))
    w.tube(at(50), way, 5, 26.4, 26.2, BRONZE, who + 4)
    w.tube(at(80), way, 10, 25, 28, JOINT, who + 5)
    def mouth(end, s, turn, r):
        yield (end == 2) & (r < 21), (INK,) * 5
        yield (end == 2) & (r < 18), (((TEAL,) * 5) if not bright else (CYAN,) * 5) if stage > 2 else (NAVY,) * 5
        yield (end == 2) & (r < 13), ((AZURE,) * 5 if not bright else (PALE,) * 5) if stage > 2 else (INK,) * 5
        yield (end == 2) & (r < 7), ((CYAN,) * 5 if not bright else (WHITE,) * 5) if stage > 2 else (INK,) * 5
    w.tube(at(88), way, 13, 29.5, 29.5, GLOW if stage > 2 else (TEAL, AZURE, CYAN, CYAN, AQUA), who + 6, mouth)


def gun(way, i):
    look, lift, gap = LOOK[way]
    a, e = math.radians(look), math.radians(lift)
    f = np.array((math.cos(a), 0, math.sin(a)))
    s = np.array((-f[2], 0, f[0]))
    stage = min(i, 4) if i < 6 else 4
    w, rng = Works(), random.Random(5)
    d = unit(f * math.cos(e) + UP * math.sin(e))
    back = 12 if i == 5 else 0
    # A yoke of steel between them, and crystals that grow out of their roots.
    if i:
        w.tube(-s * gap, s, gap * 2, 13, 13, JOINT, 1)
        w.egg((0, 0, 0), np.stack([f * 20, UP * 19, s * 17]), SHELL, 2)
        w.egg(UP * 11, np.stack([f * 11, UP * 11, s * 9]), GLOW if i in (3, 4, 5) else DULL, 3)
        for k, side in enumerate((-1, 1)):
            barrel(w, s * side * gap, d, 10 + k * 20, stage, back)
    for k in range(18 if i else 26):
        side = -1 if k % 2 else 1
        spread = rng.uniform(-1, 1)
        base = s * side * (gap + rng.uniform(-14, 14)) - d * (rng.uniform(26, 62) if i else rng.uniform(-40, 50)) + UP * rng.uniform(6, 18)
        out = unit(-d * rng.uniform(.2, 1) * (1 if i else rng.uniform(-1, 1)) + UP * rng.uniform(.5, 1.1) + s * side * spread * .7)
        w.spike(base, out, rng.uniform(26, 50) * (1.1 if i != 1 else .9), rng.uniform(7, 11), 60 + k, CRYSTAL, fat=1.0)
    c = w.canvas()
    if 1 < i < 6:  # icicles under the barrels
        d2 = Canvas()
        low = c.on & ~np.roll(c.on, -1, 0)
        ys, xs = np.nonzero(low)
        for k in sorted(rng.sample(range(len(xs)), min(15, len(xs)))):
            x, y, long = xs[k], ys[k], rng.uniform(8, 20)
            d2.poly([(x - 4, y - 2), (x + 4, y - 2), (x, y + long)], AQUA)
            d2.poly([(x, y - 2), (x + 4, y - 2), (x, y + long)], AZURE)
        over(c, d2)
    if i > 5:
        return fling(c, (.34, .74)[i - 6], 30, 7, (OX, OY), 70, 120, OY + 120)
    return c


def slab(kind, i):
    c, rng = Canvas(), random.Random(3 + kind * 5)
    up = (.55, 1, 1, 1)[i]
    row = [(OX + math.cos(b) * 47 * q, OY + math.sin(b) * 26 * q) for b, q in ((n / 9 * math.tau + rng.uniform(-.2, .2), rng.uniform(.84, 1.1)) for n in range(9))]
    floe(c, row, 8, (ABYSS, TEAL, AQUA, PALE, WHITE), kind)
    near_line(c, OX - 24, OY + 6, OX + 16, OY - 6, 1.6, AZURE)
    near_line(c, OX - 6, OY + 1, OX + 6, OY + 11, 1.4, AZURE)
    spikes = []
    for k in range(9):
        a = k / 9 * math.tau + rng.uniform(-.2, .2)
        spikes.append((OX + math.cos(a) * 40, OY + math.sin(a) * 21, math.cos(a), (20 + 24 * ((k * 4 + kind) % 3) / 2) * (1 if math.sin(a) < .5 else .6)))
    for x, y, lean, long in sorted(spikes, key=lambda q: q[1]):
        blade(c, x, y + 3, -math.pi / 2 + lean * .5, long * up, 8.5, lean * .1, (TEAL, AZURE, PALE, WHITE))
    c.ink(INK)
    if i > 1:
        return fling(c, (.3, .72)[i - 2], 17, 3 + kind, (OX, OY), 34, 34, OY + 34)
    return c


def snowflake(size, turn, arms, twigs, tones, shine=None):
    """Six arms with twigs, each a ridge of ice with a light and a dark side."""
    c = Canvas()
    x, y = (XX - OX) / size, (YY - OY) / size
    r, a = np.hypot(x, y), np.arctan2(y, x) - turn
    n = np.round(a / (math.pi / 3))
    b = a - n * math.pi / 3
    u, v = r * np.cos(b), r * np.sin(b)
    world = n * math.pi / 3 + turn
    def lit(normal):  # how much a side that looks this way (on the picture) is in the light
        return -.6 * np.cos(normal) - .8 * np.sin(normal)
    grow = 2.4 / size
    layers = []
    def ridge(across, along, wide, side):
        layers.append((np.abs(across) < wide * (1 - np.clip(along, 0, 1) ** 3 * .6), across, wide, side))
    # Twigs first, then the arm on them, then the hexagon in the middle.
    for at, long, wide in ((.38, .27, .058), (.59, .32, .062), (.79, .19, .046)):
        if at > arms:
            continue
        for s in (-1, 1):
            t = math.radians(56) * s
            du, dv = u - at, v
            along, across = du * math.cos(t) + dv * math.sin(t), -du * math.sin(t) + dv * math.cos(t)
            q = along / (long * twigs + 1e-6)
            tip = np.clip((1 - q) * 3.2, 0, 1)
            layers.append(((q > -.05) & (q < 1), across, wide * tip, world + t + math.pi / 2))
    q = u / arms
    layers.append(((q > 0) & (q < 1), v, np.clip((1 - q) * 4, 0, 1) * (.088 - .022 * q), world + math.pi / 2))
    for on, across, wide, normal in layers:
        c.put(on & (np.abs(across) < wide + grow), INK)
    for on, across, wide, normal in layers:
        inside = on & (np.abs(across) < wide)
        light = lit(np.where(across > 0, normal, normal + math.pi))
        for lo, tone in ((-9, tones[0]), (-.45, tones[1]), (.1, tones[2]), (.6, tones[3])):
            c.put(inside & (light > lo), tone)
        c.put(inside & (np.abs(across) < wide * .2), tones[4])
    # Plates between the arms near the middle, and the core.
    hexa = lambda k: np.cos(((np.arctan2(y, x) - turn + math.pi / 6) % (math.pi / 3)) - math.pi / 6) * r / k
    side = np.round((np.arctan2(y, x) - turn) / (math.pi / 3)) * math.pi / 3 + turn
    for k, shift in ((.3, 0), (.21, 1)):
        h = hexa(k)
        c.put(h < 1 + grow / k, INK)
        light = lit(side) * (1 if not shift else -1)
        for lo, tone in ((-9, tones[0]), (-.45, tones[1]), (.1, tones[2]), (.6, tones[3])):
            c.put((h < 1) & (light > lo), tone)
        c.put((h < 1) & (h > .93) & (light > -.2), tones[4])
    c.put(hexa(.1) < 1, tones[3])
    c.put((hexa(.1) < 1) & (x + y < 0), tones[4])
    if shine is not None:  # light that runs over it
        c.put(c.on & (c.rgb != INK).any(2) & (np.abs(x * .8 + y * .6 - shine) < .09), WHITE)
        c.put(c.on & (c.rgb != INK).any(2) & (np.abs(x * .8 + y * .6 - shine + .17) < .03), PALE)
    c.ink(INK)
    return c


def star(i):
    tones = (TEAL, AZURE, AQUA, PALE, WHITE)
    if i < 2:
        return snowflake(150, .26 * (2 - i) + math.pi / 6, (.34, .42)[i], .3, tones)
    if i < 4:
        return snowflake((150, 162)[i - 2], (.12, 0)[i - 2] + math.pi / 6, (.78, 1)[i - 2], (.7, 1)[i - 2], (AZURE, AQUA, PALE, WHITE, WHITE))
    c = snowflake(156, math.pi / 6, 1, 1, tones, (None, -.3, .25)[i - 3] if i < 6 else None)
    if i > 5:
        return fling(c, (.12, .34, .6, .86)[i - 6], 27, 6, (OX, OY), 56, 96, OY + 124)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(17)
    r = (50, 84, 98, 108, 115, 120)[i]
    for k in range(20):
        a = k / 20 * math.tau + rng.uniform(-.1, .1)
        start = r * (.12 if i < 2 else .58 + .07 * i)
        x, y, long = OX + math.cos(a) * start, OY + math.sin(a) * start * .88, r * rng.uniform(.56, .94) * (1 if i < 4 else .6)
        if k % 2:
            blade(c, x, y, a, long * .8, (13, 13, 11, 8, 5, 3)[i], 0, (TEAL, AZURE, PALE, WHITE))
        else:
            tongue(c, x, y, a, long, (17, 17, 13, 10, 6, 3)[i], 5, (TEAL, CYAN, WHITE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .9)
        jag = .7 + .3 * np.abs((a / math.tau * 12) % 1 - .5) * 2
        for share, tone in ((.84, CYAN), (.7, AQUA), (.52, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def frost(i):
    c, r = Canvas(), (12, 18, 23, 21, 13)[i]
    rng = random.Random(4)
    row = [(OX + math.cos(k * 2.4) * r * .62 * (k / 7) ** .5, OY + math.sin(k * 2.4) * r * .5 * (k / 7) ** .5, r * rng.uniform(.4, .62) * (1 if i < 3 else .74)) for k in range(8)]
    for share, off, tone in ((1, 0, AZURE), (.84, .1, AQUA), (.6, .26, PALE), (.34, .4, WHITE)):
        for x, y, q in row:
            disc(c, x - off * q * .7, y - off * q, q * share, ((1, tone),))
    c.ink(TEAL)
    d = Canvas()
    for k in range(2):  # needles in it
        a = k * 2.6 + i * 1.3 - .5
        blade(d, OX + math.cos(a) * r * .5, OY + math.sin(a) * r * .34, a, r * .74, 3.4, 0, (AZURE, AQUA, PALE, WHITE))
    c.ink(ABYSS)
    over(c, d, ABYSS)
    return c


def flake(i):
    if i % 2:
        c = Canvas()
        blade(c, OX - 9, OY + 6, -.6 - i * .4, 23, 5.4, .1, (TEAL, AZURE, PALE, WHITE))
        c.ink(INK)
        return c
    c, r = Canvas(), (13, 0, 10)[i]
    for n, (w, tone) in enumerate(((3.6, INK), (2, AQUA), (.9, WHITE))):
        for k in range(6):
            a = k * math.pi / 3 + .2 + i * .3
            near_line(c, OX, OY, OX + math.cos(a) * r, OY + math.sin(a) * r, w, tone)
            for t in (-.8, .8):
                x, y = OX + math.cos(a) * r * .55, OY + math.sin(a) * r * .55
                near_line(c, x, y, x + math.cos(a + t) * r * .36, y + math.sin(a + t) * r * .36, w * .8, tone)
    return c


def main():
    clips = {f'gun-{way}': [(gun, way, i) for i in range(8)] for way in LOOK}
    clips.update({f'slab-{name}': [(slab, k, i) for i in range(4)] for k, name in enumerate('ab')})
    bake('glacier-gun', {**clips, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in {'star': (star, 10), 'burst': (burst, 6), 'frost': (frost, 5), 'flake': (flake, 4)}.items()}})


if __name__ == '__main__':
    main()
