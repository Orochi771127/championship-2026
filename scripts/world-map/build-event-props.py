# Packs the world map events' prop sheet, r2 (2026-12-01).
#
#   python scripts/world-map/build-event-props.py <3D renders folder> <Ninja Adventure pack folder> [out folder]
#
# The Owner chose "B" when asked whether the first pixel props clashed with the 3D hunt maps: the four
# landmarks (merchant, shrine, trial, spring) are now small 3D scenes rendered like the maps by
# build-event-props-3d.py (Blender, Kenney CC0 parts); the cursed chest stays pixel art, cut and
# recoloured here from the CC0 Ninja Adventure pack as in r1.
#
# Renders come at 32 px per Blender unit (twice the art px) and are halved with a box filter, so one art
# px is two world px like the maps' own texels.
# Feet: a standing prop stands on its front edge (the bottom row of its frame), `footWorldY` world px in front
# of the event's point, because nothing of a body-layer picture may lie below its feet: the map's ground draws
# over that part (measured 2026-12-01: the lower half of the first renders came out faded). The spring is
# `flat`: laid on the ground as a decal, its feet being the event's point, so a body in it draws over it.
#
# Output: world-events.png (one sheet, one texture), manifest.json, LICENSE.txt (both kits' CC0 notices).
import colorsys
import hashlib
import json
import math
import os
import sys
from PIL import Image

RENDERS, PACK = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else 'assets/production/props/world-events-r2'
KENNEY_LICENSE = sys.argv[4] if len(sys.argv) > 4 else None
os.makedirs(OUT, exist_ok=True)


def cut(path, box):
    """Crop, then keep only the largest connected sprite: a box on a tileset also catches bits of its neighbours."""
    image = Image.open(path).convert('RGBA').crop(box)
    w, h = image.size
    pixels = image.load()
    label = [[-1] * w for _ in range(h)]
    sizes = []
    for y0 in range(h):
        for x0 in range(w):
            if pixels[x0, y0][3] == 0 or label[y0][x0] >= 0:
                continue
            stack, count = [(x0, y0)], 0
            label[y0][x0] = len(sizes)
            while stack:
                x, y = stack.pop(); count += 1
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and pixels[nx, ny][3] > 0 and label[ny][nx] < 0:
                            label[ny][nx] = len(sizes); stack.append((nx, ny))
            sizes.append(count)
    keep = sizes.index(max(sizes)) if sizes else -1
    for y in range(h):
        for x in range(w):
            if label[y][x] != keep:
                pixels[x, y] = (0, 0, 0, 0)
    bbox = image.getbbox()
    return image.crop(bbox) if bbox else image


def recolour(image, rule):
    out = image.copy()
    pixels = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = pixels[x, y]
            if a == 0:
                continue
            h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            new = rule(h * 360, l, s)
            if new:
                nr, ng, nb = colorsys.hls_to_rgb(new[0] / 360, new[1], new[2])
                pixels[x, y] = (round(nr * 255), round(ng * 255), round(nb * 255), a)
    return out


# Red lid and body to a deep violet; gold trim to a sickly yellow-green.
def to_cursed(h, l, s):
    if (h <= 18 or h >= 330) and s > 0.3:
        return (282, l * 0.9, min(1, s * 0.85))
    if 30 <= h <= 60 and s > 0.3:
        return (78, l, s * 0.8)
    return None


renders = json.load(open(os.path.join(RENDERS, 'renders.json')))
meta = renders['_meta']
frames = {}
for key in ('shrine', 'trial', 'spring', 'spring-dry', 'merchant'):
    info = renders[key]
    image = Image.open(os.path.join(RENDERS, f'{key}.png')).convert('RGBA')
    image = image.reduce(2)                                    # 32 -> 16 px per unit: one art px = 2 world px
    # Drop the faintest shadow fringe so the crop stays tight.
    alpha = image.getchannel('A').point(lambda a: 0 if a < 10 else a)
    image.putalpha(alpha)
    left, top, right, bottom = image.getbbox()
    centre = [round(info['anchor'][0] / 2 - left, 1), round(info['anchor'][1] / 2 - top, 1)]
    row = {'bakedShadow': True, 'source': f'3D render by scripts/world-map/build-event-props-3d.py ({key}), Kenney CC0 parts'}
    if info.get('flat'):
        row |= {'feet': centre, 'flat': True}
    else:
        # On flat ground a world px is a screen px, so the bottom row lies (h - centre y) art px in front.
        row |= {'feet': [centre[0], bottom - top], 'footWorldY': round((bottom - top - centre[1]) * 2, 1)}
    frames[key] = (image.crop((left, top, right, bottom)), row)

chest = os.path.join(PACK, 'Items', 'Treasure', 'BigTreasureChest.png')
for key, box in (('cursed', (0, 0, 16, 14)), ('cursed-open', (16, 0, 32, 14))):
    image = recolour(cut(chest, box), to_cursed)
    frames[key] = (image, {'feet': [image.width / 2, image.height - 1], 'bakedShadow': False,
                           'source': f'Ninja Adventure Items/Treasure/BigTreasureChest.png {"left" if key == "cursed" else "right"} frame, red to violet, gold to green'})

gap = 2
width = sum(image.width for image, _ in frames.values()) + gap * (len(frames) + 1)
height = max(image.height for image, _ in frames.values()) + gap * 2
sheet = Image.new('RGBA', (width, height), (0, 0, 0, 0))
x, rows = gap, []
for key, (image, row) in frames.items():
    sheet.alpha_composite(image, (x, gap))
    rows.append({'key': key, 'rect': [x, gap, image.width, image.height], **row})
    x += image.width + gap
sheet_path = os.path.join(OUT, 'world-events.png')
sheet.save(sheet_path, optimize=True)

notice = ['World map event props (art:props:world-events:r2). Both sources are CC0 1.0 (public domain dedication):',
          'https://creativecommons.org/publicdomain/zero/1.0/', '',
          '- 3D parts: Kenney (www.kenney.nl): Survival Kit 2.0, Fantasy Town Kit, Graveyard Kit, Nature Kit.',
          '- Cursed chest pixels: "Ninja Adventure" asset pack by pixel-boy (https://pixel-boy.itch.io/ninja-adventure-asset-pack).',
          '', 'Attribution is not required by either licence; it is recorded here.', '']
for path in filter(None, [KENNEY_LICENSE, os.path.join(PACK, 'LICENSE.txt')]):
    notice += ['=' * 60, f'Copy of {os.path.basename(os.path.dirname(path)) or path}/LICENSE.txt:', open(path, encoding='utf-8', errors='replace').read().strip(), '']
open(os.path.join(OUT, 'LICENSE.txt'), 'w', encoding='utf-8', newline='\n').write('\n'.join(notice))

digest = hashlib.sha256(open(sheet_path, 'rb').read()).hexdigest()
manifest = {
    'id': 'art:props:world-events:r2',
    'rightsStatus': 'LICENSED',
    'license': 'CC0-1.0',
    'licenseFile': f'{OUT}/LICENSE.txt',
    'provenance': ('Merchant, shrine, trial and spring: 3D renders made by scripts/world-map/build-event-props-3d.py (Blender 5.2, Cycles) from parts of '
                   'Kenney\'s CC0 kits (Survival Kit 2.0, Fantasy Town Kit, Graveyard Kit, Nature Kit; downloaded 2026-12-01 from kenney.nl through the free download), '
                   'composed, recoloured toward the hunt maps\' warm stone and lit with the hunt maps\' camera and sun; water, mud and flames are modelled in the script. '
                   'Cursed chest: CC0 pixel art from the Ninja Adventure pack by pixel-boy (the same archive as art:characters:field-minions-cc0:r1), recoloured. '
                   'Packed by scripts/world-map/build-event-props.py. Attribution is not required; the sources are recorded here.'),
    'sourceArchives': [
        {'file': 'kenney_survival-kit.zip', 'bytes': 1948174},
        {'file': 'kenney_fantasy-town-kit.zip', 'bytes': 3854691},
        {'file': 'kenney_graveyard-kit.zip', 'bytes': 3623408},
        {'file': 'kenney_nature-kit.zip', 'bytes': 10537521},
        {'file': 'Ninja Adventure - Asset Pack.zip', 'bytes': 94022790, 'sha256': '95a06f4fdcfd1882f061a45ff313b7c905dbe2de1e8512b281d7937df62a7b15'}
    ],
    'ownerApproval': ('Owner 2026-12-01: 「請繼續下一批那些地圖事件如果有需要可以找免費美術資源」 (map events; free art may be used); '
                      'asked whether the pixel props clashed with the maps, chose 「B」 (landmarks in 3D, the cursed chest stays pixel art); 「可以下載素材」 (downloads allowed).'),
    'aiGenerated': False,
    'scope': 'World map survival mode only: the props of map events (spring, merchant, shrine, cursed chest, trial).',
    'layout': {'worldPxPerArtPx': 2, 'camera': {'kind': 'ORTHOGRAPHIC', 'elevationDegrees': meta['elevationDegrees'], 'artPxPerUnit': meta['pxPerUnit'] // 2}, 'frames': rows},
    'files': [{'path': f'{OUT}/world-events.png', 'key': 'world-events', 'size': [width, height], 'sha256': digest}]
}
with open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8', newline='\n') as handle:
    json.dump(manifest, handle, ensure_ascii=False, indent=2)
    handle.write('\n')
print(width, 'x', height, digest[:12], json.dumps([[r['key'], r['rect'], r['feet'], r.get('footWorldY'), r.get('flat', False)] for r in rows]))
