"""Old vs new footprint ellipse on the live idle frame of the species whose table rows moved most.
usage: compare_sheet.py REPO FRAMES_JSON OLD_TABLE NEW_TABLE OUT_PNG [N]"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
REPO, FR, OLD, NEW, OUT = sys.argv[1:6]
N = int(sys.argv[6]) if len(sys.argv) > 6 else 12
frames = json.load(open(FR, encoding='utf-8'))
old = json.load(open(OLD, encoding='utf-8')); new = json.load(open(NEW, encoding='utf-8'))
row = lambda t: {(r[0], r[1]): r[2:] for r in t['rows']}
A, B = row(old), row(new); D = [0, .92]
Q = math.sin(math.radians(40)) * .86; FRONT = .4
first = {}
for f in frames:
    if f['idx'] == 0: first.setdefault((f['speciesId'], f['seq']), f)
moved = sorted(first, key=lambda k: -abs(A.get(k, D)[0] - B.get(k, D)[0]))
picked, seen = [], set()
for k in moved:
    if k[0] in seen: continue
    seen.add(k[0]); picked.append(k)
    if len(picked) == N: break
Z = 6; CELL = 300; cols = 4; rows_n = math.ceil(len(picked) / cols)
sheet = Image.new('RGB', (cols * CELL, rows_n * CELL), (120, 150, 110))
for i, k in enumerate(picked):
    f = first[k]; page = Image.open(os.path.join(REPO, f['page'])).convert('RGBA')
    x, y, w, h = f['rect']; crop = page.crop((x, y, x + w, y + h)); s = f['scale']
    a = np.asarray(crop.getchannel('A')) > 32; ys, xs = np.nonzero(a)
    ox = f['origin'][0] - f['trimXY'][0]; oy = f['origin'][1] - f['trimXY'][1]
    nx = (xs - ox) / s; ny = (ys - oy) / s
    l, r, t, b = nx.min(), nx.max() + 1 / s, ny.min(), ny.max() + 1 / s; W, H = r - l, b - t
    zoom = Z / s; img = crop.resize((max(1, round(w * zoom)), max(1, round(h * zoom))), Image.NEAREST)
    cell = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0)); gx, gy = CELL // 2, CELL - 70
    px = lambda vx, vy: (gx + vx * Z, gy + vy * Z)
    d = ImageDraw.Draw(cell)
    def ell(tab, colour):
        off, lw = tab.get(k, D)
        rx = min(max(lw / 2, .25), .46) * W; ry = max(min(rx * Q, .35 * H), 2)
        cx = (l + r) / 2 + off * W; cy = max(b, 0) - (1 - FRONT) * ry
        x0, y0 = px(cx - rx, cy - ry); x1, y1 = px(cx + rx, cy + ry)
        d.ellipse((x0, y0, x1, y1), outline=colour, width=3)
    ell(A, (230, 40, 40, 255)); ell(B, (40, 230, 90, 255))
    cell.alpha_composite(img, (round(gx - ox * zoom), round(gy - oy * zoom)))
    ImageDraw.Draw(cell).text((8, CELL - 40), f"{f['code'] or f['speciesId']} seq{k[1]}  old {A.get(k, D)[0]:+.2f}  new {B.get(k, D)[0]:+.2f}", fill=(255, 255, 255, 255))
    sheet.paste(cell, ((i % cols) * CELL, (i // cols) * CELL), cell)
sheet.save(OUT); print(OUT, len(picked))
