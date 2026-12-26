"""Bakes the training posts and the claw of light of the white wolf monk's special (AW49, move 447) into the pixel part pack
`rune-posts`.

    python scripts/vfx/specials/bake_rune_posts.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  post              a training post wound with rope, two pegs, a pad with the print of a paw, a crystal on top; the pivot is its foot.
                    Comes up (3), stands (1), is struck (1), its print shines (2), goes to pieces (3); 10
  rope              the rope with paper tags behind the foe, from post to post (2), torn (2); the pivot is the floor under the foe
  seal              the print of a paw in a square of light on the floor: dim (1), bright (2), to pieces (1)
  claw              a giant paw of light: raised (1), strikes (1), has struck (1), to pieces (2)
  slash             four cuts of light, from the upper left to the lower right (5)
  burst             the blow: blades of light, hollow (7)
  hit, spark, chip  a small blow on a post, a spark, a piece of post and rope (4, 4, 4)
"""
import math
import random

import numpy as np

from bake_circus_hoop import Scene, unit
from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NIGHT, NAVY, COBALT, AZURE = rgb('141a38', '1c2a5c', '27408c', '2f66d0', '3c98fa')
CYAN, ICE, FROST, WHITE = rgb('78ccff', 'baeaff', 'e8faff', 'ffffff')
SLATE, HAZE, PEARL, MILK = rgb('6c78a8', 'a4b2d8', 'd8e2f6', 'f8fbff')
UMBER, BRONZE, GOLD, SUN, CREAM = rgb('74481c', 'b8803a', 'e8b45c', 'ffdc92', 'fff6d6')
BARK, HEMP, STRAW, WHEAT = rgb('5c4436', '94724e', 'c8a672', 'ecd4a0')
POST, ROPE, TRIM, PAD = (SLATE, HAZE, PEARL, MILK, WHITE), (BARK, HEMP, STRAW, WHEAT, CREAM), (UMBER, BRONZE, GOLD, SUN, CREAM), (NIGHT, NAVY, NAVY, COBALT, AZURE)
GEM, LIT, FLASH = (NAVY, COBALT, AZURE, CYAN, FROST), (AZURE, CYAN, ICE, WHITE, WHITE), (CYAN, ICE, FROST, WHITE, WHITE)
FUR, NAIL = (COBALT, CYAN, ICE, FROST, WHITE), (NAVY, COBALT, AZURE, ICE, WHITE)
UP = np.array((0, 1.0, 0))
HIGH = 158


def print_(x, y):
    """A paw print, toes up, about 1 wide: how far a point is inside it (over 0: inside)."""
    pad = 1 - np.hypot(x / .52, (y + .3) / .4)
    for side in (-1, 1):
        pad = np.maximum(pad, 1 - np.hypot((x - side * .34) / .3, (y + .44) / .28))
    toes = -np.ones_like(x)
    for tx, ty, turn in ((-.7, .2, .5), (-.26, .56, .16), (.26, .56, -.16), (.7, .2, -.5)):
        u, v = (x - tx) * math.cos(turn) + (y - ty) * math.sin(turn), -(x - tx) * math.sin(turn) + (y - ty) * math.cos(turn)
        toes = np.maximum(toes, 1 - np.hypot(u / .2, v / .32))
    return np.maximum(pad, toes)


def post(i):
    s = Scene(INK, .3)
    hot, lit = i == 4, i in (5, 6)
    wood = FLASH if hot else (CYAN, ICE, FROST, WHITE, WHITE) if lit else POST
    t, h = np.meshgrid(np.linspace(0, math.tau, 420, endpoint=False), np.linspace(0, HIGH, 520))
    t, h = t.ravel(), h.ravel()
    out = np.stack([np.cos(t), t * 0, np.sin(t)], 1)
    grain = ((t / math.tau * 9) % 1 < .12).astype(int)
    s.sheet(out * 15.5 + UP * h[:, None], out + UP * .1, (wood, (HAZE, HAZE, HAZE, PEARL, PEARL) if not hot else FLASH), 1, rows=grain)
    # Foot of gold and stone, rope in two places, a cap.
    for y, r, tones, who in ((4, 23, POST, 2), (12, 20, TRIM, 3), (HIGH - 2, 19.5, TRIM, 4)):
        s.block((0, y, 0), ((r, 0, 0), (0, 5.4, 0), (0, 0, r)), tones, who, 4)
    for y0, n in ((24, 4), (113, 5)):
        for k in range(n):
            for j in range(56):
                a = j / 56 * math.tau
                s.egg((math.cos(a) * 17, y0 + k * 6.6 + 1.8 * math.sin(a), math.sin(a) * 17), 4.1, ROPE if (j + k) % 7 else (BARK, BARK, HEMP, STRAW, STRAW), 5 + k % 2)
    s.spike((15, 113, 12), (.4, -1, .3), 26, 4, 7, ROPE, bend=(6, 0, 0), fat=.3)  # the end of the rope
    for side, y in ((-1, 92), (1, 98)):  # two pegs
        s.limb([(side * 12, y, 4), (side * 45, y + 7, 9)], (5.6, 5), 8, wood)
        s.limb([(side * 39, y + 5.8, 8), (side * 48, y + 7.6, 9.5)], (7, 7), 9, TRIM)
    # The pad with the print.
    s.egg((0, 80, 15), ((23, 0, 0), (0, 25, 0), (0, 0, 7)), TRIM, 10)
    s.egg((0, 80, 18), ((19, 0, 0), (0, 21, 0), (0, 0, 7)), FLASH if hot else (COBALT, COBALT, AZURE, AZURE, CYAN) if lit else PAD, 11)
    # The crystal.
    for y, long, w in ((HIGH + 4, 32 if lit or hot else 25, 9.4),):
        for a in range(4):
            b = a * math.pi / 2 + .5
            s.spike((math.cos(b) * 3, y, math.sin(b) * 3), UP + .12 * np.array((math.cos(b), 0, math.sin(b))), long * (1 if a == 1 else .76), w * .8, 12, (LIT if i == 5 else FLASH) if lit or hot else GEM, fat=.5)
    c = s.canvas()
    x, y = s.flat((0, 80, 25))
    inside = print_((XX - x) / 15.5, (y - YY) / 16.5)
    if lit or hot:
        c.put(grown(grown(inside > 0)), NAVY)
        c.put(inside > 0, AZURE if hot else ICE if i == 6 else CYAN)
        c.put(inside > .22, WHITE)
    else:
        c.put(inside > 0, NIGHT); c.put(inside > .3, COBALT)
    if lit or hot:  # light breaks out round the crystal
        d = Canvas()
        cx, cy = s.flat((0, HIGH + 20, 0))
        for k in range(8):
            a = k / 8 * math.tau + (.2 if i == 6 else 0)
            tongue(d, cx + math.cos(a) * 17, cy + math.sin(a) * 17, a, (20 if k % 2 else 12) * (1.3 if hot else 1), 4, 0, (AZURE, FROST))
        free = d.on & ~grown(c.on)
        c.put(grown(free) & ~c.on, INK); c.rgb[free], c.on[free] = d.rgb[free], True
    if i < 3:
        down = (128, 74, 24)[i]
        c.rgb, c.on = np.roll(c.rgb, down, 0), np.roll(c.on, down, 0)
        c.on &= (YY < OY + 8 * np.sqrt(np.clip(1 - ((XX - OX) / 50) ** 2, 0, 1)))
        for k in range(9):  # light where it comes out of the floor
            u = k / 4 - 1
            tongue(c, OX + u * 27, OY + 8 * (1 - u * u) + 3, -math.pi / 2 + u * .5, (24, 34, 26)[i] * (1.2 - .5 * abs(u)), 6, 3, (AZURE, ICE, WHITE))
        c.ink(INK)
    if i > 6:
        c.on &= shards((i - 6) * .27, 22, 4)
        c.ink(INK)
    return c


def rope(i):
    s, rng = Scene(INK, .3), random.Random(4)
    # From the front left over the two in the back to the front right.
    spots = [np.array(p, float) for p in ((-126, 98, 98), (-70, 122, -150), (70, 122, -150), (126, 98, 98))]
    for n, (p, q) in enumerate(zip(spots, spots[1:])):
        for high, sag in ((0, 15), (-46, 13)):
            m = int(np.linalg.norm(q - p) / 1.7)
            for j in range(m + 1):
                t = j / m
                if i > 1 and abs(t - .5) < (.2, .38)[i - 2]:
                    continue
                at = p + (q - p) * t + UP * (high - sag * 4 * t * (1 - t) - (30 * (1 - abs(t - .5) * 2) if i > 1 else 0) + (1.2 * math.sin(t * 9) if i == 1 else 0))
                s.egg(at, 3.6, ROPE if j % 5 > 1 else (BARK, BARK, HEMP, STRAW, STRAW), 1 + n)
        for k in range(5 if n == 1 else 2):  # tags of paper with a blue sign
            t = (k + 1) / (6 if n == 1 else 3)
            if i > 1 and (abs(t - .5) < .3 or i == 3):
                continue
            at = p + (q - p) * t + UP * (-15 * 4 * t * (1 - t))
            swing = (.1, -.1)[i % 2] * (1 if k % 2 else -1)
            D, E, N = np.array((swing, -1, 0)), np.array((1, swing, 0)), np.array((0, 0, 1.0))
            s.block(at + D * 17 + N * 3, (E * 6.6, D * 14, N * 1), (POST, GEM), 5 + k, 8, lambda u: ((np.abs((u[:, 0] * 1.5 + u[:, 1] * .5 + 3) % .8 - .4) < .17) & (np.abs(u[:, 1]) < .62) & (np.abs(u[:, 0]) < .74)).astype(int))
    return s.canvas()


def seal(i):
    c = Canvas()
    x, y = (XX - OX) / 112, (YY - OY) / .6 / 112
    rim = np.abs(x) + np.abs(y)
    glow = ((NAVY, COBALT, AZURE), (COBALT, AZURE, ICE), (AZURE, CYAN, WHITE), (NAVY, COBALT, AZURE))[i]
    c.put((np.abs(rim - 1.16) < .07) | (np.abs(rim - .98) < .025), glow[1])
    c.put(np.abs(rim - 1.16) < .034, glow[2])
    for k in range(4):
        a = k * math.pi / 2
        c.put(np.hypot(x - math.cos(a) * 1.16, y - math.sin(a) * 1.16) < .15, glow[1]); c.put(np.hypot(x - math.cos(a) * 1.16, y - math.sin(a) * 1.16) < .08, glow[2])
    inside = print_(x / .74, -y / .74)
    c.put(inside > 0, glow[0]); c.put(inside > .1, glow[1]); c.put(inside > .36, glow[2])
    c.ink(INK)
    if i == 3:
        c.on &= shards(.5, 20, 4)
        c.ink(INK)
    return c


def claw(i):
    s, turn = Scene(INK, .05), math.radians((104, 14, -46, -46, -46)[i])
    F, S, N = np.array((math.cos(turn), math.sin(turn), 0)), np.array((math.sin(turn), -math.cos(turn), 0)), np.array((0, 0, 1.0))  # S: the way it sweeps
    at = lambda f, w, n=0: F * (f - 20) + S * w + N * n
    hot = i == 1
    fur, nail = ((ICE, ICE, FROST, WHITE, WHITE), (CYAN, ICE, WHITE, WHITE, WHITE)) if hot else (FUR, NAIL)
    # The arm: fur in tufts out of a band of gold with a blue stone.
    s.egg(at(-52, 0), (F * 44, S * 30, N * 26), fur, 1)
    for k in range(11):
        w = (k / 10 - .5) * 2
        s.spike(at(-60 - 8 * (1 - w * w), w * 27, 8 * (k % 2)), -F + S * w * .5, 40 + 14 * (k % 3), 11, 2 + k % 3, fur, bend=S * w * 8, fat=.65)
    for k in range(70):
        a = k / 70 * math.tau
        s.egg(at(-34, math.cos(a) * 34, math.sin(a) * 28), 7.4, TRIM, 6)
    s.egg(at(-34, 0, 30), (F * 12, S * 15, N * 7), TRIM, 7); s.egg(at(-34, 0, 35), (F * 8, S * 11, N * 6), LIT if hot else GEM, 8)
    # The hand, four fingers wide apart, each with a long bent claw; the thumb.
    s.egg(at(6, 0), (F * 36, S * 43, N * 23), fur, 9)
    spread = (1, 1.12, .7, .7, .7)[i]
    for k, (w, long, lean) in enumerate(((-36, 30, -.42), (-13, 38, -.14), (12, 38, .12), (35, 30, .4))):
        d = unit(F + S * lean * spread)
        root = at(26, w, 0)
        s.limb([root, root + d * long * .55 + N * 5, root + d * long + N * 2], (15, 14.5, 13), 10 + k * 2, fur)
        s.spike(root + d * (long + 5), d - S * .12, 68, 10.5, 11 + k * 2, nail, bend=S * (26 if i else 14) - F * 6, fat=.62)
        s.egg(root + d * (long + 3), 11.5, fur, 10 + k * 2)
    root = at(-8, 40, 6)
    s.limb([root, root + (S * .8 + F * .7) * 22], (13, 11), 20, fur)
    s.spike(root + (S * .8 + F * .7) * 24, S * .7 + F * .8, 42, 8.6, 21, nail, bend=F * 12, fat=.62)
    c = s.canvas()
    if i > 2:
        c.on &= shards((i - 2) * .34, 28, 7)
        c.ink(INK)
    return c


def slash(i):
    c = Canvas()
    w, long = (13, 15, 10, 6, 3)[i], (.62, 1, 1, .94, .84)[i]
    for k in range(4):
        off = (k - 1.5) * 42
        # A bow from the upper left to the lower right.
        a = math.radians(38)
        ux, uy, half = math.cos(a), math.sin(a), (118, 146, 146, 118)[k] * (1 if i < 2 else 1.04)
        t0 = -1 if i < 3 else -.7
        x, y = XX - OX - uy * off, YY - OY + ux * off
        u, v = (x * ux + y * uy) / half, -x * uy + y * ux
        bow = v + 30 * (1 - u * u) - 14
        end = -1 + 2 * long
        thick = w * np.sqrt(np.clip((u - t0) * (end - u), 0, None)) * (.75 + .35 * u)
        for share, tone in ((1, COBALT if k % 3 else BRONZE), (.72, CYAN if k % 3 else SUN), (.42, WHITE)):
            c.put((u > t0) & (u < end) & (np.abs(bow) < thick * share), tone)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(12)
    r = (62, 98, 110, 119, 126, 131, 134)[i]
    for k in range(20):
        a, kind = k / 20 * math.tau + rng.uniform(-.05, .05) + .1, k % 2
        start = r * (.2 if i < 2 else .47 + .078 * i)
        w = (18, 20, 17, 13.5, 10, 6.6, 4)[i] * (1 if kind == 0 else .7)
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * .92, a, r * ((.88, .64)[kind] if i < 5 else .44), w, 15 if i < 6 else 8, (COBALT, CYAN, WHITE) if kind == 0 else (BRONZE, SUN, WHITE))
    if i < 2:
        ang, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .92)
        jag = .72 + .28 * np.abs((ang / math.tau * 10 + .2) % 1 - .5) * 2
        for share, tone in ((.94, AZURE), (.8, ICE), (.6, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(INK)
    return c


def hit(i):
    c, r = Canvas(), (26, 38, 42, 44)[i]
    for k in range(8):
        a = k / 8 * math.tau + .2
        start = r * (.1, .3, .55, .76)[i]
        tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start, a, r * (1, .9, .6, .34)[i], (9, 9, 6, 3.4)[i], 0, (AZURE, ICE, WHITE) if k % 2 else (BRONZE, SUN, WHITE))
    if i == 0:
        for q, tone in ((15, ICE), (11, WHITE)):
            c.put(np.hypot(XX - OX, YY - OY) < q, tone)
    c.ink(INK)
    return c


def spark(i):
    c, r = Canvas(), (15, 13, 10, 6)[i]
    x, y = np.abs(XX - OX), np.abs(YY - OY)
    for share, tone in ((1, COBALT if i % 2 == 0 else BRONZE), (.76, CYAN if i % 2 == 0 else SUN), (.42, WHITE)):
        c.put(np.minimum(x + y * 3.2, x * 3.2 + y) < r * share * 1.1, tone)
    c.ink(INK)
    return c


def chip(i):
    s, a = Scene(INK, .3), i * .9 + .3
    A = unit((math.cos(a), math.sin(a), .4))
    B = unit(np.cross(A, (.2, .3, 1)))
    if i % 2:
        s.limb([A * -13 + B * 4, A * -3, A * 5 + B * 3, A * 14 - B * 3], (3.8, 3.8, 3.8, 3.8), 1, ROPE)
    else:
        s.block((0, 0, 0), (A * 13, B * 7, np.cross(A, B) * 6), (POST, TRIM), 1, 5, lambda u: (u[:, 0] > .5).astype(int))
    return s.canvas()


def main():
    bake('rune-posts', {name: [(maker, i) for i in range(n)] for name, maker, n in (('post', post, 10), ('rope', rope, 4), ('seal', seal, 4), ('claw', claw, 5), ('slash', slash, 5), ('burst', burst, 7), ('hit', hit, 4), ('spark', spark, 4), ('chip', chip, 4))})


if __name__ == '__main__':
    main()
