// Story mode part one, the half-body story theater (Owner 2026-11-11): the
// chapter data, its five-locale copy, the scene plates on disk, the stage
// layouts and the director's branches, run against fakes. No DOM, storage or
// network is touched by the data or the director.
import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import crypto from "node:crypto";

import {
  STORY_VN_BACKGROUNDS, STORY_VN_CAST, STORY_VN_CHAPTERS, STORY_VN_CHAPTER_IDS, STORY_VN_MAIN_IDS, STORY_VN_SIDE_IDS, STORY_VN_SPEAKERS,
  storyVnChapterKeys, storyVnChapterStates, storyVnRewardKey, validateStoryVnChapter
} from "../src/championship/data/storyVnCampaign.js";
import { STORY_VN_COPY, STORY_VN_LOCALES, storyVnText } from "../src/championship/text/storyVnText.js";
import { STORY_RIFT_MAP_NODES } from "../src/championship/data/storyRiftMap.js";
import { storyStageScene } from "../src/championship/data/storyStages.js";
import { storyVnBustLayout, storyVnPlateLayout } from "../src/championship/presentation/story/storyVnStage.js";
import { storyVnFieldClamp, storyVnFieldDepth, storyVnFieldLayout } from "../src/championship/presentation/story/storyVnField.js";
import { createStoryVnDirector } from "../src/championship/presentation/story/storyVnDirector.js";
import { databaseHeroPortrait } from "../src/championship/presentation/databaseHeroPortraits.js";
import { STORY_VN_EXPRESSIONS, STORY_VN_MOOD_EXPRESSION, storyVnExpression } from "../src/championship/data/storyVnExpressions.js";

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// ---- data -------------------------------------------------------------------
test("three parts of main chapters, side stories, requests and the part-three hub validate and end", () => {
  const p3 = ["vn3-c1", "vn3-c2", "vn3-c3", "vn3-c4", "vn3-c5", "vn3-c6"];
  assert.deepEqual(STORY_VN_MAIN_IDS, ["vn1-c1", "vn1-c2", "vn1-c3", "vn1-c4", "vn1-c5", "vn1-c6", "vn2-c1", "vn2-c2", "vn2-c3", "vn2-c4", "vn2-c5", "vn2-c6", ...p3]);
  assert.deepEqual(STORY_VN_SIDE_IDS, ["vn1-s1", "vn1-s2", "vn2-s1", "vn2-s2", "vn3-r1", "vn3-r2", "vn3-r3", "vn3-r4", "vn3-r5", "vn3-r6"]);
  for (const id of STORY_VN_CHAPTER_IDS) {
    assert.deepEqual(validateStoryVnChapter(id), [], id);
    assert.equal(STORY_VN_CHAPTERS[id].beats.at(-1).type, "end", id);
    if (STORY_VN_CHAPTERS[id].hub) assert.equal(STORY_VN_CHAPTERS[id].reward, undefined, `${id}: a hub pays nothing`);
    else assert.equal(STORY_VN_CHAPTERS[id].reward.tickets, 1, `${id}: one ticket per chapter (Owner 2026-11-11)`);
  }
  // The old street, vault and forest remain walkable alongside requests and the hub.
  for (const id of [...p3.slice(1, 4), "vn3-r1", "vn3-r2", "vn3-r3", "vn3-r5", "vn3-r6", "vn3-hub"]) assert.ok(STORY_VN_CHAPTERS[id].beats.some(beat => beat.type === "explore"), id);
  // A spot never stages actors over the field, and every field has a way out.
  assert.deepEqual(validateStoryVnChapter("x", { beats: [{ type: "explore", field: "lobby", spots: [{ id: "a", kind: "inspect", at: [10, 10], beats: [{ type: "enter", who: "partner" }] }] }, { type: "end" }] }),
    ["x#0.a#0: enter inside a spot", "x#0: no way out"]);
  const battleBeats = beats => beats.flatMap(beat => [beat, ...(beat.spots ?? []).flatMap(s => battleBeats(s.beats ?? []))]).filter(b => b.type === "battle");
  assert.deepEqual(STORY_VN_CHAPTER_IDS.filter(id => battleBeats(STORY_VN_CHAPTERS[id].beats).length), ["vn2-s2", "vn3-r4"]);
  const data = read("src/championship/data/storyVnCampaign.js");
  assert.deepEqual([...data.matchAll(/from "\.\/(.*)\.js"/g)].map(m => m[1]).sort(),
    ["storyMainLine", "storyVnPartThree", "storyVnPartTwo", "storyVnStageLanguage"]);
  assert.equal(read("src/championship/data/storyVnPartThree.js").match(/^import /m), null, "part three is pure data");
  assert.doesNotMatch(data, /https?:|localStorage|fetch\(|Math\.random/);
});

test("every chapter key is written in every language, with intact placeholders", () => {
  assert.deepEqual(STORY_VN_LOCALES, ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]);
  const keys = Object.keys(STORY_VN_COPY["zh-Hant"]).sort();
  for (const locale of STORY_VN_LOCALES) assert.deepEqual(Object.keys(STORY_VN_COPY[locale]).sort(), keys, locale);
  for (const id of STORY_VN_CHAPTER_IDS) for (const key of storyVnChapterKeys(id)) assert.ok(keys.includes(key), `${id}: ${key}`);
  for (const cast of Object.values(STORY_VN_CAST)) if (cast.tagKey) assert.ok(keys.includes(cast.tagKey), cast.tagKey);
  for (const key of keys) {
    const holes = value => (value.match(/\{(tamer|partner)\}/g) ?? []).sort().join();
    for (const locale of STORY_VN_LOCALES) assert.equal(holes(storyVnText(key, locale)), holes(STORY_VN_COPY["zh-Hant"][key]), `${locale}:${key}`);
  }
  assert.equal(storyVnText("SPEAKER_PARTNER", "en", { partner: "Ann" }), "Ann");
  assert.equal(storyVnText("VN_REWARD_TICKETS", "ja", { n: 6 }), "サイバーガチャチケット ×6");
  const coverage = read("scripts/check-locale-coverage.mjs");
  assert.match(coverage, /inspectScopedLocaleCopy\('src\/championship\/text\/storyVnText\.js', STORY_VN_COPY\)/);
});

test("progress rides the once-only reward ledger: chapters open in order, side stories after chapter two", () => {
  assert.deepEqual(STORY_VN_CHAPTER_IDS.map(storyVnRewardKey), ["story:chapter1-first-rift", "story:vn1:c1", "story:vn1:c2", "story:vn1:c3", "story:vn1:c4", "story:vn1:c5", "story:vn1:c6", "story:vn1:s1", "story:vn1:s2",
    "story:vn2:c1", "story:vn2:c2", "story:vn2:c3", "story:vn2:c4", "story:vn2:c5", "story:vn2:c6", "story:vn2:s1", "story:vn2:s2",
    "story:vn3:c0", "story:vn3:c1", "story:vn3:c2", "story:vn3:c3", "story:vn3:c4", "story:vn3:c5", "story:vn3:c6",
    "story:vn3:s1", "story:vn3:s2", "story:vn3:s3", "story:vn3:s4", "story:vn3:s5", "story:vn3:s6"]);
  const view = (claimed, options) => storyVnChapterStates(claimed, options).map(s => `${s.id}:${s.state}`).join(" ");
  const states = (claimed, options) => Object.fromEntries(storyVnChapterStates(claimed, options).map(s => [s.id, s.state]));
  assert.ok(Object.values(states([], { entryOpen: false })).every(state => state === "locked"));
  assert.deepEqual([states([])["vn1-c1"], states([])["vn1-c2"], states([])["vn1-s1"]], ["open", "locked", "locked"]);
  const two = states(["story:vn1:c1", "story:vn1:c2"]);
  assert.deepEqual([two["vn1-c3"], two["vn1-c4"], two["vn1-s1"], two["vn1-s2"]], ["open", "locked", "open", "open"]);
  // Part two follows part one: chapter 8 opens once chapter 7 (vn1-c6) is cleared; its keys are story:vn2:*.
  const all1 = ["c1", "c2", "c3", "c4", "c5", "c6"].map(c => `story:vn1:${c}`);
  assert.equal(states(all1.slice(0, 5))["vn2-c1"], "locked");
  assert.equal(states(all1)["vn2-c1"], "open");
  assert.equal(storyVnRewardKey("vn2-s2"), "story:vn2:s2");
  assert.equal(states([...all1, "story:vn2:c1"])["vn2-s1"], "open");
  // A side story never gates the main line.
  assert.equal(states(["story:vn1:c1", "story:vn1:c2", "story:vn1:c3"])["vn1-c4"], "open");
  // Part three: its chapters follow each other and no longer count side requests (Owner 2026-12-19, one main line:
  // the zones' stages stand between the chapters instead). The hall opens after the last one: until then Ai-chan is
  // away from her counter, and no moon may be seen.
  const all2 = [...all1, ...["c1", "c2", "c3", "c4", "c5", "c6"].map(c => `story:vn2:${c}`)];
  const p3 = [...all2, "story:vn3:c1"];
  assert.deepEqual([states(all2)["vn3-hub"], states(all2)["vn3-c1"], states(all2)["vn3-c2"], states(p3)["vn3-c2"]], ["locked", "open", "locked", "open"]);
  const all3 = [...all2, ...["c1", "c2", "c3", "c4", "c5", "c6"].map(c => `story:vn3:${c}`)];
  assert.deepEqual([states(all3.slice(0, -1))["vn3-hub"], states(all3)["vn3-hub"]], ["locked", "open"]);
  assert.deepEqual([states(p3)["vn3-r1"], states(p3)["vn3-r2"], states(p3)["vn3-r3"]], ["locked", "locked", "locked"]);
  assert.equal(states(all3)["vn3-r3"], "open");
  // With the zones in the line a chapter also waits for the stage won just before it, and says which.
  const firstZone = ["1-1","1-2","1-3","1-4","1-5","1-6"];
  const row = (claimed, wins) => storyVnChapterStates(claimed, { entryOpen: true, stageWon: stage => wins.includes(stage) });
  assert.deepEqual([row([], [])[0].state, row([], [])[0].stage, row([], firstZone)[0].state], ["locked", "1-1", "open"]);
  const c2 = row(["story:vn1:c1"], [...firstZone,"2-1"]).find(s => s.id === "vn1-c2");
  assert.deepEqual([c2.state, c2.lock, c2.stage], ["locked", "stage", "2-2"]);
  assert.equal(row([], [...firstZone, "2-1", "2-2"]).find(s => s.id === "vn1-c2").lock, "previous");
  assert.ok(!storyVnChapterStates(all3).some(s => s.id === "vn3-hub" && s.state === "cleared"), "a hub is never cleared");
});

test("the chart carries chapters 2-7 and the two side stories, each playing its story-theater chapter", () => {
  const vnNodes = STORY_RIFT_MAP_NODES.filter(node => node.vnChapterId);
  assert.deepEqual(vnNodes.filter(n => n.kind === "chapter").map(n => n.vnChapterId), STORY_VN_MAIN_IDS);
  assert.deepEqual(vnNodes.filter(n => n.kind === "chapter").map(n => n.number), Array.from({ length: 18 }, (_, i) => i + 2));
  assert.equal(vnNodes.at(-1).kind, "hub");
  for (const node of vnNodes.filter(n => n.kind === "side")) {
    const branch = STORY_RIFT_MAP_NODES.find(n => n.id === node.branchOf);
    assert.equal(STORY_VN_CHAPTERS[node.vnChapterId].after, branch.vnChapterId, node.id);
  }
  for (const node of vnNodes) if (!node.side) assert.equal(STORY_VN_CHAPTERS[node.vnChapterId].mapNumber ?? null, node.kind === "chapter" ? node.number : null);
});

// ---- art ----------------------------------------------------------------------
test("story plates and available parallax loops are on disk, hashed, light, and recorded", () => {
  const manifest = JSON.parse(read("assets/production/story/vn-backgrounds-v3/manifest.json"));
  assert.equal(manifest.rightsStatus, "ORIGINAL_GENERATED");
  assert.match(manifest.generation.inputs, /approved opening art/, "style comes from the game's own art");
  assert.match(manifest.generation.motion, /Depth Anything V2 Small/, "only the commercial-safe depth model");
  const byId = new Map(manifest.assets.map(asset => [asset.id, asset]));
  const ambients = new Set(["leaves", "petals", "confetti", "dust", "fireflies", "data", "shards", "sparks"]);
  const stillOnly = new Set(["pier", "cabin", "isle", "podium", "icestation", "brokenroom", "infirmary", "topstand", "backstage", "stonegate", "ranchnight", "pond", "oldlane"]);
  const stagePlates = new Set(["grove", "nametree", "shoal", "rift", "snowcourt", "duststop", "sandcourt", "lampcourt"]);
  let total = 0, added = 0, stageBytes = 0;
  for (const [id, plate] of Object.entries(STORY_VN_BACKGROUNDS)) {
    const asset = byId.get(id); assert.ok(asset, id);
    const files = [[plate.src, asset.still, 120_000]];
    if (stillOnly.has(id) || stagePlates.has(id)) {
      assert.equal(asset.generation.motion, "PENDING_DEPTHFLOW");
      assert.equal(plate.motion, null); assert.equal(asset.clip, null);
      assert.equal(plate.focus, asset.focus); assert.equal(plate.ambient, asset.ambient);
      const props = Object.values(plate.props ?? {});
      const layers = asset.layers ?? [];
      assert.deepEqual(new Set(props.map(p => p.src)), new Set(layers.map(a => a.still.path)), id);
      for (const layer of layers) files.push([layer.still.path, layer.still, 12_000]);
    } else {
      assert.match(plate.motion, /\.mp4$/);
      files.push([plate.motion, asset.clip, 300_000]);
    }
    for (const [path, record, limit] of files) {
      assert.equal(path, record.path, id);
      const bytes = fs.readFileSync(new URL(`../${path}`, import.meta.url));
      const sha = crypto.createHash("sha256").update(bytes).digest("hex");
      assert.equal(sha, record.sha256, path); assert.ok(path.includes(sha.slice(0, 16)), path);
      assert.ok(bytes.length < limit, `${path} stays light`);
      if (stagePlates.has(id)) stageBytes += bytes.length;
      else if (stillOnly.has(id)) added += bytes.length;
      else total += bytes.length;
    }
    assert.ok(ambients.has(plate.ambient), id);
    assert.ok(plate.ground > 0.7 && plate.ground < 0.9, id);
  }
  assert.equal(Object.keys(STORY_VN_BACKGROUNDS).length, 40);
  assert.equal(manifest.assets.length, 40);
  assert.ok(stageBytes < 800_000, `stage stills and props stay under 800 kB (${stageBytes})`);
  assert.ok(added < 1_250_000, `new stills stay under 1.25 MB (${added})`);
  assert.ok(total < 5_200_000, `the nineteen scenes stay under 5.2 MB (${total})`);
  const index = JSON.parse(read("assets/production/ART_PRODUCTION_INDEX.json"));
  assert.equal(index.summary.registeredRuntimeBundles, index.entries.length);
  const record = index.entries.find(entry => entry.manifestPath === "assets/production/story/vn-backgrounds-v3/manifest.json");
  assert.ok(record, "art index record"); assert.equal(record.rightsStatus, "ORIGINAL_GENERATED"); assert.equal(record.runtimeEligible, true);
});

test("the story visits the right places and the island request uses the same unlit lanterns", () => {
  const zones = [
    ["grove", "grove", "grove", "grove", "nametree", "nametree"],
    ["pier", "pier", "pier/locker", "locker", "locker", "shoal"],
    ["arena", "town/vault", "arena", "arena", "arena/podium", "rift"],
    ["skycity", "skycity", "snowcourt", "locker", "snowcourt", "snowcourt"],
    ["duststop", "duststop", "duststop/sandcourt", "sandcourt", "sandcourt", "sandcourt"],
    ["stonegate", "lobby", "safezone", "forest", "origin/lampcourt", "lampcourt"]
  ];
  zones.forEach((row, z) => row.forEach((entry, n) => {
    const id = `${z + 1}-${n + 1}`;
    const [before, after = before] = entry.split("/");
    for (const part of n === 5 ? ["before", "defeat", "after"] : ["before", "after"]) {
      const actual = storyStageScene(id, part).filter(b => b.type === "bg").map(b => b.id);
      const expected = id === "6-3" && part === "after" ? ["safezone", "pier", "safezone"] : [part === "after" ? after : before];
      assert.deepEqual(actual, expected, id + " " + part);
    }
  }));
  const places = {
    "vn1-c1": ["nametree"],
    "chapter1-first-rift": ["pond", "plaza"], "vn3-c2": ["oldlane"],
    "vn1-c2": ["pier"], "vn1-c3": ["pier", "cabin"], "vn1-c4": ["isle"], "vn1-c6": ["podium"],
    "vn2-c3": ["undercroft", "brokenroom"], "vn2-c4": ["infirmary", "icestation"], "vn2-c5": ["topstand"],
    "vn2-c6": ["night", "backstage", "topstand"], "vn3-c1": ["stonegate"], "vn3-c5": ["lobby", "stonegate"],
    "vn3-c6": ["origin", "ranchnight", "pier", "isle", "ranchnight", "lobby"], "vn3-r6": ["isle"]
  };
  for (const [id, expected] of Object.entries(places))
    assert.deepEqual(STORY_VN_CHAPTERS[id].beats.filter(b => b.type === "bg").map(b => b.id), expected, id);
  const field = STORY_VN_CHAPTERS["vn3-r6"].beats.find(b => b.type === "explore");
  assert.equal(field.field, "isle");
  assert.deepEqual(field.spots.filter(s => s.kind === "inspect").map(s => s.at), [[16, 64], [50, 50], [74, 64]]);
});

test("drawn expressions: every file is on disk and hashed, frames its head, stays light, and is reached by a line mood", () => {
  const manifest = JSON.parse(read("assets/production/story/vn-expressions-v1/manifest.json"));
  assert.equal(manifest.rightsStatus, "ORIGINAL_GENERATED");
  assert.match(manifest.generation.inputs, /own Database hero art/);
  const byPath = new Map(manifest.assets.map(asset => [asset.path, asset]));
  let total = 0, count = 0;
  for (const [species, moods] of Object.entries(STORY_VN_EXPRESSIONS)) {
    // Ai-chan (the guide) is drawn from her own approved portraits; every other key is a Database partner.
    if (!/^aichan-(cat|catgirl)$/.test(species)) assert.ok(databaseHeroPortrait(Number(species)), `${species} is a Database partner`);
    for (const [expression, art] of Object.entries(moods)) {
      const asset = byPath.get(art.src); assert.ok(asset, art.src);
      const bytes = fs.readFileSync(new URL(`../${art.src}`, import.meta.url));
      assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), asset.sha256, art.src);
      assert.ok(bytes.length < 90_000, `${art.src} stays light`); total += bytes.length; count++;
      const [cx, cy, size] = art.face;
      assert.ok(cx > 0 && cx < art.width && cy > 0 && cy < art.height && size > art.width * 0.15, `${art.src} head inside the art`);
      assert.ok(Object.values(STORY_VN_MOOD_EXPRESSION).includes(expression), expression);
    }
  }
  assert.ok(count >= 30, `${count} drawn expressions`);
  assert.ok(total < 3_600_000, `expressions stay under 3.6 MB (${total})`);
  for (const form of ["aichan-cat", "aichan-catgirl"]) for (const mood of ["happy", "shock", "sad", "serious", "talk"]) assert.ok(storyVnExpression(form, mood), `${form} ${mood}`);
  // The recurring rival speaks with drawn faces; a mood with no drawing keeps the Database art.
  assert.equal(storyVnExpression(50, "angry").expression, "angry");
  assert.equal(storyVnExpression(50, "think").expression, "serious");
  assert.equal(storyVnExpression(50, "calm"), null);
  assert.equal(storyVnExpression(21, "happy"), null, "the player's partner keeps its own art");
});

test("every speaking cast member and every actor has Database hero art for its bust", () => {
  for (const [key, cast] of Object.entries(STORY_VN_CAST)) {
    if (cast.species === null) continue;
    const hero = databaseHeroPortrait(cast.species);
    assert.ok(hero?.src?.endsWith(".webp"), `${key} ${cast.species}`);
  }
  for (const speaker of Object.values(STORY_VN_SPEAKERS)) if (speaker.cast) assert.ok(STORY_VN_CAST[speaker.cast], speaker.cast);
});

test("plate layout covers the box, keeps the ground line low, and the bust turns its head toward the middle", () => {
  for (const [id, spec] of Object.entries(STORY_VN_BACKGROUNDS)) {
    if (spec.frameTop == null) continue;
    const box = storyVnPlateLayout({ ...spec, naturalWidth: 960, naturalHeight: 640 }, { width: 844, height: 242 });
    assert.ok(box.top + spec.frameTop * box.height >= -0.01, id);
    assert.ok(Math.abs(box.groundY - 242 * .9) < 1, id);
    assert.ok(Math.abs(box.left * 2 + box.width - 844) < 1, id);
  }
  const wide = storyVnPlateLayout({ naturalWidth: 1536, naturalHeight: 1024, ground: 0.8, focus: 0.5 }, { width: 1366, height: 640 });
  assert.ok(wide.width >= 1366 && wide.height >= 640 && wide.left <= 0 && wide.top <= 0);
  assert.ok(Math.abs(wide.groundY - 640 * 0.9) < 1 || wide.top === 640 - wide.height, "ground near 90 % unless the plate runs out");
  const tall = storyVnPlateLayout({ naturalWidth: 1536, naturalHeight: 1024, ground: 0.8, focus: 0.62 }, { width: 390, height: 640 });
  assert.equal(tall.height, 640); assert.ok(tall.left < 0 && tall.left >= 390 - tall.width);
  const portrait = { width: 800, height: 800, face: [600, 240, 200] };
  const left = storyVnBustLayout(portrait, { frameWidth: 400, frameHeight: 600, side: "left" });
  const right = storyVnBustLayout(portrait, { frameWidth: 400, frameHeight: 600, side: "right" });
  assert.equal(left.mirror, false, "art facing right already looks into the screen from the left");
  assert.equal(right.mirror, true);
  assert.equal(Math.round(left.left + 600 * left.scale), 200, "head centred in the frame");
  assert.equal(Math.round(right.left + (800 - 600) * right.scale), 200, "mirrored head centred too");
  // The art always reaches the frame's foot (its crop edge hides behind the dialogue box), and stays within 1.35 frame widths.
  assert.ok(left.top + left.height >= 600, "art reaches the foot");
  assert.ok(left.width <= 400 * 1.35 + 0.5);
  const short = storyVnBustLayout({ width: 600, height: 300, face: [300, 120, 120] }, { frameWidth: 400, frameHeight: 600, side: "left" });
  assert.ok(short.top + short.height >= 600 && short.top + short.height <= 612, "a short (cropped) figure stands on the foot");
});

// ---- director -------------------------------------------------------------------
function fakes({ choose = () => 0, board = () => null } = {}) {
  const calls = [], actors = new Set();
  const stage = {
    setPlate: async id => calls.push(["plate", id]),
    enter: async key => { actors.add(key); calls.push(["enter", key]); },
    exit: async key => { actors.delete(key); calls.push(["exit", key]); },
    move: async () => {}, act: async () => {}, clearActors: () => actors.clear(), has: key => actors.has(key), keys: () => [...actors], bubble: () => {}, setTag: async (key, text) => calls.push(["tag", key, text]),
    speaking: () => {}, setBust: (side, who) => calls.push(["bust", side, who?.species ?? (who?.guide ? "aichan" : who?.navi ? "navi" : null)]), bustMood: () => {}, bustKey: () => null, dropBustOf: () => {},
    fx: kind => calls.push(["fx", kind]), tapTarget: () => ({ done: Promise.resolve(true) }), dispose: () => calls.push(["stage-dispose"])
  };
  const theater = {
    stageHost: {}, open: () => {}, close: () => {}, dispose: () => calls.push(["theater-dispose"]), setFastForward: on => calls.push(["fast", on]), setHidden: () => {},
    titleCard: async () => {}, location: () => {}, hideBox: () => {}, prompt: () => {}, objectives: () => {}, warning: async () => {}, toast: async text => calls.push(["toast", text]),
    say: async line => calls.push(["say", line.name, line.text]), choose: async ({ options }) => choose(options), card: async card => calls.push(["card", card.title]), form: async form => calls.push(["form", form.partner]),
    board: async ({ items }) => { calls.push(["board", items.map(item => item.id)]); return board(items); },
    battleBanner: async () => {}, clearCard: async card => calls.push(["clear", card.lines]), log: () => []
  };
  return { calls, createStage: () => stage, createTheater: () => theater };
}

test("the moon is first visible in chapter 19, even when the intervening stage mentions it", async () => {
  for (const id of ["chapter1-first-rift", ...STORY_VN_MAIN_IDS]) {
    const plates = STORY_VN_CHAPTERS[id].beats.filter(b => b.type === "bg");
    assert.equal(plates.some(b => b.id === "ranchnight"), id === "vn3-c6", id);
  }
  for (const part of ["before", "after"]) {
    for (const id of ["4-1", "4-2"])
      assert.equal(storyStageScene(id, part).find(b => b.type === "bg").view, "ice");
    assert.ok(storyStageScene("6-3", part).every(b => b.type !== "bg" || b.id !== "oldstreet"));
  }
  const f = fakes();
  f.createStage().moon = () => f.calls.push(["moon"]);
  const director = createStoryVnDirector({ doc: {}, host: {}, ...f, reducedMotion: true });
  const result = await director.playScene({ stageId: "6-6", part: "after", beats: storyStageScene("6-6", "after") });
  assert.equal(result.outcome, "completed");
  assert.ok(!f.calls.some(c => c[0] === "say" && c[2].includes("月亮")));
  assert.ok(!f.calls.some(c => c[0] === "moon"));
});

test("a chapter plays to its clear card, claims once, and shows the partner signing its own name", async () => {
  const f = fakes(); let claims = 0;
  const director = createStoryVnDirector({ doc: {}, host: {}, ...f, reducedMotion: true,
    claim: async () => { claims++; return { granted: 1 }; } });
  const result = await director.play("chapter1-first-rift", { tamer: "阿凱", partner: "小紅", partnerSpecies: 21 });
  assert.equal(result.outcome, "completed"); assert.equal(claims, 1);
  assert.deepEqual(result.battles, []);
  assert.ok(f.calls.some(c => c[0] === "form" && c[1] === "小紅"));
  assert.ok(f.calls.some(c => c[0] === "say" && c[2].includes("小紅")));
  assert.ok(f.calls.some(c => c[0] === "bust" && c[1] === "right" && c[2] === 21));
  assert.ok(f.calls.some(c => c[0] === "bust" && c[1] === "left" && c[2] === "aichan"));
  assert.equal(f.calls.find(c => c[0] === "clear")[1].at(-1), "首通獎勵　網線轉蛋券 ×1");
  assert.ok(f.calls.some(c => c[0] === "stage-dispose") && f.calls.some(c => c[0] === "theater-dispose"));
});

test("a lost battle takes the lose branch; a battle that cannot start is retried or left, never a win", async () => {
  const lost = fakes();
  await createStoryVnDirector({ doc: {}, host: {}, ...lost, runBattle: async () => ({ ok: true, won: false }) }).play("vn3-r4", { partner: "小紅", partnerSpecies: 21 });
  assert.ok(lost.calls.some(c => c[0] === "say" && c[2] === storyVnText("P3R4_R_LOSE")));
  // WAVE_RUN_20261118: a technical failure asks retry / back; a retry that wins takes the win branch.
  let asked = 0; const retried = fakes({ choose: options => { if (options.join() === "重試,返回") asked++; return 0; } });
  let tries = 0; const requests = [];
  const again = await createStoryVnDirector({ doc: {}, host: {}, ...retried, claim: async () => ({ granted: 6 }),
    runBattle: async request => { requests.push(request.encounterId); return ++tries === 1 ? { ok: false, reason: "BATTLE_NOT_READY" } : { ok: true, won: true }; } }).play("vn3-r4", { partner: "小紅", partnerSpecies: 21 });
  assert.equal(again.outcome, "completed");
  assert.deepEqual(requests, ["vn3-r4:491", "vn3-r4:491"], "the retry asks for the same encounter");
  assert.equal(asked, 1, "retry / back was asked once");
  assert.deepEqual(again.battles, [{ presets: [491], played: true, won: true }]);
  // Back: the chapter ends with no clear and no first-clear claim, and the win line is never said.
  const refused = fakes({ choose: options => options.join() === "重試,返回" ? 1 : 0 }); let claims = 0, abandoned = 0;
  const result = await createStoryVnDirector({ doc: {}, host: {}, ...refused, claim: async () => { claims++; return { granted: 6 }; },
    runBattle: async () => ({ ok: false, reason: "TEAM_REQUIRED", abandon: () => { abandoned++; } }) }).play("vn3-r4", { partner: "小紅", partnerSpecies: 21 });
  assert.equal(result.outcome, "aborted");
  assert.equal(claims, 0);
  assert.equal(abandoned, 1, "the host closes the run");
  assert.deepEqual(result.battles, [{ presets: [491], played: false, won: null }]);
  assert.ok(!refused.calls.some(c => c[0] === "say" && c[2] === storyVnText("P3R4_R_WIN")), "never the win branch");
});

test("the two registration responses join before the form", async () => {
  for (const choice of [0, 1]) {
    const f = fakes({ choose: () => choice });
    const result = await createStoryVnDirector({ doc: {}, host: {}, reducedMotion: true, ...f }).play("chapter1-first-rift", { partner: "小紅", partnerSpecies: 21 });
    assert.deepEqual(result.choices, [{ key: "NM_C1", option: "NM_C1_" + (choice + 1) }]);
    assert.equal(f.calls.filter(c => c[0] === "form").length, 1);
  }
});

test("leaving mid-line aborts without a claim; an invalid or busy start is refused", async () => {
  const f = fakes(); let claims = 0;
  let release;
  f.createTheater = (() => { const base = fakes().createTheater(); return () => ({ ...base, say: () => new Promise(resolve => { release = resolve; }) }); })();
  const director = createStoryVnDirector({ doc: {}, host: {}, ...f, claim: () => { claims++; return null; } });
  const run = director.play("vn1-c3", { partner: "小紅", partnerSpecies: 21 });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal((await director.play("vn1-c4")).outcome, "busy");
  director.stop();
  const result = await run;
  assert.equal(result.outcome, "aborted"); assert.equal(claims, 0); assert.equal(director.isPlaying, false);
  assert.equal(typeof release, "function");
  assert.equal((await director.play("nope")).outcome, "invalid");
});

// ---- wiring ---------------------------------------------------------------------
test("the app wires the theater into the chart, the real battle and the reward ledger", () => {
  const main = read("src/championship/app/main.js");
  assert.match(main, /onPlay: \(next, node\) => node\?\.vnChapterId === 'vn3-hub' \? openUnionHub\(\{ source: 'map' \}\) : node\?\.vnChapterId \? playVnChapter\(node\.vnChapterId/);
  // Part three's hall: picked chapters play and the player comes back to the hall; the board offers replays and postgame requests.
  assert.match(main, /if \(result\?\.outcome !== 'picked'\) return result;\n\s+await playVnChapter\(result\.pick, \{ source: 'hub' \}\);/);
  assert.match(main, /return storyVnBoardRows\(storyVnStates\(\),/);
  assert.match(main, /app\.prepareStoryBattle\(presetIndices, \[lead\.instanceId\]\)/);
  assert.match(main, /app\.claimGachaReward\?\.\(key, STORY_VN_CHAPTERS\[id\]\?\.reward\?\.tickets \?\? 0\)/);
  assert.match(main, /CHAMPIONSHIP_SCREENS\.RAISING_HOME && !vnRun\) closeStoryMap\(\);\n\s*followStoryBattle\(\);/);
  assert.match(main, /new URLSearchParams\(location\.search\)\.has\("storyVnQa"\)/);
  const app = read("src/championship/app/championshipStandaloneApp.js");
  assert.match(app, /prepared\.freeMatch=Object\.freeze\(\{id:'story',kind:'STORY',presetIndices:\[\.\.\.presetIndices\],slots:3,entryFee:0,payout:0\}\)/);
  assert.match(app, /getGachaClaimedRewards\(\)\{requireSession\(\);return Object\.freeze\(\[\.\.\.gachaState\(\)\.claimed\]\);\}/);
  const html = read("championship.html");
  assert.match(html, /href="\.\/src\/championship\/app\/ui\/storyVn\.css\?v=new-prologue-20261225"/);
  for (const file of ["storyVnStage.js", "storyVnTheater.js", "storyVnDirector.js"]) {
    const source = read(`src/championship/presentation/story/${file}`).replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(source, /requestAnimationFrame|getContext\(|new PIXI|THREE\./, `${file} stays DOM-only`);
    assert.doesNotMatch(source, /localStorage|https?:\/\//, file);
  }
});

// ---- exploration (part three) ----------------------------------------------------------------
/** A field that "walks" to the given spots in order, one per listen(). */
function fakeField(visits, calls) {
  return () => ({
    element: { hidden: false, dataset: {} }, open: async (spec, { spotList }) => calls.push(["field", spec.id, spotList.map(spot => spot.id)]),
    hidden: () => {}, pause: () => {}, dispose: () => calls.push(["field-dispose"]), position: () => [0.5, 0.86], activate: () => {},
    setSpotState: (id, state) => calls.push(["spot", id, state]),
    listen({ onSpot }) { const id = visits.shift(); if (id) setTimeout(() => onSpot(id), 0); }
  });
}

test("exploration: spots play their beats, a locked spot only answers, and the field closes at its last spot", async () => {
  const f = fakes();
  const director = createStoryVnDirector({ doc: {}, host: {}, ...f, reducedMotion: true,
    createField: fakeField(["f3", "f1", "f1", "f2", "f3"], f.calls), claim: async () => ({ granted: 1 }) });
  const result = await director.play("vn3-c3", { tamer: "阿凱", partner: "小紅", partnerSpecies: 21 });
  assert.equal(result.outcome, "completed");
  assert.deepEqual(f.calls.find(c => c[0] === "field"), ["field", "vault", ["f1", "f2", "f3"]]);
  const first = STORY_VN_CHAPTERS["vn3-c3"].beats.find(b => b.type === "explore").spots[0];
  const text = storyVnText(first.beats.find(b => b.type === "line").key);
  assert.equal(f.calls.filter(c => c[0] === "say" && c[2] === text).length, 1);
  const lock = f.calls.findIndex(c => c[0] === "say" && c[2] === storyVnText("P3C3_LOCK"));
  const opened = f.calls.findIndex(c => c[0] === "spot" && c[1] === "f3" && c[2] === "goal");
  assert.ok(lock >= 0 && lock < opened);
  assert.ok(f.calls.some(c => c[0] === "field-dispose"));
});

test("a finished stop says it was searched, and never plays its beats twice", async () => {
  const f = fakes(), spots = STORY_VN_CHAPTERS["vn3-r1"].beats.find(b => b.type === "explore").spots;
  const pond = spots.find(s => s.doneKey), last = spots.find(s => s.end);
  const route = [...spots.filter(s => !s.end).flatMap(s => s === pond ? [s.id, s.id] : [s.id]), last.id];
  await createStoryVnDirector({ doc: {}, host: {}, ...f, reducedMotion: true, createField: fakeField(route, f.calls), claim: async () => null })
    .play("vn3-r1", { tamer: "阿凱", partner: "小紅", partnerSpecies: 21 });
  const said = key => f.calls.filter(c => c[0] === "say" && c[2] === storyVnText(key)).length;
  assert.equal(said(pond.doneKey), 1);
  assert.equal(said(pond.beats.find(b => b.type === "line").key), 1);
});

test("the reception hall: Ai-chan's counter opens the board, a pick ends the hall with it, the exit leaves without a claim", async () => {
  const items = [{ id: "vn3-c2", kind: "main", state: "locked" }, { id: "vn3-r1", kind: "request", state: "open" }];
  let claims = 0;
  const picked = fakes({ board: () => "vn3-r1" });
  const pick = await createStoryVnDirector({ doc: {}, host: {}, ...picked, createField: fakeField(["desk"], picked.calls), boardItems: () => items, claim: () => { claims++; return null; } })
    .play("vn3-hub", { partner: "小紅", partnerSpecies: 21 });
  assert.deepEqual([pick.outcome, pick.pick, claims], ["picked", "vn3-r1", 0]);
  assert.deepEqual(picked.calls.find(c => c[0] === "board"), ["board", ["vn3-c2", "vn3-r1"]]);
  assert.ok(!picked.calls.some(c => c[0] === "clear"), "a hall has no clear card");
  const left = fakes({ board: () => null });
  const out = await createStoryVnDirector({ doc: {}, host: {}, ...left, createField: fakeField(["desk", "door"], left.calls), boardItems: () => items, claim: () => { claims++; return null; } })
    .play("vn3-hub", { partner: "小紅", partnerSpecies: 21 });
  assert.deepEqual([out.outcome, claims], ["left", 0]);
});

test("the field lays a plate across the window, clamps walking to the ground band and scales figures by depth", () => {
  const wide = storyVnFieldLayout({ naturalWidth: 1536, naturalHeight: 1024, walk: [0.76, 0.95] }, { width: 390, height: 440 });
  assert.equal(Math.round(wide.height), 440); assert.ok(wide.width > 390 && wide.panMin < 0, "a phone window pans across the plate");
  const desk = storyVnFieldLayout({ naturalWidth: 1536, naturalHeight: 1024 }, { width: 1366, height: 600 });
  assert.equal(Math.round(desk.width), 1366); assert.equal(desk.panMin, 0);
  assert.ok(desk.top <= 0 && desk.top >= 600 - desk.height, "the plate always covers the window");
  assert.deepEqual(storyVnFieldClamp([1.2, 0.3], [0.76, 0.95]), [0.96, 0.76]);
  assert.ok(storyVnFieldDepth(0.95) > storyVnFieldDepth(0.76));
  const field = read("src/championship/presentation/story/storyVnField.js");
  assert.doesNotMatch(field, /requestAnimationFrame|getContext|WebGL|setInterval/, "DOM and Web Animations only");
});


test("the two directors finish the rescue, the desk and the short ending before settlement", async () => {
  const { createStoryStageRun, storyStageSequence } = await import("../src/championship/data/storyStages.js");
  const events = [], f = fakes(), stage = f.createStage(), theater = f.createTheater();
  stage.pause = async () => {};
  stage.picture = b => { events.push(b.id); return true; };
  stage.reveal = async key => events.push(key + "-to-saku");
  theater.titleCard = async b => { if (b.art) events.push(b.title, b.art); };
  theater.say = async b => { if (b.text === storyVnText("VN_DESK")) events.push("desk"); };
  const director = () => createStoryVnDirector({ doc: {}, host: {}, ...f, reducedMotion: true,
    claim: id => { events.push("claim-" + id); } });
  let pending;
  const run = createStoryStageRun("6-6", parts => director().playScene({
    stageId:"6-6", part:"defeat", beats:storyStageSequence("6-6", parts),
    afterIndex:storyStageScene("6-6","defeat").length, afterFade:0
  }), { chapter:id => director().play(id), hold: start => pending = start() });
  run.result({ stars:1, firstClear:true });
  const result = await pending;
  assert.equal(result.outcome, "completed");
  assert.equal(f.calls.filter(x => x[0] === "enter" && x[1] === "lord").length, 1);
  assert.equal(f.calls.filter(x => x[0] === "enter" && x[1] === "emperor").length, 1);
  assert.deepEqual(events.filter(x => ["release","bow","lord-to-saku","desk","claim-vn3-c6","完","assets/production/story/finale/counter.webp"].includes(x)),
    ["release","bow","lord-to-saku","desk","claim-vn3-c6","完","assets/production/story/finale/counter.webp"]);
  assert.ok(!f.calls.some(c => c[0] === "clear"));
});
