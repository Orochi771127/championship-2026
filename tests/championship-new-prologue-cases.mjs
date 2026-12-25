// The new prologue (Owner 2026-12-25): one film from the first step to the ranch gate, with the player's own scenes in it.
// Numbers and layout only; the real pages are played by championship-onboarding-cinematic-browser.cjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {OPENING_BOX_FILM,OPENING_CARD_FILM,OPENING_EGG_NESTS,OPENING_EGG_PLACES,OPENING_FILM_CLIPS,OPENING_FILM_HEIGHT,OPENING_FILM_WIDTH,OPENING_RANCH_FILM,
  OPENING_STORY_BEATS,OPENING_STORY_BEAT_IDS,OPENING_STORY_PACE,openingFilmSrc} from '../src/championship/app/openingStoryScript.js';
import {openingWait} from '../src/championship/app/openingPresentation.js';
import {OPENING_FILM_MAX_ZOOM,createOpeningStoryFilm,openingFilmPlace,openingFilmShape} from '../src/championship/app/openingStoryFilm.js';

const manifest=JSON.parse(readFileSync('assets/production/opening/new-prologue-r1-20261225/manifest.json','utf8'));
const seconds=src=>manifest.files.find(file=>file.src===src.replace(/^\.\//,'')).seconds;
const SCREENS=[[320,568],[375,667],[390,844],[430,932],[768,1024],[1024,768],[667,375],[844,390],[932,430],[1280,547],[1366,768],[1920,1080],[2560,1080]];

test('the order the Owner approved: poster, "I forgot", the screen until night, the wish, the lamps, the call',()=>{
  assert.deepEqual(OPENING_STORY_BEAT_IDS.slice(0,7),['walk-poster','poster-forgot','river-watch','river-wish','river-dark','call-ring','call-cat']);
  assert.deepEqual(OPENING_STORY_BEATS.filter(beat=>beat.kind==='film').map(beat=>beat.id),['walk-poster','river-dark']);
  for(const id of Object.keys(OPENING_STORY_PACE))assert.ok(OPENING_STORY_BEAT_IDS.includes(id),id);
});

test('every page is inside its film, in every shape and form, and one clip runs on without a jump back',()=>{
  const parts=[...OPENING_STORY_BEATS.map(beat=>({id:beat.id,...beat.film})),{id:'box',...OPENING_BOX_FILM},{id:'card',...OPENING_CARD_FILM},{id:'ranch',...OPENING_RANCH_FILM}];
  let before=null;
  for(const part of parts){
    const [from,to]=part.range;assert.ok(to>from,part.id);
    if(before?.clip===part.clip)assert.ok(from>=before.range[1]-.05,`${part.id} starts after ${before.id}`);
    if(part.still!==undefined)assert.ok(part.still>from&&part.still<to,part.id);
    for(const shape of ['portrait','landscape'])for(const form of OPENING_FILM_CLIPS[part.clip].forms?['cat','catgirl']:['cat'])
      assert.ok(seconds(openingFilmSrc(part.clip,shape,form))>=to-.05,`${part.id} ${shape} ${form}`);
    before=part;
  }
  for(const beat of OPENING_STORY_BEATS)if(beat.poster)assert.ok(beat.poster[0]>=beat.film.range[0]&&beat.poster[1]<=beat.film.range[1],beat.id);
});

test('the picture fills phones and computers; only a squarer screen keeps an edge',()=>{
  for(const [width,height] of SCREENS){
    const shape=openingFilmShape(width,height),{scale,x,y}=openingFilmPlace({width,height,shape}),wide=OPENING_FILM_WIDTH[shape]*scale,tall=OPENING_FILM_HEIGHT*scale;
    assert.ok(Math.abs(x+540*scale-width/2)<.01,'in the middle');
    const fit=Math.min(width/OPENING_FILM_WIDTH[shape],height/OPENING_FILM_HEIGHT);assert.ok(scale<=fit*OPENING_FILM_MAX_ZOOM+1e-9);
    if(width!==1024||height!==768)if(width!==768)assert.ok(wide>=width-1&&tall>=height-1,`${width}x${height} ${wide.toFixed(0)}x${tall.toFixed(0)}`);
  }
});

test('beside the words on a sideways screen the picture still reaches every edge',()=>{
  for(const [width,height] of SCREENS.filter(([w,h])=>w>=h))for(const rect of [[240,120,840,1340],OPENING_EGG_NESTS.cat.box,OPENING_EGG_NESTS.catgirl.box,[200,200,880,1180],[140,380,940,1560],[100,0,980,1240]]){
    const shape='landscape',{scale,x,y}=openingFilmPlace({width,height,shape,focus:{rect,free:[0,0,width*.54,height]}}),half=OPENING_FILM_WIDTH.landscape/2;
    const left=x+(540-half)*scale,right=x+(540+half)*scale;
    assert.ok(left<=.5&&right>=width-.5&&y<=.5&&y+OPENING_FILM_HEIGHT*scale>=height-.5,`${width}x${height} ${rect}: ${left.toFixed(0)}..${right.toFixed(0)}, ${y.toFixed(0)}`);
    assert.ok(x+(rect[0]+rect[2])/2*scale<width*.5,'the subject stands on the left half');
  }
});

test('the eight eggs lie in the box, apart from each other, and the hands hold the egg at one size per scene',()=>{
  for(const [form,nests] of Object.entries(OPENING_EGG_NESTS)){
    assert.equal(nests.at.length,8,form);const [x0,y0,x1,y1]=nests.box;
    for(const [x,y] of nests.at)assert.ok(x>x0&&x<x1&&y>y0&&y<y1,`${form} ${x},${y}`);
    for(const row of [nests.at.slice(0,4),nests.at.slice(4)])for(let i=1;i<4;i++)assert.ok(row[i][0]-row[i-1][0]>=150,form+' a finger wide');
    // The front row stands before the back row: a finger still reaches every egg behind it on a 390 px phone.
    for(let i=0;i<4;i++){const [,back,tall]=nests.at[i],[,foot,height]=nests.at[i+4];assert.ok((foot-height*.86-back+tall+14)*390/1080>=44,`${form} ${i}`);}
  }
  assert.deepEqual(Object.keys(OPENING_EGG_PLACES).sort(),['catch','near','sit']);
});

// ---- The film player on a slow line, a turned phone and a closing keyboard -------------------------------
function filmRig({width=390,height=844}={}){
  const listeners=new Map(),timers=[];let clock=0;
  const node=tag=>{
    const on=new Map(),self={tagName:tag,dataset:{},style:{setProperty(){}},children:[],clientWidth:0,clientHeight:0,
      append(...rows){self.children.push(...rows);},insertBefore(row){self.children.push(row);},remove(){},setAttribute(){},removeAttribute(name){if(name==='src')self.src='';},hasAttribute:name=>name==='src'&&Boolean(self.src),
      addEventListener(name,run){(on.get(name)??on.set(name,new Set()).get(name)).add(run);},removeEventListener(name,run){on.get(name)?.delete(run);},emit(name){for(const run of [...on.get(name)??[]])run();}};
    if(tag==='video')Object.assign(self,{readyState:0,time:0,paused:true,seeking:false,loads:0,load(){self.readyState=0;self.time=0;self.loads++;},pause(){self.paused=true;},
      play(){self.paused=false;return new Promise(()=>{});},requestVideoFrameCallback(run){self.frame=run;return 1;},cancelVideoFrameCallback(){self.frame=null;},
      arrive(){self.readyState=4;self.emit('loadedmetadata');self.emit('loadeddata');self.emit('canplay');},
      show(at){self.time=at;const run=self.frame;self.frame=null;run?.(0,{mediaTime:at});}});
    if(tag==='video')Object.defineProperty(self,'currentTime',{get:()=>self.time,set(at){self.time=at;}});
    return self;
  };
  const real={set:globalThis.setTimeout,clear:globalThis.clearTimeout,now:Date.now};
  globalThis.setTimeout=(run,ms)=>{const row={run,at:clock+ms};timers.push(row);return row;};globalThis.clearTimeout=row=>{const at=timers.indexOf(row);if(at>=0)timers.splice(at,1);};Date.now=()=>clock;
  const pass=ms=>{clock+=ms;for(const row of timers.filter(item=>item.at<=clock)){globalThis.clearTimeout(row);row.run();}};
  const win={addEventListener(name,run){listeners.set(name,run);},removeEventListener(){}},doc={defaultView:win,hidden:false,createElement:node,addEventListener(){},removeEventListener(){}};
  const film=createOpeningStoryFilm({doc,form:()=>'cat'}),size=(w,h)=>{film.root.clientWidth=w;film.root.clientHeight=h;listeners.get('resize')?.();};size(width,height);
  const videos=film.root.children[0].children.filter(row=>row.tagName==='video'),front=()=>videos.find(row=>row.dataset.front==='true'),of=name=>videos.find(row=>row.src?.includes(name));
  return {film,videos,front,of,size,pass,end(){film.dispose();globalThis.setTimeout=real.set;globalThis.clearTimeout=real.clear;Date.now=real.now;}};
}
const pageFilm=id=>OPENING_STORY_BEATS.find(row=>row.id===id).film;

test('a turned phone keeps the moment, and a page that has ended keeps its last picture',()=>{
  const rig=filmRig();try{
    rig.film.play(pageFilm('world-gather'));rig.of('desk').arrive();rig.front().show(8);rig.front().time=8;
    rig.size(844,390);rig.of('desk-cat-landscape').arrive();assert.ok(Math.abs(rig.front().time-8)<.1,`${rig.front().time}`);
    rig.film.play(OPENING_BOX_FILM);rig.front().show(OPENING_BOX_FILM.range[1]-.05);assert.equal(rig.film.root.dataset.hold,'true');
    rig.size(390,844);rig.of('desk-cat-portrait').arrive();
    assert.ok(rig.front().src.includes('portrait')&&rig.front().time>OPENING_BOX_FILM.range[1]-.2,`the box is still there, ${rig.front().time}`);
  }finally{rig.end();}
});

test('on a slow line the page keeps its own film: the next one waits, a stuck film never runs past its page',()=>{
  const rig=filmRig();try{
    rig.film.play(pageFilm('walk-poster'),{turns:true});rig.of('river').arrive();
    rig.film.play(pageFilm('call-desk'));assert.equal(rig.front().paused,true,'the old film stops behind the new words');
    void rig.film.preload('desk');assert.ok(rig.of('call'),'the call is still loading');assert.equal(rig.of('desk'),undefined);
    let ended=0;rig.film.listen({onEnd(){ended++;}});rig.pass(9500);assert.equal(ended,0,'a page with words waits');
    rig.of('call').arrive();assert.ok(rig.front().src.includes('call'));assert.ok(rig.of('desk'),'now the next one loads');
    rig.film.play(pageFilm('river-dark'),{turns:true});rig.pass(9500);assert.equal(ended,1,'a page that turns by itself gives up');
  }finally{rig.end();}
});

test('one lost request does not lose the film: the next page asks again',()=>{
  const rig=filmRig();try{
    let lost=0;rig.film.listen({onFailed(){lost++;}});
    rig.film.play(pageFilm('call-cat'));const first=rig.of('call');first.emit('error');assert.equal(lost,1);
    rig.film.play(pageFilm('call-desk'));const again=rig.of('call'),loads=again.loads;assert.ok(loads>=1);again.arrive();
    assert.equal(rig.film.root.dataset.film,'ready');assert.ok(rig.front().src.includes('call'));
  }finally{rig.end();}
});

test('the picture turns sideways only after the keyboard has gone',()=>{
  const rig=filmRig({width:375,height:667});try{
    rig.film.still('sit');rig.film.lock(true);rig.size(375,300);assert.equal(rig.film.shape,'portrait');
    rig.film.lock(false);rig.size(375,320);assert.equal(rig.film.shape,'portrait','still closing');
    rig.size(375,667);assert.equal(rig.film.shape,'portrait');rig.size(667,375);assert.equal(rig.film.shape,'landscape','a real turn is followed');
  }finally{rig.end();}
});

test('only a film that was really shown says "seen": words behind a missing film wait for the reader',()=>{
  const rig=filmRig();try{
    const ends=[];rig.film.listen({onEnd(part,{seen}){ends.push([part.clip,seen]);}});
    rig.film.play(OPENING_RANCH_FILM,{turns:true});rig.of('ranch').emit('error');rig.pass(3000);assert.deepEqual(ends,[['ranch',false]]);
    rig.film.play(OPENING_RANCH_FILM,{turns:true});rig.of('ranch').arrive();rig.front().show(OPENING_RANCH_FILM.range[1]-.02);assert.deepEqual(ends.at(-1),['ranch',true]);
  }finally{rig.end();}
  assert.match(readFileSync('src/championship/app/openingPresentation.js','utf8'),/shown===part&&seen\)onEnd\(\)/);
});

test('without motion the sounds still come one after the other, and nobody waits long for a picture that is there',()=>{
  for(const ms of [120,540,1650])assert.equal(openingWait(ms),ms,'with motion nothing changes');
  assert.equal(openingWait(540,{calm:true}),540);assert.equal(openingWait(1650,{calm:true}),740);
  assert.equal(openingWait(360,{calm:true,moves:true}),0);assert.equal(openingWait(360,{moves:true}),360);
  // Every wait of the scenes goes through it; a wait cut to nothing is what threw the sounds together.
  assert.doesNotMatch(readFileSync('src/championship/app/openingPresentation.js','utf8'),/later\([^\n]*reduced\(\)\?0|\},reduced\(\)\?0:420/);
});

test('going back a page: a late picture from before the jump does not end the page',()=>{
  const rig=filmRig();try{
    let ended=0;rig.film.listen({onEnd(){ended++;}});const first=pageFilm('walk-poster');
    rig.film.play(pageFilm('poster-forgot'));rig.of('river').arrive();rig.front().show(first.range[1]+.2);
    rig.film.play(first,{turns:true});const video=rig.front();video.seeking=true;video.show(first.range[1]+.2);assert.equal(ended,0);
    video.seeking=false;video.show(first.range[1]-.02);assert.equal(ended,1,'and its real end still turns it');
  }finally{rig.end();}
});

test('a jump the browser dropped is asked again, and the hidden player gives its memory back',()=>{
  const rig=filmRig();try{
    const page=pageFilm('call-desk');rig.film.play(page);const video=rig.of('call');video.arrive();video.time=0;video.emit('seeked');
    assert.equal(video.time,page.range[0]);video.emit('seeked');assert.equal(video.time,page.range[0]);
    void rig.film.preload('desk');assert.ok(rig.of('desk'));rig.film.trim();assert.equal(rig.of('desk'),undefined);assert.ok(rig.of('call'),'the film on the screen stays');
  }finally{rig.end();}
});

test('a phone that hangs for seconds at the end of a page still ends it, on its own last picture; a loop goes back',()=>{
  const rig=filmRig();try{
    let ended=0;rig.film.listen({onEnd(){ended++;}});const page=pageFilm('walk-poster');
    rig.film.play(page,{turns:true});rig.of('river').arrive();rig.front().show(page.range[1]-.7);assert.equal(ended,0);
    rig.front().show(page.range[1]+1.6);assert.equal(ended,1);assert.ok(rig.front().time<=page.range[1]&&rig.front().time>page.range[1]-.2,`${rig.front().time}`);
    const ring=pageFilm('call-ring');assert.equal(ring.loop,true);rig.film.play(ring);rig.of('call').arrive();rig.front().show(ring.range[1]+2);assert.equal(rig.front().time,ring.range[0]);
  }finally{rig.end();}
});
