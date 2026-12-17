"""Pack the 48 ranch reaction pictures (RANCH_REACTIONS_20261217).

    python scripts/item-icons/pack-ranch-reactions.py <request folder>

Reads `groups.json` (canvas, anchor point, cells) and `out/cell-NNN.png` from the art request folder, which stays
outside the repository. Trims every picture to its drawn pixels, keeps the anchor on the same spot, writes lossless
WebP files and the manifest, and refreshes the bundle's row in ART_PRODUCTION_INDEX.json.
Run scripts/item-icons/pin-item-icon-files.mjs afterwards.
"""
import hashlib, json, pathlib, sys
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
FOLDER = 'assets/production/items/ranch-reactions-r1'
INDEX = ROOT / 'assets/production/ART_PRODUCTION_INDEX.json'
PROVENANCE = (
    "Drawn 2026-12-17 by Codex (codex.exe exec, gpt-6.3-astra, reasoning high) with its own drawing scripts, from written briefs, "
    "at the Owner's direction. The only pictures given to the model were this project's own art (the Owner's daily-care icons, "
    "item icons and screenshots of this game's ranch floor). The meat in cell 34 is reduced from this project's own Blender render "
    "assets/production/items/ranch-food-r1/meat-0.webp. Cells 148-154 were mirrored after delivery. No ROM frame, research-library "
    "file or other game's art was an input. The Owner reviewed all the pictures on 2026-12-17 and asked for the green light, the thin "
    "gloom lines, the small sweat drop and the thin electricity.")


def main(request):
    groups = json.loads((request / 'groups.json').read_text(encoding='utf-8'))['groups']
    target = ROOT / FOLDER
    target.mkdir(parents=True, exist_ok=True)
    cells = {}
    for group in groups:
        for number in group['cells']:
            if number in cells:
                continue
            picture = Image.open(request / 'out' / f'cell-{number:03d}.png').convert('RGBA')
            assert list(picture.size) == group['canvas'], number
            assert {value for _, value in picture.getchannel('A').getcolors()} <= {0, 255}, number
            box = picture.getchannel('A').getbbox()
            drawn = picture.crop(box)
            file = target / f'cell-{number:03d}.webp'
            drawn.save(file, 'WEBP', lossless=True, quality=100, method=6, exact=True)
            assert Image.open(file).convert('RGBA').tobytes() == drawn.tobytes(), number
            cells[number] = {
                'cell': number, 'group': group['id'], 'src': f'{FOLDER}/{file.name}',
                'sha256': hashlib.sha256(file.read_bytes()).hexdigest(), 'width': drawn.width, 'height': drawn.height,
                'origin': [group['origin'][0] - box[0], group['origin'][1] - box[1]], 'pixelsPerNativePixel': 4}
    assert len(cells) == 48
    manifest = {
        'schemaVersion': 1, 'id': 'art:items:ranch-reactions:r1', 'rightsStatus': 'ORIGINAL_GENERATED',
        'provenance': PROVENANCE,
        'scope': 'How a ranch partner shows its state: bubbles, gloom, sweat, humming, static, treatment and recovery light. '
                 'Cell numbers are the ones the existing reaction timelines play; timing and behaviour are unchanged.',
        'cells': [cells[number] for number in sorted(cells)]}
    data = (json.dumps(manifest, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
    (target / 'manifest.json').write_bytes(data)
    index = json.loads(INDEX.read_text(encoding='utf-8'))
    row = {
        'assetId': manifest['id'], 'manifestPath': f'{FOLDER}/manifest.json', 'manifestSha256': hashlib.sha256(data).hexdigest(),
        'rightsStatus': 'ORIGINAL_GENERATED', 'productionStatus': 'ORIGINAL_GENERATED_ART_ASSISTANT_REVIEWED',
        'shippingStatus': 'NOT_SHIPPING_READY', 'humanApproved': False, 'assistantReviewed': True, 'runtimeEligible': True,
        'shippingReady': False, 'scope': '48 ranch partner reaction pictures, RANCH_REACTIONS_20261217; presentation only, '
                                         'no gameplay or commercial-rights claim', 'count': 48}
    entries = index['entries']
    at = next((i for i, entry in enumerate(entries) if entry['assetId'] == row['assetId']), None)
    if at is None:
        after = next(i for i, entry in enumerate(entries) if entry['assetId'] == 'art:items:ranch-food:r1')
        entries.insert(after + 1, row)
        index['summary']['registeredRuntimeBundles'] = len(entries)
    else:
        entries[at] = row
    INDEX.write_bytes((json.dumps(index, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))
    print(len(cells), 'pictures', sum((target / f'cell-{n:03d}.webp').stat().st_size for n in cells), 'bytes')


if __name__ == '__main__':
    main(pathlib.Path(sys.argv[1]))
