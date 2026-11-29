"""Measure every ranch frame's footprint (alpha > 32, native px around the foot origin) and compare the current ranch
contact shadow with the proposed pitch-correct one.
current : centre (bbox centre x, bbox bottom), rx .42 W, ry .13 W (decorateActor fallback)
proposed: centre x = lower-band mass centre, rx = half the lower-band width (clamped .25-.46 W), ry = rx * Q,
          centre y = bottom - (1 - FRONT) * ry, so only FRONT * ry shows in front of the nearest foot.
Q = sin(40 deg) * DEPTH (world footprint depth / width). Writes per-frame CSV, per-species summary and stats.
usage: measure_shadows.py REPO FRAMES_JSON OUTDIR"""
import csv, json, math, os, sys, statistics as st
import numpy as np
from PIL import Image
REPO, FR, OUT = sys.argv[1:4]
Q = math.sin(math.radians(40)) * 0.86
FRONT = 0.4
DEPTH_H = 0.35
LOWER = 0.30
frames = json.load(open(FR, encoding='utf-8'))
pages = {}
def page(p):
    if p not in pages: pages[p] = np.asarray(Image.open(os.path.join(REPO, p)).convert('RGBA').getchannel('A'))
    return pages[p]
def ellipse_stats(mask, ox, oy, s, cx, cy, rx, ry):
    """Fraction of the ellipse not covered by the body, and the part in front of (below) the bbox bottom; native units."""
    h, w = mask.shape
    # sample the ellipse on a grid at page resolution, mapped into the frame's page crop
    n = 0; exposed = 0
    xs = np.linspace(cx - rx, cx + rx, 61); ys = np.linspace(cy - ry, cy + ry, 41)
    X, Y = np.meshgrid(xs, ys); inside = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2 <= 1
    px = np.round(X * s + ox).astype(int); py = np.round(Y * s + oy).astype(int)
    ok = (px >= 0) & (px < w) & (py >= 0) & (py < h)
    covered = np.zeros_like(inside); covered[ok] = mask[py[ok], px[ok]]
    n = inside.sum(); exposed = (inside & ~covered).sum()
    return float(exposed / max(1, n))
rows = []
for f in frames:
    A = page(f['page']); x, y, w, h = f['rect']; crop = A[y:y + h, x:x + w] > 32
    if f['mirror']: crop = crop[:, ::-1]
    if not crop.any(): continue
    s = f['scale']; tx, ty = f['trimXY']; oxs, oys = f['origin']
    if f['mirror']: tx = None
    ys_, xs_ = np.nonzero(crop)
    # native coordinates relative to the foot origin; origin in crop px
    ox = (oxs - f['trimXY'][0]) if not f['mirror'] else (w - 1 - (oxs - f['trimXY'][0]))
    oy = oys - ty
    nx = (xs_ - ox) / s; ny = (ys_ - oy) / s
    l, r, t, b = nx.min(), nx.max() + 1 / s, ny.min(), ny.max() + 1 / s
    W, H = r - l, b - t
    lb = ny >= b - LOWER * H; cb = ny >= b - max(0.08 * H, 1)
    lw = nx[lb].max() - nx[lb].min() + 1 / s; lcx = float(nx[lb].mean())
    ccx = float(nx[cb].mean()); cw = nx[cb].max() - nx[cb].min() + 1 / s
    cur = dict(cx=(l + r) / 2, cy=b, rx=.42 * W, ry=max(.13 * W, 1 / s))
    lift = max(0.0, -b); k = 1 / (1 + lift / max(H, 1))
    rx = min(max(lw / 2, .25 * W), .46 * W) * k; ry = max(min(rx * Q, DEPTH_H * H), 2.0)
    new = dict(cx=lcx, cy=max(b, 0.0) - (1 - FRONT) * ry, rx=rx, ry=ry)
    mask_full = crop
    e_cur = ellipse_stats(mask_full, ox, oy, s, **cur); e_new = ellipse_stats(mask_full, ox, oy, s, **new)
    rows.append(dict(speciesId=f['speciesId'], code=f['code'] or '', src=f['src'], seq=f['seq'], idx=f['idx'], W=round(W, 2), H=round(H, 2),
        bottom=round(b, 2), lowerW=round(lw / W, 3), lowerLat=round((lcx - (l + r) / 2) / W, 3), contactW=round(cw / W, 3), lateral=round((ccx - (l + r) / 2) / W, 3),
        curRatio=round(cur['ry'] / cur['rx'], 3), curFront=round(cur['ry'], 2), curFrontPctH=round(cur['ry'] / H, 3), curExposed=round(e_cur, 3),
        newRx=round(rx, 2), newRy=round(ry, 2), newFront=round(FRONT * ry, 2), newFrontPctH=round(FRONT * ry / H, 3), newExposed=round(e_new, 3)))
os.makedirs(OUT, exist_ok=True)
with open(os.path.join(OUT, 'SHADOW_FRAMES.csv'), 'w', newline='', encoding='utf-8-sig') as fh:
    wr = csv.DictWriter(fh, fieldnames=list(rows[0])); wr.writeheader(); wr.writerows(rows)
by = {}
for r in rows: by.setdefault(r['speciesId'], []).append(r)
summary = []
for sp, rs in sorted(by.items()):
    med = lambda k: round(st.median(x[k] for x in rs), 3)
    summary.append(dict(speciesId=sp, code=rs[0]['code'], src=rs[0]['src'], frames=len(rs), W=med('W'), H=med('H'), lowerW=med('lowerW'), lateral=med('lateral'),
        maxAbsLateral=round(max(abs(x['lateral']) for x in rs), 3), bottomMin=round(min(x['bottom'] for x in rs), 2), bottomMax=round(max(x['bottom'] for x in rs), 2),
        curFrontPctH=med('curFrontPctH'), curExposed=med('curExposed'), newFrontPctH=med('newFrontPctH'), newExposed=med('newExposed')))
with open(os.path.join(OUT, 'SHADOW_SPECIES.csv'), 'w', newline='', encoding='utf-8-sig') as fh:
    wr = csv.DictWriter(fh, fieldnames=list(summary[0])); wr.writeheader(); wr.writerows(summary)
def dist(k, src=None):
    v = [r[k] for r in rows if src is None or r['src'] == src]
    q = np.percentile(v, [10, 50, 90]); return [round(float(x), 3) for x in q]
stats = {'frames': len(rows), 'species': len(by), 'Q': round(Q, 3), 'FRONT': FRONT,
         'curExposed p10/50/90': dist('curExposed'), 'newExposed p10/50/90': dist('newExposed'),
         'curFrontPctH': dist('curFrontPctH'), 'newFrontPctH': dist('newFrontPctH'),
         'lowerW/W': dist('lowerW'), 'lateral/W': dist('lateral'), 'bottom(native px from origin)': dist('bottom'),
         'floating frames (bottom < -1 px)': sum(1 for r in rows if r['bottom'] < -1), 'sunk frames (bottom > 1 px)': sum(1 for r in rows if r['bottom'] > 1),
         'lateral > .12 W species': [s['code'] or s['speciesId'] for s in summary if abs(s['lateral']) > .12]}
json.dump(stats, open(os.path.join(OUT, 'SHADOW_STATS.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps(stats, ensure_ascii=False, indent=1))
