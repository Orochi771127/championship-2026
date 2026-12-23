// One main line (Owner 2026-12-19): the nineteen story chapters and the thirty-six zone stages in a single order.
// A won stage leads into the next chapter and a chapter into the next stage; nothing new is saved, and no older save
// may lose a star or a chapter, or stand anywhere without a next step it can really take.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { MAIN_LINE_CHAPTERS, MAIN_LINE_STEPS, mainLineState, mainLineStep, mainLineNeeds, mainLineChapterNext, mainLineNameFade, mainLineStageBefore } from "../src/championship/data/storyMainLine.js";
import { STORY_VN_CHAPTERS, STORY_VN_MAIN_IDS, storyVnChapterStates, storyVnRewardKey } from "../src/championship/data/storyVnCampaign.js";
import { JOURNEY_ZONE_CHAPTERS, journeyZoneRoutePoint, journeyZoneStoryNodes } from "../src/championship/data/journeyZoneRoutes.js";
import { stageOpen } from "../src/championship/contracts/productCampaign.js";
import { storyStageText, mainLineChapterText, STORY_STAGE_COPY } from "../src/championship/text/storyStageText.js";

const source = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const STAGES = MAIN_LINE_STEPS.filter((step) => step.kind === "stage").map((step) => step.id);
const VN = MAIN_LINE_CHAPTERS.filter((row) => row.play.vnChapterId).map((row) => row.play.vnChapterId);

test("one order: 36 stages and 19 chapters, each once, the chapters where the story puts them", () => {
  assert.equal(STAGES.length, 36);
  assert.deepEqual(MAIN_LINE_CHAPTERS.map((row) => row.number), Array.from({ length: 19 }, (_, i) => i + 1));
  assert.deepEqual(VN, [...STORY_VN_MAIN_IDS]);
  for (const row of MAIN_LINE_CHAPTERS) if (row.play.vnChapterId) assert.equal(STORY_VN_CHAPTERS[row.play.vnChapterId].mapNumber, row.number, row.id);
  assert.deepEqual(MAIN_LINE_STEPS.slice(0, 12).map((step) => step.id), ["chapter1", "1-1", "1-2", "1-3", "1-4", "1-5", "1-6", "chapter2", "2-1", "2-2", "chapter3", "2-3"]);
  assert.deepEqual(MAIN_LINE_STEPS.slice(-3).map((step) => step.id), ["6-5", "6-6", "chapter19"]);
  assert.equal(mainLineStageBefore("vn1-c2"), "2-2");
  assert.equal(mainLineStageBefore("vn1-s1"), null);
});

/** What the game itself would allow for `step` with these records. */
function reallyOpen(step, stars, claimed, seen) {
  if (step.kind === "stage") return stageOpen({ stars }, step.zone, step.stage);
  if (step.play.chapterId) return true;
  const rows = storyVnChapterStates(claimed, { entryOpen: seen, stageWon: (stage) => (stars[stage] ?? 0) > 0 });
  return rows.find((row) => row.id === step.play.vnChapterId).state !== "locked";
}

test("every older save goes on: whatever mix of stars and chapters it holds, the next step can be taken, to the very end", () => {
  let seed = 20261219;
  const random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  const saves = [];
  // played one side only, or one far ahead of the other
  for (const won of [0, 1, 6, 8, 17, 18, 30, 36]) for (const read of [0, 1, 3, 6, 12, 18]) saves.push([won, VN.slice(0, read)]);
  // chapters claimed in any mix (the story map once opened them by other rules)
  for (let i = 0; i < 60; i += 1) saves.push([Math.floor(random() * 37), VN.filter(() => random() < 0.5)]);
  for (const [won, read] of saves) for (const chapter1Seen of [false, true]) {
    const stars = Object.fromEntries(STAGES.slice(0, won).map((id) => [id, 1 + Math.floor(random() * 3)]));
    const claimed = read.map(storyVnRewardKey), cleared = [...read];
    let seen = chapter1Seen, steps = 0;
    const kept = { ...stars };
    for (;;) {
      const state = mainLineState({ stars, clearedStory: cleared, chapter1Seen: seen });
      for (const id of STAGES.filter((stage) => stars[stage])) assert.equal(mainLineStep(state, id).open, true, `a won stage stays open: ${id}`);
      for (const row of MAIN_LINE_CHAPTERS) if (cleared.includes(row.play.vnChapterId)) assert.equal(mainLineStep(state, row.id).open, true);
      if (!state.next) { assert.ok(state.done >= 54); break; }
      assert.equal(mainLineStep(state, state.next.id).open, true);
      assert.equal(reallyOpen(state.next, stars, claimed, seen), true, `${won} stars, ${read.length} chapters: ${state.next.id}`);
      if (state.next.kind === "stage") stars[state.next.id] = 1;
      else if (state.next.play.chapterId) seen = true;
      else { cleared.push(state.next.play.vnChapterId); claimed.push(storyVnRewardKey(state.next.play.vnChapterId)); }
      assert.ok((steps += 1) <= 55, "it ends");
    }
    for (const [id, n] of Object.entries(kept)) assert.equal(stars[id], n, "no star is touched");
  }
});

test("a new game: chapter 1 opens before 1-1 so zone 1 never plays out of order", () => {
  const fresh = mainLineState();
  assert.equal(fresh.next.id, "chapter1");
  assert.equal(mainLineStep(fresh, "chapter1").open, true);
  assert.equal(mainLineStep(fresh, "1-1").open, false, "1-1 waits for chapter 1 so registration happens first");
  assert.deepEqual(mainLineNeeds(fresh, "1-1"), { kind: "chapter", id: "chapter1", number: 1 });
  const afterCh1 = mainLineState({ chapter1Seen: true });
  assert.equal(afterCh1.next.id, "1-1");
  assert.equal(mainLineStep(afterCh1, "1-1").open, true);
  assert.equal(mainLineState({ stars: { "1-1": 1 }, chapter1Seen: true }).next.id, "1-2");
  const zone = Object.fromEntries(["1-1", "1-2", "1-3", "1-4", "1-5", "1-6"].map((id) => [id, 1]));
  assert.equal(mainLineChapterNext(mainLineState({ stars: zone })).id, "chapter1");
  const beaten = mainLineState({ stars: zone, chapter1Seen: true });
  assert.equal(mainLineChapterNext(beaten).id, "chapter2");
  assert.equal(mainLineStep(beaten, "2-1").open, false);
  assert.deepEqual(mainLineNeeds(beaten, "2-1"), { kind: "chapter", id: "chapter2", number: 2 });
  assert.deepEqual(mainLineNeeds(beaten, "chapter3"), { kind: "chapter", id: "chapter2", number: 2 });
  const told = mainLineState({ stars: zone, clearedStory: ["vn1-c1"] });
  assert.equal(told.next.id, "2-1");
  assert.deepEqual(mainLineNeeds(told, "chapter3"), { kind: "stage", id: "2-1" });
  assert.equal(mainLineNeeds(told, "2-1"), null);
});

test("no stage can be fought ahead of its chapter: the battle itself refuses, and says what to do first", () => {
  const won = (last) => Object.fromEntries(STAGES.slice(0, STAGES.indexOf(last) + 1).map((id) => [id, 1]));
  for (const row of MAIN_LINE_CHAPTERS.filter((chapter) => chapter.after && chapter.after !== "6-6")) {
    const read = VN.slice(0, VN.indexOf(row.play.vnChapterId));
    const after = STAGES[STAGES.indexOf(row.after) + 1];
    const held = mainLineState({ stars: won(row.after), clearedStory: read, chapter1Seen: true });
    assert.equal(stageOpen({ stars: won(row.after) }, ...after.split("-").map(Number)), true, "the campaign alone would let it through");
    assert.deepEqual(mainLineNeeds(held, after), { kind: "chapter", id: row.id, number: row.number }, after);
  }
  const main = source("src/championship/app/main.js"), start = main.slice(main.indexOf("async function startZoneStage("));
  assert.ok(start.indexOf("mainLineNeeds(mainLineNow()") > 0 && start.indexOf("mainLineNeeds(mainLineNow()") < start.indexOf("app.beginCampaignStage("), "checked before the stage begins");
  assert.equal(main.split("app.beginCampaignStage(").length, 2, "one way into a stage");
  assert.match(source("src/championship/app/journeyScreen.js"), /say\(result\.needs \? waitsFor\(result\.needs\) : reasonText\(result\.reason\)\)/);
});

test("the partner's name fades one step per zone boss and comes back after the last fight; a replay keeps its own step", () => {
  assert.deepEqual(["chapter1", "1-6", "chapter2", "2-6", "chapter4", "chapter7", "4-1", "chapter11", "5-6", "chapter13", "6-6", "chapter19"].map(mainLineNameFade),
    [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 0]);
  assert.equal(mainLineNameFade("nowhere"), 0);
});

test("the map: every chapter has its own place on its zone, and the game's own rules decide what opens", () => {
  for (const zone of [1, 2, 3, 4, 5, 6]) {
    const places = JOURNEY_ZONE_CHAPTERS[zone].map((row) => row.at);
    assert.equal(new Set(places).size, places.length, `zone ${zone}`);
    for (const at of places) { const p = journeyZoneRoutePoint(zone, at); for (const v of [p.x, p.y, p.lx, p.ly]) assert.ok(v >= 6 && v <= 94, `${zone} ${at} ${v}`); }
  }
  const line = mainLineState({ stars: { "1-1": 3 }, chapter1Seen: true });
  const two = journeyZoneStoryNodes(1, { vnStates: [], line }).find((node) => node.id === "chapter2");
  assert.equal(two.state, "locked");
  assert.deepEqual(two.needs, { kind: "stage", id: "1-2" });
  const main = source("src/championship/app/main.js");
  assert.match(main, /return storyVnChapterStates\(claimed, \{ entryOpen, stageWon: stage => won\.has\(stage\) \}\);/);
  assert.match(main, /if \(\(map \|\| !chapterId\) && refusedByGoal\('STORY'\)\) return;/, "a chapter on the route needs no goal of its own");
});

test("words: short, in six languages, and every chapter has a title and a line", () => {
  for (const locale of ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]) {
    for (const key of Object.keys(STORY_STAGE_COPY["zh-Hant"])) {
      assert.ok(STORY_STAGE_COPY[locale][key], locale + key);
      assert.ok(storyStageText(key, locale), locale + key);
    }
    // The director's longer lines are literal, including the seven-character tamer token.
    // Letters take less room than Chinese characters: each language has the longest line its own brief allowed.
    const longest = { en: 110, ja: 48, th: 120, vi: 120 }[locale] ?? 28;
    const limits = { NM_ST4_4_BEFORE_10: 29, NM_ST4_5_BEFORE_08: 32, NM_ST6_2_BEFORE_05: 31, NM_ST5_5_WIN: 30 };
    for (const key of Object.keys(STORY_STAGE_COPY[locale])) {
      const length = [...storyStageText(key, locale, { n: 12, stage: "3-4" })].length;
      assert.ok(length <= (locale.startsWith("zh") && limits[key] || longest), `${locale} ${key}`);
    }
    for (const row of MAIN_LINE_CHAPTERS) { const words = mainLineChapterText(row, locale); assert.ok(words.title && words.summary, `${locale} ${row.id}`); }
  }
});
