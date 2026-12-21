import test from "node:test";
import assert from "node:assert/strict";
import { STORY_HEIGHTS, storyBody, storyPositions, storySmallRatio, storyZoom, storyFieldScale, storyFieldZoom } from "../src/championship/presentation/story/storyVnSizing.js";
import { loadStoryVnMotion } from "../src/championship/presentation/story/storyVnStage.js";
import { bodyTransform, portraitCache } from "../src/championship/presentation/story/storyVnBusts.js";
import { STORY_VN_PROPS, STORY_VN_STILLS } from "../src/championship/data/storyVnProps.js";
import { STAGE_BODY, PROP_ACTIONS, STAGE_ACTIONS, STAGE_MUSIC, validateStageBeats, nameFadeLevel } from "../src/championship/data/storyVnStageLanguage.js";
import { STORY_VN_PROOF_SCENE as proof } from "./fixtures/story-vn-proof-scene.mjs";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { MAIN_LINE_CHAPTERS, storySceneFade } from "../src/championship/data/storyMainLine.js";
import { STORY_STAGES, storyStageScene, createStoryStageRun } from "../src/championship/data/storyStages.js";
import { storyVnPortrait } from "../src/championship/data/storyVnPortraits.js";
import { STORY_STAGE_COPY } from "../src/championship/text/storyStageText.js";
import { STORY_VN_COPY } from "../src/championship/text/storyVnText.js";
import { stageIntroduced, normalizeCampaign, recordCampaignStage } from "../src/championship/contracts/productCampaign.js";
import { validateStoryVnChapter, STORY_VN_CHAPTERS, STORY_VN_CAST as cast, STORY_VN_SPEAKERS as speakers, STORY_VN_MOODS as moods } from "../src/championship/data/storyVnCampaign.js";
import { ORIGINAL_MUSIC_CUES } from "../src/championship/presentation/originalMusicCatalog.js";
import { createStoryVnDirector, storyVnSide } from "../src/championship/presentation/story/storyVnDirector.js";
import { createStageClock, strikePoints } from "../src/championship/presentation/story/storyVnFx.js";
import { framing } from "../src/championship/presentation/story/storyVnCamera.js";
import { lettersOf, stageWords } from "../src/championship/presentation/story/storyVnKnock.js";
import { resolveAction } from "../src/championship/presentation/story/storyVnCast.js";
import { createStorySound } from "../src/championship/presentation/story/storyVnAudio.js";

const good = [
  { type:"cam", to:"over", who:"partner", ms:320 },
  { type:"strike", by:"partner", on:"rivalMon", move:"beam", strength:2 },
  { type:"cutin", who:"rivalMon", mood:"angry", text:"停手。" }, { type:"still", id:"knot", ms:300 },
  { type:"weather", kind:"rain", level:2 }, { type:"light", to:"night" },
  { type:"nameEat", who:"partner", letters:1 }, { type:"nameBack", who:"partner", textKey:"NM_PARTNER" },
  { type:"knock", from:"partner" }, { type:"knock", from:"player" }, { type:"crowd", mood:"flat" },
  { type:"music", cue:"funny" }, { type:"line", speaker:"partner", text:"你怎麼知道？", voice:"small", beat:300 },
  ...STAGE_ACTIONS.map(action => ({ type:"act", who:"partner", action }))
];
test("full vocabulary, nested beats, original chapters, still budget", () => {
  const schema = {cast, speakers, moods};
  assert.deepEqual(validateStageBeats(good, schema), []);
  assert.deepEqual(validateStageBeats(Object.values(STORY_VN_CHAPTERS).flatMap(c => c.beats), schema), []);
  const bad = ["to", "strength", "mood", "ms", "level", "to", "letters", "textKey", "from", "prompt", "mood", "cue", "voice","action"];
  bad.forEach((key,i) => assert.ok(validateStageBeats([{...good[i],[key]:-1}], schema).length, key));
  assert.ok(validateStageBeats([{type:"explore", spots:[{beats:[{...good[0],who:"ghost"}]}]}], schema).length);
  assert.ok(validateStageBeats(Array.from({length:11},(_,i)=>({type:"still",id:String(i)}))).length);
  assert.deepEqual(validateStageBeats(Array(11).fill({type:"still",id:"knot"})), []);
});
test("the proof keeps the eleven spoken lines, the knot, the joke and the order of the name", () => {
  const lines = proof.beats.filter(b=>b.type==="line");
  assert.equal(lines.length,11);
  assert.equal(lines[0].text,"停手。牠左腳有舊傷。");
  assert.equal(lines[5].text,"天黑了我還在等。後來我想，會不會是我記錯地方。");
  assert.equal(lines[10].text,"我那時候才七歲。");
  assert.equal(proof.beats[proof.beats.indexOf(lines[2])-1].id,"knot");
  assert.equal(proof.beats[proof.beats.indexOf(lines[8])+1].textKey,"NM_LAVA");
});
test("a strike runs from the caster's muzzle to the target under both camera transforms", () => {
  for (const [w,h] of [[375,422],[844,302]]) for (const dir of [-1,1]) {
    const a={x:dir>0?.2:.8,bodyHeight:70,sprite:{muzzle:()=>({dx:dir*18,dy:-39})}}, b={x:1-a.x,bodyHeight:84};
    const groundY=h*.8, {from,to}=strikePoints(a,b,w,groundY);
    assert.deepEqual(from,{x:a.x*w+dir*18,y:groundY-39});
    assert.deepEqual(to,{x:b.x*w,y:groundY-42});
    for(const key of ["wide","low","over","close","two"]){
      const {zoom,dx,dy}=framing(key,b.x,{w,h,groundY});
      assert.ok(to.x*zoom+dx>0 && to.x*zoom+dx<w);
      assert.ok(to.y*zoom+dy>0 && to.y*zoom+dy<h);
    }
  }
});
test("native clip fallback is per species and discards the stand alias", () => {
  const idle=[{url:"a",x:1,y:1,ticks:6}],move=[{url:"a",x:3,y:1,ticks:12}];
  const motion={sequences:new Map([[0,idle],[2,move],[27,idle],[10,move]])};
  assert.deepEqual(resolveAction(motion,"run"),{id:2,ms:200});
  assert.equal(resolveAction(motion,"guard").id,null);
  assert.equal(resolveAction(motion,"special").id,10);
  assert.equal(resolveAction(null,"down").id,null);
});
test("single clock is idle without jobs, skips, suspends and disposes", async () => {
  const doc=new EventTarget(),pending=new Set();
  const c=createStageClock(doc,.25,{ add:cb=>pending.add(cb), remove:cb=>pending.delete(cb) });
  const a=c.play(150), b=c.play(350);
  assert.equal(pending.size,1); c.hold(true); assert.equal(pending.size,0);
  c.hold(false);assert.equal(pending.size,1);c.finish();await Promise.all([a,b]);assert.equal(pending.size,0);
  const last=c.play(800);c.dispose();await last;assert.equal(pending.size,0);
});
test("theatre-local fade, Unicode names and six goodnights", () => {
  assert.deepEqual([-9,0,1,2,3,4,5,6].map(nameFadeLevel), [0,0,1,2,3,4,5,5]);
  assert.deepEqual(lettersOf("阿熔🐾é"),["阿","熔","🐾","é"]);
  assert.equal(stageWords("zh-Hant")[0],"晚安。");
  for (const locale of ["zh-Hans","en","ja","th","vi"]) assert.equal(stageWords(locale).length,3);
});
test("score uses the shared catalog and releases the previous scene", () => {
  const calls=[],music={inspect:()=>({requestedCue:"lofi",scene:"raising"}),setScene:(...v)=>calls.push(v)};
  const audio=createStorySound({music,doc:{},output:()=>null});
  for(const [k,v] of Object.entries(STAGE_MUSIC)){
    if(v) assert.equal(ORIGINAL_MUSIC_CUES[v].loop,true);
    audio.score(k);assert.equal(calls.at(-1)[0],v);
  }
  audio.hush();audio.dispose();assert.deepEqual(calls.at(-1),["lofi",null,"raising"]);
});
test("the director handles the new beats without claiming, and aborts during a knock", async () => {
  const lines=[], events=[];
  const noop=()=>{}, stage=new Proxy({has:()=>true,signal:from=>events.push(from),nameEvent:b=>events.push(b.type)}, {get:(o,k)=>o[k]??noop});
  const theater=new Proxy({say:b=>lines.push(b),log:()=>[],element:{dataset:{}}}, {get:(o,k)=>o[k]??noop});
  const director=createStoryVnDirector({doc:{},host:{},createStage:()=>stage,createTheater:()=>theater,
    claim:()=>assert.fail("scene claimed"),nameFade:5});
  const opts={partner:"小紅",partnerSpecies:21};
  const result=await director.playScene({beats:[good[12],...good,{type:"end"}]},opts);
  assert.equal(result.outcome,"completed");assert.deepEqual(events,["nameEat","nameBack","partner","player"]);
  assert.equal(lines[0].nameFade,5);assert.equal(lines[1].nameFade,0);assert.equal(lines[1].name,"小紅");
  stage.signal=()=>new Promise(()=>{});
  const open=director.playScene({beats:[good[9],{type:"end"}]},opts);
  director.stop();assert.equal((await open).outcome,"aborted");assert.equal(director.isPlaying,false);
  assert.equal((await director.playScene(proof,opts)).outcome,"completed");
});

// The final text ships through dictionaries, never inside the beat runner.
test("nineteen chapters, both routes through every choice and all 36 encounters use the live schema and copy", () => {
  const all = [], labels = new Set();
  const checkKey = key => {
    if (key === "NM_PARTNER") return; // resolved from the player's current nickname
    assert.ok((STORY_VN_COPY["zh-Hant"][key] ?? STORY_STAGE_COPY["zh-Hant"][key])?.trim(), key);
  };
  const visit = value => {
    if (!value || typeof value !== "object") return;
    assert.notEqual(value.type, "battle");
    for (const [field, item] of Object.entries(value)) {
      if (field === "key" || field.endsWith("Key")) checkKey(item);
      if (field === "labels") item.forEach(checkKey);
      visit(item);
    }
  };
  const check = beats => {
    assert.deepEqual(validateStageBeats(beats, {cast, speakers, moods}), []);
    all.push(...beats);
  };
  assert.equal(MAIN_LINE_CHAPTERS.length, 19);
  for (const {play, number} of MAIN_LINE_CHAPTERS) {
    const id = play.vnChapterId ?? play.chapterId;
    const chapter = STORY_VN_CHAPTERS[id], {beats} = chapter;
    assert.equal(chapter.mapNumber, number);
    assert.deepEqual(validateStoryVnChapter(id), []);
    visit(chapter);
    check(beats);
    const index = new Map(beats.map((b, i) => [b.label, i]).filter(([label]) => label));
    const walk = (i, seen) => {
      assert.ok(beats[i] && !seen.has(i), id + " loop or dead end at " + i);
      seen.add(i);
      const b = beats[i];
      if (b.type === "end") return;
      if (b.type === "choice") {
        labels.add(b.key);
        assert.equal(new Set(b.options.map(o => o.next)).size, 2);
        for (const o of b.options) walk(index.get(o.next), new Set(seen));
      } else walk(b.type === "jump" ? index.get(b.next) : i + 1, seen);
    };
    walk(0, new Set());
  }
  assert.equal(labels.size, 9);
  assert.equal(Object.keys(STORY_STAGES).length, 36);
  for (let z = 1; z <= 6; z++) for (let s = 1; s <= 6; s++) {
    const id = z + "-" + s;
    visit(STORY_STAGES[id]);
    assert.equal(Boolean(STORY_STAGES[id].boss), s === 6);
    for (const part of ["before", "after", "win", "lose", ...(s === 6 ? ["entrance","phase","rest","defeat"] : [])]) {
      const scene = storyStageScene(id, part);
      assert.ok(scene, id + " " + part);
      check(Array.isArray(scene) ? scene : [{type:"line", ...scene}]);
    }
  }
  assert.deepEqual(validateStageBeats(all, {cast, speakers, moods}), []);
  for (const s of Object.values(speakers)) if (s.nameKey) checkKey(s.nameKey);
  for (const c of Object.values(cast)) if (c.tagKey) checkKey(c.tagKey);
  assert.equal(cast.abyssMon.species, 148);
});

test("retired names are absent throughout src", () => {
  for (const entry of readdirSync(new URL("../src/", import.meta.url), {recursive:true, withFileTypes:true})) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    assert.equal(/黑蓮|小早|小晚|六無名/.test(readFileSync(file, "utf8")), false, file);
  }
});

test("a loss remembers the intro across reload, first clear is durable before Leave, retries never duplicate it", async () => {
  let campaign = normalizeCampaign(null), paid = 0;
  const events = [];
  const play = async parts => {
    events.push(...parts);
    if (parts.includes("after")) {
      assert.equal(campaign.stars["1-1"], 3);
      assert.equal(paid, 1);
      return {outcome:"aborted"};
    }
    return {outcome:"completed"};
  };
  const session = async (...scores) => {
    const run = createStoryStageRun("1-1", play);
    assert.ok(await run.enter(stageIntroduced(campaign, 1, 1), () => { campaign.stars["1-1"] = 0; }));
    for (const stars of scores) {
      events.push("battle");
      const settled = recordCampaignStage(campaign, 1, 1, stars);
      campaign = settled.campaign;
      if (settled.firstClear) paid++;
      const line = stars ? "win" : "lose";
      assert.equal(run.result({...settled, stars}), storyStageScene("1-1", line));
      events.push(line);
    }
    await run.leave();
    await run.leave();
    events.push("map");
    campaign = normalizeCampaign(JSON.parse(JSON.stringify(campaign)));
  };
  const quit = createStoryStageRun("1-1", async () => ({outcome:"aborted"}));
  assert.equal(await quit.enter(false, () => assert.fail("marked quit")), false);
  await session(0);
  await session(2, 3);
  await session(0, 1);
  assert.equal(paid, 1);
  assert.equal(campaign.stars["1-1"], 3);
  assert.deepEqual(events, ["before","battle","lose","map", "battle","win","battle","win","after","map", "battle","lose","battle","win","map"]);
});

test("normal and last boss orders differ, and the last defeat must finish before the epilogue", async () => {
  for (const id of ["1-1","3-6","6-6"]) {
    const order = [];
    const run = createStoryStageRun(id, async parts => { order.push(...parts); return {outcome:"completed"}; });
    await run.enter(false, () => {});
    order.push("battle");
    assert.equal(run.result({stars:1, firstClear:true}), storyStageScene(id, "win"));
    order.push("win");
    await run.leave();
    order.push("map");
    assert.deepEqual(order, ["before","battle", ...(id === "6-6" ? ["defeat","win"] : id === "3-6" ? ["win","defeat"] : ["win"]), "after","map"]);
  }
});

test("Skip stops for the final answer, the five voices restore the nickname, a single glyph survives chapter 2", async () => {
  const signals = [], lines = [], tags = [];
  let hooks;
  const inert = obj => new Proxy(obj, {get:(o,k)=>o[k] ?? (()=>{})});
  const stage = inert({has:()=>true, signal:(from, prompt, echo)=>signals.push([from,echo]),
    setTag:(who,name)=>tags.push([who,name])});
  const theater = inert({open:opts=>{hooks=opts;hooks.onSkip();}, log:()=>[], element:{dataset:{}}, say:line=>lines.push(line)});
  const director = createStoryVnDirector({doc:{},host:{},createStage:()=>stage,createTheater:()=>theater});
  const params = {tamer:"溫", partner:"芽", partnerSpecies:14};
  const play = (stageId, part) => director.playScene({stageId, part, beats:storyStageScene(stageId, part)}, {...params, nameFade:storySceneFade(stageId, part)});
  assert.equal((await director.play("vn1-c1", {...params, nameFade:storySceneFade("chapter2")})).outcome, "completed");
  const fades = () => lines.filter(l=>l.side==="right").map(l=>l.nameFade);
  assert.equal(fades()[0], 0);
  assert.equal(fades().at(-1), 1);
  assert.equal(lines.filter(l=>l.side==="right").at(-1).name, "芽");
  assert.deepEqual([1,2,3,4,5,6].map(z=>storySceneFade(z+"-6","after")), [0,2,3,4,5,0]);
  assert.equal((await play("4-6","defeat")).outcome, "completed");
  assert.deepEqual(tags.filter(([k])=>k==="subaruMon").map(([,v])=>v), ["","","小金平"]);
  lines.length = 0;
  assert.equal((await play("6-6","defeat")).outcome, "completed");
  assert.deepEqual(signals, [["partner",false],["player",true]]);
  assert.ok(tags.some(([k,v])=>k==="partner" && v==="芽"));
  assert.equal(fades().at(-1), 0);
  assert.equal(lines.filter(l=>l.side==="right").at(-1).name, "芽");
});

test("trainer mood fallback, the player's two forms and the faceless lord", () => {
  const table = {rin:{talk:"normal",sad:"cry"},lord:{talk:"one",happy:"unused"}};
  assert.equal(storyVnPortrait("rin","sad","cat",table).src, "cry");
  assert.equal(storyVnPortrait("rin","angry","cat",table).src, "normal");
  assert.equal(storyVnPortrait("rin","talk","cat",{}), null);
  assert.equal(storyVnPortrait("lord","happy","cat",table).src,"one");
  assert.equal(storyVnPortrait("saku","talk","cat").name,"bear");
  assert.equal(storyVnPortrait("saku","talk","catgirl").name,"man");
  assert.equal(speakers.rival.art,"rin");
  assert.equal(speakers.rivalMon.art,undefined);
});

test("the whole cast shares native pixels, including the ranch baby and a late boss", () => {
  const fixture = (species, w, h, density) => storyBody(species, {
    density, sequences: new Map([[0, [{ w, h, ox: -w/2, oy: -h }]]])
  });
  const row = [[14,37,41,4], [50,80,67,3.799], [96,143,113,2.667], [145,261,268,4.479], [222,641,473,14.376]];
  const bodies = row.map(x=>fixture(...x));
  const zoom = storyZoom(bodies,5,{w:390,h:355});
  const pixels = row.map((r,i) => r[2]*zoom/bodies[i].density);
  // The 幼生體 (14) stands in the small band under a 成長體 (50), not at its old page's 62 % (Owner 2026-12-21).
  assert.deepEqual(pixels.map(n => Math.round(100*n/pixels[1])), [51,100,133,147,135]);
  const egg = fixture(0,384,352,4);
  assert.ok(Math.abs(egg.ratio - 0.48*Math.sqrt(45.75*14/49/(83/5.0411215574548915)/0.9)) < 1e-9);
  assert.ok(egg.height < bodies[0].height && bodies[0].height < bodies[1].height);
  for (const entry of Object.values(cast)) assert.ok(!("scale" in entry));
  const group = bodies.map((b,i)=>({mark:.3+i*.09,radius:row[i][1]*zoom/b.density/2}));
  const placed = storyPositions(group,390);
  for (const [i,a] of group.entries()) {
    const left = placed.get(a)*390-a.radius;
    const prev = group[i-1];
    assert.ok(left >= (prev ? placed.get(prev)*390+prev.radius : 0)-.001);
    assert.ok(placed.get(a)*390+a.radius <= 390.001);
  }
});
test("eggs and babies stay under a grown partner, in their own order, and nothing else is resized", () => {
  // Old pages put babies at 0.56-1.47 of a 成長體 and eggs at 0.76-1.04 (measured 2026-12-21).
  const babies = [0.56, 0.79, 0.91, 1.47].map(r => storySmallRatio(20, r));
  assert.deepEqual(babies.map(r => +r.toFixed(2)), [0.5, 0.58, 0.62, 0.78]);
  assert.ok(babies.every((r, i) => i === 0 || r > babies[i - 1]));
  const eggs = [0.76, 1.04].map(r => storySmallRatio(3, r));
  assert.ok(eggs.every(r => r < babies[0] + 0.07 && r >= 0.42));
  for (const species of [34, 50, 88, 222]) assert.equal(storySmallRatio(species, 1.05), 1.05);
});
test("a stage figure's tag names whose partner it is, as every speaker's plate does", async () => {
  const { STORY_VN_COPY: STORY_VN_TEXT } = await import("../src/championship/text/storyVnText.js");
  assert.equal(STORY_VN_TEXT["zh-Hant"].TAG_REGISTRAR, "歐蘭的拍檔");
  assert.equal(STORY_VN_TEXT["zh-Hant"].TAG_MECHANIC, "巴德的拍檔");
  for (const locale of Object.keys(STORY_VN_TEXT)) {
    assert.doesNotMatch(STORY_VN_TEXT[locale].TAG_REGISTRAR, /登記員|Registrar|受付係|เจ้าหน้าที่|Nhân viên/);
    assert.doesNotMatch(STORY_VN_TEXT[locale].TAG_MECHANIC, /修理|Repairs|ร้านซ่อม|Tiệm/);
  }
});
test("on a walkable map, a tamer's partner is labelled as its stage tag, never as the tamer", async () => {
  const { STORY_VN_CHAPTERS, STORY_VN_CAST, STORY_VN_SPEAKERS } = await import("../src/championship/data/storyVnCampaign.js");
  const director = readFileSync(new URL("../src/championship/presentation/story/storyVnDirector.js", import.meta.url), "utf8");
  assert.match(director, /label: spot\.labelKey \? t\(spot\.labelKey\) : !spot\.who \? "" : cast\[spot\.who\]\?\.tagKey \? castTag\(spot\.who\) \?\? castName\(spot\.who\) : castName\(spot\.who\),/);
  const partnersOfTamers = new Set(Object.values(STORY_VN_SPEAKERS).filter(s => s.tamer).flatMap(s => [s.cast, s.alt]).filter(Boolean));
  const spots = Object.values(STORY_VN_CHAPTERS).flatMap(ch => (ch.beats ?? []).filter(b => b.type === "explore").flatMap(b => b.spots ?? []));
  assert.ok(spots.length > 10);
  const figures = spots.filter(spot => !spot.labelKey && partnersOfTamers.has(spot.who));
  assert.ok(figures.length >= 4);
  for (const spot of figures) assert.ok(STORY_VN_CAST[spot.who]?.tagKey, `${spot.id} ${spot.who} needs a tag`);
});
test("on a walkable map, every figure takes its stage ratio, and a baby no longer fills its box", async () => {
  const field = readFileSync(new URL("../src/championship/presentation/story/storyVnField.js", import.meta.url), "utf8");
  assert.match(field, /const metrics = storyBody\(species, motion, ranch\);/);
  assert.match(field, /const shape = \{ w: box\(\)\.w, h: layout\?\.height \?\? box\(\)\.h \};/);
  assert.match(field, /const scale = storyFieldScale\(motion, metrics, shape, walks\);/);
  assert.match(field, /walker\.sprite = await body\(walker\.body, partnerSpecies, \{ walks: true \}\);/);
  // Measured on the real pages: one zoom for the field, so a baby (the four the review found tallest among them) and an
  // egg stand below the registrar's partner (88) in both shapes of the screen, and grown partners keep their ratio.
  // The pages are served from the repo root, on any system (a Linux path has no drive letter to keep).
  const root = new URL("../", import.meta.url);
  const localFetch = async url => { const text = readFileSync(new URL("." + decodeURIComponent(new URL(url).pathname), root), "utf8");
    return { ok: true, status: 200, text: async () => text, json: async () => JSON.parse(text) }; };
  const load = (s, o = {}) => loadStoryVnMotion(s, { href: "http://127.0.0.1:8811/championship.html", fetchImpl: localFetch, ...o });
  const tall = async (s, shape, walks = false) => {
    const motion = await load(s), ranch = motion.reviewed && !Object.hasOwn(STORY_HEIGHTS, s) ? await load(s, { detail: false }).catch(() => motion) : motion;
    const m = storyBody(s, motion, ranch);
    return { px: m.height * storyFieldScale(motion, m, shape, walks) * m.density, ratio: m.ratio };
  };
  for (const shape of [{ w: 390, h: 844 }, { w: 844, h: 563 }]) {
    assert.ok(storyFieldZoom(shape) >= 7, JSON.stringify(shape));
    const ref = (await tall(88, shape)).px;
    for (const s of [1, 5, 11, 19, 27, 32]) assert.ok((await tall(s, shape)).px < 0.8 * ref, `${s} in ${shape.w}x${shape.h}`);
    for (const s of [52, 145, 166, 222]) { const t = await tall(s, shape); assert.ok(Math.abs(t.px / ref - t.ratio) < 0.01, `${s} keeps its ratio`); }
    // A walker whose walk frames are three times its idle is sized for walking, so it never swells while it moves.
    const idle = await tall(220, shape), walking = await tall(220, shape, true);
    assert.ok(walking.px < idle.px);
  }
  // A figure tells its "…"/"!" badge how tall it stands, and a creature whose pages failed keeps its ratio.
  assert.match(field, /stands\(Math\.max\(1, -showcaseDrawnBounds\(motion, \[0\]\)\.top\) \* scale\);/);
  assert.match(field, /const tall = storyBody\(species\)\.height \* storyFieldZoom\(shape\);/);
  // A bust or a stalled load reads the band too, and an egg's floor shadow follows its smaller shell.
  assert.ok(Math.abs(storyBody(21).ratio - storySmallRatio(21, 1)) < 1e-9 && storyBody(21).ratio < 0.8);
  assert.equal(storyBody(88).ratio, 1);
  assert.equal(storySmallRatio(undefined, 1), 1);
  const egg = storyBody(0, { density: 4, sequences: new Map([[0, [{ w: 384, h: 352, ox: -192, oy: -352 }]]]) });
  assert.ok(egg.half < 7 && egg.fit.bounds.right === egg.half);
});
test("seven gestures anticipate and settle, pose overrides mood, the portrait queue releases images", () => {
  const rest = bodyTransform("nod", 0);
  const signatures = STAGE_BODY.map(action => {
    assert.equal(bodyTransform(action,1),rest);
    assert.notEqual(bodyTransform(action,.12),rest);
    return bodyTransform(action,.48);
  });
  assert.equal(new Set(signatures).size,7);
  assert.match(storyVnPortrait("rin","sad",null,undefined,"span").src,/rin\/span\.webp$/);
  const images = [];
  const pool = portraitCache({createElement(){
    const img={removeAttribute(k){delete this[k]}, remove(){}};
    images.push(img);return img;
  }});
  pool.get("pinned").isConnected = true;
  for(let i=0;i<25;i++) pool.warm(["a","b","c","d","e","f",String(i)]);
  assert.equal(pool.stats().peak,6);
  assert.equal(pool.get("pinned"),images[0]);
  pool.clear();
  assert.ok(images.every(img=>!img.src));
});
test("prop, camera, group and line vocabulary rejects bad values without accepting extra readers", () => {
  const check = beat => validateStageBeats([beat],{cast,speakers,moods});
  const prop = {type:"prop",id:"tag",from:"left",to:"right",do:"give",by:"partner",ms:420};
  const line = {type:"line",speaker:"rival",key:"NM_CH04_39",mood:"sad",pose:"span",body:"turn"};
  assert.equal(Object.keys(STORY_VN_PROPS).length,20);
  assert.equal(Object.keys(STORY_VN_STILLS).length,10);
  for(const [id,p] of Object.entries(STORY_VN_PROPS)) {
    assert.ok(p.size && p.anchor.length===2 && p.states.length);
    for(const action of PROP_ACTIONS) assert.deepEqual(check({...prop,id,do:action}),[]);
  }
  for(const to of ["push","shake"]) assert.deepEqual(check({type:"cam",to}),[]);
  assert.deepEqual(check({type:"together",beats:[prop,line]}),[]);
  for(const b of [{...prop,id:"missing"},{...prop,do:"blink"},{...prop,to:"nowhere"},
    {type:"cam",to:"spin"},{...line,body:"fly"},{...line,pose:"bare"},{...line,beat:-1},{...line,show:true},
    {type:"together",beats:[line,line]},{type:"together",beats:[prop,{...line,beat:600}]},{type:"unknown"}])
    assert.ok(check(b).length,JSON.stringify(b));
});
test("synchronous cues start once, log performed prose, read a missing visual and preserve reduced pauses", async () => {
  const calls=[],noop=()=>{};
  let release;
  const stage = new Proxy({
    has:()=>true, pause:ms=>calls.push(ms), picture:()=>false,
    prop:b=>{calls.push(b.id);return b.id==="tag" ? new Promise(resolve=>{release=resolve}) : false},
    act:()=>{calls.push("nod");return true},
    cam:to=>calls.push(to)
  },{get:(o,k)=>o[k]??noop});
  const theater = new Proxy({element:{dataset:{}},log:()=>[],
    say:b=>{if (b.text==="spoken") {assert.ok(release); release(true)} calls.push(b.text)},
    remember:b=>calls.push("log "+b.text)
  },{get:(o,k)=>o[k]??noop});
  const d = createStoryVnDirector({doc:{},host:{},createStage:()=>stage,createTheater:()=>theater,reducedMotion:true});
  const text=(key,extra={})=>({type:"line",speaker:"narrator",key,...extra});
  const prop={type:"prop",id:"tag",from:"partner",to:"left",do:"slide",by:"partner",ms:280};
  const beats=[{type:"future-stage-word"},{type:"cam",to:"push"},{type:"cam",to:"shake"},
    {type:"together",beats:[prop,{type:"act",who:"partner",action:"nod"},text("said")]},
    {type:"act",who:"partner",action:"nod"},text("acted",{show:true}),
    {type:"still",id:"candy"},text("read",{show:true,beat:450}),
    {...prop,id:"apple"},text("extra",{show:true})];
  const out=await d.playScene({beats,copy:{said:"spoken",acted:"performed",read:"no still",extra:"no place"}});
  assert.equal(out.outcome,"completed",JSON.stringify(out.problems));
  assert.deepEqual(calls.filter(c=>typeof c==="string"),["push","shake","tag","nod","spoken","nod","log performed","no still","apple","no place"]);
  assert.ok(calls.includes(450) && calls.includes(930));
});
test("a data-only clock returns its alarm handle before settling and respects cleanup", async () => {
  const clock = createStageClock({});
  const fired = [];
  const handle = clock.after(() => fired.push(handle), 20);
  clock.cancel(clock.after(() => fired.push("cancelled"), 10));
  await Promise.resolve();
  assert.deepEqual(fired, [handle]);
  clock.after(() => fired.push("disposed"), 0);
  clock.dispose();
  await Promise.resolve();
  assert.deepEqual(fired, [handle]);
});

test("a held Pixi clock freezes its alarms, clamps dt, scales time and detaches",async()=>{
  const callbacks=new Set(), draw=[];
  const ticker={add:cb=>callbacks.add(cb),remove:cb=>callbacks.delete(cb)};
  const clock=createStageClock({},.25,ticker);
  const tick=()=>[...callbacks].forEach(cb=>cb({deltaMS:200}));
  let alarms=0;
  clock.after(()=>alarms++,50);
  const done=clock.play(100,t=>draw.push(t));
  tick();clock.hold(true);tick();
  assert.deepEqual(draw,[0,.25]);assert.equal(alarms,0);
  clock.hold(false);tick();assert.equal(alarms,1);
  assert.ok(clock.finish());await done;
  assert.deepEqual(draw,[0,.25,.5,1]);assert.equal(clock.finish(),false);
  clock.dispose();assert.equal(callbacks.size,0);
});

test("the actual director reaches the end on all legal choice and investigation routes and every stage part",async()=>{
  function routes(spots,used=[]) {
    if (used.length===spots.length) return [used];
    return spots.filter(s=>!used.includes(s.id) && [...s.after??[],...s.requires??[]].every(k=>used.includes(k)))
      .flatMap(s=>routes(spots,[...used,s.id]));
  }
  const stub = methods => new Proxy(methods,{get:(o,k)=>o[k]??(()=>{})});
  async function perform(scene,choice,route) {
    const pending=[...route], records=[],actors=new Set();
    const director=createStoryVnDirector({doc:{},host:{},reducedMotion:true,
      createField:()=>stub({listen({onSpot}) {assert.ok(pending.length,"unexpected spot");onSpot(pending.shift())}}),
      createStage:()=>stub({
        has:k=>actors.has(k),enter:k=>actors.add(k),exit:k=>actors.delete(k),clearActors:()=>actors.clear(),
        keys:()=>[...actors],prop:()=>true,tapTarget:()=>({done:true}),picture:()=>false
      }),
      createTheater:()=>stub({element:{dataset:{}},say:c=>records.push(c.text),remember:c=>records.push(c.text),
        log:()=>records,choose:()=>choice})
    });
    const result=await director.playScene(scene,{partner:"芽",partnerSpecies:14,tamer:"溫"});
    assert.equal(result.outcome,"completed",JSON.stringify(result.problems));
    assert.equal(pending.length,0);
    assert.ok(records.every(s=>s&&!s.startsWith("NM_")));
    return records;
  }
  let paths=0,parts=0;
  for(const {play} of MAIN_LINE_CHAPTERS){
    const scene=STORY_VN_CHAPTERS[play.vnChapterId??play.chapterId];
    const spots=scene.beats.find(b=>b.type==="explore")?.spots??[];
    const options=scene.beats.find(b=>b.type==="choice")?.options??[null];
    for(const route of routes(spots)) for(const i of options.keys()){
      const lines=await perform(scene,i,route);
      assert.ok(lines.length>0);paths++;
    }
  }
  for(const [stageId,v] of Object.entries(STORY_STAGES)){
    for(const part of ["before","after","win","lose",...v.boss?["entrance","phase","rest","defeat"]:[]]){
      const data=storyStageScene(stageId,part);
      const beats=Array.isArray(data)?data:[{type:"line",...data}];
      await perform({stageId,part,beats},0,[]);parts++;
    }
  }
  assert.equal(paths,36);assert.equal(parts,168);
});

test("a half-body picture comes in from the side its speaker stands on, and two speakers face each other", () => {
  const row = [["rinMon", .24], ["partner", .5], ["subaruMon", .68], ["lavaMon", .87]].map(([key, x]) => ({ key, x }));
  const side = (key, actors = row, rest) => storyVnSide(key, actors, rest);
  assert.deepEqual(row.map(a => side(a.key)), ["left", "left", "right", "right"]);
  const pair = [{ key: "partner", x: .62 }, { key: "lavaMon", x: .86 }];
  assert.deepEqual(pair.map(a => side(a.key, pair)), ["left", "right"]);
  assert.equal(side("lavaMon", [{ key: "lavaMon", x: .8 }]), "right");
  assert.equal(side("lavaMon", [{ key: "lavaMon", x: .2 }]), "left");
  // Nobody to look at on stage: answer from across the last speaker, and stay there.
  assert.equal(side("shizuMon", [], { speaker: "shizu", last: "rin", lastSide: "left" }), "right");
  assert.equal(side("shizuMon", [], { speaker: "shizu", last: "shizu", lastSide: "right" }), "right");
});

test("an object without an approved picture stays off the stage", () => {
  for (const [id, item] of Object.entries(STORY_VN_PROPS)) {
    assert.ok(!("svg" in item), id);
    assert.ok(item.file === null || /\.webp$/.test(item.file), id);
  }
});

test("only the chapter 8 rice insert asks for writing, just before its result", async () => {
  const { STORY_VN_CHAPTERS, storyVnBeats } = await import("../src/championship/data/storyVnCampaign.js");
  const { storyVnText } = await import("../src/championship/text/storyVnText.js");
  const beats = STORY_VN_CHAPTERS["vn2-c1"].beats;
  const write = beats[beats.findIndex(b => b.key === "NM_CH08_22") - 1];
  assert.equal(write.type, "write");
  assert.deepEqual(Object.values(STORY_VN_CHAPTERS).flatMap(c => [...storyVnBeats(c.beats)])
    .filter(b => b.type === "write"), [write]);
  assert.deepEqual(validateStageBeats([write]), []);
  for (const bad of [{ ...write, id: "form" }, { ...write, promptKey: "" },
    { type: "together", beats: [write, { type: "act", who: "partner", action: "nod" }] }])
    assert.ok(validateStageBeats([bad]).length);
  for (const lang of ["zh-Hant","zh-Hans","en","ja","th","vi"]) {
    assert.match(storyVnText(write.promptKey, lang), /人/);
    assert.ok(storyVnText("VN_REWRITE", lang));
    assert.ok(storyVnText("VN_WRITE_DONE", lang));
  }
  assert.doesNotMatch(storyVnText("NM_CH08_22"), /拿筷子/);
  assert.match(STORY_VN_STILLS.lunch.file, /\/lunch\/laugh\.webp$/);
});

test("rice records any two drags, ignores a tap and a cancelled pointer, and rewrites", async () => {
  const { riceStrokes } = await import("../src/championship/presentation/story/storyVnWrite.js");
  const pad = riceStrokes();
  const rect = { left: 10, top: 5, width: 300, height: 300 };
  const point = (x, y, id = 4) => ({ clientX: x + 10, clientY: y + 5, pointerId: id });
  pad.down(point(3, 4), rect); pad.up(point(3, 4), rect);
  pad.down(point(0, 0), rect); pad.move(point(220, 150), rect); pad.cancel(4);
  assert.equal(pad.lines.length, 0);
  pad.down(point(100, 100), rect); pad.up(point(150, 200), rect);
  assert.equal(pad.lines.length, 1);
  pad.reset();
  assert.equal(pad.lines.length, 0);
  pad.down(point(30, 60), rect); pad.up(point(280, 60), rect);
  const rotated = { ...rect, width: 200, height: 200 };
  pad.down(point(50, 180), rotated); pad.up(point(90, 100, 8), rotated);
  assert.equal(pad.lines.length, 1);
  assert.equal(pad.up(point(90, 100), rotated), true);
  assert.deepEqual(pad.lines.map(line => [line[0].x, line[0].y]), [[.1,.2],[.25,.9]]);
});

test("egg reaches the dark hollow in Rin's painted cuff from the rice before vanishing", async () => {
  const { eggFlight } = await import("../src/championship/presentation/story/storyVnLunch.js");
  const start = { x: 755, y: 930 };
  const end = eggFlight(1, start);
  assert.deepEqual(eggFlight(0, start), start);
  assert.ok(eggFlight(.5, start).y < 550);
  // Rin's left cel, 940 x 819. The inner shadow lies above the wrist.
  assert.ok(end.x > 475 && end.x < 544 && end.y > 618 && end.y < 674);
});

test("chapter 8 crosses the snow line behind the tray and stays there until the ice arena", async () => {
  const { STORY_VN_CHAPTERS, storyVnBackground, storyVnBeats } = await import("../src/championship/data/storyVnCampaign.js");
  const beats = [...storyVnBeats(STORY_VN_CHAPTERS["vn2-c1"].beats)];
  const plates = beats.filter(b => b.type === "bg");
  assert.deepEqual(plates.map(b => [b.id, b.view]), [["train", undefined], ["train", "snow"], ["train", "mountains"], ["icestation", undefined]]);
  const [sea, snow, mountains, ice] = plates.map(b => storyVnBackground(b.id, b.view));
  assert.match(sea.motion, /train\..+mp4$/);
  assert.match(snow.src, /\/lunch\/snow-train\.webp$/);
  assert.ok(mountains.src.endsWith("/mountains.webp") && mountains.windowSnow && !mountains.motion);
  assert.match(ice.src, /\/vn-backgrounds-v3\/icestation\.[a-f0-9]{16}\.webp$/);
  assert.ok(!ice.motion && !snow.motion, "the old loop would paint over the snow");
  assert.equal(plates[1].keep, true, "retain the cast and the live partner");
  const roll = beats.findIndex(b => b.do === "roll" && b.id === "egg");
  assert.ok(beats.indexOf(plates[1]) > beats.findIndex(b => b.do === "drop") && beats.indexOf(plates[1]) < roll);
  for (const [i, beat] of beats.entries()) {
    const live = beats.slice(0, i + 1).findLast(b => b.type === "bg");
    if (beat.type === "weather" && live.id === "train") assert.equal(beat.kind, "none");
    if (beat.type !== "line") continue;
    const n = Number(beat.key.slice(-2));
    if (n <= 15 || n >= 31) assert.equal(live, plates[n <= 15 ? 0 : n <= 32 ? 1 : n <= 48 ? 2 : 3], beat.key);
  }
  assert.match(storyVnBackground("skycity").motion, /skycity\..+mp4$/);
  for (const [id, chapter] of Object.entries(STORY_VN_CHAPTERS)) {
    if (id !== "vn2-c1") assert.ok(![...storyVnBeats(chapter.beats)].some(b => b.type === "bg" && b.view), id);
  }
});
