// The interface font is a subset cut to the game's own text (scripts/build-ui-font-subset.py).
// New text can bring a character the subset lacks; it then shows in a system face beside the
// rounded one. 2026-12-17: 443 characters had drifted out this way, 棋 of 自走棋對戰 among them.
// This reads the shipped .woff2 files themselves and fails when a Han or kana character of the
// game's text is missing, so the subset is rebuilt in the same change as the text.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { toHans } from "../src/championship/text/zhHans.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FONTS = path.join(ROOT, "src/championship/app/ui/fonts");
const HANS_TERMS = path.join(ROOT, "src/championship/text/zhHans.terms.js");
const TEXT_SUFFIXES = new Set([".js", ".mjs", ".css", ".html", ".json"]);
// Written in source only as the ends of a range (a regular expression's [\u3040-\u30ff] or [一-鿿]), never
// shown: U+3040 is unassigned and the source font has no glyph for U+9FFF.
const NOT_IN_SOURCE_FONT = new Set(["\u3040", "\u9fff"]);
const REBUILD = "rebuild the subset: python -X utf8 -P scripts/build-ui-font-subset.py <folder with GenSenRounded2TW-B.otf and -H.otf>";

const KNOWN_TAGS = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca", "prep", "CFF "];

/** The code points a .woff2 file maps, read from its cmap table. */
function woff2CodePoints(file) {
  const data = fs.readFileSync(file);
  assert.equal(data.toString("latin1", 0, 4), "wOF2", file);
  const tableCount = data.readUInt16BE(12), compressedSize = data.readUInt32BE(20);
  let at = 48;
  const base128 = () => { let value = 0; for (let i = 0; i < 5; i++) { const byte = data[at++]; value = value * 128 + (byte & 0x7f); if (!(byte & 0x80)) break; } return value; };
  const tables = [];
  for (let i = 0; i < tableCount; i++) {
    const flags = data[at++], index = flags & 0x3f, version = flags >> 6;
    const tag = index === 0x3f ? data.toString("latin1", at, (at += 4)) : KNOWN_TAGS[index] ?? `#${index}`;
    const original = base128();
    const transformed = tag === "glyf" || tag === "loca" ? version === 0 : version !== 0;
    tables.push({ tag, length: transformed ? base128() : original });
  }
  const body = zlib.brotliDecompressSync(data.subarray(at, at + compressedSize));
  let offset = 0, cmap = null;
  for (const table of tables) { if (table.tag === "cmap") cmap = body.subarray(offset, offset + table.length); offset += table.length; }
  assert.ok(cmap, `${file}: no cmap table`);
  const points = new Set();
  for (let i = 0, count = cmap.readUInt16BE(2); i < count; i++) {
    const sub = cmap.readUInt32BE(8 + i * 8), format = cmap.readUInt16BE(sub);
    if (format === 12) {
      for (let g = 0, groups = cmap.readUInt32BE(sub + 12); g < groups; g++) {
        const start = cmap.readUInt32BE(sub + 16 + g * 12), end = cmap.readUInt32BE(sub + 20 + g * 12);
        for (let code = start; code <= end; code++) points.add(code);
      }
    } else if (format === 4) {
      const segments = cmap.readUInt16BE(sub + 6) / 2, ends = sub + 14, starts = ends + segments * 2 + 2, deltas = starts + segments * 2, ranges = deltas + segments * 2;
      for (let s = 0; s < segments; s++) {
        const start = cmap.readUInt16BE(starts + s * 2), end = cmap.readUInt16BE(ends + s * 2), delta = cmap.readUInt16BE(deltas + s * 2), range = cmap.readUInt16BE(ranges + s * 2);
        for (let code = start; code <= end && code !== 0xffff; code++) {
          const glyph = range === 0 ? (code + delta) & 0xffff : cmap.readUInt16BE(ranges + s * 2 + range + (code - start) * 2);
          if (glyph !== 0) points.add(code);
        }
      }
    }
  }
  return points;
}

/** Every Han and kana character in the game's own text: the files the build script reads. */
function gameCharacters() {
  const files = [path.join(ROOT, "championship.html"), path.join(ROOT, "index.html")];
  const walk = (dir) => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); if (entry.isDirectory()) walk(full); else if (TEXT_SUFFIXES.has(path.extname(entry.name))) files.push(full); } };
  walk(path.join(ROOT, "src"));
  const chars = new Set();
  for (const file of files) {
    if (file === HANS_TERMS || !fs.existsSync(file)) continue;
    for (const ch of fs.readFileSync(file, "utf8").match(/[぀-ヿ㐀-鿿]/g) ?? []) chars.add(ch);
  }
  for (const ch of NOT_IN_SOURCE_FONT) chars.delete(ch);
  return chars;
}

const GAME = gameCharacters();
const missingFrom = (file, chars) => { const have = woff2CodePoints(path.join(FONTS, file)); return [...chars].filter(ch => !have.has(ch.codePointAt(0))).sort().join(""); };

test("the game's text is large enough to mean something, and holds 棋", () => {
  assert.ok(GAME.size > 3000, `${GAME.size} characters`);
  assert.ok(GAME.has("棋"));
});

for (const file of ["CyberPartnerRounded-Bold.woff2", "CyberPartnerRounded-Heavy.woff2"]) {
  test(`${file} has every Han and kana character of the game's text`, () => {
    assert.equal(missingFrom(file, GAME), "", REBUILD);
  });
}

for (const file of ["CyberPartnerRoundedSC-Bold.woff2", "CyberPartnerRoundedSC-Heavy.woff2"]) {
  test(`${file} has every character of the same text in Simplified`, () => {
    const hans = new Set([...GAME].flatMap(ch => [...toHans(ch)]).filter(ch => /[぀-ヿ㐀-鿿]/.test(ch)));
    assert.equal(missingFrom(file, hans), "", REBUILD);
  });
}
