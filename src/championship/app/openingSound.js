// The New Game opening's sound effects (Owner 2026-12-18: 「聲音跟劇情好像沒有搭配得上」; new prologue 2026-12-25).
// Every sound has a source the player can see: the steps on the path, the lamp going out, the hand closing,
// the phone, the paw, the card, the name being written, the stamp, the shell.
//
// A film's sounds hang on the film's own clock, so a slow line or a stopped picture never pulls them apart, and
// a page the reader leaves early keeps its later sounds to itself. The recordings come from the shared sample
// bank and play through the sfx output, so mute, master and sfx volume apply. Silence never blocks a page.
import {ceremonyAudioOutput} from '../presentation/ceremony/ceremonyRunner.js';
import {playGameSfxSample,primeGameSfxGroup,primeGameSfxSample} from '../presentation/gameSfxSampleBank.js';

/**
 * at      seconds in the film; a recording whose blow comes late (world-born: 1.03 s) starts that much earlier
 * sound   "group/key" of the sample bank
 * gain    against the bank's usual 0.85
 * long    stops when the reader turns the page early
 * leads   the music steps back for its length
 * still   also heard on a page that does not move (reduced motion)
 */
const cue=(at,sound,extra={})=>{const [group,key]=sound.split('/');return Object.freeze({at,group,key,...extra});};
export const OPENING_FILM_SOUNDS=Object.freeze({
  river:Object.freeze([
    cue(2.0,'opening/glow',{gain:.5,long:true}),
    // A step sounds when the front foot lands, the lowest point of the walk; then the feet come together.
    cue(4.33,'story/step'),cue(5,'story/step'),cue(5.46,'story/step',{gain:.5}),
    cue(7.3,'ui/open'),cue(8.17,'ui/sparkle',{gain:.6}),
    // 「啊！」 and the phone out of the pocket.
    cue(11.33,'story/discover',{still:true}),cue(15.02,'ui/card'),cue(15.3,'ui/chirp',{gain:.6}),
    // The match is only heard: the light of the screen is all the player sees.
    cue(16.3,'opening/crowd-chant',{gain:.5,long:true,still:true}),cue(19.42,'opening/crowd-win',{gain:.45,long:true}),
    // Three lamps, one after the other; the whirl; the hand.
    cue(27.29,'props/switch'),cue(28.04,'props/switch'),cue(28.79,'props/switch'),
    cue(29.3,'opening/noise-wipe',{gain:.8,still:true}),cue(31.2,'ui/curse',{gain:.7,long:true}),
    cue(34.78,'ui/danger',{leads:true}),cue(35.3,'ceremony/rise',{gain:.7,long:true}),
    // The Association's call: the light goes home.
    cue(38.89,'opening/phone-ring',{leads:true}),cue(40.7,'opening/phone-ring'),cue(42.6,'opening/replay-hit'),
    cue(43.5,'ui/open',{gain:.7}),cue(47.6,'opening/phone-ring',{long:true}),cue(50.2,'opening/phone-ring',{long:true})
  ]),
  call:Object.freeze([
    // The ring page loops, and so does its sound: a phone rings until it is answered.
    cue(0,'opening/phone-ring',{long:true,still:true}),
    cue(3.42,'opening/pick-up',{still:true}),cue(7.05,'ui/open',{gain:.6}),
    cue(14.93,'opening/knock-palm',{gain:.7}),
    cue(18.6,'opening/change',{still:true}),cue(19.38,'ui/sparkle')
  ]),
  desk:Object.freeze([
    cue(4.9,'opening/world-gather',{long:true,still:true}),cue(9.25,'opening/world-born',{leads:true,long:true}),
    cue(13.98,'opening/glow',{still:true}),
    cue(21.96,'ui/card'),cue(24.35,'ui/card'),
    // The box is heavy, it lands, the eggs shine. 「等等！」 stops the hand; the box goes away.
    cue(29.42,'ceremony/impact',{gain:.6}),cue(29.55,'ui/gachaShine',{gain:.7,still:true}),
    cue(35.05,'story/discover',{gain:.7,still:true}),cue(35.97,'ui/open',{gain:.5})
  ]),
  ranch:Object.freeze([
    // Three lamps come on ahead; the steps go away from us; the gate opens.
    ...[[1.0,'props/switch',1],[1.75,'props/switch',1],[2.4,'props/switch',1],
      ...[1.59,2.18,2.76,3.34,3.93,4.51,5.09,5.68,6.26,6.84].map((at,i)=>[at,'story/step',.8-.05*i])]
      .sort((a,b)=>a[0]-b[0]).map(([at,sound,gain])=>cue(at,sound,{gain})),
    cue(7.0,'ceremony/gate',{leads:true,still:true})
  ])
});
/** The moments the player makes: the card and its stamp, the eggs, the note. */
export const OPENING_CARD_SOUNDS=Object.freeze({
  card:cue(0,'opening/mail-ding'),sign:cue(0,'opening/sign'),pencil:cue(0,'opening/pencil'),stamp:cue(0,'ceremony/impact',{leads:true}),signed:cue(0,'ui/gachaShine',{gain:.7}),
  eggs:cue(0,'ranch/egg-tap'),pick:cue(0,'opening/shell-tap'),chosen:cue(0,'ui/sparkle'),fly:cue(0,'ui/open'),caught:cue(0,'story/bond'),
  tap:cue(0,'opening/shell-tap'),egg:cue(0,'opening/knock-egg',{leads:true}),note:cue(0,'ui/card'),named:cue(0,'ui/sparkle')
});
/** A recording that arrives later than this belongs to a picture already gone by. */
const LATE_MS=600;
/** A frame this far after a cue no longer looks like it. */
const LATE_FRAME=.35;

export function createOpeningSound({output=ceremonyAudioOutput,doc=globalThis.document,play=playGameSfxSample,
  prime=primeGameSfxSample,primeGroup=primeGameSfxGroup,now=()=>Date.now()}={}){
  let voices=[],serial=0,clip=null,at=-1,looped=false;
  const silence=(keep=()=>false)=>{voices=voices.filter(row=>{if(keep(row))return true;try{row.voice.stop();}catch{/* ended */}return false;});};
  function sound(item,options){
    const out=output();if(!out||doc?.hidden)return;
    const id=serial,asked=now(),start=()=>{
      // The files are levelled against this scene's music.
      let music=null;const row={item,voice:null};
      row.voice=play(item.group,item.key,out,{lazyLoad:false,gain:.85*(item.gain??1),onStop:()=>{music?.();music=null;voices=voices.filter(other=>other!==row);},...options});
      if(!row.voice)return null;
      if(item.leads)music=out.duckMusic?.({seconds:(row.voice.durationMs??1000)/1000})??null;
      voices.push(row);return row.voice;
    };
    if(!start())void prime(item.group,item.key,out).then(()=>{
      if(serial===id&&!doc?.hidden&&now()-asked<=LATE_MS)start();
    });
  }
  return Object.freeze({
    prime(){
      const out=output();if(!out)return;
      void primeGroup('opening',out);
      const rest=new Map([...Object.values(OPENING_FILM_SOUNDS).flat(),...Object.values(OPENING_CARD_SOUNDS)]
        .filter(item=>item.group!=='opening').map(item=>[`${item.group}/${item.key}`,item]));
      for(const {group,key} of rest.values())void prime(group,key,out);
    },
    /** A page's part of a film begins. `still`: it will not move, so its one telling sound is played at once. */
    page(film,{still=false}={}){
      // Straight on in the same film is the same scene; a page that went round (the ringing phone) ends with it.
      const {range}=film,on=!looped&&film.clip===clip&&at>=range[0]-.3&&at<=range[0];serial+=1;looped=film.loop;
      if(!on){silence(row=>!row.item.long);at=range[0]-.001;}
      clip=film.clip;
      if(still){const item=OPENING_FILM_SOUNDS[clip].find(row=>row.still&&row.at>=range[0]&&row.at<range[1]);if(item)sound(item);}
    },
    /** A frame of the film is on screen. */
    film(name,seconds){
      if(name!==clip)return;
      if(seconds<at-.2)at=seconds-.05;                       // round again
      for(const item of OPENING_FILM_SOUNDS[name]??[])if(item.at>at&&item.at<=seconds&&seconds-item.at<=LATE_FRAME)sound(item);
      at=Math.max(at,seconds);
    },
    card(name,options){const item=OPENING_CARD_SOUNDS[name];if(item)sound(item,options);},
    stop(){serial+=1;silence();}
  });
}
