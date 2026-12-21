// The pictures of the New Game opening (Owner 2026-12-18/19). Four scenes share one screen:
//   replay  a match video playing on the player's phone: a window, its 重播 label and a progress bar
//   river   the player by the river at dusk with that phone in hand; the match, then the call, is on its screen
//   call    Ai-chan's video call, framed like the replay so it reads as the same phone
//   world   photos and wishes fly out of the phone, gather, and become the world the player's egg is in
// The camera and the pictures move in CSS, started by the page's data attributes (onboarding.css); sparks,
// Noise, rings and the flying photos are drawn on one canvas above them (openingStoryFx.js, made with Codex).
// With reduced motion each page shows its last frame. No save, gameplay RNG, router or ticker.
import {OPENING_STORY_PHOTOS as PHOTOS,OPENING_STORY_PICTURES as ART} from './openingStoryScript.js';
import {createOpeningStoryFx} from './openingStoryFx.js';

/** How long the first blow is drawn unseen while the loading words are up; see warm(). */
const WARM_MS=520;
/** Milliseconds into a page: the tail lands, and the paw touches the palm twice (the recordings share these). */
export const OPENING_HIT_MS=340,OPENING_TAP_MS=500,OPENING_TAP_AGAIN_MS=315;

/**
 * words    the locale's aiChanStoryText()
 * eggs     the eggs the player will choose from: the same ones wait in the world
 * reduced  whether motion is reduced
 * onFailed a picture could not load
 * onAnswer the player pressed the green key on the ringing phone
 */
export function createOpeningStoryScenes({doc=globalThis.document,words,eggs=[],reduced=()=>false,onFailed=()=>{},onAnswer=()=>{}}){
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const copy=words.scene;
  // One element per picture, decoded ahead of its page, so no page opens on an empty window.
  const stock=new Map();
  function picture(key,cls=''){
    let image=stock.get(key);
    if(!image){
      const art=ART[key];image=el('img','');stock.set(key,image);
      image.width=art.width;image.height=art.height;image.alt='';image.draggable=false;image.decoding='sync';image.dataset.art=key;
      if(art.box)['left','top','width','height'].forEach((side,index)=>{image.style[side]=`${art.box[index]*100}%`;});
      image.addEventListener('error',()=>{image.hidden=true;onFailed();},{once:true});
      image.src=art.src;
    }
    if(cls!==null)image.className=`cm-story-art__img ${cls}`.trim();
    return image;
  }
  const decode=key=>Promise.resolve(picture(key,stock.has(key)?null:'').decode?.()).catch(()=>{});
  /** A box the size of the picture as it covers its window, so a name tag stays on the character at any shape. */
  const artBox=(cls,...children)=>{const box=el('div',`cm-story-art ${cls}`.trim());box.append(...children);return box;};
  const tag=(...texts)=>{const n=el('span','cm-story-tag');n.append(...texts.map(text=>el('b','',text)));return n;};
  const flash=()=>el('i','cm-story-flash');
  // ▒ for every character but the first, then for all of them.
  const blot=Array.from(copy.nick),blotted=[copy.nick,blot[0]+'▒'.repeat(Math.max(1,Math.min(3,blot.length-1))),'▒'.repeat(Math.max(2,Math.min(4,blot.length)))];

  // --- replay -----------------------------------------------------------------------
  const replay=el('div','cm-story-scene cm-story-replay'),head=el('p','cm-story-replay__head');
  head.append(el('em','',copy.tag),el('span','',copy.title));
  const replayWindow=el('div','cm-story-window cm-story-replay__window'),bar=el('div','cm-story-replay__bar'),track=el('i',''),played=el('b','');
  track.append(played);bar.append(el('span','','▶'),track,el('span','',copy.round));
  replay.append(head,replayWindow,bar);
  const knock=cls=>el('b',`cm-story-knock ${cls}`,copy.knock);
  const REPLAY={
    'replay-hit':()=>[artBox('is-hit',picture('fallenBack','is-back'),picture('fallen','is-front'),tag(copy.nick)),el('i','cm-story-streak'),flash()],
    'replay-lost':()=>[artBox('is-lost',picture('lostBack','is-back'),picture('lost','is-front'),tag(copy.nick))],
    'replay-noise':()=>[artBox('is-glitch',picture('lostBack','is-back'),picture('lost','is-front'),tag(...blotted)),artBox('is-hand',picture('handBack','is-back'),picture('hand','is-front'))],
    'replay-tap':()=>[artBox('is-tapping',picture('handBack','is-back'),picture('hand','is-front is-paw-up'),picture('tap','is-front is-paw-down'),knock('is-first'),knock('is-second'))],
    'replay-win':()=>{const band=el('strong','cm-story-band');band.append(el('span','',copy.wins));return [artBox('is-win',picture('winBack','is-back'),picture('winDragon','is-mid'),picture('win','is-front')),flash(),band];}
  };
  // --- river ------------------------------------------------------------------------
  const river=el('div','cm-story-scene cm-story-river'),riverBox=artBox('cm-story-river__film',picture('river')),screen=el('div','cm-story-phone');
  riverBox.append(screen);river.append(riverBox);
  // The green key on the drawn phone answers the call too.
  river.addEventListener('click',event=>{if(event.target.closest('.is-yes'))onAnswer();});
  function riverScreen(id){
    if(id==='river-wish'){
      const match=el('div','cm-story-phone__match');match.append(picture('match'));
      return [match,el('p','cm-story-phone__bubble',copy.wish)];
    }
    const ringing=el('div','cm-story-phone__ring'),keys=el('div','cm-story-phone__keys');keys.append(el('i','is-no'),el('i','is-yes'));
    ringing.append(el('span','cm-story-phone__badge','✦'),el('b','',copy.caller),el('small','',copy.ringing),keys);
    return [ringing];
  }
  // --- call -------------------------------------------------------------------------
  const call=el('div','cm-story-scene cm-story-call'),frame=el('div','cm-story-window cm-story-call__window');
  const strip=el('p','cm-story-call__strip'),time=el('span','cm-story-call__time','00:00');
  strip.append(el('span','',`${words.name}｜${copy.caller}`),time);
  const desk=el('span','cm-story-tag cm-story-call__desk');desk.append(el('b','',copy.desk));
  const mail=el('span','cm-story-call__mail');mail.append(el('i',''));
  const change=el('div','cm-story-call__fx');
  // film and guide are layers the presentation owns; they sit under the strip.
  function mountCall(film,guide){frame.append(film,guide,desk,mail,change,strip);call.append(frame);}
  // --- world ------------------------------------------------------------------------
  const world=el('div','cm-story-scene cm-story-world'),land=el('div','cm-story-world__land'),near=el('div','cm-story-world__near');
  const nest=el('div','cm-story-world__eggs');
  for(const egg of eggs){const image=el('img','');image.src=egg.src;image.width=egg.width;image.height=egg.height;image.alt='';image.decoding='async';image.draggable=false;const spot=el('span','');spot.append(image);nest.append(spot);}
  land.append(picture('world'),nest);near.append(picture('worldFront'));world.append(land,near);

  // --- effects ----------------------------------------------------------------------
  const canvas=el('canvas','cm-story-fx');
  const root=el('div','cm-story-scenes');root.setAttribute('aria-hidden','true');root.append(world,replay,river,call,canvas);
  const loadPhoto=name=>new Promise(resolve=>{const src=PHOTOS[name];if(!src){resolve(null);return;}
    const image=doc.createElement('img');image.decoding='async';image.onload=()=>(image.decode?.()??Promise.resolve()).then(()=>resolve(image),()=>resolve(image));image.onerror=()=>resolve(null);image.src=src;});
  let fx=null,cues=[];
  const effects=()=>fx??=createOpeningStoryFx({canvas,reduced:reduced(),loadImage:loadPhoto});
  /** A place in a cover-fitted picture as a fraction of the canvas. */
  function at(win,x,y,ratio=1.5){
    const all=root.getBoundingClientRect(),box=win.getBoundingClientRect(),width=Math.max(box.width,box.height*ratio),height=width/ratio;
    return [(box.left-all.left+box.width/2+(x-.5)*width)/all.width,(box.top-all.top+box.height/2+(y-.5)*height)/all.height];
  }
  function area(win,[x,y,w,h]=[0,0,1,1]){
    const all=root.getBoundingClientRect(),box=win.getBoundingClientRect();
    return [(box.left-all.left+x*box.width)/all.width,(box.top-all.top+y*box.height)/all.height,w*box.width/all.width,h*box.height/all.height];
  }
  /** Just above the eggs once the world has come closer (st-land-egg): .06 of the painting's height below the middle, less the lift a wide screen gives it. */
  function overTheEggs(){
    const lift=Number(doc.defaultView.getComputedStyle(root).getPropertyValue('--story-lift'))||0;
    return [.5,.5+(.06-lift)*land.offsetHeight/world.offsetHeight];
  }
  const FX={
    'replay-hit':[[OPENING_HIT_MS,f=>f.play('impact',{at:at(replayWindow,.5,.72),area:area(replayWindow)})],
      [OPENING_HIT_MS+900,f=>f.play('embers',{area:area(replayWindow),add:true})]],
    'replay-lost':[[0,f=>f.play('embers',{area:area(replayWindow)})]],
    'replay-noise':[[0,f=>f.play('noise',{at:at(replayWindow,.52,.44),area:area(replayWindow)})]],
    'replay-tap':[[OPENING_TAP_MS,f=>f.play('tap',{at:at(replayWindow,.5,.675),second:OPENING_TAP_AGAIN_MS})]],
    'replay-win':[[250,f=>f.play('cheer',{area:area(replayWindow)})]],
    'river-ring':[[0,f=>f.play('ring',{at:at(riverBox,.469,.569,16/9)})]],
    // The call has shrunk to a phone (onboarding.css: st-phone-small) and its photos come out of its screen.
    'world-gather':[[500,f=>f.play('gather',{from:area(call,[.3,.46,.4,.1]),center:[.5,.36]})]],
    'world-born':[[0,f=>f.play('born',{center:[.5,.36]})]],
    'world-egg':[[700,f=>f.play('beam',{at:overTheEggs()})]]
  };
  const NEXT={'replay-hit':['lostBack','lost'],'replay-lost':['handBack','hand'],'replay-noise':['tap'],'replay-tap':['winBack','winDragon','win'],'replay-win':['match','river'],'call-partner':['world','worldFront']};
  function drawEffects(id){
    for(const cue of cues)clearTimeout(cue);cues=[];
    const list=FX[id];
    if(!list){fx?.clear();return;}
    if(list[0][0]>0&&id!=='world-gather')fx?.clear();
    cues=list.map(([wait,run])=>setTimeout(()=>run(effects()),reduced()?0:wait));
  }

  let clock=null,seconds=0,clearing=null,held=[];
  const tick=()=>{seconds+=1;time.textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;};
  /** The graphics card prepares each kind of drawing the first time it meets it, and that took a fifth of a second out of the
   *  very first blow. So the blow is drawn once, too faint to see, while the loading words are still up. */
  let warming=null;
  function cool(){
    if(!warming)return;clearTimeout(warming.timer);const {done}=warming;warming=null;
    fx?.clear();replayWindow.replaceChildren();delete root.dataset.warm;delete root.dataset.scene;delete root.dataset.beat;
    void root.offsetWidth;done();
  }
  function warm(){
    if(reduced()||doc.hidden)return Promise.resolve();
    return new Promise(done=>{
      root.dataset.warm='true';root.dataset.scene='replay';root.dataset.beat='replay-hit';replayWindow.replaceChildren(...REPLAY['replay-hit']());
      effects().play('impact',{at:at(replayWindow,.5,.72),area:area(replayWindow)});
      warming={done,timer:setTimeout(cool,WARM_MS)};
    });
  }
  function show(beat,progress=0){
    cool();
    const before=root.dataset.scene;
    root.dataset.scene=beat.scene;root.dataset.beat=beat.id;
    clearTimeout(clearing);
    if(beat.scene==='replay'){
      played.style.setProperty('--played',String(progress));
      replayWindow.replaceChildren(...REPLAY[beat.id]());
    }else if(before==='replay')clearing=setTimeout(()=>{
      // The match is over: let the phone have its memory back.
      replayWindow.replaceChildren();for(const [key,image] of stock)if(!image.isConnected&&/^(fallen|lost|hand|tap|win)/.test(key))stock.delete(key);
    },600);
    if(beat.scene==='river')screen.replaceChildren(...riverScreen(beat.id));
    if(beat.scene==='call'){
      change.replaceChildren(...(beat.kind==='choice'?[flash()]:[]));
      clock??=setInterval(tick,1000);
    }else if(beat.scene!=='world'){clearInterval(clock);clock=null;seconds=0;time.textContent='00:00';}
    drawEffects(beat.id);
    for(const key of NEXT[beat.id]??[])void decode(key);
  }
  const resize=()=>fx?.resize();
  doc.defaultView?.addEventListener('resize',resize);
  /** Loads the pictures one after another; resolves when the first is ready to show (or has failed). */
  function preload(){
    const load=src=>new Promise(resolve=>{const image=doc.createElement('img');held.push(image);image.decoding='async';
      image.onload=()=>resolve(true);image.onerror=()=>resolve(false);image.src=src;});
    const ready=Promise.all([decode('fallenBack'),decode('fallen')]);
    const all=ready.then(async()=>{for(const src of [...Object.values(ART).slice(2).map(art=>art.src),...Object.values(PHOTOS)])await load(src);});
    return {ready,all};
  }
  function dispose(){
    cool();
    doc.defaultView?.removeEventListener('resize',resize);for(const cue of cues)clearTimeout(cue);cues=[];
    clearTimeout(clearing);clearInterval(clock);clock=null;held=[];fx?.dispose();fx=null;root.remove();
  }
  return Object.freeze({root,mountCall,show,preload,warm,dispose});
}
