"""Floor colour of each live battle arena, for the ambient tint on fighters (vs5/battleArenaLight.js).

Reads the live picture of every arena (public-runtime/metadata/battle-original.v1.json), takes
the middle of the play area where fighters stand (x 20-80 %, y 30-85 %), drops the darkest and
brightest fifth (painted shadows, highlights, props) and prints the median colour and its
relative luminance. The JS table stores the derived tint; rerun this after an arena repaint.

usage: python -I scripts/qa/battle-light/measure_arena_floor.py   (cwd = repo root)
"""
import json
import numpy as np
from PIL import Image

meta = json.load(open('assets/production/public-runtime/metadata/battle-original.v1.json', encoding='utf-8'))
SHARE, B_MIN, B_MAX = 0.10, 0.88, 1.0
for field in meta['fields']:
    rgb = np.asarray(Image.open(field['frames'][0]['src']).convert('RGB')).astype(float) / 255
    h, w, _ = rgb.shape
    area = rgb[int(h * .30):int(h * .85), int(w * .20):int(w * .80)].reshape(-1, 3)
    lum = area @ np.array([.2126, .7152, .0722])
    lo, hi = np.percentile(lum, [20, 80])
    floor = np.median(area[(lum >= lo) & (lum <= hi)], axis=0)
    L = float(floor @ np.array([.2126, .7152, .0722]))
    bright = min(B_MAX, max(B_MIN, 0.86 + 0.3 * (L - 0.42)))
    tint = bright * (1 - SHARE + SHARE * floor / floor.max())
    hexv = ''.join(f'{round(255 * min(1, c)):02x}' for c in tint)
    print(f"{field['fieldId']}  floor {''.join(f'{round(255*c):02x}' for c in floor)}  L {L:.3f}  brightness {bright:.3f}  tint 0x{hexv}")
