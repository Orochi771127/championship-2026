// JOURNEY_MAIN_LINE_20261208 (Owner authorisation 2026-12-08): the Journey is three tabs, 主線戰區 | 同步之塔 | 馴獸師.
// The story's own tab leaves the row; its chapters ride on the six zones' routes, a chapter plays on the ranch and the
// Journey comes back to the same zone, and the rift chart opens from the zone's header. Since Owner 2026-12-19 all
// nineteen chapters and the stages share one order (championship-story-spine-cases holds its rules).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { JOURNEY_TABS, JOURNEY_HOME_TAB, RETIRED_JOURNEY_TABS, retiredJourneyTabs, journeyTabShown } from "../src/championship/contracts/productJourney.js";
import { JOURNEY_ZONE_CHAPTERS, JOURNEY_ZONE_ROUTE_POINTS, journeyZoneRoutePoint, journeyZoneRoutePath, journeyZoneStoryNodes,
  journeyZoneFocusChapter, journeyChapterNeeds, journeyZoneMapSrc } from "../src/championship/data/journeyZoneRoutes.js";
import { MAIN_LINE_STEPS, mainLineState, mainLineStep, storyActorOf } from "../src/championship/data/storyMainLine.js";
import { STORY_VN_CHAPTERS, STORY_VN_MAIN_IDS, storyVnChapterStates, storyVnRewardKey } from "../src/championship/data/storyVnCampaign.js";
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

test("zone to chapter: all nineteen chapters, each once, on the zone and between the stages where they happen", () => {
  const mains = ZONES.flatMap((zone) => JOURNEY_ZONE_CHAPTERS[zone].filter((row) => row.kind === "chapter").map((row) => [row.number, zone, row.at]));
  assert.deepEqual(mains, [[1, 1, "lead"], [2, 1, "end"], [3, 2, "2+"], [4, 2, "end"], [5, 3, "2+"], [6, 3, "3+"], [7, 3, "end"], [8, 4, "lead"], [9, 4, "3+"], [10, 4, "5+"],
    [11, 4, "end"], [12, 5, "3+"], [13, 5, "end"], [14, 6, "lead"], [15, 6, "2+"], [16, 6, "3+"], [17, 6, "4+"], [18, 6, "4++"], [19, 6, "end"]]);
  assert.equal(JOURNEY_ZONE_CHAPTERS[1][0].play.chapterId, "chapter1-first-rift");
  assert.match(source("src/championship/app/ranchStoryBadge.js"), /export const STORY_FIRST_CHAPTER_ID = 'chapter1-first-rift';/);
  for (const row of ZONES.flatMap((zone) => JOURNEY_ZONE_CHAPTERS[zone])) if (row.play.vnChapterId) assert.ok(STORY_VN_CHAPTERS[row.play.vnChapterId], row.id);
  // beside the route: the four side stories next to the chapter they follow, and the union hall
  const beside = ZONES.flatMap((zone) => JOURNEY_ZONE_CHAPTERS[zone].filter((row) => row.kind !== "chapter").map((row) => [zone, row.play.vnChapterId, row.number]));
  assert.deepEqual(beside, [[2, "vn1-s1", 3], [2, "vn1-s2", 3], [4, "vn2-s1", 8], [4, "vn2-s2", 9], [6, "vn3-hub", 0]]);
  for (const [, id, number] of beside) assert.equal(STORY_VN_CHAPTERS[STORY_VN_CHAPTERS[id].after].mapNumber, id === "vn3-hub" ? 19 : number, id);
});

/** The story half of the map as the screen reads it: the line, and the story's own records for what sits beside it. */
const told = (stars, claimed, chapter1Seen) => ({ chapter1Seen, vnStates: storyVnChapterStates(claimed, { entryOpen: chapter1Seen, stageWon: (stage) => Boolean(stars[stage]) }),
  line: mainLineState({ stars, clearedStory: STORY_VN_MAIN_IDS.filter((id) => claimed.includes(storyVnRewardKey(id))), chapter1Seen }) });
const won = (n) => Object.fromEntries(MAIN_LINE_STEPS.filter((step) => step.kind === "stage").slice(0, n).map((step) => [step.id, 1]));

test("a chapter's state comes from the game's own records: stars, the reward ledger and the rift flag, nothing new", () => {
  const fresh = journeyZoneStoryNodes(1, told({}, [], false));
  assert.deepEqual(fresh.map((node) => [node.id, node.state, node.unread]), [["chapter1", "open", true], ["chapter2", "locked", false]]);
  assert.deepEqual(fresh[1].needs, { kind: "chapter", id: "chapter1", number: 1 }, "a locked chapter says what comes first");
  const afterCh1 = journeyZoneStoryNodes(1, told({}, [], true));
  assert.deepEqual(afterCh1[1].needs, { kind: "stage", id: "1-1" }, "after chapter 1, chapter 2 waits on stage 1-1");
  // zone 1 won: the first unread chapter opens
  for (const seen of [false, true]) assert.equal(journeyZoneStoryNodes(1, told(won(6), [], seen))[1].state, seen ? "open" : "locked");
  assert.equal(journeyZoneFocusChapter(1, told(won(6), [], true)), "vn1-c1", "the chart opens on the first chapter not watched");
  // 2-2 won and chapters 2-3 read: chapter 3 is done, both side stories open, chapter 4 waits for the end of the zone
  const later = told(won(8), ["vn1-c1", "vn1-c2"].map(storyVnRewardKey), true);
  assert.deepEqual(journeyZoneStoryNodes(2, later).map((node) => [node.id, node.state]), [["chapter3", "cleared"], ["side1", "open"], ["side2", "open"], ["chapter4", "locked"]]);
  assert.deepEqual(journeyZoneStoryNodes(2, later)[3].needs, { kind: "stage", id: "2-3" });
  assert.equal(journeyZoneStoryNodes(6, later).find((node) => node.id === "union"), undefined);
  // the data module holds no rule of the campaign's own
  assert.doesNotMatch(source("src/championship/data/journeyZoneRoutes.js"), /productCampaign|campaign\./);
  assert.doesNotMatch(source("src/championship/data/storyMainLine.js"), /^import /m);
});

test("no dead end: every mark on the map either plays or says which step comes first", () => {
  const ledgers = [[], ["vn1-c1"], ["vn1-c1", "vn1-c2"], ["vn1-c1", "vn1-c2", "vn1-c3", "vn1-s1"], Object.keys(STORY_VN_CHAPTERS).filter((id) => id.startsWith("vn1-"))]
    .map((ids) => ids.map(storyVnRewardKey));
  for (const claimed of ledgers) for (const chapter1Seen of [false, true]) for (const n of [0, 3, 6, 8, 18, 36]) {
    const story = told(won(n), claimed, chapter1Seen);
    for (const zone of ZONES) for (const node of journeyZoneStoryNodes(zone, story)) {
      if (node.state !== "locked") { assert.ok(node.play.vnChapterId ?? node.play.chapterId, `${node.id} plays`); continue; }
      if (node.kind === "chapter") assert.ok(node.needs && mainLineStep(story.line, node.needs.id).open, `${node.id} points at a step the player can take now`);
      else assert.ok(Number.isInteger(journeyChapterNeeds(node)), node.id);
    }
  }
  // a tapped chapter plays and brings the player back to the same zone; a locked one says why and stays
  const screen = source("src/championship/app/journeyScreen.js");
  assert.match(screen, /if \(chapter\.state === "locked"\) \{ say\(chapter\.needs\?\.kind === "stage" \? waitsFor\(chapter\.needs\) : t\("chapter\.needPrev", \{ n: journeyChapterNeeds\(chapter\) \}\)\); requestArcadeFx\(key, "denied"\); return; \}/);
  assert.match(screen, /readChapter\(key, \{ chapterId: chapter\.play\.vnChapterId \?\? chapter\.play\.chapterId, zone: zone\.zone \}\);/);
  assert.match(screen, /const refused = host\.openStory\(request\);\n    if \(refused\?\.ok === false && !disposed\) \{ say\(reasonText\(refused\.reason\)\);/, "with only an egg the page stays and says why");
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
  for (const zone of ZONES) {
    // what this zone really draws: its six stages, its end, its chapters and what stands beside the route
    const points = [...new Set([...JOURNEY_ZONE_ROUTE_POINTS, ...JOURNEY_ZONE_CHAPTERS[zone].map((row) => row.at)])];
    const marks = points.map((point) => [point, journeyZoneRoutePoint(zone, point)]);
    for (const [point, mark] of marks) for (const v of [mark.x, mark.y, mark.lx, mark.ly]) assert.ok(v >= 6 && v <= 94, `${zone} ${point} ${v}`);
    // the smallest phone map (325 x 487 portrait; 336 x 224 on its side, measured at 667 x 375): marks never touch.
    // On its side each mark is a box: a stage 52 px, the boss 60 px, a chapter or the goal 44 px.
    const side = (point) => (point === 6 ? 60 : typeof point === "number" ? 52 : 44);
    for (const [i, [pa, a]] of marks.entries()) for (const [pb, b] of marks.slice(i + 1)) {
      const reach = (side(pa) + side(pb)) / 2;
      assert.ok(Math.hypot((a.x - b.x) * 3.25, (a.y - b.y) * 4.87) >= reach, `${zone} ${pa}/${pb} portrait`);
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

// JOURNEY_MAP_FOLLOW_20261221 (Owner 2026-12-21: 「把地圖自動捲到選中的那隻王」)
test("a stage or a strength picked on the map brings that stage and its card into view", () => {
  const screen = source("src/championship/app/journeyScreen.js");
  // only a pick follows: other repaints (a sweep, the patrol pod, a return) leave the page where it is
  assert.match(screen, /selectedStage = st\.stage; followPick = true; paint\(\);/);
  assert.match(screen, /selectedTier = row\.tier; followPick = true; paint\(\);/);
  assert.equal(screen.match(/followPick = true/g).length, 2);
  assert.match(screen, /if \(followPick\) \{ followPick = false; setTimeout\(\(\) => \{ if \(!disposed\) followPicked\(\); \}, 0\); \}/);
  // the picked stage with its stars and crown, then its card; the stage first when both do not fit
  assert.match(screen, /'\.cm-journey__map \.cm-journey__stage\[aria-pressed="true"\]'/);
  // beside a wide map the card can end above the stage, whose number plate hangs below it
  assert.match(screen, /const top = Math\.min\(stage\.top - 20, sheet\.top - 8\), bottom = Math\.max\(stage\.bottom \+ 14, sheet\.bottom \+ 8\);/);
  // the sticky tab bar covers the top of the page it scrolls with: the room starts under it
  assert.match(screen, /const bar = view\.contains\(tabs\) && getComputedStyle\(tabs\)\.position === "sticky" \? tabs\.getBoundingClientRect\(\)\.height \+ 6 : 0;/);
  assert.match(screen, /frame = \{ top: box\.top \+ bar, bottom: box\.bottom, height: box\.height - bar \};/);
  assert.match(screen, /const delta = bottom - top <= frame\.height \? \(top < frame\.top \? top - frame\.top : Math\.max\(0, bottom - frame\.bottom\)\) : stage\.top - 20 - frame\.top;/);
  // the stage first leaves the card running past the bottom edge: its start key stays in reach there
  const css = source("src/championship/app/ui/journey.css");
  assert.match(css, /\.cm-journey__field \.cm-journey__detail > \.cm-journey__pod-actions \{ --under: max\(20px, var\(--safe-bottom, 0px\)\); --pad-b: 12px;\n  position: sticky; bottom: calc\(-1 \* var\(--under\)\);/);
  // the bar ends on the card's own bottom edge, so it never lifts while the whole card shows
  assert.match(css, /margin-block: -6px calc\(-1 \* var\(--pad-b\)\); padding-block: 6px var\(--pad-b\);/);
  assert.match(css, /\.cm-journey__scroll:has\(\.cm-journey__field\) \{ scroll-padding-bottom: 84px; \}/);
  // the wide layout's side column is for the patrol pod's keys, never a stage card's (it covered the strength keys)
  const sets = source("src/championship/app/ui/layoutSets.css");
  assert.match(sets, /\.cm-journey \.cm-journey__pod > \.cm-journey__pod-actions \{ grid-column: 2; grid-row: 1 \/ span 3; \}/);
  assert.doesNotMatch(sets, /\.cm-journey \.cm-journey__pod-actions \{ grid-column/);
  // whichever box scrolls: the page on a phone, the tab body on a short landscape screen
  assert.match(screen, /getComputedStyle\(view\)\.overflowY\) && view\.scrollHeight > view\.clientHeight \+ 1/);
  // the player's own motion setting comes before the system's
  assert.match(screen, /const reduced = motion === "reduced" \|\| \(motion !== "full" && matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\);/);
  assert.match(screen, /behavior: reduced \? "auto" : "smooth"/);
  // a prize frame keeps its room before the picture arrives, so nothing moves after the scroll and no late jump follows
  assert.match(source("src/championship/app/tamerTitlesPage.js"), /decoding: "async", width: 240, height: 146 \}\);/);
  assert.doesNotMatch(screen, /followPicked\(true\)/);
});

test("an egg never plays the partner in a scene: the selected one if hatched, else the first hatched, else nobody", () => {
  const speciesOf = (entry) => entry.species;
  for (let egg = 0; egg < 8; egg += 1) assert.equal(storyActorOf([{ creatureId: "a", species: egg }], "a", speciesOf), null, `egg ${egg}`);
  const egg = { creatureId: "egg", species: 3 }, one = { creatureId: "one", species: 14 }, two = { creatureId: "two", species: 60 };
  assert.equal(storyActorOf([egg, one, two], "two", speciesOf), two);
  assert.equal(storyActorOf([egg, one, two], "egg", speciesOf), one);
  assert.equal(storyActorOf([egg, one], null, speciesOf), one);
  assert.equal(storyActorOf([], null, speciesOf), null);
  assert.equal(storyActorOf([{ creatureId: "x", species: undefined }], "x", speciesOf), null, "an unread species is not an actor");
  assert.deepEqual(LOCALES.map((locale) => journeyText("reason.EGG_ONLY", {}, locale)),
    ["蛋快孵了，先回牧場", "Hatch your egg at the ranch first", "もうすぐ孵化！先に牧場へ", "ไข่ใกล้ฟักแล้ว กลับไปที่ฟาร์มก่อน", "Trứng sắp nở, về trang trại trước nhé"]);
});
