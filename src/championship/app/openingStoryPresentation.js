import {uiText} from '../text/uiText.js';
import {onboardingText} from '../text/onboardingText.js';
import {aiChanStoryText} from '../text/aiChanStoryText.js';
import {validateStoryChapter} from './futureSystemsPort.js';
import {createStoryCutsceneStage} from './storyCutsceneStage.js';
import {openingBoxLook} from './openingStoryFilm.js';
import {OPENING_STORY_BEATS,OPENING_STORY_BEAT_IDS,OPENING_STORY_PACE,OPENING_STORY_PICTURES,openingStoryResumeIndex,openingStorySkipTarget} from './openingStoryScript.js';
import {AI_CHAN_APPEARANCES} from '../presentation/aiChanGuide.js';

// New Game opening story (Owner 2026-12-25, the new prologue): the walk home, the wish, the hand, the
// Association's call. The pictures are films (openingStoryFilm.js) that stay on screen when the story hands
// over to the scenes the player acts in; this file turns their pages and lays the live words on them.
//
// Nothing here touches the game save, gameplay RNG, router or ticker. The player's form choice and the reading
// bookmark are handed to the caller, which keeps them in the preference document.
//
// The reader controls the pace: a page's film plays once and holds its last frame. Pages where nobody speaks
// turn by themselves when their film has played. With reduced motion nothing plays; every page holds a still.
// A film that cannot load leaves a readable dark stage and a status line.

const story=OPENING_STORY_BEATS;
const textKey=beat=>`line:${beat.id}`;

/** The prologue as a story chapter, the same schema story mode loads. Text is keyed, resolved per locale when shown. */
export function openingPrologueChapter(){
  return validateStoryChapter({schemaVersion:1,chapterId:'prologue-opening',title:'prologue',unlockCondition:{kind:'newGame'},
    beats:story.map(beat=>({id:beat.id,speaker:beat.speaker,text:textKey(beat),cameraEffect:'none',illustration:[],
      choices:beat.kind==='choice'?AI_CHAN_APPEARANCES.slice().reverse().map(form=>({id:form,label:`choice:${form}`}))
        :beat.kind==='answer'?[{id:'answer',label:`answer:${beat.id}`}]:[]}))});
}

/** Locale text for a chapter key (line:<page>, choice:<form>, answer:<page>). A page where nobody speaks has none. */
export function resolveOpeningStoryText(key,copy=aiChanStoryText()){
  const [kind,a]=String(key).split(':');
  if(kind==='line')return copy.lines[a]??'';
  if(kind==='answer')return copy.answer[a]??'';
  if(kind==='choice')return copy.choose[a]??'';
  return String(key);
}

/** Whether motion is reduced, from the resolved preference, else the OS. */
export function openingMotionReduced(doc=globalThis.document){
  const motion=doc.documentElement?.dataset.motion;
  if(motion)return motion==='reduced';
  return Boolean(doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * host        the words' own layer above the film
 * film        openingStoryFilm.js, already on screen; it belongs to the caller
 * onComplete  after the last page (or a skip once the form is chosen)
 * onCancel    the return keys
 * sound       the opening's sound effects (openingSound.js); null stays silent
 * form        { get(): '' | 'cat' | 'catgirl', choose(form) }
 * guide       { resume(): beat id, progress(beatId) }
 */
export function createOpeningStoryPresentation({host,film,form,onComplete,onCancel=()=>{},guide={},sound=null,doc=globalThis.document}){
  const copy=onboardingText(),words=aiChanStoryText();
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;if(text)n.textContent=uiText(text);return n;};
  const raw=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const reduced=()=>openingMotionReduced(doc);
  const resumeIndex=openingStoryResumeIndex(guide.resume?.()??'');
  const stage=createStoryCutsceneStage({host,chapter:openingPrologueChapter(),rootClass:'cm-opening-story',panels:false,startAt:resumeIndex,doc,
    labels:{chapter:copy.prologue,skip:copy.skipPrologue,tapToContinue:copy.tapToContinue,narrator:'',
      ariaLabel:uiText('開場故事，閱讀後點按繼續')},
    resolveText:key=>resolveOpeningStoryText(key,words),
    resolveSpeaker:speaker=>speaker==='ai'?words.name:speaker==='player'?words.player:words.speakers[speaker]??'',
    onBeat:index=>showBeat(index),
    onChoice:id=>{if(!AI_CHAN_APPEARANCES.includes(id))return;form.choose(id);void film.preload('desk');},
    skipTo:index=>openingStorySkipTarget(index,Boolean(form.get())),paceOf:index=>reduced()?null:OPENING_STORY_PACE[story[index].id],
    onComplete:()=>finish(),onSkip:()=>finish()});
  const root=stage.root;
  root.dataset.backdrop='loading';root.setAttribute('aria-busy','true');

  // The poster is painted; its words are the player's language, on the paper (film units).
  const poster=raw('div','cm-film__poster'),title=raw('strong','',words.poster.title),note=raw('span','',words.poster.note);
  poster.setAttribute('aria-hidden','true');poster.dataset.on='false';poster.append(title,note);film.layer.append(poster);
  const fit=(node,size,wide)=>{node.style.fontSize=`${size}px`;const width=node.offsetWidth;if(width>wide)node.style.fontSize=`${Math.floor(size*wide/width)}px`;};
  const fitPoster=()=>{fit(title,117,950);fit(note,66,820);};
  fitPoster();void doc.fonts?.ready?.then(()=>{if(!disposed)fitPoster();});

  // The reading keys, in story mode's order: the previous page, from the start, skip, leave.
  const controls=root.querySelector('.cm-cutscene__controls'),skip=root.querySelector('.cm-cutscene__skip');
  const tool=(action,label,before=null)=>{
    const key=raw('button','cm-cutscene__tool cm-vn__key',label);key.type='button';key.dataset.storyAction=action;controls.insertBefore(key,before);return key;
  };
  const previous=tool('previous',words.previous,skip),replay=tool('replay',words.replay,skip),leave=tool('title',words.leave);
  const kicker=root.querySelector('.cm-cutscene__chapter');
  const status=raw('p','cm-opening-story__status');status.setAttribute('role','status');status.hidden=true;root.append(status);

  // The loading screen: read at once, or return.
  const loading=el('div','cm-opening-story__loading'),loadingText=el('p','','OPENING_COMIC_LOADING');loadingText.setAttribute('role','status');
  const readText=el('button','cm-screen-primary','OPENING_TEXT_FIRST'),back=el('button','cm-screen-back','OPENING_RETURN');
  readText.type=back.type='button';readText.dataset.storyAction='text';back.dataset.storyAction='return';
  loading.append(loadingText,readText,back);root.append(loading);

  let disposed=false,started=false,current=-1;
  const notices=new Set();
  function notice(text,on=true){
    if(on)notices.add(text);else notices.delete(text);
    const lines=[...notices];status.textContent=lines.join(' ');status.hidden=lines.length===0;
  }
  const posterOn=(clip,seconds)=>{
    const beat=story[current],on=Boolean(beat?.poster)&&clip===beat.film.clip&&seconds>=beat.poster[0]&&seconds<beat.poster[1]+.1;
    if(poster.dataset.on!==String(on))poster.dataset.on=String(on);
  };
  film.listen({
    onTime(clip,seconds){
      root.dataset.backdrop='ready';if(notices.has(words.backdropFailed))notice(words.backdropFailed,false);
      posterOn(clip,seconds);sound?.film(clip,seconds);},
    onEnd(part){
      root.dataset.backdropHold='true';
      const beat=story[current];if(disposed||beat?.film!==part||beat.kind!=='film')return;
      stage.goTo(current+1);
    },
    onShown(){root.dataset.backdrop='ready';notice(words.backdropFailed,false);},
    onFailed(){root.dataset.backdrop='failed';notice(words.backdropFailed);}
  });
  function showBeat(index){
    if(disposed)return;
    const beat=story[index];if(!beat)return;
    current=index;if(started&&index!==resumeIndex)notice(words.resumed,false);
    root.dataset.beatId=beat.id;root.dataset.beatKind=beat.kind;root.dataset.backdropHold='false';
    kicker.textContent=words.sections[beat.section]??copy.prologue;
    previous.disabled=index===0;guide.progress?.(beat.id);
    if(beat.kind==='choice')for(const [id,picture] of [['cat',OPENING_STORY_PICTURES.photoCat],['catgirl',OPENING_STORY_PICTURES.photoCatgirl]]){
      // Two photos to choose from: the picture is her, the words are what the player says.
      const key=root.querySelector(`[data-story-choice="${id}"]`);if(!key)continue;
      const photo=raw('img','cm-opening-story__photo');photo.alt='';photo.draggable=false;photo.src=picture.src;photo.width=picture.width;photo.height=picture.height;
      key.prepend(photo);
    }
    // The box of eggs: the picture comes down to it, where the player is about to choose.
    const box=beat.id==='call-egg';root.dataset.wordsAside=String(box);film.look(box?openingBoxLook(form.get()):null,{animate:box});
    const still=reduced();posterOn(beat.film.clip,still?beat.film.still??beat.film.range[0]:beat.film.range[0]);
    sound?.page(beat.film,{still});film.play(beat.film,{turns:beat.kind==='film'});
    // The next film loads while the reader is still in this one.
    if(beat.id==='river-dark')void film.preload('call');else if(beat.id==='call-desk')void film.preload('desk');
  }
  // A finger goes to the green key on the painted phone: that answers too.
  root.addEventListener('click',event=>{
    const spot=story[current]?.key;if(!spot||event.target.closest?.('button'))return;
    const at=film.layer.getBoundingClientRect(),scale=at.width/1080;if(!scale)return;
    if(Math.hypot((event.clientX-at.left)/scale-spot[0],(event.clientY-at.top)/scale-spot[1])<=spot[2])root.querySelector('[data-story-choice="answer"]')?.click();
  });
  previous.addEventListener('click',event=>{event.stopPropagation();if(current>0)stage.goTo(current-1);});
  replay.addEventListener('click',event=>{event.stopPropagation();notice(words.resumed,false);stage.goTo(0);});

  function visibility(){if(doc.hidden)sound?.stop();}
  doc.addEventListener('visibilitychange',visibility);
  function begin(){
    if(disposed||started)return;started=true;clearTimeout(timer);loading.remove();
    root.setAttribute('aria-busy','false');stage.start();
    if(resumeIndex>0)notice(words.resumed);
  }
  function dispose(){
    if(disposed)return;disposed=true;clearTimeout(timer);film.listen(null);poster.remove();
    doc.removeEventListener('visibilitychange',visibility);stage.dispose();
  }
  function finish(){if(disposed)return;dispose();onComplete();}
  function leaveToTitle(){if(disposed)return;sound?.stop();dispose();onCancel();}
  readText.addEventListener('click',begin);back.addEventListener('click',leaveToTitle);
  leave.addEventListener('click',event=>{event.stopPropagation();leaveToTitle();});
  // The words never wait long for the picture: eight seconds, then read anyway.
  const timer=setTimeout(begin,8000),first=story[resumeIndex].film;
  void film.preload(first.clip,first.range[0]).then(begin);
  return {dispose,root,stage,beats:OPENING_STORY_BEAT_IDS};
}
