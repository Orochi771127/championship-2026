"""Bakes the bell of the holy-bell dog's special (GR33, move 122) into the pixel part pack `holy-bell`.

    python scripts/vfx/specials/bake_holy_bell.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  bell              a golden bell as big as a house with navy bands and stars, a window cut into its front, the clapper hangs in
                    there; the pivot is 90 above its lip: swings (5), struck and white (2), rings (2), to pieces (6); 15
  seal              a halo with a star lying on the floor: is drawn (3), shines (2), goes (2)
  halo-b, halo-f    the back and the front half of a ring of sound, shaped like the halo of its master: gets wider (7 each)
  burst             the blow: points of light, hollow (7)
  chime, star, plume    small bells, lights, feathers (4 each)
"""
import math

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, near_line, ray, rgb, tongue

INK, UMBER, BRONZE, AMBER, GOLD, SUN, WHITE = rgb('1a1420', '7a4a1c', 'b87a26', 'e6a838', 'ffcf5a', 'ffeca2', 'fffdf2')
NIGHT, NAVY, BLUE, SKY = rgb('141b46', '22348c', '3a5bd0', '8db4ff')
SNOW, SHADE = rgb('fff6ee', 'c9c4dc')
FLOOR, HANG = OY + 90, OY - 104  # its lip, and what it swings round
SWING = (-9, -4.5, 0, 4.5, 9, 9, 7, 4, -3, 0, 0, 0, 0, 0, 0)


def star(c, x, y, r, tones, thin=0.3, squash=1.0):
    """A star with four points, as on its cape."""
    for share, tone in tones:
        q = r * share
        c.dot(x, y, r + 1, lambda X, Y: (lambda a, b: (a / q + b / (q * thin) < 1) | (b / q + a / (q * thin) < 1) | (a + b < q * 0.5))(np.abs(X - x) / squash, np.abs(Y - y)), tone)


def bell(i):
    c = Canvas()
    a, hot = math.radians(SWING[i]), i in (5, 6)
    # Its own upright measures: x across, h above the lip.
    dx, dy = XX - OX, YY - HANG
    x, h = dx * math.cos(a) + dy * math.sin(a), 194 - (-dx * math.sin(a) + dy * math.cos(a))
    at = lambda px, ph: (OX + px * math.cos(a) - (194 - ph) * math.sin(a), HANG + px * math.sin(a) + (194 - ph) * math.cos(a))
    q = np.clip(h / 178, 0, 1)
    half = 66 + 48 * np.exp(-q * 6.4) - 4 * q
    half = np.where(q > 0.72, half * np.sqrt(np.clip(1 - np.clip((q - 0.72) / 0.285, 0, 1) ** 2.3, 0, 1)), half)
    half = np.where(h < 7, 112 - 0.08 * (7 - h) ** 2, half)
    u = np.clip(x / np.maximum(half, 1), -1, 1)
    round_ = np.sqrt(1 - u * u)
    v = h + 13 * round_  # bands hang lower in the middle: it is round
    body = (np.abs(x) < half) & (h < 178) & (v > 3)
    # The bow behind its crown, navy with a gold hem.
    for s in (-1, 1):
        for grow, tone in ((4, INK), (0, AMBER), (-3.4, NAVY)):
            pts = [(0, 186), (s * 30, 216), (s * 52, 214), (s * 56, 190), (s * 44, 176)]
            mx, my = s * 34, 196
            c.poly([at(mx + (px - mx) * (1 + grow / 26), my + (py - my) * (1 + grow / 20)) for px, py in pts], tone)
        c.poly([at(*p) for p in ((s * 8, 189), (s * 34, 210), (s * 47, 208), (s * 30, 198))], BLUE)
        for grow, tone in ((4, INK), (0, AMBER), (-3, NAVY)):
            pts = [(s * 10, 186), (s * 50, 168), (s * 78, 176), (s * 88, 156), (s * 62, 154), (s * 28, 172)]
            mx, my = s * 54, 167
            c.poly([at(mx + (px - mx) * (1 + grow / 36), my + (py - my) * (1 + grow / 12)) for px, py in pts], tone)
    # The body: gold, light from the upper left, a glow of the floor along its right side.
    light = 0.52 - 0.62 * u - 0.32 * np.abs(u + 0.42) + 0.22 * (q - 0.4) + 0.3 * (u > 0.9)
    gold = ((-9, UMBER), (-0.12, BRONZE), (0.1, AMBER), (0.34, GOLD), (0.6, SUN)) if not hot else ((-9, AMBER), (-0.1, GOLD), (0.1, SUN), (0.32, WHITE))
    for lo, tone in gold:
        c.put(body & (light > lo), tone)
    c.put(body & (np.abs(u + 0.52) < 0.045) & (v > 40) & (v < 152), WHITE)
    # Bands: raised hems of gold with navy between and stars that go round it.
    turn = np.arcsin(u)
    for low, high, count, r in ((23, 47, 11, 8), (138, 160, 9, 7.6)):
        c.put(body & (v > low - 7) & (v < high + 7), INK if not hot else AMBER)
        c.put(body & (v > low - 5.4) & (v < high + 5.4), AMBER if not hot else SUN)
        c.put(body & (v > low - 5.4) & (v < high + 5.4) & (light > 0.24), SUN if not hot else WHITE)
        c.put(body & (v > low) & (v < high), NIGHT if not hot else BLUE)
        c.put(body & (v > low + 1.5) & (v < high - 1.5) & (light > -0.12), NAVY if not hot else SKY)
        c.put(body & (v > low + 1.5) & (v < high - 1.5) & (light > 0.36), BLUE if not hot else WHITE)
        cell = (turn / math.pi * count) % 1 - 0.5
        ax, ay = np.abs(cell) * math.pi / count * 82, np.abs(v - (low + high) / 2)
        on = (ax / r + ay / (r * 0.34) < 1) | (ay / (r * 1.15) + ax / (r * 0.34) < 1) | (ax + ay < r * 0.5)
        c.put(body & on, GOLD if not hot else WHITE)
        c.put(body & on & (light > 0.2), SUN if not hot else WHITE)
    # The lip.
    c.put(body & (v < 13), UMBER if not hot else GOLD)
    c.put(body & (v < 11) & (light > -0.12), AMBER if not hot else SUN)
    c.put(body & (v < 11) & (light > 0.3), SUN if not hot else WHITE)
    # The window in its front: a pointed arch with a hem; the dark inside with small lights.
    def arch(w, t):
        k = np.clip((h - 48) / (t - 48), 0, 1)
        return (np.abs(x) < w * np.clip(1 - np.clip((k - 0.36) / 0.64, 0, 1) ** 1.9, 0, 1) ** 0.8) & (v > 62 + 53 - w) & (h < t)
    for w, t, tone in ((60, 142, INK), (58, 139, BRONZE), (56.5, 137, GOLD), (53, 132, SUN), (50.5, 129, UMBER), (48, 126, INK), (46, 124, NIGHT)):
        c.put(body & arch(w, t), tone if not hot else {id(NIGHT): BLUE, id(INK): AMBER, id(UMBER): GOLD}.get(id(tone), WHITE))
    inner = body & arch(46, 124)
    c.put(inner & (x + 0.16 * h > 25), NAVY if not hot else SKY)
    c.put(inner & (x + 0.16 * h > 40), BLUE if not hot else WHITE)
    for px, ph, r in ((-31, 88, 5), (-36, 62, 4), (32, 66, 5), (-14, 66, 3.4), (16, 86, 4)):
        star(c, *at(px, ph), r, ((1, SKY if not hot else WHITE),))
    # The clapper: it hangs from the point of the arch and lags behind.
    sway = math.radians((-34, -17, 0, 17, 34, 40, 30, 14, -8, 0, 0, 0, 0, 0, 0)[i])
    root, long = at(0, 124), 24
    end = root[0] + math.sin(sway) * long, root[1] + math.cos(sway) * long
    for r, tone in ((5, INK), (3.2, AMBER), (1.4, SUN)):
        near_line(c, *root, *end, r, tone)
    for r, off, tone in ((17, 0, INK), (14.6, 0, BRONZE), (12.6, -1.4, AMBER), (9, -3, GOLD), (4.6, -4.6, WHITE)):
        c.dot(end[0] + off, end[1] + off, r + 1, lambda X, Y: np.hypot(X - end[0] - off, Y - end[1] - off) < r, tone if not hot or r > 15 else WHITE)
    # Crown: a ring to hang from, a star on it.
    c.put((np.abs(x) < 21) & (np.abs(h - 176) < 6), INK)
    c.put((np.abs(x) < 19) & (np.abs(h - 176) < 4), AMBER)
    c.put((np.abs(x + 6) < 10) & (np.abs(h - 177) < 2.4), SUN)
    star(c, *at(0, 196), 25, ((1.2, INK), (1, AMBER), (0.84, GOLD), (0.56, WHITE)), 0.4)
    if i > 8:
        c.on &= shards((0.14, 0.3, 0.46, 0.62, 0.77, 0.9)[i - 9], 27, 6)
    c.ink(INK)
    return c


def hoop(c, y, r, w, flat, part, whole=1.0, spin=0.0):
    """A halo seen from a little above: a golden band with grooves, four stars on it. `part`: -1 its back half, 1 its front, 0 all."""
    dy = (YY - y) / flat
    d, a = np.hypot(XX - OX, dy), np.arctan2(dy, XX - OX)
    side = np.ones_like(d, bool) if not part else (dy < 0) if part < 0 else (dy >= 0)
    keep = side & (np.abs(((a / math.pi * 2 + 0.5) % 1) - 0.5) < 0.5 * whole)
    lift = np.abs(np.sin(a * 12)) * 2.4  # a scalloped edge
    for k, tone in ((1, BRONZE), (0.8, AMBER), (0.5, GOLD), (0.22, WHITE)):
        c.put(keep & (np.abs(d - r) < (w + lift) * k), tone)
    c.put(keep & (np.abs(d - r) < w * 0.5) & (np.sin(a * 24) > 0.86), NAVY)
    for k in range(4):
        b = k * math.pi / 2 + spin
        if part and (math.sin(b) < -0.2) != (part < 0) and abs(math.sin(b)) > 0.2 or part < 0 and abs(math.sin(b)) < 0.2:
            continue
        px, py = OX + math.cos(b) * r, y + math.sin(b) * r * flat
        star(c, px, py, w * 2.5 * (0.6 + 0.4 * whole), ((1.2, INK), (1, AMBER), (0.8, SUN), (0.4, WHITE)), 0.36)


def halo(part, i):
    c = Canvas()
    hoop(c, OY, (58, 86, 112, 134, 152, 167, 178)[i], (12, 12, 11, 9.4, 7.6, 5.4, 3.4)[i], 0.44, part, (1, 1, 1, 1, 0.86, 0.6, 0.34)[i])
    c.ink(INK)
    return c


def seal(i):
    c = Canvas()
    whole = (0.4, 0.75, 1, 1, 1, 0.66, 0.34)[i]
    hoop(c, OY, 128, 7, 0.42, 0, whole)
    hoop(c, OY, 84, 4, 0.42, 0, whole, math.pi / 4)
    for k in (1, 3, 5, 7, 0, 2, 4, 6):
        b, r = k * math.pi / 4, (80 if k % 2 == 0 else 50) * (0.4, 0.8, 1, 1, 1.05, 0.8, 0.5)[i]
        fat = (0.3, 0.3, 0.3, 0.3, 0.3, 0.2, 0.1)[i]
        p = lambda far, turn: (OX + math.cos(b + turn) * far, OY + math.sin(b + turn) * far * 0.42)
        dark, pale = (NAVY, BLUE) if k % 2 else ((AMBER, SUN) if i != 4 else (GOLD, WHITE))
        c.poly([p(0, 0), p(r * 0.34, -fat * 1.6), p(r, 0), p(r * 0.34, fat * 1.6)], dark)
        c.poly([p(0, 0), p(r * 0.34, -fat * 1.6 if math.cos(b) > 0 else fat * 1.6), p(r, 0)], pale)
    c.ink(INK)
    return c


def burst(i):
    c = Canvas()
    r0, r1 = (24, 40, 54, 66, 78, 90, 101)[i], (70, 104, 118, 122, 124, 126, 127)[i]
    wide = (0.2, 0.17, 0.12, 0.09, 0.066, 0.044, 0.026)[i]
    for k in range(16):
        b = k * math.pi / 8 + 0.1
        ray(c, OX, OY, b, r0, r1 * (1 if k % 2 == 0 else 0.76), wide * (1 if k % 2 == 0 else 0.8), (GOLD, WHITE) if k % 2 == 0 else (BLUE, SKY), 0.92)
    if i < 2:
        star(c, OX, OY, (76, 96)[i], ((1, GOLD), (0.84, SUN), (0.64, WHITE)), 0.36)
    c.ink(INK if i > 1 else BRONZE)
    return c


def chime(i):
    c, a = Canvas(), (-0.5, 0, 0.5, 0)[i]
    x, y = (XX - OX) * math.cos(a) + (YY - OY) * math.sin(a), -(XX - OX) * math.sin(a) + (YY - OY) * math.cos(a)
    half = np.where(y > 6, 11, 6.5 + 2.6 * np.clip((y + 2) / 8, 0, 1)) * np.sqrt(np.clip(1 - np.clip((-3 - y) / 8, 0, 1) ** 2, 0, 1))
    on = (np.abs(x) < half) & (y > -11) & (y < 9)
    for lo, tone in ((-9, BRONZE), (-5, AMBER), (-1, GOLD), (3, SUN)):
        c.put(on & (-x > lo), tone)
    c.put(on & (np.abs(y - 3) < 1.6), NAVY)
    c.put(np.hypot(x - (3, 0, -3, 0)[i], y - 11) < 3, AMBER)
    c.put(np.hypot(x, y + 12) < 2.4, GOLD)
    c.ink(INK)
    return c


def glint(i):
    c = Canvas()
    star(c, OX, OY, (13, 10, 7, 4.4)[i], ((1, AMBER), (0.8, SUN), (0.5, WHITE)), 0.34)
    c.ink(BRONZE)
    return c


def plume(i):
    c, a = Canvas(), (0.3, 0.9, 1.5, 2.2)[i]
    x, y = OX - math.cos(a) * 14, OY - math.sin(a) * 14
    tongue(c, x, y, a, 29, 7, 4, (SHADE, SNOW))
    tongue(c, x + math.cos(a) * 16, y + math.sin(a) * 16, a, 12, 3.6, 2, (NAVY, BLUE))
    near_line(c, x, y, x + math.cos(a) * 12, y + math.sin(a) * 12, 1, AMBER)
    c.ink(INK)
    return c


def main():
    counts = {'bell': (bell, 15), 'seal': (seal, 7), 'burst': (burst, 7), 'chime': (chime, 4), 'star': (glint, 4), 'plume': (plume, 4)}
    clips = {name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}
    bake('holy-bell', {**clips, 'halo-b': [(halo, -1, i) for i in range(7)], 'halo-f': [(halo, 1, i) for i in range(7)]})


if __name__ == '__main__':
    main()
