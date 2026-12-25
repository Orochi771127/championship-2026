// DOM-only opening presentation. The application receives the confirmed names once; this view has no Save,
// gameplay RNG, gameplay state, router or ticker. (The name suggestion keys draw from Math.random: display only.)
//
// Owner 2026-12-25: the player signs and names INSIDE the new prologue, never on separate naming screens.
// One film (openingStoryFilm.js) stays on screen from the first step on the path to the ranch gate:
//   story > the licence card (your name) > the box of eight eggs > the egg falls into your hands > it answers
//   your tap > the paper note (its name) > the walk to the ranch.
// Owner 2026-12-18/19: the egg, not a creature in a film, is the player's partner. The player taps the shell
// once and it answers twice, then it gets its name.
// Hooks other code and the browser gates rely on: .cm-opening__name with one submit, #cm-opening-name,
// input[name=starterEgg], [data-egg-confirm], [data-egg-tap], [data-egg-name], [data-live-next].
import { taxonomyGlyph } from "../presentation/taxonomyBadgeArt.js";
import { withGameIcon } from "../presentation/uiIconArt.js";
import {AI_CHAN_APPEARANCES} from '../presentation/aiChanGuide.js';
import {createOpeningStoryPresentation,openingMotionReduced} from './openingStoryPresentation.js';
import {createOpeningStoryFilm,openingBoxLook} from './openingStoryFilm.js';
import {OPENING_BOX_FILM,OPENING_CARD_FILM,OPENING_EGG_NESTS,OPENING_EGG_PLACES,OPENING_FILM_STILLS,OPENING_RANCH_FILM,OPENING_SIT_FRONT,
  OPENING_STORY_PICTURES,openingStillSrc} from './openingStoryScript.js';
import {createOpeningSound} from './openingSound.js';
import {uiText} from '../text/uiText.js';
import {openingEggChoices} from './openingEggChoices.js';
import {openingEggText} from '../text/openingEggText.js';
import {onboardingText,fillOnboardingText} from '../text/onboardingText.js';
import {aiChanStoryText,fillAiChanText} from '../text/aiChanStoryText.js';
import {getLocale} from '../text/locale.js';
import {openingNameMax} from './nativeOpeningState.js';
import {fixedNameText} from '../text/zhHant.js';

/** The egg answers this long after the player's tap; its two knocks and its two pushes share the recording's rhythm. */
const EGG_ANSWER_MS=850,EGG_ANSWERED_MS=800;
const CARD_IN_MS=1650,STAMP_MS=360,EGGS_IN_MS=620,FLY_MS=460,FALL_MS=620,NOTE_MS=620;
const TYPE_MS=34;
/** Without motion nothing flies or falls, but one sound still follows the other: the longest wait then. */
const CALM_MS=740;
/** `moves`: the wait is for something on its way. Without motion it is there already, so its sound is too. */
export const openingWait=(ms,{calm=false,moves=false}={})=>!calm?ms:moves?0:Math.min(ms,CALM_MS);
/** A name is written, not switched on: a finger on the phone, a pencil on the note. As long as its recording. */
const WRITE=Object.freeze({trainer:Object.freeze({sound:'sign',ms:540}),egg:Object.freeze({sound:'pencil',ms:740})});

const pick=(list,current)=>{const options=list.filter(name=>name!==current);return options[Math.floor(Math.random()*options.length)]??list[0];};
const letters=text=>typeof Intl?.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(row=>row.segment):Array.from(text);

// guide: the Ai-chan story hooks (appearance, choose, resume, progress, started),
// backed by the preference store in main.js. The opening itself stores nothing.
export function createOpeningPresentation({host,onStart,onCancel=()=>{},allowEggChoice=false,guide={},sound=createOpeningSound()}){
  let trainerName='',eggName='',eggSpeciesIndex=0,busy=false,story=null,film=null,deck=null,chosen='',scene=0;
  // Copy is resolved when each scene is built, so the language the player
  // chose on the title is the language of the whole opening.
  const raw=(tag,className,text)=>{const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined)n.textContent=text;return n;};
  const button=(className,text,data={})=>{const n=raw('button',className,text);n.type='button';Object.assign(n.dataset,data);return n;};
  const reduced=()=>openingMotionReduced();
  const form={get:()=>chosen,choose(id){chosen=id;guide.choose?.(id);}};
  const look=()=>chosen||'cat';
  const chosenEgg=()=>openingEggChoices().find(egg=>egg.speciesIndex===eggSpeciesIndex)??openingEggChoices()[0];
  const fine=()=>globalThis.matchMedia?.('(pointer: coarse)')?.matches!==true;
  function picture(art,className=''){
    const image=raw('img',className);image.src=new URL(art.src,document.baseURI).href;image.alt='';image.decoding='async';image.draggable=false;
    if(art.width){image.width=art.width;image.height=art.height;}
    return image;
  }
  /** An egg standing on a point of the film: foot x, foot y and height in film units. */
  function eggAt(egg,[x,y,height],className){
    const image=picture(egg,className),width=height*egg.width/egg.height;
    Object.assign(image.style,{left:`${x-width/2}px`,top:`${y-height}px`,width:`${width}px`,height:`${height}px`});
    return image;
  }
  const animate=(node,frames,options)=>{if(!reduced()&&node.animate)return node.animate(frames,{fill:'both',...options});for(const [key,value]of Object.entries(frames.at(-1)))if(key!=='offset'&&key!=='easing')node.style[key]=value;return null;};

  // ---- One scene: a layer for the words and keys, and whatever stands on the film ------------------------
  function open(name,{line='',who='ai'}={}){
    const id=++scene,alive=()=>id===scene&&film!==null;
    film.lock(false);film.layer.replaceChildren();film.listen({onTime:(clip,seconds)=>sound.film(clip,seconds)});
    const words=aiChanStoryText(),root=raw('section',`cm-live cm-live--${name}`),aside=raw('div','cm-live__side'),body=raw('div','cm-live__body');
    root.dataset.scene=name;root.dataset.typing='false';root.setAttribute('role','group');
    const say=raw('div','cm-cutscene__dialogue cm-live__say cm-vn__box'),plate=raw('div','cm-vn__plate'),speaker=raw('p','cm-cutscene__speaker cm-vn__name'),text=raw('p','cm-cutscene__line cm-vn__line');
    text.setAttribute('aria-live','polite');plate.append(speaker);say.append(plate,text);aside.append(body,say);root.append(aside);
    let next=null,typing=null;
    const more=button('cm-live__next','',{liveNext:'true'});
    more.setAttribute('aria-label',onboardingText().tapToContinue);more.append(raw('span','cm-vn__cue'));more.hidden=true;say.append(more);
    const typed=()=>{clearTimeout(typing);typing=null;root.dataset.typing='false';say.dataset.phase='done';if(!next)return;more.hidden=false;if(fine())more.focus({preventScroll:true});};
    const go=event=>{
      if(event?.target?.closest?.('button:not([data-live-next]), input, label, form'))return;
      if(typing){typed();return;}
      if(!next)return;const turn=next;next=null;more.hidden=true;turn();
    };
    root.addEventListener('click',go);
    const api={id,root,body,say,words,alive,
      /** Words appear letter by letter; `then` runs on the reader's next tap. */
      speak(value,{who:by='ai',then=null}={}){
        next=then;more.hidden=true;speaker.textContent=by==='ai'?words.name:words.player;plate.hidden=!by;
        text.replaceChildren();text.setAttribute('aria-label',value);let step=0;
        for(const letter of letters(value)){if(letter==='\n'){text.append(raw('br'));continue;}const glyph=raw('span','cm-cutscene__char',letter);glyph.style.setProperty('--c',String(step++));glyph.setAttribute('aria-hidden','true');text.append(glyph);}
        root.dataset.typing='true';say.dataset.phase='typing';clearTimeout(typing);typing=setTimeout(typed,reduced()?0:step*TYPE_MS+200);
      },
      later(run,ms,{moves=false}={}){setTimeout(()=>{if(alive())run();},openingWait(ms,{calm:reduced(),moves}));},
      play(part,onEnd=null){
        // Only a film that was really shown turns the page; without one the words wait for the reader's tap.
        if(onEnd)film.listen({onTime:(clip,seconds)=>sound.film(clip,seconds),onEnd:(shown,{seen})=>{if(alive()&&shown===part&&seen)onEnd();}});
        sound.page(part,{still:reduced()});film.play(part,{turns:Boolean(onEnd)});
      }};
    if(line)api.speak(line,{who});
    deck.replaceChildren(root);return api;
  }
  /** Sideways the picture keeps the left part of the screen and the words the right; upright `portrait` says where to look. */
  const beside=(rect,portrait=null)=>(width,height,shape)=>shape==='landscape'?{rect,free:[0,0,width*.54,height]}:portrait?.(width,height)??null;
  const leaveKey=()=>{const key=button('cm-live__leave cm-vn__key',aiChanStoryText().leave,{openingCancel:'true'});key.addEventListener('click',leave);return key;};
  function leave(){close();onCancel();}
  function close(){scene+=1;sound.stop();story?.dispose();story=null;film?.dispose();film=null;deck=null;host.replaceChildren();host.hidden=true;}

  // ---- A name written by hand: the field, a suggestion key and one 決定 ----------------------------------
  function nameForm(kind,live,{label,placeholder,value,confirm}){
    const copy=onboardingText(),max=openingNameMax(getLocale()),n=raw('form',`cm-opening__name cm-sign cm-sign--${kind==='trainer'?'card':'note'}`);
    n.dataset.kind=kind;n.noValidate=true;
    const input=raw('input','');input.id='cm-opening-name';input.name=kind;input.maxLength=max;input.required=true;input.autocomplete='off';
    input.autocapitalize='off';input.spellcheck=false;input.enterKeyHint='done';input.value=value;input.placeholder=placeholder;
    const caption=raw('label','cm-sign__label',label);caption.htmlFor=input.id;
    const paper=raw('div','cm-sign__paper'),slot=raw('div','cm-name-slot cm-sign__slot');slot.append(caption,input);
    const dice=button('cm-name-slot__dice cm-arcade-key','',{randomName:kind});
    dice.append(withGameIcon(raw('span','cm-name-slot__dice-icon'),'dice',22),raw('span','',kind==='trainer'?copy.randomName:copy.randomPartner));
    const submit=raw('button','cm-screen-primary',uiText('決定'));submit.type='submit';
    const hint=raw('p','cm-name-slot__same');hint.hidden=true;hint.setAttribute('role','status');
    const keys=raw('div','cm-sign__keys');keys.append(dice,submit);n.append(paper,hint,keys);
    const write=raw('p','cm-sign__written');write.hidden=true;slot.append(write);
    const mark=()=>{slot.dataset.filled=String(input.value.length>0);};mark();
    dice.addEventListener('click',()=>{
      input.value=pick(kind==='trainer'?copy.tamerNames:copy.partnerNames,input.value);hint.hidden=true;mark();sound.card('note');
      slot.classList.remove('is-jelly');void slot.offsetWidth;slot.classList.add('is-jelly');if(fine())input.focus({preventScroll:true});
    });
    input.addEventListener('input',()=>{hint.hidden=true;mark();});slot.addEventListener('animationend',()=>slot.classList.remove('is-jelly'));
    let same=null,done=false;
    n.addEventListener('submit',event=>{
      event.preventDefault();if(done)return;const name=input.value.trim();
      const refuse=message=>{hint.textContent=message;hint.hidden=false;input.focus({preventScroll:true});};
      if(!name||name.length>max||/[\p{Cc}\p{Cf}]/u.test(name)){refuse(uiText('名稱需為 1 至 {max} 個字。',{max}));return;}
      // The partner's title on the ranch is this name; one named after the trainer reads like a mix-up, so it asks once.
      if(kind==='egg'&&name===trainerName&&same!==name){same=name;refuse(uiText('這是馴獸師的名字喔！想換一個拍檔名字嗎？再按一次「決定」就用這個名字。'));return;}
      done=true;input.blur();settle();n.inert=true;write.textContent=name;write.hidden=false;input.hidden=true;write.style.scale=String(Math.min(1,slot.clientWidth*.92/Math.max(1,write.offsetWidth)));hint.hidden=true;keys.classList.add('is-gone');
      const {sound:hand,ms}=WRITE[kind];sound.card(hand);animate(write,[{clipPath:'inset(-20% 100% -20% 0)'},{clipPath:'inset(-20% 0 -20% 0)'}],{duration:ms,easing:'linear'});
      live.later(()=>confirm(name),ms);
    });
    // A phone's keyboard covers the lower half: the words step aside so the paper and its keys stay in view, and the
    // picture does not turn sideways because the screen became short. Whatever offset iOS leaves behind is undone.
    let timer=null;
    const settle=()=>{clearTimeout(timer);live.root.classList.remove('is-typing');film?.lock(false);if(globalThis.scrollY||document.scrollingElement?.scrollTop)globalThis.scrollTo?.(0,0);};
    input.addEventListener('focus',()=>{if(fine())return;clearTimeout(timer);film.lock(true);live.root.classList.add('is-typing');});
    input.addEventListener('blur',()=>{if(fine())return;clearTimeout(timer);timer=setTimeout(()=>{if(live.alive()&&document.activeElement!==input)settle();},160);});
    return {form:n,paper,slot,input,keys};
  }

  // ---- 「等等！蛋只能送給馴獸師」: the licence card ----------------------------------------------------------
  function licence({again=false}={}){
    const live=open('licence'),{live:line,card}=live.words;
    film.look(beside([240,120,840,1340]),{animate:true});
    // Written again: Ai-chan has put the box away already, so the picture stays where it is.
    live.speak(line.sign);if(!again)live.play(OPENING_CARD_FILM);
    const sign=nameForm('trainer',live,{label:card.tamer,placeholder:onboardingText().namePlaceholder,value:trainerName,confirm(name){
      trainerName=name;const stamp=picture(OPENING_STORY_PICTURES.stamp,'cm-sign__stamp');sign.paper.append(stamp);
      animate(stamp,[{transform:'translate(60%,-190%) rotate(14deg)',opacity:0},{transform:'translate(14%,-70%) rotate(8deg)',opacity:1,offset:.55},{transform:'none',opacity:1,easing:'ease-in'}],{duration:STAMP_MS,easing:'ease-in'});
      live.later(()=>{
        sound.card('stamp');paper.src=stamped.src;sign.paper.classList.add('is-hit');
        live.later(()=>{animate(stamp,[{transform:'none',opacity:1},{transform:'translate(40%,-120%) rotate(10deg)',opacity:0}],{duration:300,easing:'ease-out'});sound.card('signed');
          // This name stays for the whole game: one key to write it again while the card is still here.
          const rewrite=button('cm-opening__rewrite cm-screen-back',live.words.rewrite,{nameAgain:'true'});rewrite.addEventListener('click',()=>licence({again:true}),{once:true});live.body.append(rewrite);
          live.speak(fillAiChanText(line.signed,{tamer:trainerName}),{then(){sign.paper.dataset.point='partner';live.speak(line.partnerBox,{then:caught});}});},420);
      },STAMP_MS,{moves:true});
    }});
    const paper=picture(OPENING_STORY_PICTURES.card,'cm-sign__picture'),stamped=picture(OPENING_STORY_PICTURES.cardStamped);
    // The partner's box stays empty: it signs its own name in chapter one.
    const partner=raw('p','cm-sign__partner');partner.append(raw('span','cm-sign__label',card.partner),raw('em','',card.self));
    sign.paper.append(paper,sign.slot,partner);live.body.append(sign.form);live.root.append(leaveKey());
    sign.form.dataset.state='away';
    live.later(()=>{sign.form.dataset.state='here';sound.card('card');if(fine())sign.input.focus({preventScroll:true});},again?120:CARD_IN_MS);
  }

  // ---- The box: eight real eggs in the nests of the film -------------------------------------------------
  // The story has just brought the box, so the painted eggs become the real ones where they lie (`shown`); coming
  // back from the paper note they drop in. The first choice waits for the signature, a second one is sent at once.
  function chooseEgg({shown=false}={}){
    const live=open('eggs'),copy=openingEggText(),names=onboardingText(),nests=OPENING_EGG_NESTS[look()==='catgirl'?'catgirl':'cat'];
    const n=raw('form','cm-opening__egg-choice');n.id='cm-egg-choice';n.setAttribute('aria-label',copy.title);
    film.look(openingBoxLook(look()),{animate:true});
    live.play(OPENING_BOX_FILM);live.speak(live.words.live.pick);
    const about=raw('p','cm-egg-pick__about'),grid=raw('div','cm-egg-nests'),eggs=openingEggChoices();
    about.setAttribute('aria-live','polite');grid.setAttribute('role','radiogroup');grid.setAttribute('aria-label',copy.title);grid.dataset.state='away';grid.dataset.shown=String(shown);
    const tell=()=>{
      const egg=chosenEgg(),tag=raw('span','cm-egg-card__element',names.elements[egg.element.key]);
      if(egg.element.icon.startsWith('element.'))tag.prepend(taxonomyGlyph(egg.element.icon,18));else withGameIcon(tag,egg.element.icon,18);
      about.style.setProperty('--egg-aura',egg.element.color);about.replaceChildren(raw('strong','',fixedNameText(egg.formalName)),tag);
      for(const option of grid.children)option.dataset.chosen=String(option.dataset.egg===String(eggSpeciesIndex));
    };
    eggs.forEach((egg,i)=>{
      const [x,y,height]=nests.at[i],option=raw('label','cm-opening__egg-option'),input=raw('input','');
      option.dataset.egg=String(egg.speciesIndex);option.dataset.element=egg.element.key;option.style.setProperty('--egg-aura',egg.element.color);option.style.setProperty('--i',String(i));
      // The front row covers the feet of the row behind; each keeps a finger's room of its own.
      const reach=i<4?height+14:height*.86;
      Object.assign(option.style,{left:`${x-nests.wide/2}px`,top:`${y-reach}px`,width:`${nests.wide}px`,height:`${reach+16}px`});
      input.type='radio';input.name='starterEgg';input.dataset.sfx='silent';input.value=String(egg.speciesIndex);input.checked=egg.speciesIndex===eggSpeciesIndex;input.setAttribute('form',n.id);
      input.setAttribute('aria-label',`${fixedNameText(egg.formalName)} · ${names.elements[egg.element.key]}`);
      // A tap on the egg that is chosen already changes nothing, but the shell still answers the finger.
      input.addEventListener('click',()=>{if(egg.speciesIndex===eggSpeciesIndex)sound.card('pick',{pitchVariance:.06});});
      input.addEventListener('change',()=>{eggSpeciesIndex=egg.speciesIndex;sound.card('pick',{pitchVariance:.06});tell();});
      const image=picture(egg,'cm-egg-card__egg');image.style.height=`${height}px`;image.style.width=`${height*egg.width/egg.height}px`;
      option.append(input,image);grid.append(option);
    });
    film.layer.append(grid);tell();
    const confirm=raw('button','cm-screen-primary',copy.confirm);confirm.type='submit';confirm.dataset.eggConfirm='true';confirm.disabled=true;
    n.append(about,confirm);live.body.append(n);live.root.append(leaveKey());
    live.later(()=>{grid.dataset.state='here';sound.card('eggs');confirm.disabled=false;if(fine())grid.querySelector('input:checked').focus({preventScroll:true});},EGGS_IN_MS);
    n.addEventListener('submit',event=>{
      event.preventDefault();if(confirm.disabled)return;confirm.disabled=true;n.inert=true;grid.inert=true;grid.dataset.state='leaving';
      const egg=grid.querySelector('[data-chosen="true"] img');
      if(!trainerName){
        sound.card('chosen');
        animate(egg,[{transform:'none'},{transform:'translateY(6px) scale(1.08,.88)',offset:.18},{transform:'translateY(-70px) scale(.97,1.05)',offset:.55,easing:'ease-in'},{transform:'none'}],{duration:FLY_MS,easing:'ease-out'});
        live.later(licence,FLY_MS+120);return;
      }
      sound.card('fly');
      animate(egg,[{transform:'none',opacity:1},{transform:'translateY(16px) scale(1.06,.92)',opacity:1,offset:.25},{transform:'translateY(-1500px) scale(1.2)',opacity:1}],{duration:FLY_MS,easing:'cubic-bezier(.5,0,.9,.6)'});
      live.later(caught,FLY_MS);
    });
  }

  // ---- The egg falls out of the screen into the player's hands ---------------------------------------------
  function caught(){
    const live=open('caught'),egg=chosenEgg(),spot=OPENING_EGG_PLACES.catch;
    film.look(beside([200,200,880,1180],(width,height)=>({rect:[230,150,850,1000],free:[0,height*.06,width,height*.80]})));film.still('catch');
    for(const name of OPENING_FILM_STILLS)new Image().src=openingStillSrc(name,film.shape);void film.preload('ranch');
    const halo=raw('i','cm-film__halo');halo.style.setProperty('--egg-aura',egg.element.color);Object.assign(halo.style,{left:`${spot[0]}px`,top:`${spot[1]-70}px`});
    const image=eggAt(egg,spot,'cm-film__egg');film.layer.append(halo,image);live.root.dataset.flash='true';
    animate(image,[{transform:'translateY(-900px) scale(1.5)',easing:'cubic-bezier(.5,0,.9,.7)'},{transform:'none',offset:.62,easing:'ease-out'},{transform:'translateY(6px) scale(1.08,.88)',offset:.7},{transform:'translateY(-26px) scale(.97,1.04)',offset:.84,easing:'ease-in'},{transform:'none'}],{duration:FALL_MS*1.5});
    live.later(()=>sound.card('caught'),FALL_MS*.93,{moves:true});
    live.speak(live.words.live.caught,{then(){live.speak(live.words.live.enter,{then:eggAnswer});}});
  }
  // The player taps the shell once; what is inside pushes back twice. Tapping again plays it again.
  function eggAnswer(){
    const live=open('answer'),egg=chosenEgg(),copy=openingEggText(),[x,foot,tall,wide]=OPENING_EGG_PLACES.near;
    // An egg with a wide ring or wings is drawn a little smaller, about the same middle: all of it stays on a phone.
    const height=Math.min(tall,wide*egg.height/egg.width),width=height*egg.width/egg.height,y=foot-(tall-height)/2;
    film.look(beside([140,380,940,1560],(w,h)=>({rect:[80,400,1000,1520],free:[0,h*.05,w,h*.76]})));film.still('near');
    live.root.classList.add('cm-opening__egg-answer');live.root.dataset.state='waiting';
    const shell=button('cm-egg-answer__shell','',{eggTap:'true',sfx:'silent'});shell.setAttribute('aria-label',live.words.live.tap);shell.style.setProperty('--egg-aura',egg.element.color);
    Object.assign(shell.style,{left:`${x-width/2}px`,top:`${y-height}px`,width:`${width}px`,height:`${height}px`});
    const image=picture(egg,'cm-egg-answer__egg');
    shell.append(raw('i','cm-egg-answer__halo'),image,raw('i','cm-egg-answer__finger'));film.layer.append(shell);
    const ring=(left,top,name)=>{if(reduced())return;const wave=raw('i',`cm-egg-answer__ring cm-egg-answer__ring--${name}`);Object.assign(wave.style,{left:`${left*100}%`,top:`${top*100}%`});wave.addEventListener('animationend',()=>wave.remove());shell.append(wave);};
    live.speak(live.words.live.tap);
    const go=button('cm-screen-primary',copy.toName,{eggName:'true'});go.hidden=true;go.addEventListener('click',nameEgg,{once:true});live.body.append(go);
    let answering=false;const mood=state=>{live.root.dataset.state=state;shell.dataset.state=state;};mood('waiting');
    shell.addEventListener('click',()=>{
      if(answering)return;answering=true;mood('tapped');sound.card('tap');ring(.5,.56,'tap');
      setTimeout(()=>{if(!live.alive())return;mood('answering');sound.card('egg');ring(.36,.5,'one');setTimeout(()=>{if(live.alive())ring(.64,.44,'two');},315);
        setTimeout(()=>{if(!live.alive())return;answering=false;mood('answered');
          if(go.hidden){live.speak(live.words.live.answered);go.hidden=false;if(fine())go.focus({preventScroll:true});}
        },EGG_ANSWERED_MS);
      },EGG_ANSWER_MS);
    });
    if(fine())shell.focus({preventScroll:true});
  }

  // ---- The paper note: its name ---------------------------------------------------------------------------
  function nameEgg(){
    const live=open('name'),egg=chosenEgg(),line=live.words.live,copy=onboardingText(),[x,y,height]=OPENING_EGG_PLACES.sit;
    film.look(beside([100,0,980,1240],(w,h)=>({rect:[140,-20,960,1000],free:[0,0,w,h*.5]})));film.still('sit');
    // The egg sits in the lap, behind the hands that hold it.
    const lap=raw('div','cm-film__lap'),image=eggAt(egg,[x,y,height],'cm-film__egg'),hands=picture(OPENING_STORY_PICTURES.sitFront,'cm-film__hands');
    hands.style.left=`${OPENING_SIT_FRONT[0]}px`;hands.style.top=`${OPENING_SIT_FRONT[1]}px`;lap.append(image,hands);film.layer.append(lap);
    live.speak(line.name);
    const sign=nameForm('egg',live,{label:live.words.card.partner,placeholder:copy.partnerPlaceholder,value:eggName,confirm(name){
      eggName=name;sound.card('note');back?.remove();
      // The note goes to the egg, and the egg nods.
      animate(sign.paper,[{transform:'none',opacity:1},{transform:'translateY(-30%) scale(.5) rotate(-6deg)',opacity:1,offset:.6},{transform:'translateY(-90%) scale(.16) rotate(4deg)',opacity:0}],{duration:NOTE_MS,easing:'cubic-bezier(.5,0,.6,1)'});
      live.later(()=>{image.classList.add('is-nodding');sound.card('named');live.speak(line.named,{then:toRanch});},NOTE_MS);
    }});
    sign.paper.append(picture(OPENING_STORY_PICTURES.note,'cm-sign__picture'),sign.slot);live.body.append(sign.form);
    let back=null;
    if(allowEggChoice){back=button('cm-opening__back cm-screen-back',openingEggText().back,{eggBack:'true'});back.addEventListener('click',()=>{eggName=sign.input.value.trim();chooseEgg();});sign.keys.append(back);}
    sign.form.dataset.state='away';live.later(()=>{sign.form.dataset.state='here';if(fine())sign.input.focus({preventScroll:true});},60);
  }

  // ---- To the ranch: the gate, the light, the game -----------------------------------------------------------
  function toRanch(){
    const live=open('ranch');film.look(null);
    live.play(OPENING_RANCH_FILM,start);live.speak(live.words.live.go,{then:start});
  }
  async function start(){
    if(busy)return;busy=true;host.inert=true;film?.trim();
    try{if(await onStart({trainerName,eggName,eggSpeciesIndex})===false){nameEgg();return;}guide.started?.();close();}
    finally{busy=false;host.inert=false;}
  }

  return {
    begin(){
      close();trainerName='';eggName='';eggSpeciesIndex=0;
      const stored=guide.appearance?.()??'';chosen=AI_CHAN_APPEARANCES.includes(stored)?stored:'';
      sound.prime();host.hidden=false;
      film=createOpeningStoryFilm({form:look,reduced});deck=raw('div','cm-opening__stage');host.replaceChildren(film.root,deck);film.place();
      story=createOpeningStoryPresentation({host:deck,film,form,guide,sound,onCancel(){story=null;leave();},onComplete(){story=null;if(allowEggChoice)chooseEgg({shown:true});else licence();}});
    },
    reset(){close();host.inert=false;busy=false;}
  };
}
