"""Bakes the one mark an ordinary attack leaves on the body it strikes into the pixel part pack `clear-hit`.

    python scripts/vfx/hits/bake_clear_hits.py             then: python scripts/vfx/encode_pb_pixel_parts_webp.py

Three shapes, three weights (-l light, -m medium, -h heavy), five frames each:
  bump   a star with 4, 6 or 8 points, drawn out along the blow; three headings (0 sideways, 1 slanting, 2 up and down)
  slash  one curved cut
  claw   three thin cuts side by side
The first frame is the full shape, because the hit-stop holds it. After that it opens in the middle, breaks into its
points and thins out: nothing fades, nothing stays. Two layers with the same frames: `rim` is grey and takes the
element's colour by tint (its dark outline too), `core` stays white. Frames: [x, y, w, h, pivotX, pivotY]; the pivot is
the point of contact. One art pixel is one pixel of a partner 80 pixels wide.
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[3] / 'assets/production/data-arena/pb-pixel-parts'
S, O = 144, 72
OUTLINE, DEEP, MID, LIGHT = 52, 142, 205, 255
PALE = (222, 230, 242)  # the shaded side of the white
yy, xx = np.mgrid[0:S, 0:S]
X, Y = xx + 0.5 - O, yy + 0.5 - O

# size against the full shape, how far the white reaches, how far it is open from the middle, how thin the points are
STAR = ((1.0, 0.66, 0.0, 2.0), (1.12, 0.50, 0.0, 2.4), (1.20, 0.0, 0.36, 2.6), (1.28, 0.0, 0.56, 4.0), (1.34, 0.0, 0.76, 6.0))
# radius, points, long and short points in turn, how thick the middle is, lines thrown out
BUMP = {'l': (19, 4, (1.0, 0.82), 0.38, 0), 'm': (27.5, 6, (1.0, 0.82, 0.92), 0.40, 0), 'h': (36, 8, (1.0, 0.68, 0.94, 0.68), 0.42, 4)}
# half the length of the cut, its thickness
CUT = {'l': (26.4, 11.6), 'm': (33.0, 14.4), 'h': (40.0, 17.4)}
# thickness, how much of it is white, how far it has moved on, how far it is open from the middle
SWEEP = ((1.0, 0.52, 0.0, 0.0), (0.92, 0.44, 0.10, 0.0), (0.62, 0.30, 0.20, 0.0), (0.40, 0.0, 0.28, 0.30), (0.24, 0.0, 0.34, 0.62))


def star(weight, heading, frame):
    radius, points, reach, middle, lines = BUMP[weight]
    size, white, hole, thin = STAR[frame]
    turn = heading * math.pi / 4
    u, v = X * math.cos(turn) + Y * math.sin(turn), -X * math.sin(turn) + Y * math.cos(turn)
    u = u / 1.16  # drawn out along the blow
    angle, far = np.arctan2(v, u), np.hypot(u, v)
    step = 2 * math.pi / points
    near = np.round(angle / step).astype(int) % points
    off = np.abs((angle / step + 0.5) % 1 - 0.5) * 2  # 0 at a point, 1 half-way to the next
    tip = np.array([reach[k % len(reach)] for k in range(points)])[near] * radius * size
    edge = middle * radius + (tip - middle * radius) * (1 - off) ** thin
    if hole:
        edge = np.where(off < 0.5, edge, 0)
    body = (far < edge) & (far > tip * hole)
    core = body & (far < edge * white)
    if lines and 1 <= frame <= 3:
        # Short lines thrown out between the points, ahead of the blow more than behind it.
        for k in range(lines):
            a = (k - (lines - 1) / 2) * step
            r0, r1 = radius * (0.72 + 0.20 * frame), radius * (1.16 + 0.12 * frame)
            du, dv = math.cos(a), math.sin(a)
            along, across = u * du + v * dv, np.abs(-u * dv + v * du)
            body |= (along > r0) & (along < r1) & (across < (1.0 if frame < 3 else 0.6))
    return body, core


def cut(length, thick, frame, shift=0.0):
    """A crescent from the upper back to the lower front, bulging forward."""
    width, white, on, gap = SWEEP[frame]
    turn = math.radians(52)
    u, v = X * math.cos(turn) + Y * math.sin(turn), X * math.sin(turn) - Y * math.cos(turn)  # along the cut, ahead of it
    s = u / length
    bow = length * 0.30 * (1 - s * s) - length * 0.16 + thick * on * 1.6 + shift
    half = np.where(np.abs(s) < 1, thick * width * 0.5 * np.clip(1 - np.abs(s) ** 2.2, 0, 1) ** 0.8, 0)
    away = np.abs(v - bow)
    body = (away < half) & (np.abs(s) >= gap)
    core = body & (np.abs(v - bow + half * 0.38) < half * white)
    return body, core


def paint(body, core):
    solid = body | core
    ring = np.zeros_like(solid)
    inner = np.ones_like(solid)
    for sy, sx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        near = np.roll(solid, (sy, sx), (0, 1))
        ring |= near & ~solid
        inner &= near
    rim, white = np.zeros((S, S, 4), np.uint8), np.zeros((S, S, 4), np.uint8)
    rim[ring] = (OUTLINE, OUTLINE, OUTLINE, 255)
    # Light from above left, as on the waves and the partners: bright on that side, deep on the other.
    lee = solid & ~(np.roll(solid, (-1, 0), (0, 1)) & np.roll(solid, (0, -1), (0, 1)) & np.roll(solid, (-2, -1), (0, 1)))
    lit = solid & ~(np.roll(solid, (1, 0), (0, 1)) & np.roll(solid, (0, 1), (0, 1)))
    for mask, tone in ((solid, MID), (solid & inner, LIGHT), (lit, LIGHT), (lee, DEEP)):
        rim[mask] = (tone, tone, tone, 255)
    white[core] = (255, 255, 255, 255)
    white[core & ~(np.roll(core, (-1, 0), (0, 1)) & np.roll(core, (0, -1), (0, 1)))] = (*PALE, 255)
    return rim, white


def main():
    frames, clips = [], {}

    def add(name, shapes):
        for layer, k in (('rim', 0), ('core', 1)):
            clips[f'{name}-{layer}'] = []
            for body, core in shapes:
                art = paint(body, core)[k]
                ys, xs = np.nonzero(art[..., 3])
                box = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1) if len(xs) else (O, O, O + 1, O + 1)
                clips[f'{name}-{layer}'].append(len(frames))
                frames.append((art[box[1]:box[3], box[0]:box[2]], O - int(box[0]), O - int(box[1])))

    for w in BUMP:
        for heading in range(3):
            add(f'bump-{w}{heading}', [star(w, heading, f) for f in range(5)])
        length, thick = CUT[w]
        add(f'slash-{w}', [cut(length, thick, f) for f in range(5)])
        rows = []
        for f in range(5):
            parts = [cut(length * k, thick * 0.52, f, shift * thick) for k, shift in ((0.74, -1.05), (0.92, 0.0), (0.74, 1.05))]
            rows.append((parts[0][0] | parts[1][0] | parts[2][0], parts[0][1] | parts[1][1] | parts[2][1]))
        add(f'claw-{w}', rows)

    width, x, y, shelf, at = 512, 0, 0, 0, {}
    for i in sorted(range(len(frames)), key=lambda k: -frames[k][0].shape[0]):
        h, w = frames[i][0].shape[:2]
        if x + w > width:
            x, y, shelf = 0, y + shelf + 1, 0
        at[i] = (x, y)
        x, shelf = x + w + 1, max(shelf, h)
    sheet, rows = np.zeros((y + shelf, width, 4), np.uint8), []
    for i, (art, px, py) in enumerate(frames):
        (fx, fy), (h, w) = at[i], art.shape[:2]
        sheet[fy:fy + h, fx:fx + w] = art
        rows.append([fx, fy, w, h, px, py])
    Image.fromarray(sheet, 'RGBA').save(OUT / 'clear-hit.png', optimize=True)
    (OUT / 'clear-hit.json').write_text(json.dumps({'frames': rows, 'clips': clips}, separators=(',', ':')), encoding='utf-8', newline='\n')
    print(len(rows), 'frames', sheet.shape[1], 'x', sheet.shape[0], {c: max(rows[i][2] for i in v) for c, v in clips.items() if c.endswith('rim')})


if __name__ == '__main__':
    main()
