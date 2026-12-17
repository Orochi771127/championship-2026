"""The Simplified Chinese title logo: lossless master and its two delivery sizes.

  python -X utf8 scripts/build-title-logo-zh-hans.py [drawn logo.png]

With the drawn PNG the master is written first; without it the delivery sizes are rebuilt
from the master. Same sizes and settings as the zh-Hant logo in build-title-delivery.py,
apart from it because that script also rewrites the app icons. Requires Pillow.
"""
import hashlib
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/production/title-zh-hans-r1'
MASTER = OUT / 'logo-zh-Hans.webp'
(OUT / 'delivery').mkdir(parents=True, exist_ok=True)

if len(sys.argv) > 1:
    with Image.open(sys.argv[1]) as drawn:
        pixels = drawn.convert('RGBA')
        pixels.save(MASTER, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    with Image.open(MASTER) as master:
        assert master.convert('RGBA').tobytes() == pixels.tobytes(), 'the master must hold the drawn pixels'

targets = [MASTER]
with Image.open(MASTER) as image:
    for size, width in [('compact', 720), ('large', 1100)]:
        target = OUT / f'delivery/logo-zh-Hans-{size}.webp'
        image.resize((width, round(image.height * width / image.width)), Image.Resampling.LANCZOS).save(
            target, 'WEBP', quality=86, method=6, exact=True)
        targets.append(target)

rows = []
for target in targets:
    with Image.open(target) as made:
        rows.append({'path': target.relative_to(ROOT).as_posix(), 'bytes': target.stat().st_size, 'width': made.width,
                     'height': made.height, 'sha256': hashlib.sha256(target.read_bytes()).hexdigest()})
(OUT / 'manifest.json').write_text(json.dumps({
    'schemaVersion': 1, 'id': 'TITLE_LOGO_ZH_HANS_20261217', 'locale': 'zh-Hans',
    'scope': 'The title logo with Simplified Chinese lettering, drawn after title-morning-r1/logo-zh-Hant.webp. No other title art.',
    'rightsStatus': 'ORIGINAL_GENERATED', 'pillow': Image.__version__, 'files': rows}, indent=2) + '\n', encoding='utf-8', newline='\n')
print(*[f"{row['path']} {row['bytes']}" for row in rows], sep='\n')
