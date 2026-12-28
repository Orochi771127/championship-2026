"""Bakes the two swinging tails of the 3v3 moves 鋼尾甩擊 (pb-153) and 水尾甩擊 (pb-012) into the pixel part pack `sweep-tails`.

    python scripts/vfx/specials/bake_sweep_tails.py      then: python scripts/vfx/encode_pb_pixel_parts_webp.py

Both are drawn for a blow to the right; the pivot is the root, at the hip of the partner. The arena turns the picture with the aim.
  steel-raise       plates close up behind the body, draw back and start to swing (7)
  steel-sweep       the tail comes round with its blade first (4), stands at the end (1), goes to pieces (3); 8
  steel-clang       iron on something hard: rays and hot chips (6)
  plate             one torn plate, turning (4)
  water-raise       water winds up behind the body, draws back and starts to swing (7)
  water-sweep       the same blow in water with a fluke at its end and a sheet of water behind it; 8
  water-splash      the wave it leaves on the foe (7)
"""
import math
import random

import numpy as np

from breakup import shards
from pixel_kit import OX, OY, XX, YY, Canvas, bake, disc, near_line, ray, rgb, tongue

INK, DEEP, IRON, STEEL, SILVER, PALE, WHITE = rgb('161c2c', '333f5a', '5a6c8a', '8a9fbc', 'b6c8dc', 'e0ebf5', 'ffffff')
RUST, AMBER, HOT = rgb('a8481c', 'ff9a2e', 'ffe68a')
SEA, NAVY, BLUE, SKY, AQUA, FOAM = rgb('0c2450', '1446a0', '1f7fd8', '46b4f0', '8ee0fa', 'dcf8ff')
FLAT = 0.8

# angle of the root, how far the rest hangs back behind it, share of the length
RAISE = ((-196, 40, 0.34), (-186, 60, 0.62), (-176, 74, 0.86), (-168, 80, 1), (-172, 84, 1), (-180, 70, 1), (-96, 74, 1))
SWEEP = ((-30, 62, 1), (28, 38, 1), (62, 6, 1), (76, -18, 1), (80, -26, 1), (81, -28, 1), (82, -28, 1), (82, -28, 1))


def spine(pose, long, n=60):
    """Points from the root to the tip: x, y, angle on the screen, place 0..1."""
    root, lag, share = pose
    x, y, pts = OX, OY, []
    for k in range(n + 1):
        t = k / n
        a = math.radians(root - lag * t ** 1.25)
        dx, dy = math.cos(a), math.sin(a) * FLAT
        pts.append((x, y, math.atan2(dy, dx), t))
        x, y = x + dx * long * share / n, y + dy * long * share / n
    return pts


def side(p, w):
    return p[0] - math.sin(p[2]) * w, p[1] + math.cos(p[2]) * w


def strip(c, pts, lo, hi, tone):
    if len(pts) > 1:
        c.poly([side(p, lo(p[3])) for p in pts] + [side(p, hi(p[3])) for p in pts[::-1]], tone)


def trail(c, pose, span, reach, thick, tones, seed, ragged=0.0):
    """What the tip leaves in the air: a crescent that is full at the tip and thin where it began."""
    tip = spine(pose, reach)[-1]
    end = math.atan2((tip[1] - OY) / FLAT, tip[0] - OX)
    far = math.hypot(tip[0] - OX, (tip[1] - OY) / FLAT)
    a, d = np.arctan2((YY - OY) / FLAT, XX - OX), np.hypot(XX - OX, (YY - OY) / FLAT)
    q = 1 - ((end - a) % math.tau) / span
    on = (q > 0) & (q < 1)
    edge = far + 5 + ragged * (np.sin(a * 17 + seed) + 0.6 * np.sin(a * 31 + seed * 2))
    for share, off, tone in tones:
        w = thick * share * np.clip(q, 0, 1) ** 0.9
        c.put(on & (d < edge - off * np.clip(q, 0, 1)) & (d > far + 5 - off * np.clip(q, 0, 1) - w), tone)


def lit(p):
    """1 when the left side of the way looks up to the light, -1 when the right side does."""
    return 1 if math.cos(p[2]) * -0.8 - math.sin(p[2]) * -0.5 > 0 else -1


def steel(pose, i=None, gone=0.0):
    c = Canvas()
    if i is not None and i < 5:
        span = (1.7, 1.9, 1.6, 1.0, 0.45)[i]
        trail(c, pose, span, 148, (44, 46, 36, 20, 8)[i], ((1, 0, IRON), (0.8, 2, STEEL), (0.52, 3, PALE), (0.26, 4, WHITE)), 2)
        c.ink(DEEP)
    pts = spine(pose, 148)
    body = [p for p in pts if p[3] <= 0.76]
    wide = lambda t: 16.5 - 7.5 * t
    lit_side = lit(pts[30])
    for k in range(3, len(body) - 1, 6):  # a row of spikes on its back
        p = body[k]
        s = lit_side
        root, tip = [side(body[j], s * wide(body[j][3]) * 0.8) for j in (max(0, k - 3), min(len(body) - 1, k + 3))], side(p, s * (wide(p[3]) + 13 - 5 * p[3]))
        tip = (tip[0] + math.cos(p[2]) * 5, tip[1] + math.sin(p[2]) * 5)
        far = (tip[0] + (tip[0] - p[0]) * 0.1, tip[1] + (tip[1] - p[1]) * 0.1)
        c.poly([side(body[max(0, k - 3)], s * wide(p[3]) * 0.8), far, side(body[min(len(body) - 1, k + 3)], s * wide(p[3]) * 0.8)], INK)
        c.poly([root[0], tip, root[1]], STEEL)
        c.poly([root[0], tip, ((root[0][0] + root[1][0]) / 2, (root[0][1] + root[1][1]) / 2)], PALE)
    s = lit_side
    lo, hi = lambda a, b: (lambda t: s * wide(t) * a), lambda a: (lambda t: s * wide(t) * a)
    strip(c, body, lambda t: -wide(t) - 1.8, lambda t: wide(t) + 1.8, INK)
    disc(c, OX, OY, 18.3, ((1, INK), (0.9, DEEP), (0.66, IRON), (0.4, STEEL)))
    for a, b, tone in ((-1, 1, DEEP), (-0.66, 1, IRON), (-0.24, 1, STEEL), (0.3, 0.92, SILVER), (0.56, 0.82, WHITE)):
        strip(c, body, lambda t, a=a: s * wide(t) * a, lambda t, b=b: s * wide(t) * b, tone)
    for k in range(5, len(body), 6):  # the seams between the plates, each with a bright lip and two rivets
        p, q = body[k], body[max(0, k - 1)]
        near_line(c, *side(p, wide(p[3])), *side(p, -wide(p[3])), 1.3, INK)
        near_line(c, *side(q, s * wide(q[3]) * 0.9), *side(q, -s * wide(q[3]) * 0.1), 0.8, PALE)
        r = body[max(0, k - 3)]
        disc(c, *side(r, -s * wide(r[3]) * 0.42), 1.7, ((1, INK), (0.6, SILVER)))
    # The blade at its end: a broad axe leaf, dark socket, a bright cutting edge in front.
    ends = [p for p in pts if p[3] >= 0.68]
    leaf = lambda t: 23 * math.sin(max(0.0, min(1.0, (t - 0.68) / 0.32)) ** 0.6 * math.pi) ** 0.8
    fore = 1
    for a, b, tone, more in ((-1, 1.2, INK, 2), (-1, 1.2, IRON, 0), (-0.5, 1.2, STEEL, 0), (0.1, 1.2, SILVER, 0), (0.66, 1.2, PALE, 0), (0.92, 1.2, WHITE, 0)):
        strip(c, ends, lambda t, a=a, m=more: fore * leaf(t) * a - fore * m, lambda t, b=b, m=more: fore * leaf(t) * b + fore * m, tone)
    near_line(c, *ends[2][:2], *ends[-4][:2], 1.1, DEEP)
    p = ends[1]
    for w, tone in ((7.4, INK), (5.6, IRON), (3.4, SILVER)):
        near_line(c, *side(p, 11), *side(p, -11), w * 0.62, tone)
    if gone:
        c.on &= shards(gone, 24, 7)
    c.ink(INK)
    return c


def clang(i):
    c, rng = Canvas(), random.Random(5)
    r = (40, 70, 84, 92, 98, 102)[i]
    if i < 3:
        for k in range(10):
            a = k / 10 * math.tau + 0.2
            ray(c, OX, OY, a, (4, 12, 40)[i], r * (1 if k % 2 else 0.66), (0.3, 0.2, 0.09)[i], (AMBER, HOT))
        disc(c, OX, OY, (24, 20, 0)[i] or 0.5, ((1, HOT), (0.7, WHITE)))
    for k in range(13):  # chips fly off with a glowing tail
        a, v = rng.uniform(0, math.tau), rng.uniform(0.6, 1.1)
        d = r * v
        x, y = OX + math.cos(a) * d, OY + math.sin(a) * d * 0.86 + 1.6 * i * i * 0.5
        long, w = (16, 18, 16, 12, 8, 5)[i], (3.4, 3.2, 2.8, 2.2, 1.7, 1.2)[i]
        for share, tone in ((1, RUST), (0.72, AMBER), (0.42, HOT)):
            near_line(c, x, y, x - math.cos(a) * long * share, y - math.sin(a) * long * share, w * share, tone)
    c.ink(INK)
    return c


def plate(i):
    c, a = Canvas(), i * math.pi / 4 + 0.3
    p = lambda x, y: (OX + math.cos(a) * x - math.sin(a) * y * (1, 0.7, 0.4, 0.75)[i], OY + math.sin(a) * x + math.cos(a) * y * (1, 0.7, 0.4, 0.75)[i])
    c.poly([p(-11, -7), p(6, -9), p(12, 0), p(7, 8), p(-10, 6)], IRON)
    c.poly([p(-11, -7), p(6, -9), p(12, 0), p(-8, 0)], SILVER)
    c.poly([p(-9, -6), p(5, -8), p(7, -5), p(-8, -3)], WHITE)
    c.ink(INK)
    return c


def water(pose, i=None, gone=0.0, beat=0.0):
    c, rng = Canvas(), random.Random(8)
    if i is not None and i < 6:
        span, thick = (1.6, 2.0, 2.0, 1.6, 1.1, 0.7)[i], (54, 64, 58, 42, 26, 12)[i]
        trail(c, pose, span, 146, thick, ((1, 0, NAVY), (0.88, 1, BLUE), (0.62, 2, SKY), (0.36, 3, AQUA), (0.18, 0, WHITE)), i * 1.3, 2.6)
        tip = spine(pose, 146)[-1]
        end = math.atan2((tip[1] - OY) / FLAT, tip[0] - OX)
        for k in range(16):  # drops thrown off its edge
            b, d = end - rng.uniform(0, span * 0.95), 150 + rng.uniform(4, 13 + 5 * i)
            x, y, r = OX + math.cos(b) * d, OY + math.sin(b) * d * FLAT, rng.uniform(2, 4.4) * (1 - i * 0.07)
            disc(c, x, y, r, ((1, BLUE), (0.72, AQUA), (0.34, WHITE)))
        c.ink(SEA)
    pts = spine(pose, 146)
    s = lit(pts[30])
    wide = lambda t: (19 - 10 * t) * (1 + 0.1 * math.sin(t * 15 - beat * math.tau)) if t < 0.86 else 0.5
    body = [p for p in pts if p[3] <= 0.84]
    if gone:  # it falls apart into drops where it was
        for k, q in enumerate(pts[::2]):
            for w in (-1, 1):
                size = rng.uniform(4, 9) * (1 - gone) * (1.2 if k % 3 else 0.7)
                x, y = side(q, w * rng.uniform(2, 13) * (1 + gone))
                if size > 1.2:
                    disc(c, x, y + 34 * gone * gone * rng.uniform(0.5, 1.2), size, ((1, BLUE), (0.74, SKY), (0.44, FOAM)))
        c.ink(SEA)
        return c
    strip(c, body, lambda t: -wide(t) - 2, lambda t: wide(t) + 2, SEA)
    disc(c, OX, OY, 20.5, ((1, SEA), (0.9, NAVY), (0.7, BLUE), (0.42, SKY)))
    for a, b, tone in ((-1, 1, NAVY), (-0.6, 1, BLUE), (0.02, 0.96, SKY), (0.42, 0.86, AQUA), (0.62, 0.78, WHITE)):
        strip(c, body, lambda t, a=a: s * wide(t) * a, lambda t, b=b: s * wide(t) * b, tone)
    for k in range(5):  # the stream winds round it: bright threads from one side to the other
        t0 = (k / 5 + beat / 5) % 1 * 0.8
        run = [p for p in body if t0 <= p[3] <= t0 + 0.13]
        for p, q in zip(run, run[1:]):
            u = (p[3] - t0) / 0.13
            near_line(c, *side(p, s * wide(p[3]) * (0.8 - 1.6 * u)), *side(q, s * wide(q[3]) * (0.8 - 1.6 * u - 0.1)), 1.9 * math.sin(math.pi * u) + 0.5, AQUA if k % 2 else FOAM)
    # The fluke: two broad lobes with a notch, ribs and a white edge.
    p = pts[int(len(pts) * 0.8)]
    tip = pts[-1]
    for tones, grow in (((SEA,), 2.2), ((NAVY, BLUE, SKY), 0)):
        for w in (-1, 1):
            tongue(c, *side(p, w * 2), tip[2] + w * 0.62, 50 + grow * 1.6, 14 + grow, w * 15, tones)
    for w in (-1, 1):
        for m, tone in ((0.5, AQUA), (0.86, FOAM)):
            a = tip[2] + w * m
            near_line(c, p[0] + math.cos(a) * 14, p[1] + math.sin(a) * 14, p[0] + math.cos(a + w * 0.12) * 36, p[1] + math.sin(a + w * 0.12) * 36, 1.2, tone)
    disc(c, *p[:2], 8, ((1, BLUE), (0.7, SKY), (0.34, FOAM)))
    c.ink(SEA)
    return c


def splash(i):
    """A wave thrown up by the blow: sheets of water of all lengths, one body from the edge to the light, drops ahead of them."""
    c, rng = Canvas(), random.Random(21)
    r = (40, 74, 96, 106, 112, 116, 118)[i]
    sheets, x = [], 0.0
    while x < math.tau - 0.2:
        w = rng.uniform(0.26, 0.6)
        up = 1 + 0.34 * -math.sin(x + w / 2)  # higher away from the floor
        sheets.append((x + w / 2, w * 0.62, up * rng.uniform(0.62, 1.05), rng.uniform(-16, 16)))
        x += w
    inner = r * (0, 0, 0.3, 0.52, 0.68, 0.8, 0.9)[i]
    for share, tone in ((1, NAVY), (0.88, BLUE), (0.66, SKY), (0.42, AQUA), (0.2, WHITE)):
        for a, w, h, curl in sheets:
            long, wide = max(4, r * h - inner) * (0.6 + 0.4 * share), r * w * share * (0.66, 0.6, 0.48, 0.36, 0.24, 0.15, 0.09)[i]
            tongue(c, OX + math.cos(a) * inner, OY + math.sin(a) * inner * 0.84, math.atan2(math.sin(a) * 0.84, math.cos(a)), long, wide, curl * r / 110, (tone,))
    if i < 2:
        disc(c, OX, OY, (26, 18)[i], ((1, AQUA), (0.7, WHITE)))
    for k in range(20):
        a, d = rng.uniform(0, math.tau), r * rng.uniform(0.8, 1.24)
        disc(c, OX + math.cos(a) * d, OY + math.sin(a) * d * 0.84 + i * i * 0.8, rng.uniform(2, 5.4) * (1 - i * 0.1), ((1, BLUE), (0.7, AQUA), (0.3, WHITE)))
    c.ink(SEA)
    return c


if __name__ == '__main__':
    bake('sweep-tails', {
        'steel-raise': [(steel, p) for p in RAISE],
        'steel-sweep': [(steel, p, i, max(0, i - 4) * 0.27) for i, p in enumerate(SWEEP)],
        'steel-clang': [(clang, i) for i in range(6)],
        'plate': [(plate, i) for i in range(4)],
        'water-raise': [(water, p, None, 0.0, i / 6) for i, p in enumerate(RAISE)],
        'water-sweep': [(water, p, i, max(0, i - 4) * 0.27, i * 0.3) for i, p in enumerate(SWEEP)],
        'water-splash': [(splash, i) for i in range(7)],
    })
