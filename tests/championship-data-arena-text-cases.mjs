// The 3v3 arena once showed English to Japanese, Thai and Vietnamese players because its text module
// only held Chinese and English. These cases keep every language complete.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { DATA_ARENA_TEXT, arenaText } from "../src/championship/text/dataArenaText.js";
import { getLocale, setLocale } from "../src/championship/text/locale.js";

const zh = DATA_ARENA_TEXT["zh-Hant"];
const slots = text => [...String(text).matchAll(/\{\w+\}/g)].map(match => match[0]).sort();

for (const locale of ["en", "ja", "th", "vi"]) {
  test(`arena text in ${locale} has every line and the same placeholders as the Chinese source`, () => {
    const table = DATA_ARENA_TEXT[locale];
    assert.deepEqual(Object.keys(table).filter(key => !Object.hasOwn(zh, key)), [], "no line without a Chinese source");
    for (const [key, source] of Object.entries(zh)) {
      assert.equal(typeof table[key], "string", `${locale} ${key}`);
      assert.equal(table[key] === "", source === "", `${locale} ${key} is blank only where the source is`);
      assert.deepEqual(slots(table[key]), slots(source), `${locale} ${key}`);
      if (locale !== "ja") assert.doesNotMatch(table[key], /[\u3040-\u30ff\u4e00-\u9fff]/, `${locale} ${key}`);
    }
  });
}

test("the arena shows the chosen language, and no internal code word", () => {
  const before = getLocale();
  try {
    const heading = ["zh-Hant", "en", "ja", "th", "vi"].map(locale => { setLocale(locale); return arenaText("select.start"); });
    assert.equal(new Set(heading).size, 5, heading.join(" / "));
  } finally { setLocale(before); }
  for (const table of Object.values(DATA_ARENA_TEXT)) for (const [key, text] of Object.entries(table)) assert.doesNotMatch(text, /PB-Rank|PixelFX/, key);
});

test("a move has one name in the arena and in auto battle", () => {
  const { names } = JSON.parse(fs.readFileSync(new URL("../src/data/championship/product-arena-move-names.v1.json", import.meta.url), "utf8"));
  for (const [id, row] of Object.entries(names)) ["zh-Hant", "en", "ja", "th", "vi"].forEach((locale, index) => {
    assert.equal(DATA_ARENA_TEXT[locale][`move.${id}`].split(/\s*[｜|]\s*/)[0], row[index], `${locale} ${id}`);
  });
});

test("the Sync EXP panel shows a partner by the name used everywhere else, not the stored Chinese one", () => {
  const main = fs.readFileSync(new URL("../src/championship/app/main.js", import.meta.url), "utf8");
  const panel = main.slice(main.indexOf("function syncGainPanelFor("), main.indexOf("function battleResultBrag("));
  assert.match(panel, /raisingDisplayName\(entry\)/);
  assert.doesNotMatch(panel, /return entry\?\.displayName \|\|/);
});
