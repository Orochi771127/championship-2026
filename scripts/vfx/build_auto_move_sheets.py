#!/usr/bin/env python3
"""One small sheet per move of the normal battle that is drawn from the 3v3's pixel parts.

A move uses a handful of drawings out of several large packs. Loading those packs whole cost a phone about 14 MB of
picture memory per partner; a sheet with only the drawings the move asks for costs about 3. The pixels are copied, never
changed. Clip names keep the pack they came from ("kit-fist/punch").

    python scripts/vfx/build_auto_move_sheets.py      # writes auto-<move>.png + .json, then run encode_pb_pixel_parts_webp.py

Run it again after a row of autoMoveShowRows.js names another part.
"""
import json
import subprocess
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PACKS = ROOT / 'assets/production/data-arena/pb-pixel-parts'
RECORD = ROOT / 'tests/fixtures/auto-move-sheets.v1.json'  # which packs the drawings of a sheet come from
WIDTHS, GAP = (256, 512, 1024, 2048), 2
WANTED = """
import {AUTO_MOVE_SHOWS} from './src/championship/presentation/battleFx/autoMoveShowRows.js';
import {partsOfAutoMove} from './src/championship/presentation/battleFx/autoMoveShows.js';
console.log(JSON.stringify(Object.fromEntries(Object.keys(AUTO_MOVE_SHOWS).map(id => [id, partsOfAutoMove(Number(id))]))));
"""


def pack(boxes, width):
    """Shelves, tallest first. Gives each box its place and the height used."""
    places, x, y, shelf = {}, 0, 0, 0
    for key, (w, h) in sorted(boxes.items(), key=lambda row: (-row[1][1], -row[1][0], row[0])):
        if x + w > width:
            x, y, shelf = 0, y + shelf + GAP, 0
        places[key] = (x, y)
        x, shelf = x + w + GAP, max(shelf, h)
    return places, y + shelf


def main():
    wanted = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', WANTED], cwd=ROOT, text=True))
    sheets, record, total = {}, {}, 0
    for move, parts in wanted.items():
        cels, clips = [], {}
        for part in parts:
            source, clip = part.split('/')
            if source not in sheets:
                sheets[source] = (json.loads((PACKS / f'{source}.json').read_text(encoding='utf-8')), Image.open(PACKS / f'{source}.png').convert('RGBA'))
            ids = sheets[source][0]['clips'].get(clip)
            if ids is None:
                continue  # a grey part without a shine of its own
            for i in ids:
                if (source, i) not in cels:
                    cels.append((source, i))
            clips[part] = [cels.index((source, i)) for i in ids]
        frame = lambda cel: sheets[cel[0]][0]['frames'][cel[1]]
        boxes = {n: tuple(frame(cel)[2:4]) for n, cel in enumerate(cels)}
        fits = [(width * height, width, places, height) for width in WIDTHS if width >= max(w for w, _ in boxes.values())
                for places, height in [pack(boxes, width)] if height <= 2048]
        area, width, places, height = min(fits, key=lambda row: row[:2])
        sheet, frames = Image.new('RGBA', (width, height)), []
        for n, cel in enumerate(cels):
            left, top, w, h, *pivot = frame(cel)
            sheet.paste(sheets[cel[0]][1].crop((left, top, left + w, top + h)), places[n])
            frames.append([*places[n], w, h, *pivot])
        name = f'auto-{move}'
        sheet.save(PACKS / f'{name}.png', optimize=True)
        (PACKS / f'{name}.json').write_text(json.dumps({'frames': frames, 'clips': clips}, separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
        record[name] = sorted({source for source, _ in cels})
        total += area * 4 / 1e6
        print(f'{name} {width}x{height} {area * 4 / 1e6:.1f} MB, {len(cels)} drawings')
    RECORD.write_text(json.dumps(record, indent=1) + '\n', encoding='utf-8', newline='\n')
    print(f'{len(wanted)} sheets, {total:.0f} MB decoded')


if __name__ == '__main__':
    main()
