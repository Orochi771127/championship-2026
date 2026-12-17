"""Simplified Chinese battle pop-up labels (text-zh-Hans.png), made from text-zh-Hant.png.

The wording has the same number of characters, so every label keeps the frame, origin and
timing of the Traditional one: only the characters that differ are redrawn, and the result
has the size of the source picture. A label is three layers, read back from the source:
the letters (one colour per row), a 4 px outline, and the outline's shadow 4 px down-right.

Labels whose glyphs are the same in both scripts are copied pixel for pixel.
    python scripts/build-shared-vfx-text-zh-hans.py <Noto Sans TC variable ttf> <Noto Sans CJK SC ttf/otf/woff2>
Both faces are SIL OFL 1.1. The first has the black weight but no Simplified-only
characters; those come from the second, thickened to match.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/production/vfx/original-shared-review-v1/text-zh-Hant.png"
FOLDER = ROOT / "assets/production/vfx/battle-text-zh-hans-r1"
EM, SCALE = 48, 8
# cell: frame in the picture, the Traditional label, the Simplified label
LABELS = {
    44: ((2, 128, 174, 60), "HP回復", "HP恢复"),
    45: ((2, 190, 206, 60), "狀態回復", "状态恢复"),
    46: ((2, 252, 226, 60), "熱耐性UP", "热耐性UP"),
    51: ((2, 500, 176, 60), "攻擊UP", "攻击UP"),
    52: ((2, 562, 174, 60), "防禦UP", "防御UP"),
    142: ((2, 686, 176, 60), "暴擊UP", "暴击UP"),
}


def disc(radius, scale):
    r = int(round(radius * scale))
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y) <= r * r


def dilate(mask, radius, scale):
    """Grey dilation by a disc, at `scale` times the label's size."""
    big = mask.resize((mask.width * scale, mask.height * scale), Image.BICUBIC) if scale > 1 else mask
    source = np.array(big) > 127
    out = np.zeros_like(source)
    shape = disc(radius, scale)
    r = shape.shape[0] // 2
    for dy in range(-r, r + 1):
        half = int(shape[dy + r].sum() // 2)
        row = np.zeros_like(source)
        src = source[max(0, -dy):source.shape[0] - max(0, dy)]
        # a run of `2 * half + 1` pixels: a cumulative sum finds any set pixel under it
        total = np.cumsum(np.pad(src, ((0, 0), (half + 1, half))), axis=1)
        row[max(0, dy):source.shape[0] - max(0, -dy)] = (total[:, 2 * half + 1:] - total[:, :-2 * half - 1]) > 0
        out |= row
    return Image.fromarray((out * 255).astype(np.uint8)).resize(mask.size, Image.BOX)


def read_layers(cell):
    """The letters' coverage and the colours of one label."""
    flat = cell.reshape(-1, 4)
    opaque = flat[flat[:, 3] == 255][:, :3]
    colours, counts = np.unique(opaque, axis=0, return_counts=True)
    outline = colours[counts.argmax()].astype(float)
    shadow_rows = flat[flat[:, 3] == 140]
    shadow = np.unique(shadow_rows, axis=0, return_counts=True)
    shadow = shadow[0][shadow[1].argmax()].astype(float)
    solid = cell[..., 3] == 255
    distance = np.where(solid, np.abs(cell[..., :3] - outline).sum(-1), 0)
    ramp = np.zeros((cell.shape[0], 3))
    rows = [y for y in range(cell.shape[0]) if (distance[y] > 250).sum() >= 4]
    for y in rows:
        line = cell[y][distance[y] >= distance[y].max() - 1][:, :3]
        ramp[y] = np.median(line, axis=0)
    for y in range(cell.shape[0]):
        if y not in rows:
            ramp[y] = ramp[min(rows, key=lambda row: abs(row - y))]
    span = np.abs(ramp - outline).sum(-1)[:, None]
    return np.clip(distance / span, 0, 1), ramp, outline, shadow


def compose(coverage, ramp, outline, shadow):
    mask = Image.fromarray((coverage * 255).round().astype(np.uint8))
    edge = np.array(dilate(mask, 4, 4)).astype(float) / 255
    edge = np.maximum(edge, coverage)
    cast = np.zeros_like(edge)
    cast[4:, 4:] = edge[:-4, :-4]
    cast *= shadow[3] / 255
    alpha = edge + cast * (1 - edge)
    letters = ramp[:, None, :] * coverage[..., None] + outline * (1 - coverage[..., None])
    rgb = np.where(alpha[..., None] > 0,
                   (letters * edge[..., None] + shadow[:3] * (cast * (1 - edge))[..., None]) / np.maximum(alpha, 1e-6)[..., None], 0)
    return np.dstack([rgb, alpha * 255]).round().clip(0, 255).astype(np.uint8)


def glyph(char, black, regular):
    """One character at 48 px in the black weight, as coverage in a 64 px square (baseline box at 8, 8)."""
    big = Image.new("L", (64 * SCALE, 64 * SCALE), 0)
    draw = ImageDraw.Draw(big)
    if black is not None:
        draw.text((8 * SCALE, (8 + EM * 0.88) * SCALE), char, 255, font=black, anchor="ls")
    else:
        draw.text((8 * SCALE, (8 + EM * 0.88) * SCALE), char, 255, font=regular[0], anchor="ls", stroke_width=int(regular[1] * SCALE))
    return np.array(big.resize((64, 64), Image.BOX)).astype(float) / 255


def ink(coverage):
    ys, xs = np.where(coverage > 0.5)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def main():
    black_path, sc_path = sys.argv[1:3]
    black = ImageFont.truetype(black_path, EM * SCALE)
    black.set_variation_by_axes([900])
    regular = ImageFont.truetype(sc_path, EM * SCALE)
    from fontTools.ttLib import TTFont
    in_black = set(TTFont(black_path).getBestCmap())
    source = np.array(Image.open(SOURCE).convert("RGBA"))
    out = source.copy()
    for cell, ((x, y, w, h), before, after) in LABELS.items():
        region = source[y:y + h, x:x + w].astype(float)
        coverage, ramp, outline, shadow = read_layers(region)
        error = np.abs(compose(coverage, ramp, outline, shadow).astype(float) - region)
        print(cell, before, "->", after, "rebuild error: mean %.2f, over 40: %.2f%%" % (error.mean(), (error.max(-1) > 40).mean() * 100))
        # Where each Traditional character sits: match its own glyph against the label.
        for old, new, index in zip(before, after, range(len(after))):
            if old == new:
                continue
            shape = glyph(old, black, None)
            left, top, right, bottom = ink(shape)
            shape = shape[top:bottom, left:right]
            best = min(((np.abs(coverage[dy:dy + shape.shape[0], dx:dx + shape.shape[1]] - shape).mean(), dx, dy)
                        for dy in range(0, h - shape.shape[0] + 1) for dx in range(0, w - shape.shape[1] + 1)))
            match, dx, dy = best
            origin = (dx - left, dy - top)
            fresh = glyph(new, black if ord(new) in in_black else None, (regular, 2.0))
            # its columns, with the soft edge; the neighbours start further out
            coverage[:, max(0, dx - 2):dx + shape.shape[1] + 2] = 0
            for sy, sx in zip(*np.where(fresh > 0)):
                ty, tx = sy + origin[1], sx + origin[0]
                if 4 <= ty < h - 4 and 4 <= tx < w - 4:
                    coverage[ty, tx] = max(coverage[ty, tx], fresh[sy, sx])
            print("   ", old, "->", new, "found at", (dx, dy), "difference %.3f" % match, "black" if ord(new) in in_black else "thickened")
        out[y:y + h, x:x + w] = compose(coverage, ramp, outline, shadow)
    Image.fromarray(out).save(FOLDER / "text-zh-Hans.png", optimize=True)


if __name__ == "__main__":
    main()
