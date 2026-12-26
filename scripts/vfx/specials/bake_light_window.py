"""Bakes the stained-glass window of the dawn-feather envoy's special (MA09, move 170) into the pixel part pack `light-window`.

    python scripts/vfx/specials/bake_light_window.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  window            a pointed window in a golden frame, a rose over a rising sun in coloured panes; the pivot is 100 above its
                    foot: dark (1), a light runs through it (4), full of light (2), white (1), flies to pieces (5); 13
  wing-l, wing-r    the wing at each side of it: folded (1), half open (1), open and beating (3), loses its feathers (3); 8 each
  pattern           the light that falls through it, lying on the floor: grows (3), shines (3), goes (3); 9
  burst             the blow: rays in the colours of the glass, hollow (7)
  pane, glint, plume    (8, 4, 4)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, ray, rgb, tongue

INK, UMBER, BRONZE, AMBER, GOLD, SUN, WHITE = rgb('1c1420', '6e4a1c', 'b07c26', 'e2a83a', 'fbd062', 'ffeca8', 'ffffff')
DUSK, SHADE, PALE, SNOW = rgb('7c78ac', 'aaa8de', 'dcd8f2', 'fff8f4')
PANES = [rgb(*row) for row in (('6e2050', 'd8487e', 'ff90b0', 'ffdce4'), ('8a4a14', 'ec9a2c', 'ffca52', 'fff2b4'), ('1e4a96', '3f97e6', '88d4ff', 'dcf8ff'), ('44308a', '8a60e0', 'c0a0ff', 'ecdfff'), ('1c6456', '3cc09a', '94f0c8', 'e0ffee'))]
ROSE, HONEY, SKY, VIOLET, MINT = range(5)
LEAD = rgb('241a3a')[0]
HALF, SPRING = 50, 100  # half the width of the glass, and where its arch begins
FOOT = OY + 100


def over(c, s, ink=INK):
    """Puts one drawing on another with its own dark line."""
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def star(c, x, y, r, tones, thin=0.3):
    for share, tone in tones:
        q = r * share
        c.dot(x, y, r + 1, lambda X, Y: (np.abs(X - x) / q + np.abs(Y - y) / (q * thin) < 1) | (np.abs(Y - y) / q + np.abs(X - x) / (q * thin) < 1) | (np.abs(X - x) + np.abs(Y - y) < q * 0.5), tone)


def fling(src, q, size, seed, mid, out, drop, floor):
    """A solid thing in pieces: every piece flies its own way, falls to the floor and gets smaller."""
    rng = np.random.default_rng(seed)
    n = 440 // size + 3
    px, py, luck = rng.random((n, n)), rng.random((n, n)), rng.random(n * n)
    gx, gy = (XX // size).astype(int), (YY // size).astype(int)
    near, nxt, who = np.full(XX.shape, 1e9), np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ix, iy = np.clip(gx + dx, 0, n - 1), np.clip(gy + dy, 0, n - 1)
            d = np.hypot(XX - (gx + dx + px[iy, ix]) * size, YY - (gy + dy + py[iy, ix]) * size)
            closer = d < near
            nxt, who, near = np.where(closer, near, np.minimum(nxt, d)), np.where(closer, iy * n + ix, who), np.where(closer, d, near)
    solid, c = src.on & (nxt - near > size * 0.5 * q ** 1.4), Canvas()
    for k in np.unique(who[solid]):
        if luck[k] < q * 0.7 - 0.2:
            continue
        ys, xs = np.nonzero(solid & (who == k))
        x, y = xs.mean() - mid[0], ys.mean() - mid[1]
        far = math.hypot(x, y) or 1
        go, up = out * q * (0.6 + 0.7 * luck[k]), 60 * q * (0.5 + luck[k])
        ty = ys + y / far * go * 0.6 - up + drop * q * q
        ty = np.round(ty - max(0, ty.max() - floor)).astype(int)
        tx = np.round(xs + x / far * go).astype(int)
        ok = (tx > 2) & (tx < 437) & (ty > 2) & (ty < 437)
        c.rgb[ty[ok], tx[ok]], c.on[ty[ok], tx[ok]] = src.rgb[ys[ok], xs[ok]], True
    c.ink(INK)
    return c


def arch(x, h, w, low=0):
    """Inside a pointed arch of half width `w` round the glass."""
    more = w - HALF
    return (np.abs(x) < w) & (h > low - more) & ((h < SPRING) | (np.hypot(np.abs(x) + HALF, h - SPRING) < 2 * HALF + more))


def glass(x, h):
    """For each point of the window: which colour its pane has, how light the pane is there, and how far the lead is."""
    d, a = np.hypot(x, h + 4), np.degrees(np.arctan2(h + 4, x))
    k = np.floor(a / 15).astype(int)
    lead = np.abs((a / 15 + .5) % 1 - .5) * np.radians(15) * d
    ring = np.zeros_like(k)
    for n, r in enumerate((25, 52, 82, 112)):
        ring += d > r + (4 * np.cos(np.radians(a * 12)) if n else 0)
        lead = np.minimum(lead, np.abs(d - r - (4 * np.cos(np.radians(a * 12)) if n else 0)))
    colour = np.select([ring == 0, ring == 1, ring == 2, ring == 3], [HONEY, np.where(k % 2, ROSE, HONEY), np.where(k % 2, VIOLET, ROSE), np.where(k % 2, SKY, VIOLET)], np.where(k % 2, MINT, SKY))
    lead = np.where(ring == 0, np.abs(d - 25), lead)
    light = .5 + .3 * np.cos(np.radians(a - 118)) - .2 * ((a / 15) % 1 - .5) + .12 * np.sin(ring * 2.4 + k * 1.7)
    # The rose above it.
    q, b = np.hypot(x, h - 128), np.degrees(np.arctan2(h - 128, x)) + 22.5
    p = np.floor(b / 45).astype(int)
    lobe = 34 - 5 * np.abs((b / 45) % 1 - .5) * 2
    inner = np.where(q > 23, SKY, np.where(p % 2, ROSE, VIOLET))
    inner = np.where(q < 11, HONEY, inner)
    lead2 = np.where(q < 11, 11 - q, np.minimum(np.minimum(np.abs(q - 11), np.abs(q - 23)), np.abs((b / 45 + .5) % 1 - .5) * np.radians(45) * q))
    rose = q < lobe
    colour, lead = np.where(rose, inner, colour), np.where(rose, np.minimum(lead2, lobe - q), np.minimum(lead, q - lobe))
    light = np.where(rose, .5 + .3 * np.cos(np.radians(b - 140)) - .2 * ((b / 45) % 1 - .5), light)
    return colour, light, lead


def pieces(c, on, colour, light, steps):
    for n, row in enumerate(PANES):
        for lo, tone in zip(steps, row):
            c.put(on & (colour == n) & (light > lo), tone)


def window(i):
    c = Canvas()
    x, h = XX - OX, FOOT - YY
    lit = (0, 1, 1, 1, 1, 2, 2, 3, 3, 3, 2, 2, 1)[i]
    # The frame: mouldings of gold round the glass, light from the upper left.
    slope = np.where(h < SPRING, -np.sign(x) * .5, -x / 70 + (h - SPRING) / 130)
    for w, tones in ((66, (UMBER, BRONZE, AMBER)), (62, (BRONZE, AMBER, GOLD)), (57, (UMBER, UMBER, BRONZE)), (55, (AMBER, GOLD, SUN)), (52, (LEAD, LEAD, LEAD))):
        on = arch(x, h, w)
        for lo, tone in zip((-9, -.2, .3), tones):
            c.put(on & (slope > lo), tone)
    beads = arch(x, h, 61) & ~arch(x, h, 58.5) & (np.sin(np.where(h < SPRING, h, np.degrees(np.arctan2(h - SPRING, np.abs(x) + 50)) * 1.9) * .62) > .3)
    c.put(beads, SUN)
    # The glass.
    on = arch(x, h, HALF)
    colour, light, lead = glass(x, h)
    if lit == 1:  # a band of light runs from the foot to the top
        band = h + x * .4 - (10, 65, 120, 175)[min(i, 4) - 1]
        light = light + np.where(np.abs(band) < 22, .62, np.where(band < 0, .3, -.12))
    pieces(c, on, colour, light, ((-9, .5, .86, 1.4), (-9, .22, .62, 1.05), (-9, -.2, .46, .98), (-9, -9, -9, .3))[lit])
    c.put(on & (lead < (1.5 if lit < 3 else 1.1)), LEAD if lit < 3 else AMBER)
    if lit > 1:  # its own small sun
        c.put(on & (np.hypot(x, h + 4) < 17), WHITE)
        c.put(on & (np.hypot(x, h - 128) < 7), WHITE)
    # The foot: two steps, and a column with a capital on each side.
    for w, lo, hi, tones in ((74, -8, 4, (UMBER, BRONZE, AMBER, SUN)), (82, -18, -6, (UMBER, BRONZE, AMBER, GOLD))):
        c.put((np.abs(x) < w + 1.4) & (h > lo - 1.4) & (h < hi + 1.4), INK)
        c.put((np.abs(x) < w) & (h > lo) & (h < hi), tones[1])
        c.put((np.abs(x) < w) & (h > lo) & (h < hi) & (x < w * .3), tones[2])
        c.put((np.abs(x) < w) & (h > hi - 3.4) & (h < hi) & (x < w * .7), tones[3])
        c.put((np.abs(x) < w) & (h > lo) & (h < hi) & (np.abs((x / 14) % 1 - .5) < .09), tones[0])
    for s in (-1, 1):
        u = (x - s * 65) * 1.0
        for lo, hi, w in ((4, SPRING, 6), (4, 12, 9), (SPRING - 9, SPRING + 3, 10), (SPRING - 14, SPRING - 10, 8)):
            part = (np.abs(u) < w) & (h > lo) & (h < hi)
            c.put((np.abs(u) < w + 1.4) & (h > lo - 1.4) & (h < hi + 1.4), INK)
            for a, tone in ((-9, BRONZE), (-.4, AMBER), (.1, GOLD), (.45, SUN)):
                c.put(part & (-u / w > a), tone)
        near = (np.abs(u) < 6) & (h > 14) & (h < SPRING - 16)
        c.put(near & (np.abs(((h + u * 1.4) / 15) % 1 - .5) < .1), UMBER)
    # A sun on its point, small feathers beside it.
    top = FOOT - SPRING - 2 * HALF * .866 - 8
    s = Canvas()
    for k, (turn, long) in enumerate(((-1.25, 34), (1.25, 34), (-.86, 40), (.86, 40))):
        f = Canvas()
        tongue(f, OX + 6 * math.sin(turn), top + 6, -math.pi / 2 + turn, long, 7, 5 * (1 if turn > 0 else -1), (SHADE, PALE, SNOW))
        over(s, f)
    over(c, s)
    s = Canvas()
    for k in range(12):
        ray(s, OX, top - 6, k * math.pi / 6 - math.pi / 2, 8, 22 if k % 3 == 0 else 16, .2, (AMBER, SUN))
    for r, off, tone in ((10, 0, BRONZE), (8.6, -.6, GOLD), (6, -1.8, SUN), (3, -2.6, WHITE)):
        s.dot(OX + off, top - 6 + off, r + 1, lambda X, Y: np.hypot(X - OX - off, Y - top + 6 - off) < r, tone if lit < 2 else WHITE)
    over(c, s)
    c.ink(INK)
    return fling(c, (.14, .34, .56, .78, .96)[i - 8], 27, 6, (OX, OY + 10), 130, 74, FOOT + 14) if i > 7 else c


def wing(side, i):
    """Rows of feathers under a golden arm, the longest behind."""
    c, s = Canvas(), -1 if side == 'l' else 1
    wide = (.3, .66, 1, .93, 1.05, 1.06, 1.1, 1.14)[i]
    lost = (0, 0, 0, 0, 0, .35, .65, .86)[i]
    lift = (-.5, -.2, 0, .1, -.06, 0, .05, .1)[i]
    # The golden arm goes out and up, then the feathers hang from it.
    arm = [(OX + s * q * 74 * (.5 + .5 * wide), OY - 8 - (62 * q + 18 * math.sin(q * math.pi)) * (.75 + .25 * wide)) for q in (0, .25, .5, .75, 1)]
    spot = lambda q: (np.interp(q, (0, .25, .5, .75, 1), [p[0] for p in arm]), np.interp(q, (0, .25, .5, .75, 1), [p[1] for p in arm]))
    n = 0
    for count, long, fat, tones in ((9, 112, 13, (DUSK, SHADE, PALE)), (8, 76, 12, (SHADE, PALE, SNOW)), (7, 44, 10, (DUSK, PALE, SNOW))):
        for k in range(count):
            q = k / (count - 1)
            n += 1
            if (n * 7) % 24 < lost * 24:
                continue
            a = 1.32 - (1.95 + lift) * q * wide - lift * .4  # from straight down to up and out
            x, y = spot(q * .98)
            l = long * (.62 + .5 * math.sin((.22 + q * .66) * math.pi)) * (.8 + .2 * wide)
            f = Canvas()
            tongue(f, x, y, math.atan2(math.sin(a), s * math.cos(a)), l, fat, 9 * s * -1, tones)
            near_line(f, x, y, x + s * math.cos(a) * l * .55, y + math.sin(a) * l * .55, .8, tones[0])
            over(c, f)
    f = Canvas()
    for r, dx, dy, tone in ((8, 0, 0, BRONZE), (6.6, -.6, -.8, AMBER), (4.6, -1.6, -2, GOLD), (2, -2.4, -3.4, SUN)):
        for p, q in zip(arm, arm[1:]):
            near_line(f, p[0] + dx, p[1] + dy, q[0] + dx, q[1] + dy, r, tone)
    over(c, f)
    for k, (turn, l) in enumerate(((.5, 40), (.1, 50), (-.3, 40))):  # golden points at its bend
        f = Canvas()
        x, y = arm[-1]
        a = -math.pi / 2 + s * (.62 + turn * .9)
        tongue(f, x - math.cos(a) * 8, y - math.sin(a) * 8, a, l * (.7 + .3 * wide), 8, 4 * s, (BRONZE, GOLD, SUN))
        over(c, f)
    if i > 4:
        c.on &= shards(lost * .6, 26, 4)
    c.ink(INK)
    return c


def pattern(i):
    """The window again, lying on the floor before it: wider the further it falls, no lead, only light."""
    c = Canvas()
    reach = (.34, .7, 1.08, 1.08, 1.08, 1.08, 1.08, 1.08, 1.08)[i]
    v = (YY - OY + 34) / 100  # 0 at the foot of the window, 1 at the end of the light
    h = v * 187
    x = (XX - OX) / (1.05 + .75 * np.clip(v, 0, 1.2))
    on = arch(x, h, HALF) & (v > 0) & (v < reach)
    colour, light, lead = glass(x, h)
    shine = (0, 0, .1, .2, .42, .2, .1, 0, 0)[i] + .12 * np.sin(h * .09 - i * 1.4)
    pieces(c, on & (lead > 2), colour, light + shine, (-9, -9, .34, .92))
    rim = arch(x, h, HALF + 6) & ~arch(x, h, HALF + 1.6) & (v > 0) & (v < reach)
    c.put(rim, GOLD)
    if i > 5:
        c.on &= shards((i - 5) * .27, 24, 8)
    return c


def burst(i):
    c = Canvas()
    r0, r1 = (24, 40, 56, 68, 80, 91, 101)[i], (74, 108, 120, 124, 126, 128, 129)[i]
    wide = (.17, .15, .1, .078, .056, .038, .022)[i]
    for k in range(20):
        b = k * math.pi / 10 + .08
        row = PANES[k % 5]
        ray(c, OX, OY, b, r0, r1 * (1 if k % 2 == 0 else .74), wide * (1 if k % 2 == 0 else .8), (GOLD, WHITE) if k % 2 == 0 else (row[1], row[2]), .92)
    if i < 2:
        for k in range(16):
            ray(c, OX, OY, k * math.pi / 8, 10, (64, 86)[i], .3, (SUN, WHITE), .94)
        for share, tone in ((.62, SUN), (.48, WHITE)):
            c.put(np.hypot(XX - OX, (YY - OY) / .94) < (64, 86)[i] * share * (1.1 + .22 * np.cos(np.arctan2(YY - OY, XX - OX) * 10)), tone)
    c.ink(INK if i > 1 else BRONZE)
    return c


SHAPES = (((-10, -13), (12, -6), (6, 13), (-8, 8)), ((-3, -16), (12, 9), (-12, 10)), ((-12, -8), (4, -13), (13, 3), (0, 13), (-10, 6)), ((-6, -15), (9, -10), (4, 15), (-9, 6)))


def pane(i):
    """A piece of glass that turns: its flat side, then almost its edge."""
    c, row, a = Canvas(), PANES[(i // 2) % 5 if i < 6 else 4], i * .9
    squash = 1 if i % 2 == 0 else .42
    pts = []
    for x, y in SHAPES[(i // 2) % 4]:
        x *= squash
        pts.append((OX + 1.15 * (x * math.cos(a) - y * math.sin(a)), OY + 1.15 * (x * math.sin(a) + y * math.cos(a))))
    c.poly(pts, row[1])
    lit = sorted(pts, key=lambda p: p[0] + p[1])
    c.poly([lit[0], lit[1], (OX, OY)], WHITE)
    c.poly([lit[0], lit[2], (OX, OY)], row[2])
    c.ink(LEAD)
    return c


def glint(i):
    c = Canvas()
    star(c, OX, OY, (14, 11, 8, 4.6)[i], ((1, AMBER), (.8, SUN), (.5, WHITE)), .32)
    c.ink(BRONZE)
    return c


def plume(i):
    c, a = Canvas(), (.3, .95, 1.6, 2.3)[i]
    x, y = OX - math.cos(a) * 15, OY - math.sin(a) * 15
    tongue(c, x, y, a, 31, 7, 4, (SHADE, PALE, SNOW))
    near_line(c, x, y, x + math.cos(a) * 20, y + math.sin(a) * 20, .8, DUSK)
    near_line(c, x, y, x + math.cos(a) * 7, y + math.sin(a) * 7, 1.6, GOLD)
    c.ink(INK)
    return c


def main():
    counts = {'window': (window, 13), 'pattern': (pattern, 9), 'burst': (burst, 7), 'pane': (pane, 8), 'glint': (glint, 4), 'plume': (plume, 4)}
    bake('light-window', {**{f'wing-{side}': [(wing, side, i) for i in range(8)] for side in 'lr'}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
