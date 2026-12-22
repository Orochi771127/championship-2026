import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { STORY_VN_CHAPTERS } from "../src/championship/data/storyVnCampaign.js";
import { STORY_VN_PROPS } from "../src/championship/data/storyVnProps.js";
import { PANELS, panelFiles, STORY_PANEL_COPY } from "../src/championship/presentation/story/storyVnPanel.js";
import { MING_SEALS } from "../src/championship/presentation/story/storyVnStills.js";
import { inspectScopedLocaleCopy } from "../scripts/check-locale-coverage.mjs";

const expected = ["MV_CH02_11","MV_CH04_24","MV_CH05_33","MV_CH06_17","MV_CH07_19","MV_CH07_44","MV_CH09_26","MV_CH10_41","MV_CH11_10","MV_CH15_19","MV_CH17_05","MV_CH18_12","MV_CH19_63","NM_CH01_45","NM_CH02_60","NM_CH10_11","NM_CH11_48","NM_CH12_27","NM_CH14_23","NM_CH19_07"];
const read = f => JSON.parse(readFileSync(f, "utf8"));
test("one panel per selected line, at least three intervening lines, prop images stay separate from panel layers", () => {
  assert.deepEqual(Object.keys(PANELS).sort(), expected);
  const found = [];
  for (const chapter of Object.values(STORY_VN_CHAPTERS)) {
    let prior = -4;
    const lines = chapter.beats.flatMap(b => b.beats ?? [b]).filter(b => ["line","mime"].includes(b.type)).map(b => ({ key: b.cue ?? b.key }));
    lines.forEach(({ key }, i) => {
      if (!PANELS[key]) return;
      assert.ok(i - prior >= 4, key);
      prior = i;
      found.push(key);
    });
  }
  assert.deepEqual(found.sort(), expected);
  assert.deepEqual(panelFiles("NM_CH01_46"), []);
  assert.ok(Object.values(STORY_VN_PROPS).every(p => Object.values(p.file).every(file => !file.includes("/panels/"))));
});
test("the art index covers two lossless layers per panel, with a cutout, timing and audio", () => {
  const path = "assets/production/story/panels/manifest.json";
  assert.ok(JSON.stringify(read("assets/production/ART_PRODUCTION_INDEX.json")).includes(path));
  const manifest = read(path);
  assert.equal(manifest.files.length, expected.length * 2);
  for (const key of expected) {
    const { ms, sound } = PANELS[key];
    assert.ok(ms >= 300 && ms <= 900 && sound, key);
    const pair = panelFiles(key);
    assert.equal(pair.length, 2);
    for (const [i, file] of pair.entries()) {
      const bytes = readFileSync(file);
      if (key === "NM_CH11_48" && i === 0) {
        const shot = read("assets/production/story/stills/events/manifest.json").files.find(row => row.src === file);
        assert.equal(shot.sha256, createHash("sha256").update(bytes).digest("hex"));
        assert.deepEqual(shot.size, [1600,760]);
        assert.ok(bytes.length <= 400000);
        continue;
      }
      assert.equal(bytes.toString("ascii",12,16), "VP8L");
      const dims = bytes.readUInt32LE(21);
      assert.deepEqual([(dims & 16383) + 1, ((dims >>> 14) & 16383) + 1], [1600,760]);
      assert.equal((dims >>> 28) & 1, i, file);
      const item = manifest.files.find(row => row.src === file);
      assert.equal(createHash("sha256").update(bytes).digest("hex"), item.sha256);
      assert.match(item.sourceSha256, /^[a-f0-9]{64}$/);
    }
  }
});
test("the unsafe knot override stays removed", () => {
  assert.doesNotMatch(readFileSync("src/championship/app/ui/storyVnLunch.css", "utf8"), /data-still="knot"[^}]+top:\s*48\.5%/);
});

test("the five panel labels have every locale and the two final inscriptions retain their shapes", () => {
  const file = "src/championship/presentation/story/storyVnPanel.js";
  const copy = inspectScopedLocaleCopy(file, STORY_PANEL_COPY);
  assert.equal(copy.keys.length, 5);
  assert.deepEqual(copy.gaps, []);
  assert.equal(copy.covers({ file, text: "額外未翻譯的文字" }), false);
  assert.deepEqual(MING_SEALS, { sun: "日", moon: "月" });
});
