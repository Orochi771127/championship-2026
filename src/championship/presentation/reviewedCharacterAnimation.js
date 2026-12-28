import { arenaBlowsToTry } from './dataArena/dataArenaMoveBlows.js';
// Presentation adaptation of selected original artwork. The simulation remains
// the sole action, damage, death and clock authority. No new ticker or store.
export const REVIEWED_DIRECTIONS = Object.freeze(['D','DR','R','UR','U','UL','L','DL']);
const mainAliases = [
  ['idle'], ['weak_idle','weakened_idle','weak'], ['move'], ['run','move'],
  ['capture_bounce','hop','idle'], ['release_fall_land','drop','fall','idle'], ['hurt'],
  ['melee'], ['melee'], ['ranged','melee'], ['ranged'], ['picked_up','pickup','carried','lift','idle'],
  ['weak_move','weakened_walk','weak_walk','move'], ['sleep','rest'], ['eat'], ['down','down_ko'],
  ['bound_idle','idle'], ['bound_weak_idle','bound_weakened_idle','weak_idle','idle'],
  ['bound_walk','bound_move','move'], ['bound_fast_move','bound_run','bound_walk','move'],
  ['bound_bounce','bound_reaction','bound_struggle','idle'], ['bound_struggle','bound_idle','idle'],
  ['bound_weak_walk','bound_slow_move','bound_move','move'], ['bound_sleep','sleep','rest'],
  ['bound_eat','bound_eat_gesture','eat'], ['bound_down','down'], ['knockback','hurt'],
  ['guard','attention_hold','idle'], ['petted_satisfied','satisfied','pleased','happy','idle'],
  ['adverse_reaction','unhappy','refusal','idle'], ['training','positive_reaction','happy','idle'],
  ['displeased_refusal','refusal','unhappy','idle'], ['startled','attention_hold','idle'],
  ['victory','happy','positive_reaction','idle'], ['hurt'], ['ranged','melee'], ['hurt'], ['hurt'], ['hurt'], ['guard','idle']
];
const subAliases = [ ['neutral','idle'], ['weak','weak_idle','idle'], ['attack','melee'], ['hurt','hit'],
  ['sleep','rest'], ['down'], ['neutral','idle'], ['satisfied','pleased','happy','idle'],
  ['unhappy','refusal','idle'], ['victory','happy','positive_reaction','idle'], ['rest','idle'], ['weak','idle'], ['refusal','unhappy','idle'] ];

// Explicit reviewed same-character vocabulary. These are caller adaptations,
// not new drawings, new effects or inferred original pose equivalence.
const semanticVariants=Object.freeze({
  idle:['idle','hover_idle'], weak:['weak','weak_idle','weakened_idle','weakened_idle_walk'],
  weak_idle:['weak_idle','weakened_idle','weakened_idle_walk'],
  move:['move','locomotion','flipper_crawl','hover_move','swim_move','slow_glide'],
  run:['run','fast_locomotion','fast_flight','fast_hover','fast_swim','spring_dash','fast_low_shuffle','fast_short_step_dash','run_wing_assisted','slime_bounce','flight'],
  weak_move:['weak_move','weak_step','weak_glide','weak_locomotion','weakened_locomotion','weak_short_shuffle','weakened_idle_walk'],
  weak_walk:['weak_walk','weak_move','weak_step','weak_glide','weak_locomotion','weakened_locomotion','weak_short_shuffle','weakened_idle_walk'],
  melee:['melee','melee_body_lunge','melee_horn_ram','tackle','melee_body_shove','melee_claw_swipe'],
  ranged:['ranged','ranged_release','shoot_pollen','shoot_gem_palm','shoot_mouth_release','shared_body_forward_release'],
  eat:['eat','eat_mime','eat_context'], down:['down','down_ko','faint'],
  bound_fast_move:['bound_fast_move','bound_run','bound_fast_shuffle','bound_spring_dash','bound_fast_step','bound_short_shuffle','bound_move'],
  bound_weak_walk:['bound_weak_walk','bound_weak_shuffle','bound_weak_move','weak_bound_move','weak_bound_walk','weak_bound_short_shuffle'],
  bound_walk:['bound_walk','bound_move','bound_shuffle','bound_short_shuffle'],
  bound_weak_idle:['bound_weak_idle','bound_weakened_idle','weak_bound_idle']
});
const individualAttackAliases=Object.freeze({
  GR31:{7:'beak_attack',8:'talon_attack',9:'wing_bash',10:'gust',35:'gust',sub2:'beak_attack'},
  GR33:{7:'paw_swipe',8:'pounce',9:'shoulder_bump',10:'bell_pulse',35:'bell_pulse',sub2:'paw_swipe'},
  GR36:{7:'paw_swipe',8:'pounce',9:'tail_sweep',10:'ice_breath',35:'ice_breath',sub2:'paw_swipe'},
  GR37:{7:'attack_paw_swipe',8:'attack_leaping_forepaw_strike',9:'attack_low_body_charge',10:'shoot_mouth_release',35:'shoot_mouth_release',sub2:'attack_paw_swipe'}
});

export function reviewedNumericClip(document, side, id) {
  // An action whose delivery is incomplete (e.g. an effect delivered only as a recipe)
  // keeps its original route; no alias may stand in for it.
  if (document.nativeFallback?.includes(`${side}:${id}`)) return null;
  const direct =document.clips.find(c=>c.mode===side && c.id===`${side}:${id}`);
  if (direct) return {clip:direct, alias:false,mappingEvidence:'EXPLICIT_NUMERIC_SELECTION'};
  const context=document.clips.find(c=>c.mode===side&&c.source?.sourceContextIds?.includes(id));
  if(context)return {clip:context,alias:true,mappingEvidence:'SOURCE_AUTHORED_CONTEXT_ALIAS'};
  const individual=individualAttackAliases[document.displayCode]?.[side==='sub'?'sub'+id:id];
  if(individual){
    const clip=document.clips.find(c=>c.mode==='main'&&c.action===individual);
    if(clip)return {clip,alias:true,mappingEvidence:'INDIVIDUAL_REVIEWED_ACTION_CALLER_ADAPTATION'};
  }
  const aliases = (side==='sub'?subAliases:mainAliases)[id];
  if (!aliases) return null;
  // Reuse actual approved semantics. This is an authored caller mapping, never
  // a claim of 53 distinct drawings or exact original pose equivalence.
  for (const action of aliases) {
    const variants=semanticVariants[action]??[action];
    const clip = variants.map(name=>document.clips.find(c=>c.mode===side&&c.action===name)
      ??document.clips.find(c=>c.mode==='main'&&c.action===name)).find(Boolean);
    if (clip) return {clip,alias:true,mappingEvidence:'SAME_CHARACTER_REVIEWED_SEMANTIC_ALIAS'};
  }
  return null;
}

// Hunt motion (Owner 2026-11-03): a partner that walks, runs or struggles in
// Hunt never stands on one drawing. When the numeric route lands on a clip with
// a single drawing, the same character's own animated move (for walking) or
// struggle/hurt (for a bound struggle) plays instead, looped. Hunt only.
export const HUNT_MOVE_SEQUENCES = Object.freeze([2, 3, 12, 18, 19, 22]);
export const HUNT_STRUGGLE_SEQUENCES = Object.freeze([20, 21]);
// Fleeing and bound-escape sequences play 1.6x faster than their walk.
export const HUNT_RUN_SEQUENCES = Object.freeze([3, 19, 21]);
export const HUNT_RUN_RATE = 1.6;
// A walk or run drawing keeps pace with the body (grounding batch 4, 2026-11-30). The fixed clock
// slid the feet of a sprinting partner and blurred a jogging one. Travel speeds measured on the
// damp and forest gates (world px per second, median, middle half): walk (2) 58 (52-69), slow
// walk (12) 19, flee (3) 106 (71-119). The clip clock scales with the partner's own speed,
// limited so an odd frame never races or freezes the drawing.
export const HUNT_STRIDE_SPEED = Object.freeze({ 2: 58, 3: 106, 12: 19 });
export const HUNT_STRIDE_LIMITS = Object.freeze({ 2: Object.freeze([0.8, 1.25]), 3: Object.freeze([0.75, 1.35]), 12: Object.freeze([0.8, 1.25]) });
export function huntClipRate(sequenceId, speed = null) {
  const base = HUNT_RUN_SEQUENCES.includes(sequenceId) ? HUNT_RUN_RATE : 1;
  const reference = HUNT_STRIDE_SPEED[sequenceId];
  if (!reference || !Number.isFinite(speed) || speed <= 0) return base;
  const [low, high] = HUNT_STRIDE_LIMITS[sequenceId];
  return base * Math.min(high, Math.max(low, speed / reference));
}
export const reviewedClipDrawings = (clip) => new Set((clip?.frames ?? []).map((frame) => frame.assetId)).size;
export function reviewedHuntMotionClip(document, side, id) {
  const binding = reviewedNumericClip(document, side, id);
  if (!binding || side !== 'main' || reviewedClipDrawings(binding.clip) > 1) return binding;
  // Numeric deliveries name clips by sequence (walk 2, run 3, hurt 6, knockback 26);
  // labelled ones by action. Both are the same character's own drawings.
  const struggle = HUNT_STRUGGLE_SEQUENCES.includes(id);
  if (!struggle && !HUNT_MOVE_SEQUENCES.includes(id)) return binding;
  const numeric = struggle ? [21, 20, 6, 26, 7] : [2, 3, 12, 18, 19];
  const named = struggle ? ['bound_struggle', 'hurt', 'knockback', 'melee'] : ['move', 'run', 'weak_move'];
  const candidates = [...numeric.map((n) => (c) => c.id === `main:${n}`),
    ...named.flatMap((action) => (semanticVariants[action] ?? [action]).map((name) => (c) => c.action === name))];
  for (const matches of candidates) {
    const clip = document.clips.find((c) => c.mode === 'main' && matches(c) && reviewedClipDrawings(c) > 1);
    if (clip) return { clip: { ...clip, loop: true, neutralReturn: null }, alias: true, mappingEvidence: 'HUNT_MOTION_ANIMATED_ALIAS' };
  }
  return binding;
}

export function reviewedArenaClip(document, action, direction) {
  return document.clips.find(c=>c.mode==='arena' && c.action===action && c.direction===direction) ?? null;
}

export function reviewedArenaKoClip(document){
 // Public manifests carry the same binding hash as bindingSha256.
 const approval=document.rootArenaContextApproval,binding=approval?.approvalSha256??approval?.bindingSha256;
 if(approval?.scope!=='Arena_KO_STATIC_UNBOUND_ONLY'||!binding)return null;
 return document.clips.find(c=>c.id==='arena:ko'&&c.mode==='arena'&&c.action==='ko'
  &&c.source?.authorizedContext===approval.scope&&(c.source.approvalSha256??c.source.bindingSha256)===binding)??null;
}

// Inventory only: a numeric reviewed Main15 contract may have no action label.
// Discovery never grants reuse in another mode.
export function reviewedKoCandidateClips(document){
 const numeric=reviewedNumericClip(document,'main',15)?.clip;
 const named=document.clips.filter(c=>c.mode==='main'&&!String(c.action).includes('bound')&&/down|inactive|faint|ko/i.test(String(c.action)));
 return [...new Set([...(numeric?[numeric]:[]),...named])].map(clip=>({clip,
  discovery:clip===numeric?'REVIEWED_NUMERIC_MAIN15_CONTRACT':'AUTHORED_ACTION_LABEL',arenaReuseApproved:false}));
}

export function sampleReviewedClip(clip, elapsedMs, {holdFirst=false,terminal=false}={}) {
  if (!clip?.frames?.length || !Number.isFinite(elapsedMs) || elapsedMs<0) return null;
  const total=clip.frames.reduce((n,f)=>n+f.durationMs,0);
  if(clip.neutralReturn && elapsedMs>=clip.neutralReturn.afterHoldMs && !terminal)
    return {assetId:clip.neutralReturn.assetId,frameIndex:clip.frames.length,clipId:clip.id,complete:true,totalMs:total,neutralHold:true};
  let t=holdFirst||terminal?0:clip.loop?elapsedMs%total:Math.min(elapsedMs,total-0.000001);
  // Tick-to-ms division and modulo can land a few ulps below an exact boundary.
  // Keep Q12 sub-ticks intact while selecting the new drawing on that boundary.
  const epsilon=Number.EPSILON*Math.max(1,elapsedMs,total)*8;
  if(clip.loop&&total-t<=epsilon)t=0;
  let index=0;
  for (;index<clip.frames.length-1;index++) {
    if (t<clip.frames[index].durationMs-epsilon) break;
    t-=clip.frames[index].durationMs;
  }
  return {...clip.frames[index],frameIndex:index,clipId:clip.id,complete:!clip.loop&&elapsedMs>=total,totalMs:total};
}

// A Main15-only art decision can retain the authored falling transition before
// holding its approved final pose. Sub, bound Main25, Arena and ordinary preview
// sampling keep their existing contracts. The owner still decides when KO ends.
export function sampleReviewedCharacterClip(document,side,sequenceId,clip,elapsedMs,options={}) {
  if(!Number.isFinite(elapsedMs)||elapsedMs<0)return null;
  const policy=document.main15Terminal;
  if(!options.terminal||side!=='main'||sequenceId!==15||!policy)
    return sampleReviewedClip(clip,elapsedMs,options);
  const index=policy.frameIndex;
  if(policy.scope!=='MAIN15_UNBOUND_ONLY'||policy.clipId!==clip?.id
    ||!Number.isInteger(index)||index<0||!clip.frames[index]
    ||clip.frames[index].assetId!==policy.assetId)
    throw Error('REVIEWED_MAIN15_TERMINAL_POLICY_MISMATCH');
  const transitionMs=clip.frames.slice(0,index).reduce((n,f)=>n+f.durationMs,0);
  // A native one-shot stops with elapsedQ12 reset. Its inactive sample proves
  // the transition has finished; never rewind the pose on later render calls.
  const time=options.nativeActive===0||options.holdFirst?transitionMs:elapsedMs;
  const prefix={...clip,frames:clip.frames.slice(0,index+1),loop:false,neutralReturn:null};
  const sample=sampleReviewedClip(prefix,time);
  return sample?{...sample,terminal:true,phase:time<transitionMs?'KO_TRANSITION':'KO_TERMINAL_HOLD'}:null;
}

export function reviewedDirection(x,y,previous='D') {
  if (!Number.isFinite(x)||!Number.isFinite(y)||Math.hypot(x,y)<0.001) return previous;
  return ['R','DR','D','DL','L','UL','U','UR'][(Math.round(Math.atan2(y,x)/(Math.PI/4))+8)%8];
}

// Event ids are scoped to this actor. Duplicated releases cannot restart an
// animation, and a release from an older cast cannot replace a newer cast.
/** The drawn blow of a contact move, or the nearest one this body has; null when it has none (it plays its own melee clip). */
function blowClip(document, { pose, blow }, direction) {
  for (const near of arenaBlowsToTry(blow)) { const clip = reviewedArenaClip(document, `${pose}-${near}`, direction); if (clip) return clip; }
  return null;
}
export function createReviewedArenaPlayback(document,{reducedMotion=false,nativeFallback=true,flightArt=null}={}) {
  const terminalClip=reviewedArenaKoClip(document);
  // A supplied Arena faint timeline is a separate source contract from the
  // legacy approval for reusing one General down pose. Only explicit source
  // sets opt in; existing characters retain their current KO behavior.
  const sourceStates=document.arenaSourcePlayback?.version===1;
  const sourceFaint=heading=>{
    if(!sourceStates||document.arenaSourcePlayback.faint!==true)return null;
    const clip=reviewedArenaClip(document,'faint',heading);
    // The selected public document contains presentation fields only. Source
    // research metadata is checked offline and must not be needed at runtime.
    return clip?.action==='faint'&&clip.loop===false&&clip.frames.length>0?clip:null;
  };
  // With the original atlas retired there is no native sequence 15 to fall back
  // to: an unapproved KO holds the last hurt key of the current heading instead.
  const hurtHold=direction=>{
    const hurt=nativeFallback||terminalClip?null:reviewedArenaClip(document,'hurt',direction);if(!hurt)return null;
    const last=hurt.frames.length-1;
    return {...hurt.frames[last],frameIndex:last,clipId:hurt.id,complete:true,terminal:true,action:'ko',phase:'KO_HURT_HOLD_NO_APPROVED_KO',direction,actionId:null};
  };
  let cast=null,lastId=-1,direction='D',stateKey=null,start=0,ko=false,koStarted=null,hurtStarted=null,hurtDirection='D',wasHurt=false,aimed=null;
  // Walking advances on an accumulated phase so a cadence (moveRate) change never jumps frames.
  let movePhaseMs=0,lastTime=null;
  // Source-event clips keep the attachment available during windup: the scene
  // consumes CAST_RELEASE before its next actor update. This is a position, not
  // a second damage/FX event. Existing clips retain their single-key behavior.
  // A declared key of zero has no lead-in. Start its full first frame at CAST_RELEASE.
  const sourceBoundary=clip=>clip?.release?.alignSourceEvent===true&&Number.isSafeInteger(clip.release.frameIndex)
    &&clip.release.frameIndex>=0&&clip.release.frameIndex<clip.frames.length;
  // Calibrated source poses may have different pivots. Their per-event socket
  // is measured from that pivot, including authored event translation. Keep
  // this opt-in: legacy clips continue to use the single clip-relative point.
  const releaseFor=(clip,index)=>{
    const frame=clip.frames[index],point=frame?.releasePoint;
    return {frameIndex:clip.release.frameIndex,point:sourceBoundary(clip)&&frame?.preserveAuthoredPose
      &&Array.isArray(point)&&point.length===2&&point.every(Number.isFinite)?point:clip.release.point,...(Array.isArray(clip.release.points)?{points:clip.release.points}:{})};
  };
  const withRelease=(clip,sample)=>({...sample,release:clip.release&&(sourceBoundary(clip)||sample.frameIndex===clip.release.frameIndex)
    ?releaseFor(clip,sample.frameIndex):null});
  return Object.freeze({
    // CAST effects are consumed before the next actor sample. Read the new
    // heading's authored socket without advancing or replacing playback state.
    castAttachment(event) {
      if(event?.type!=='CAST'||!Number.isFinite(event.angle))return null;
      const heading=reviewedDirection(Math.cos(event.angle),Math.sin(event.angle));
      const clip=reviewedArenaClip(document,['LUNGE','MELEE'].includes(event.moveType)?'melee':'ranged',heading);
      if(!sourceBoundary(clip)||!clip.frames[0]?.preserveAuthoredPose)return null;
      return {assetId:clip.frames[0].assetId,release:releaseFor(clip,0)};
    },
    observe(event) {
      if (event?.type === 'CAST_INTERRUPTED') {
        if (cast?.id === event.actionId) cast = null;
        if (Number.isSafeInteger(event.actionId)) lastId = Math.max(lastId, event.actionId);
        return;
      }
      if (!['CAST','ULT_CAST','CAST_RELEASE'].includes(event?.type)||!Number.isSafeInteger(event.actionId)||!Number.isFinite(event.t)) return;
      if (event.actionId<lastId) return;
      if(event.actionId>lastId) {lastId=event.actionId;cast={id:lastId,startedAt:event.t,releasedAt:null,angle:event.angle,moveId:event.moveId,moveType:event.moveType,
        // 3v3 trial (RELAY_3V3_PB_TRIAL_20261130): the scene may name the pose ('melee' | 'ranged' | 'special'); a set that
        // lacks it falls back to the melee/ranged choice by move type. Absent, playback is exactly as before.
        pose:['melee','ranged','special'].includes(event.pose)?event.pose:null,
        // ...and may hold the fighter's own charge loop through the windup (a reference move that opens on Charge).
        windupPose:event.windupPose==='charge'?'charge':null};}
      if(event.type==='CAST_RELEASE'&&cast?.releasedAt===null) cast.releasedAt=event.t;
    },
    // 3v3 trial: a combo's next swing replays the attack from its release key (each claw strike reads as a swing).
    restrike(time, actionId = cast?.id) {if(cast && cast.id === actionId && cast.releasedAt !== null && Number.isFinite(time)){cast.releasedAt=time;cast.finishedAt=null;}},
    reset() {flightArt?.reset();cast=null;lastId=-1;stateKey=null;ko=false;koStarted=null;hurtStarted=null;wasHurt=false;movePhaseMs=0;lastTime=null;},
    sample({time,hp,vx=0,vy=0,facing=1,hit=false,attack=false,castId=null,sourceCastId=null,angle=null,moveRate=1,victory=false,hold=false,completeMove=false,hitTime=null,sustainActionId=null,frontGesture=null,flight=null,turn=null}) {
      if(!Number.isFinite(time))throw Error('REVIEWED_ARENA_TIME');
      const dt=lastTime===null?0:Math.max(0,time-lastTime);lastTime=time;
      if(hp<=0){if(!ko)koStarted=time;ko=true;cast=null;}
      else if(ko){ko=false;koStarted=null;stateKey=null;} // only actual simulation liveness clears KO
      if(ko&&sourceFaint(direction)){
        const clip=sourceFaint(direction),elapsed=Math.max(0,(time-koStarted)*1000);
        const sample=sampleReviewedClip(clip,reducedMotion?Number.MAX_SAFE_INTEGER:elapsed);
        return {...sample,terminal:sample.complete,action:'ko',phase:sample.complete?'KO_SOURCE_HOLD':'KO_SOURCE_TRANSITION',direction,actionId:null};
      }
      if(ko)return terminalClip?{...sampleReviewedClip(terminalClip,0,{terminal:true}),terminal:true,action:'ko',phase:'KO_STATIC_HOLD',direction,
        authoredHeading:terminalClip.direction,actionId:null}:hurtHold(direction)??{fallbackSequenceId:15,terminal:true,direction,actionId:null};
      // Victory faces the camera and plays a 'win' clip once (else the ranged clip), holding its last key.
      if(victory){
        cast=null;direction='D';aimed=null;
        const action=reviewedArenaClip(document,'win','D')?'win':'ranged',clip=reviewedArenaClip(document,action,'D');
        if(stateKey!=='WIN'){stateKey='WIN';start=time;}
        if(!clip)return {fallbackSequenceId:33,direction,action:'win',phase:'WIN',actionId:null,release:null};
        const sample=sampleReviewedClip({...clip,loop:false,neutralReturn:null},reducedMotion?Infinity:(time-start)*1000);
        return {...withRelease(clip,sample),direction,action,actionId:null,phase:'WIN'};
      }
      const aim=cast && Number.isFinite(cast.angle)?cast.angle:angle;
      if(aimed!==null){direction=aimed;aimed=null;} // a turn lasts only while the move asks for it
      direction=Number.isFinite(aim)&&cast?reviewedDirection(Math.cos(aim),Math.sin(aim),direction)
        :reviewedDirection(vx,vy,Math.abs(vx)+Math.abs(vy)<0.001?direction:facing>0?'R':'L');
      if (completeMove && cast?.finishedAt != null && time > cast.finishedAt) cast = null;
      if (Number.isFinite(hitTime) && (hurtStarted === null || hitTime > hurtStarted)) {
        hurtStarted = hitTime;
        hurtDirection = direction;
      } else if (hit && !wasHurt && !Number.isFinite(hitTime)) { hurtStarted = time; hurtDirection = direction; }
      wasHurt=hit;
      // A move that carries or turns its body names the way the body looks by now: the same pose, from its own drawing of that side.
      const turned=Number.isFinite(turn)?reviewedDirection(Math.cos(turn),Math.sin(turn)):null;
      let action='move',elapsed=0,holdFirst=Math.hypot(vx,vy)<2;
      const hurt=reviewedArenaClip(document,'hurt',hurtDirection);
      const hurtDuration=hurt?.frames.reduce((n,f)=>n+f.durationMs,0)??0;
      if(hurtStarted!==null && ((time-hurtStarted)*1000<hurtDuration||hit&&hurt?.neutralReturn)){
        // A non-interrupting impact briefly shows the defender's hit key, then resumes the committed swing.
        if (completeMove && cast?.releasedAt != null) cast.releasedAt += Math.min(dt, Math.max(0, time - cast.releasedAt));
        direction=hurtDirection;action='hurt';elapsed=(time-hurtStarted)*1000;holdFirst=false;
      } else if (frontGesture) {
        const gestureDirection = turned ?? frontGesture.direction ?? 'D';
        const clip = blowClip(document, frontGesture, gestureDirection)
          || reviewedArenaClip(document, frontGesture.pose, gestureDirection) || reviewedArenaClip(document, "move", gestureDirection);
        if (clip?.frames.length) {
          const index = Math.min(clip.frames.length - 1, Math.round(frontGesture.phase * (clip.frames.length - 1)));
          return {...clip.frames[index], frameIndex:index, clipId:clip.id, action:clip.action, direction:gestureDirection,
            actionId:frontGesture.actionId, phase:'FRONT_GESTURE', release:null, complete:false};
        }
      } else if(cast) {
        if(turned){aimed=direction;direction=turned;}
        const typeAction=['LUNGE','MELEE'].includes(cast.moveType)?'melee':'ranged';
        // The named pose is used only when its clip declares its release key; otherwise the type's clip keeps the
        // release key on the release event (alignment beats variety).
        const castAction=cast.pose&&sourceBoundary(reviewedArenaClip(document,cast.pose,direction))?cast.pose:typeAction;
        // A sustained move (a beam) holds its release key while it lasts: the clip resumes from release when it ends.
        if(hold&&cast.releasedAt!==null)cast.releasedAt=time;
        const windupClip=cast.releasedAt===null&&cast.windupPose?reviewedArenaClip(document,cast.windupPose,direction):null;
        if(windupClip){
          const key='windup/'+cast.id+'/'+direction;if(stateKey!==key){stateKey=key;start=time;movePhaseMs=0;}
          const sample=sampleReviewedClip(windupClip,reducedMotion?0:Math.max(0,(time-cast.startedAt)*1000));
          return {...sample,release:null,direction,action:cast.windupPose,actionId:cast.id,phase:'WINDUP'};
        }
        const sourceCast=sourceBoundary(reviewedArenaClip(document,castAction,direction));
        if(cast.releasedAt===null && castId!==cast.id && !(sourceCast&&sourceCastId===cast.id)){cast=null;}
        else {
          action=castAction;
          const clip=reviewedArenaClip(document,action,direction);
          const aligned=sourceBoundary(clip);
          const releaseStart=aligned?clip.frames.slice(0,clip.release.frameIndex).reduce((n,f)=>n+f.durationMs,0):clip?.frames[0]?.durationMs??0;
          // The simulation owns release time. Play source windup in order, hold
          // its last key if necessary, and start the declared event on release.
          elapsed=cast.releasedAt===null?(aligned?Math.min(Math.max(0,time-cast.startedAt)*1000,Math.max(0,releaseStart-1e-6)):0)
            :releaseStart+(time-cast.releasedAt)*1000+(aligned?1e-7:0);
          holdFirst=cast.releasedAt===null&&!aligned;
          if (cast.releasedAt !== null) {
            const total = clip?.frames.reduce((n, f) => n + f.durationMs, 0) ?? 0;
            if (completeMove && clip && sustainActionId === cast.id) {
              // Allow the attack to travel. Reserve its final recovery key until contact or a miss.
              const tail = clip.frames.at(-1).durationMs;
              const beforeRecovery = Math.max(releaseStart, total - tail - 0.001);
              if (elapsed > beforeRecovery) {
                cast.releasedAt += (elapsed - beforeRecovery) / 1000;
                elapsed = beforeRecovery;
              }
            } else if (elapsed >= total) {
              if (completeMove && total > 0) {
                elapsed = total - 0.001;
                cast.finishedAt ??= time;
              } else cast = null;
            }
          }
        }
      } else if(attack) {action='ranged';holdFirst=false;}
      if(!cast&&action!=='hurt'&&!attack){
        action=sourceStates&&document.arenaSourcePlayback.idle===true&&holdFirst
          &&reviewedArenaClip(document,'idle',direction)?'idle':'move';
        if(action==='idle')holdFirst=false;
      }
      // In the air (wingFlightArt.js) its own wing-beating drawings stand in for the walk and the standing pose.
      const flying=flight&&flightArt&&!cast&&action!=='hurt'?flightArt.sample(flight,direction,time,reducedMotion):null;
      if(flying){stateKey=null;return {...flying,direction,actionId:null,release:null};}
      const key=action+'/'+direction;
      if(stateKey!==key){stateKey=key;start=time;movePhaseMs=0;}
      else if(action==='move')movePhaseMs+=dt*1000*(Number.isFinite(moveRate)&&moveRate>0?moveRate:1);
      const clip=reviewedArenaClip(document,action,direction);
      if(!clip)return {missing:`arena/${direction}/${action}`,direction,actionId:cast?.id??null};
      if(action==='move')elapsed=movePhaseMs;
      else if(action==='idle'||!cast&&attack)elapsed=(time-start)*1000;
      const sample=sampleReviewedClip(clip,reducedMotion && !(completeMove && cast?.releasedAt != null)?0:Math.max(0,elapsed),{holdFirst});
      return {...withRelease(clip,sample),direction,action,actionId:cast?.id??null,phase:completeMove&&action==='hurt'?'HURT':cast?(cast.releasedAt===null?'WINDUP':'RELEASE'):action.toUpperCase()};
    }
  });
}
