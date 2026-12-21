import {uiText} from '../text/uiText.js';
import {onboardingText} from '../text/onboardingText.js';
import {aiChanStoryText,fillAiChanText} from '../text/aiChanStoryText.js';
import {validateStoryChapter} from './futureSystemsPort.js';
import {createStoryCutsceneStage} from './storyCutsceneStage.js';
import {OPENING_STORY_BACKGROUND,OPENING_STORY_BEATS,OPENING_STORY_PACE,openingStoryResumeIndex,openingStorySkipTarget} from './openingStoryScript.js';
import {createOpeningStoryScenes} from './openingStoryScenes.js';
import {openingEggChoices} from './openingEggChoices.js';
import {createAiChanPortrait,AI_CHAN_APPEARANCES} from '../presentation/aiChanGuide.js';

// New Game opening story (Owner 2026-12-18/19: somebody else's match as a replay on the phone, Ai-chan's
// video call, then the player's own egg; the layered reading stage is the Owner-approved v3 of 2026-11-02).
//
// Separate layers: the scene pictures (openingStoryScenes.js), the approved silent background film and
// Ai-chan's transparent half-body portrait inside the call's frame, the DOM text of the existing cutscene
// stage, and the music, which main.js routes through the shared music presentation.
// Nothing here touches the game save, gameplay RNG, router or ticker. The
// player's form choice and the reading bookmark are handed to the caller, which
// keeps them in the preference document.
//
// The reader controls the pace: a page's picture plays once and holds its last frame. The film only loads
// after the pictures, because the first five pages do not need it. With reduced motion nothing plays; the
// film holds a still. A picture or film that cannot load leaves a readable dark stage and a status line.

const story=OPENING_STORY_BEATS;
const textKey=beat=>`line:${beat.id}`;

/** The prologue as a story chapter, the same schema story mode loads. Text is keyed, resolved per locale when shown. */
export function openingPrologueChapter(){
  return validateStoryChapter({schemaVersion:1,chapterId:'prologue-opening',title:'prologue',unlockCondition:{kind:'newGame'},
    beats:story.map(beat=>({id:beat.id,speaker:beat.speaker,text:textKey(beat),cameraEffect:'none',illustration:[],
      choices:beat.kind==='choice'?AI_CHAN_APPEARANCES.slice().reverse().map(form=>({id:form,label:`choice:${form}`}))
        :beat.kind==='answer'?[{id:'answer',label:'answer:'}]:[]}))});
}

/** Locale text for a chapter key (line:<page>, choice:<form>, answer:). */
export function resolveOpeningStoryText(key,copy=aiChanStoryText()){
  const [kind,a]=String(key).split(':');
  if(kind==='line')return copy.lines[a]??'';
  if(kind==='answer')return copy.answer;
  if(kind==='choice')return copy.choose[a]??'';
  return String(key);
}

/** Whether motion is reduced, from the resolved preference, else the OS. */
function motionReduced(doc){
  const motion=doc.documentElement?.dataset.motion;
  if(motion)return motion==='reduced';
  return Boolean(doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * host        #cm-opening
 * onComplete  after the last page (or a skip once the form is chosen)
 * onCancel    the loading screen's return key
 * sound       the opening's sound effects (openingSound.js); null stays silent
 * guide       { appearance(): '' | 'cat' | 'catgirl', choose(form), resume(): beat id, progress(beatId) }
 */
export function createOpeningStoryPresentation({host,onComplete,onCancel=()=>{},guide={},sound=null,doc=globalThis.document}){
  const copy=onboardingText(),words=aiChanStoryText();
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;if(text)n.textContent=uiText(text);return n;};
  const raw=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const stored=guide.appearance?.()??'';
  let chosen=AI_CHAN_APPEARANCES.includes(stored)?stored:'';
  let pickedThisRun=false;
  const resumeIndex=openingStoryResumeIndex(guide.resume?.()??'');
  const stage=createStoryCutsceneStage({host,chapter:openingPrologueChapter(),rootClass:'cm-opening-story',panels:false,startAt:resumeIndex,doc,
    labels:{chapter:copy.prologue,skip:copy.skipPrologue,tapToContinue:copy.tapToContinue,narrator:copy.narrator,
      ariaLabel:uiText('開場故事，閱讀後點按繼續')},
    resolveText:key=>resolveOpeningStoryText(key,words),
    resolveSpeaker:speaker=>speaker==='ai'?words.name:speaker==='player'?words.player:words.speakers[speaker]??copy.narrator,
    onBeat:(index)=>showBeat(index),
    onChoice:(id)=>{if(!AI_CHAN_APPEARANCES.includes(id))return;chosen=id;pickedThisRun=true;guide.choose?.(id);},
    skipTo:index=>openingStorySkipTarget(index,Boolean(chosen)),paceOf:index=>motionReduced(doc)?null:OPENING_STORY_PACE[story[index].id],
    onComplete:()=>finish(),onSkip:()=>finish()});
  const root=stage.root;
  root.dataset.backdrop='loading';root.dataset.guide='hidden';
  root.setAttribute('aria-busy','true');

  // Layer 1: the scene pictures, with the film and Ai-chan inside the call's frame.
  const scenes=createOpeningStoryScenes({doc,words,eggs:openingEggChoices(),reduced:()=>motionReduced(doc),onFailed:()=>notice(words.backdropFailed),
    onAnswer:()=>root.querySelector('[data-story-choice="answer"]')?.click()});
  // The film. Muted and inline; it never carries sound.
  const film=raw('div','cm-opening-story__film');
  const video=raw('video','cm-opening-story__video');
  video.muted=true;video.defaultMuted=true;video.playsInline=true;video.preload='none';video.disablePictureInPicture=true;
  video.setAttribute('muted','');video.setAttribute('playsinline','');video.setAttribute('webkit-playsinline','');
  video.width=OPENING_STORY_BACKGROUND.width;video.height=OPENING_STORY_BACKGROUND.height;
  film.append(video);
  const guideLayer=raw('div','cm-opening-story__guide');
  const portrait=createAiChanPortrait({doc,mode:'half',appearance:'cat',name:words.name,label:form=>fillAiChanText(words.portraitLabel,{form:words.forms[form]})});
  guideLayer.append(portrait.root);
  scenes.mountCall(film,guideLayer);
  root.querySelector('.cm-cutscene__sky')?.after(scenes.root);
  // Reading tools beside the skip key: the previous page and play-from-start.
  const top=root.querySelector('.cm-cutscene__top'),skip=root.querySelector('.cm-cutscene__skip');
  const previous=raw('button','cm-cutscene__tool'),replay=raw('button','cm-cutscene__tool');
  previous.type=replay.type='button';previous.dataset.storyAction='previous';replay.dataset.storyAction='replay';
  previous.append(raw('span','cm-cutscene__tool-icon','‹'),raw('span','cm-cutscene__tool-label',words.previous));
  replay.append(raw('span','cm-cutscene__tool-icon','↺'),raw('span','cm-cutscene__tool-label',words.replay));
  previous.setAttribute('aria-label',words.previous);replay.setAttribute('aria-label',words.replay);
  top.insertBefore(previous,skip);top.insertBefore(replay,skip);
  // Return to the title at any page, including the form choice: the reading
  // bookmark and the chosen form stay stored, so the next New Game resumes here.
  const leave=raw('button','cm-cutscene__tool');leave.type='button';leave.dataset.storyAction='title';
  const leaveLabel=uiText('OPENING_RETURN');
  leave.append(raw('span','cm-cutscene__tool-icon','⌂'),raw('span','cm-cutscene__tool-label',leaveLabel));
  leave.setAttribute('aria-label',leaveLabel);top.insertBefore(leave,previous);
  const kicker=root.querySelector('.cm-cutscene__chapter');
  const status=raw('p','cm-opening-story__status');status.setAttribute('role','status');status.hidden=true;
  root.append(status);

  // The loading screen keeps its existing hooks: read text first, or return.
  const loading=el('div','cm-opening-story__loading');
  const loadingText=el('p','','OPENING_COMIC_LOADING');loadingText.setAttribute('role','status');
  const readText=el('button','','OPENING_TEXT_FIRST'),back=el('button','','OPENING_RETURN');
  readText.type=back.type='button';readText.dataset.storyAction='text';back.dataset.storyAction='return';
  loading.append(loadingText,readText,back);root.append(loading);

  let disposed=false,started=false,filmRequested=false,segment=null,frameHandle=null,frameKind=null,current=-1;
  const notices=new Set();
  function renderStatus(){
    const lines=[...notices];status.textContent=lines.join(' ');status.hidden=lines.length===0;
  }
  function notice(text,on=true){if(on)notices.add(text);else notices.delete(text);renderStatus();}
  // --- film segments -------------------------------------------------------------
  function stopWatch(){
    if(frameHandle===null)return;
    if(frameKind==='video')video.cancelVideoFrameCallback?.(frameHandle);else doc.defaultView?.cancelAnimationFrame?.(frameHandle);
    frameHandle=null;frameKind=null;
  }
  function watch(){
    stopWatch();if(disposed||!segment||video.paused)return;
    const check=(now,meta)=>{
      frameHandle=null;if(disposed||!segment)return;
      const at=meta?.mediaTime??video.currentTime;
      // A looping page wraps to the start of its range and keeps flowing (Owner 2026-11-03).
      if(loop&&at>=loop[1]-0.06){seek(loop[0]);watch();return;}
      // Hold a frame and a half before the boundary, so the next scene never flashes.
      if(!loop&&at>=segment[1]-0.06){video.pause();root.dataset.backdropHold='true';return;}
      watch();
    };
    if(typeof video.requestVideoFrameCallback==='function'){frameKind='video';frameHandle=video.requestVideoFrameCallback(check);}
    else{frameKind='frame';frameHandle=doc.defaultView?.requestAnimationFrame?.(()=>check())??null;}
  }
  function seek(seconds){try{video.currentTime=seconds;}catch{/* metadata not ready; applied on loadedmetadata */}}
  let loop=null;
  const stillOf=([start,end])=>Math.max(start,Math.min(start+3,end-.2));
  function loadFilm(){if(filmRequested||disposed)return;filmRequested=true;video.preload='auto';video.src=OPENING_STORY_BACKGROUND.src;video.load?.();}
  function holdFilm(){segment=null;loop=null;stopWatch();video.pause();}
  function playSegment(range,loopRange=null){
    segment=range;loop=loopRange;root.dataset.backdropHold='false';loadFilm();
    if(root.dataset.backdrop==='failed')return;
    const [start,end]=range,at=video.currentTime;
    if(motionReduced(doc)){
      // A still of the page's own scene; the film never plays.
      stopWatch();video.pause();seek(stillOf(range));root.dataset.backdropHold='true';return;
    }
    // Continue straight on from the previous page (or anywhere inside a running loop); otherwise jump to this page's start.
    const inside=loop?at>=loop[0]-0.25&&at<loop[1]-0.1:at>=start-0.25&&at<end-0.1;
    if(!inside)seek(start);
    if(doc.hidden)return;
    const playing=video.play();
    if(playing?.then)playing.then(watch,()=>{root.dataset.backdropHold='true';});else watch();
  }
  video.addEventListener('loadedmetadata',()=>{if(segment&&video.currentTime<segment[0]-0.25)seek(motionReduced(doc)?stillOf(segment):segment[0]);});
  video.addEventListener('loadeddata',()=>{if(disposed)return;if(root.dataset.backdrop!=='failed')root.dataset.backdrop='ready';});
  video.addEventListener('play',watch);
  video.addEventListener('error',()=>{
    if(disposed||!filmRequested)return;stopWatch();root.dataset.backdrop='failed';notice(words.backdropFailed);
  });
  function visibility(){
    if(disposed)return;
    if(doc.hidden){stopWatch();video.pause();sound?.stop();}
    else if(started&&segment&&root.dataset.backdropHold!=='true')playSegment(segment,loop);
  }
  doc.addEventListener('visibilitychange',visibility);
  // --- pages ------------------------------------------------------------------------
  const guideForm=beat=>beat.guide==='chosen'?chosen||'cat':beat.guide;
  const replayPages=story.filter(beat=>beat.scene==='replay').length;
  function showBeat(index){
    if(disposed)return;
    const beat=story[index];if(!beat)return;
    current=index;if(started&&index!==resumeIndex)notice(words.resumed,false);
    root.dataset.beatId=beat.id;root.dataset.beatKind=beat.kind;
    kicker.textContent=words.sections[beat.section]??copy.prologue;
    previous.disabled=index===0;
    const form=guideForm(beat);
    root.dataset.guide=form?'visible':'hidden';
    if(form){portrait.setAppearance(form);guideLayer.dataset.form=form;}
    guide.progress?.(beat.id);
    sound?.page(beat.id);
    scenes.show(beat,.8+.2*Math.min(1,(index+1)/replayPages));
    if(!beat.film)holdFilm();
    else if(started)playSegment(beat.film.range,beat.film.loop?beat.film.range:null);
    else{segment=beat.film.range;loop=beat.film.loop?beat.film.range:null;}
  }
  previous.addEventListener('click',event=>{event.stopPropagation();if(current>0)stage.goTo(current-1);});
  replay.addEventListener('click',event=>{event.stopPropagation();notice(words.resumed,false);stage.goTo(0);});

  function beginPlayback(){
    if(disposed||started)return;started=true;loading.remove();
    root.setAttribute('aria-busy','false');stage.start();
    if(resumeIndex>0)notice(words.resumed);
    if(segment)playSegment(segment,loop);
  }
  function dispose(){
    if(disposed)return;disposed=true;stopWatch();
    doc.removeEventListener('visibilitychange',visibility);
    video.pause();video.removeAttribute('src');if(filmRequested)video.load?.();
    scenes.dispose();stage.dispose();
  }
  function finish(){if(disposed)return;clearTimeout(timer);dispose();onComplete({chosen,pickedThisRun});}
  readText.addEventListener('click',beginPlayback);
  function leaveToTitle(){if(disposed)return;sound?.stop();clearTimeout(timer);dispose();onCancel();}
  back.addEventListener('click',leaveToTitle);
  leave.addEventListener('click',event=>{event.stopPropagation();leaveToTitle();});
  // The text never waits long for the picture: eight seconds, then read anyway.
  const timer=setTimeout(beginPlayback,8000);
  const pictures=scenes.preload();
  void pictures.ready.then(()=>disposed||started||resumeIndex>0?null:scenes.warm()).then(beginPlayback);void pictures.all.then(loadFilm);
  return {dispose(){clearTimeout(timer);dispose();},root,video,stage};
}
