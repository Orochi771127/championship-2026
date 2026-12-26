"""Bakes the wind-up toys of the iron toy tyrannosaur's special (GR23, move 99) into the pixel part pack `toy-parade`.

    python scripts/vfx/specials/bake_toy_parade.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

  key               a golden wind-up key as big as its master in a brass plate on the floor: comes up (2), turns half round (8),
                    goes to pieces (3); 13
  toy-<way>         a tin tyrannosaur with a key of its own, side, front and back: walks (4), about to blow up (2); 6 each
  blast             a toy bomb: a flash with points, then a ring of fire and soot, hollow (8)
  gear, spring, star, tin    what was inside it (4 each)
  puff              steam from under its feet (5)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, grown, near_line, rgb, tongue

INK, NIGHT, NAVY, STEEL, SKY = rgb('12101e', '1e2246', '2f3a78', '4a5ca6', '8296d8')
SOOT, SMOKE, HAZE = rgb('2c2a42', '55536e', '8e8aa2')
DUSK, GREY, CREAM, WHITE = rgb('8a7a8a', 'bfb2b8', 'ece2e0', 'fffdf6')
BROWN, BRONZE, GOLD, HONEY, SHINE = rgb('5e3416', '9c6424', 'd99a34', 'f8c858', 'fff0ae')
BLOOD, RED, ORANGE, AMBER, YOLK = rgb('7c1a1e', 'd8321f', 'fb5a28', 'ffa32c', 'ffe05e')
BLUE, PALE, BRASS, FLAME = (NIGHT, NAVY, STEEL, SKY), (DUSK, GREY, CREAM, WHITE), (BROWN, BRONZE, GOLD, HONEY, SHINE), (BLOOD, RED, ORANGE, AMBER)
SKIN = {'cold': (BLUE, PALE, FLAME), 'red': ((BLOOD, RED, ORANGE, AMBER), (RED, ORANGE, AMBER, YOLK), (ORANGE, AMBER, YOLK, WHITE)), 'white': ((ORANGE, AMBER, YOLK, WHITE), (AMBER, YOLK, WHITE, WHITE), (YOLK, YOLK, WHITE, WHITE))}
CUTS = {3: (-9, 0.3, 0.72), 4: (-9, 0.16, 0.5, 0.85), 5: (-9, 0.08, 0.34, 0.64, 0.9)}


class Part:
    """One piece of tin: drawn in the toy's own measures (leaning with it), with a dark line of its own."""

    def __init__(self, c, lean=0.0, x=0.0, y=0.0):
        self.c, self.s, self.cos, self.sin, self.x, self.y = c, Canvas(), math.cos(lean), math.sin(lean), OX + x, OY + y

    def at(self, x, y):
        return self.x + x * self.cos - y * self.sin, self.y + x * self.sin + y * self.cos

    def ball(self, x, y, rx, ry, tones, p=2.0, turn=0.0, only=None):
        px, py = self.at(x, y)
        cos, sin = self.cos * math.cos(turn) - self.sin * math.sin(turn), self.sin * math.cos(turn) + self.cos * math.sin(turn)
        dx, dy = XX - px, YY - py
        u, v = (dx * cos + dy * sin) / rx, (-dx * sin + dy * cos) / ry
        r = np.abs(u) ** p + np.abs(v) ** p
        on = r < 1 if only is None else (r < 1) & only(XX, YY)
        lit = (-0.52 * (u * cos - v * sin) - 0.66 * (u * sin + v * cos)) + 0.56 * np.sqrt(np.clip(1 - r, 0, 1))
        for cut, tone in zip(CUTS[len(tones)], tones):
            self.s.put(on & (lit > cut), tone)
        return self

    def poly(self, points, tone):
        self.s.poly([self.at(*p) for p in points], tone)
        return self

    def line(self, a, b, r, tone):
        near_line(self.s, *self.at(*a), *self.at(*b), r, tone)
        return self

    def done(self, cut=None, ink=INK):
        if cut is not None:
            self.s.on &= cut
        self.c.put(grown(self.s.on), ink)
        self.c.rgb[self.s.on] = self.s.rgb[self.s.on]
        self.c.on |= self.s.on


def moved(mask, dx, dy):
    return np.roll(mask, (dy, dx), (0, 1))


def bow(c, x, y, r, turn, lean=0.0, thick=0.26, post=0):
    """The flat two-eyed head of a key on its shaft, turned round the shaft."""
    w, edge = max(0.05, abs(math.cos(turn))), math.sin(turn) * r * thick * (1 if math.cos(turn) >= 0 else -1)
    if post:
        q = Part(c, lean, x, y)
        q.line((0, r * 0.3), (0, r * 0.3 + post), r * 0.23, BRONZE).line((-r * 0.05, r * 0.3), (-r * 0.05, r * 0.3 + post), r * 0.15, GOLD).line((-r * 0.1, r * 0.3), (-r * 0.1, r * 0.3 + post), r * 0.06, SHINE)
        q.done()
    q = Part(c, lean, x, y)
    dx, dy = XX - q.x, YY - q.y
    u, v = dx * q.cos + dy * q.sin, -dx * q.sin + dy * q.cos
    def sheet(off, more=0.0):
        a = np.abs((u - off) / w)
        lobe = np.hypot(a - r * 0.88, v + r * 0.16) < r * 0.8 + more
        neck = (a < r * (0.34 - 0.2 * np.clip(v / r, -1, 0.5)) + more) & (v > -r * 0.42 - more) & (v < r * 0.72 + more)
        bridge = (a < r * 0.7) & (np.abs(v + r * 0.16) < r * 0.36 + more)
        return (lobe | neck | bridge) & ~(np.hypot(a - r * 0.92, v + r * 0.16) < r * 0.33 - more)
    n = max(2, int(abs(edge) * 2))
    for k in range(n + 1):  # its edge
        q.s.put(sheet(edge * (1 - 2 * k / n)), BROWN if k < n * 0.7 else BRONZE)
    face = sheet(-edge)
    q.s.put(face, GOLD)
    if w > 0.3:
        big = r > 30
        k = 4 if big else 1
        rim = face & ~sheet(-edge, -r * 0.13)
        q.s.put(rim, HONEY)
        q.s.put(face & ~moved(face, k, k), SHINE)
        q.s.put(face & ~moved(face, -k, -k), BRONZE)
        if big:
            inner = sheet(-edge, -r * 0.13)
            q.s.put(inner & ~moved(inner, 3, 3), BRONZE)
            q.s.put(inner & ~moved(inner, -3, -3), HONEY)
            q.s.put(inner & (np.abs((u + edge) / w * 0.8 + v + r * 0.34) < r * 0.09), HONEY)
    q.done()


def key(i):
    c, turning = Canvas(), (i - 2) if i < 10 else 0
    # The plate it stands in: a cogged disc on the floor.
    a = turning / 8 * math.pi
    for r, up, tone in ((62, 7, BROWN), (62, 0, BRONZE)):
        q = Part(c, 0, 0, 86 + up)
        for k in range(12):
            t = k / 12 * math.tau + a / 3
            q.s.poly([(OX + math.cos(t + d) * r * f, OY + 86 + up + math.sin(t + d) * r * f * 0.42) for d, f in ((-0.17, 0.8), (-0.12, 1.16), (0.12, 1.16), (0.17, 0.8))], tone if up else GOLD)
        disc(q.s, OX, OY + 86 + up, r, ((1, tone), (0.97, GOLD if not up else tone), (0.84, BRONZE if not up else tone), (0.8, HONEY if not up else tone), (0.56, GOLD if not up else tone), (0.4, BROWN if not up else tone)), 0.42)
        q.done()
    lift = (92, 40)[i] if i < 2 else 0
    whole = Canvas()
    bow(whole, 0, -34 + lift, 54, a, post=104)
    if i < 2:
        whole.on &= YY < OY + 88
    c.rgb[whole.on], c.on = whole.rgb[whole.on], c.on | whole.on
    collar = Part(c, 0, 0, 82)
    collar.ball(0, 0, 25, 11, (BROWN, BRONZE, GOLD, HONEY, SHINE)).ball(0, -6, 18, 7, (BRONZE, GOLD, HONEY))
    collar.done((YY > OY + 78) | (np.abs(XX - OX) > 14))
    if i > 9:
        c.on &= shards((i - 9) * 0.27, 26, 3)
    c.ink(INK)
    return c


def leg(c, x, y, swing, tones, back=False, wide=1.0):
    """A stiff tin leg on a round hip; `swing` is how far it stands out."""
    skin, pale, _ = tones
    lift = -5 * max(0, swing) if swing > 0.1 else 0
    fx, fy = x + swing * 23, -8 + lift
    q = Part(c)
    q.line((x, y), (fx - 3, fy - 5), 11, skin[0]).line((x - 2, y - 1), (fx - 5, fy - 6), 7, skin[1] if back else skin[2])
    q.done()
    q = Part(c, -0.25 * swing if swing > 0.1 else 0, fx, fy)
    q.ball(4, 0, 21 * wide, 10, pale[:3] if back else pale, 3)
    for k in (0, 1, 2):
        q.line((9 + k * 6, 1), (9 + k * 6, 7), 0.9, pale[0])
    q.done()


def toy(way, i):
    c, look = Canvas(), 'cold' if i < 4 else 'red' if i == 4 else 'white'
    tones = SKIN[look]
    skin, pale, fire = tones
    gold = BRASS if look == 'cold' else (ORANGE, AMBER, YOLK, YOLK, WHITE)
    step, lean = (1, 0, -1, 0, 0, 0)[i], (0.07, 0, -0.07, 0, 0, 0)[i]
    up = -(0, 4, 0, 4, 0, -2)[i]
    turn = (0.2, 0.95, 1.75, 2.5, 0.2, 0.2)[i]
    if way == 'side':
        lean = (0.05, -0.02, 0.05, -0.02, -0.1, -0.1)[i]
        far = Part(c, lean, 0, up)
        leg(c, 10, -34 + up, -step * 0.9, tones, True)
        # Tail in tin rings, pointed and red at its end.
        for k, (x, y, r) in enumerate(((-72, -52, 6), (-64, -46, 9), (-53, -42, 13), (-39, -40, 18), (-24, -42, 23))):
            if k == 0:
                Part(c, lean, 0, up).poly([(-68, -40), (-92, -72), (-60, -56)], fire[1]).poly([(-70, -46), (-91, -71), (-66, -55)], fire[3]).done()
            else:
                Part(c, lean, 0, up).ball(x, y, r, r, skin if k % 2 else pale).done()
        for x, y, s in ((-58, -56, 9), (-44, -60, 11), (-28, -68, 12)):
            Part(c, lean, 0, up).poly([(x - s, y + 4), (x - s * 0.9, y - s * 1.3), (x + s * 0.8, y + 2)], fire[1]).poly([(x - s * 0.6, y + 2), (x - s * 0.8, y - s), (x + s * 0.2, y + 1)], fire[2]).done()
        bow(c, -36 * math.cos(lean) + 98 * math.sin(lean), -101 + up, 15, turn, -0.62, post=22)
        # Body: an egg of blue tin with a pale belly plate.
        body = Part(c, lean, 0, up)
        body.ball(2, -56, 36, 38, skin, 2.3)
        body.ball(16, -52, 25, 31, pale, 2.3)
        body.done()
        seam = Part(c, lean, 0, up)
        for k in range(3):
            seam.line((8, -66 + k * 13), (37 - k * 2, -64 + k * 13), 1, pale[0])
        seam.s.on &= c.on
        c.rgb[seam.s.on] = seam.s.rgb[seam.s.on]
        Part(c, lean, 0, up).line((25, -70), (41, -63), 5, skin[2]).line((41, -63), (45, -57), 4, pale[2]).done()
        # Head: a box with a jaw that claps.
        gape = (0.32, 0.08, 0.32, 0.08, 0.42, 0.42)[i]
        jaw = Part(c, lean, 0, up)
        jaw.ball(36, -86 + 8 * gape, 29, 9, pale, 3, gape * 0.8)
        jaw.done()
        mouth = Part(c, lean, 0, up)
        mouth.poly([(12, -98), (60, -96), (54, -88 + 12 * gape), (14, -88)], RED if look == 'cold' else WHITE)
        mouth.done()
        for x, y, long, a in ((-14, -118, 24, 3.5), (-8, -126, 30, 3.9), (2, -132, 44, 4.35)):
            q = Part(c, lean, 0, up)
            px, py = q.at(x + 10, y + 14)
            tongue(q.s, px, py, a, long + 14, 11, 7, (fire[1], fire[2], fire[3]))
            q.done()
        head = Part(c, lean, 0, up)
        head.ball(16, -112, 32, 21, skin, 2.8).ball(43, -105, 25, 14, pale, 2.9)
        head.done()
        for x in (30, 40, 50, 59):
            Part(c, lean, 0, up).poly([(x - 4, -93), (x + 4, -93), (x, -85)], WHITE).done()
        Part(c, lean, 0, up).poly([(14, -122), (38, -114), (36, -106), (20, -108)], INK).poly([(18, -119), (35, -113), (33, -108), (22, -110)], AMBER).poly([(26, -115), (32, -113), (31, -109), (26, -110)], WHITE).done()
        Part(c, lean, 0, up).poly([(10, -128), (42, -117), (40, -112), (10, -121)], pale[2]).done()
        Part(c, lean, 0, up).ball(60, -112, 2.4, 2.4, (INK, INK, INK)).done()
        Part(c, lean, 0, up).ball(0, -106, 8, 8, gold).ball(0, -106, 3, 3, (BROWN, RED, RED)).done()
        leg(c, -4, -34 + up, step * 0.9, tones)
        Part(c, lean, 0, up).ball(-4, -36, 14, 14, gold).ball(-4, -36, 7.4, 7.4, fire[:3]).ball(-4, -36, 2.6, 2.6, (INK, INK, INK)).done()
    else:
        front = way == 'front'
        for s in (-1, 1):  # one leg up, one leg down
            raised = max(0, s * step) * 11
            q = Part(c, 0, 0, 0)
            q.line((s * 17, -34), (s * 22, -10 - raised), 12, skin[0]).line((s * 17 - 3, -34), (s * 22 - 3, -12 - raised), 7, skin[2])
            q.done()
            q = Part(c, 0, s * 23, -8 - raised)
            q.ball(0, 0, 18, 10 + (raised * 0.3 if front else 0), pale, 3)
            for k in (-1, 0, 1) if front else ():
                q.line((k * 7, 1), (k * 7, 7), 0.9, pale[0])
            q.done()
            Part(c, lean, 0, up).line((s * 34, -70), (s * 46, -56), 6, skin[2]).line((s * 46, -56), (s * 44, -50), 4.4, pale[2]).done()
        if front:
            bow(c, 34, -112 + up, 15, turn, 0.5, post=20)
        body = Part(c, lean, 0, up)
        body.ball(0, -54, 39, 38, skin, 2.3)
        if front:
            body.ball(0, -48, 27, 29, pale, 2.3)
        body.done()
        if front:
            seam = Part(c, lean, 0, up)
            for k in range(3):
                seam.line((-22 + 2 * k, -60 + k * 12), (22 - 2 * k, -60 + k * 12), 1, pale[0])
            seam.s.on &= c.on
            c.rgb[seam.s.on] = seam.s.rgb[seam.s.on]
        for x, long, a in ((-15, 28, -2.05), (15, 28, -1.09), (0, 46, -1.5)):
            q = Part(c, lean, 0, up)
            px, py = q.at(x, -122)
            tongue(q.s, px, py, a + lean, long, 11, 5, (fire[1], fire[2], fire[3]))
            q.done()
        if front:
            gape = (8, 2, 8, 2, 12, 12)[i]
            Part(c, lean, 0, up).ball(0, -86 + gape * 0.6, 26, 12, pale, 2.8).done()
            Part(c, lean, 0, up).ball(0, -92 + gape * 0.4, 21, 6 + gape * 0.5, (RED, RED, RED) if look == 'cold' else (WHITE,) * 3, 2.6).done()
        head = Part(c, lean, 0, up)
        head.ball(0, -112, 34, 22, skin, 2.8)
        if front:
            head.ball(0, -103, 27, 14, pale, 2.8)
        head.done()
        if front:
            for x in (-18, -6, 6, 18):
                Part(c, lean, 0, up).poly([(x - 4.4, -91), (x + 4.4, -91), (x, -83)], WHITE).done()
            for s in (-1, 1):
                Part(c, lean, 0, up).poly([(s * 6, -112), (s * 27, -121), (s * 25, -110), (s * 10, -107)], INK).poly([(s * 9, -112), (s * 24, -118), (s * 22, -111), (s * 11, -109)], AMBER).poly([(s * 12, -113), (s * 17, -115), (s * 16, -110), (s * 12, -110)], WHITE).done()
                Part(c, lean, 0, up).ball(s * 6, -103, 2, 2, (INK, INK, INK)).done()
                Part(c, lean, 0, up).ball(s * 34, -108, 7, 8, gold).done()
        else:
            for s in (-1, 1):
                Part(c, lean, 0, up).ball(s * 33, -108, 7, 8, gold).done()
            for y, s in ((-104, 8), (-90, 10)):
                Part(c, lean, 0, up).poly([(-s, y + 6), (0, y - s * 1.2), (s, y + 6)], fire[1]).poly([(-s * 0.6, y + 4), (0, y - s), (0, y + 4)], fire[3]).done()
            for k, (y, r) in enumerate(((-30, 18), (-20, 14), (-11, 10))):  # the tail, straight at the eye
                Part(c, lean, 0, up).ball(-3 * step * k, y, r, r * 0.9, pale if k % 2 else skin).done()
            Part(c, lean, 0, up).ball(-8 * step, -8, 6, 7, fire).done()
            bow(c, 0, -72 + up, 19, turn, 0, post=14)
            Part(c, lean, 0, up).ball(0, -52, 9, 6, gold).done()
    c.ink(INK)
    return c


def blast(i):
    c, rng = Canvas(), random.Random(9)
    r = (56, 92, 88, 98, 107, 115, 121, 126)[i]
    if i < 2:
        for share, tone in ((1.12, RED), (1, ORANGE), (0.82, AMBER), (0.64, YOLK), (0.44, WHITE)):
            points = []
            for k in range(28):
                a = k / 28 * math.tau + 0.06
                far = r * share * ((1.16 if k % 4 == 0 else 0.94) if k % 2 == 0 else 0.68)
                points.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.92))
            c.poly(points, tone)
        c.ink(INK)
        return c
    if i < 6:
        for k in range(22):
            a = k / 22 * math.tau + rng.uniform(-0.1, 0.1)
            start = r * (0.5 + 0.06 * i)
            tongue(c, OX + math.cos(a) * start, OY + math.sin(a) * start * 0.88, a, r * rng.uniform(0.46, 0.76) * (1, 1, 1, 1, 0.8, 0.5)[i], (0, 0, 20, 17, 13, 8)[i], 8 * (1 if k % 2 else -1), (RED, ORANGE, YOLK) if i < 5 else (BLOOD, RED, AMBER))
    fat = (0, 0, 20, 27, 30, 26, 18, 9)[i]
    puffs = []
    for k in range(26):
        a = k / 26 * math.tau + rng.uniform(-0.1, 0.1)
        s = rng.uniform(0.8, 1.2) if k % 3 == 0 else rng.uniform(0.4, 0.74)
        far = r * (0.86 if k % 3 == 0 else rng.choice((0.76, 0.86, 1.02)))
        puffs.append((OX + math.cos(a) * far, OY + math.sin(a) * far * 0.84 - 4, fat * s))
    for share, dx, dy, tone in ((1.12, 0, 0.08, (0, 0, ORANGE, RED, BLOOD, INK, INK, INK)[i]), (0.96, -0.03, -0.06, SOOT), (0.72, -0.14, -0.26, SMOKE), (0.42, -0.24, -0.46, HAZE)):
        for x, y, q in puffs:
            disc(c, x + dx * q, y + dy * q, q * share, ((1, tone),), 0.94)
            if share < 1:
                disc(c, x + (dx + 0.44) * q, y + (dy + 0.12) * q, q * share * 0.62, ((1, tone),), 0.9)
    c.ink(INK)
    return c


def gear(i):
    c, a, w = Canvas(), i * 0.2, (1, 0.8, 0.5, 0.8)[i]
    for off, tones in ((3, (BROWN, BROWN)), (0, (GOLD, HONEY))):
        for k in range(8):
            t = a + k / 8 * math.tau
            c.poly([(OX + off + math.cos(t + d) * r * w, OY + math.sin(t + d) * r) for d, r in ((-0.26, 11), (-0.17, 19), (0.17, 19), (0.26, 11))], tones[k % 2 if not off else 0])
        for r, tone in ((14, tones[0]), (11.4, tones[1]), (8, GOLD if not off else BROWN), (5, INK)):
            c.dot(OX + off, OY, 20, lambda X, Y: np.hypot((X - OX - off) / w, Y - OY) < r, tone)
    c.ink(INK)
    return c


def spring(i):
    c, a, n = Canvas(), i * 0.8 + 0.3, 4
    pts = []
    for k in range(61):
        t = k / 60
        x, y = (t - 0.5) * (40 if i % 2 else 32), math.sin(t * n * math.tau) * 9
        pts.append((OX + x * math.cos(a) - y * math.sin(a), OY + x * math.sin(a) + y * math.cos(a)))
    for r, tone in ((3.4, INK), (2.4, BRONZE)):
        for p, q in zip(pts, pts[1:]):
            near_line(c, *p, *q, r, tone)
    for p, q in zip(pts, pts[1:]):
        near_line(c, p[0] - 0.6, p[1] - 0.6, q[0] - 0.6, q[1] - 0.6, 1.3, SHINE)
    return c


def star(i):
    c, a, r = Canvas(), i * 0.31 - 1.57, (20, 18, 14, 9)[i]
    for share, tone in ((1, ORANGE), (0.78, YOLK), (0.44, WHITE)):
        c.poly([(OX + math.cos(a + k * math.pi / 5) * r * share * (1 if k % 2 == 0 else 0.48), OY + math.sin(a + k * math.pi / 5) * r * share * (1 if k % 2 == 0 else 0.48)) for k in range(10)], tone)
    c.ink(INK)
    return c


def tin(i):
    """Pieces of the toy: a foot, a crest, a plate of its back, its jaw."""
    c = Canvas()
    if i == 0:
        Part(c, 0.5).line((-4, -14), (0, 2), 7, STEEL).ball(4, 7, 15, 8, PALE, 3).done()
    elif i == 1:
        q = Part(c)
        tongue(q.s, OX - 14, OY + 12, -0.8, 40, 11, 6, (RED, ORANGE, AMBER))
        q.done()
    elif i == 2:
        Part(c, -0.6).ball(0, 0, 17, 12, BLUE, 3).ball(0, 0, 5, 5, BRASS).done()
    else:
        Part(c, 2.6).ball(0, 0, 18, 7, PALE, 3).done()
        for k in (-9, 0, 9):
            Part(c, 2.6).poly([(k - 4, -5), (k + 4, -5), (k, -13)], WHITE).done()
    c.ink(INK)
    return c


def puff(i):
    c, r = Canvas(), (9, 13, 14, 11, 6)[i]
    spots = ((-11, 1, 0.8), (10, 2, 0.86), (0, -5, 1.05))
    for share, d, tone in ((1, 0, DUSK), (0.86, -0.1, GREY), (0.62, -0.24, CREAM), (0.3, -0.4, WHITE)):
        for x, y, s in spots:
            disc(c, OX + x * (1 + i * 0.22) + d * r, OY + y - i * 2 + d * r, r * s * share, ((1, tone),), 0.9)
    c.ink(INK)
    return c


def main():
    clips = {'key': [(key, i) for i in range(13)]}
    clips.update({f'toy-{way}': [(toy, way, i) for i in range(6)] for way in ('side', 'front', 'back')})
    for name, maker, n in (('blast', blast, 8), ('gear', gear, 4), ('spring', spring, 4), ('star', star, 4), ('tin', tin, 4), ('puff', puff, 5)):
        clips[name] = [(maker, i) for i in range(n)]
    bake('toy-parade', clips)


if __name__ == '__main__':
    main()
