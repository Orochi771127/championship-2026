"""Draws the world-map layout draft as one overview sketch (batch 0, 2026-11-30).

Reads the draft from plan-world-layout.mjs and the hunt walkability (read-only) and
paints each zone from its own walkable/blocked/water cells, so the sketch shows the
real shape of every map, its exits, warp points and boss-throne candidate.

    python scripts/world-map/render-layout-sketch.py [draft.json] [out.png]

A review picture only: schematic colours, not game art.
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
DRAFT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs/reports/world-map-2026-11-30/world-layout.draft.json"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "docs/reports/world-map-2026-11-30/world-layout-sketch.png"
EXPANSIONS = ROOT / "src/data/championship/catalogs/hunt-art-expansions-20261023.json"

# ground / accent per biome, the same pairs the gate globe uses (gateWorldLayout.js).
BIOME = {
    "Canyon": (0xB17651, 0xD69E6A), "Crag": (0xA7A08E, 0xBFB8A6), "Damp": (0x64774B, 0x8C9860),
    "Desert": (0xCBA25F, 0xE5C382), "Factory": (0x737D7E, 0xA2A79B), "Forest": (0x497D43, 0x82A85C),
    "Grass": (0x8CAE64, 0xB0C67C), "Ice": (0xC9E0DF, 0xEAF3E8), "Jungle": (0x376F46, 0x66944E),
    "Mine": (0x777266, 0x9A8A70), "Oasis": (0xC7B48A, 0xDED0A7), "Ruins": (0x8F9670, 0xB6B18B),
    "Savanna": (0xA5AD62, 0xC5BA80), "Seaside": (0xC7B68A, 0xE2D4A4), "Sewer": (0x657572, 0x93998A),
    "Volcano": (0x696462, 0x938575),
}
SEA = (38, 74, 86)
WATER = (86, 150, 190)
ZONE = 300          # px per zone
GAP = 10
MARGIN = 40
HEADER = 96
SCALE = ZONE / 180


def rgb(value):
    return ((value >> 16) & 255, (value >> 8) & 255, value & 255)


def mix(a, b, t):
    return tuple(round(a[i] * (1 - t) + b[i] * t) for i in range(3))


def font(size, bold=False):
    for name in (("msjhbd.ttc", "msjh.ttc") if bold else ("msjh.ttc",)):
        path = Path("C:/Windows/Fonts") / name
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def zone_picture(zone, environment):
    ground, accent = (rgb(v) for v in BIOME[zone["biomeId"]])
    cliff = mix(ground, (20, 22, 26), 0.62)
    palette = {0: accent, 1: cliff, 2: WATER, 3: mix(accent, (255, 255, 255), 0.35), 4: accent}
    cells = bytearray()
    for count, value in environment["terrainRuns"]:
        cells.extend(bytes(palette.get(value, accent)) * count)
    picture = Image.frombytes("RGB", (180, 180), bytes(cells))
    return picture.resize((ZONE, ZONE), Image.NEAREST)


def side_point(side, at):
    edge = {"N": (at, 0), "S": (at, 179), "W": (0, at), "E": (179, at)}[side]
    return edge[0] * SCALE, edge[1] * SCALE


def main():
    layout = json.loads(DRAFT.read_text(encoding="utf-8"))
    environments = json.loads(EXPANSIONS.read_text(encoding="utf-8"))["environments"]
    cols, rows = layout["grid"]["cols"], layout["grid"]["rows"]
    width = MARGIN * 2 + cols * ZONE + (cols - 1) * GAP
    height = HEADER + MARGIN + rows * ZONE + (rows - 1) * GAP
    sheet = Image.new("RGB", (width, height), SEA)
    draw = ImageDraw.Draw(sheet, "RGBA")
    draw.text((MARGIN, 22), "大地圖排區草圖（16 區）", font=font(34, True), fill=(240, 244, 236))
    draw.text((MARGIN, 66), "黃條＝出口　紫點＝傳送點　紅圈＝王座候選　★＝起點　數字＝難度", font=font(18), fill=(200, 214, 210))

    origin = {}
    for zone in layout["zones"]:
        col, row = zone["cell"]
        x = MARGIN + col * (ZONE + GAP)
        y = HEADER + row * (ZONE + GAP)
        origin[zone["mapId"]] = (x, y)
        sheet.paste(zone_picture(zone, environments[zone["fieldId"]]), (x, y))
        draw.rectangle((x, y, x + ZONE - 1, y + ZONE - 1), outline=(190, 232, 120, 255), width=2)

    for zone in layout["zones"]:
        x, y = origin[zone["mapId"]]
        for exit_ in zone["exits"]:
            ax, ay = side_point(exit_["side"], exit_["from"])
            bx, by = side_point(exit_["side"], exit_["to"])
            pad = 6
            box = (x + min(ax, bx) - pad, y + min(ay, by) - pad, x + max(ax, bx) + pad, y + max(ay, by) + pad)
            draw.rectangle(box, fill=(255, 214, 64, 255), outline=(60, 44, 0, 255), width=2)
        for warp in zone["warps"]:
            a = (x + warp["a"][0] * SCALE, y + warp["a"][1] * SCALE)
            b = (x + warp["b"][0] * SCALE, y + warp["b"][1] * SCALE)
            draw.line((a, b), fill=(214, 150, 255, 255), width=3)
            for px, py in (a, b):
                draw.ellipse((px - 6, py - 6, px + 6, py + 6), fill=(170, 92, 255, 255), outline=(255, 255, 255, 255), width=2)
        throne = zone.get("bossThrone")
        if throne:
            tx, ty = x + throne["cell"][0] * SCALE, y + throne["cell"][1] * SCALE
            radius = min(throne["clearance"], 14) * SCALE
            draw.ellipse((tx - radius, ty - radius, tx + radius, ty + radius), outline=(255, 70, 50, 255), width=3)
        label = f"{zone['name']}"
        plate = font(22, True)
        box = draw.textbbox((0, 0), label, font=plate)
        draw.rectangle((x + 8, y + 8, x + 22 + box[2], y + 42), fill=(16, 24, 30, 200))
        draw.text((x + 14, y + 10), label, font=plate, fill=(255, 255, 255, 255))
        tier = ("★ 起點" if zone["mapId"] == layout["startMap"] else f"難度 {zone['tier']}")
        info = f"{tier}　可走 {round(zone['reachableShare'] * 100)}%"
        small = font(16)
        box = draw.textbbox((0, 0), info, font=small)
        draw.rectangle((x + 8, y + ZONE - 34, x + 20 + box[2], y + ZONE - 8), fill=(16, 24, 30, 200))
        draw.text((x + 14, y + ZONE - 32), info, font=small, fill=(255, 236, 170, 255))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT)
    print(f"wrote {OUT} {sheet.size}")


if __name__ == "__main__":
    main()
