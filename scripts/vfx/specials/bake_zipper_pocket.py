"""Bakes the zip in the air of the patched teddy demon's special (AW51, move 444) into the pixel part pack `zipper-pocket`.

    python scripts/vfx/specials/bake_zipper_pocket.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  zip               a golden zip in a patch of purple plush, behind the foe, the pivot is 90 above the floor: is sewn on (3), shut
                    (1), opens with a jerk (4), open, button eyes look about (3), shuts (3), to scraps (3); 17
  paw               the giant patched paw that comes out of it, same pivot, to the right: looks out (2), raised (2), comes down
                    (1), flat on the floor (2); 7
  burst             the blow: plush, gold and wadding, hollow (7)
  stitch            a cross of golden thread (4)
  cotton, button, scrap     wadding, gold buttons, bits of cloth (4 each)
"""
import math
import random

import numpy as np

from bake_root_hands import over
from bake_toy_fortress import Works
from bake_thunder_paw import unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, rgb, tongue

INK, VOID, NIGHT, GLOOM = rgb('12101c', '180c20', '2a1636', '43245a')
WINE, PLUM, GRAPE, ORCHID, PINK = rgb('3a1040', '5a1a5c', '7c2a78', 'a2449a', 'cf78c0')
COAL, SOOT, SLATE = rgb('241c2a', '3a3040', '574a5c')
UMBER, BRASS, GOLD, SUN, PALE = rgb('6e4210', 'b87c18', 'f2b62c', 'ffda5c', 'fff6c4')
TAN, WOOL, CREAM, WHITE = rgb('b09488', 'd8c0b0', 'f2e0d0', 'fffaf0')
PLUSH, METAL, PAD, CLAW, DARK = (WINE, PLUM, GRAPE, ORCHID, PINK), (UMBER, BRASS, GOLD, SUN, PALE), (TAN, WOOL, CREAM, CREAM, WHITE), rgb('4a4454', '7c7688', 'b0aab8', 'dcd8e0', 'ffffff'), (COAL, COAL, SOOT, SLATE, SLATE)
HALF, MID = 124, OY - 62  # half the length of the zip, and how high it hangs


def outline(end, high):
    """The edge of the opening as points, from the left corner along the top to the slider at `end` (0-1) and back below."""
    n = 150
    u = np.linspace(0, 1, n)
    x = -HALF + 2 * HALF * end * u
    bow = np.clip(1 - np.abs(2 * u - 1) ** 2.3, 0, 1) ** 0.62
    line = MID - 12 * (1 - (x / HALF) ** 2)
    return np.concatenate([OX + x, OX + x[::-1]]), np.concatenate([line - 62 * high * bow, (line + 66 * high * bow)[::-1]])


def nearest(px, py):
    """For each pixel: how far the line of points is, and which point is next."""
    best, who = np.full(XX.shape, 1e9), np.zeros(XX.shape, int)
    for k in range(len(px)):
        d = (XX - px[k]) ** 2 + (YY - py[k]) ** 2
        closer = d < best
        best[closer], who[closer] = d[closer], k
    return np.sqrt(best), who


def button(c, x, y, r, look=(0, 0), tilt=0.0, shut=False):
    """A golden button with a cross of thread: an eye. `look`: where it looks."""
    flat = 0.3 if shut else 1
    disc(c, x, y, r + 2.5, ((1, INK),), flat)
    disc(c, x, y, r, ((1, UMBER),), flat)
    disc(c, x - r * .06, y - r * .07, r * .93, ((1, GOLD),), flat)
    disc(c, x - r * .12, y - r * .14, r * .84, ((1, SUN),), flat)
    disc(c, x, y, r * .72, ((1, BRASS),), flat)
    disc(c, x + r * .05, y + r * .07, r * .66, ((1, GOLD),), flat)
    if shut:
        return
    lx, ly, q = x + look[0] * r * .2, y + look[1] * r * .2, r * .36
    for a in (.785 + tilt, 2.356 + tilt):
        near_line(c, lx - math.cos(a) * q, ly - math.sin(a) * q, lx + math.cos(a) * q, ly + math.sin(a) * q, max(1.6, r * .13), INK)
    near_line(c, x - r * .62, y - r * .5, x - r * .4, y - r * .7, max(1, r * .07), PALE)


def slider(c, x, y, swing):
    """The golden slider, with a ring for a handle that swings."""
    a = math.pi / 2 + swing
    rx, ry = x + math.cos(a) * 30, y + 6 + math.sin(a) * 30
    near_line(c, x, y + 4, rx, ry, 6.5, INK)
    near_line(c, x, y + 4, rx, ry, 4.4, BRASS)
    near_line(c, x - 1.5, y + 4, rx - 1.5, ry, 2, SUN)
    for r, tone in ((17, INK), (14.6, BRASS), (13.6, GOLD)):
        disc(c, rx, ry + 8, r, ((1, tone),))
    disc(c, rx - 1.5, ry + 6.5, 11.6, ((1, SUN),))
    disc(c, rx, ry + 8, 9.4, ((1, INK),))
    c.on[np.hypot(XX - rx, YY - ry - 8) < 6.6] = False
    for grow, tone in ((3, INK), (0, BRASS)):
        c.poly([(x - 15 - grow, y - 15 - grow), (x + 13 + grow, y - 11 - grow), (x + 15 + grow, y), (x + 13 + grow, y + 11 + grow), (x - 15 - grow, y + 15 + grow)], tone)
    c.poly([(x - 14, y - 13), (x + 11, y - 9.5), (x + 12, y + 4), (x - 14, y + 7)], GOLD)
    c.poly([(x - 12, y - 11), (x + 8, y - 8.5), (x + 8, y - 4), (x - 12, y - 5)], PALE)
    disc(c, x - 1, y + 2, 4.4, ((1, INK),))
    disc(c, x - 1, y + 2, 2.6, ((1, rgb('d63cd0')[0]),))


def puffs(c, row, tones=(TAN, WOOL, CREAM, WHITE)):
    """Wadding: many balls as one mass."""
    for x, y, r in row:
        disc(c, x, y, r + 2, ((1, INK),))
    for share, off, tone in ((1, 0, tones[0]), (.84, .1, tones[1]), (.62, .24, tones[2]), (.3, .44, tones[3])):
        for x, y, r in row:
            disc(c, x - off * r * .7, y - off * r, r * share, ((1, tone),))


def flock(row):
    """Each place becomes an uneven tuft of several balls."""
    return [(x + math.cos(b + n) * r * .72, y + math.sin(b + n) * r * .5, r * q) for n, (x, y, r) in enumerate(row) for b, q in ((0, .56), (1.2, .5), (2.5, .62), (3.9, .54), (5.1, .6))] + [(x, y - r * .16, r * .72) for x, y, r in row]


def pocket(i):
    wide = (.3, .68, 1)[i] if i < 3 else 1
    end, high = ((.3, .5), (.62, .84), (.86, .98), (1, 1.12), (1, 1), (1, 1.03), (1, .98), (.72, .92), (.4, .6), (.02, .02))[min(i - 4, 9)] if i > 3 else (.02, .02)
    c = Canvas()
    px, py = outline(end, high)
    lx = np.linspace(OX - HALF + 2 * HALF * end, OX + HALF, 60)  # what is still shut
    ly = MID - 12 * (1 - ((lx - OX) / HALF) ** 2)
    far, who = nearest(np.concatenate([px, lx]), np.concatenate([py, ly]))
    path = np.concatenate([[0], np.cumsum(np.hypot(np.diff(px), np.diff(py)))])
    hole = np.zeros_like(c.on)
    if end > .1:
        d = Canvas()
        d.poly(list(zip(px, py)), INK)
        hole = d.on
    out = np.where(hole, -far, far)
    a = np.arctan2(YY - MID, XX - OX)
    # The patch of plush round it, of several pieces, with a frayed edge.
    fray = 2.4 * np.sin(a * 31) + 2 * np.sin(a * 53 + 1)
    cloth = (out < 38 + fray)
    lit = (-(XX - OX) * .4 - (YY - MID) * .9) / 90
    fur = np.sin(XX * .9 + 2 * np.sin(YY * .5)) * .1 + np.sin(YY * .8 + XX * .3) * .1
    piece = np.floor((a + math.pi) / math.tau * 9 + .3 * np.sin(out * .15)).astype(int) % 9
    c.put(cloth, WINE)
    edge = out > 31 + fray
    for lim, tone in ((-.75, PLUM), (-.1, GRAPE), (.72, ORCHID)):
        c.put(cloth & ~edge & (lit + fur > lim), tone)
    soot = cloth & np.isin(piece, (1, 5))
    c.put(soot, COAL)
    c.put(soot & ~edge & (lit + fur > -.5), SOOT)
    band = cloth & np.isin(piece, (3, 7))  # its striped patch
    c.put(band, COAL)
    c.put(band & ~edge & ((XX + YY) % 22 < 11), BRASS)
    c.put(band & ~edge & ((XX + YY) % 22 < 11) & (lit > -.1), GOLD)
    k = (a + math.pi) / math.tau * 9 + .3 * np.sin(out * .15)
    seam = cloth & (np.abs(k - np.round(k)) * np.hypot(XX - OX, YY - MID) / 1.43 < 1.5)
    c.put(seam, INK)
    c.put(cloth & (np.abs(k - np.round(k)) * np.hypot(XX - OX, YY - MID) / 1.43 < 5) & (out % 9 < 2.6) & (out > 15), CREAM)
    # The tape and the teeth.
    c.put((out < 16) & ~hole, INK)
    c.put((out < 14) & ~hole, COAL)
    c.put((out < 14) & (out > 11.6) & ~hole & (lit > -.2), SLATE)
    s = np.where(who < len(px), np.concatenate([path, np.zeros(60)])[who], XX)
    if end > .1:
        c.put(hole, VOID)
        deep = hole & (YY > MID + 10 + 6 * np.sin(XX * .09))
        c.put(deep, NIGHT)
        c.put(hole & (YY > MID + 30 + 7 * np.sin(XX * .11 + 2)), GLOOM)
        inside = Canvas()
        if high > .8:  # wadding that swells over the lower edge, and eyes that look out
            rng = random.Random(4)
            row = [(OX - HALF + 2 * HALF * end * (.14 + .72 * n / 10), MID + 46 * high - 34 * abs(n / 5 - 1) ** 2.4 + rng.uniform(-3, 3) + (i % 2) * (n % 2) * 1.6, rng.uniform(11, 17)) for n in range(11)]
            puffs(inside, row, (NIGHT, GLOOM, rgb('644080')[0], rgb('8a62a4')[0]))
        if end > .8:
            look = ((0, 0), (0, 0), (0, .5), (-.9, .5), (.9, .6), (.2, .9))[min(i - 5, 5) if i > 5 else 0]
            wink = i == 6
            button(inside, OX - 33, MID - 23, 19 if i != 7 else 22, look, .1, wink)
            button(inside, OX + 27, MID - 27, 15 if i != 7 else 18, look, -.2, wink)
            button(inside, OX - 82, MID - 6, 8, look, .3, i in (9,))
            button(inside, OX + 74, MID - 12, 9, look, .2, i in (8,))
        at = inside.on & (out < -7)
        c.rgb[at] = inside.rgb[at]
        c.put(hole & (out > -10) & (s % 11 < 8.4), INK)
    open_ = who < len(px)
    tooth = open_ & (out > -8) & (out < 4.5) & (s % 11 > 1.6) & (s % 11 < 8)
    c.put(tooth, BRASS)
    c.put(tooth & (out > -6.4) & (s % 11 > 2.4), GOLD)
    c.put(tooth & (out > -5) & (s % 11 > 3) & (s % 11 < 5.2), PALE if 7 <= i <= 8 else SUN)
    near = ~open_ | (end < .1)
    shut = near & (np.abs(XX - OX) < HALF)
    c.put(shut & (far < 7.6), INK)
    up = YY < MID - 12 * (1 - ((XX - OX) / HALF) ** 2)
    for t, side in ((0, up), (5, ~up)):
        q = (XX + t) % 10
        c.put(shut & (far < 6.2) & (q < 7) & (side | (far < 2.6)), BRASS if t else GOLD)
        c.put(shut & (far < 5) & (q > .8) & (q < 3) & side, SUN if t else PALE)
    if i < 3:
        c.on &= np.abs(XX - OX) < (HALF + 40) * wide + 4 * np.sin(YY * .5)
    c.ink(INK)
    x = OX - HALF + 2 * HALF * max(end, .03) if i > 2 else OX - (HALF - 2) * wide
    s_ = Canvas()
    slider(s_, x, MID - 12 * (1 - ((x - OX) / HALF) ** 2), (0, 0, 0, .1, -.9, -.8, -.7, .7, .3, .05, -.15, .9, .9, -.4, 0, 0, 0)[i])
    over(c, s_)
    if i > 13:
        c.on &= shards((i - 13) * .25, 30, 5)
        c.ink(INK)
    return c


def limb(w, rows, who, tones, paint=None):
    """Balls along a bent line: rows of (place, radius)."""
    for (p, r0), (q, r1) in zip(rows, rows[1:]):
        p, q = np.asarray(p, float), np.asarray(q, float)
        n = max(1, int(np.linalg.norm(q - p) / 2.2))
        for j in range(n + 1):
            w.egg(p + (q - p) * j / n, np.eye(3) * (r0 + (r1 - r0) * j / n), tones, who, paint)


def paw(i):
    w = Works()
    # Its shoulder in the opening, its elbow, its wrist; where the toes point and where the back of the paw looks.
    root = (26, 76, -14)
    elbow, wrist, toes, back, open_ = (
        ((40, 84, 14), (52, 88, 30), (.3, .55, .8), (.1, .8, -.6), .5),
        ((58, 98, 22), (84, 122, 36), (.25, .9, .4), (.1, .4, -.9), .8),
        ((72, 104, 14), (98, 140, 26), (.16, 1, .1), (.05, .1, -1), 1),
        ((72, 106, 12), (100, 145, 20), (.1, 1, -.05), (.05, -.05, -1), 1.16),
        ((84, 96, 20), (110, 78, 44), (.1, -.25, 1), (.05, 1, .3), 1.1),
        ((86, 60, 10), (110, -58, 10), (.08, -.16, 1), (.02, 1, .2), 1.24),
        ((86, 62, 8), (109, -52, 8), (.08, -.1, 1), (.02, 1, .15), 1.1))[i]
    f = unit(toes)
    n = np.asarray(back, float)
    n = unit(n - f * (n @ f))
    s = np.cross(n, f)
    flat = 1 if i != 5 else .8
    wrist = np.asarray(wrist, float)
    def fleece(q):  # a patch and a seam on its arm
        yield q[0] > .5, DARK
    shade = np.asarray(root, float) + (np.asarray(elbow, float) - root) * .5
    limb(w, ((root, 30), (root + (shade - root) * .5, 33)), 1, (VOID, VOID, NIGHT, NIGHT, GLOOM))  # it comes out of the dark
    limb(w, ((root + (shade - root) * .55, 33), (shade, 34)), 1, (VOID, NIGHT, WINE, PLUM, PLUM))
    limb(w, ((shade, 34), (elbow, 34), (wrist - f * 8, 31)), 1, PLUSH)
    down = unit(wrist - np.asarray(elbow, float))
    mid = np.asarray(elbow, float) * .52 + wrist * .48
    w.tube(mid - down * 13, down, 24, 36, 36, DARK, 2, lambda end, q, turn, r: ((((q + turn * 18) % 22 < 11) & (end == 0), METAL),))
    for k in (-1, 1):
        w.tube(mid + down * (k * 15 - 3), down, 6, 38, 38, METAL, 3 + (k > 0))
    # The paw: a round palm, four toes with claws, pads of cream cloth, one toe of another cloth.
    palm = wrist + f * 26
    def sewn(q):  # q: across, along, to its back
        yield (np.abs(q[0] - .32) < .05) & (q[2] > 0), DARK
        yield (np.abs(q[0] - .32) < .16) & (q[2] > 0) & ((q[1] * 5) % 1 < .24), PAD
        yield (q[0] < -.36) & (q[2] > .1), DARK
        yield (np.abs(q[0] + .36) < .12) & (q[2] > .1) & ((q[1] * 5 + .4) % 1 < .24), PAD
    w.egg(palm, np.stack([s * 50, f * 42, n * 30 * flat]), PLUSH, 5, sewn)
    w.egg(palm - n * 15 - f * 2, np.stack([s * 30, f * 24, n * 20]), PAD, 6)
    for k, (x, y, turn) in enumerate(((-43, 26, -.5), (-15, 42, -.16), (16, 42, .16), (44, 26, .5))):
        d = unit(f * math.cos(turn * open_) + s * math.sin(turn * open_))
        at = palm + s * x * (.86 + .14 * open_) + f * y
        w.egg(at, np.stack([np.cross(d, n) * 19, d * 25, n * 20 * flat]), PLUSH if k != 2 else DARK, 7 + k)
        w.egg(at - n * 13 + d * 4, np.stack([np.cross(d, n) * 11, d * 13, n * 10]), PAD, 11 + k)
        w.spike(at + d * 18 + n * 3, d + n * .1, 40, 10.5, 15 + k, CLAW, bend=-n * 16, fat=.74)
    # A ring of gold through its wrist.
    for k in range(18):
        a = k / 18 * math.tau
        w.egg(wrist + n * 31 + (s * math.cos(a) + f * math.sin(a)) * 11, np.eye(3) * 4.4, METAL, 20)
    c = w.canvas()
    # Plush: short dark and light hairs.
    fur = c.on & (w.who == 1) | c.on & (w.who == 5)
    hair = (np.sin(XX * 1.7 + 3 * np.sin(YY * .31)) * np.sin(YY * .55 + XX * .13) > .72)
    for a, b in zip(PLUSH[1:4], PLUSH[2:5]):
        at = fur & hair & (c.rgb == a).all(2)
        c.rgb[at] = b
    if i < 2:  # it is not all out yet: wadding round it
        d = Canvas()
        rng = random.Random(8)
        x, y = OX + (34, 46)[i], OY - (44, 48)[i]
        puffs(d, flock([(x + math.cos(a) * 42, y + math.sin(a) * 26 + 8, rng.uniform(11, 16)) for a in np.linspace(0, math.tau, 9)[:-1] if math.sin(a) > -.2]))
        over(c, d)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (40, 70, 86, 97, 106, 112, 116)[i]
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-.1, .1)
        start = r * (.15 if i < 2 else .6 + .06 * i)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .88, a, r * rng.uniform(.66, .96) * (1 if i < 4 else .66), (19, 19, 16, 12, 9, 6, 4)[i], 6 * (1 if k % 2 else -1), (PLUM, ORCHID, PINK) if k % 3 else (BRASS, SUN, PALE))
    if i < 2:
        disc(c, OX, OY, r * .66, ((1, SUN), (.76, PALE), (.5, WHITE)), .9)
    c.ink(INK)
    if i > 0:
        d = Canvas()
        rng = random.Random(3)
        puffs(d, flock([(OX + math.cos(a) * r * k, OY + math.sin(a) * r * k * .86, (12, 17, 18, 17, 13, 9, 5)[i] * rng.uniform(.7, 1.2)) for a, k in ((n / 9 * math.tau + rng.uniform(-.2, .2), rng.uniform(.84, 1.16)) for n in range(9))]))
        over(c, d)
    return c


def stitch(i):
    c, r, w = Canvas(), (17, 13, 13, 8)[i], (5, 3.6, 3.6, 2.4)[i]
    for a in (.72, 2.3):
        x, y = math.cos(a) * r, math.sin(a) * r
        near_line(c, OX - x, OY - y, OX + x, OY + y, w, BRASS if i else SUN)
        near_line(c, OX - x - .8, OY - y - .8, OX + x - .8, OY + y - .8, w * .6, (WHITE, PALE, SUN, GOLD)[i])
        c.ink(INK)
    return c


def cotton(i):
    c, r = Canvas(), (13, 12, 10, 6)[i]
    puffs(c, flock([(OX, OY, r * 1.2)]) + [(OX + math.cos(i) * r * 1.1, OY + 2, r * .6)])
    return c


def knob(i):
    c = Canvas()
    button(c, OX, OY, 13, (0, 0), i * .4, i == 3)
    if i == 1:
        c.on &= np.abs(XX - OX) < 10
        c.ink(INK)
    return c


def scrap(i):
    c, a = Canvas(), i * .9 + .3
    p = lambda x, y: (OX + x * math.cos(a) - y * math.sin(a), OY + (x * math.sin(a) + y * math.cos(a)) * (1, .6, .8, .5)[i])
    tones = ((PLUM, ORCHID), (SOOT, GOLD), (PLUM, PINK), (COAL, SLATE))[i]
    c.poly([p(-13, -9), p(-2, -12), p(12, -8), p(14, 6), p(4, 11), p(-11, 8)], tones[0])
    c.poly([p(-10, -7), p(-2, -9), p(8, -6), p(4, 1), p(-9, 1)], tones[1])
    for x in (-7, 0, 7):
        near_line(c, *p(x, 4), *p(x + 2, 8), 1, CREAM)
    c.ink(INK)
    return c


def main():
    counts = {'zip': (pocket, 17), 'paw': (paw, 7), 'burst': (burst, 7), 'stitch': (stitch, 4), 'cotton': (cotton, 4), 'button': (knob, 4), 'scrap': (scrap, 4)}
    bake('zipper-pocket', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
