import test from "node:test";
import assert from "node:assert/strict";
import { STAGE_ACTIONS, STAGE_MUSIC, validateStageBeats, nameFadeLevel } from "../src/championship/data/storyVnStageLanguage.js";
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
import { createStoryVnDirector } from "../src/championship/presentation/story/storyVnDirector.js";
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
  const doc=new EventTarget(), pending=new Map(); let serial=0;
  doc.defaultView={requestAnimationFrame:fn=>{pending.set(++serial,fn);return serial;},cancelAnimationFrame:id=>pending.delete(id)};
  const c=createStageClock(doc,.25);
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
    assert.equal(/小早|小晚|六無名/.test(readFileSync(file, "utf8")), false, file);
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
