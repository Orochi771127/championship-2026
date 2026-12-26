"""Bakes the fox mask of the scarlet-tail fox's special (MA59, move 268) into the pixel part pack `fox-mask`.

    python scripts/vfx/specials/bake_fox_mask.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  mask-<way>        a giant painted fox mask with black ears, red cords and golden bells, looking to R, DR, D, UR, U (the last two
                    show its wooden inside); the pivot is its middle: comes together (2), shut (1), opens its mouth (1), wide and
                    glowing (1), breathes fire (2), goes to pieces (2); 9 each
  fire              a ball of fox fire with curling tongues, as it grows and cools (6)
  tails             nine tails of fire behind the foe, the pivot is 60 above the floor: rise (3), wave (2), go out (3); 8
  burst             the blow: fire torn open, hollow (6)
  ember             (4)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, grown, near_line, rgb, tongue

INK, NIGHT, COAL, SLATE, STONE = rgb('1a0c14', '2a1a24', '3c2832', '584050', '80687a')
DUSK, ROSE, PEARL, CREAM, WHITE = rgb('a4788a', 'd4aeb0', 'f0d8d0', 'fff2e8', 'ffffff')
WINE, BLOOD, RED, SCARLET, CORAL = rgb('5e0c1c', '94141e', 'd01e22', 'f03c2c', 'ff8060')
BROWN, BRASS, GOLD, YOLK, PALE = rgb('74421a', 'b87a22', 'f0b428', 'ffde58', 'fffac8')
BARK, WOOD, OAK, TAN = rgb('34201c', '553326', '7a4c34', 'a4704a')
FLAME, AMBER = rgb('ff6a1c', 'ffa424')
SKIN, FUR, PAINT, GILT, INSIDE, THROAT = (DUSK, ROSE, PEARL, CREAM, WHITE), (NIGHT, NIGHT, COAL, SLATE, STONE), (WINE, BLOOD, RED, SCARLET, CORAL), (BROWN, BRASS, GOLD, YOLK, PALE), (BARK, BARK, WOOD, OAK, TAN), (INK, WINE, BLOOD, BLOOD, RED)
HOT = (FLAME, AMBER, YOLK, PALE, WHITE)
ROWS = [np.array(r) for r in (SKIN, FUR, PAINT, GILT, INSIDE, THROAT, HOT)]
WAYS = {'R': 66, 'DR': 36, 'D': 0, 'UR': 122, 'U': 168}
K = 1.32  # the measures of the mask are for one a little smaller
LIGHT = np.array((-.46, .66, .6)) / np.linalg.norm((-.46, .66, .6))
F = np.array((0, 12, 27, 44, 62, 82, 101.0))
curve = lambda row: lambda f: np.interp(f, F, row)
WIDE, TOP, LINE = curve((66, 67, 58, 40, 26, 18.5, 8)), curve((58, 66, 57, 32, 17, 10, 2)), curve((-8, -10, -14, -16, -15, -13, -10))
CHIN_W, CHIN_LOW = curve((50, 51, 44, 31, 21, 12, 3)), curve((-46, -54, -51, -42, -33, -24, -16))


class Splat:
    """A surface as many points with a depth: the nearest is seen."""

    def __init__(self, yaw, pitch):
        a, p = math.radians(yaw), math.radians(pitch)
        fwd, self.S = np.array((math.sin(a), 0, math.cos(a))), np.array((math.cos(a), 0, -math.sin(a)))
        self.F = fwd * math.cos(p) + np.array((0, math.sin(p), 0))
        self.U = np.array((0, math.cos(p), 0)) - fwd * math.sin(p)
        self.x, self.y, self.z, self.c, self.w = [], [], [], [], []

    def flat(self, f, s, u):
        """The place on the picture."""
        p = (self.F * f + self.S * s + self.U * u) * K
        return OX + p[0], OY - p[1] * .95 + p[2] * .3

    def add(self, f, s, u, kind, who, lift=0.0):
        """`f`, `s`, `u`: grids of points, forward, to the side and up; `kind`: a grid of numbers of `ROWS`."""
        P = (f[..., None] * self.F + s[..., None] * self.S + u[..., None] * self.U) * K
        n = np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1))
        n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
        depth = P @ np.array((0, .3, .95))
        n = np.where((n @ np.array((0, .3, .95)))[..., None] < 0, -n, n)
        tone = np.digitize(n @ LIGHT, (.02, .3, .56, .84))
        table = np.stack(ROWS)
        self.x.append((OX + P[..., 0]).ravel()); self.y.append((OY - P[..., 1] * .95 + P[..., 2] * .3).ravel()); self.z.append((depth + lift).ravel())
        self.c.append(table[kind, tone].reshape(-1, 3)); self.w.append(np.full(f.size, who))

    def canvas(self):
        x, y, z = (np.concatenate(v) for v in (self.x, self.y, self.z))
        col, who = np.concatenate(self.c), np.concatenate(self.w)
        order = np.argsort(z, kind='stable')
        ix, iy = np.clip(x[order].astype(int), 0, 439), np.clip(y[order].astype(int), 0, 439)
        c, own, deep = Canvas(), np.zeros(XX.shape, int), np.full(XX.shape, -1e9)
        c.rgb[iy, ix], c.on[iy, ix], own[iy, ix], deep[iy, ix] = col[order], True, who[order], z[order]
        line = np.zeros_like(c.on)
        for axis, step in ((0, 1), (0, -1), (1, 1), (1, -1)):
            o, d = np.roll(own, step, axis), np.roll(deep, step, axis)
            line |= c.on & (o > 0) & (o != own) & (d > deep + 1)
        c.put(line, INK)
        c.ink(INK)
        return c


def paint(f, s, u, hot):
    """What is painted on the mask at a place: the number of its colours."""
    side = np.abs(s)
    kind = np.zeros(f.shape, int)
    # Red round the brow and the cheeks, a flame on the forehead.
    kind[(side - 14 * np.sin(np.clip((u - 26) / 44, 0, 1) * math.pi) < 0) & (u > 26) & (side > 2.5 * np.sin(u * .4) ** 2)] = 2
    kind[(side < 4.6 - np.abs(u - 50) * .1) & (u > 30) & (u < 66)] = 3
    # The eyes: long and slanted, a red sweep over them that runs out to the ears.
    e1, e2 = (side - 31) * .86 + (u - 20) * .5, -(side - 31) * .5 + (u - 20) * .86
    q = np.clip(1 - np.abs(e1 / 25) ** 1.7, 0, 1)
    kind[(np.abs(e1 - 5) < 34) & (e2 > 0) & (e2 < 17 * np.clip(1 - np.abs((e1 - 5) / 34) ** 2, 0, 1) + 1)] = 2
    kind[(np.abs(e2) < 10.5 * q + 1) & (np.abs(e1) < 25)] = 1
    kind[(np.abs(e2 - .5) < 7.2 * q) & (np.abs(e1) < 21)] = 6 if hot else 3
    kind[(np.abs(e1 + 1) < 3.4) & (np.abs(e2) < 8 * q)] = 1
    # Three strokes on each cheek.
    for k in range(3):
        a = -.25 - .3 * k
        w1, w2 = (side - 24) * math.cos(a) + (u + 6 + 3 * k) * math.sin(a), -(side - 24) * math.sin(a) + (u + 6 + 3 * k) * math.cos(a)
        kind[(w1 > 7) & (w1 < 36 - 3 * k) & (np.abs(w2) < 3.6 * np.sin(np.clip((w1 - 7) / (29 - 3 * k), 0, 1) * math.pi) ** .6) & (f < 52)] = 2
    kind[(f > 90) & (u > -9)] = 1  # the nose
    kind[f < 5] = 3  # its golden rim
    return kind


#        how far the mouth is open, pitch of the head, glow of the throat, how much is missing
FACE = ((0, -6, 0, .6), (0, -6, 0, .26), (0, -6, 0, 0), (16, -2, 1, 0), (38, 8, 2, 0), (46, 10, 3, 0), (43, 9, 3, 0), (20, 0, 0, .34), (12, -4, 0, .66))


def mask(way, i):
    gape, pitch, glow, gone = FACE[i]
    m = Splat(WAYS[way], pitch - 7)
    # The face: rings from its rim to the nose, the upper half of a round.
    f, a = np.meshgrid(np.linspace(0, 101, 420), np.linspace(0, math.pi, 680), indexing='ij')
    s, u = WIDE(f) * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .82, LINE(f) + (TOP(f) - LINE(f)) * np.sin(a) ** .86
    s = s + np.sign(s) * 5 * np.exp(-((u - 2) / 14) ** 2) * np.exp(-((f - 8) / 16) ** 2)  # cheeks
    u = u - 7 * np.exp(-((np.abs(s) - 30) / 12) ** 2) * np.exp(-((u - 16) / 14) ** 2)
    m.add(f, s, u, paint(f, s, u, glow > 1), 1)
    f, k = np.meshgrid(np.linspace(0, 99, 200), np.linspace(-1, 1, 200), indexing='ij')
    m.add(f, WIDE(f) * k * .98, LINE(f) - .5, np.where(np.abs(k) > .88, 2, 5), 2)
    # The jaw, turned about its hinge.
    g = math.radians(gape)
    def jaw(f, s, u, kind, who):
        ff, uu = f - 6, u + 14
        m.add(6 + ff * math.cos(g) + uu * math.sin(g), s, -14 - ff * math.sin(g) + uu * math.cos(g), kind, who)
    f, a = np.meshgrid(np.linspace(0, 92, 340), np.linspace(0, math.pi, 440), indexing='ij')
    s, u = CHIN_W(f) * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .8, LINE(f) - 1 + (CHIN_LOW(f) - LINE(f)) * np.sin(a) ** .8
    jaw(f, s, u, np.where(f < 5, 3, np.where((np.abs(s) < 7) & (u < LINE(f) - 8), 2, np.where(u > LINE(f) - 5, 2, 0))), 3)
    f, k = np.meshgrid(np.linspace(0, 90, 180), np.linspace(-1, 1, 160), indexing='ij')
    jaw(f, CHIN_W(f) * k * .98, LINE(f) - 1 + 3 * np.exp(-(k * 3) ** 2), np.where(np.abs(k) > .86, 2, np.where((np.abs(k) < .5) & (glow > 0), 2 if glow < 2 else 6, 5)), 4)
    # Teeth: two long ones above, two below.
    if gape > 8:
        for top, long, r, places in ((True, 25, 5.4, ((82, 12), (60, 19), (46, 28))), (False, 19, 4.6, ((74, 9), (54, 18)))):
            for n, (ff, ss) in enumerate(places):
                for sign in (-1, 1):
                    t, b = np.meshgrid(np.linspace(0, 1, 50), np.linspace(0, math.tau, 60), indexing='ij')
                    w = r * (1 if n == 0 else .72) * (1 - t) ** .8
                    df, du = t * t * (5 if top else -4), t * long * (1 if n == 0 else .56)
                    fx, sx = ff + w * np.cos(b) - df, sign * ss + w * np.sin(b)
                    if top:
                        m.add(fx, sx, LINE(ff) - du, np.zeros(t.shape, int), 5 + n)
                    else:
                        jaw(fx, sx, LINE(ff) + du, np.zeros(t.shape, int), 8 + n)
    # The ears: black outside, red within, tips turned out.
    for sign in (-1, 1):
        t, b = np.meshgrid(np.linspace(0, 1, 260), np.linspace(0, math.tau, 300), indexing='ij')
        w = 25 * (1 - t) ** .74 * (1 + .25 * np.sin(t * math.pi))
        fx = 9 - 10 * t + w * .42 * np.sin(b)
        sx = sign * (39 + 20 * t + 6 * t * t) + w * np.cos(b)
        inner = (np.sin(b) > .28) & (np.abs(np.cos(b)) < .78) & (t < .8) & (t > .1)
        m.add(fx, sx, 44 + 78 * t, np.where(inner, 2, np.where(t > .84, 2, 1)), 12 + (sign > 0))
    # Its wooden inside with a rim, seen from behind.
    r, b = np.meshgrid(np.linspace(0, 1, 280), np.linspace(0, math.tau, 860), indexing='ij')
    up = np.sin(b) >= 0
    s, u = 66 * r * np.sign(np.cos(b)) * np.abs(np.cos(b)) ** .82, np.where(up, -8 + 66 * r * np.abs(np.sin(b)) ** .86, -8 - 38 * r * np.abs(np.sin(b)) ** .8)
    m.add(np.where(r > .87, -3.0, 9 * (1 - r)), s, u, np.where(r > .87, 3, np.where(np.abs(np.sin(u * .5 + 1.4 * np.sin(s * .07))) < .18, 1, 4)), 14)
    c = m.canvas()
    behind = WAYS[way] > 90
    # The cords that hold it, with tassels and golden bells.
    if gone < .5:
        d = Canvas()
        if behind:  # tied over its back in a bow
            pts = [m.flat(-5, -66 + 132 * k / 12, 4 - 16 * math.sin(k / 12 * math.pi)) for k in range(13)]
            for w, tone in ((5.4, INK), (3.8, BLOOD), (2, SCARLET)):
                for p, q in zip(pts, pts[1:]):
                    near_line(d, *p, *q, w, tone)
            x, y = m.flat(-8, 0, -12)
            for sg in (-1, 1):
                for w, tone in ((5, INK), (3.4, BLOOD), (1.8, SCARLET)):
                    loop = [(x + sg * 15 * (1 - math.cos(t)), y - 11 * math.sin(t)) for t in (k / 12 * math.tau for k in range(13))]
                    for p, q in zip(loop, loop[1:]):
                        near_line(d, *p, *q, w, tone)
                    near_line(d, x, y, x + sg * 13, y + 34, w, tone)
            for r_, tone in ((8, INK), (6.4, BLOOD), (4, SCARLET)):
                d.dot(x, y, 9, lambda X, Y: np.hypot(X - x, Y - y) < r_, tone)
        for sg in (-1, 1):
            x, y = m.flat(1, sg * 68, -2)
            if not behind and sg * math.sin(math.radians(WAYS[way])) > .5:  # it hangs on the far side
                continue
            swing = 4 * math.sin(i * 1.9 + sg)
            for w, tone in ((4.4, INK), (3, BLOOD), (1.5, SCARLET)):
                near_line(d, x, y, x + swing * .5, y + 46, w, tone)
            bx, by = x + swing * .6, y + 54
            for r_, off, tone in ((12, 0, INK), (10.4, 0, BRASS), (8.6, 1.2, GOLD), (4.6, 3, YOLK), (2, 4.4, PALE)):
                d.dot(bx - off, by - off, 13, lambda X, Y: np.hypot(X - bx + off, Y - by + off) < r_, tone)
            near_line(d, bx - 5, by + 4, bx + 5, by + 4, 1.4, INK)
            near_line(d, bx, by + 4, bx, by + 9, 1.2, INK)
            for k in range(-2, 3):
                near_line(d, bx + k, by + 13, bx + k * 3.4 + swing, by + 32, 2.6, INK)
            for k in range(-2, 3):
                near_line(d, bx + k, by + 12, bx + k * 3.2 + swing, by + 30, 1.6, RED if k % 2 else SCARLET)
        c.put(d.on, INK)
        c.rgb[d.on] = d.rgb[d.on]
    if gone:
        c.on &= shards(gone, 30, 11)
    c.ink(INK)
    if glow and not gone:  # fire that licks out of the corners of its mouth
        d, rng = Canvas(), random.Random(i * 5)
        for k in range(4 + glow * 2):
            sg = 1 if k % 2 else -1
            x, y = m.flat(rng.uniform(26, 60), sg * rng.uniform(34, 52), -16 - rng.uniform(0, 14) * glow * .5)
            tongue(d, x, y, -math.pi / 2 + sg * .5 + rng.uniform(-.4, .4), rng.uniform(22, 36) + 9 * glow, 8 + glow, rng.uniform(-8, 8), (RED, FLAME, YOLK))
        d.ink(WINE)
        seen = d.on & ~c.on
        c.put(seen, INK)
        c.rgb[seen] = d.rgb[seen]
    c.ink(INK)
    return c


def fire(i):
    """Tongues that curl round a hot heart."""
    c, turn = Canvas(), i * .55
    r, tones = (15, 22, 28, 31, 29, 22)[i], ((FLAME, YOLK, WHITE), (FLAME, YOLK, WHITE), (SCARLET, AMBER, PALE), (RED, FLAME, YOLK), (BLOOD, SCARLET, AMBER), (WINE, RED, FLAME))[i]
    heart = (.62, .6, .52, .42, .28, 0)[i]
    for k in range(9):
        a = turn + k / 9 * math.tau
        tongue(c, OX + math.cos(a) * r * .3, OY + math.sin(a) * r * .3, a + .5, r * (1.25 if k % 3 == 0 else .86), r * (.38 if i < 5 else .26), r * .55, tones)
    if heart:
        for share, tone in ((1.25, tones[1]), (.85, tones[2])):
            c.dot(OX, OY, r, lambda X, Y: np.hypot(X - OX, Y - OY) < r * heart * share * (1 + .16 * np.sin(np.arctan2(Y - OY, X - OX) * 5 + turn * 3)), tone)
    c.ink(WINE)
    c.ink(INK)
    return c


def tail(c, x, y, a, long, wide, bend, tones, tip):
    """One tail of fire: thin at its root, full, and drawn out to a hooked point; its last third is of the lighter kind."""
    n = 26
    mid, t = [], a
    for k in range(n + 1):
        mid.append((x, y, t))
        t = a + bend * math.sin(k / n * 4.2) * (1 + k / n)
        x, y = x + math.cos(t) * long / n, y + math.sin(t) * long / n
    full = lambda q: wide * (.16 + .84 * math.sin(min(1, q * 1.12) ** 1.25 * math.pi) ** .8) if q < .89 else wide * .3 * (1 - q) / .11
    for grow, share, off, tone, late in ((3, 1, 0, INK, 0), (0, 1, 0, tones[0], 0), (0, .74, -.14, tones[1], 0), (0, .4, -.26, tones[2], 0), (0, .98, 0, tip[0], 1), (0, .7, -.14, tip[1], 1), (0, .34, -.24, tip[2], 1)):
        left, right = [], []
        for k, (px, py, b) in enumerate(mid):
            q = k / n
            if late and q < .6 + .06 * (1 if share > .8 else 0):
                continue
            w = full(q)
            nx, ny = math.sin(b), -math.cos(b)
            zag = 1 + .07 * math.sin(q * 34)
            left.append((px + nx * (w * (share + off) * zag + grow), py + ny * (w * (share + off) * zag + grow)))
            right.append((px - nx * (w * (share - off) * zag + grow), py - ny * (w * (share - off) * zag + grow)))
        if len(left) > 2:
            c.poly(left + right[::-1], tone)


def tails(i):
    c = Canvas()
    grow, thick, gone = (.42, .82, 1.06, 1, 1, 1, .98, .94)[i], (.8, 1, 1.06, 1, 1, .84, .6, .34)[i], (0, 0, 0, 0, 0, 0, .3, .6)[i]
    for k in sorted(range(9), key=lambda k: -abs(k - 4) if k % 2 else -abs(k - 4) + 9):
        v = (k - 4) / 4
        a = -math.pi / 2 + v * 1.28
        long = (196 - 34 * abs(v) - (22 if k % 2 else 0)) * grow
        tail(c, OX + v * 20, OY + 58 - 6 * abs(v), a, long, 21 * thick, (.42 if v >= 0 else -.42) * (1.1 - abs(v) * .3) + .1 * math.sin(i * 1.6 + k), (BLOOD, SCARLET, FLAME), (AMBER, YOLK, WHITE) if i < 6 else (RED, AMBER, YOLK))
    if gone:
        c.on &= shards(gone, 18, 5)
    c.ink(INK)
    return c


def burst(i):
    c, rng = Canvas(), random.Random(16)
    r = (52, 88, 104, 114, 122, 126)[i]
    for k in range(12):
        a = k / 12 * math.tau + rng.uniform(-.13, .13)
        far = (.98 if k % 3 == 1 else .5) * rng.uniform(.8, 1.2)
        r0 = r * (.16 if i < 2 else .52 + .07 * i)
        tongue(c, OX + math.cos(a) * r0, OY + math.sin(a) * r0 * .87, a - .4, r * far * (1 if i < 3 else .8 if i < 5 else .5), (20, 22, 17, 12, 8, 4.4)[i] * (1.2 if k % 3 == 1 else .8), r * (.46 if k % 3 == 1 else .24), (RED, AMBER, PALE) if i < 4 else (BLOOD, FLAME, YOLK))
    if i < 2:
        a, d = np.arctan2(YY - OY, XX - OX), np.hypot(XX - OX, (YY - OY) / .87)
        jag = .74 + .26 * np.abs((a / math.tau * 9 + .3 * i) % 1 - .5) * 2
        for share, tone in ((.8, AMBER), (.64, YOLK), (.44, WHITE)):
            c.put(d < r * share * jag, tone)
    c.ink(WINE)
    c.ink(INK)
    return c


def ember(i):
    c, r = Canvas(), (6, 5, 3.8, 2.6)[i]
    for share, tone in ((1, RED), (.74, AMBER), (.4, WHITE if i < 2 else YOLK)):
        c.put(np.abs(XX - OX) + np.abs(YY - OY) < r * share * 1.3, tone)
    c.ink(INK)
    return c


def main():
    counts = {'fire': (fire, 6), 'tails': (tails, 8), 'burst': (burst, 6), 'ember': (ember, 4)}
    bake('fox-mask', {**{f'mask-{way}': [(mask, way, i) for i in range(9)] for way in WAYS}, **{name: [(maker, i) for i in range(n)] for name, (maker, n) in counts.items()}})


if __name__ == '__main__':
    main()
