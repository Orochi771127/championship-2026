"""Bakes the trident of water of the sea dragon's special (AW24, move 376) into the pixel part pack `water-trident`.

    python scripts/vfx/specials/bake_water_trident.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool, whirl       a ring of water that turns on the floor, small and large: opens (3), turns (4), closes (2); 9 each
  column            a waterspout, its foot at the pivot: comes up (2), spins (4), falls apart (1); 7
  trident           three strands of water wound to a shaft, prongs with cream points, orange fins. Its butt is 130 below the pivot:
                    only the head out of the water (1), out to 74 below the pivot (3), whole (3), white (1), to pieces (3); 11
  burst             the blow: water and points of the trident fly apart, hollow (7)
  drop, ripple, foam   rain, its rings on the floor, flecks of foam (4 each)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, rgb, tongue

INK, DEEP, NAVY, BLUE, SKY, ICE, WHITE = rgb('070b18', '0c2a6c', '0f4aa4', '1f7ae0', '5cbcf4', 'bcecfc', 'ffffff')
TEAL, AQUA, MINT = rgb('1c8c94', '46c4c0', 'a4ecd8')
RUST, FLAME, ORANGE, PEACH = rgb('a04420', 'e8702c', 'fb9a4e', 'ffd09a')
UMBER, SAND, BONE, CREAM = rgb('7c4e30', 'c48053', 'fbdca0', 'fff4dc')
X, Y = XX - OX, YY - OY


def onto(c, s, ink=INK):
    c.put(grown(s.on), ink)
    c.rgb[s.on] = s.rgb[s.on]


def sweep(points, widths):
    """How far along (0 to 1) and how far across (-1 to 1; - is the left of its way) each pixel lies on a bent bar."""
    near, along, across = np.full(X.shape, 1e9), np.zeros(X.shape), np.full(X.shape, 9.0)
    n = len(points) - 1
    for i in range(n):
        (x0, y0), (x1, y1) = points[i], points[i + 1]
        dx, dy = x1 - x0, y1 - y0
        long = math.hypot(dx, dy) or 1
        k = np.clip(((X - x0) * dx + (Y - y0) * dy) / long ** 2, 0, 1)
        d = np.hypot(X - x0 - k * dx, Y - y0 - k * dy)
        side = np.sign((Y - y0) * dx - (X - x0) * dy)
        closer = d < near
        near = np.where(closer, d, near)
        along = np.where(closer, (i + k) / n, along)
        across = np.where(closer, side * d / np.maximum(widths[i] + (widths[i + 1] - widths[i]) * k, 0.01), across)
    return along, across


def bend(p, n=16):
    """Points on a cubic curve through four guides."""
    out = []
    for k in range(n + 1):
        t = k / n
        out.append(tuple(sum(w * q[v] for w, q in zip(((1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3), p)) for v in (0, 1)))
    return out


def wound(s, on, u, y, wide, spin, pitch, strands=3):
    """Water that is wound round itself: `u` across from -1 to 1, light from the left."""
    turn = (np.arcsin(np.clip(u, -1, 1)) / math.pi * 1.0 + y / pitch - spin) * strands / 2
    k = turn % 1  # 0 to 1 over one strand
    which = np.floor(turn).astype(int) % strands
    s.put(on, BLUE)
    s.put(on & (which == 1), NAVY)
    s.put(on & (which == 2), TEAL)
    s.put(on & (k > .5), SKY)
    s.put(on & (k > .5) & (which == 1), BLUE)
    s.put(on & (k > .5) & (which == 2), AQUA)
    s.put(on & (k > .74) & (u < .55), ICE)
    s.put(on & (k > .74) & (u < .55) & (which == 2), MINT)
    s.put(on & (k > .86) & (u < .2), WHITE)
    s.put(on & (k < .14), DEEP)
    s.put(on & (u > .74) & (k > .14), NAVY)


def pool(i, big=1):
    c = Canvas()
    r = (24, 44, 58, 60, 60, 60, 60, 52, 40)[i] * big
    x, y = X, Y / .42
    q, a = np.hypot(x, y), np.arctan2(y, x)
    edge = r * (1 + (.05 if big == 1 else .025) * np.sin(a * (7 if big == 1 else 11) + i * 1.7))
    c.put(q < edge, DEEP)
    c.put(q < edge * .92, NAVY)
    arm = (a / math.tau * 3 + np.log(np.maximum(q, 2)) * .62 + i * .25) % 1
    c.put((q < edge * .9) & (arm < .52), BLUE)
    c.put((q < edge * .9) & (arm < .34), SKY)
    c.put((q < edge * .88) & (arm < .14), WHITE)
    c.put(q < edge * .2, INK)
    if i in (0, 1, 7, 8):
        c.on &= q > edge * (.55, .3, 0, 0, 0, 0, 0, .55, .78)[i]
    if i < 7:
        for k in range(int(11 * big)):  # its rim splashes
            b = k / int(11 * big) * math.tau + i * .35
            tongue(c, OX + math.cos(b) * r * .97, OY + math.sin(b) * r * .4, -math.pi / 2 + math.cos(b) * .75, 13 * big ** .5 + 6 * ((k * 5 + i) % 3), 4.4, 3, (BLUE, ICE))
    c.ink(INK)
    return c


def column(i):
    c = Canvas()
    tall = (58, 112, 148, 148, 148, 148, 148)[i]
    t = np.clip(-Y / tall, 0, 1)
    wide = 10 + 10 * (1 - t) ** 3 + 15 * t ** 2.4
    mid = 5 * np.sin(t * 5 + i * math.pi / 2)
    u = (X - mid) / wide
    for k in range(9):  # spray at its head, behind
        b = -math.pi / 2 + (k - 4) * .3
        tongue(c, OX + 5 * math.sin(5 + i * math.pi / 2) + (k - 4) * 4.6, OY - tall + 5, b, 26 + 9 * ((k * 7 + i * 2) % 3), 6, (k - 4) * 1.5, (BLUE, SKY, WHITE))
    top = -tall + 5 * np.sin(X * .3 + i)
    on = (np.abs(u) < 1) & (Y < 6 * np.sqrt(np.clip(1 - u * u, 0, 1))) & (Y > top)
    s = Canvas()
    wound(s, on, u, Y, wide, i / 4 * 2 / 3, 62)
    onto(c, s, DEEP)
    for k in range(9):
        b = -math.pi / 2 + (k - 4) * .36
        tongue(c, OX + (k - 4) * 4.6, OY + 5 - abs(k - 4) * .8, b, 17 + 7 * ((k * 5 + i) % 3), 5, (k - 4) * 1.6, (BLUE, ICE, WHITE))
    if i == 6:
        c.on &= shards(.5, 17, 3)
    c.ink(INK)
    return c


def fin(c, x, y, a0, a1, long, n=5):
    """A fan of skin between rays, cut in between them."""
    s = Canvas()
    tip = lambda k, share=1.0: (x + math.cos(a0 + (a1 - a0) * k) * long * share * (1 - .32 * k), y + math.sin(a0 + (a1 - a0) * k) * long * share * (1 - .32 * k))
    for share, tone in ((1, FLAME), (.8, ORANGE), (.5, PEACH)):
        pts = [(x, y)]
        for k in range(n):
            pts.append(tip(k / (n - 1), share))
            if k < n - 1:
                pts.append(tip((k + .5) / (n - 1), share * .74))
        s.poly(pts, tone)
    for k in range(n):
        q = tip(k / (n - 1), .95)
        s.poly([(x - 1, y - 1), (q[0], q[1]), (x + 1.4, y + 1.4)], RUST)
    onto(c, s)


def prong(c, points, widths, i, tip=0.62):
    """Water at its root, a cream point at its end."""
    k, u = sweep(points, widths)
    on = np.abs(u) < 1
    s = Canvas()
    s.put(on, BLUE)
    s.put(on & (u < .1), SKY)
    s.put(on & (u < -.5), ICE)
    s.put(on & (u > .55), NAVY)
    flow = (k * 7 - i * .5 + u * .25) % 1
    s.put(on & (flow < .2) & (np.abs(u) < .7), WHITE)
    s.put(on & (flow > .5) & (flow < .64) & (u > -.4), NAVY)
    head = on & (k > tip + .035 * np.cos(u * 6))
    s.put(head, BONE)
    s.put(head & (u < -.12), CREAM)
    s.put(head & (u > .4), SAND)
    s.put(on & (np.abs(k - tip - .035 * np.cos(u * 6)) < .018), INK)
    onto(c, s)


def trident(i):
    c = Canvas()
    cut, flow, white = (-52, 74, 74, 74, 999, 999, 999, 999, 999, 999, 999)[i], i % 3, i == 7
    # Fins: a big pair under the head, a small pair further down.
    for side in (-1, 1):
        lean = lambda a: math.pi - a if side < 0 else a
        fin(c, OX + side * 8, OY - 34, lean(-.62), lean(.72), 84)
        fin(c, OX + side * 8, OY + 46, lean(-.1), lean(1.05), 50, 4)
    # The shaft of three strands, and its butt.
    s = Canvas()
    mid = 1.6 * np.sin(Y * .09 + flow * 2.1)
    u = (X - mid) / (12.5 + 1.6 * np.sin(Y * .13 - flow * 2.1))
    wound(s, (np.abs(u) < 1) & (Y > -50) & (Y < 112), u, Y, 12, flow / 3 * 2 / 3, 46)
    onto(c, s)
    s = Canvas()
    b = (np.abs(X) < 14 * (1 - np.clip((Y - 100) / 30, 0, 1) ** 1.5)) & (Y > 96) & (Y < 130)
    s.put(b, BONE); s.put(b & (X < -2), CREAM); s.put(b & (X > 6), SAND); s.put(b & (Y > 101) & (Y < 104), UMBER)
    onto(c, s)
    # The prongs; the outer ones have a hook that looks outwards.
    for side in (-1, 1):
        line = bend([(OX - OX + side * 4, -38), (side * 58, -34), (side * 74, -76), (side * 47, -146)])
        wide = [10, 11, 12, 12.5, 13, 13, 13, 13, 13, 13, 14.5, 16, 14, 11, 8, 4.4, .6]
        s = Canvas()
        s.poly([(OX + side * 58, OY - 98), (OX + side * 86, OY - 84), (OX + side * 62, OY - 74)], SAND)
        s.poly([(OX + side * 58, OY - 98), (OX + side * 83, OY - 85), (OX + side * 60, OY - 84)], BONE)
        onto(c, s)
        prong(c, line, wide, flow)
    prong(c, [(0, -34 - k * 8.2) for k in range(17)], [11, 11, 11, 11, 11.5, 12, 12, 12, 12.5, 14, 20, 21, 18, 14, 10, 5.4, .6], flow, .56)
    # The hub: a collar of gold round a teal stone.
    for r, tone in ((27, INK), (25, UMBER), (23, SAND), (20, BONE), (15.5, INK), (14, TEAL), (11, AQUA), (6.5, MINT)):
        q = np.abs(X + (r < 12) * 1.5) + np.abs(Y + 40 + (r < 12) * 1.5) * .92
        c.put(q < r, tone)
    c.put((np.abs(X) + np.abs(Y + 40) * .92 < 22) & (np.abs(X) + np.abs(Y + 40) * .92 > 19) & (X + Y + 40 < 0), CREAM)
    c.put(np.hypot(X + 4, Y + 45) < 2.6, WHITE)
    if white:
        bright = c.rgb.max(axis=2)
        edge = c.on & (bright < 40)
        c.put(c.on & ~edge, WHITE)
        c.put(edge, SKY)
        c.put(c.on & (bright >= 40) & (bright < 175), ICE)
    if cut < 900:  # the water it stands in
        c.on &= Y < cut + 3 * np.sin(X * .25 + flow * 2)
        for k in range(13):
            v = (k - 6) / 6
            tongue(c, OX + v * (46 if i else 70), OY + cut + 7 - 7 * v * v, -math.pi / 2 + v * .8, 24 + 11 * ((k * 5 + i) % 3), 7.5, v * 9, (NAVY, SKY, WHITE))
    if i > 7:
        c.on &= shards((i - 7) * .24, 21, 6)
    c.ink(INK if not white else BLUE)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(4)
    r = (54, 86, 92, 101, 110, 118, 124)[i]
    for k in range(30):
        arm = k % 5 == 0
        a = -math.pi / 2 + k / 30 * math.tau + (0 if arm else rng.uniform(-.06, .06))
        start = r * (.2 if i < 2 else .5 + .07 * i)
        long = r * ((1.02 if arm else rng.uniform(.4, .62)) * (1 if i < 2 else .86 - .07 * i))
        x, y = OX + math.cos(a) * start, OY + math.sin(a) * start * .9
        tongue(c, x, y, a, long, (16, 17, 14, 11, 8.5, 6, 4)[i] * (1.1 if arm else .8), 0 if arm else rng.uniform(-14, 14), (NAVY, SKY, WHITE) if arm or k % 2 else (TEAL, AQUA, WHITE))
        if arm and i > 0:  # three points on each arm
            for w, share, tone in ((1, 1, SAND), (.6, .9, CREAM)):
                ex, ey, wide = x + math.cos(a) * long * .62, y + math.sin(a) * long * .62, (9, 13, 12, 10, 8, 6, 4)[i] * w
                nx, ny = -math.sin(a), math.cos(a)
                c.poly([(ex + nx * wide, ey + ny * wide), (ex + math.cos(a) * long * .5 * share, ey + math.sin(a) * long * .5 * share), (ex - nx * wide, ey - ny * wide), (ex + math.cos(a) * 5, ey + math.sin(a) * 5)], tone)
    if i < 2:
        q = np.abs(X) ** 1.6 + np.abs(Y / .9) ** 1.6
        for share, tone in ((.72, SKY), (.6, ICE), (.44, WHITE)):
            c.put(q < (r * share) ** 1.6, tone)
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    long, wide = (24, 30, 18, 12)[i], (5, 5.6, 5, 4)[i]
    t = np.clip((Y + long * .6) / long, 0, 1)
    w = wide * np.where(t < .7, t / .7, np.sqrt(np.clip(1 - ((t - .7) / .3) ** 2, 0, 1)))
    on = (np.abs(X) < w) & (t > 0) & (t < 1)
    c.put(on, BLUE); c.put(on & (X < w * .3), SKY); c.put(on & (X < -w * .1) & (t > .4), WHITE)
    c.ink(DEEP)
    return c


def ripple(i):
    c, r = Canvas(), (8, 15, 21, 26)[i]
    q = np.hypot(X, Y / .42)
    c.put((q < r) & (q > r - (6, 6, 5, 4)[i]), BLUE)
    c.put((q < r - 1.6) & (q > r - (5, 5, 4, 3)[i]), ICE)
    if i < 3:
        for k in (-1, 0, 1):
            tongue(c, OX + k * 4, OY, -math.pi / 2 + k * .6, (17, 14, 8)[i], 3.6, 0, (BLUE, WHITE))
    if i == 3:
        c.on &= np.sin(np.arctan2(Y, X) * 5) > -.3
    c.ink(DEEP)
    return c


def foam(i):
    c, rng = Canvas(), random.Random(i)
    for _ in range(4):
        x, y, r = rng.uniform(-6, 6), rng.uniform(-5, 5), rng.uniform(3, 5.6) * (1 - .15 * i)
        c.put(np.hypot(X - x, Y - y) < r, SKY)
        c.put(np.hypot(X - x + 1, Y - y + 1) < r * .7, WHITE)
    c.ink(NAVY)
    return c


def main():
    clips = {}
    for name, maker, n in (('pool', pool, 9), ('column', column, 7), ('trident', trident, 11), ('burst', burst, 7), ('drop', drop, 4), ('ripple', ripple, 4), ('foam', foam, 4)):
        clips[name] = [(maker, i) for i in range(n)]
    clips['whirl'] = [(pool, i, 1.75) for i in range(9)]
    bake('water-trident', clips)


if __name__ == '__main__':
    main()
