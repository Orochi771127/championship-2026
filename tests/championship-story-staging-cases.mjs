import { eventFrame } from "../src/championship/data/storyVnStills.js";
import { archiveFrame, clearStoryFaces } from "../src/championship/presentation/story/storyVnObjects.js";
import { bodyAnchors, pixelSign } from "../src/championship/presentation/story/storyVnGesture.js";
import { contactFiles, PARTNER_CUES, isPartnerContact } from "../src/championship/presentation/story/storyVnPartner.js";
import { createHash } from "node:crypto";
import { actFiles, createStoryActs, grovePartnerFit, GROVE_RIVAL, sceneFiles, STORY_ACTS } from "../src/championship/presentation/story/storyVnActs.js";
import { STORY_ACT_FRAMES } from "../src/championship/data/storyVnActFrames.js";
import { createStoryInsert } from "../src/championship/presentation/story/storyVnStills.js";
import test from "node:test";
import assert from "node:assert/strict";
import { STORY_HEIGHTS, storyBody, storyPositions, storySmallRatio, storyZoom, storyFieldScale, storyFieldZoom } from "../src/championship/presentation/story/storyVnSizing.js";
import { createStoryVnStage, loadStoryVnMotion } from "../src/championship/presentation/story/storyVnStage.js";
import { bodyTransform, portraitCache } from "../src/championship/presentation/story/storyVnBusts.js";
import { PROP_MARKS, STORY_VN_PROPS, STORY_VN_STILLS, storyPropFile } from "../src/championship/data/storyVnProps.js";
import { STAGE_BODY, PROP_ACTIONS, STAGE_ACTIONS, STAGE_MUSIC, validateStageBeats, nameFadeLevel } from "../src/championship/data/storyVnStageLanguage.js";
import { STORY_VN_PROOF_SCENE as proof } from "./fixtures/story-vn-proof-scene.mjs";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { MAIN_LINE_CHAPTERS, storySceneFade } from "../src/championship/data/storyMainLine.js";
import { STORY_STAGES, storyStageScene, createStoryStageRun } from "../src/championship/data/storyStages.js";
import { storyVnPortrait } from "../src/championship/data/storyVnPortraits.js";
import { STORY_STAGE_COPY } from "../src/championship/text/storyStageText.js";
import { STORY_VN_COPY } from "../src/championship/text/storyVnText.js";
import { campaignRivals, stageIntroduced, normalizeCampaign, recordCampaignStage } from "../src/championship/contracts/productCampaign.js";
import { validateStoryVnChapter, STORY_VN_CHAPTERS, STORY_VN_CAST as cast, STORY_VN_SPEAKERS as speakers, STORY_VN_MOODS as moods, storyVnBackground } from "../src/championship/data/storyVnCampaign.js";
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
  // One drawing under "guard" is the fight's black hit flash, never a pose to hold.
  const still = { url:"p", x:9, y:9, ticks:2 }, stand = { url:"p", x:0, y:0, ticks:8 };
  assert.equal(resolveAction({ sequences:new Map([[0,[stand]],[27,[still]]]) },"guard").id,null);
  assert.equal(resolveAction({ sequences:new Map([[0,[stand]],[27,[still,{...still,x:20}]]]) },"guard").id,27);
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
    let showing;
    const run = createStoryStageRun(id, async parts => { order.push(...parts); return {outcome:"completed"}; }, {
      hold: start => showing = start(), chapter: chapter => order.push(chapter)
    });
    await run.enter(false, () => {});
    order.push("battle");
    assert.equal(run.result({stars:1, firstClear:true}), storyStageScene(id, "win"));
    await showing;
    order.push("win", "map");
    await run.leave();
    assert.deepEqual(order, ["before","battle", ...(id === "6-6" ? ["defeat","after","vn3-c6","win","map"] : id === "3-6" ? ["defeat","win","map","after"] : ["win","map","after"])]);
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
  // castTag reads the tag key first (a tamer's partner: 「歐蘭的拍檔」), then a name the scene gave or the contestant tag.
  assert.match(director, /label: spotLabel\(spot\),/);
  assert.match(director, /cast\[spot\.who\]\?\.overwritten \? castName\(spot\.who\) : castTag\(spot\.who\) \|\| castName\(spot\.who\)/);
  assert.match(director, /const tagKey = cast\[key\]\?\.tagKey;\s*return tagKey \? t\(tagKey\) : null;/);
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
    // 220's walk is drawn at three times the density of its idle: read in its own density it never swells while it moves.
    const idle = await tall(220, shape), walking = await tall(220, shape, true);
    assert.ok(walking.px <= idle.px && walking.px > .8 * idle.px);
  }
  // One set mixes drawings of several densities. Read with the first frame's alone, the spear hawk's jump stood 5.7
  // times its own height over the 5-6 stage, and 191 grew and shrank while it stood still.
  const drawn = (motion, id) => motion.sequences.get(id).map(cell => cell.h);
  for (const s of [180, 191, 196, 200, 201, 206, 211, 220]) {
    const motion = await load(s), idle = Math.max(...drawn(motion, 0));
    assert.ok(idle < 1.25 * Math.min(...drawn(motion, 0)), `${s} stands at one size`);
    for (const id of motion.sequences.keys()) assert.ok(Math.max(...drawn(motion, id)) < 1.6 * idle, `${s} action ${id}`);
    for (const cells of motion.sequences.values()) for (const cell of cells)
      assert.ok(Math.abs(cell.w - cell.crop.w * cell.zoom) < 1e-6 && Math.abs(cell.h - cell.crop.h * cell.zoom) < 1e-6);
  }
  // A figure tells its "…"/"!" badge how tall it stands, and a creature whose pages failed keeps its ratio as a ground
  // marker, never a catalogue picture.
  assert.match(field, /target\.append\(el\(doc, "i", "cm-vn-standin"\)\); stands\(tall\);/);
  assert.doesNotMatch(field, /juicyPortrait|portraitOf/);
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
  assert.equal(Object.keys(STORY_VN_PROPS).length, 27);
  assert.equal(Object.keys(STORY_VN_STILLS).length,13);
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
  // The two sightings of ?? now form a single ordered route.
  assert.equal(paths,35);assert.equal(parts,168);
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

test("each object has a WebP picture for every declared state", () => {
  for (const [id, item] of Object.entries(STORY_VN_PROPS)) {
    assert.ok(!("svg" in item), id);
    assert.deepEqual(Object.keys(item.file), item.states, id);
    for (const file of Object.values(item.file)) assert.match(file, /\.webp$/, id);
  }
});

test("only the chapter 8 rice insert asks for writing, just before its result", async () => {
  const { STORY_VN_CHAPTERS, storyVnBeats } = await import("../src/championship/data/storyVnCampaign.js");
  const { storyVnText } = await import("../src/championship/text/storyVnText.js");
  const beats = STORY_VN_CHAPTERS["vn2-c1"].beats;
  const write = beats.find(b => b.type === "write");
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
  assert.equal([...storyVnBeats(beats.slice(beats.indexOf(write) + 1))].find(b => b.type === "line").key, "NM_CH08_23");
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

test("chapter 8 crosses the snow line before the first remark about ice and stays there until the ice arena", async () => {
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
  assert.ok(beats.indexOf(plates[1]) < beats.findIndex(b => b.key === "NM_CH08_10"));
  assert.ok(beats.indexOf(plates[1]) < roll);
  for (const [i, beat] of beats.entries()) {
    const live = beats.slice(0, i + 1).findLast(b => b.type === "bg");
    if (beat.type === "weather" && live.id === "train") assert.equal(beat.kind, "none");
    if (beat.type !== "line") continue;
    const n = Number(beat.key.slice(-2));
    if (n <= 15 || n >= 31) assert.equal(live, plates[n < 10 ? 0 : n <= 32 ? 1 : n <= 48 ? 2 : 3], beat.key);
  }
  assert.match(storyVnBackground("skycity").motion, /skycity\..+mp4$/);
  for (const [id, chapter] of Object.entries(STORY_VN_CHAPTERS)) {
    if (id !== "vn2-c1") assert.ok(![...storyVnBeats(chapter.beats)].some(b => b.type === "bg" && b.view), id);
  }
});

test("the crown insert keeps its half-resolution tether in both orientations", async () => {
  for (const wide of [false, true]) {
    const canvases = [];
    const doc = {
      baseURI: "https://example.invalid/",
      defaultView: { ResizeObserver: class { observe() {} disconnect() {} } },
      createElement(tag) {
        const node = {
          style: {}, dataset: {}, clientWidth: wide ? 844 : 375, clientHeight: wide ? 390 : 812,
          append() {}, remove() {}, setAttribute() {}, replaceChildren() {}, async decode() {},
          querySelectorAll: selector => selector === "canvas" ? canvases : [],
          getContext: () => ({ setTransform() {}, clearRect() {}, scale() {}, beginPath() {},
            moveTo() {}, lineTo() {}, stroke() {} })
        };
        if (tag === "canvas") canvases.push(node);
        return node;
      }
    };
    const clock = { after() {}, cancel() {}, play(ms, draw) { draw(1); } };
    const insert = createStoryInsert({ doc, host: doc.createElement("div"), clock, audio: { sample() {} } });
    assert.ok(await insert.open({ id: "crown", ms: 800 }));
    assert.deepEqual(canvases.map(c => [c.width, c.height]), [wide ? [960,540] : [540,960]]);
    insert.close();
    assert.equal(canvases[0].width, 0);
  }
});

test("1-1 frames both contestants before the first line, without adding the rival to 1-2", async () => {
  const casts = [];
  const stub = obj => new Proxy(obj, { get: (o,k) => o[k] ?? (() => {}) });
  const stage = stub({ keys: () => [], frameCast: (ids,peak) => casts.push([ids,peak]) });
  const theater = stub({ element:{dataset:{}}, log: () => [] });
  const director = createStoryVnDirector({ doc:{}, host:{}, createStage:()=>stage, createTheater:()=>theater });
  for (const stageId of ["1-1","1-2"]) {
    const beats = storyStageScene(stageId,"before");
    const result = await director.playScene({stageId,beats}, {partnerSpecies:9});
    assert.equal(result.outcome,"completed");
  }
  assert.deepEqual(casts[0],[[9,GROVE_RIVAL],2]);
  assert.ok(casts[1] && !casts[1][0].includes(GROVE_RIVAL));
});

test("a tap or timeout leaves the live grove rival eligible for its original pending motion", async () => {
  const doc = { createElement: () => Object.assign(new EventTarget(), {
    ownerDocument:doc, dataset:{}, children:[], classList:{add() {},remove() {}},
    style:{setProperty() {},removeProperty() {}},
    setAttribute() {}, removeAttribute() {}, remove() {}, querySelectorAll:()=>[],
    append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; }
  }) };
  for (const mode of ["tap","timeout","removed"]) {
    let tick, resolve, calls = 0;
    const timeline = createStageClock(doc,1,{add(fn){tick=fn;},remove(){tick=null;}});
    const pending = new Promise(done => { resolve=done; });
    const stage = createStoryVnStage({host:doc.createElement(), timeline,
      loadMotion() { calls++; return pending; }});
    const framing = stage.frameCast([GROVE_RIVAL],2);
    stage.finishBeat();
    await framing;
    const {ground,actors} = stage.contactPlane();
    ground.dataset.detail = "grove";
    let layouts = 0;
    ground.addEventListener("vn-relayout", () => layouts++);
    const entrance = stage.enter("groveRival",{species:GROVE_RIVAL,instant:true});
    if (mode === "timeout") for (let i=0;i<4;i++) tick({deltaMS:100});
    else stage.finishBeat();
    await entrance;
    const actor = actors.get("groveRival");
    assert.equal(actor.wrap.dataset.art,"standin");
    if (mode === "removed") stage.clearActors();
    resolve({ density:1, bounds:{left:-8,right:8,top:-20,bottom:0},
      sequences:new Map([[0,[{url:"rival.webp",x:0,y:0,ox:-8,oy:-20,w:16,h:20,ticks:5}]]]) });
    await new Promise(done => setImmediate(done));
    assert.equal(calls,1);
    assert.equal(layouts,mode === "removed" ? 0 : 1);
    assert.equal(actor.wrap.dataset.art,mode === "removed" ? "standin" : "motion");
    assert.equal(actors.get("groveRival"),mode === "removed" ? undefined : actor);
    stage.dispose();
    assert.equal(tick,null);
  }
});

test("the grove brings a run cell drawn too large back to the body and leaves a low stride as drawn", () => {
  const cell = (w,h,ox,ticks = 1) => ({w,h,ox,ticks,url:w+"x"+h});
  // Real cells: 209 has one stride drawn 2.8 times too large; 44 and 134 only run low and stretched.
  const partners = {
    209:{idle:[cell(332,398,-166),cell(358,401,-179.4)], run:[cell(913,1120,-456.9,2),cell(392,387,-196.1,3)], drawn:[false,true]},
    44:{idle:[cell(84,96,-38.8),cell(113,79,-46.6)], run:[cell(84,96,-38.8),cell(132,47,-53.5)], drawn:[true,false]},
    134:{idle:[cell(147,119,-55),cell(152,119,-70),cell(151,118,-60),cell(146,116,-68)],
      run:[cell(169,145,-84),cell(192,82,-91),cell(220,78,-113),cell(153,137,-72)], drawn:[false,true,true,true]}
  };
  const size = c => Math.sqrt(c.w*c.h);
  for (const [species,{idle,run,drawn}] of Object.entries(partners)) {
    const motion = {sequences:new Map([[0,idle],[3,run]])};
    const {stride,heightLimit} = grovePartnerFit(motion);
    const body = Math.max(...idle.map(size)), height = Math.max(...idle.map(c => c.h));
    const seen = run.map((c,i) => size(c)*stride[i].scale/body);
    assert.ok(Math.min(...seen) >= .899 && Math.max(...seen) <= 1.101, species+" keeps one body size: "+seen);
    stride.forEach((s,i) => {
      if (drawn[i]) assert.ok(Math.abs(s.scale-1) < 1e-9, species+" cell "+i+" stays as drawn");
      else assert.ok(species === "209" ? s.scale < .45 : Math.abs(s.scale-1) < .2, species+" cell "+i+" "+s.scale);
    });
    for (const [i,c] of run.entries()) assert.ok(Math.max(-c.ox,c.ox+c.w)*stride[i].scale*heightLimit/height <= 56.001);
    assert.equal(stride.at(-1).end,1);
  }
  const motion = {sequences:new Map([[0,partners[209].idle],[3,partners[209].run]])};
  assert.equal(grovePartnerFit(motion).stride[0].end,.4);
  motion.sequences.delete(3);
  assert.equal(grovePartnerFit(motion),null);
});

test("1-1 takes just the middle glyph, leaves its seat empty through the hand-back and clears the shot", () => {
  const before = storyStageScene("1-1","before");
  const shots = before.filter(b => b.type === "line" || b.type === "mime").map(b => b.key ?? b.cue);
  assert.deepEqual(shots.map(key => STORY_ACTS[key]), ["showTag","snare","pluck","cross","pursuit"]);
  assert.equal(before.filter(b => b.type === "line").length, 4);

  for (const [lang, copy] of Object.entries(STORY_STAGE_COPY)) {
    const name = copy.NM_ST1_1_TAG.match(/\P{M}\p{M}*/gu);
    assert.ok([3,5].includes(name.length), lang);
    const middle = Math.floor(name.length/2);
    const node = () => ({
      dataset: {}, style: { setProperty(k,v) { this[k]=v; }, removeProperty(k) { delete this[k]; } },
      children: [], append(...items) { for (const item of items) { item.parentNode = this; this.children.push(item); } },
      remove() { this.parentNode.children = this.parentNode.children.filter(item => item !== this); },
      setAttribute() {}, cloneNode() { return Object.assign(node(), { src:this.src }); }
    });
    const host = Object.assign(node(), { ownerDocument:{ documentElement:{lang}, createElement:node } });
    const ground = node(), listeners = new Set(), clips = [];
    ground.addEventListener = (_,fn) => listeners.add(fn);
    ground.removeEventListener = (_,fn) => listeners.delete(fn);
    const probe = { src:"actor.webp", onerror:() => {} };
    const actor = { wrap:node(), bodyHeight:72, radius:40, probes:new Map([[probe.src,probe]]) };
    const actors = new Map([["partner",actor]]);
    const stage = {
      element:node(), cam() {}, partnerActor:() => actor, partnerClip:id => clips.push(id),
      async enter(key,opts) { assert.equal(opts.species,GROVE_RIVAL); actors.set(key,{...actor,wrap:node(),probes:new Map(actor.probes)}); },
      contactPlane:() => ({ ground, actors, size:() => ({ w:375, groundY:338 }) })
    };
    let tick;
    const clock = createStageClock({},1,{ add(fn) { tick=fn; }, remove() { tick=null; } });
    const acts = createStoryActs({host,stage,clock,chapter:{stageId:"1-1",beats:before}});
    for (const key of [...shots,"NM_ST1_1_AFTER_06"]) {
      let announcements = 0;
      acts.open(key, () => announcements++);
      const id = STORY_ACTS[key];
      if (id === "pluck") {
        assert.ok(copy.NM_ST1_1_PLUCK.trim());
        for (let i=0;i<3;i++) tick({deltaMS:100});
        assert.equal(announcements,0);
        tick({deltaMS:100});
        assert.equal(announcements,1);
      }
      if (id === "cross") for (let i=0;i<6;i++) tick({deltaMS:100});
      clock.finish();
      assert.equal(announcements,id === "pluck" ? 1 : 0);
      assert.equal(ground.children.length,1);
      const [tag,ring] = ground.children[0].children;
      const slots = tag.children[1].children;
      const intact = id === "showTag" || id === "snare";
      assert.equal(slots.length,name.length);
      assert.deepEqual(slots.map(el => el.textContent ?? el.children[0]?.textContent ?? ""),
        name.map((letter,i) => i === middle && !intact ? "" : letter), lang+" "+id);
      assert.equal(ring?.children[1]?.textContent, intact || id === "offer" ? undefined : name[middle]);
      assert.equal(actor.wrap.dataset.mark,"grove");
      acts.close();
      assert.equal(ground.children.length,0);
      assert.equal(listeners.size,0);
      assert.equal(actor.wrap.dataset.mark,undefined);
      assert.equal(actor.wrap.style["--detail-position"],undefined);
      assert.equal(ground.dataset.detail,undefined);
    }
    assert.deepEqual(clips,["run","idle"]);
    assert.equal(actor.probes.size,1);
    acts.dispose();
    assert.deepEqual(probe,{src:"",onerror:null});
    for (const who of actors.values()) assert.equal(who.probes.size,0);
    clock.dispose();
  }
});

test("all 43 zone 1–2 actions animate a layer and settle identically on play, tap and reduced motion", () => {
  function play(key, mode) {
    let root, tick;
    const node = () => ({
      style: {}, dataset: {}, children: [], remove() {}, setAttribute() {},
      append(...items) { this.children.push(...items); },
      cloneNode() { return Object.assign(node(), { src: this.src }); }
    });
    const host = { ownerDocument: { createElement: node }, append(el) { root = el; } };
    const plate = { src: "test.webp", getBoundingClientRect: () => ({ height: 300 }) };
    const actor = { ...host, style: {} };
    const stage = { face() {}, xOf: () => .3,
      element: { querySelector: selector => selector.includes("data-actor") ? actor : plate } };
    const clock = createStageClock({}, 1, { add(fn) { tick = fn; }, remove() { tick = null; } });
    const acts = createStoryActs({ host, stage, clock, partnerSpecies: 21,
      chapter: { beats: [{ type: "line", key }] }, reduced: mode === "reduced" });
    acts.open(key);
    const snapshot = () => root.children.filter(img => img.dataset.layer && !img.hidden)
      .map(img => [img.dataset.layer, img.src, { ...img.style }]);
    const initial = snapshot();
    if (mode === "tap") {
      tick({ deltaMS: 80 });
      assert.equal(clock.finish(), true);
    }
    if (mode === "play") {
      for (let i = 0; i < 15 && tick; i++) tick({ deltaMS: 100 });
    }
    assert.equal(clock.busy, false, key);
    assert.equal(root.dataset.settled, "true", key);
    const final = snapshot();
    assert.ok(final.some(([, , style]) => style.opacity !== "0"), key);
    if (mode === "play") assert.notDeepEqual(initial, final, key);
    acts.dispose();
    clock.dispose();
    return final;
  }
  assert.equal(Object.keys(STORY_ACTS).length, 43);
  for (const [key, id] of Object.entries(STORY_ACTS)) {
    const { ms, layers } = STORY_ACT_FRAMES[id];
    assert.ok(ms >= 500 && ms <= 1400 && layers.length, key);
    assert.equal(new Set(layers.map(l => l.id)).size, layers.length, key);
    for (const { file, marks } of layers) {
      const bytes = readFileSync(file);
      assert.equal(bytes.toString("ascii", 12, 16), "VP8X", file);
      assert.ok(bytes[20] & 0x10, file);
      assert.ok(marks.every(([at], i) => at >= 0 && at <= 1 && (!i || at > marks[i-1][0])), key);
    }
    const end = play(key, "play");
    assert.deepEqual(play(key, "tap"), end, key);
    assert.deepEqual(play(key, "reduced"), end, key);
  }
  const omelets = new Set([
    "eb688e3a640165736dac8d7a04b2a814c5620eea348489280e98495df6a715b9",
    "5c512da4b9a7bb9a2ad5f938bc72ac38d9ded38f112751ee02edeefc37ba77a6"
  ]);
  for (const file of Object.values(STORY_VN_PROPS.egg.file)) {
    assert.ok(!omelets.has(createHash("sha256").update(readFileSync(file)).digest("hex")), file);
  }
});

test("story props and zone 1–2 narration resolve to registered, bounded WebPs on the relevant line", () => {
  const root = "assets/production/story/props/";
  const index = JSON.parse(readFileSync("assets/production/ART_PRODUCTION_INDEX.json", "utf8"));
  assert.equal(index.entries.length, index.summary.registeredRuntimeBundles);
  assert.equal(index.entries.filter(e => e.manifestPath === root + "manifest.json" && e.runtimeEligible).length, 1);
  const manifest = JSON.parse(readFileSync(root + "manifest.json", "utf8"));
  assert.equal(manifest.masterSha256Base64.length, manifest.files.length);
  for (const [i, entry] of manifest.files.entries()) {
    assert.match(manifest.sourceSha256[entry.source], /^[a-f0-9]{64}$/);
    assert.equal(Buffer.from(manifest.masterSha256Base64[i], "base64").length, 32);
  }
  const files = new Map(manifest.files.map(f => [root + f.file, f]));
  assert.equal(files.size, manifest.files.length);
  let total = 0;
  for (const [path, f] of files) {
    const bytes = readFileSync(path);
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP", path);
    const sha = createHash("sha256").update(bytes).digest("hex");
    assert.equal(f.sha256, sha, path);
    assert.ok(path.endsWith("-" + sha.slice(0, 16) + ".webp"), path);
    assert.equal(bytes.length, f.bytes);
    assert.ok(bytes.length <= 400000, path);
    total += bytes.length;
  }
  assert.ok(total < 8000000);
  assert.equal(Object.keys(STORY_VN_PROPS).length, 27);
  assert.equal(storyPropFile({id:"trophy", state:"cup"}, 19), "assets/production/ui/ui-icons-r1/trophy.webp");
  const states = Object.entries(STORY_VN_PROPS).filter(([id]) => id !== "trophy").flatMap(([id, p]) => p.states.map(state => {
    const file = storyPropFile({id, state}, 19);
    const info = files.get(file);
    assert.equal(info?.id, id + "." + state);
    assert.equal(info.size, 2 * p.size);
    assert.ok(info.bytes <= 40000);
    return file;
  }));
  assert.equal(new Set(states).size, 64);
  assert.equal(storyPropFile({ id: "tag", state: "moon" }, 18), null);
  assert.equal(storyPropFile({ id: "tag", from: "moon", to: "right" }), null);
  assert.equal(storyPropFile({ id: "tag", to: "moon" }, 19), STORY_VN_PROPS.tag.file.moon);
  assert.equal(storyPropFile({ id: "tag", state: "unpainted" }), null);
  assert.equal(campaignRivals(1,1).at(-1).speciesId, "species-" + GROVE_RIVAL);

  // Independent acceptance list from NARRATION, including the partial column.
  const rows = {
    "1-1": "BEFORE_06=showTag BEFORE_07=snare NM_ST1_SHADOW=pluck BEFORE_09=cross BEFORE_10=pursuit AFTER_06=offer",
    "1-2": "BEFORE_06=bite AFTER_05=bleach",
    "1-3": "BEFORE_07=pickup AFTER_05=pickup AFTER_08=bleach AFTER_11=check",
    "1-4": "BEFORE_05=trapped AFTER_05=canopy",
    "1-5": "BEFORE_06=bend BEFORE_09=volley AFTER_04=mud AFTER_05=carved",
    "1-6": "BEFORE_07=canopy BEFORE_08=carry ENTRANCE_07=coils DEFEAT_07=nest DEFEAT_15=reverse DEFEAT_20=low AFTER_07=low AFTER_10=signed",
    "2-1": "BEFORE_09=stand AFTER_05=roster AFTER_08=slide",
    "2-2": "BEFORE_07=pull AFTER_06=jam",
    "2-3": "BEFORE_09=arrow AFTER_05=benches",
    "2-4": "BEFORE_05=hang AFTER_05=catch",
    "2-5": "BEFORE_08=tentacles AFTER_08=block AFTER_09=knot AFTER_13=chairs",
    "2-6": "BEFORE_07=reef BEFORE_10=fly DEFEAT_08=searchSea AFTER_06=launch"
  };
  const boat = JSON.parse(readFileSync("assets/production/story/stills/events/manifest.json")).files.find(f => f.src.endsWith("/plainboat.webp"));
  assert.equal(createHash("sha256").update(readFileSync(boat.src)).digest("hex"), boat.sha256);
  files.set(boat.src,boat);
  const used = new Set(states);
  for (const [stageId, expected] of Object.entries(rows)) {
    const shown = [];
    for (const part of ["before", "entrance", "defeat", "after"]) {
      const beats = storyStageScene(stageId, part);
      if (!beats) continue;
      const warm = sceneFiles({ stageId, beats });
      assert.ok(!warm.includes(STORY_VN_PROPS.tag.file.moon));
      for (const beat of beats.flatMap(b => b.beats ?? [b])) {
        const key = beat.cue ?? beat.key;
        if (!STORY_ACTS[key]) continue;
        const paths = actFiles(key);
        assert.ok(paths.length, key);
        for (const p of paths) {
          assert.ok(files.has(p) && warm.includes(p), key + " " + p);
          used.add(p);
        }
        shown.push(key.replace(/^MV_/, "NM_") + "=" + STORY_ACTS[key]);
      }
    }
    const prefix = "NM_ST" + stageId.replace("-", "_") + "_";
    assert.deepEqual(shown, expected.split(" ").map(row => row.startsWith('NM_') ? row : prefix + row), stageId);
  }
  // The stage also warms contact props independently of illustrated acts.
  const poses = {
    phones: ["NM_CH01_06"], open: ["MV_CH01_19", "NM_ST4_6_DEFEAT_20", "MV_CH12_46"],
    lift: ["MV_CH01_40", "NM_CH01_41"], press: ["NM_CH02_35", "NM_CH19_78"],
    reach: ["MV_CH02_47", "NM_CH13_48"], longArm: ["MV_CH04_42"],
    cup: ["NM_CH02_49","MV_CH02_58","NM_CH02_60","NM_CH02_62","NM_CH02_63","NM_CH02_65","NM_CH02_66"],
    barrier: ["MV_CH03_25"], bracket: ["NM_CH04_54"],
    spread: ["MV_CH14_28"], fist: ["MV_ST6_6_DEFEAT_48"],
  };
  for (const [pose, keys] of Object.entries(poses)) {
    for (const key of keys) {
      assert.ok(PARTNER_CUES[key], key);
      const paths = contactFiles(key);
      const ids = paths.map(path => files.get(path)?.id);
      assert.equal(ids[0], "stage." + pose, key);
      if (!["longArm", "phones", "barrier", "bracket"].includes(pose)) assert.equal(ids[1], "stage.folds", key);
      if (pose === "fist") assert.ok(ids.includes("stage.spread"));
      assert.deepEqual(sceneFiles({ beats: [{ type: "line", key }] }), paths, key);
    }
  }
  assert.deepEqual(contactFiles("unrelated"), []);
  const directed = {
    NM_CH01_17: ["earth","groove"], NM_CH01_25: ["earth","groove","point"],
    NM_CH01_33: ["paper","ink","cord"], MV_CH01_37: ["cells","ink"],
    MV_CH01_40: ["lift","folds","desk"], NM_CH01_45: ["paper","ink","scribe"],
    MV_CH01_46: ["paper","ink","scribe"], MV_CH01_51: ["slot","ink"],
    NM_ST1_6_AFTER_10: ["board","groove","point","dab"],
    NM_CH02_33: ["ink"], NM_CH02_35: ["press","folds","paper","ink","knee"],
    NM_CH02_37: ["paper","ink","point","spark"], MV_CH03_38: ["pier","rope"],
    NM_ST2_6_DEFEAT_10: ["point"], MV_CH04_28: ["pier","wave","hull"],
    NM_CH04_37: ["patch"], MV_CH04_42: ["longArm","window","pier"],
  };
  for (const [key, ids] of Object.entries(directed)) {
    const expected = ids.map(id => "stage." + id);
    if (["MV_CH01_51", "NM_CH02_33"].includes(key)) expected.push("tag.blank");
    assert.deepEqual(contactFiles(key).map(path => files.get(path)?.id), expected, key);
  }
  for (const key of Object.keys(PARTNER_CUES)) {
    const warm = sceneFiles({ beats: [{ type: "line", key }] });
    for (const path of contactFiles(key)) {
      assert.ok(files.has(path) && warm.includes(path), key);
      used.add(path);
    }
  }
  const css = readFileSync("src/championship/app/ui/storyVnFx.css", "utf8");
  for (const id of ["stage.shade", "stage.light"]) {
    const path = root + manifest.files.find(f => f.id === id).file;
    assert.ok(css.includes(path));
    used.add(path);
  }
  // Retain the old swatch as provenance, never as a stretched runtime cuff.
  const swatch = root + "stage.sleeve-9a3faccd7e6306f0.webp";
  assert.ok(!used.has(swatch));
  files.delete(swatch);
  const source = readFileSync("src/championship/presentation/story/storyVnPartner.js", "utf8");
  assert.doesNotMatch(source, /<svg\b|bezierCurveTo|stageArt\.sleeve|page\.style\.background/iu);
  // Retired close-ups stay in the source receipt. Their unique layers must never play.
  for (const id of ["boat", "nap", "teeth", "loaf", "returnShoe", "boot", "tendril", "lace", "laceHook", "strand", "sock", "slipper"]) {
    const path = root + manifest.files.find(f => f.id === id).file;
    assert.ok(!used.has(path), path);
    assert.ok(files.delete(path), path);
  }
  for (const key of ["subaru", "victor"]) used.add(cast[key].portrait.src);
  const truss = root + manifest.files.find(f => f.id === "stage.truss").file;
  assert.ok(readFileSync("src/championship/presentation/story/storyVnStage.js", "utf8").includes(truss));
  used.add(truss);
  for (const [id, module] of [["stage.second", "storyVnObjects"], ["stage.shield", "storyVnStage"]]) {
    const file = manifest.files.find(entry => entry.id === id).file;
    assert.ok(readFileSync("src/championship/presentation/story/" + module + ".js", "utf8").includes(file));
    used.add(root + file);
  }
  assert.deepEqual(used, new Set(files.keys()));
  assert.deepEqual(sceneFiles({beats: storyStageScene("1-2","before")}), [...actFiles("MV_ST1_2_BEFORE_06"), STORY_VN_PROPS.tag.file.mark]);
});

test("the player's body stays on stage for all 23 contacts and is never a layer in an event", () => {
  const keys = Object.keys(PARTNER_CUES);
  assert.equal(keys.filter(key => /^(?:NM|MV)_(CH0[1-4]|ST[12]_)/.test(key)).length, 171);
  assert.deepEqual(keys.filter(isPartnerContact), [
    "NM_CH01_45",
    "MV_ST1_3_AFTER_11",
    "NM_ST1_6_AFTER_10",
    "MV_CH02_25",
    "NM_CH02_37",
    "MV_CH02_47",
    "NM_CH02_62",
    "MV_CH04_28",
    "NM_CH07_65",
    "NM_ST4_6_DEFEAT_20",
    "MV_CH12_40",
    "MV_CH12_46",
    "NM_CH12_68",
    "NM_CH13_48",
    "MV_CH14_10",
    "NM_CH14_23",
    "MV_CH14_28",
    "MV_CH14_31",
    "MV_CH14_59",
    "MV_ST6_3_AFTER_16",
    "MV_ST6_6_DEFEAT_48",
    "NM_CH19_75",
    "NM_CH19_78"
  ]);
  for (const key of Object.keys(STORY_ACTS)) {
    assert.ok(PARTNER_CUES[key], key);
    for (const path of actFiles(key)) {
      assert.doesNotMatch(path, /\/(study|glance|duck|stamp|print|show)-/);
    }
  }
  for (const module of ["Acts", "Stage", "Busts", "Camera", "Field", "Stills", "Lunch", "Partner", "Gesture"]) {
    const source = readFileSync("src/championship/presentation/story/storyVn" + module + ".js", "utf8");
    assert.doesNotMatch(source, /juicyPortrait|databaseHeroPortrait|newArtPortrait|seatPartner|takePartner|PARTNER_TAG_FRAME|poseLayer/);
  }
});

test("story hand and reaction signs occupy distinct pixel cells within the zone art budget", () => {
  const index = JSON.parse(readFileSync("assets/production/ART_PRODUCTION_INDEX.json", "utf8"));
  const strip = index.entries.find(entry => entry.assetId === "art:story:reactions:v1");
  assert.ok(strip.runtimeEligible && !strip.shippingReady && !strip.humanApproved);
  const manifest = readFileSync(strip.manifestPath);
  const metadata = JSON.parse(manifest);
  assert.equal(metadata.files[0].sha256, strip.sha256);
  assert.equal(metadata.assetId, strip.assetId);
  const data = readFileSync(strip.path);
  assert.equal(createHash("sha256").update(data).digest("hex"), strip.sha256);
  assert.equal(data.length, strip.bytes);
  assert.equal(data.readUInt32BE(16), 200);
  assert.equal(data.readUInt32BE(20), 20);
  const props = "assets/production/story/props";
  // The previous zones and the 22 Dec batch each have their own 9 MB cap.
  const receipt = JSON.parse(readFileSync(join(props, "manifest.json")));
  const staging = new Set(receipt.files.filter(f => [33,34].includes(f.source)).map(f => f.file));
  assert.equal(staging.size, 13);
  const events = JSON.parse(readFileSync("assets/production/story/stills/events/manifest.json"));
  const places = JSON.parse(readFileSync("assets/production/story/vn-backgrounds-v3/manifest.json"));
  const newImages = events.files.filter(entry => entry.source?.startsWith("20261222-story-2-6/"));
  assert.equal(newImages.length, 6);
  newImages.push(places.assets.find(p => p.id === "shoal").still);
  let batchBytes = [...staging].reduce((sum,file) => sum + readFileSync(join(props,file)).length,0);
  for (const entry of newImages) {
    const data = readFileSync(entry.src ?? entry.path);
    assert.equal(data.length, entry.bytes);
    assert.ok(data.length <= 400000);
    assert.equal(createHash("sha256").update(data).digest("hex"),entry.sha256);
    batchBytes += data.length;
  }
  assert.ok(batchBytes <= 9000000, batchBytes);
  const bytes = readdirSync(props).filter(file => !staging.has(file)).reduce((sum, file) => sum + readFileSync(join(props, file)).length, data.length + manifest.length);
  assert.ok(bytes <= 9000000, bytes);
  const icons = ["alert","question","sweat","heart","note","pause","anger","point","grip","wave"];
  assert.deepEqual(metadata.files[0].frames, icons);
  for (const [i, id] of icons.entries()) {
    const node = pixelSign({ style:{}, dataset:{} }, id, 40);
    assert.ok(node.style.background.includes(strip.path));
    assert.ok(node.style.background.includes(" " + (-40*i) + "px 0 / 400px 40px"));
    assert.equal(node.style.imageRendering, "pixelated");
  }
});

test("story prop placement uses the facing edge and foot pivot of the idle crop", () => {
  const actor = { metrics:{ height:12, density:2 }, motion:{
    sequences:new Map([[0, [{ox:-6,oy:-20,w:14,h:20}]]])
  }};
  const pose = {height:96,radius:39};
  assert.equal(bodyAnchors(actor,pose).front,24);
  actor.motion.facesRight=true;
  const anchors=bodyAnchors(actor,pose);
  assert.equal(anchors.front,32);
  assert.equal(anchors.head,80);
  assert.ok(anchors.mouth > 0 && anchors.mouth < anchors.head);
  assert.equal(bodyAnchors({},pose).front,39);
});

test("the neighbor marks a tag before the spiral takes its name, and only that tag has teeth marks", () => {
  const flat = beats => beats.flatMap(b => b.beats ?? [b]);
  const first = flat(STORY_VN_CHAPTERS["chapter1-first-rift"].beats);
  const arrival = first.findIndex(b => b.type === "enter" && b.who === "neighborA");
  assert.ok(arrival >= 0 && arrival < first.findIndex(b => b.speaker === "neighborA"));
  const taps = first.findIndex(b => b.key === "NM_CH01_TAPS");
  assert.ok(taps >= 0);
  assert.deepEqual(first.slice(taps + 1, taps + 3).map(b => [b.type, b.from]),
    [["knock", "partner"], ["knock", "player"]]);
  assert.ok(STORY_STAGES["1-1"].before.some(b => b.key === "NM_ST1_SHADOW"));
  const blank = STORY_VN_PROPS.tag.file.blank, marked = STORY_VN_PROPS.tag.file.mark;
  for (const key of ["MV_CH01_51", "NM_CH01_52", "MV_CH01_55", "NM_ST1_1_AFTER_06"]) {
    const files = sceneFiles({ beats: [{ type: "line", key }] });
    assert.ok(files.includes(blank) && !files.includes(marked), key);
    assert.ok(!files.some(path => /\/(grip|bitten|lift)-/.test(path)), key);
  }
  const marks = flat(STORY_STAGES["1-2"].before).filter(b => ["line", "mime"].includes(b.type)).map(b => b.key ?? b.cue);
  assert.deepEqual(marks, ["NM_ST1_2_BEFORE_07", "MV_ST1_2_BEFORE_06", "NM_ST1_2_BEFORE_08", "MV_ST1_2_BEFORE_09"]);
  assert.deepEqual(contactFiles(marks.at(-1)), [marked]);
  assert.deepEqual(contactFiles("NM_ST1_3_AFTER_10"), [marked]);
  assert.equal(STORY_ACTS[marks[1]], "bite");
  assert.equal(STORY_ACTS[STORY_STAGES["1-2"].after.find(b => b.type === "mime").cue], "bleach");
  assert.equal(STORY_ACTS.NM_ST1_3_BEFORE_07, "pickup");
});

test("the tamer answers, the dragon is freed, the sixth name returns and both pen choices rejoin before signing", () => {
  const final = STORY_STAGES["6-6"];
  const rescue = [...final.boss.defeat, ...final.after];
  const order = (beats, expected) => {
    let at = -1;
    for (const check of expected) {
      const next = beats.findIndex(check);
      assert.ok(next > at, String(check));
      at = next;
    }
  };
  order(rescue, [
    b => b.type === "knock" && b.from === "partner",
    b => b.type === "knock" && b.from === "player",
    b => b.key === "NM_ST6_GIVE",
    b => b.type === "nameBack",
    b => b.type === "still" && b.id === "release",
    b => b.type === "still" && b.id === "bow",
    b => b.key === "NM_ST6_FREE",
    b => b.roster === 6,
    b => b.key === "NM_ST6_SIX",
  ]);
  const ending = STORY_VN_CHAPTERS["vn3-c6"].beats;
  order(ending, [
    b => b.key === "NM_C19",
    b => b.label === "join19",
    b => b.key === "NM_CH19_BOTH",
    b => b.id === "pen" && b.do === "hand" && b.to === "partner",
    b => b.type === "form",
    b => b.key === "NM_CH19_78",
    b => b.key === "NM_CH19_97",
  ]);
});

test("a silent beat stays until the partner's close-up has played out", async () => {
  const { partnerCueMs, DETAIL_SHOT_MS } = await import("../src/championship/presentation/story/storyVnPartner.js");
  // The two beats the review named: a contact close-up runs DETAIL_SHOT_MS, longer than the old fixed 1.2 s.
  for (const key of ["MV_CH14_31", "MV_CH01_46"]) assert.equal(partnerCueMs(key), DETAIL_SHOT_MS);
  assert.ok(DETAIL_SHOT_MS > 1200);
  const director = readFileSync(new URL("../src/championship/presentation/story/storyVnDirector.js", import.meta.url), "utf8");
  assert.match(director, /case "mime": \{[\s\S]*?await pause\(Math\.max\(1200, acts\?\.msOf\?\.\(key\) \?\? 0\)\);/);
  const acts = readFileSync(new URL("../src/championship/presentation/story/storyVnActs.js", import.meta.url), "utf8");
  assert.match(acts, /msOf: key => reduced \? 0 : Math\.max\(STORY_ACT_FRAMES\[STORY_ACTS\[key\]\]\?\.ms \?\? 0, partnerCueMs\(key\)\)/);
});

test("a close-up returns to the ensemble before another actor speaks or acts", () => {
  const actors = { subaru: "subaruMon", rival: "rivalMon", host: "hostMon", hush: "hushMon",
    victor: "victorMon", registrar: "registrarMon", abyss: "abyssMon" };
  function scan(scene, beats = []) {
    let subject;
    const unpack = b => b.type === "together" ? b.beats.flatMap(unpack) : [b];
    for (const b of beats.flatMap(unpack)) {
      if (b.type === "bg" || (b.type === "cam" && b.to !== "shake")) subject = b.to === "close" ? b.who : null;
      if (!subject) continue;
      // 5-2 is a voice over the phone. Stay with the partner looking for the speaker.
      if (b.key === "NM_ST5_2_AFTER_05" && b.voice === "phone" && b.speaker === "aichan") continue;
      const who = b.type === "line" ? actors[b.speaker] ?? b.speaker : b.who ?? b.by;
      if (["line", "act", "move", "hop", "strike", "enter"].includes(b.type) && !["narrator", "player"].includes(who))
        assert.equal(who, subject, scene + " " + (b.key ?? b.action ?? b.type));
    }
  }
  for (const [id, stage] of Object.entries(STORY_STAGES))
    for (const part of ["before", "entrance", "defeat", "after"]) scan(id + part, stage[part] ?? stage.boss?.[part]);
  for (const [id, chapter] of Object.entries(STORY_VN_CHAPTERS)) scan(id, chapter.beats);
});

test("C13 held objects clear both portrait face squares and dialogue", () => {
  for (const [width, height] of [[375,812],[844,390]]) {
    const bounds = { left: 0, right: width, top: 0, bottom: height*.78 };
    const faces = [.25,.75].map(x => ({ x:x*width, y:height*.56, r:54 }));
    for (const {x,y} of faces) for (const r of [15,25,35]) {
      const [a,b] = clearStoryFaces(x,y,r,bounds,faces);
      assert.ok(b+r <= bounds.bottom);
      for (const f of faces) assert.ok(Math.abs(a-f.x) >= r+f.r || Math.abs(b-f.y) >= r+f.r);
    }
  }
});

test("zones 3–6 have a real file for every prop beat, including grouped handoffs", () => {
  for (const [id,stage] of Object.entries(STORY_STAGES)) {
    if (!/^[3-6]-/.test(id)) continue;
    for (const beats of [stage.before,stage.after,stage.boss?.entrance,stage.boss?.defeat]) {
      for (const b of (beats ?? []).flatMap(beat => beat.beats ?? [beat])) {
        if (b.type !== "prop") continue;
        const path = storyPropFile(b,0,id);
        assert.ok(path && readFileSync(path).length, id + " " + JSON.stringify(b));
      }
    }
  }
});

// Keep story facts in the script and test staging in reading order.
function stagingSteps(id, ...parts) {
  const steps = parts.length ? parts.flatMap(part => storyStageScene(id, part)) : STORY_VN_CHAPTERS[id].beats;
  return steps.flatMap(b => b.type === "together" ? b.beats : [b]);
}
function ordered(steps, ...patterns) {
  let cursor = -1;
  for (const pattern of patterns) {
    const index = steps.findIndex((step,i) => i > cursor && Object.entries(pattern).every(([k,v]) => step[k] === v));
    assert.ok(index > cursor, "missing after step " + cursor + " " + JSON.stringify(pattern));
    cursor = index;
  }
}

test("C1–3 the desert rig holds both actors until the hawk lowers Victor", () => {
  const rig = stagingSteps("5-6","before","entrance");
  ordered(rig, { who:"victor", rig:true }, { who:"victorMon", lift:.36 }, { key:"NM_ST5_6_BEFORE_10" },
    { who:"hawk", type:"enter" }, { who:"hawk", type:"move", lift:.23 });
  ordered(stagingSteps("5-6","after"), { who:"hawk", type:"enter" }, { who:"hawk", action:"reach" },
    { who:"victor", type:"move", lift:0 }, { key:"NM_ST5_LOWER" });
  for (const wide of [true,false]) assert.match(eventFrame("crown",wide).base,/sand-(wide|portrait)\.webp$/);
});

test("C4–7 ferry tickets, deflected tag, supported stool and gap in the row", () => {
  const ferry = stagingSteps("6-4","before");
  assert.equal(ferry.filter(b => b.state === "ferry" && b.do === "toss").length,2);
  ordered(ferry, { type:"enter", who:"resident" }, { state:"ferry",do:"toss" }, { state:"ferry",do:"hold" });
  ordered(stagingSteps("6-4","after"), { state:"ferry",do:"take" }, { state:"ferry",to:"resident" });
  assert.equal(storyPropFile({ id:"ticket" }),STORY_VN_PROPS.ticket.file.stub);
  ordered(stagingSteps("6-5","before"), { type:"enter",who:"sea" }, { id:"tag",to:"air" },
    { who:"sea",action:"down" }, { who:"subaruMon",action:"guard" }, { id:"tag",to:"shield" }, { id:"tag",to:"far" });
  ordered(stagingSteps("6-5","after"), { id:"stool",keep:true }, { who:"emperor",action:"nod" },
    { who:"emperor",action:"reach" }, { id:"stool",keep:true,to:"level" }, { key:"NM_ST6_5_AFTER_11" });
  ordered(stagingSteps("6-3","before"), { type:"enter",who:"abyssMon" }, { id:"rail",keep:true }, { speaker:"abyss" });
});

test("C8–10 snow, runaway combos, a severed lace and an interrupted guard", () => {
  ordered(stagingSteps("vn2-c1"), { type:"bg",view:"snow" }, { key:"NM_CH08_10" });
  const opening = stagingSteps("4-6","before");
  ordered(opening, { type:"enter",who:"subaruMon" }, { who:"subaruMon",action:"attack" },
    { who:"subaru",x:.63 }, { who:"subaru",x:.46 }, { key:"NM_ST4_6_BEFORE_09" });
  const defeat = stagingSteps("4-6","defeat");
  ordered(defeat, { type:"cam",to:"close" }, { type:"cam",to:"wide" }, { id:"sweet",to:"subaru" },
    { key:"NM_ST4_6_DEFEAT_26" }, { action:"guard",holdAt:.48 }, { key:"NM_ST4_6_DEFEAT_29" },
    { type:"nameBack",who:"subaruMon" });
  ordered(stagingSteps("vn2-c3"), { who:"subaruMon",action:"attack" }, { action:"guard",holdAt:.65 },
    { who:"subaruMon",action:"attack" }, { id:"shoe",state:"tied" }, { id:"shoe",state:"cut" });
});

test("C11–12 one newly lit slot per zone and no patch on unrelated boats", () => {
  for (let zone=1;zone<=6;zone++) {
    const slots = stagingSteps(zone+"-6","defeat","after").filter(b=>b.roster);
    assert.deepEqual(slots.map(b=>[b.by,b.roster]), [["aichan",zone]]);
  }
  assert.ok(JSON.stringify(STORY_ACT_FRAMES).includes("plainboat.webp"));
  assert.ok(!JSON.stringify(STORY_ACT_FRAMES).includes("boat-677fda4"));
});

test("C14–16 snow-platform stain, matching paws and the bridge reunion", () => {
  ordered(stagingSteps("vn2-c4"),{id:"icestation"},{id:"cloth",stain:true});
  for (const wide of [true,false]) {
    assert.match(eventFrame("ming",wide,"cat").base,/paws-(wide|portrait)\.webp$/);
    assert.doesNotMatch(eventFrame("ming",wide,"catgirl").base,/paws-/);
  }
  ordered(stagingSteps("vn3-c5"),{id:"stonegate"},{who:"sea",lift:-.12},{who:"sea",lift:0},
    {key:"NM_CH18_46"},{type:"move",who:"subaruMon"},{type:"light",to:"night"});
});

test("C17–19 four archive shots, two signatures and one travelling resident", () => {
  assert.deepEqual(["NM_CH16_15_F2_01","NM_CH16_15_F2_02","NM_CH16_15_F3_06","NM_CH16_28"].map(archiveFrame),
    ["pair","hands","file","stool"]);
  ordered(stagingSteps("vn3-c1"),{id:"cloth",to:"step"},{id:"cloth",to:"beside"},
    {id:"cloth",to:"player"},{id:"cloth",to:"partner"},{who:"partner",action:"jump"},{id:"cloth",to:"taut"});
  const spots = stagingSteps("vn3-c4").find(b=>b.type==="explore").spots.filter(s=>s.kind==="npc");
  assert.deepEqual(spots.map(s=>s.who),["resident","resident"]);
  assert.ok(spots[0].untilDone && spots[1].follow === spots[0].id);
  assert.deepEqual(spots[1].after,[spots[0].id]);
  assert.ok(spots[1].finishAt[0]>spots[1].at[0]);
});
test("zones 3–6 put every prop beat somewhere: a painted prop has the plate's own mark, and only a shown prop is hidden", () => {
  const flat = beats => (beats ?? []).flatMap(b => b.type === "together" ? flat(b.beats) : [b]);
  for (const [id,stage] of Object.entries(STORY_STAGES)) {
    if (!/^[3-6]-/.test(id)) continue;
    for (const [part,beats] of Object.entries({before:stage.before, after:stage.after, entrance:stage.boss?.entrance, defeat:stage.boss?.defeat})) {
      const actors = new Set(), shown = new Set();
      let plate = null;
      for (const b of flat(beats)) {
        if (b.type === "bg") { plate = b.id; if (!b.keep) actors.clear(); shown.clear(); }
        if (b.type === "enter") actors.add(b.who);
        if (b.type === "exit") actors.delete(b.who);
        if (b.type !== "prop") continue;
        const steadied = b.id === "stool" && b.keep && actors.has("emperor") && actors.has("aichan");
        const marks = !steadied && storyVnBackground(plate)?.props?.[b.id]?.marks || PROP_MARKS;
        for (const key of [b.from,b.to]) assert.ok(marks[key] || actors.has(key), `${id} ${part}: ${b.id} has no place "${key}" on ${plate}`);
        if (b.do === "hide") assert.ok(shown.has(b.id+b.from), `${id} ${part}: ${b.id} is hidden before it is shown`);
        shown.delete(b.id+b.from);
        if (b.do !== "hide") shown.add(b.id+b.to);
      }
    }
  }
});
/** A stage on hand-driven time, in a window the test can resize. */
function windowedStage(size) {
  const doc = { createElement: () => Object.defineProperties(Object.assign(new EventTarget(), {
    ownerDocument:doc, dataset:{}, children:[], attributes:{}, classList:{add() {},remove() {},toggle() {}},
    style:{setProperty(name,value) { this[name] = value; },removeProperty() {}},
    setAttribute(name,value) { this.attributes[name] = value; }, removeAttribute(name) { delete this.attributes[name]; },
    remove() {}, querySelectorAll:()=>[], append(...children) { this.children.push(...children); },
    replaceChildren(...children) { this.children = children; }
  }), { clientWidth:{get:() => size.w}, clientHeight:{get:() => size.h} }) };
  let tick, resized;
  const before = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class { constructor(run) { resized ??= run; } observe() {} disconnect() {} };
  const timeline = createStageClock(doc,1,{add(fn){tick=fn;},remove(){tick=null;}});
  const host = doc.createElement(), stage = createStoryVnStage({host, timeline, loadMotion:async () => null});
  globalThis.ResizeObserver = before;
  return { host, stage, tick: ms => tick({deltaMS:ms}), resize(w,h) { Object.assign(size,{w,h}); resized(); } };
}
test("a struck or held actor stands still: its clip waits until it is let go", async () => {
  const { stage, tick } = windowedStage({w:375,h:640});
  await stage.enter("partner",{species:9,instant:true});
  const actor = stage.contactPlane().actors.get("partner"), cell = {currentTime:0};
  Object.assign(actor,{cells:[cell],time:0,frame:-1});
  actor.frozen = true;
  for (let i=0;i<5;i++) tick(17);
  assert.equal(cell.currentTime,0);
  actor.frozen = false;
  tick(17);
  assert.ok(cell.currentTime > 0);
  stage.dispose();
});
test("a figure hung from the truss, and the truss, follow the ground when the phone turns", async () => {
  const { stage, resize } = windowedStage({w:375,h:640});
  resize(375,640);
  await stage.enter("victor",{spec:{portrait:"x"},lift:.37,rig:true,instant:true});
  const actor = stage.contactPlane().actors.get("victor");
  const drawn = () => [parseFloat(actor.wrap.style.translate.split(" ")[1]), parseFloat(actor.rig.style["--rig-height"])];
  const upright = drawn();
  resize(844,300);
  const [lift,truss] = drawn();
  assert.equal(lift, Math.round(-300*.9*.37));
  assert.ok(truss < upright[1], "the truss comes down with it");
  resize(375,640);
  assert.deepEqual(drawn(),upright);
  await stage.move("victor",.74,{lift:0,instant:true});
  assert.deepEqual(drawn(),[0,upright[1]], "lifted down, he leaves the truss where it hangs");
  stage.dispose();
});
test("while the player walks, the scene's controls can be read; on the stage it stays silent", () => {
  const { host, stage } = windowedStage({w:375,h:640});
  const scene = host.children[0];
  assert.equal(stage.fieldHost(),scene);
  assert.equal(scene.attributes["aria-hidden"],"true");
  stage.walking(true); assert.equal(scene.attributes["aria-hidden"],undefined);
  stage.walking(false); assert.equal(scene.attributes["aria-hidden"],"true");
  stage.dispose();
});

test("Batch 2: creature HD expression portraits, continuous stage visibility, partner cutin, CG ratio, and speaker voice cues", async () => {
  const { stage } = windowedStage({w:390,h:844});
  await stage.enter("neighborA",{species:18,instant:true});
  stage.setBust("right", { species: 18 }, { key: "neighborA", speaker: "neighborA", mood: "happy", instant: true });
  assert.equal(stage.bustKey("right"), "species-18:neighborA");
  const actor = stage.contactPlane().actors.get("neighborA");
  assert.equal(actor.wrap.dataset.covered, "false", "standing stage actors stay visible while their bust speaks");

  // Speaker-grouped dialogue voice cue runs cleanly on mocked WebAudio and stops silently when output is absent.
  const started = [];
  const mockOut = () => ({
    destination: {},
    context: {
      currentTime: 0,
      createOscillator: () => ({
        type: "", frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}, start() { started.push("osc"); }, stop() {}
      }),
      createGain: () => ({
        gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} },
        connect() {}
      })
    }
  });
  const sound = createStorySound({ music: null, doc: { hidden: false }, cue: () => {}, output: mockOut });
  sound.voice("aichan", "happy");
  sound.voice("lord", "calm");
  sound.voice("narrator", "calm");
  assert.equal(started.length, 2, "narrator stays silent while speakers emit subtle voice cues");
  sound.dispose();

  // Partner cut-ins are no longer silently dropped by the director.
  const pictured = [];
  const noop = () => {};
  const fakeStage = new Proxy({
    has: () => true,
    picture: (beat, sp) => { pictured.push([beat.who, sp]); return true; },
    pictureReady: () => true
  }, { get: (o, k) => o[k] ?? noop });
  const fakeTheater = new Proxy({ say: () => {}, log: () => [], element: { dataset: {} } }, { get: (o, k) => o[k] ?? noop });
  const dir = createStoryVnDirector({ doc: {}, host: {}, createStage: () => fakeStage, createTheater: () => fakeTheater });
  const res = await dir.playScene({ beats: [{ type: "cutin", who: "partner", mood: "angry", text: "！" }, { type: "end" }] }, { partner: "阿噗", partnerSpecies: 8 });
  assert.equal(res.outcome, "completed");
  assert.deepEqual(pictured, [["partner", 8]]);

  // Portrait CG stills use natural 9:16 (56.25cqh) framing instead of 49cqh squash, and staged transitions are restored.
  const fxCss = readFileSync("src/championship/app/ui/storyVnFx.css", "utf8");
  const lunchCss = readFileSync("src/championship/app/ui/storyVnLunch.css", "utf8");
  assert.doesNotMatch(fxCss, /\.cm-vn\[data-staged\]\s+\.cm-vn-scene__plate\s*\{\s*transition:\s*none/);
  assert.doesNotMatch(fxCss, /\.cm-vn\[data-staged\]\s+\.cm-vn-actor\[data-covered="true"\]\s*\{\s*visibility:\s*hidden/);
  assert.match(lunchCss, /width:\s*max\(100%,\s*56\.25cqh\)/);
  stage.dispose();
});

test("the player's partner shows its drawn face where its species has one, else the moving figure (Owner 2026-12-24)", async () => {
  const { stage, host } = windowedStage({w:390,h:844});
  const figure = host.children.find(node => node.dataset?.side === "right");
  const kind = async species => {
    await stage.enter("partner",{species,instant:true});
    stage.setBust("right", { species }, { key: "partner", speaker: "partner", mood: "happy", instant: true });
    return figure.dataset.kind;
  };
  assert.equal(await kind(50), "portrait");
  assert.equal(await kind(9), "motion");
  stage.dispose();
});

test("the partner and a story character of its species both stay in the picture, and a missing drawing falls back to the moving figure", async () => {
  const { stage, host } = windowedStage({w:390,h:844});
  const [left, right] = ["left","right"].map(side => host.children.find(node => node.dataset?.side === side));
  const picture = figure => figure.children[0].children[0];
  await stage.enter("partner",{species:18,instant:true}); await stage.enter("neighborA",{species:18,instant:true});
  const say = (side, key) => stage.setBust(side, { species: 18 }, { key, speaker: key, mood: "happy", instant: true });
  say("left","partner"); say("right","neighborA"); say("left","partner");
  assert.deepEqual([left.hidden, right.hidden], [false, false]);
  assert.notEqual(picture(left), picture(right), "one element cannot stand on both sides");
  picture(left).onerror();
  assert.deepEqual([left.hidden, left.dataset.kind], [false, "motion"]);
  assert.equal(right.dataset.kind, "portrait");
  stage.dispose();
});

test("Batch 3: Void Lord entrance continuity, Saku rescue tone, and Data Arena boss story wiring", async () => {
  const [{ STORY_STAGES }, { STORY_VN_COPY }, { STORY_STAGE_COPY }] = await Promise.all([
    import("../src/championship/data/storyStages.js"),
    import("../src/championship/text/storyVnText.js"),
    import("../src/championship/text/storyStageText.js")
  ]);
  const arenaSource = readFileSync("src/championship/app/dataArenaScreen.js", "utf8");
  const arenaCss = readFileSync("src/championship/app/dataArena.css", "utf8");
  // Data Arena wires all 6 zone boss fields -> STORY_STAGES boss nameKey / phase / rest callouts.
  for (let z = 1; z <= 6; z++) {
    const field = `field_zb0${z}_01`;
    const stageId = `${z}-6`;
    assert.ok(arenaSource.includes(field) && arenaSource.includes(`'${stageId}'`), `dataArenaScreen maps ${field} -> ${stageId}`);
    const boss = STORY_STAGES[stageId]?.boss;
    assert.ok(boss?.nameKey && boss?.phase?.key && boss?.rest?.key, `${stageId} defines nameKey/phase/rest`);
    for (const loc of ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]) {
      assert.ok(STORY_STAGE_COPY[loc]?.[boss.nameKey], `${loc} ${boss.nameKey}`);
      assert.ok(STORY_STAGE_COPY[loc]?.[boss.phase.key], `${loc} ${boss.phase.key}`);
      assert.ok(STORY_STAGE_COPY[loc]?.[boss.rest.key], `${loc} ${boss.rest.key}`);
    }
  }
  assert.ok(arenaSource.includes("event.beat === 'PHASE'") && arenaSource.includes("bossStory?.phase"), "PHASE beat triggers boss story callout");
  assert.ok(arenaSource.includes("event.beat === 'REST'") && arenaSource.includes("bossStory?.rest"), "REST/KNEEL beat triggers boss story callout");
  assert.ok(arenaCss.includes('.da-banner[data-story="1"]'), "dataArena.css styles story boss banner safely for mobile");

  // Ch 2 Void Lord entrance: Hush introduces rumor title, Lord speaks '晚安', Ai-chan reacts with static/shiver (no Ch 16 spoiler).
  const zhVn = STORY_VN_COPY["zh-Hant"];
  assert.ok(zhVn.NM_CH02_07.includes("螺旋虛空領主"), "Hush introduces rumored title in NM_CH02_07");
  assert.ok(zhVn.NM_ST1_PAW.includes("晚安"), "Lord speaks 晚安 in Ch 2 so Ch 9 callback holds");
  assert.ok(zhVn.NM_CH02_16.includes("{tamer}") && !zhVn.NM_CH02_16.includes("螺旋虛空領主"), "Ai-chan reacts to static/shiver without omniscient title drop");

  // 6-6 rescue persona unified with weary compassionate Saku/Lord (no cliché villain threats).
  const zhStage = STORY_STAGE_COPY["zh-Hant"];
  assert.notEqual(zhStage.RESCUE_LOCK, "你殺不了我。");
  assert.notEqual(zhStage.RESCUE_NAME, "再打，我就拿走你的名字。");
});

test("a boss story replay is two scenes, split at the win, so the name fades and returns where it does in play", () => {
  const main = readFileSync("src/championship/app/main.js", "utf8");
  assert.match(main, /playZoneScenes\(stageId, title, \['before', 'entrance'\], cast, \{ musicGoesOn: true \}\)/);
  assert.match(main, /playZoneScenes\(stageId, title, \['defeat', 'after'\], cast\)/);
  assert.match(main, /afterIndex: parts\.indexOf\('after'\) > 0 \? parts\.slice\(0, parts\.indexOf\('after'\)\)/);
  const css = readFileSync("src/championship/app/dataArena.css", "utf8");
  assert.match(css, /@keyframes da-banner-story \{ from \{ transform: translateX\(-50%\)/);
});
