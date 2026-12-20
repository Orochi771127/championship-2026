// JOURNEY_MAIN_LINE_20261208 (Owner authorisation 2026-12-08): the Journey is three tabs, 主線戰區 | 同步之塔 | 馴獸師.
// The story's own tab leaves the row; its chapters ride on the six zones' routes (zone 1 = chapters 1-2, zones 2-6 =
// chapters 3-7), a chapter plays on the ranch and the Journey comes back to the same zone, and the rift chart opens
// from the zone's header. No lock is added in either direction.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { JOURNEY_TABS, JOURNEY_HOME_TAB, RETIRED_JOURNEY_TABS, retiredJourneyTabs, journeyTabShown } from "../src/championship/contracts/productJourney.js";
import { JOURNEY_ZONE_CHAPTERS, JOURNEY_ZONE_ROUTE_POINTS, journeyZoneRoutePoint, journeyZoneRoutePath, journeyZoneStoryNodes,
  journeyZoneFocusChapter, journeyChapterNeeds, journeyZoneMapSrc } from "../src/championship/data/journeyZoneRoutes.js";
import { STORY_VN_CHAPTERS, storyVnChapterStates, storyVnRewardKey } from "../src/championship/data/storyVnCampaign.js";
import { journeyText } from "../src/championship/text/journeyText.js";

const source = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sha = (path) => createHash("sha256").update(fs.readFileSync(new URL(`../${path}`, import.meta.url))).digest("hex");
const ZONES = [1, 2, 3, 4, 5, 6];
const LOCALES = ["zh-Hant", "en", "ja", "th", "vi"];

test("three tabs, the main line first; the story tab is retired but still drawn with ?modes=all", () => {
  assert.deepEqual([...JOURNEY_TABS], ["ZONES", "TOWER", "FEED"]);
  assert.equal(JOURNEY_HOME_TAB, "ZONES");
  assert.ok(RETIRED_JOURNEY_TABS.includes("STORY"));
  for (const id of JOURNEY_TABS) assert.equal(journeyTabShown(id), true, id);
  assert.equal(journeyTabShown("STORY"), false);
  assert.equal(journeyTabShown("STORY", { retired: retiredJourneyTabs("?modes=all", { protocol: "http:", hostname: "127.0.0.1" }) }), true, "QA can still reach the old tab");
  const screen = source("src/championship/app/journeyScreen.js");
  assert.match(screen, /const entries = \[\["ZONES", t\("zones"\)\], \["TOWER", t\("tower"\)\], \["FEED", t\("feed"\)\]\];/);
  assert.match(screen, /let tab = host\.prefill\?\.tab \?\? JOURNEY_HOME_TAB,/);
  assert.doesNotMatch(screen, /DATA_ARENA_SIDE_TAG|cm-journey__side-tag|waveOf\(/, "no side-line tag and no wave chip on the main line");
  assert.deepEqual(LOCALES.map((locale) => journeyText("zones", {}, locale)), ["主線戰區", "Campaign zones", "メインエリア", "เส้นทางหลัก", "Tuyến chính"]);
  assert.equal(journeyText("feed", {}, "zh-Hant"), "馴獸師");
});

test("zone to chapter: zone 1 holds chapters 1 and 2, zones 2-6 hold chapters 3-7, each chapter once", () => {
  const mains = ZONES.flatMap((zone) => JOURNEY_ZONE_CHAPTERS[zone].filter((row) => row.kind === "chapter").map((row) => [zone, row.number]));
  assert.deepEqual(mains, [[1, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7]]);
  assert.equal(JOURNEY_ZONE_CHAPTERS[1][0].play.chapterId, "chapter1-first-rift");
  assert.match(source("src/championship/app/ranchStoryBadge.js"), /export const STORY_FIRST_CHAPTER_ID = 'chapter1-first-rift';/);
  const vn = ZONES.flatMap((zone) => JOURNEY_ZONE_CHAPTERS[zone]).map((row) => row.play.vnChapterId).filter(Boolean);
  assert.deepEqual(vn, ["vn1-c1", "vn1-c2", "vn1-s1", "vn1-s2", "vn1-c3", "vn1-c4", "vn1-c5", "vn1-c6"]);
  for (const id of vn) assert.ok(STORY_VN_CHAPTERS[id], id);
  // the side stories follow chapter 3 (vn1-c2) and sit on zone 2, beside it
  for (const id of ["vn1-s1", "vn1-s2"]) assert.equal(STORY_VN_CHAPTERS[id].after, "vn1-c2");
  assert.deepEqual(JOURNEY_ZONE_CHAPTERS[2].map((row) => row.at), ["lead", "side1", "side2"]);
});

test("a chapter's state is the story's own: the rift flag and the reward ledger, nothing new", () => {
  // a new save: chapter 1 waits unread; the VN chapters stay as the story map has them
  const fresh = { vnStates: storyVnChapterStates([], { entryOpen: false }), chapter1Seen: false };
  const one = journeyZoneStoryNodes(1, fresh);
  assert.deepEqual(one.map((node) => [node.id, node.state, node.unread]), [["chapter1", "open", true], ["chapter2", "locked", false]]);
  assert.equal(journeyChapterNeeds(one[1]), 1, "a locked chapter names the one before it");
  // chapter 1 seen: chapter 2 opens and glows
  const seen = { vnStates: storyVnChapterStates([], { entryOpen: true }), chapter1Seen: true };
  assert.deepEqual(journeyZoneStoryNodes(1, seen).map((node) => [node.state, node.unread]), [["cleared", false], ["open", true]]);
  assert.equal(journeyZoneFocusChapter(1, seen), "vn1-c1", "the chart opens on the first chapter not watched");
  // vn1-c1 and vn1-c2 cleared: chapter 3 is read, both side stories open, chapter 4 on zone 3 opens
  const claimed = [storyVnRewardKey("vn1-c1"), storyVnRewardKey("vn1-c2")];
  const later = { vnStates: storyVnChapterStates(claimed, { entryOpen: true }), chapter1Seen: true };
  assert.deepEqual(journeyZoneStoryNodes(2, later).map((node) => [node.id, node.state]), [["chapter3", "cleared"], ["side1", "open"], ["side2", "open"]]);
  assert.equal(journeyZoneStoryNodes(3, later)[0].state, "open");
  assert.equal(journeyZoneStoryNodes(6, later)[0].state, "locked");
  // nothing on the zone side: the story never reads the campaign, and the campaign never reads the story
  const routes = source("src/championship/data/journeyZoneRoutes.js");
  assert.doesNotMatch(routes, /productCampaign|campaign\./);
});

test("no dead end: every chapter either plays or names an earlier chapter that is on a map", () => {
  const onMap = new Set(ZONES.flatMap((zone) => JOURNEY_ZONE_CHAPTERS[zone].filter((row) => row.kind === "chapter").map((row) => row.number)));
  const saves = [[], ["vn1-c1"], ["vn1-c1", "vn1-c2"], ["vn1-c1", "vn1-c2", "vn1-c3", "vn1-s1"], Object.keys(STORY_VN_CHAPTERS).filter((id) => id.startsWith("vn1-"))]
    .map((ids) => ids.map(storyVnRewardKey));
  for (const claimed of saves) for (const chapter1Seen of [false, true]) {
    const story = { vnStates: storyVnChapterStates(claimed, { entryOpen: chapter1Seen || claimed.length > 0 }), chapter1Seen };
    for (const zone of ZONES) for (const node of journeyZoneStoryNodes(zone, story)) {
      if (node.state === "locked") assert.ok(onMap.has(journeyChapterNeeds(node)), `${node.id} points at a chapter the player can find`);
      else assert.ok(node.play.vnChapterId ?? node.play.chapterId, `${node.id} plays`);
    }
  }
  // a tapped chapter plays and brings the player back to the same zone; a locked one says why and stays
  const screen = source("src/championship/app/journeyScreen.js");
  assert.match(screen, /if \(chapter\.state === "locked"\) \{ say\(t\("chapter\.needPrev", \{ n: journeyChapterNeeds\(chapter\) \}\)\); requestArcadeFx\(key, "denied"\); return; \}/);
  assert.match(screen, /host\.openStory\(\{ chapterId: chapter\.play\.vnChapterId \?\? chapter\.play\.chapterId, zone: zone\.zone \}\);/);
  assert.match(screen, /chart\.dataset\.journeyAction = "star-map";/);
  const main = source("src/championship/app/main.js");
  assert.match(main, /openStory: \(request\) => openStoryFromJourney\(request\),/);
  assert.match(main, /const prefill = Object\.freeze\(\{ tab: 'ZONES', \.\.\.\(Number\.isInteger\(zone\) \? \{ zone \} : \{\}\) \}\);/);
  assert.match(main, /pendingJourney = prefill;\n  app\.openBattle\(\);/);
  assert.match(main, /if \(\+\+tries < 60\) setTimeout\(attempt, 150\);\n    else returnToJourney\(zone\);/, "a ranch that never comes up still returns the player");
  assert.match(main, /const opened = await openStoryMap\(\{ chapterId: chapterId \?\? STORY_FIRST_CHAPTER_ID, source: 'journey', onClosed: back \}\);\n    if \(!opened\) back\(\);/);
  assert.match(main, /onClosed\?\.\(\);/, "closing the chart is a way back too");
});

test("the route: every mark inside the map and clear of its neighbours, in portrait and on its side", () => {
  const points = [...JOURNEY_ZONE_ROUTE_POINTS, "side1", "side2"];
  for (const zone of ZONES) {
    const marks = points.map((point) => [point, journeyZoneRoutePoint(zone, point)]);
    for (const [point, mark] of marks) for (const v of [mark.x, mark.y, mark.lx, mark.ly]) assert.ok(v >= 6 && v <= 94, `${zone} ${point} ${v}`);
    // the smallest phone map (325 x 487 portrait; 336 x 224 on its side, measured at 667 x 375): marks never touch.
    // On its side each mark is a box: a stage 52 px, the boss 60 px, a chapter or the goal 44 px.
    const side = (point) => (point === 6 ? 60 : typeof point === "number" ? 52 : 44);
    for (const [i, [pa, a]] of marks.entries()) for (const [pb, b] of marks.slice(i + 1)) {
      // the side stories are drawn in zone 2 only
      if (zone !== 2 && (String(pa).startsWith("side") || String(pb).startsWith("side"))) continue;
      assert.ok(Math.hypot((a.x - b.x) * 3.25, (a.y - b.y) * 4.87) >= 60, `${zone} ${pa}/${pb} portrait`);
      const reach = (side(pa) + side(pb)) / 2;
      assert.ok(Math.abs(a.lx - b.lx) * 3.36 >= reach || Math.abs(a.ly - b.ly) * 2.24 >= reach, `${zone} ${pa}/${pb} landscape`);
    }
    for (const [point, mark] of marks) {
      const half = side(point) / 2;
      assert.ok(mark.lx * 3.36 >= half && (100 - mark.lx) * 3.36 >= half && mark.ly * 2.24 >= half && (100 - mark.ly) * 2.24 >= half,
        `${zone} ${point} inside the landscape frame`);
    }
    assert.equal(journeyZoneRoutePath(zone).match(/Q/g).length, JOURNEY_ZONE_ROUTE_POINTS.length - 1);
    assert.equal(journeyZoneRoutePath(zone, "portrait", 3).match(/Q/g).length, 3, "the walked part stops at the last cleared stage");
    assert.match(journeyZoneRoutePath(zone, "landscape"), /^M8 /, "on its side the route starts at the left");
  }
  assert.notDeepEqual(journeyZoneRoutePoint(1, 1), journeyZoneRoutePoint(2, 1), "even zones are mirrored");
});

test("each zone map is a crop of the hunt maps' own Blender render, listed with its hash", () => {
  const manifest = JSON.parse(source("assets/production/journey/zone-maps-r1/manifest.json"));
  assert.equal(manifest.sourceAssetId, "art:hunt:three-fallback:20261023");
  for (const zone of ZONES) {
    const src = journeyZoneMapSrc(zone), frame = manifest.frames.find((row) => row.zone === zone);
    assert.equal(src, `assets/production/journey/zone-maps-r1/zone${zone}.webp`);
    assert.equal(frame.src, src);
    assert.equal(sha(src), frame.sha256, src);
    assert.equal(sha(frame.source.src), frame.source.sha256, frame.source.src);
    assert.equal(frame.source.crop.height, frame.source.crop.width * 1.5, "2:3, the map's own shape");
    assert.ok(frame.bytes < 120000, `${src} stays light`);
  }
  for (const bad of [0, 7, "1", null]) assert.equal(journeyZoneMapSrc(bad), null);
  const allow = JSON.parse(source("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json"));
  for (const zone of ZONES) assert.equal(allow.files.find((row) => row.path === journeyZoneMapSrc(zone))?.sha256, sha(journeyZoneMapSrc(zone)));
  const index = JSON.parse(source("assets/production/ART_PRODUCTION_INDEX.json"));
  assert.equal(index.entries.find((entry) => entry.assetId === "art:journey:zone-maps:r1")?.manifestPath, "assets/production/journey/zone-maps-r1/manifest.json");
});

test("the map's words are short and in five languages", () => {
  for (const locale of LOCALES) {
    for (const key of ["map.starMap", "map.side", "map.here", "chapter.open", "chapter.cleared", "chapter.locked", "od.point", "talents.open", "preset.title", "workshop.title", "workshop.soon"]) {
      const word = journeyText(key, { n: 3, level: 2, stars: 9, total: 18, spent: 4, points: 9, free: 5 }, locale);
      assert.ok(word && word !== key, `${locale} ${key}`);
      assert.ok([...word].length <= 18, `${locale} ${key}: ${word}`);
    }
  }
});
