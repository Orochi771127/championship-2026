import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import test from "node:test";
import { MAIN_LINE_STEPS, MAIN_LINE_CHAPTERS, mainLineState, mainLineNeeds } from "../src/championship/data/storyMainLine.js";
import { STORY_STAGES, createStoryStageRun, storyStageScene } from "../src/championship/data/storyStages.js";
import { STORY_VN_CHAPTERS, storyVnBoardRows, storyVnBeats, storyVnChapterStates, storyVnRewardKey } from "../src/championship/data/storyVnCampaign.js";
import { STORY_RIFT_MAP_NODES, storyRiftMapStates } from "../src/championship/data/storyRiftMap.js";
import { journeyZoneStoryNodes } from "../src/championship/data/journeyZoneRoutes.js";
import { STORY_VN_COPY } from "../src/championship/text/storyVnText.js";
import { STORY_STAGE_COPY } from "../src/championship/text/storyStageText.js";
import { PARTNER_CUES } from "../src/championship/presentation/story/storyVnPartner.js";
import { PANELS } from "../src/championship/presentation/story/storyVnPanel.js";
import { STORY_ACTS } from "../src/championship/presentation/story/storyVnActs.js";

// Portable projection of round nine. No dependency on the local manuscript or request directory.
const edits = JSON.parse(readFileSync(new URL("fixtures/story-mainline-edits.json", import.meta.url)));
const idOf = row => row.play.vnChapterId ?? row.play.chapterId;
const mainIds = MAIN_LINE_CHAPTERS.map(idOf);
const rows = STORY_RIFT_MAP_NODES.filter(n => n.number || n.vnChapterId);
const scenes = Object.fromEntries(MAIN_LINE_STEPS.map(step => [step.id, step.kind === "chapter"
  ? [...storyVnBeats(STORY_VN_CHAPTERS[idOf(step)].beats)]
  : ["before","entrance","phase","rest","defeat","win","lose","after"].flatMap(part => {
    const b = storyStageScene(step.id, part);
    return Array.isArray(b) ? [...storyVnBeats(b)] : b ? [b] : [];
  })]));
const beats = Object.values(scenes).flat();

test("zone, chart, chapter list, hall and board agree at each of the 56 save boundaries", () => {
  const stars = {}, clearedStory = [];
  let chapter1Seen = false;
  for (const step of [...MAIN_LINE_STEPS, null]) {
    const line = mainLineState({ stars, clearedStory, chapter1Seen });
    assert.equal(line.next?.id, step?.id);
    const vnStates = storyVnChapterStates(clearedStory.map(storyVnRewardKey), { entryOpen: chapter1Seen, stageWon: id => stars[id] });
    const stateOf = node => vnStates.find(s => s.id === node.vnChapterId);
    const chart = rows.filter(n => n.kind !== "hub" || stateOf(n).state === "open");
    const mapped = storyRiftMapStates(() => chapter1Seen, chart, n => stateOf(n).state);
    const nodes = [1,2,3,4,5,6].flatMap(zone => journeyZoneStoryNodes(zone, { line, vnStates, chapter1Seen }));
    assert.deepEqual(nodes.map(n => n.id), chart.map(n => n.id));
    assert.deepEqual(nodes.filter(n => n.kind === "chapter").map(n => [n.number,idOf(n)]), mainIds.map((id, i) => [i + 1,id]));
    assert.deepEqual(chart.filter(n => n.kind === "chapter").map(n => [n.number,n.vnChapterId ?? n.chapterId]), mainIds.map((id, i) => [i + 1,id]));
    for (const [i,node] of nodes.entries()) {
      assert.equal(({ seen:"cleared", current:"open" })[mapped[i].state] ?? mapped[i].state, node.state, node.id);
      if (node.kind === "side") assert.equal(chart[i].branchOf, "chapter" + node.number);
      if (node.kind !== "chapter" || node.state !== "locked") continue;
      const need = mainLineNeeds(line, node.id), row = stateOf(chart[i]);
      assert.deepEqual(node.needs, need);
      assert.equal(row.stage ?? row.previous, need.number ?? need.id);
    }
    assert.equal(nodes.some(n => n.kind === "hub"), !step);
    const requests = vnStates.filter(s => STORY_VN_CHAPTERS[s.id].request);
    assert.equal(requests.length, 6);
    assert.ok(requests.every(s => s.state === (step ? "locked" : "open")));
    const board = storyVnBoardRows(vnStates, chapter1Seen);
    assert.deepEqual(board.map(s => s.id), step ? [] : [...mainIds,...requests.map(s => s.id)]);
    if (!step) break;
    if (step.kind === "stage") stars[step.id] = 1;
    else if (step.number === 1) chapter1Seen = true;
    else clearedStory.push(idOf(step));
  }
});

for (let zone = 1; zone <= 6; zone++) test("first win, rematch and higher tier " + zone + "-6", async () => {
  const id = zone + "-6", order = [];
  let pending, release;
  const signal = new Promise(resolve => { release = resolve; });
  const run = createStoryStageRun(id, async parts => {
    order.push(...parts);
    await signal;
    return { outcome: "completed" };
  }, {
    hold: start => pending = start().then(() => order.push("card")),
    chapter: chapter => { order.push(chapter, "desk", "fin"); }
  });
  run.result({ stars:0, firstClear:false });
  await run.leave();
  assert.deepEqual(order, []);
  const won = { stars:3, firstClear:true, tier:"NORMAL" };
  run.result(won);
  assert.equal(order[0], "defeat");
  assert.ok(!order.includes("card"));
  release();
  await pending;
  order.push("map");
  await run.leave();
  run.result(won);
  await run.leave();
  assert.deepEqual(order, zone === 6 ? ["defeat","after","vn3-c6","desk","fin","card","map"] : ["defeat","card","map","after"]);
  for (const win of [{...won, firstClear:false}, {...won, tier:"HARD"}]) {
    const replay = createStoryStageRun(id, () => assert.fail("replay started a scene"));
    assert.equal(replay.result(win), STORY_STAGES[id].win);
    await replay.leave();
  }
});

test("an interrupted victory keeps 6-6 and leaves chapter 19 open without opening the hall", async () => {
  let pending;
  const run = createStoryStageRun("6-6", async () => ({outcome:"aborted"}), {
    hold: fn => pending = fn(), chapter: () => assert.fail("claimed after loss")
  });
  run.result({ stars:1, firstClear:true });
  await pending;
  const states = storyVnChapterStates(mainIds.slice(1,-1).map(storyVnRewardKey), { stageWon: () => true });
  assert.equal(states.find(s => s.id === "vn3-c6").state, "open");
  assert.equal(states.find(s => s.hub).state, "locked");
  const host = readFileSync(new URL("../src/championship/app/main.js", import.meta.url), "utf8");
  assert.match(host, /settleCampaignStage\(result\);[^]*?saveBeforeReload\(\);\s+\/\/[^\n]*\n\s+try \{\s+const response = run.result/);
  assert.match(host, /chapterId === 'vn3-c6' && source !== 'victory'[^]*?await playZoneScenes\('6-6', journeyText\('stage\.title', \{ zone: 6, stage: 6, name: journeyText\('zone\.6'\) \}\), \['defeat', 'after'\]/);
  assert.match(host, /chapter.request && source !== 'hub'/);
});

test("the nineteen goals are spoken by a character in the first three story beats", () => {
  for (const {id,number} of MAIN_LINE_CHAPTERS) {
    const first = scenes[id].filter(b => b.type === "line" || b.type === "mime").slice(0,3);
    assert.ok(first.some(b => b.key === edits.goals[number-1] && b.speaker && b.speaker !== "narrator"), id);
  }
});

test("the first moon is in chapter 19, including foreign text, props and stills", () => {
  for (const [scene,list] of Object.entries(scenes)) {
    if (scene === "chapter19") continue;
    assert.doesNotMatch(JSON.stringify(list), /"moon"|"ming"/i);
  }
  for (const table of [STORY_VN_COPY,STORY_STAGE_COPY]) for (const [locale,words] of Object.entries(table)) {
    for (const [key,value] of Object.entries(words)) if (!key.includes("CH19"))
      assert.doesNotMatch(value, /月(?!台)|moon|ดวงจันทร์|พระจันทร์|เดือนดับ|trăng/i, locale + " " + key);
  }
});

test("all 1,377 decisions, six text tables, cues and nonverbal additions resolve", () => {
  const spoken = [...edits.rewrite,...edits.keep,...edits.add,...edits.mergeInto];
  const removed = [...edits.cut,...edits.mergedAway];
  const keys = new Set(beats.flatMap(b => [b.key,b.promptKey,...(b.options ?? []).map(o => o.key)]));
  assert.deepEqual([edits.keep.length, edits.rewrite.length, edits.cut.length, edits.add.length, edits.mergeInto.length, edits.mergedAway.length, Object.keys(edits.stageOnly).length], [427,415,408,65,4,4,54]);
  assert.equal(new Set([...spoken,...removed,...Object.keys(edits.stageOnly)]).size,1377);
  for (const [key,[scene,pattern]] of Object.entries(edits.stageOnly))
    assert.ok(scenes[scene].some(b => Object.entries(pattern).every(([field,value]) => b[field] === value)), key);
  for (const key of spoken) assert.ok(keys.has(key), key);
  for (const key of removed) assert.ok(!keys.has(key),key);
  for (const locale of ["zh-Hant","zh-Hans","en","ja","th","vi"]) {
    for (const table of [STORY_VN_COPY,STORY_STAGE_COPY]) {
      assert.deepEqual(Object.keys(table[locale]).sort(),Object.keys(table["zh-Hant"]).sort());
      for (const [k,s] of Object.entries(table[locale])) assert.ok(s.trim(),locale + " " + k);
    }
    const words = {...STORY_VN_COPY[locale],...STORY_STAGE_COPY[locale]};
    for (const key of spoken) assert.ok(words[key], key);
    for (const key of removed) assert.ok(!Object.hasOwn(words,key),key);
    for (const b of beats) if (b.captionKey) assert.ok(words[b.captionKey], b.captionKey);
  }
  const active = new Set(beats.map(b => b.cue ?? b.key));
  for (const key of Object.keys({...PARTNER_CUES,...PANELS,...STORY_ACTS})) assert.ok(active.has(key),key);
});

test("all four ending images match the art receipt and both public file lists", () => {
  const read = path => JSON.parse(readFileSync(path));
  const art = read("assets/production/story/finale/manifest.json");
  const files = read("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json").files;
  const build = read("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json");
  assert.deepEqual(art.files.map(f => f.id), ["bound","release","bow","counter"]);
  assert.equal(art.humanApproved, false);
  for (const {src,sha256} of art.files) {
    const bytes = readFileSync(src);
    assert.equal(bytes.toString("ascii",8,12), "WEBP");
    assert.equal(createHash("sha256").update(bytes).digest("hex"),sha256);
    assert.ok(build.files.includes(src));
    for (const list of [files,build.publicPlaytest.files])
      assert.deepEqual(list.filter(row => row.path === src), [{path:src,sha256}]);
  }
});

test("registration and the title earned in the qualifiers use the same championship vocabulary", () => {
  for (const locale of Object.keys(STORY_VN_COPY)) {
    const words = { ...STORY_VN_COPY[locale], ...STORY_STAGE_COPY[locale] };
    assert.doesNotMatch(Object.values(words).join("\n"), /地方(?:冠軍|冠军|賽|赛|錦標賽|選手権|チャンピオン)|天穹地區賽|頒獎台|local champ|local cup|ท้องถิ่น|địa phương/i);
  }
  for (const key of ["FORM_TITLE", "NM_CH04_55", "NM_CH07_41"]) assert.match(STORY_VN_COPY["zh-Hant"][key], /預賽/);
  assert.match(STORY_STAGE_COPY["zh-Hant"].NM_ST3_5_AFTER_07, /預賽冠軍/);
});

test("chapter 1 seen on one device opens chapter 2 on every device that loads the same save", () => {
  const main = readFileSync(new URL("../src/championship/app/main.js", import.meta.url), "utf8");
  const helper = main.match(/function storyChapterOneSeen\(\) \{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.match(helper, /storyRiftChapter1Seen === true/);
  assert.match(helper, /getGachaClaimedRewards[\s\S]*includes\(storyVnRewardKey\(STORY_FIRST_CHAPTER_ID\)\)/);
  assert.equal(main.match(/settings\.store\.get\(\)\.storyRiftChapter1Seen === true/g)?.length, 1, "every reader goes through the helper");
  // A save that holds the claim but not this device's flag: the helper says seen, so chapter 2 opens.
  const fresh = mainLineState({ stars: { "1-1": 3, "1-2": 3, "1-3": 3, "1-4": 3, "1-5": 3, "1-6": 3 }, chapter1Seen: true });
  assert.equal(fresh.steps.find(step => step.id === "chapter2").open, true);
  assert.equal(storyVnRewardKey("chapter1-first-rift"), "story:chapter1-first-rift");
});
