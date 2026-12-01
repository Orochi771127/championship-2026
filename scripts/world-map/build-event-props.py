# Builds the world map events' prop sheet from the CC0 "Ninja Adventure" pack by pixel-boy (2026-12-01).
#
#   python scripts/world-map/build-event-props.py <pack folder> [out folder]
#
# The pack is CC0 1.0 (its LICENSE.txt is copied beside the sheet); it is the same pack the world map's
# minions come from, so the props share their look. Every frame is cut from the pack at the tile
# coordinates below; three are recoloured (written down in the manifest): the spring's sand becomes water,
# the cursed chest's red and gold become violet and sickly green. Nothing is drawn by hand.
#
# Output: world-events.png (one sheet, one texture, so the field draws every prop in one call) and
# manifest.json with each frame's rectangle, its feet point (where it stands on the ground) and its source.
import colorsys
import hashlib
import json
import os
import shutil
import sys
from PIL import Image

PACK = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/production/props/world-events-cc0-r1'
os.makedirs(OUT, exist_ok=True)
TILESETS = os.path.join(PACK, 'Backgrounds', 'Tilesets')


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


# Sand and warm earth (hue 20-55, some saturation) to water: the same lightness, a cool blue.
def to_water(h, l, s):
    if 18 <= h <= 58 and s > 0.25:
        return (198 + (l - 0.5) * 20, min(0.85, l * 0.92 + 0.08), 0.62)
    return None


# Red lid and body to a deep violet; gold trim to a sickly yellow-green.
def to_cursed(h, l, s):
    if (h <= 18 or h >= 330) and s > 0.3:
        return (282, l * 0.9, min(1, s * 0.85))
    if 30 <= h <= 60 and s > 0.3:
        return (78, l, s * 0.8)
    return None


village = os.path.join(TILESETS, 'TilesetVillageAbandoned.png')
camp = os.path.join(TILESETS, 'tileset_camp.png')
chest = os.path.join(PACK, 'Items', 'Treasure', 'BigTreasureChest.png')
merchant_npc = os.path.join(PACK, 'Actor', 'Character', 'OldMan3', 'SpriteSheet.png')

frames = {}
frames['shrine'] = (cut(village, (0, 48, 32, 80)), 'Backgrounds/Tilesets/TilesetVillageAbandoned.png tiles 0-1 x 3-4 (mossy statue on steps)')
frames['trial'] = (cut(village, (140, 84, 180, 116)), 'Backgrounds/Tilesets/TilesetVillageAbandoned.png around tiles 9-10 x 5-6 (frog idol)')
spring_src = cut(camp, (192, 48, 224, 80))
frames['spring'] = (recolour(spring_src, to_water), 'Backgrounds/Tilesets/tileset_camp.png tiles 12-13 x 3-4 (stone ring), sand recoloured to water')
frames['spring-dry'] = (spring_src, 'Backgrounds/Tilesets/tileset_camp.png tiles 12-13 x 3-4 (stone ring), unchanged: a spring that was used')
chest_closed, chest_open = cut(chest, (0, 0, 16, 14)), cut(chest, (16, 0, 32, 14))
frames['cursed'] = (recolour(chest_closed, to_cursed), 'Items/Treasure/BigTreasureChest.png left frame, red to violet, gold to green')
frames['cursed-open'] = (recolour(chest_open, to_cursed), 'Items/Treasure/BigTreasureChest.png right frame, red to violet, gold to green')
# The merchant's stall: the camp tent, a table of wares in front of it, and the old man beside the table.
tent, table = cut(camp, (64, 0, 112, 48)), cut(camp, (128, 48, 160, 80))
npc = Image.open(merchant_npc).convert('RGBA').crop((0, 0, 16, 16))
# Tent behind, the old man in its doorway, the table of wares to his right and a little forward.
stall = Image.new('RGBA', (tent.width + 16, tent.height + 8), (0, 0, 0, 0))
stall.alpha_composite(tent, (0, 0))
stall.alpha_composite(npc, (tent.width // 2 - 9, tent.height - 15))
stall.alpha_composite(table, (tent.width - 16, stall.height - table.height))
frames['merchant'] = (stall.crop(stall.getbbox()), 'tileset_camp.png tiles 4-6 x 0-2 (tent) + tiles 8-9 x 3-4 (table) + Actor/Character/OldMan3 first frame, placed together')

# Pack the frames in one row with a 2 px gap; record rectangles and the feet point (bottom middle).
gap = 2
width = sum(image.width for image, _ in frames.values()) + gap * (len(frames) + 1)
height = max(image.height for image, _ in frames.values()) + gap * 2
sheet = Image.new('RGBA', (width, height), (0, 0, 0, 0))
x, rows = gap, []
for key, (image, source) in frames.items():
    sheet.alpha_composite(image, (x, gap))
    rows.append({'key': key, 'rect': [x, gap, image.width, image.height], 'feet': [image.width / 2, image.height - 1], 'source': source})
    x += image.width + gap
sheet_path = os.path.join(OUT, 'world-events.png')
sheet.save(sheet_path, optimize=True)
shutil.copyfile(os.path.join(PACK, 'LICENSE.txt'), os.path.join(OUT, 'LICENSE.txt'))
digest = hashlib.sha256(open(sheet_path, 'rb').read()).hexdigest()
manifest = {
    'id': 'art:props:world-events-cc0:r1',
    'rightsStatus': 'LICENSED',
    'license': 'CC0-1.0',
    'licenseFile': f'{OUT}/LICENSE.txt',
    'provenance': 'Third-party pixel art released under CC0 1.0 by pixel-boy (itch.io page https://pixel-boy.itch.io/ninja-adventure-asset-pack, asset pack v2, downloaded 2026-12-01 through the free download, the same archive as art:characters:field-minions-cc0:r1). Cut from the pack and packed into one sheet by scripts/world-map/build-event-props.py; three frames recoloured as written per frame. Attribution is not required; the source is recorded here.',
    'sourceArchive': {'file': 'Ninja Adventure - Asset Pack.zip', 'bytes': 94022790, 'sha256': '95a06f4fdcfd1882f061a45ff313b7c905dbe2de1e8512b281d7937df62a7b15'},
    'ownerApproval': 'Owner 2026-12-01: 「請繼續下一批那些地圖事件如果有需要可以找免費美術資源」 (map events next; free art may be used if needed).',
    'aiGenerated': False,
    'scope': 'World map survival mode only: the props of map events (spring, merchant, shrine, cursed chest, trial).',
    'layout': {'worldPxPerArtPx': 2, 'frames': rows},
    'files': [{'path': f'{OUT}/world-events.png', 'key': 'world-events', 'size': [width, height], 'sha256': digest}]
}
with open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8') as handle:
    json.dump(manifest, handle, ensure_ascii=False, indent=2)
    handle.write('\n')
print(width, 'x', height, digest[:12], [row['key'] + ':' + 'x'.join(map(str, row['rect'][2:])) for row in rows])
