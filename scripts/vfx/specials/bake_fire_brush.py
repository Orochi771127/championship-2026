"""Bakes the brush of blue fire of the swift-shadow lynx king's special (MA60, move 270) into the pixel part pack `fire-brush`.

    python scripts/vfx/specials/bake_fire_brush.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool              burning blue ink on the floor: wells up (2), burns (2), sinks (2); 6
  brush             a giant brush whose hair is its master's tail; the pivot is 90 above its tip, the picture says where on the round it
                    paints (12, by 30 degrees from the right, clockwise)
  brushed           the same brush, upright, goes to pieces (3)
  stroke            one great stroke round the place behind the foe: is painted (6), wet (2), the fire runs along it (3), it
                    burns like a lion's mane and two eyes open in it (2), flies apart (4); 17
  burst             the blow: blue fire torn open, drops of ink, hollow (6)
  flame, drop       what flies (5 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, clamp, ease, near_line, rgb, tongue

INK, NIGHT, INDIGO, NAVY, IRIS = rgb('0e0e20', '1c1c38', '2a2c54', '3e4280', '6468ac')
DEEP, ROYAL, BLUE, CYAN, ICE, WHITE = rgb('142c80', '2050cc', '2c8cf4', '28dcfa', 'aaf6ff', 'ffffff')
TAN, SAND, CREAM, MILK = rgb('8c705c', 'cca888', 'f2dfc0', 'fffaec')
GOLD, SUN = rgb('d89a34', 'ffd978')
FUR, LACQUER, IVORY = (NIGHT, INDIGO, INDIGO, NAVY, IRIS), (NIGHT, NIGHT, INDIGO, NAVY, IRIS), (TAN, SAND, CREAM, MILK, WHITE)
FIRE, COLD = (ROYAL, CYAN, WHITE), (DEEP, BLUE, CYAN)
START, ROUND = math.radians(-128), math.radians(332)  # where the stroke begins, how far it goes (clockwise)
TIP = OY + 90  # where the tip of the brush is


def brush(i, gone=0.0, ring=True):
    c = Canvas()
    at = i / 12 * math.tau
    way = at + math.pi / 2 if ring else -math.pi / 2  # where it moves
    grip = -math.pi / 2 + .5 * math.cos(at) if ring else -math.pi / 2 + .12
    # The line of it: at the tip it lies along its way, then it bends up into the handle.
    pts, x, y = [], float(OX), float(TIP)
    lean = math.atan2(math.sin(way) * .62 + math.sin(grip), math.cos(way) * .62 + math.cos(grip))
    n = 212
    for s in range(n):
        pts.append((x, y))
        t = clamp(s / 84)
        t = t * t * (3 - 2 * t)
        vx, vy = math.cos(lean) * (1 - t) + math.cos(grip) * t, math.sin(lean) * (1 - t) + math.sin(grip) * t
        q = math.hypot(vx, vy) or 1
        x, y = x + vx / q, y + vy / q
    near, along, off = np.full(XX.shape, 1e9), np.zeros(XX.shape), np.zeros(XX.shape)
    for s in range(0, n, 2):
        (px, py), (qx, qy) = pts[s], pts[min(n - 1, s + 1)] if s < n - 1 else (2 * pts[s][0] - pts[s - 1][0], 2 * pts[s][1] - pts[s - 1][1])
        d = np.hypot(XX - px, YY - py)
        closer = d < near
        side = (qx - px) * (YY - py) - (qy - py) * (XX - px)  # more than 0: to its right
        along, off = np.where(closer, s + (qx - px) * (XX - px) + (qy - py) * (YY - py), along), np.where(closer, side, off)
        near = np.where(closer, d, near)
    s, d = along, off
    hair = 39 * np.clip(np.sin(np.clip(s / 104, 0, 1) ** .9 * 2.56), 0, 1) ** 1.05
    jag = 3.2 * np.abs(((s * .085 + np.sign(d) * .2) % 1) - .5) * 2
    lit = -d if math.sin(grip) < 0 else d
    # The handle with its rings, its end a loop with a tuft like the one of an ear.
    half = np.where(s < 116, 14, np.where(s < 122, 11, 8.6 - (s - 122) * .018))
    m = (near < 40) & (s > 90) & (s < 203) & (np.abs(d) < half)
    tone = np.digitize(-d / half, (-.6, -.1, .34, .7))
    c.put(m, INDIGO)
    c.rgb[m] = np.array(LACQUER)[tone][m]
    band = m & (s < 118)
    c.rgb[band] = np.array(IVORY)[tone][band]
    c.put(band & ((np.abs(s - 97) < 1.6) | (np.abs(s - 115) < 1.4)), TAN)
    for k in (136, 142, 180):
        c.put(m & (np.abs(s - k) < 1.9), CYAN)
        c.put(m & (np.abs(s - k) < 1.9) & (-d / half > .1), ICE)
    c.put(m & (s > 195), GOLD)
    c.put(m & (s > 195) & (-d / half > .1), SUN)
    c.ink(INK)
    # A jewel in the ferrule.
    gx, gy = pts[106]
    for r, tone_ in ((11, INK), (9, WHITE), (6.6, BLUE), (4.4, CYAN)):
        c.put(np.abs(XX - gx) * 1.25 + np.abs(YY - gy) < r, tone_)
    c.put(np.abs(XX - gx + 1.4) + np.abs(YY - gy + 1.8) < 1.8, WHITE)
    # The hair: navy fur in tufts, lightning marks of cyan, and it is soaked with fire up to a ragged line.
    h = (s > -2) & (s < 98) & (np.abs(d) < hair + jag - 2) & (near < 46)
    c.put(h, NIGHT)
    tone = np.digitize(-d / np.maximum(hair, 1) + .16 * np.sin(d * .9 + s * .06), (-.55, -.12, .3, .66))
    c.rgb[h] = np.array(FUR)[tone][h]
    strand = np.sin(d * 1.15 + 5 * np.sin(s * .04)) > .84
    c.put(h & strand & (tone > 0), NIGHT)
    zig = np.abs(d + 9 - 9 * (np.abs(((s * .055) % 1) - .5) * 4 - 1)) < 4.6 * np.clip((s - 40) / 20, 0, 1) * np.clip((94 - s) / 16, 0, 1)
    c.put(h & zig, CYAN)
    c.put(h & zig & (np.abs(d + 7 - 9 * (np.abs(((s * .055) % 1) - .5) * 4 - 1)) < 1.6), ICE)
    wet = 46 + 11 * (np.abs(((d * .09) % 1) - .5) * 2) + 4 * np.sin(d * .7 + i)
    for lim, tone_ in ((0, DEEP), (3, ROYAL), (9, BLUE), (19, CYAN), (33, ICE)):
        c.put(h & (s < wet - lim) & (np.abs(d) < hair - lim * .12), tone_)
    c.put(h & (s < 26) & (np.abs(d + 2) < hair * .4), WHITE)
    c.ink(INK)
    # Loop and tuft at its end.
    ex, ey = pts[n - 1]
    e = Canvas()
    for k in range(5):
        tongue(e, ex, ey + 2, grip + (k - 2) * .42, (27, 34, 40, 34, 27)[k], 7, 7 * (1 if k > 2 else -1), (ROYAL, CYAN, ICE))
    e.ink(INK)
    show = e.on & ~c.on
    c.put(show, INK)
    c.rgb[show] = e.rgb[show]
    # Small fires on the wet hair.
    e, rng = Canvas(), random.Random(i * 7 + 2)
    for k in range(6):
        px, py = pts[int(rng.uniform(4, 40))]
        side = 1 if k % 2 else -1
        tongue(e, px + side * rng.uniform(8, 24), py - rng.uniform(0, 8), -math.pi / 2 - .5 * math.cos(way) + rng.uniform(-.4, .4), rng.uniform(20, 38), 8, rng.uniform(-9, 9), FIRE)
    e.ink(DEEP)
    e.ink(INK)
    show = e.on & ~c.on
    c.put(show, INK)
    c.rgb[show] = e.rgb[show]
    if gone:
        c.on &= shards(gone, 24, 7)
    c.ink(INK)
    return c


def brushed(i):
    return brush(9, (i + 1) * .26, False)


def line(u):
    """The way of the stroke: its angle, and its distance from the middle there."""
    return START + ROUND * u, 97 + 7 * np.sin(u * 6.6 + .8) - 13 * u


def thick(u):
    return 27 * np.clip(u * 26 + .25, 0, 1) ** .6 * (1 - .3 * np.sin(np.clip(u, 0, 1) * math.pi) ** 2) * np.clip((1.02 - u) * 5, 0, 1) ** .4


#         painted up to, burning up to, how the mane stands, eyes, flown apart
STROKE = ((.13, 0, 0, 0, 0), (.33, 0, 0, 0, 0), (.56, 0, 0, 0, 0), (.77, 0, 0, 0, 0), (.93, 0, 0, 0, 0), (1.02, 0, 0, 0, 0), (1.02, 0, 0, 0, 0), (1.02, 0, 0, 0, 0),
          (1.02, .34, .6, 0, 0), (1.02, .72, .8, 1, 0), (1.02, 1.02, 1, 2, 0), (1.02, 1.02, 1.16, 2, 0), (1.02, 1.02, 1.1, 2, 0), (1.02, 1.02, 1.12, 2, .2), (1.02, 1.02, 1.0, 0, .45), (1.02, 1.02, .8, 0, .68), (1.02, 1.02, .5, 0, .86))


def mane(c, i, upto, tall, apart):
    rng, n = random.Random(4), 30
    for k in range(n):
        u = (k + .5) / n
        b, r = line(u)
        jump, wag = rng.uniform(.62, 1), rng.uniform(-.2, .2)
        if u > upto:
            continue
        fresh = clamp((upto - u) * 6 + .3) if upto < 1 else 1
        long = (88 if k % 3 == 0 else 58) * jump * tall * fresh * (1.12 if math.sin(b) < 0 else .92)
        a = b + .42 + .16 * math.sin(i * 2.1 + k) + wag
        q = r + 6 + apart * 46
        tongue(c, OX + math.cos(b) * q, OY + math.sin(b) * q * .94, a, long, (17 if k % 3 == 0 else 13) * (1 - .62 * apart), long * .3, (ROYAL, BLUE, CYAN) if k % 3 == 1 else (DEEP, CYAN, WHITE) if k % 3 else (ROYAL, CYAN, WHITE))


def stroke(i):
    upto, burns, tall, eyes, apart = STROKE[i]
    c = Canvas()
    if burns:
        mane(c, i, burns, tall, apart)
        c.ink(DEEP)
        c.ink(INK)
    x, y = XX - OX, (YY - OY) / .94
    r, a = np.hypot(x, y), np.arctan2(y, x)
    s = Canvas()
    rng = np.random.default_rng(12)
    ends = np.clip(1.02 - rng.random(80) ** 2.2 * .34, 0, 1.02)  # where each hair of the brush runs dry
    gap0, gap1 = rng.random(80) * .9 + .3, rng.random(80) * .16
    for turn in (0, 1):
        u = (((a - START) % math.tau) + turn * math.tau) / ROUND
        b, mid = line(u)
        d, w = r - mid, thick(u)
        rough = 1.6 * np.sin(a * 23 + 1) + 1.2 * np.sin(a * 47)
        hair = np.clip(((d + 34) / 2.1).astype(int), 0, 79)
        dry = (u > ends[hair]) | (u > gap0[hair]) & (u < gap0[hair] + gap1[hair]) & (np.abs(d) < w * .92)
        m = (u >= 0) & (u < upto) & (np.abs(d) < w + rough * .7) & ~dry
        # The end of what is painted is ragged as long as the brush is on it.
        m &= u < upto - .02 * np.abs(np.sin(d * .55)) * (upto < 1)
        s.put(m, ROYAL)
        s.put(m & (np.abs(d) < w - 2.6), BLUE)
        k = np.sin(hair * 2.4) + np.sin(hair * 1.1 + u * 9)
        s.put(m & (np.abs(d) < w - 2.6) & (k > .7), CYAN)
        s.put(m & (d > w - 9) & (d < w - 4) & (k > -1), DEEP)
        s.put(m & (np.abs(d + w * .34) < 2.3 + np.sin(a * 5)) & (np.sin(a * 3 + i * .9) > -.35), ICE)
        s.put(m & (np.abs(d + w * .34) < 1.1) & (np.sin(a * 3 + i * .9) > .1), WHITE)
        s.put(m & (u > upto - .07) & (upto < 1), CYAN)
        if burns:  # where it burns it glows
            f = m & (u < burns)
            s.put(f, CYAN)
            s.put(f & (np.abs(d) < w * .74), ICE)
            s.put(f & (np.abs(d) < w * .42), WHITE)
    spl = random.Random(3)
    for k in range(20):  # drops that the brush threw off
        u = (.02 + .1 * spl.random()) if k < 7 else spl.random()
        b, mid = line(u)
        q, z = mid + spl.choice((-1, 1)) * spl.uniform(31, 44), spl.uniform(1.6, 4.6)
        if u < upto - .04 and u > burns:
            px, py = OX + math.cos(b) * q, OY + math.sin(b) * q * .94
            s.dot(px, py, z + 1, lambda X, Y: np.hypot(X - px, Y - py) < z, BLUE if k % 3 else CYAN)
    if apart:
        s.on &= shards(.3 + apart * .8, 26, 4)
    s.ink(INK)
    c.put(s.on, INK)
    c.rgb[s.on] = s.rgb[s.on]
    if eyes:  # two eyes that open in it, over the head of the foe
        o = .45 if eyes == 1 else 1
        for g in (-1, 1):
            px, py = XX - OX - g * 33, YY - OY + 60
            e1, e2 = g * px * .93 - py * .36, g * px * .36 + py * .93
            q = np.clip(1 - np.abs(e1 / 25) ** 1.6, 0, 1)
            c.put((np.abs(e2) < 13 * q * o + 2) & (np.abs(e1) < 27), INK)
            c.put((np.abs(e2) < 10.5 * q * o) & (np.abs(e1) < 24), BLUE)
            c.put((np.abs(e2) < 8.5 * q * o) & (np.abs(e1) < 21), CYAN)
            c.put((np.abs(e2) < 5 * q * o) & (np.abs(e1) < 15), WHITE)
            c.put((np.abs(e1 + 2) < 2.6) & (np.abs(e2) < 9 * q * o), INK)
            c.put((np.abs(e2 + 17 - e1 * .1) < 3.4 * np.clip(1 - np.abs((e1 - 3) / 30) ** 2, 0, 1)) & (np.abs(e1 - 3) < 30), ROYAL if i % 2 else BLUE)  # its brow
    c.ink(INK)
    return c


def pool(i):
    c = Canvas()
    grow, high, gone = (.5, .86, 1, 1, .9, .7)[i], (.5, .9, 1, .92, .6, .2)[i], (0, 0, 0, 0, .2, .55)[i]
    x, y = XX - OX, (YY - OY) / .42
    a, r = np.arctan2(y, x), np.hypot(x, y)
    edge = 58 * grow * (1 + .1 * np.sin(a * 5 + 1) + .06 * np.sin(a * 9 + 2))
    e, rng = Canvas(), random.Random(i + 3)
    for k in range(11):
        v = (k / 10 - .5) * 2
        tongue(e, OX + v * 54 * grow, OY - 12 * grow * math.sqrt(max(0, 1 - v * v)) + 2, -math.pi / 2 + v * .3 + rng.uniform(-.2, .2), rng.uniform(26, 52) * high * (1.15 - .4 * abs(v)), 10, rng.uniform(-10, 10), FIRE if k % 3 else COLD)
    e.ink(DEEP)
    c.put(e.on, INK)
    c.rgb[e.on] = e.rgb[e.on]
    for share, tone in ((1, DEEP), (.93, ROYAL), (.78, BLUE)):
        c.put(r < edge * share, tone)
    swirl = np.sin(r * .22 - a * 2 + i * 1.5)
    c.put((r < edge * .8) & (swirl > .55), CYAN)
    c.put((r < edge * .8) & (swirl > .9), ICE)
    for k in range(5):  # low flames on its near edge
        v = (k - 2) / 2.3
        tongue(c, OX + v * 50 * grow, OY + 22 * grow * math.sqrt(1 - v * v) + 2, -math.pi / 2 + .2 * v, 17 * high, 6, 5 * (-1) ** k, FIRE)
    if gone:
        c.on &= shards(gone, 16, 3)
    c.ink(INK)
    return c


def drip(c, x, y, a, long, r, tones=(ROYAL, CYAN, WHITE)):
    """A drop of ink with its tail behind it."""
    for w, tone in ((1, tones[0]), (.66, tones[1]), (.28, tones[2])):
        for k in range(10):
            q = k / 9
            near_line(c, x - math.cos(a) * long * q, y - math.sin(a) * long * q, x - math.cos(a) * long * q, y - math.sin(a) * long * q, max(.5, r * w * (1 - q) ** .8), tone)


def burst(i):
    c, rng = Canvas(), random.Random(7)
    r = (52, 88, 104, 115, 123, 128)[i]
    for k in range(13):
        a = k / 13 * math.tau + rng.uniform(-.12, .12)
        far = (.96 if k % 3 == 1 else .52) * rng.uniform(.85, 1.15)
        r0 = r * (.16 if i < 2 else .52 + .07 * i)
        tongue(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .87, a - .4, r * far * (1 if i < 3 else .8 if i < 5 else .5), (20, 22, 17, 12, 8, 4.4)[i] * (1.15 if k % 3 == 1 else .8), r * (.46 if k % 3 == 1 else .24), (ROYAL, CYAN, WHITE) if k % 2 else (DEEP, BLUE, ICE))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .87)
        jag = .74 + .26 * np.abs((a / math.tau * 9 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.8, BLUE), (.66, CYAN), (.46, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(DEEP)
    if i:
        for k in range(12):
            a = (k + .5) / 12 * math.tau + rng.uniform(-.14, .14)
            q = r * rng.uniform(.95, 1.28)
            drip(c, OX + math.cos(a) * q, OY + math.sin(a) * q * .87, a, 22, (0, 7, 7, 6, 5, 3.6)[i], (DEEP, BLUE, ICE))
    c.ink(INK)
    return c


def flame(i):
    c = Canvas()
    r = (15, 18, 17, 13, 8)[i]
    for k, (dx, long, curl) in enumerate(((-6, 1.3, -6), (6, 1.5, 7), (0, 2.1, -4 if i % 2 else 4))):
        tongue(c, OX + dx * r / 17, OY + r * .7, -math.pi / 2 + dx * .03, r * long, r * .52, curl * r / 17, (ROYAL, CYAN, WHITE) if i < 3 else (DEEP, BLUE, CYAN))
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    a = (-.9, -.2, .6, 1.3)[i]
    drip(c, OX + math.cos(a) * 7, OY + math.sin(a) * 7, a, 19, 6)
    c.ink(INK)
    return c


def main():
    counts = {'pool': (pool, 6), 'brush': (brush, 12), 'brushed': (brushed, 3), 'stroke': (stroke, 17), 'burst': (burst, 6), 'flame': (flame, 5), 'drop': (drop, 4)}
    bake('fire-brush', {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()})


if __name__ == '__main__':
    main()
