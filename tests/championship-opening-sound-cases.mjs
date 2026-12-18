import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {OPENING_CARD_SOUNDS,OPENING_PAGE_SOUNDS,createOpeningSound} from '../src/championship/app/openingSound.js';
import {OPENING_STORY_BEATS} from '../src/championship/app/openingStoryScript.js';
import {OPENING_TAP_MS} from '../src/championship/app/openingStoryScenes.js';
import {GAME_SFX_SAMPLE_PATHS} from '../src/championship/presentation/gameSfxSampleBank.js';

const cues=[...Object.values(OPENING_PAGE_SOUNDS),...Object.values(OPENING_CARD_SOUNDS)];
function rig({loaded=true}={}){
  const played=[],stopped=[],document={hidden:false};let ready=loaded,clock=0,resolve;
  const sound=createOpeningSound({doc:document,output:()=>({}),now:()=>clock,
    play:(group,key,out,options)=>{if(!ready)return null;played.push({group,key,options});return {stop:()=>stopped.push(key)};},
    prime:()=>new Promise(done=>{resolve=done;}),primeGroup:()=>Promise.resolve()});
  return {sound,played,stopped,document,keys:()=>played.map(row=>row.key),arrive(at){clock=at;ready=true;resolve();return new Promise(done=>setImmediate(done));}};
}

test('every opening cue names a real page and a recording, and every recording is used',()=>{
  const pages=new Set(OPENING_STORY_BEATS.map(beat=>beat.id));
  for(const id of Object.keys(OPENING_PAGE_SOUNDS))assert.ok(pages.has(id),id);
  const routes=GAME_SFX_SAMPLE_PATHS.opening;
  assert.deepEqual([...new Set(cues.map(cue=>cue.key))].sort(),Object.keys(routes).sort());
  for(const path of Object.values(routes))assert.ok(existsSync(path),path);
});

test('the two taps are heard when the paw touches the palm, and only then',t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  assert.equal(OPENING_PAGE_SOUNDS['replay-tap'].at,OPENING_TAP_MS);
  const {sound,keys}=rig();
  sound.page('replay-tap');t.mock.timers.tick(OPENING_TAP_MS-1);assert.deepEqual(keys(),[]);
  t.mock.timers.tick(1);assert.deepEqual(keys(),['knock-palm']);
  // A reader who turns the page first never hears it behind the next picture.
  sound.page('replay-tap');sound.page('call-partner');t.mock.timers.tick(5000);assert.deepEqual(keys(),['knock-palm']);
});

test('the phone rings until it is answered',t=>{
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  const {sound,keys,stopped}=rig();
  sound.page('river-ring');t.mock.timers.tick(5200);assert.deepEqual(keys(),['phone-ring','phone-ring','phone-ring']);
  sound.page('call-cat');assert.equal(stopped.length,3);t.mock.timers.tick(9000);
  assert.deepEqual(keys().slice(3),['pick-up']);
});

test('a new cue replaces the last one, a silent page lets it ring, leaving stops it',()=>{
  const {sound,played,stopped}=rig();
  sound.page('replay-win');sound.page('river-wish');assert.deepEqual(stopped,[]);
  sound.card('mail');assert.deepEqual(stopped,['crowd-win']);
  sound.stop();assert.deepEqual(stopped,['crowd-win','mail-ding']);assert.equal(played.length,2);
});

test('a slow download plays when it arrives in time, and never over a later page or a hidden screen',async()=>{
  const quick=rig({loaded:false});quick.sound.page('replay-hit');await quick.arrive(400);assert.deepEqual(quick.keys(),['replay-hit']);
  const late=rig({loaded:false});late.sound.page('replay-hit');await late.arrive(4000);assert.equal(late.played.length,0);
  const left=rig({loaded:false});left.sound.page('replay-hit');left.sound.page('call-partner');await left.arrive(100);assert.equal(left.played.length,0);
  const hidden=rig();hidden.document.hidden=true;hidden.sound.page('replay-hit');assert.equal(hidden.played.length,0);
  const none=createOpeningSound({doc:{hidden:false},output:()=>null});
  assert.doesNotThrow(()=>{none.prime();none.page('replay-hit');none.card('egg');none.stop();});
});

test('opening recordings match their manifest: mono 24 kHz, CC0 sources, headroom left for the music',()=>{
  const manifest=JSON.parse(readFileSync('assets/production/original-opening-sfx-r1/manifest.json','utf8'));
  const packs=new Set(manifest.sourcePacks.map(pack=>pack.pack));
  assert.ok(manifest.sourcePacks.every(pack=>/^CC0/.test(pack.license)));
  assert.deepEqual(manifest.sounds.map(row=>row.src).sort(),Object.values(GAME_SFX_SAMPLE_PATHS.opening).sort());
  for(const row of manifest.sounds){
    const bytes=readFileSync(row.src);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256,row.id);
    assert.equal(bytes.readUInt16LE(22),1);assert.equal(bytes.readUInt32LE(24),24000);assert.equal(bytes.readUInt16LE(34),16);
    assert.ok(row.sources.every(source=>packs.has(source.pack)),row.id);
    let peak=0;for(let at=44;at+1<bytes.length;at+=2)peak=Math.max(peak,Math.abs(bytes.readInt16LE(at)));
    const db=20*Math.log10(peak/32768);
    assert.ok(db<=-3.95,`${row.id} peaks at ${db} dBFS`);
  }
});
