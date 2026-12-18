// The New Game opening's sound effects (Owner 2026-12-18: 「寫叩叩就要有叩叩的音效」).
// The story hangs on one motif, two knocks from the other side of the screen,
// so the knocks lead and every other cue stays under them.
//
// Which page plays what is data here; the recordings are the sample bank's
// "opening" group and play through the shared sfx output, so mute, master and
// sfx volume apply. A cue waits for the words it belongs to (the stage types a
// page out), sounds at once when the reader finishes the page early, and is
// dropped when they read on. Silence never blocks a page.
import {ceremonyAudioOutput} from '../presentation/ceremony/ceremonyRunner.js';
import {playGameSfxSample,primeGameSfxGroup,primeGameSfxSample} from '../presentation/gameSfxSampleBank.js';

const cue=(key,at)=>Object.freeze({key,at});
/** Measured in a recording of the scene: these two sat level with the music. */
const GAIN=Object.freeze({'phone-buzz':1.4,rift:1.4});
/** at: 'start' | 'line2' (the second line begins) | 'end' (the page is typed out) */
export const OPENING_PAGE_SOUNDS=Object.freeze({
  'world-1':cue('knock-far','end'),
  'world-2':cue('drift','start'),
  'birth-1':cue('glow','line2'),
  'rift-1':cue('rift','start'),
  'rift-2':cue('noise-wipe','line2'),
  'phone-1':cue('phone-buzz','start'),
  'phone-2':cue('knock-glass','line2'),
  'ai-greeting':cue('connect','start'),
  'ai-offer':cue('paw-knob','end'),
  'ai-ready':cue('door-open','start'),
  'encounter-2':cue('knock-palm','line2'),
  'invitation-1':cue('send','start'),
  'invitation-2':cue('knock-egg','end')
});
/** The cards after the story: a letter arrives, the parcel knocks, an egg answers when it is picked. */
export const OPENING_CARD_SOUNDS=Object.freeze({
  mail:cue('phone-buzz','start'),parcel:cue('knock-box','start'),egg:cue('knock-egg','start')
});
/** The cutscene stage types one character every 34 ms (storyCutsceneStage.js). */
export const OPENING_TYPE_MS=34;
/** Each character fades in (onboarding.css), so the eye reads a word a moment after its turn: the sound lands on the word, not before it. */
export const OPENING_READ_MS=300;
/** A recording that arrives later than this belongs to words already read. */
const LATE_MS=1500;

export function openingCueDelayMs(at,text){
  if(at==='start')return 0;
  const characters=Array.from(String(text??''));
  const line=characters.indexOf('\n');
  return (at==='line2'&&line>=0?line:characters.length)*OPENING_TYPE_MS+OPENING_READ_MS;
}

export function createOpeningSound({output=ceremonyAudioOutput,doc=globalThis.document,play=playGameSfxSample,
  prime=primeGameSfxSample,primeGroup=primeGameSfxGroup,now=()=>Date.now()}={}){
  let handle=null,timer=null,pending=null,serial=0;
  const drop=()=>{clearTimeout(timer);timer=null;pending=null;serial+=1;};
  const silence=()=>{try{handle?.stop();}catch{/* ended */}handle=null;};
  function sound(item,options){
    const out=output();if(!out||doc?.hidden)return;
    const id=serial,asked=now(),start=()=>{
      // The files are levelled against this scene's music; the knocks and the two above ask the music to step back.
      let music=null;
      const voice=play('opening',item.key,out,{gain:GAIN[item.key]??1,lazyLoad:false,onStop:()=>{music?.();music=null;},...options});
      if(voice&&(item.key in GAIN||item.key.startsWith('knock')))music=out.duckMusic?.({seconds:(voice.durationMs??1000)/1000})??null;
      return voice;
    };
    silence();handle=start();
    if(!handle)void prime('opening',item.key,out).then(()=>{
      if(serial===id&&!handle&&!doc?.hidden&&now()-asked<=LATE_MS)handle=start();
    });
  }
  function cueNow(item,options){drop();if(item)sound(item,options);}
  return Object.freeze({
    prime(){const out=output();if(out)void primeGroup('opening',out);},
    /** A page appears. A page without a sound lets the last one ring out. */
    page(id,text){
      drop();const item=OPENING_PAGE_SOUNDS[id];if(!item)return;
      const wait=openingCueDelayMs(item.at,text);
      if(wait<=0){sound(item);return;}
      pending=item;timer=setTimeout(()=>{timer=null;pending=null;sound(item);},wait);
    },
    /** The reader finished the page early: its sound does not stay behind. */
    typedOut(){if(!pending)return;const item=pending;clearTimeout(timer);timer=null;pending=null;sound(item);},
    card(name,options){cueNow(OPENING_CARD_SOUNDS[name],options);},
    stop(){drop();silence();}
  });
}
