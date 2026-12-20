import { taxonomyGlyph } from "../presentation/taxonomyBadgeArt.js";
import { withGameIcon } from "../presentation/uiIconArt.js";

function eggIcon(slot, key) {
  if (key.startsWith('element.')) slot.prepend(taxonomyGlyph(key, 18));
  else withGameIcon(slot, key, 18);
  return slot;
}

// DOM-only opening presentation. The application receives the confirmed names
// once; this view has no Save, gameplay RNG, gameplay state, router or ticker.
// (The name suggestion keys draw from Math.random: display copy only.)
//
// Owner 2026-10-28: one visual language from the prologue to the ranch. The
// tamer name is a licence terminal, gift letters are holographic mail, the
// eight eggs sit in an elemental incubator, and the egg is named in a hatching
// pod that shows the egg actually chosen.
// Owner 2026-12-18/19: the egg, not the film's creature, is the player's partner.
// The player taps the chosen shell once and it answers twice, then it gets its name.
// Order: story > envelope > licence (name, confirm) > envelope > gift letter >
// eight eggs > the egg answers > egg name. Hooks other code and the browser gates
// rely on: .cm-opening__envelope, .cm-opening__letter with one button,
// .cm-opening__name with one submit, #cm-opening-name, .cm-opening__choices,
// input[name=starterEgg], [data-egg-confirm], [data-egg-tap] and [data-egg-name].
import {createOpeningStoryPresentation} from './openingStoryPresentation.js';
import {createOpeningStoryFx} from './openingStoryFx.js';
import {OPENING_STORY_PICTURES} from './openingStoryScript.js';
import {createOpeningSound} from './openingSound.js';
import {uiText} from '../text/uiText.js';
import {openingEggChoices} from './openingEggChoices.js';
import {openingEggText} from '../text/openingEggText.js';
import {openingStoryText} from '../text/openingStoryText.js';
import {onboardingText,fillOnboardingText} from '../text/onboardingText.js';
import {aiChanStoryText} from '../text/aiChanStoryText.js';
import {getActiveGameTitle} from '../text/brandTerms.js';
import {getLocale} from '../text/locale.js';
import {openingNameMax} from './nativeOpeningState.js';
import {fixedNameText} from '../text/zhHant.js';

/** The egg answers this long after the player's tap; its two knocks and its two pushes share the recording's rhythm. */
const EGG_ANSWER_MS=850,EGG_ANSWERED_MS=800;

const pick=(list,current)=>{const options=list.filter(name=>name!==current);return options[Math.floor(Math.random()*options.length)]??list[0];};

// guide: the Ai-chan story hooks (appearance, choose, resume, progress, started),
// backed by the preference store in main.js. The opening itself stores nothing.
export function createOpeningPresentation({host,onStart,onCancel=()=>{},allowEggChoice=false,guide={},sound=createOpeningSound()}){
  let trainerName='',eggName='',eggSpeciesIndex=0,busy=false,story=null,eggLight=null;
  // Copy is resolved when each card is built, so the language the player
  // chose on the title is the language of the whole opening.
  const el=(tag,className,text)=>{const n=document.createElement(tag);n.className=className;if(text!==undefined)n.textContent=uiText(text);return n;};
  const raw=(tag,className,text)=>{const n=document.createElement(tag);n.className=className;if(text!==undefined)n.textContent=text;return n;};
  const dim=()=>{eggLight?.dispose();eggLight=null;};
  // The world the player has just seen stays behind every card after the story.
  let world=null;
  function backdrop(){
    if(!world){world=raw('img','cm-opening__world');world.alt='';world.draggable=false;world.decoding='async';world.src=OPENING_STORY_PICTURES.world.src;}
    return world;
  }
  const show=n=>{dim();host.hidden=false;if(world?.parentNode===host){for(const old of [...host.children])if(old!==world)old.remove();host.append(n);}else host.replaceChildren(backdrop(),n);};
  const chosenEgg=()=>openingEggChoices().find(egg=>egg.speciesIndex===eggSpeciesIndex)??null;
  function eggImage(egg,className){
    const image=raw('img',className);
    image.src=new URL(egg.src,document.baseURI).href;image.alt='';image.width=egg.width;image.height=egg.height;image.decoding='async';image.draggable=false;
    return image;
  }
  function envelope(next,{arrived=false}={}){
    const b=el('button','cm-opening__envelope');b.type='button';b.setAttribute('aria-label',uiText('開啟信件'));
    const beacon=raw('span','cm-opening__envelope-beacon');beacon.setAttribute('aria-hidden','true');
    beacon.append(raw('span','cm-opening__envelope-ring'),raw('span','cm-opening__envelope-ring'),withGameIcon(raw('span','cm-opening__envelope-glyph'), 'envelope', 62));
    b.append(beacon,raw('span','cm-opening__envelope-label',onboardingText().mailKicker));
    b.addEventListener('click',next,{once:true});show(b);b.focus({preventScroll:true});if(!arrived)sound.card('mail');
  }
  // The gift egg: the mystery egg before the incubator, or the fixed gift egg
  // on a single-egg build, lifted on a hatching pedestal.
  function giftEgg(){
    const stage=raw('div','cm-opening__gift');stage.setAttribute('aria-hidden','true');
    stage.append(raw('span','cm-opening__gift-halo'),raw('span','cm-opening__gift-base'));
    const egg=allowEggChoice?null:chosenEgg();
    if(egg){stage.dataset.element=egg.element.key;stage.style.setProperty('--egg-aura',egg.element.color);stage.append(eggImage(egg,'cm-opening__gift-egg'));}
    else {stage.dataset.mystery='true';stage.append(raw('span','cm-opening__egg'),raw('span','cm-opening__gift-mark','?'));}
    return stage;
  }
  function letter(text,next,{egg=false}={}){
    const copy=onboardingText(),n=el('section','cm-opening__letter');n.setAttribute('aria-label',uiText('信件'));n.setAttribute('role','dialog');
    const header=raw('header','cm-opening__letter-head');
    header.append(withGameIcon(raw('span','cm-opening__letter-icon'), 'envelope', 22),raw('span','cm-opening__letter-kicker',copy.mailKicker),raw('span','cm-opening__letter-from',aiChanStoryText().scene.caller));
    n.append(header);
    if(egg)n.append(giftEgg());
    n.append(raw('p','cm-opening__letter-body',fillOnboardingText(openingStoryText(text),{tamer:trainerName})));
    const b=el('button','cm-onboard-cta','確認');b.type='button';b.addEventListener('click',next,{once:true});n.append(b);show(n);b.focus({preventScroll:true});
  }
  // One name slot for both names: a glowing input, a character count and a
  // random-name key that never submits.
  function nameSlot(kind,input){
    const copy=onboardingText(),slot=raw('div','cm-name-slot'),count=raw('p','cm-name-slot__count');
    count.setAttribute('aria-live','polite');
    if(kind==='egg')slot.append(withGameIcon(raw('span','cm-name-slot__pen'), 'pen', 22));
    const dice=raw('button','cm-name-slot__dice cm-arcade-key');dice.type='button';dice.dataset.randomName=kind;
    dice.append(withGameIcon(raw('span','cm-name-slot__dice-icon'), 'dice', 22),raw('span','',kind==='trainer'?copy.randomName:copy.randomPartner));
    const sync=()=>{count.textContent=fillOnboardingText(copy.nameCount,{n:input.value.length,max:openingNameMax(getLocale())});slot.dataset.filled=String(input.value.length>0);};
    dice.addEventListener('click',()=>{
      input.value=pick(kind==='trainer'?copy.tamerNames:copy.partnerNames,input.value);input.setCustomValidity('');sync();
      slot.classList.remove('is-jelly');void slot.offsetWidth;slot.classList.add('is-jelly');input.focus({preventScroll:true});
    });
    input.addEventListener('input',sync);slot.addEventListener('animationend',()=>slot.classList.remove('is-jelly'));
    slot.append(input,dice);sync();
    return {slot,count};
  }
  function name(kind,next){
    const copy=onboardingText(),n=el('form',`cm-opening__name ${kind==='trainer'?'cm-license':'cm-pod'}`);n.dataset.kind=kind;
    const label=el('label','cm-opening__name-label',kind==='trainer'?'請輸入馴獸師姓名':openingStoryText('請替培育蛋取名字'));
    const input=el('input','');input.id='cm-opening-name';input.name=kind;input.maxLength=openingNameMax(getLocale());input.required=true;input.autocomplete='off';input.value=kind==='trainer'?trainerName:eggName;label.htmlFor=input.id;
    input.placeholder=kind==='trainer'?copy.namePlaceholder:copy.partnerPlaceholder;input.enterKeyHint='done';
    const {slot,count}=nameSlot(kind,input);
    const b=el('button','cm-onboard-cta','決定');b.type='submit';
    if(kind==='trainer'){
      const top=raw('div','cm-license__top'),crown=raw('span','cm-license__crown','♛'),heading=raw('div','cm-license__heading');
      crown.setAttribute('aria-hidden','true');
      heading.append(raw('p','cm-license__kicker',copy.licenseKicker),raw('h2','cm-license__title',copy.licenseTitle),raw('p','cm-license__org',getActiveGameTitle(getLocale())));
      top.append(crown,heading);
      const body=raw('div','cm-license__body'),photo=raw('div','cm-license__photo'),fields=raw('div','cm-license__fields');
      photo.setAttribute('aria-hidden','true');photo.append(raw('span','cm-license__photo-head'),raw('span','cm-license__photo-body'));
      const number=raw('p','cm-license__number');number.append(raw('span','',copy.licenseNumber),raw('strong','',copy.licensePending));
      // The partner's box stays empty: it signs its own name in chapter one.
      const eggCopy=openingEggText(),partner=raw('p','cm-license__partner');
      partner.append(raw('span','',eggCopy.partnerBox),raw('em','',eggCopy.partnerNote));
      fields.append(label,slot,count,partner,number);body.append(photo,fields);
      const guest=raw('p','cm-guest-badge');guest.dataset.guestMode='true';
      guest.append(raw('span','cm-guest-badge__dot'),raw('strong','',copy.guestTitle),raw('span','cm-guest-badge__note',copy.guestNote));
      n.append(top,body,guest,b);
    }else{
      const egg=chosenEgg(),pod=raw('div','cm-pod__stage');pod.setAttribute('aria-hidden','true');
      pod.append(raw('span','cm-pod__beam'),raw('span','cm-pod__ring'),raw('span','cm-pod__base'));
      for(let i=0;i<6;i++){const mote=raw('i','cm-pod__mote');mote.style.setProperty('--m',String(i));pod.append(mote);}
      const caption=raw('p','cm-pod__caption');
      if(egg){
        n.dataset.element=egg.element.key;n.style.setProperty('--egg-aura',egg.element.color);pod.append(eggImage(egg,'cm-pod__egg'));
        const formal=raw('strong','',allowEggChoice?fixedNameText(egg.formalName):copy.giftEgg);
        caption.append(formal);
        if(allowEggChoice)caption.append(eggIcon(raw('span','cm-pod__element',copy.elements[egg.element.key]),egg.element.icon));
      }else pod.append(raw('span','cm-opening__egg'));
      n.append(raw('p','cm-pod__kicker',copy.podKicker),pod,caption,raw('p','cm-cutscene__speaker cm-pod__speaker',aiChanStoryText().name),label,slot,count,b);
    }
    if(kind==='egg'&&allowEggChoice){const back=el('button','cm-opening__back',openingEggText().back);back.type='button';back.dataset.eggBack='true';back.addEventListener('click',()=>{eggName=input.value.trim();chooseEgg();});n.append(back);}
    // The partner's title on the ranch is this egg name. A partner named after
    // the trainer reads like a mix-up, so the same name asks once (Owner 2026-10-28).
    let sameNameAsked=null;const sameHint=raw('p','cm-name-slot__same',uiText('這是馴獸師的名字喔！想換一個拍檔名字嗎？再按一次「決定」就用這個名字。'));
    sameHint.hidden=true;sameHint.setAttribute('role','status');if(kind==='egg')count.after(sameHint);
    n.addEventListener('submit',e=>{e.preventDefault();const value=input.value.trim();if(!value||value.length>openingNameMax(getLocale())||/[\p{Cc}\p{Cf}]/u.test(value)){input.setCustomValidity(uiText('名稱需為 1 至 {max} 個字。',{max:openingNameMax(getLocale())}));input.reportValidity();return;}
      if(kind==='egg'&&value===trainerName&&sameNameAsked!==value){sameNameAsked=value;sameHint.hidden=false;input.focus({preventScroll:true});return;}
      input.setCustomValidity('');if(kind==='trainer')trainerName=value;else eggName=value;next();});
    input.addEventListener('input',()=>{input.setCustomValidity('');sameHint.hidden=true;});
    // iOS raises the keyboard over the lower half: the host already follows
    // the visible viewport, and once it has settled a card taller than that
    // scrolls itself (never the page) to bring the slot to its middle.
    // Owner 2026-11-03: on a phone the keyboard pushed the licence / incubator off screen. While a touch
    // keyboard is up the card goes compact (no photo, badge or pod art), so the name and 決定 fit above it;
    // when it closes any page offset iOS left behind is undone.
    const touch=globalThis.matchMedia?.('(pointer: coarse)')?.matches===true;
    let typingTimer=null;
    input.addEventListener('focus',()=>{if(!touch)return;clearTimeout(typingTimer);n.classList.add('is-typing');});
    input.addEventListener('blur',()=>{if(!touch)return;clearTimeout(typingTimer);typingTimer=setTimeout(()=>{
      if(document.activeElement===input)return;n.classList.remove('is-typing');
      if(globalThis.scrollY||document.scrollingElement?.scrollTop)globalThis.scrollTo?.(0,0);
    },160);});
    input.addEventListener('focus',()=>setTimeout(()=>{
      if(!input.isConnected||n.scrollHeight<=n.clientHeight+1)return;
      const card=n.getBoundingClientRect(),target=slot.getBoundingClientRect();
      n.scrollTo({top:n.scrollTop+(target.top+target.height/2)-(card.top+card.height/2),behavior:'smooth'});
    },320));
    show(n);input.focus({preventScroll:true});
  }
  function confirmTrainer(){
    const copy=onboardingText(),n=el('section','cm-opening__name cm-license cm-license--stamp');
    const card=raw('div','cm-license__top'),crown=raw('span','cm-license__crown','♛'),heading=raw('div','cm-license__heading');
    crown.setAttribute('aria-hidden','true');heading.append(raw('p','cm-license__kicker',copy.licenseKicker),raw('p','cm-license__stamp-name',trainerName));
    card.append(crown,heading);
    n.append(card,el('p','cm-license__question',uiText('馴獸師姓名使用「{name}」嗎？',{name:trainerName})));const row=el('div','cm-opening__choices');
    for(const [label,next] of [['是',giftMail],['否',()=>name('trainer',confirmTrainer)]]){const b=el('button','',label);b.type='button';b.addEventListener('click',next,{once:true});row.append(b);}n.append(row);show(n);}
  function giftMail(){envelope(()=>letter(allowEggChoice?'從現在起，你也是拍檔馴獸師了。\n與夥伴一起，朝冠軍賽優勝邁進吧！\n贈禮應該就快送到了。':'這顆培育蛋送給你。\n請替牠取個名字。',
    ()=>allowEggChoice?chooseEgg():eggAnswer(),{egg:true}));}
  // The player taps the shell once; what is inside pushes back twice. Tapping again plays it again.
  function eggAnswer(){
    const copy=openingEggText(),egg=chosenEgg(),n=raw('section','cm-opening__egg-answer');n.dataset.state='waiting';
    if(egg){n.dataset.element=egg.element.key;n.style.setProperty('--egg-aura',egg.element.color);}
    const shell=raw('button','cm-egg-answer__shell');shell.type='button';shell.dataset.eggTap='true';shell.setAttribute('aria-label',copy.tap);
    const canvas=raw('canvas','cm-egg-answer__fx');canvas.setAttribute('aria-hidden','true');
    shell.append(raw('span','cm-egg-answer__halo'),egg?eggImage(egg,'cm-egg-answer__egg'):raw('span','cm-opening__egg'),canvas,raw('span','cm-egg-answer__finger'));
    // The light for this one egg. It is made on the first tap and leaves with the card.
    const light=(name,at)=>{
      if(!eggLight){const fx=createOpeningStoryFx({canvas,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches}),turn=()=>fx.resize();
        addEventListener('resize',turn);eggLight={fx,dispose(){removeEventListener('resize',turn);fx.dispose();}};}
      eggLight.fx.play(name,{at,color:egg?.element.color});
    };
    const say=raw('div','cm-cutscene__dialogue cm-egg-answer__say'),who=raw('p','cm-cutscene__speaker',aiChanStoryText().player),line=raw('p','cm-cutscene__line',copy.tap);
    line.setAttribute('aria-live','polite');who.hidden=true;say.append(who,line);
    const go=raw('button','cm-onboard-cta',copy.toName);go.type='button';go.dataset.eggName='true';go.hidden=true;
    let answering=false;
    shell.addEventListener('click',()=>{
      if(answering)return;answering=true;n.dataset.state='tapped';sound.card('tap');light('eggTap',[.5,.56]);
      setTimeout(()=>{if(!n.isConnected)return;n.dataset.state='answering';sound.card('egg');light('eggAnswer',[.5,.55]);
        setTimeout(()=>{if(!n.isConnected)return;answering=false;n.dataset.state='answered';
          if(go.hidden){who.hidden=false;line.textContent=copy.answer;go.hidden=false;go.focus({preventScroll:true});}
        },EGG_ANSWERED_MS);
      },EGG_ANSWER_MS);
    });
    go.addEventListener('click',()=>name('egg',start),{once:true});
    n.append(shell,say,go);show(n);shell.focus({preventScroll:true});
  }
  function chooseEgg(){
    const copy=openingEggText(),words=onboardingText(),n=el('form','cm-opening__egg-choice cm-incubator'),title=el('h2','',copy.title),hint=el('p','cm-incubator__hint',copy.hint);
    title.id='cm-egg-choice-title';n.setAttribute('aria-labelledby',title.id);
    const grid=el('div','cm-opening__egg-grid');
    for(const egg of openingEggChoices()){
      const label=el('label','cm-opening__egg-option'),input=el('input',''),caption=raw('span','cm-egg-card__name',fixedNameText(egg.formalName));
      label.dataset.element=egg.element.key;label.style.setProperty('--egg-aura',egg.element.color);
      input.type='radio';input.name='starterEgg';input.value=String(egg.speciesIndex);input.checked=egg.speciesIndex===eggSpeciesIndex;
      input.setAttribute('aria-label',`${fixedNameText(egg.formalName)} · ${words.elements[egg.element.key]}`);
      input.addEventListener('change',()=>{eggSpeciesIndex=egg.speciesIndex;sound.card('tap',{pitchVariance:.06});});
      const pod=raw('span','cm-egg-card__pod');pod.append(eggImage(egg,'cm-egg-card__egg'));
      const tag=raw('span','cm-egg-card__element');tag.append(eggIcon(raw('span','cm-egg-card__icon'),egg.element.icon),raw('span','',words.elements[egg.element.key]));
      const badge=raw('span','cm-egg-card__badge',`✓ ${words.locked}`);badge.setAttribute('aria-hidden','true');
      label.append(input,badge,pod,caption,tag);grid.append(label);
    }
    const actions=el('div','cm-opening__egg-actions'),confirm=el('button','cm-onboard-cta',copy.confirm),cancel=el('button','cm-opening__back',copy.cancel);
    confirm.type='submit';confirm.dataset.eggConfirm='true';cancel.type='button';cancel.dataset.openingCancel='true';
    cancel.addEventListener('click',()=>{host.replaceChildren();host.hidden=true;onCancel();});actions.append(confirm,cancel);
    n.append(raw('p','cm-incubator__kicker',words.incubatorKicker),title,hint);
    n.append(grid,actions);n.addEventListener('submit',e=>{e.preventDefault();eggAnswer();});show(n);grid.querySelector('input:checked').focus({preventScroll:true});
  }
  async function start(){if(busy)return;busy=true;host.inert=true;try{if(await onStart({trainerName,eggName,eggSpeciesIndex})===false){name('egg',start);return;}guide.started?.();host.hidden=true;host.replaceChildren();}finally{busy=false;host.inert=false;}}
  return {begin(){trainerName='';eggName='';eggSpeciesIndex=0;story?.dispose();sound.prime();story=createOpeningStoryPresentation({host,guide,sound,onCancel(){story=null;host.replaceChildren();host.hidden=true;onCancel();},onComplete(){story=null;envelope(()=>name('trainer',confirmTrainer),{arrived:true});}});},reset(){dim();sound.stop();story?.dispose();story=null;host.replaceChildren();host.hidden=true;host.inert=false;busy=false;}};
}
