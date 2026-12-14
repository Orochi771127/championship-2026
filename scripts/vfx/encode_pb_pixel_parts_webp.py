#!/usr/bin/env python3
"""Web copies of the 3v3 move art packs.

Each pack in assets/production/data-arena/pb-pixel-parts is a PNG atlas (the master a
bake writes) plus a JSON of its frames. The game loads the lossless WebP beside it,
which holds the same pixels in less than half the bytes, and falls back to the PNG.

    python scripts/vfx/encode_pb_pixel_parts_webp.py            # write missing or stale .webp files and the index
    python scripts/vfx/encode_pb_pixel_parts_webp.py --check    # change nothing; fail when a .webp is missing, stale or not pixel-equal

The index (tests/fixtures/pb-pixel-parts-webp.v1.json) records the PNG each WebP was made
from. tests/championship-pb-moves-any-mode-cases.mjs reads it, so a PNG that changes
without its WebP fails CI instead of shipping the old picture.

Needs Pillow with WebP support.
"""
import hashlib
import io
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
PACKS = ROOT / 'assets/production/data-arena/pb-pixel-parts'
INDEX = ROOT / 'tests/fixtures/pb-pixel-parts-webp.v1.json'


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def pixels(image: Image.Image) -> bytes:
    return image.convert('RGBA').tobytes()


def encode(png_bytes: bytes) -> bytes:
    image = Image.open(io.BytesIO(png_bytes)).convert('RGBA')
    out = io.BytesIO()
    # exact: keep the colour of fully clear pixels too, so the two files are the same picture byte for byte.
    image.save(out, format='WEBP', lossless=True, exact=True, quality=100, method=6)
    return out.getvalue()


def same_picture(png_bytes: bytes, webp_bytes: bytes) -> bool:
    a, b = Image.open(io.BytesIO(png_bytes)), Image.open(io.BytesIO(webp_bytes))
    return a.size == b.size and pixels(a) == pixels(b)


def main() -> int:
    check = '--check' in sys.argv[1:]
    known = json.loads(INDEX.read_text(encoding='utf-8'))['packs'] if INDEX.exists() else {}
    packs, problems, written = {}, [], []
    for png in sorted(PACKS.glob('*.png')):
        name, webp = png.stem, png.with_suffix('.webp')
        png_bytes = png.read_bytes()
        row = known.get(name)
        fresh = webp.exists() and row is not None and row['pngSha256'] == sha(png_bytes) and row['webpSha256'] == sha(webp.read_bytes())
        if not fresh:
            if check:
                problems.append(f'{name}: the .webp is missing or was not made from this .png')
                continue
            webp.write_bytes(encode(png_bytes))
            written.append(name)
        webp_bytes = webp.read_bytes()
        if not same_picture(png_bytes, webp_bytes):
            problems.append(f'{name}: the .webp does not hold the same pixels as the .png')
        packs[name] = {'pngSha256': sha(png_bytes), 'pngBytes': len(png_bytes), 'webpSha256': sha(webp_bytes), 'webpBytes': len(webp_bytes)}
    for stray in sorted(PACKS.glob('*.webp')):
        if not stray.with_suffix('.png').exists():
            problems.append(f'{stray.stem}: a .webp without its .png master')
    if not check and not problems:
        INDEX.parent.mkdir(parents=True, exist_ok=True)
        INDEX.write_text(json.dumps({'schemaVersion': 1, 'encoding': 'webp-lossless-exact', 'packs': packs}, indent=2) + '\n', encoding='utf-8', newline='\n')
    total_png = sum(row['pngBytes'] for row in packs.values())
    total_webp = sum(row['webpBytes'] for row in packs.values())
    print(json.dumps({'packs': len(packs), 'written': written, 'pngBytes': total_png, 'webpBytes': total_webp, 'problems': problems}, indent=1))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
