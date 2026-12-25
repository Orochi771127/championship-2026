import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {OPENING_CARD_SOUNDS,OPENING_FILM_SOUNDS,createOpeningSound} from '../src/championship/app/openingSound.js';
import {OPENING_BOX_FILM,OPENING_CARD_FILM,OPENING_FILM_CLIPS,OPENING_RANCH_FILM,OPENING_STORY_BEATS} from '../src/championship/app/openingStoryScript.js';
import {GAME_SFX_R3_TAKES,GAME_SFX_SAMPLE_PATHS} from '../src/championship/presentation/gameSfxSampleBank.js';

const cues=[...Object.values(OPENING_FILM_SOUNDS).flat(),...Object.values(OPENING_CARD_SOUNDS)];
const parts=[...OPENING_STORY_BEATS.map(beat=>beat.film),OPENING_CARD_FILM,OPENING_BOX_FILM,OPENING_RANCH_FILM];
const beat=id=>OPENING_STORY_BEATS.find(row=>row.id===id).film;
function rig({loaded=true}={}){
  const played=[],stopped=[],document={hidden:false};let ready=loaded,clock=0,resolve;
  const sound=createOpeningSound({doc:document,output:()=>({}),now:()=>clock,
    play:(group,key,out,options)=>{if(!ready)return null;played.push({group,key,options});return {stop:()=>stopped.push(key)};},
    prime:()=>new Promise(done=>{resolve=done;}),primeGroup:()=>Promise.resolve()});
  /** Every frame of the film from one second to another, at 24 a second. */
  const run=(clip,from,to)=>{for(let at=from;at<to;at+=1/24)sound.film(clip,at);};
  return {sound,played,stopped,document,run,keys:()=>played.map(row=>row.key),arrive(at){clock=at;ready=true;resolve();return new Promise(done=>setImmediate(done));}};
}

test('every cue names a real recording and a moment some page shows, and every opening recording is used',()=>{
  assert.deepEqual(Object.keys(OPENING_FILM_SOUNDS).sort(),Object.keys(OPENING_FILM_CLIPS).sort());
  for(const {group,key} of cues){const path=GAME_SFX_SAMPLE_PATHS[group]?.[key];assert.ok(path,`${group}/${key}`);for(const file of [path].flat())assert.ok(existsSync(file),file);}
  for(const [clip,rows] of Object.entries(OPENING_FILM_SOUNDS)){
    assert.deepEqual(rows.map(row=>row.at),rows.map(row=>row.at).toSorted((a,b)=>a-b),clip+' in order');
    for(const row of rows)assert.ok(parts.some(part=>part.clip===clip&&row.at>=part.range[0]&&row.at<part.range[1]),`${clip} ${row.at} ${row.key}`);
  }
  const routes=GAME_SFX_SAMPLE_PATHS.opening;
  assert.deepEqual([...new Set(cues.filter(cue=>cue.group==='opening').map(cue=>cue.key))].sort(),Object.keys(routes).sort());
});

test('a sound comes with its own frame: the first step, then the second, once each',()=>{
  const {sound,run,keys}=rig();sound.page(beat('walk-poster'));
  run('river',4,4.3);assert.deepEqual(keys(),[]);
  run('river',4.3,4.5);assert.deepEqual(keys(),['step']);run('river',4.5,5.2);assert.deepEqual(keys(),['step','step']);
  run('river',5.2,7);assert.deepEqual(keys(),['step','step','step'],'the feet come together');
});

test('on the way to the ranch every step is heard as the front foot lands, and all before the gate',()=>{
  const steps=OPENING_FILM_SOUNDS.ranch.filter(row=>row.key==='step').map(row=>row.at),gate=OPENING_FILM_SOUNDS.ranch.find(row=>row.key==='gate').at;
  assert.equal(steps.length,10);steps.forEach((at,i)=>assert.ok(Math.abs(at-(1.59+7/12*i))<.02,`step ${i} at ${at}`));assert.ok(steps.at(-1)<gate);
});

test('the blow of the new world comes when the last photo is gone, and never over the page after an early turn',()=>{
  const {sound,run,keys,stopped}=rig(),page=parts.find(part=>part.clip==='desk'&&part.range[0]<=9.25&&part.range[1]>9.25),next=parts.find(part=>part.clip==='desk'&&part.range[0]===page.range[1]);
  sound.page(page);run('desk',9,9.6);assert.deepEqual(keys(),['world-born']);
  assert.ok(next);sound.page(next);assert.deepEqual(stopped,['world-born']);
});

test('a page turned early keeps its later sounds, and what still rings in it is stopped',()=>{
  const {sound,run,keys,stopped}=rig();
  sound.page(beat('river-watch'));run('river',16.08,17);assert.deepEqual(keys(),['crowd-chant']);
  sound.page(beat('river-dark'));assert.deepEqual(stopped,['crowd-chant']);
  run('river',26.29,27.2);assert.deepEqual(keys(),['crowd-chant'],'the cheer of the page before never comes');
});

test('straight on in the same film nothing is cut: the next page is the same scene',()=>{
  const {sound,run,stopped}=rig();
  sound.page(beat('poster-forgot'));run('river',10.92,16.07);sound.page(beat('river-watch'));run('river',16.08,21.5);
  sound.page(beat('river-wish'));assert.deepEqual(stopped,[]);
});

test('the phone rings until it is answered',()=>{
  const {sound,run,keys,stopped}=rig();
  sound.page(beat('call-ring'));for(let round=0;round<3;round++)run('call',0,3);
  assert.deepEqual(keys(),['phone-ring','phone-ring','phone-ring']);
  sound.page(beat('call-cat'));assert.equal(stopped.length,3);run('call',3,6);assert.deepEqual(keys().slice(3),['pick-up']);
});

test('a jump of the film, or a frame far too late, plays nothing that has gone by',()=>{
  const {sound,run,keys}=rig();sound.page(beat('river-dark'));
  sound.film('river',26.3);sound.film('river',33);run('river',33,34.5);assert.deepEqual(keys(),[]);
  sound.film('call',3.45);assert.deepEqual(keys(),[],'the film that loads behind is not heard');
});

test('a page that does not move plays its one telling sound',()=>{
  const {sound,keys}=rig();sound.page(beat('call-ring'),{still:true});sound.page(beat('call-form'),{still:true});sound.page(beat('call-want'),{still:true});
  assert.deepEqual(keys(),['phone-ring','change']);
});

test('a slow download plays when it arrives in time, and never over a later page or a hidden screen',async()=>{
  const quick=rig({loaded:false});quick.sound.card('stamp');await quick.arrive(400);assert.deepEqual(quick.keys(),['impact']);
  const late=rig({loaded:false});late.sound.card('stamp');await late.arrive(4000);assert.equal(late.played.length,0);
  const left=rig({loaded:false});left.sound.card('stamp');left.sound.page(beat('call-ring'));await left.arrive(100);assert.equal(left.played.length,0);
  const hidden=rig();hidden.document.hidden=true;hidden.sound.card('stamp');assert.equal(hidden.played.length,0);
  const none=createOpeningSound({doc:{hidden:false},output:()=>null});
  assert.doesNotThrow(()=>{none.prime();none.page(beat('call-ring'));none.film('call',0);none.card('egg');none.stop();});
});

test('a name is heard while it is written: a finger on the licence, a pencil on the note, three takes of each',()=>{
  const {sound,keys}=rig();sound.card('sign');sound.card('pencil');assert.deepEqual(keys(),['sign','pencil']);
  assert.deepEqual([GAME_SFX_R3_TAKES.opening.sign,GAME_SFX_R3_TAKES.opening.pencil],[3,3]);
  const manifest=JSON.parse(readFileSync('assets/production/original-game-sfx-r3/manifest.json','utf8')),page=readFileSync('src/championship/app/openingPresentation.js','utf8');
  for(const [name,longest] of [['sign',.65],['pencil',.85]]){
    const row=manifest.sounds.find(item=>item.id===`opening/${name}`),ms=Number(new RegExp(`sound:'${name}',ms:(\\d+)`).exec(page)[1]),seconds=row.sampleFrames/row.sampleRate;
    assert.ok(seconds<longest&&Math.abs(seconds*1000-ms)<80,`${name}: ${seconds} s of sound over ${ms} ms of writing`);
  }
});

test('leaving the opening stops everything',()=>{
  const {sound,stopped}=rig();sound.card('stamp');sound.card('egg');sound.stop();assert.deepEqual(stopped,['impact','knock-egg']);
});

test('the opening recordings are the ones in the sound manifest, and one ring ends before the next',()=>{
  const manifest=JSON.parse(readFileSync('assets/production/original-game-sfx-r3/manifest.json','utf8'));
  const rows=manifest.sounds.filter(row=>row.id.startsWith('opening/')&&row.take==='a');
  assert.deepEqual(rows.map(row=>row.src).sort(),Object.values(GAME_SFX_SAMPLE_PATHS.opening).sort());
  const ring=rows.find(item=>item.id==='opening/phone-ring'),[from,to]=beat('call-ring').range;
  assert.ok(ring.sampleFrames/ring.sampleRate<to-from);
});
