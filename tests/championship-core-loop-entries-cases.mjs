// CORE_LOOP_ENTRIES_20261130 (Owner 2026-11-30): the cyber dungeon, the challenge waves and the practice series
// leave the Journey row and the battle menu; their rules stay, and a run that is still open keeps its tab.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { RETIRED_JOURNEY_TABS, retiredJourneyTabs, journeyTabShown } from "../src/championship/contracts/productJourney.js";

const source = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// JOURNEY_MAIN_LINE_20261208 (Owner 2026-12-08): the story joins the zones' routes, so its own tab leaves the row too.
test("four Journey tabs are off the row; the zones, the tower and the tamer stay", () => {
  assert.deepEqual([...RETIRED_JOURNEY_TABS], ["DUNGEON", "STORY", "CHALLENGE", "PRACTICE"]);
  for (const id of ["TOWER", "FEED", "ZONES"]) assert.equal(journeyTabShown(id), true, id);
  for (const id of RETIRED_JOURNEY_TABS) assert.equal(journeyTabShown(id), false, id);
});

test("a retired tab stays while its own run is open, so nothing is settled for the player", () => {
  assert.equal(journeyTabShown("CHALLENGE", { openRuns: ["CHALLENGE"] }), true);
  assert.equal(journeyTabShown("PRACTICE", { openRuns: ["CHALLENGE"] }), false);
  assert.equal(journeyTabShown("DUNGEON", { openRuns: ["DUNGEON", "PRACTICE"] }), true);
});

test("?modes=all shows every tab again; any other address keeps them off", () => {
  assert.deepEqual([...retiredJourneyTabs("?modes=all")], []);
  assert.deepEqual([...retiredJourneyTabs("?friends=1&modes=all")], []);
  for (const search of ["", "?modes=some", "?mode=HARBOR", null, undefined]) assert.deepEqual([...retiredJourneyTabs(search)], [...RETIRED_JOURNEY_TABS]);
  for (const id of RETIRED_JOURNEY_TABS) assert.equal(journeyTabShown(id, { retired: retiredJourneyTabs("?modes=all") }), true);
});

test("the Journey row, the dungeon pillar and the partner card's practice shortcut all read the same list", () => {
  const journey = source("src/championship/app/journeyScreen.js");
  assert.match(journey, /entries\.filter\(\(\[id\]\) => tabShown\(id\)\)/);
  assert.match(journey, /if \(!tabShown\(tab\)\) tab = JOURNEY_HOME_TAB;/);
  assert.match(journey, /journeyTabShown\(id, \{ retired: retiredTabs, openRuns: openRunTabs\(\) \}\)/);
  const main = source("src/championship/app/main.js");
  assert.match(main, /retiredJourneyTabs\(globalThis\.location\?\.search \?\? ''\)\.includes\('DUNGEON'\) \? \{\} : \{\s*dungeonTitle:/);
  assert.match(main, /onOpenPracticeFor: retiredJourneyTabs\(globalThis\.location\?\.search \?\? ''\)\.includes\('PRACTICE'\) \? null :/);
  assert.match(source("src/championship/app/vs5Screens.js"), /typeof onOpenJourney === 'function' && pCopy\.dungeonTitle/);
});

test("nothing was deleted: the retired modes' rules are still exported", async () => {
  const dungeon = await import("../src/championship/contracts/productCyberDungeon.js");
  const wave = await import("../src/championship/contracts/productWaveRun.js");
  const practice = await import("../src/championship/contracts/productTacticPractice.js");
  assert.equal(typeof dungeon.createCyberDungeonRun, "function");
  assert.equal(typeof wave.createWaveRun, "function");
  assert.equal(typeof practice.createTacticPracticeSeries, "function");
});
