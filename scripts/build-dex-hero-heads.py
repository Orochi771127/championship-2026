"""Small head pictures of the Dex illustrations for lists of partners (memory check 2026-12-27).

A tile shows the square around the head (src/data/championship/database-hero-faces.v1.json) about 100 px wide. The whole
illustration costs 2.8 to 4 MB once decoded, so a list scrolled to its end held 245 MB on a phone. This cuts exactly the
square the tile shows, never enlarges it, and leaves the illustrations as they are. Run it again after an illustration or
its face changed; the table is keyed by the bytes of the illustration, so an old cut is never used for a new picture.

  python scripts/build-dex-hero-heads.py
"""
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

DATA = Path("src/data/championship")
OUT = Path("assets/production/database-heads-20261227")
LARGEST = 320  # a tile of about 105 CSS px on a 3x phone
FILL, MIDDLE = 0.8, 0.54  # headCloseUp(): the head fills 80 % of the tile, its centre sits at 54 % of the height


def cut(entry, face):
    cx, cy, size = face
    side = size / FILL
    left, top, pad = cx - side / 2, cy - side * MIDDLE, int(side) + 2
    picture = Image.open(entry["src"]).convert("RGBA")
    if picture.size != (entry["width"], entry["height"]):
        raise SystemExit(f"size changed: {entry['src']}")
    room = Image.new("RGBA", (picture.width + 2 * pad, picture.height + 2 * pad))
    room.paste(picture, (pad, pad))
    edge = min(LARGEST, round(side))
    head = room.resize((edge, edge), Image.LANCZOS, box=(left + pad, top + pad, left + pad + side, top + pad + side))
    target = OUT / f"{entry['speciesId']}.webp"
    head.save(target, "WEBP", quality=92, method=4)
    return {"sha256": entry["sha256"], "src": target.as_posix(), "size": edge, "headSha256": hashlib.sha256(target.read_bytes()).hexdigest()}


def main():
    entries = json.loads((DATA / "database-hero-portraits.public.v1.json").read_text(encoding="utf8"))["entries"]
    faces = {row["sha256"]: row["face"] for row in json.loads((DATA / "database-hero-faces.v1.json").read_text(encoding="utf8"))["entries"]}
    OUT.mkdir(parents=True, exist_ok=True)
    work = [entry for entry in entries if entry["sha256"] in faces]
    with ThreadPoolExecutor(3) as pool:
        rows = list(pool.map(lambda entry: cut(entry, faces[entry["sha256"]]), work))
    text = json.dumps({"schemaVersion": 1, "kind": "DATABASE_HERO_HEADS", "entries": rows}, indent=1) + "\n"
    (DATA / "database-hero-heads.v1.json").write_text(text, encoding="utf8", newline="\n")
    total = sum((OUT / Path(row["src"]).name).stat().st_size for row in rows)
    print(f"{len(rows)} heads of {len(entries)} illustrations, {total // 1024} KB, {min(r['size'] for r in rows)} to {max(r['size'] for r in rows)} px")


if __name__ == "__main__":
    main()
