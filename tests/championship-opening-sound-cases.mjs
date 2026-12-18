import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import {OPENING_CARD_SOUNDS,OPENING_PAGE_SOUNDS,OPENING_READ_MS,OPENING_TYPE_MS,createOpeningSound,openingCueDelayMs} from '../src/championship/app/openingSound.js';
import {OPENING_STORY_BEATS} from '../src/championship/app/openingStoryScript.js';
import {aiChanStoryText} from '../src/championship/text/aiChanStoryText.js';
import {GAME_SFX_SAMPLE_PATHS} from '../src/championship/presentation/gameSfxSampleBank.js';

const cues=[...Object.values(OPENING_PAGE_SOUNDS),...Object.values(OPENING_CARD_SOUNDS)];
const doc=()=>({hidden:false});
function rig({loaded=true}={}){
  const played=[],stopped=[],document=doc();let ready=loaded,clock=0,resolve;
  const sound=createOpeningSound({doc:document,output:()=>({}),now:()=>clock,
    play:(group,key,out,options)=>{if(!ready)return null;played.push({group,key,options});return {stop:()=>stopped.push(key)};},
    prime:()=>new Promise(done=>{resolve=done;}),primeGroup:()=>Promise.resolve()});
  return {sound,played,stopped,document,arrive(at){clock=at;ready=true;resolve();return new Promise(done=>setImmediate(done));}};
}

test('every opening cue names a real page and a recording, and every recording is used',()=>{
  const pages=new Set(OPENING_STORY_BEATS.map(beat=>beat.id));
  for(const id of Object.keys(OPENING_PAGE_SOUNDS))assert.ok(pages.has(id),id);
  const routes=GAME_SFX_SAMPLE_PATHS.opening;
  assert.deepEqual([...new Set(cues.map(cue=>cue.key))].sort(),Object.keys(routes).sort());
  for(const path of Object.values(routes))assert.ok(existsSync(path),path);
});

test('the knock waits for the words "knock, knock" in every language',()=>{
  for(const locale of ['zh-Hant','zh-Hans','en','ja','th','vi']){
    const text=aiChanStoryText(locale).sections.phone[1][1],first=text.split('\n')[0];
    assert.equal(text.split('\n').length,2,locale);
    assert.equal(openingCueDelayMs('line2',text),Array.from(first).length*OPENING_TYPE_MS+OPENING_READ_MS,locale);
  }
  assert.equal(openingCueDelayMs('start','abc'),0);
  assert.equal(openingCueDelayMs('end','abc'),3*OPENING_TYPE_MS+OPENING_READ_MS);
});

test('a page finished early sounds at once, a page left behind never does',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {sound,played}=rig();
  sound.page('phone-2','12345\n678');assert.equal(played.length,0);
  sound.typedOut();sound.typedOut();assert.deepEqual(played.map(row=>row.key),['knock-glass']);
  sound.page('phone-2','12345\n678');sound.page('ai-surprise','x');t.mock.timers.tick(5000);
  assert.equal(played.length,1);
  sound.page('phone-2','12345\n678');t.mock.timers.tick(5*OPENING_TYPE_MS+OPENING_READ_MS);assert.equal(played.length,2);
});

test('a new cue replaces the last one, a silent page lets it ring, leaving stops it',()=>{
  const {sound,played,stopped}=rig();
  sound.page('ai-ready','x');sound.page('encounter-1','x');assert.deepEqual(stopped,[]);
  sound.card('mail');assert.deepEqual(stopped,['door-open']);
  sound.stop();assert.deepEqual(stopped,['door-open','phone-buzz']);assert.equal(played.length,2);
});

test('a slow download plays when it arrives in time, and never over a later page or a hidden screen',async()=>{
  const quick=rig({loaded:false});quick.sound.page('rift-1','x');await quick.arrive(400);
  assert.deepEqual(quick.played.map(row=>row.key),['rift']);
  const late=rig({loaded:false});late.sound.page('rift-1','x');await late.arrive(4000);assert.equal(late.played.length,0);
  const left=rig({loaded:false});left.sound.page('rift-1','x');left.sound.page('ai-surprise','x');await left.arrive(100);assert.equal(left.played.length,0);
  const hidden=rig();hidden.document.hidden=true;hidden.sound.page('rift-1','x');assert.equal(hidden.played.length,0);
  const none=createOpeningSound({doc:doc(),output:()=>null});
  assert.doesNotThrow(()=>{none.prime();none.page('rift-1','x');none.card('egg');none.typedOut();none.stop();});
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
    assert.ok(db<=(row.id.startsWith('knock')?-2.95:-5.95),`${row.id} peaks at ${db} dBFS`);
  }
});
