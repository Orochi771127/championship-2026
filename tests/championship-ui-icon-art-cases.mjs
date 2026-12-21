import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { DATA_ARENA_RANKS } from "../src/championship/modes/dataArena/dataArenaSave.js";
import { PARTNER_HABITATS, PARTNER_MOODS } from "../src/championship/raising/ranchPartnerLife.js";

const root = "src/championship";
const read = file => readFileSync(file, "utf8");
function decode(line) {
  return line.replace(/\\u\{([\da-f]{1,6})\}|\\u([\da-f]{4})|\\([\da-f]{4,6})\b|&#x([\da-f]+);|&#(\d+);/gi,
    (match, brace, unit, css, hex, decimal) => {
      const n = decimal ? Number(decimal) : parseInt(brace || unit || css || hex, 16);
      return n <= 0x10ffff ? String.fromCodePoint(n) : match;
    });
}

test("player copy, notifications, sharing, DOM and CSS contain no colour emoji", () => {
  const hits = [];
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/\.(?:[cm]?js|css|ts|html|json)$/.test(file)) continue;
    const path = file.replaceAll("\\", "/");
    const source = read(join(root, file)).replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ""));
    source.split("\n").forEach((line, index) => {
      if (/^\s*\/\//.test(line)) return;
      // The story's three tokens select drawn SVG paths. They are never typeset.
      if ((path === "data/storyRiftChapters.js" && /STORY_RIFT_EMOTES|"type":"emote"/.test(line)) ||
          (path === "presentation/story/storyStagePuppeteer.js" && /label:|const paint =/.test(line))) {
        line = line.replace(/["'](?:💢|🎵|⚡)["']/gu, "");
      }
      // The opening's envelope, the letter and the prologue cutscene are protected surfaces (AGENTS.md: title zero-diff).
      // Their glyphs stay until the Owner names them.
      if ((path === "app/openingPresentation.js" && /cm-opening__(?:envelope-glyph|letter-icon)/.test(line)) || path === "app/storyCutsceneStage.js") {
        line = line.replace(/[✉⏭]/gu, "");
      }
      // Keep typography, monochrome checkboxes, arrows, playback triangles and signatures.
      const text = decode(line).replace(/[☑〽〰▶◀←-⇿©®™]/gu, "");
      if (/[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u20E3]/u.test(text)) hits.push(path + ":" + (index + 1));
    });
  }
  assert.deepEqual(hits, []);
});

test("second icon set is registered and matches the original transparent WebP intake", () => {
  const index = JSON.parse(read("assets/production/ART_PRODUCTION_INDEX.json"));
  assert.equal(index.entries.length, index.summary.registeredRuntimeBundles);
  const entry = index.entries.find(e => e.assetId === "art:ui:ui-icons:r2");
  assert.equal(entry.rightsStatus, "ORIGINAL_GENERATED");
  const { files } = JSON.parse(read(entry.manifestPath));
  const keys = new Set(files.map(f => f.key));
  assert.equal(keys.size, 36);
  for (const row of DATA_ARENA_RANKS) assert.ok(keys.has(row.badge));
  for (const row of [...Object.values(PARTNER_HABITATS), ...Object.values(PARTNER_MOODS)]) assert.ok(keys.has(row.icon));
  for (const f of files) {
    const bytes = readFileSync(f.path);
    assert.equal(f.path, "assets/production/ui/ui-icons-r2/" + f.key + ".webp");
    assert.equal(bytes.length, f.bytes);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), f.sha256);
    assert.deepEqual(f.size, [96, 96]);
  }
});
