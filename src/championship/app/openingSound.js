// The New Game opening's sound effects (Owner 2026-12-18: 「聲音跟劇情好像沒有搭配得上」).
// Every sound has a source the player can see on that page: the tail and the crowd of the replay, the
// paw on the palm, the phone in your hand, the photos flying past, the letter, the shell.
//
// Which page plays what is data here; the recordings are the sample bank's "opening" group and play
// through the shared sfx output, so mute, master and sfx volume apply. A cue belongs to a moment of the
// page's picture and is dropped when the reader reads on. Silence never blocks a page.
import {ceremonyAudioOutput} from '../presentation/ceremony/ceremonyRunner.js';
import {playGameSfxSample,primeGameSfxGroup,primeGameSfxSample} from '../presentation/gameSfxSampleBank.js';

/** key in the sample bank; at: milliseconds into the page; repeat: again every so many ms while it stays up. */
const cue=(key,at=0,repeat=0)=>Object.freeze({key,at,repeat});
export const OPENING_PAGE_SOUNDS=Object.freeze({
  'replay-hit':cue('replay-hit'),
  'replay-lost':cue('crowd-chant'),
  'replay-noise':cue('noise-wipe'),
  // The paw comes down 0.5 s into the picture, and again 0.315 s later, as in the recording (openingStoryScenes.js).
  'replay-tap':cue('knock-palm',500),
  'replay-win':cue('crowd-win'),
  // A phone rings until it is answered.
  'river-ring':cue('phone-ring',0,2600),
  'call-cat':cue('pick-up'),
  'call-form':cue('change'),
  'world-gather':cue('world-gather',300),
  'world-born':cue('world-born'),
  'world-egg':cue('glow',700),
  'call-entry':cue('mail-ding',250)
});
/** The cards after the story: a letter arrives, a fingertip touches the shell, the egg answers. */
export const OPENING_CARD_SOUNDS=Object.freeze({mail:cue('mail-ding'),tap:cue('shell-tap'),egg:cue('knock-egg')});
/** A recording that arrives later than this belongs to a picture already gone by. */
const LATE_MS=600;
/** These ask the music to step back for their own length. */
const LEADS=new Set(['knock-palm','knock-egg','world-born']);

export function createOpeningSound({output=ceremonyAudioOutput,doc=globalThis.document,play=playGameSfxSample,
  prime=primeGameSfxSample,primeGroup=primeGameSfxGroup,now=()=>Date.now()}={}){
  let voices=[],waiting=null,again=null,serial=0;
  const drop=()=>{clearTimeout(waiting);clearInterval(again);waiting=again=null;serial+=1;};
  const silence=()=>{for(const voice of voices)try{voice.stop();}catch{/* ended */}voices=[];};
  function sound(item,options){
    const out=output();if(!out||doc?.hidden)return;
    const id=serial,asked=now(),start=()=>{
      // The files are levelled against this scene's music.
      let music=null;
      const voice=play('opening',item.key,out,{lazyLoad:false,onStop:()=>{music?.();music=null;},...options});
      if(voice&&LEADS.has(item.key))music=out.duckMusic?.({seconds:(voice.durationMs??1000)/1000})??null;
      if(voice)voices.push(voice);
      return voice;
    };
    if(!start())void prime('opening',item.key,out).then(()=>{
      if(serial===id&&!doc?.hidden&&now()-asked<=LATE_MS)start();
    });
  }
  return Object.freeze({
    prime(){const out=output();if(out)void primeGroup('opening',out);},
    /** A page appears. A page without a sound lets the last one ring out; a new sound takes its place. */
    page(id){
      drop();const item=OPENING_PAGE_SOUNDS[id];if(!item)return;
      const begin=()=>{silence();sound(item);if(item.repeat)again=setInterval(()=>sound(item),item.repeat);};
      if(item.at>0)waiting=setTimeout(begin,item.at);else begin();
    },
    card(name,options){const item=OPENING_CARD_SOUNDS[name];if(!item)return;drop();silence();sound(item,options);},
    stop(){drop();silence();}
  });
}
