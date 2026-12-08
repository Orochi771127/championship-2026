"""Pack the BM04 tide pilot art (Owner 2026-12-08: the lagoon floods all over but for seven round daises,
which rise as the tide warns; coral walls rise with them; ice moves freeze the flood into floes).

    python scripts/battle-canvas/tide_bm04_pack.py --work <dir with the Blender renders> [--out <asset dir>]

Inputs: the renders and render.json of tide_bm04_blender.py, and the live lagoon picture with its water
mask (bm04-island-polish-r2).  Writes:

  pieces.webp    one atlas: each dais (whole, its shadow, five frames rising out of the water), each coral wall
                 (intact, cracked, rubble, its shadow, five frames rising), the floe tiles (slab and top)
  flood.webp     the whole play area under the sea, half size: deep blue over the lagoon, lighter over the
                 drowned beaches and shores, so the island still shows faintly through it
  waves.webp     a 256 px tile of white wave dashes the game scrolls slowly over the flood
  manifest.json  where each piece sits in the atlas and in the world (base pixels = game pixels)
"""
import argparse
import hashlib
import json
import math
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
LAGOON = ROOT / 'assets/production/battle/bm04-island-polish-r2'
OUT = ROOT / 'assets/production/battle/bm04-tide-r1'
PAD = 2
ATLAS_W = 2048


def trimmed(path, box):
    """The render's pixels cut to what is not transparent, and where that sits in the world."""
    image = np.array(Image.open(path).convert('RGBA'))
    ys, xs = np.nonzero(image[..., 3] > 2)
    if not len(xs):
        raise SystemExit(f'empty render {path}')
    x0, y0, x1, y1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
    return image[y0:y1, x0:x1], int(box[0] + x0), int(box[1] + y0)


def pack(items):
    """Shelf packing, tallest first."""
    order = sorted(items, key=lambda it: -it[1].shape[0])
    x, y, shelf, placed = 0, 0, 0, {}
    for name, pixels, wx, wy in order:
        h, w = pixels.shape[:2]
        if x + w + PAD > ATLAS_W:
            x, y, shelf = 0, y + shelf, 0
        placed[name] = (x, y, pixels, wx, wy)
        x += w + PAD
        shelf = max(shelf, h + PAD)
    height = y + shelf
    atlas = np.zeros((height, ATLAS_W, 4), np.uint8)
    frames = {}
    for name, (ax, ay, pixels, wx, wy) in placed.items():
        h, w = pixels.shape[:2]
        atlas[ay:ay + h, ax:ax + w] = pixels
        frames[name] = {'x': int(ax), 'y': int(ay), 'w': int(w), 'h': int(h), 'worldX': wx, 'worldY': wy}
    return atlas, frames


def flood():
    """The play area under the sea, at half size (one picture pixel = two base pixels)."""
    base = np.array(Image.open(LAGOON / 'base.webp').convert('RGB')).astype(np.float32)
    half = cv2.resize(base, (832, 544), interpolation=cv2.INTER_AREA)
    mask = np.array(Image.open(LAGOON / 'water-mask.webp').convert('RGBA'))[..., 3].astype(np.float32) / 244.0
    water = cv2.GaussianBlur((mask > .5).astype(np.float32), (0, 0), 2.0)
    # How far into the land a point lies: the drowned beaches are shallow sea, the land behind them a little deeper.
    land = (mask <= .5).astype(np.uint8)
    inland = np.clip(cv2.distanceTransform(land, cv2.DIST_L2, 5) / 26.0, 0, 1)
    shallow = (1 - water) * (1 - .45 * inland)
    # The island's own shapes, washed out: what lies under the water shows only as soft light and dark.
    under = cv2.GaussianBlur(half, (0, 0), 4.0)
    lum = under @ np.array([.3, .55, .15], np.float32)
    lum = (lum - lum.mean()) / (lum.std() + 1e-6)
    rng = np.random.default_rng(11)
    noise = cv2.GaussianBlur(rng.standard_normal(half.shape[:2]).astype(np.float32), (0, 0), 22.0)
    noise /= np.abs(noise).max() + 1e-6
    deep = np.array([22, 86, 142], np.float32)      # the open sea of the reference: a deep, clean blue
    shoal = np.array([46, 150, 172], np.float32)    # turquoise over drowned sand
    rgb = deep * (1 - shallow[..., None]) + shoal * shallow[..., None]
    rgb *= (1 + .07 * np.clip(lum, -2, 2) + .04 * noise)[..., None]
    # Long, faint swells; the white dashes on top are a separate tile that moves.
    yy, xx = np.mgrid[0:half.shape[0], 0:half.shape[1]].astype(np.float32)
    swell = np.sin(xx * .045 + yy * .11 + noise * 5.0)
    rgb *= (1 + .035 * swell)[..., None]
    alpha = .95 - .04 * shallow                    # the island only hints through: the whole field reads as sea
    return np.dstack([np.clip(rgb, 0, 255), np.clip(alpha, 0, 1) * 255]).astype(np.uint8)


def waves(size=256, count=16, seed=5):
    """White wave dashes, tileable: short, slightly bent strokes with soft ends, as on open water."""
    up = 4
    canvas = np.zeros((size * up, size * up), np.float32)
    rng = np.random.default_rng(seed)
    for _ in range(count):
        cx, cy = rng.uniform(0, size), rng.uniform(0, size)
        length = rng.uniform(26, 50)
        bend = rng.uniform(.08, .2)
        width = rng.uniform(.9, 1.5)
        steps = 60
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                for i in range(steps + 1):
                    t = i / steps - .5
                    px = cx + dx + t * length
                    py = cy + dy - bend * length * (.25 - t * t)
                    fade = math.sin((i / steps) * math.pi) ** .8
                    cv2.circle(canvas, (int(px * up), int(py * up)), max(1, int(width * up * fade)), 1.0, -1, cv2.LINE_AA)
    alpha = cv2.resize(canvas, (size, size), interpolation=cv2.INTER_AREA)
    alpha = np.clip(alpha, 0, 1) * .85
    rgb = np.empty((size, size, 3), np.float32)
    rgb[...] = (236, 248, 252)
    return np.dstack([rgb, alpha * 255]).astype(np.uint8)


def foam_ring(rx=150, ry=118, seed=3):
    """The broken white ring where a dais or a wall meets the sea; the game scales it to each one."""
    w, h = 2 * rx + 24, 2 * ry + 24
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dx, dy = (xx - w / 2) / rx, (yy - h / 2) / ry
    rad = np.sqrt(dx * dx + dy * dy)
    ang = np.arctan2(dy, dx)
    rng = np.random.default_rng(seed)
    wob = sum(rng.uniform(.01, .025) * np.sin(k * ang + rng.uniform(0, 6.3)) for k in (5, 9, 14, 23))
    band = np.exp(-((rad - 1 - wob) / .045) ** 2)
    outer = np.exp(-((rad - 1.09 - wob * 1.4) / .03) ** 2) * (np.sin(ang * 17 + 1.3) > .1)
    lace = .55 + .45 * np.sin(ang * 31 + 4 * wob * 31)
    alpha = np.clip(band * lace + .6 * outer, 0, 1) * .9
    rgb = np.empty((h, w, 3), np.float32)
    rgb[...] = (240, 250, 252)
    return np.dstack([rgb, alpha * 255]).astype(np.uint8)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--work', required=True)
    parser.add_argument('--out', default=str(OUT))
    args = parser.parse_args()
    work, out = Path(args.work), Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    meta = json.loads((work / 'render.json').read_text())
    renders = meta['renders']
    items = []
    for name in sorted(renders):
        pixels, wx, wy = trimmed(work / f'{name}.png', renders[name])
        items.append((name, pixels, wx, wy))
    ring = foam_ring()
    half = ring.shape[0] // 2
    # The back half goes under a dais, the front half over its foot, so the ring wraps round it.
    items += [('foam-back', ring[:half], 0, 0), ('foam-front', ring[half:], 0, half)]
    atlas, frames = pack(items)
    for name in ('foam-back', 'foam-front'):
        frames[name].update({'rx': 150, 'ry': 118, 'ringW': int(ring.shape[1]), 'ringH': int(ring.shape[0])})
    for k, f in enumerate(meta['floes']):
        for part in ('slab', 'top'):
            frame = frames[f'floe-{k}-{part}']
            frame['offsetX'] = frame['worldX'] - f['x']     # from the centre of the cell it is drawn on
            frame['offsetY'] = frame['worldY'] - f['y']
    Image.fromarray(atlas).save(out / 'pieces.webp', 'WEBP', quality=90, method=6, alpha_quality=100)
    Image.fromarray(flood()).save(out / 'flood.webp', 'WEBP', quality=86, method=6, alpha_quality=100)
    Image.fromarray(waves()).save(out / 'waves.webp', 'WEBP', quality=90, method=6, alpha_quality=100)
    rel = lambda name: f'assets/production/battle/bm04-tide-r1/{name}'
    rise_frames = 1 + max(int(n.rsplit('-', 1)[1]) for n in renders if '-rise-' in n)
    manifest = {
        'schemaVersion': 2,
        'assetId': 'art:battle:original-opus:v1:bm04-tide-r1',
        'fieldId': 'field_bm04_01',
        'rights': {'status': 'PROJECT_ORIGINAL', 'romDerivedPixels': False,
                   'authority': 'Blender 5.2 kit render (scripts/battle-canvas/tide_bm04_blender.py) and the arena\'s own lagoon picture'},
        'sourceBlend': rel('tide-master.blend'),
        'pieces': {'src': rel('pieces.webp'), 'sha256': sha(out / 'pieces.webp'), 'width': int(atlas.shape[1]), 'height': int(atlas.shape[0]), 'frames': frames},
        'flood': {'src': rel('flood.webp'), 'sha256': sha(out / 'flood.webp'), 'scale': 2},
        'waves': {'src': rel('waves.webp'), 'sha256': sha(out / 'waves.webp'), 'tile': 256},
        'riseFrames': rise_frames,
        'daises': meta['daises'],
        'walls': meta['walls'],
        'floes': {'count': len(meta['floes']), 'whole': 6},   # tiles 0-5 whole ice, the rest cracking (FLOE_WHOLE in the Blender script)
        'note': 'A dais\'s walkable top shows on its own cells; its faces hang below them to the water. dais-<id>-rise-<j> is the dais j/riseFrames of the way out of the water. Floe tiles are drawn at a cell centre plus offset: every slab, then every top.',
    }
    (out / 'manifest.json').write_text(json.dumps(manifest, indent=1) + '\n', encoding='utf8', newline='\n')
    # The game reads its own copy as a module: a published JSON would need every key allowlisted, and the provenance
    # manifest stays out of the published site. Frames: [atlasX, atlasY, width, height, worldX, worldY].
    compact = {name: [f['x'], f['y'], f['w'], f['h'], f['worldX'], f['worldY']] for name, f in sorted(frames.items())}
    floe_offsets = [[frames[f'floe-{k}-{part}']['offsetX'], frames[f'floe-{k}-{part}']['offsetY']]
                    for k in range(len(meta['floes'])) for part in ('slab', 'top')]
    data = {
        'pieces': {key: manifest['pieces'][key] for key in ('src', 'sha256', 'width', 'height')},
        'flood': manifest['flood'],
        'waves': manifest['waves'],
        'riseFrames': rise_frames,
        'daises': {k: {'x': v['x'], 'y': v['y'], 'r': v['r'], 'face': round(v['face'], 2)} for k, v in meta['daises'].items()},
        'floes': {'count': len(meta['floes']), 'whole': 6, 'offsets': floe_offsets},
        'foam': {'rx': 150, 'ry': 118},
        'frames': compact,
    }
    module = ('// Generated by scripts/battle-canvas/tide_bm04_pack.py from the Blender renders of tide_bm04_blender.py:\n'
              "// the BM04 tide pilot's daises, coral walls, floe tiles and foam ring (one atlas), the flood and its waves.\n"
              '// Frames are [atlasX, atlasY, width, height, worldX, worldY] in base pixels (= game pixels, landscape);\n'
              '// floe offsets are [slab, top] pairs from the centre of the cell a tile is drawn on.\n'
              f'export const RELAY_TIDE_ART = Object.freeze({json.dumps(data, separators=(",", ":"))});\n')
    (ROOT / 'src/championship/presentation/dataArena/dataArenaRelayTideArtData.js').write_text(module, encoding='utf8', newline='\n')
    print('TIDE_PACKED', atlas.shape, len(frames), (out / 'pieces.webp').stat().st_size, (out / 'flood.webp').stat().st_size, (out / 'waves.webp').stat().st_size)


if __name__ == '__main__':
    main()
