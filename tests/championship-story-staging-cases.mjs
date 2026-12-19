import test from "node:test";
import assert from "node:assert/strict";
import { STAGE_ACTIONS, STAGE_MUSIC, validateStageBeats, nameFadeLevel } from "../src/championship/data/storyVnStageLanguage.js";
import { STORY_VN_PROOF_SCENE as proof } from "./fixtures/story-vn-proof-scene.mjs";
import { STORY_VN_CHAPTERS, STORY_VN_CAST as cast, STORY_VN_SPEAKERS as speakers, STORY_VN_MOODS as moods } from "../src/championship/data/storyVnCampaign.js";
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
