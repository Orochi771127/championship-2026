"""Bakes the whirlpool and the spinning shell of the tide-shell turtle's special (GR09, move 80) into the pixel part pack
`shell-whirlpool`.

    python scripts/vfx/specials/bake_shell_whirlpool.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  pool              the swirl of its shell printed on the floor in gold (3), filled with water (2), a whirlpool that turns
                    (4, a loop), runs off (4); 13
  shell             a shell as big as a house, spinning: comes (2), spins (4, a loop), lit (1), to pieces (5); 12
  far, near         the two halves of a ring of water round the foe: turns (4, a loop), thins (2); 6 each
  spout             the waterspout behind the foe, the pivot is 90 above its foot: shoots up (3), stands (3, a loop), falls (4); 10
  burst             the blow: crests of water that all lean one way, hollow (7)
  scute, drop       pieces of shell and water (4 and 4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, rgb, tongue

INK, NIGHT, NAVY, BLUE, AZURE, SKY, ICE, WHITE = rgb('0a1226', '16224c', '1f3a8c', '2562d0', '3f97f6', '78d4ff', 'c8f2ff', 'ffffff')
RUST, OCHRE, GOLD, SAND, CREAM = rgb('7a4416', 'c07c2a', 'f0b24a', 'ffdf96', 'f4ece6')


def swirl(d, a, turn, arms=3, tight=2.3):
    """-1 to 1: the arms of the emblem on its shell."""
    return np.sin(arms * (a - turn) + tight * 3 * np.log(np.maximum(d, 0.03)))


def pool(i):
    c = Canvas()
    flat, r = 0.4, (70, 112, 140, 146, 150, 150, 150, 150, 150, 148, 140, 126, 108)[i]
    turn = (0, 0.3, 0.6, 0.9, 1.2)[i] if i < 5 else (i - 5) * math.tau / 12 + 1.5
    a, d = np.arctan2((YY - OY) / flat, XX - OX), np.hypot(XX - OX, (YY - OY) / flat) / r
    wave = swirl(d, a, turn)
    if i < 3:  # the emblem alone
        ring = (np.abs(d - 0.93) < 0.06) | ((d < 0.8) & (wave > 0.1) & (d > 0.06))
        c.put(ring, GOLD)
        c.put(ring & (swirl(d, a, turn + 0.07) > 0.6) & (d < 0.8) | (np.abs(d - 0.95) < 0.02), SAND)
        c.ink(RUST)
        c.ink(INK)
        return c
    rim = 1 + 0.035 * np.sin(a * 9 - turn * 3) + 0.02 * np.sin(a * 15 + turn * 3)
    on = d < rim
    c.put(on, BLUE)
    c.put(on & (d < 0.8), NAVY if i > 3 else BLUE)
    c.put(on & (d < 0.34), NIGHT)
    c.put(on & (wave > -0.1) & (d > 0.1), BLUE)
    c.put(on & (wave > 0.3) & (d > 0.14), AZURE)
    c.put(on & (wave > 0.62) & (d > 0.2), SKY)
    c.put(on & (wave > 0.88) & (d > 0.28), WHITE)
    c.put(on & (wave < -0.86) & (d > 0.4), NAVY)
    c.put(on & (d > rim - 0.1), AZURE)
    c.put(on & (d > rim - 0.065) & (np.sin(a * 6 - turn * 3) > -0.5), ICE)
    c.put(on & (d > rim - 0.04) & (np.sin(a * 6 - turn * 3) > 0), WHITE)
    c.put((d < 0.09), INK)
    if i == 3:
        c.put(on & (np.abs(d - 0.93) < 0.05), GOLD)
    if i > 8:  # it runs off along its arms
        k = i - 8
        c.on &= (wave > -1 + k * 0.42) & ((d > 0.1 * k) | (wave > 0.5))
    c.ink(INK)
    return c


SA, SB, TILT, FOOT = 100, 66, math.radians(24), OY + 90


def shell(i):
    c = Canvas()
    size = (0.5, 0.82, 1, 1, 1, 1, 1.04, 1.02, 1.04, 1.06, 1.08, 1.1)[i]
    turn, lit = i * math.tau / 12, i == 6
    x, y = (XX - OX) / size, (OY - YY) / size
    # A squashed ball seen from a little above: where does the look of each pixel meet it?
    oy, oz, dy, dz = y * math.cos(TILT), y * math.sin(TILT) * -1, -math.sin(TILT), -math.cos(TILT)
    A = (dy / SB) ** 2 + (dz / SA) ** 2
    B = 2 * (oy * dy / SB ** 2 + oz * dz / SA ** 2)
    C = (x / SA) ** 2 + (oy / SB) ** 2 + (oz / SA) ** 2 - 1
    root = B * B - 4 * A * C
    on = root > 0
    t = (-B - np.sqrt(np.maximum(root, 0))) / (2 * A)
    py, pz = (oy + t * dy) / SB, (oz + t * dz) / SA
    px = x / SA
    lat, lon = np.degrees(np.arctan2(py, np.hypot(px, pz))), np.degrees(np.arctan2(px, pz)) - math.degrees(turn)
    light = -0.5 * px + 0.68 * py + 0.5 * pz
    tones = (NAVY, BLUE, AZURE, SKY) if not lit else (AZURE, SKY, ICE, WHITE)
    c.put(on, NIGHT)
    for level, tone in ((-0.2, tones[0]), (0.3, tones[1]), (0.66, tones[2]), (0.92, tones[3])):
        c.put(on & (light > level), tone)
    # Plates: a cap, a row of six, a row of twelve small ones; gold ridges between.
    saw = np.abs((lon / 60) % 1 - 0.5) * 2
    top, low = 60 - 8 * saw, 9 + 8 * saw
    row = (lat < top) & (lat > low)
    edge = np.abs((lon / 60 + 0.5) % 1 - 0.5) * 60 * np.cos(np.radians(lat))
    ridge = (np.abs(lat - top) < 3.6) | (np.abs(lat - low) < 3.6) | row & (edge < 3.4)
    small = (lat < low) & (lat > -14) & (np.abs((lon / 30) % 1 - 0.5) * 30 > 13)
    shade = lambda m: (c.put(on & m, OCHRE), c.put(on & m & (light > 0.2), GOLD), c.put(on & m & (light > 0.72), SAND))
    inner = row & (edge > 8) & (lat < top - 8) & (lat > low + 8)
    c.put(on & inner & (light > 0.05), tones[1] if not lit else ICE)
    c.put(on & inner & (light > 0.5), tones[2] if not lit else WHITE)
    shade(ridge | small)
    shade((lat < -12) & (lat > -24))  # the rim
    c.put(on & (lat < -24), CREAM)
    c.put(on & (lat < -24) & (light < -0.25), RUST)
    for k in range(3):  # its emblem on every second plate
        a0, l0 = math.radians(k * 120 + 30) + turn, math.radians(34)
        n = (math.sin(a0) * math.cos(l0), math.sin(l0), math.cos(a0) * math.cos(l0))
        dot = px * n[0] + py * n[1] + pz * n[2]
        east = px * math.cos(a0) - pz * math.sin(a0)
        north = py * math.cos(l0) - (px * math.sin(a0) + pz * math.cos(a0)) * math.sin(l0)
        r = np.where(dot > 0.3, np.hypot(east, north) / 0.44, 9)
        spin = swirl(r, np.arctan2(-north, east), 0.4, 3, 1.5)
        shade(r < 1)
        c.put(on & (r < 0.8), BLUE if not lit else SKY)
        c.put(on & (r < 0.8) & (spin > 0.1), ICE)
        c.put(on & (r < 0.8) & (spin > 0.5), WHITE)
    if 1 < i < 7:  # spray that its rim throws off
        for k in range(3):
            a0 = turn * 1 + k * math.tau / 3
            for n in range(9):
                b = a0 + n * 0.1
                near_line(c, OX + math.cos(b) * 109, OY + 16 + math.sin(b) * 47, OX + math.cos(b + 0.1) * 110, OY + 16 + math.sin(b + 0.1) * 48, 0.6 + 0.36 * n, WHITE if n > 4 else SKY)
    if i > 6:
        c.on &= shards((i - 6) * 0.18, 27, 6)
    c.ink(INK)
    return c


def ring(back, i):
    """Half a ring of water: a rope that swells and thins, foam along its upper edge."""
    c = Canvas()
    turn, thin = i * math.tau / 12, (1, 1, 1, 1, 0.66, 0.34)[i]
    pts = []
    for k in range(49):
        a = math.pi * (k / 48) + (math.pi if back else 0)
        w = (6.2 + 3.6 * math.sin(3 * (a - turn))) * thin * (0.8 + 0.3 * math.sin(a) * (1 if not back else 0.6))
        pts.append((OX + math.cos(a) * 104, OY + math.sin(a) * 30 - 5 * math.sin(3 * (a - turn) + 0.7), max(w, 0)))
    for off, share, tone in ((0, 1, NAVY), (-0.8, 0.8, BLUE), (-1.8, 0.58, AZURE), (-2.8, 0.36, SKY), (-3.8, 0.17, WHITE)):
        for (x0, y0, r0), (x1, y1, r1) in zip(pts, pts[1:]):
            r = (r0 + r1) / 2 * share
            if r > 0.5 and (i < 4 or r0 > 3.2 * thin):
                near_line(c, x0, y0 + off * thin, x1, y1 + off * thin, r, tone)
    c.ink(INK)
    return c


def spout(i):
    c = Canvas()
    tall = (74, 148, 204, 208, 206, 208, 200, 172, 126, 70)[i]
    fat = (1.25, 1.1, 1.06, 1, 1, 1, 0.9, 0.7, 0.5, 0.3)[i]
    turn = i * math.tau / 3
    h = (FOOT + 6 - YY) / tall
    half = (64 + 16 * (1 - np.clip(h, 0, 1)) ** 6 + 34 * np.clip(h, 0, 1) ** 1.7) * fat
    bend = 7 * np.sin(h * 5 + turn)
    s = (XX - OX - bend) / half
    a = np.arcsin(np.clip(s, -1, 1))
    phase = h * tall / 9.6 + a * 1.5 + turn
    rough = 1 + 0.1 * np.sin(h * tall / 9.6 + np.sign(s) * 2.3 + turn)
    on = (h > 0) & (h < 1 - 0.05 * np.sin(a * 5 + turn)) & (np.abs(s) < rough)
    wave = np.sin(phase)
    c.put(on, BLUE)
    c.put(on & (s > 0.5), NAVY)
    c.put(on & (wave > -0.1), AZURE)
    c.put(on & (wave > -0.1) & (s > 0.55), BLUE)
    c.put(on & (wave > 0.4) & (s < 0.72), SKY)
    c.put(on & (wave > 0.76) & (s < 0.45), ICE)
    c.put(on & (wave > 0.92) & (s < 0.6), WHITE)
    c.put(on & (wave < -0.8), NAVY)
    c.put(on & (np.abs(np.sin(phase * 0.5 + h * 9 + turn * 0.5)) < 0.09) & (np.abs(s) < 0.8), ICE)  # threads of foam that cross the bands
    if i > 5:
        c.on &= wave > -1.02 + (i - 5) * 0.4
    rng = random.Random(4)
    for k in range(13):  # spray at its head and its foot
        u = (k / 12 - 0.5) * 2
        if i < 7:
            tongue(c, OX + bend[int(max(2, FOOT + 6 - tall)), 0] + u * 96 * fat, FOOT + 12 - tall + 6 * u * u, -math.pi / 2 + u * 1.5, rng.uniform(20, 46), 10, 16 * u, (BLUE, SKY, WHITE))
        tongue(c, OX + u * 86 * fat, FOOT + 8 - 5 * abs(u), -math.pi / 2 + u * 1.2, rng.uniform(22, 36) * (1 if i < 7 else 0.6), 9, 8 * u, (NAVY, AZURE, ICE))
    c.ink(INK)
    return c


def burst(i):
    """A wheel of crests that all lean the way the water turns."""
    c, rng = Canvas(), random.Random(8)
    hole, rim, high = (0, 24, 54, 66, 80, 94, 106)[i], (42, 60, 74, 84, 94, 104, 112)[i], (30, 56, 76, 80, 74, 60, 42)[i]
    a, d = np.arctan2((YY - OY) / 0.9, XX - OX) - i * 0.13, np.hypot(XX - OX, (YY - OY) / 0.9)
    crest, shade, body = np.zeros_like(d), np.zeros_like(d, bool), np.zeros_like(d)
    for k in range(12):
        b, h, w = k / 12 * math.tau, rng.uniform(0.66, 1), 0.36
        off = (a - b - 1.15 * np.clip((d - rim) / 90, -0.4, 1) + math.pi) % math.tau - math.pi
        q = np.clip(1 - np.abs(off) / w, 0, 1)
        peak = h * q ** 0.9
        shade = np.where(peak > crest, off < -w * 0.1, shade)
        crest, body = np.maximum(crest, peak), np.maximum(body, q)
    top, ragged = rim + high * crest, hole + 4 * np.sin(a * 7 + i)
    on = (d < top) & (d > ragged)
    if i > 3:
        on &= body > (i - 3) * 0.2
    f = (d - ragged) / np.maximum(top - ragged, 1)
    c.put(on, AZURE)
    c.put(on & ((f < 0.28) | shade), BLUE)
    c.put(on & shade & (f < 0.4), NAVY)
    c.put(on & ~shade & (f > 0.45), SKY)
    c.put(on & (top - d < 12 - 1.3 * i) & ~shade, WHITE)
    c.put(on & (np.abs(f - 0.5 - 0.06 * np.sin(a * 12)) < 0.035) & ~shade, ICE)
    c.ink(INK)
    return c


def scute(i):
    c, t, w = Canvas(), i * 0.8 + 0.3, (1, 0.7, 0.34, 0.72)[i]
    for r, tone in ((14, OCHRE), (12.4, GOLD), (9, BLUE), (5.4, AZURE)):
        c.poly([(OX + math.cos(t + k * math.pi / 3) * r * w, OY + math.sin(t + k * math.pi / 3) * r) for k in range(6)], tone)
    c.poly([(OX - 5 * w, OY - 5), (OX + 2 * w, OY - 6), (OX - 3 * w, OY)], ICE)
    c.ink(INK)
    return c


def drop(i):
    c = Canvas()
    tongue(c, OX, OY + 8, -math.pi / 2, (20, 17, 13, 9)[i], (6, 5, 4, 2.8)[i], (2, -2, 2, 0)[i], (BLUE, SKY, WHITE))
    c.ink(INK)
    return c


def main():
    counts = {'pool': (pool, 13), 'shell': (shell, 12), 'spout': (spout, 10), 'burst': (burst, 7), 'scute': (scute, 4), 'drop': (drop, 4)}
    bake('shell-whirlpool', {**{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}, 'far': [(ring, True, i) for i in range(6)], 'near': [(ring, False, i) for i in range(6)]})


if __name__ == '__main__':
    main()
