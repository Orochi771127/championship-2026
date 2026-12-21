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

const LOCAL = { protocol: "http:", hostname: "127.0.0.1" };
test("?modes=all shows every tab again on this computer; any other query keeps them off", () => {
  assert.deepEqual([...retiredJourneyTabs("?modes=all", LOCAL)], []);
  assert.deepEqual([...retiredJourneyTabs("?friends=1&modes=all", LOCAL)], []);
  for (const search of ["", "?modes=some", "?mode=HARBOR", null, undefined]) assert.deepEqual([...retiredJourneyTabs(search, LOCAL)], [...RETIRED_JOURNEY_TABS]);
  for (const id of RETIRED_JOURNEY_TABS) assert.equal(journeyTabShown(id, { retired: retiredJourneyTabs("?modes=all", LOCAL) }), true);
});

// Owner 2026-12-20: the retired modes still pay, so a link must not open them for a player.
test("?modes=all counts for nothing at a public or missing address", () => {
  for (const href of ["https://cyberpartnergame.com/championship.html", "https://www.cyberpartnergame.com/championship.html",
    "https://test.cyberpartnergame.com/championship.html", "https://orochi771127.github.io/championship-2026/championship.html",
    "https://localhost.example.com/", "http://192.168.1.20:8761/"]) {
    assert.deepEqual([...retiredJourneyTabs("?modes=all", new URL(href))], [...RETIRED_JOURNEY_TABS], href);
  }
  for (const location of [null, {}]) assert.deepEqual([...retiredJourneyTabs("?modes=all", location)], [...RETIRED_JOURNEY_TABS]);
  assert.deepEqual([...retiredJourneyTabs("?modes=all")], [...RETIRED_JOURNEY_TABS], "no page address here");
  // The screens pass the query alone, so the host is always the page's own address.
  for (const path of ["src/championship/app/main.js", "src/championship/app/journeyScreen.js"]) {
    const calls = source(path).match(/retiredJourneyTabs\([^()]*\)/g) ?? [];
    assert.ok(calls.length > 0, path);
    for (const call of calls) assert.match(call, /^retiredJourneyTabs\(globalThis\.location\?\.search \?\? (''|"")\)$/, path);
  }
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
