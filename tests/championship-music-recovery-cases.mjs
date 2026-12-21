import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createAudioBus} from '../src/championship/presentation/audioBus.js';
import {createMusicPresentation} from '../src/championship/presentation/musicPresentation.js';
import {ORIGINAL_MUSIC_CUES,selectOriginalMusic,selectDataArenaMusic} from '../src/championship/presentation/originalMusicCatalog.js';
import {OLD_GROWTH,RISING_TIDE,LAME_FOOT,SHIELD_OATH,FAR_SIGHT,LAST_LAMP,bossAtTier} from '../src/championship/modes/dataArena/dataArenaBossData.js';
import {resolveSceneMusic} from '../src/championship/presentation/sceneMusicCatalog.js';
import {riseMusicFrom,LAMP_RISE} from '../src/championship/modes/dataArena/dataArenaBossFight.js';
import {normalizePreferences} from '../src/championship/app/settings/preferenceSchema.js';

class Events {visibilityState='visible';listeners=new Map();addEventListener(t,f){this.listeners.set(t,[...(this.listeners.get(t)??[]),f]);}removeEventListener(t,f){this.listeners.set(t,(this.listeners.get(t)??[]).filter(x=>x!==f));}emit(t){for(const f of this.listeners.get(t)??[])f({isTrusted:true});}}
const param=()=>({value:0,events:[],cancelScheduledValues(){},setValueAtTime(v,t){this.value=v;this.events.push(['set',v,t]);},linearRampToValueAtTime(v,t){this.value=v;this.events.push(['ramp',v,t]);},setTargetAtTime(v){this.value=v;}});
const node=()=>({gain:param(),connect(){},disconnect(){}});
const settle=async()=>{for(let n=0;n<5;n++)await Promise.resolve();};
function fixture(prefs={}){
 const doc=new Events(),win=new Events(),media=[],contexts=[];
 class Context {state='running';sampleRate=48000;currentTime=0;destination={};resumes=0;gainNodes=[];constructor(){contexts.push(this);}createGain(){const n=node();this.gainNodes.push(n);return n;}createMediaElementSource(){return node();}resume(){this.resumes++;this.state='running';return Promise.resolve();}close(){return Promise.resolve();}}
 class Media {paused=true;currentTime=0;duration=133;src='';preservesPitch=true;webkitPreservesPitch=true;plays=0;constructor(){media.push(this);}load(){}removeAttribute(){this.src='';}pause(){this.paused=true;}play(){this.plays++;this.paused=false;return Promise.resolve();}}
 const bus=createAudioBus({AudioContextClass:Context,eventTarget:doc,levels:{masterVolume:80,musicVolume:40}});
 const music=createMusicPresentation({bus,cues:ORIGINAL_MUSIC_CUES,doc,win,AudioClass:Media,baseUrl:'https://example.test/',resolveCue:(id,scene)=>resolveSceneMusic(id,scene,prefs)});
 return {bus,music,doc,win,media,contexts,dispose(){music.dispose();bus.dispose();}};
}
test('missing, invalid and explicit default raising use Quiet Evening; the tutorial keeps its own cue; explicit player choices persist',()=>{
 for(const input of [{},{raisingMusic:'default'},{raisingMusic:'stale'},{raisingMusic:'victory'},{raisingMusic:'moon'}]){
  const prefs=normalizePreferences(input);
  for(const screen of ['RAISING_HOME','CAGE_EDIT']){
   if(input.raisingMusic!=='moon')assert.equal(resolveSceneMusic(selectOriginalMusic({screen}).id,'raising',prefs),screen==='CAGE_EDIT'?'podium_geometry':'a_quiet_evening_training');
   // Owner 2026-11-02: story and tutorial share Hexagon Cradles; a ranch preference never replaces it (main.js passes no scene).
   assert.equal(resolveSceneMusic(selectOriginalMusic({screen,tutorial:true}).id,null,prefs),'hexagon_cradles');
  }
 }
 for(const id of ['moon','lofi','a_quiet_evening_training'])assert.equal(resolveSceneMusic('moon','raising',{raisingMusic:id}),id);
 for(const id of ['login','core','moon','harbor','victory','defeat','draw',null])assert.equal(resolveSceneMusic(id,null,{}),id);
});
test('all ordinary battle types use actual field identity and preserve result stingers and fallback fields',()=>{
 assert.equal(selectDataArenaMusic('HARBOR'),'unison_under_fire');
 assert.equal(selectDataArenaMusic('TOURNAMENT'),'federation_siege');
 assert.equal(selectDataArenaMusic('UNKNOWN'),'battle_normal');
 for(const [arenaIndex,id] of [[1,'clash_at_the_emerald_edge'],[2,'magma_breach'],[3,'titan_s_final_strike'],[4,'south_pole_siege'],[5,'mirage_of_the_arena'],[7,'inferno_overdrive']]){
  for(const type of ['freeBattle','practice','password','link'])assert.equal(selectOriginalMusic({screen:'BATTLE_FIELD',chosen:{arenaIndex,[type]:true}}).id,id);
  assert.equal(resolveSceneMusic(id,null,{battleMusic:'federation_siege'}),'federation_siege');
 }
 for(const arenaIndex of [0,6,8,9,10])assert.equal(selectOriginalMusic({screen:'BATTLE_FIELD',chosen:{arenaIndex}}).id,'battle_normal');
 assert.equal(selectOriginalMusic({screen:'BATTLE_FIELD',chosen:{championship:true,arenaIndex:4,cursor:2,totalRounds:3}}).id,'battle_final');
 assert.equal(selectOriginalMusic({screen:'BATTLE_RESULT',outcome:{ended:true,winningTeam:0},attemptId:1}).id,'victory');
});
test('every Journey gatekeeper fights to its own looping track (Owner 2026-12-20), the one the Owner gave it (2026-12-21)',()=>{
 // Owner 2026-12-21: 1-6 to 6-6 each got a track of their own.
 const own=[[OLD_GROWTH,'titan_at_the_summit'],[RISING_TIDE,'apex_of_the_tide'],[LAME_FOOT,'crown_of_molten_iron'],
  [SHIELD_OATH,'the_glacial_bastion'],[FAR_SIGHT,'strike_of_the_spear_hawk'],[LAST_LAMP,'beneath_imperial_wings']],heard=new Set();
 for(const [boss,expected] of own){
  const id=selectDataArenaMusic('TOURNAMENT',boss);
  assert.equal(boss.music,expected,boss.id);assert.equal(id,boss.music,boss.id);assert.ok(ORIGINAL_MUSIC_CUES[id].loop,boss.id);
  assert.ok(!heard.has(id),`${boss.id} repeats ${id}`);heard.add(id);
 }
 assert.ok(!heard.has('federation_siege'),'3v3 keeps its own track');
 // Owner 2026-12-21: from Hard up, 6-6 fights to The Emperor's Final Blade and its upright form to Last Breath of Heaven.
 assert.equal(LAST_LAMP.rageMusic,'last_breath_of_heaven');
 for(const tier of ['HARD','HELL','APEX']){
  const lamp=bossAtTier(LAST_LAMP,tier);
  assert.equal(selectDataArenaMusic('TOURNAMENT',lamp),'the_emperors_final_blade',tier);assert.equal(lamp.rageMusic,'last_breath_of_heaven',tier);
 }
 assert.equal(selectDataArenaMusic('TOURNAMENT',bossAtTier(LAST_LAMP,'NORMAL')),'beneath_imperial_wings');
 for(const id of ['the_emperors_final_blade','last_breath_of_heaven']){assert.ok(ORIGINAL_MUSIC_CUES[id].loop,id);assert.ok(!heard.has(id),id);}
 assert.equal(selectDataArenaMusic('TOURNAMENT',{music:'no_such_cue'}),'federation_siege');
});
test('a gatekeeper loop runs whole 8-bar phrases, crosses on the beat and never reaches the fade-out',()=>{
 const grid={titan_at_the_summit:[120,.12],apex_of_the_tide:[126,.12],crown_of_molten_iron:[127,.104],the_glacial_bastion:[128,.112],strike_of_the_spear_hawk:[150,.158],beneath_imperial_wings:[120,.114],the_emperors_final_blade:[150,.12],last_breath_of_heaven:[120,.114]};
 const manifest=JSON.parse(fs.readFileSync(new URL('../assets/production/scene-music-r1/manifest.json',import.meta.url)));
 for(const [id,[bpm,start]] of Object.entries(grid)){
  const cue=ORIGINAL_MUSIC_CUES[id],file=manifest.files.find(f=>f.id===id),beat=60/bpm;
  assert.equal(file.measuredBpm,bpm,id);
  const end=file.seconds-cue.trimEnd-cue.crossfade,bars=(end-cue.loopStart)/(4*beat);
  assert.ok(Math.abs(bars-Math.round(bars))<.002&&Math.round(bars)%8===0,`${id}: ${bars} bars, not whole 8-bar phrases`);
  for(const t of [cue.loopStart,end]){const b=(t-start)/beat;assert.ok(Math.abs(b-Math.round(b))<.01,`${id}: ${t} off the beat`);}
  assert.ok(cue.loopStart>8&&cue.loopStart<35,`${id}: the intro plays once`);assert.ok(cue.crossfade<=.2,id);
 }
});
test('repeated background/page cache returns keep rate, pitch, gains, context and one source stable',async()=>{
 const f=fixture();f.music.setScene('moon',null,'raising');f.doc.emit('pointerdown');await settle();
 const a=f.media[0],context=f.contexts[0];a.currentTime=28;
 const gain=f.bus.gains();
 for(let n=0;n<12;n++){
  f.doc.visibilityState='hidden';f.doc.emit('visibilitychange');f.win.emit('pagehide');assert.equal(f.music.inspect().voices,0);
  context.state=n%2?'suspended':'interrupted';a.playbackRate=.92;a.defaultPlaybackRate=1.07;a.preservesPitch=false;a.webkitPreservesPitch=false;
  f.doc.visibilityState='visible';f.win.emit('pageshow');f.doc.emit('visibilitychange');await settle();
  assert.equal(f.music.inspect().voices,1);assert.equal(a.playbackRate,1);assert.equal(a.defaultPlaybackRate,1);assert.equal(a.preservesPitch,true);assert.equal(a.webkitPreservesPitch,true);
  assert.equal(context.state,'running');assert.equal(context.sampleRate,48000);assert.equal(a.currentTime,28);assert.deepEqual(f.bus.gains(),gain);
 }
 assert.equal(f.contexts.length,1);assert.equal(f.media.length,1);assert.equal(f.music.inspect().starts,1);f.dispose();
});
test('visible interrupted graph resumes even when native media still reports playing',async()=>{
 const f=fixture();f.music.setScene('login');f.doc.emit('pointerdown');await settle();const a=f.media[0],context=f.contexts[0],plays=a.plays;
 context.state='interrupted';f.win.emit('pageshow');await settle();assert.equal(context.state,'running');assert.equal(a.plays,plays);assert.equal(f.music.inspect().voices,1);f.dispose();
});

test('paused and interrupted returns ramp from zero over 20ms without seeking or restarting a running media source',async()=>{
 const f=fixture();f.music.setScene('login');f.doc.emit('pointerdown');await settle();
 const a=f.media[0],context=f.contexts[0],amp=context.gainNodes.at(-1).gain;
 a.currentTime=17;f.win.emit('pagehide');amp.events=[];f.win.emit('pageshow');
 assert.equal(amp.value,0,'paused media never resumes at full cue gain');await settle();
 assert.equal(a.currentTime,17);assert.deepEqual(amp.events.at(-1),['ramp',10**(ORIGINAL_MUSIC_CUES.login.gainDb/20),.02]);
 const plays=a.plays;context.state='interrupted';amp.events=[];f.win.emit('pageshow');await settle();
 assert.equal(a.plays,plays,'a running source is not restarted');assert.equal(a.currentTime,17);
 assert.ok(amp.events.some(e=>e[0]==='set'&&e[1]===0));assert.deepEqual(amp.events.at(-1),['ramp',10**(ORIGINAL_MUSIC_CUES.login.gainDb/20),.02]);
 assert.equal(f.contexts.length,1);assert.equal(f.media.length,1);f.dispose();
});
test('every measured encoding retains headroom and looping cues have matched projected loudness',()=>{
 const report=JSON.parse(fs.readFileSync(new URL('../docs/reports/music-repair-2026-10-18/MEASUREMENTS.json',import.meta.url),'utf8'));
 assert.equal(report.files.length,30);assert.equal(report.allOriginalBytesPreserved,true);
 const looping=[];
 for(const row of report.files){
  const cue=Object.values(ORIGINAL_MUSIC_CUES).find(c=>[c.path,c.fallbackPath].includes('./'+row.path));assert.ok(cue,row.path);
  assert.equal(row.runtimeGainDb,cue.gainDb);assert.ok(row.truePeakDbtp+cue.gainDb<=-3,row.path);
  assert.equal(row.decodeErrors,null);assert.equal(row.listeningCompleted,false);
  if(cue.loop)looping.push(row.lufs+cue.gainDb);
 }
 assert.ok(Math.max(...looping)-Math.min(...looping)<.75);
});

test('6-6 from Hard: the upright form creeps in from its start, then its first full hit is set onto the burst; a player choice starts as usual',async()=>{
 const boss=bossAtTier(LAST_LAMP,'HARD');
 // Owner 2026-12-21: switch before phase two, and the transformation must carry the track's grandeur.
 const from=riseMusicFrom(boss);
 assert.ok(Math.abs(from+(LAMP_RISE.burst-4/60)-16.114)<1e-9 && from>11.9 && from<12.1,String(from));
 assert.equal(riseMusicFrom(boss,.5),16.114-.5);
 assert.equal(riseMusicFrom(bossAtTier(OLD_GROWTH,'HARD')),null);
 for(const scene of ['arena-rage','arena-rise'])assert.equal(resolveSceneMusic('last_breath_of_heaven',scene,{battleMusic:'federation_siege'}),'federation_siege');
 const f=fixture();
 f.doc.emit('pointerdown');await settle();
 f.music.setScene(boss.music,'arena:1');await settle();
 f.music.setScene(boss.rageMusic,'arena:1','arena-rage');await settle();
 const creep=f.media.at(-1);creep.onloadedmetadata?.();
 assert.equal(f.music.inspect().key,'last_breath_of_heaven');assert.equal(creep.currentTime,0);
 f.music.setScene(boss.rageMusic,'arena:1','arena-rise',from);await settle();
 // Two players take turns: the hit starts on the other one while the creeping track fades.
 const rise=f.media.find(m=>m!==creep);rise.onloadedmetadata?.();
 assert.equal(rise.paused,false);
 assert.equal(f.music.inspect().key,`last_breath_of_heaven@${from}`);assert.equal(rise.currentTime,from);
 // Asking again for the same second changes nothing.
 const plays=rise.plays;f.music.setScene(boss.rageMusic,'arena:1','arena-rise',from);await settle();assert.equal(rise.plays,plays);assert.equal(rise.currentTime,from);
 f.dispose();
 // A player's own battle track keeps its own start: the second belongs to the boss's track only.
 const g=fixture({battleMusic:'federation_siege'});
 g.doc.emit('pointerdown');await settle();
 g.music.setScene(boss.rageMusic,'arena:1','arena-rise',from);await settle();
 g.media.at(-1).onloadedmetadata?.();
 assert.equal(g.music.inspect().key,'federation_siege');assert.equal(g.media.at(-1).currentTime,0);
 g.dispose();
});
