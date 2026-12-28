// Auto's native effect pool owns motion and contact. Keys are battle records in Auto mode.
import {createMoveAtlas} from '../moveAtlas.js';
import {createPbPartLibrary, releasePbMoveParts} from '../dataArena/dataArenaPbPartLibrary.js';
import {moveVfxSignature} from '../vfx/moveVfxSignatures.js';
import {BATTLE_FX_PALETTES} from './battleFxPalettes.js';
import {autoMoveBindings} from './autoMoveBindings.js';
import {CROWN_WAVE_MOVE, CROWN_WAVE_PACK, createCrownWaves} from './autoCrownWave.js';
import {createSignatureShows} from './autoSignatureShow.js';
import {autoMoveShowPacks, autoMoveShowPacksOf, createAutoMoveShows, isAutoMoveSheet} from './autoMoveShows.js';
import {loadSignatureShows, SIGNATURE_SHOW_MOVES, signatureShowMovesOf, signatureShowPacks} from '../signatureShows/index.js';
import {CLEAR_HIT, createClearHits} from './clearHits.js';

const BLOCKED = 0x12e; // the battle's own burst for a blow that does nothing: no mark and no number stand in for it
const records = new Map([...autoMoveBindings.keys()].map(key => [key, key]));
const bodyAnchors = new Map([
  ['caster_head', [0.12, 0.82]], ['caster_shoulder', [0.22, 0.66]],
  ['caster_limb', [0.35, 0.46]], ['caster_front_foot', [0.30, 0.12]],
  ['caster_body', [0.10, 0.48]], ['target_body', [0, 0.45]]
]);

function project(point, rect, scale) {
  return {x:rect.x+point[0]/4096*scale, y:rect.y+(point[1]-point[2])/4096*scale};
}

// BATTLE_PACE_20261216 (Owner: 「閃一下就沒了，技能都沒有完整放完」): a contact clip plays its whole
// authored length (a basic bite is 500-556 ms; it used to be squeezed into 365 ms and faded from its
// first frame). The sheets thin out by themselves, so only the last quarter fades.
const tailFade = progress => progress < 0.75 ? 1 : 1 - ((progress-0.75)/0.25)**2;

// Verified against the fist clips in normal-pixel-recipes.csv. Only these
// contacts share a frame with the old 0x5101 punch in a live normal battle.
const overlappingFists = new Set([71, 72, 255, 279, 283, 433, 457, 470, 533, 550, 573]);
// These additional punches use a separate lead-in. In particular, 580
// completes its 0x5101 before impact. It must keep the full lead-in.
const fistContacts = new Set([...overlappingFists,171,254,256,324,551,580]);
// The pack's authored fist width and pivot locate the hand along the
// caster-to-contact axis. The normal move signature still owns the element.
const handParts = {
  dark:  {pack:'wraith', clip:'knuckle', width:53, pivot:26},
  fire:  {pack:'forge', clip:'blaze-fist', width:49, pivot:28},
  ice:   {pack:'glacier', clip:'rime-fist', width:62, pivot:31},
  metal: {pack:'alloy-mill', clip:'gauntlet', width:54, pivot:28},
  earth: {pack:'martial', clip:'drive', width:78, pivot:46}
};
function handPart(key) {
  if (!fistContacts.has(key) || overlappingFists.has(key)) return null;
  return handParts[moveVfxSignature(key).paletteKey];
}
// Each of these has a beam-only sheet and a native ray made of 0x9601/0x9604.
const singleBeamHits = new Map([[215, 'FIRE'], [227, 'MOON'], [280, 'FIRE'], [284, 'FIRE']]);
// These beam sheets own only travel. Keep the authored impact frame, shake
// and native lead-in. Replace just the oversized contact piece on a hit.
const stoppedBeams = new Set([94,128,167,201,203,274,338,350,389,438]);
// These 29 normal records have both a beam and a contact clip baked
// from the PB parts. Learned arena records keep their own art and pivots.
const pairedBeam = key => key >= 338 && key < 623 && autoMoveBindings.get(key)?.family === 'beam';
// The extra ray here is a sequence of sibling sprites, not a second
// moving contact probe. Two-probe sweeps (e.g. 423) retain both rays.
const duplicateRays = new Map([
  [519,0x0c00],[537,0x0c00],[558,0x0c00],[569,0x0c00],[572,0x0c00],[609,0x0c00],
  [549,0x9700],[561,0x9700],[463,0x9600],[591,0x7f00]
]);
// BEAM_ONE_RAY_20261217 (Owner: 「好像兩個區塊」): these banks fire one straight ray from two probes. Cell 1 stays
// at the mouth, cell 2 flies 162 native px along one line (measured over every cast; it never sweeps), and cell 4
// is the mouth part of the same ray. The sheet already paints the whole ray, so only cell 2 gets one: drawn from
// both, a short second flame stuck out of the mouth. The ray also stops at what it hits and goes out once that
// target is thrown clear, instead of running on past an empty spot. Rays that do turn (bank 0x96) are not here.
const straightRayBanks = new Set([0x0c,0x0d,0x7e,0x7f,0x8a,0x92]);
const straightPart = o => o && autoMoveBindings.get(o.moveId)?.family === 'beam' && straightRayBanks.has(o.selector >> 8)
  ? o.selector & 255 : 0;
const RAY_HOLD_MS = 260, RAY_OUT_MS = 180; // after the hit: stay for the blow, then go out
// Effects that only dress a hit never move a ray's end.
const beamFinishers = new Map([
  [94,  {element:'WIND', packs:['wind'], draw:drawFunnel}],
  [167, {element:'WIND', packs:['wind'], draw:drawFunnel}],
  [274, {element:'FIRE', packs:['forge'], draw:drawSolarBurst}],
  [128, {element:'ICE', packs:['glacier'], draw:drawSnowCrystals}],
  [170, {element:'SUN', packs:['flight','firebird'], draw:drawDawnPlumes}],
  [176, {element:'FIRE', packs:['forge'], draw:drawRoar}],
  [201, {element:'WATER', packs:['tidal'], draw:drawResonance}],
  [203, {element:'WATER', packs:['tidal'], draw:drawInkPool}],
  [208, {element:'EARTH', packs:['granite','psion'], draw:drawStoneSeal}]
]);

// The dust a body kicks up as it hits the floor (scripts/vfx/dust): `back` stands behind it, `front` lies before it.
// Three clouds (Owner 2026-12-25: 「要根據每一隻的大小不同」): hatchlings and the extra-small class, humanoid and standard,
// large and giant. `upTo` = the last weight each serves, `px` = its widest frame in art pixels, which opens to `wide` bodies.
export const FALL_DUST = Object.freeze({pack: 'fall-dust', wide: 1.65, ms: 620, slides: 0.5, still: 0.3,
  sizes: Object.freeze([{name: 's', upTo: 0.82, px: 60}, {name: 'm', upTo: 1.08, px: 116}, {name: 'l', upTo: Infinity, px: 162}].map(Object.freeze))});

// Use the same packed, nearest-sampled parts as the PB player. The native
// prelude, contact receipts and individual bodies supply the timing and pose.
const showPacks = new Set(SIGNATURE_SHOW_MOVES.flatMap(signatureShowPacks));
function prepareShow(prepare, key) {
  for (const pack of signatureShowPacks(key)) prepare(pack);
  void loadSignatureShows(key);
}
function prepareParts(prepare, key) {
  if (key === CROWN_WAVE_MOVE) prepare(CROWN_WAVE_PACK);
  prepareShow(prepare, key);
  for (const pack of autoMoveShowPacks(key)) prepare(pack);
  const path = pathArt.get(key);
  if (path) prepare(path.pack);
  const lead = leadArt.get(key);
  if (lead) prepare(lead.pack);
  if (fistContacts.has(key)) {
    prepare('motion-ink');
    const hand = handPart(key);
    if (hand) prepare(hand.pack);
    if (hand?.pack === 'martial' || (!hand && moveVfxSignature(key)?.paletteKey === 'fire')) prepare('forge');
  } else if (beamFinishers.has(key)) {
    for (const pack of beamFinishers.get(key).packs) prepare(pack);
  } else if (singleBeamHits.has(key)) {
    prepare('forge');
    if (key === 227) prepare('nocturne');
  } else if (rosterStrike(key) || key === 337) {
    prepare('motion-ink');
    if (waterTails.has(key) || key === 47) prepare('estuary');
    if (windBeaks.has(key)) prepare('flight');
  }
}

function charge(parts, view, bodies, played) {
  const cue = view.specialPrelude;
  if (!cue || cue.endFrame - cue.frame > 16) return;
  const key = view.nativeLifecycle?.active?.find(a => a.ownerSlot === cue.slot && a.phase === 'PRELUDE')?.moveId;
  const body = bodies?.get(cue.slot);
  if (!body || body.down || !(body.width > 0) || played({slot:cue.slot, moveId:key})) return; // its show has the wind-up
  const t = 1 - (cue.endFrame - cue.frame) / 16;
  const side = Math.sign(body.facing) || 1;
  const x = body.x + side * body.width * (0.46 + 0.12*t*t);
  const y = body.top + body.height * 0.52;
  if (beamFinishers.get(key)?.element === 'WIND' && parts.ready('wind')) {
    parts.draw('wind','rear-ribbons-start',t,x,body.groundY,
      {scale:body.height/115,flip:side,alpha:t,layer:'under'});
  } else if ((singleBeamHits.has(key) || key === 274) && parts.ready('forge')) {
    parts.draw('forge', key === 227 ? 'wisp' : 'cinder-orb', t*0.55, x, y,
      {scale:body.width/70*(0.35 + 0.6*t*t), alpha:t});
  } else if (fistContacts.has(key) && parts.ready('motion-ink')) {
    const palette = BATTLE_FX_PALETTES[moveVfxSignature(key).paletteKey];
    parts.draw('motion-ink','hit-spark',1-t*0.84,x,y,
      {scale:body.width/60*(1-0.45*t), tint:palette.main, flip:side, alpha:t});
  }
}

// PB Hurricane uses independently pivoted wind strips. Only the narrow
// ribbon passes in front of the fighter. Keep the core and dust behind it.
function drawFunnel(parts, accent, t) {
  const {x, groundY, height, width, signature, side, lift} = accent;
  const phase = t < 0.22 ? 'start' : t < 0.72 ? 'loop' : 'end';
  const u = phase === 'start' ? t/0.22 : phase === 'loop' ? (t-0.22)/0.50 : (t-0.72)/0.28;
  const spiral = signature.path === 'spiral';
  const sway = spiral ? Math.sin(Math.PI*2*t)*width*0.16 : 0;
  const scale = Math.max(height,width)*signature.scale/66;
  const alpha = 1-t*t*t;
  const draw = (clip,layer,opacity) => parts.draw('wind',clip+'-'+phase,u,x+sway,groundY,
    {scale,scaleY:scale+lift/96,flip:side,alpha:alpha*opacity,layer});
  parts.draw('wind','ground-dust-'+phase,u,x,groundY,{scale,alpha:alpha*0.85,layer:'under'});
  draw('rear-ribbons','under',1);
  draw('vortex-core','under',0.72);
  return draw('front-ribbons','top',0.95);
}

function drawSolarBurst(parts, accent, t) {
  const {x,y,groundY,width,side} = accent;
  const scale = width/40;
  parts.draw('forge','coal-scar',t,x,groundY,{scale:scale*1.4,alpha:1-t*t,layer:'under'});
  if (t < 0.52) parts.draw('forge','sun-crown',t/0.52,x,y,
    {scale:scale*(0.52+t),alpha:1-t/0.52,layer:'under'});
  return parts.draw('forge','sacred-plume',t,x,y-width*0.40*t*t-accent.lift*0.45,
    {scale,flip:side,alpha:1-t*t});
}

function drawSnowCrystals(parts, {x,y,groundY,width,side}, t) {
  const spread = width*(1-(1-t)**3);
  parts.draw('glacier','frost-crack',t,x,groundY,{scale:width/32,layer:'under',alpha:1-t*t});
  for (const lane of [-1,1]) parts.draw('glacier','snow-star',t,
    x+side*spread*0.55,y+lane*spread*0.48,{scale:width/65,rotation:lane*t*1.3,alpha:1-t*t});
  return parts.draw('glacier','ice-shards',t,x,y,{scale:width/31,flip:side,alpha:1-t});
}

function drawDawnPlumes(parts, {x,y,width,lift}, t) {
  const rise = width*0.38*t*t+lift*0.38;
  parts.draw('flight','plume-burst',t,x,y,
    {scale:width/63*(0.76+0.45*t),tint:0xffda78,layer:'under',alpha:(1-t)**2});
  return parts.draw('firebird','hit-feathers',t,x,y-rise,{scale:width/28,alpha:1-t*t});
}

function drawRoar(parts, {x,y,groundY,width,side}, t) {
  parts.draw('forge','shock-rim',t,x,groundY,
    {scale:width/40*(0.65+1.1*(1-(1-t)**3)),layer:'under',alpha:1-t*t});
  return parts.draw('forge','ember',t,x,y-width*0.36*t*t,{scale:width/40,flip:side,alpha:1-t*t});
}

function drawResonance(parts, {x,y,groundY,width,side}, t) {
  parts.draw('tidal','foam-ring',t,x,groundY,{scale:width/52,layer:'under',alpha:1-t*t});
  const pulse = 1-(1-t)**2;
  return parts.draw('tidal','pulse-hoop',t,x+width*side*pulse*0.45,y,
    {scale:width/45*(0.62+0.78*pulse),flip:side,alpha:1-t*t});
}

function drawInkPool(parts, {x,y,groundY,width,side}, t) {
  parts.draw('tidal','undertow',t,x,groundY,
    {scale:width/72,flip:side,tint:0x7969e9,layer:'under',alpha:1-t*t});
  return parts.draw('tidal','water-star',t,x,y-width*0.46*(1-(1-t)**2),
    {scale:width/55,rotation:t*side*1.4,tint:0x9975ff,alpha:1-t*t});
}

function drawStoneSeal(parts, {x,y,groundY,width}, t) {
  parts.draw('granite','ripple',t,x,groundY,{scale:width/78,layer:'under',alpha:1-t*t});
  return parts.draw('psion','seal',t,x,y,{scale:width/42,alpha:1-t*t});
}

function drawHand(parts, stroke, body, sig, t) {
  // Several point-blank attacks (particularly the flame palm) have the
  // target directly above the caster. Use both axes, not just left/right.
  const {hand, side, point} = stroke;
  const rising = sig.swing === 'up';
  const y = body.top + body.height * (rising ? 0.73 : 0.54);
  const dx = point.x-body.x, dy = point.y-y;
  const angle = Math.atan2(dy,dx*side);
  const reach = Math.hypot(dx,dy);
  const start = Math.min(reach*0.4,body.width*0.35);
  const length = Math.min(body.width*1.55,Math.max(body.width*0.36,reach-start));
  const extension = start + length*(hand.pivot/hand.width)*(1-t*t);
  const lift = rising ? body.height * 0.18 * Math.sin(Math.PI*t) : 0;
  const size = Math.min(body.width,body.height) * sig.scale;
  const thickness = rising ? Math.min(size/105+0.28,length/hand.width) : size/76;
  return parts.draw(hand.pack,hand.clip,t,body.x+Math.cos(angle)*side*extension,
    y+Math.sin(angle)*extension-lift, {flip:side,rotation:side*(angle-(rising?0.42*t:0)),
      scaleX:length/hand.width*(1-0.48*t*t),scaleY:thickness*(1-0.30*t),
      tint:rising ? 0xc7bda9 : 0xffffff,alpha:1-t*t});
}

function drawJab(parts, stroke, bodies, reducedMotion) {
  const {c, age, alternate, fire} = stroke;
  const body = bodies?.get(c.slot), target = bodies?.get(c.targetSlot);
  if (!body || body.down || !target) return false;
  const sig = moveVfxSignature(c.moveId);
  const palette = BATTLE_FX_PALETTES[sig.paletteKey];
  const t = reducedMotion ? 0.12 : age / stroke.duration;
  if (stroke.hand) return drawHand(parts,stroke,body,sig,t);
  const side = stroke.side;
  const handX = body.x + body.width * 0.36 * side;
  const handY = body.top + body.height * (alternate ? 0.42 : sig.swing === 'down' ? 0.60 : 0.53);
  // Strike the near side on the contact frame. Pull back into the arm as
  // the opponent recoils instead of stretching the fist after the opponent.
  const reach = Math.min(body.width * 1.68, Math.max(body.width * 0.42,
    (target.x-handX)*side - target.width*0.25));
  const dx = reach * (1 - t*t*0.85);
  const dy = Math.max(-body.height*0.45, Math.min(body.height*0.45,
    target.top + target.height * 0.48 - handY)) * (1 - t*t);
  const angle = Math.atan2(dy,dx);
  const height = body.width / 52 * sig.scale;
  const length = Math.hypot(dx,dy) / (fire ? 49 : 60);
  const pivot = fire ? 0.6 : 0.64;
  return parts.draw(fire ? 'forge' : 'motion-ink', fire ? 'blaze-fist' : alternate ? 'jab-right' : 'jab-left',
    t, handX + side*dx*pivot, handY + dy*pivot, {flip:side, rotation:angle*side, scaleX:length,
      scaleY:height*(1-0.4*t), tint:fire ? 0xffffff : palette.main, alpha:1-t*t});
}

// Offsetting only the emitter keeps the far end of a sweeping beam locked
// to the live probe, even when it travels past the target after a hit.
function beamStart(body, end, key) {
  const x = body.x, y = body.top + body.height*0.5;
  if (!singleBeamHits.has(key) && !beamFinishers.has(key) && !pairedBeam(key)) return {x,y};
  const dx = end.x-x, dy = end.y-y;
  const ratio = Math.min(0.42, body.width*0.48 / Math.max(1,Math.hypot(dx,dy)));
  return {x:x+dx*ratio, y:y+dy*ratio};
}

// The probe can be more than one body away by the time its contact is
// published. Start on the struck side and leave the flare there on recoil.
function nearSide(caster, target) {
  const y = target.top + target.height*0.5;
  const dx = target.x-caster.x, dy = y-caster.top-caster.height*0.5;
  const distance = Math.max(1,Math.hypot(dx,dy));
  return {x:target.x-dx/distance*target.width*0.32,y:y-dy/distance*target.height*0.28};
}

function contactFlash(atlas, c, bodies, unit, reduced, rect) {
  const caster = bodies?.get(c.slot), target = bodies?.get(c.targetSlot);
  const key = c.moveId, phase = 'contact';
  if (!caster || !target?.width || !atlas.ready(key,phase)) return null;
  // A volley can strike from above or behind. Resolve its actual incoming
  // side from the contact point, without redirecting the projectile.
  const source = rect && c.actorId != null && c.sourcePoint && project(c.sourcePoint,rect,unit);
  const at = nearSide(source ? {x:source.x,top:source.y,height:0} : caster,target);
  const w = atlas.frameWidth(key,phase), h = atlas.frameHeight(key,phase);
  const pivot = atlas.pivot(key,phase);
  const beam = pairedBeam(key);
  const size = beam ? Math.min(unit, target.width*1.12/h, target.width*2.8/w)
    : Math.min(unit, target.height*1.24/h, target.width*1.9/w);
  const side = Math.sign(target.x-(source || caster).x) || 1;
  const duration = atlas.duration(key,phase);
  const x = beam ? at.x - (w*0.5 - pivot.x)*size*side : at.x;
  const y = beam ? at.y - (h*0.5 - pivot.y)*size : at.y;
  return {age:0, duration:reduced ? 155 : duration, draw(t) {
    const progress = reduced ? 0.24 : t;
    const scale = size*(0.83+0.17*Math.sin(progress*Math.PI));
    return atlas.place(c,key,phase,x,y,0,scale,progress*duration,false,false,side,tailFade(progress));
  }};
}

// Only normal roster sheets. Support effects and learned Arena records
// outside this range use a different set of authored scales and pivots.
const rosterSheet = key => key >= 31 && key <= 622;
const rosterStrike = key => rosterSheet(key) && autoMoveBindings.get(key)?.family === 'melee' && !fistContacts.has(key);
// These actors still supply the original flight path and collision probes.
// Give each one an appropriately sized PB part, including the travelling
// heads of multi-point attacks, only while both art sources are available.
const fireMuzzle = {selector:0x6d01, pack:'forge', clip:'cinder-orb', width:72, phase:'travel'};
const pathArt = new Map([
  [183,fireMuzzle],[185,fireMuzzle],[453,fireMuzzle],
  [303,{selector:0x8902, pack:'glacier', clip:'snow-star', width:32, phase:'target_single'}],
  [408,{selector:0x8101, pack:'glacier', clip:'drift', width:70, phase:'target_single'}],
  [305,{selector:0x7f02, pack:'nocturne', clip:'wave-segment', width:90, phase:'target_single'}],
  [534,{selector:0x5f01, pack:'forge', clip:'wisp', width:58, phase:'target_single'}],
  [335,{selector:0x5c01, pack:'nocturne', clip:'hook', width:76, phase:'contact'}],
  [465,{selector:0x8b01, pack:'nocturne', clip:'impact', width:55, phase:'contact'}],
  [579,{selector:0x9401, pack:'granite', clip:'grit-wake', width:87, phase:'contact'}]
]);

function drawPathActor(parts, actor, path, actors, body, rect, unit, progress) {
  const o = actor.origin;
  const at = project(actor.point,rect,unit);
  const flip = (actor.flip & 1) ? -1 : 1;
  if (o.moveId === 408 && (o.selector === path.selector || o.selector === 0x8102)) {
    return parts.draw(path.pack,path.clip,progress,at.x,at.y,
      {scale:body.width/path.width,flip,alpha:o.selector === path.selector ? 0.74 : 0.5});
  }
  if (o.moveId === 305) {
    if (o.selector === 0x7f04 || o.selector === 0x7f01) {
      return parts.draw(path.pack,o.selector === 0x7f04 ? 'eclipse' : 'shiver',
        progress,at.x,at.y,{scale:body.width/92});
    }
    if (o.selector !== path.selector || o.actionId == null) return false;
    const eye = actors.find(({origin:s}) => s?.selector === 0x7f01 && s.actionId === o.actionId &&
      s.slot === o.slot && s.moveId === o.moveId);
    if (!eye?.point) return false;
    const start = project(eye.point,rect,unit);
    const dx = at.x-start.x, dy = at.y-start.y;
    return parts.draw(path.pack,path.clip,progress,start.x+dx/2,start.y+dy/2,
      {scaleX:Math.hypot(dx,dy)/66,scaleY:body.width/path.width,rotation:Math.atan2(dy,dx)});
  }
  return o.selector === path.selector && parts.draw(path.pack,path.clip,progress,at.x,at.y,
    {scale:body.width/path.width,flip});
}
// The generic blue disc can accompany a slash, tackle, claw or kick.
// Keep its lead-in and retire only a sibling of a visible PB action.
const impactDiscs = new Set([0x125,0x126,0x12a,0x12b,0x12d,0x4f01,0x5001,0x5101,0x5201]);
// Only the 46 observed pre-contact discs. Their lifetime and position
// are native, including any invisible wait at scale zero before wind-up.
const leadArt = new Map([
  [[36,38,499], 'grove','leaf-crown',31],
  [[102,134,287,337,359], 'forge','ember',44],
  [[80,234,323], 'estuary','break-foam',40],
  [[152,197,326,426,447,504,584,614], 'psion','star',37],
  [[70,119,175,400,401,575], 'flight','airfoil',29],
  [[263,481], 'glacier','snow-star',23],
  [[454,455,513,547], 'alloy-mill','shock-chip',16],
  [[313,317,344,368,564], 'arc-contact','charge-flecks',53],
  [[44,136,149,292,307,388,445,587], 'nocturne','shiver',32],
  [[451,458], 'granite','shale-spray',62]
].flatMap(([keys,pack,clip,width]) => keys.map(key => [key,{pack,clip,width}])));

function drawLead(parts, actor, recipe, body, rect, unit, t) {
  if (!body?.width || !actor.point || !actor.alpha || !actor.scaleX || !actor.scaleY) return false;
  const at = project(actor.point,rect,unit);
  const pulse = Math.min(1,Math.max(Math.abs(actor.scaleX),Math.abs(actor.scaleY))/4096);
  return parts.draw(recipe.pack,recipe.clip,t,at.x,at.y,
    {scale:body.width*0.64*pulse/recipe.width,alpha:0.92*actor.alpha/31,flip:(actor.flip & 1) ? -1 : 1});
}

// These tail swipes share the water kit. Earth, light and shadow
// tentacles retain their own baked contact animation.
const waterTails = new Set([67,82,217,218,409,535,560]);
const windBeaks = new Set([207,253,304,360,362,372]);

function strikeClip(atlas, parts, c, binding, bodies, unit, reduced) {
  const offset = bodyAnchors.get(binding.anchor);
  if (!offset) return contactFlash(atlas,c,bodies,unit,reduced);
  const key = c.moveId, phase = 'contact', caster = bodies?.get(c.slot), target = bodies?.get(c.targetSlot);
  if (!caster?.width || caster.down || !target?.width || !atlas.ready(key,phase)) return null;
  const signature = moveVfxSignature(key);
  const side = Math.sign(target.x-caster.x) || caster.facing || 1;
  const w = atlas.frameWidth(key,phase), h = atlas.frameHeight(key,phase);
  const foot = binding.anchor === 'caster_front_foot';
  const heavy = signature.tier === 'ultimate';
  const size = Math.min(unit, caster.width*(heavy ? 2.1 : 1.75)/w,
    caster.height*(heavy ? 1.7 : 1.25)/h);
  const duration = atlas.duration(key,phase);
  const tail = waterTails.has(key) && parts.ready('estuary');
  const beak = windBeaks.has(key) && parts.ready('flight');
  // Lock the swing direction at contact. Follow the actual joint on the
  // return instead of following a launched target through the arena.
  const socketY = caster.top+caster.height*(1-offset[1]);
  const dy = target.top+target.height*0.5-socketY;
  const slope = Math.atan2(dy,Math.max(1,Math.abs(target.x-caster.x)));
  const tilt = foot ? 0 : Math.max(-0.95,Math.min(0.95,slope));
  const reach = Math.min(w*size*0.34, Math.hypot(target.x-caster.x,dy)*0.4);
  const arc = signature.swing === 'up' ? -1 : signature.swing === 'down' ? 1 : 0;
  return {age:0, duration:reduced ? 155 : duration, draw(t,current) {
    const body = current?.get(c.slot);
    if (!body || body.down) return false;
    const progress = reduced ? 0.25 : t;
    const extension = reach*(0.55+0.45*Math.sin(progress*Math.PI));
    const x = body.x + side*(body.width*offset[0]+Math.cos(tilt)*extension);
    const y = body.top + body.height*(1-offset[1])+Math.sin(tilt)*extension;
    const angle = side*(tilt+arc*(progress-0.3)*0.42);
    if (beak) {
      // The PB beak pivot is at its base, so the moving tip extends
      // forward from the bill instead of covering the character's face.
      const startX = body.x+side*body.width*0.38;
      const startY = body.top+body.height*0.43;
      const length = Math.min(body.width*(heavy ? 1.5 : 1.18),
        Math.max(body.width*0.56,Math.hypot(target.x-startX,target.top+target.height*0.5-startY)));
      if (parts.draw('flight','beak-drill',progress,startX,startY,
        {rotation:side*tilt,flip:side,scaleX:length/72,scaleY:body.height/85,alpha:1-progress**2})) return true;
    }
    if (key === 47 && parts.ready('estuary') && parts.draw('estuary','bow-spray',progress,
      x+side*extension,y,{rotation:angle,flip:side,scale:body.width/58,alpha:1-progress**2})) return true;
    if (tail) {
      const rotation = angle + side*(progress-0.35)*1.1;
      const alpha = 1-progress**3;
      const sweep = parts.draw('estuary','water-cut',progress,x,y,
        {rotation,flip:side,scale:body.width*(heavy ? 2.05 : 1.68)/110,alpha});
      if (sweep) {
        parts.draw('estuary','tail-scale',progress,x-side*Math.cos(rotation)*extension,
          y-side*Math.sin(rotation)*extension,{rotation,flip:side,scale:body.width/70,alpha});
        return true;
      }
    }
    return atlas.place(c,key,phase,x,y,angle,size,duration*progress,false,false,side,tailFade(progress));
  }};
}
// Large overlapping stones, feather fans and the three vertical spray
// heads get individual lanes. Keep a stable profile for the entire volley.
const denseVolley = new Set([161,238,240,361,431,469,488,568,585]);
function projectileSize(atlas, key, body, unit) {
  if (key === 76) return unit*0.5;
  if (!rosterSheet(key) || !body?.height || !body.width) return unit;
  const fan = denseVolley.has(key);
  return Math.min(unit, body.width*(fan ? 0.94 : 1.55)/atlas.frameWidth(key,'travel'),
    body.height*(fan ? 0.77 : 1.05)/atlas.frameHeight(key,'travel'));
}

function targetSpell(atlas, c, binding, bodies, rect, unit, reduced) {
  const key = c.moveId, phase = 'target_single', target = bodies?.get(c.targetSlot);
  if (!target?.width || !target.height || !atlas.ready(key,phase)) return null;
  const w = atlas.frameWidth(key,phase), h = atlas.frameHeight(key,phase);
  const grounded = binding.anchor === 'target_ground';
  const descent = grounded && h > w*1.3;
  const size = Math.min(unit, target.width*(grounded ? 2.2 : 1.9)/w,
    target.height*(descent ? 2.75 : 1.65)/h);
  // Columns and falling stones should finish at the feet. An attached
  // curse follows knockback, a mark on the map stays at its cast position.
  const ground = grounded && {
    x:rect.x + c.targetPoint[0]/4096*unit,
    y:rect.y + c.targetPoint[1]/4096*unit - size*h*(descent ? 0.32 : 0.19)
  };
  const duration = atlas.duration(key,phase);
  return {age:0, duration:reduced ? 180 : duration, draw(t,current) {
    const body = current?.get(c.targetSlot);
    if (!ground && !body) return false;
    const x = ground ? ground.x : body.x;
    const y = ground ? ground.y : body.top+body.height*0.53;
    const progress = reduced ? 0.38 : t;
    return atlas.place(c,key,phase,x,y,0,size,duration*progress,false,false,1,
      (grounded ? 0.92 : 0.78)*(1-progress**4));
  }};
}

function placeContact(atlas, binding, c, rect, scale, bodies, age=0) {
  const phase = binding.family === 'target_single' ? 'target_single' : 'contact';
  if (!atlas.ready(c.moveId, phase)) return false;
  const onCaster = binding.anchor.startsWith('caster_');
  const impact = binding.family === 'contact' && binding.anchor === 'impact_world' && c.actorId != null;
  const point = onCaster ? c.casterPoint : impact ? c.sourcePoint : c.targetPoint;
  if (!point) return false;
  const at = project(point, rect, scale);
  const body = bodies?.get(onCaster ? c.slot : c.targetSlot);
  const offset = bodyAnchors.get(binding.anchor);
  const facing = Math.sign(c.targetPoint[0] - (c.casterPoint ?? c.sourcePoint)[0]) || 1;
  if (offset) {
    if (!body || (onCaster && body.down)) return false;
    at.x = body.x + body.width * offset[0] * facing;
    at.y = body.top + body.height * (1-offset[1]);
  } else if (binding.anchor === 'target_ground') {
    at.y = rect.y + c.targetPoint[1]/4096*scale;
  }
  // Fit the painted fist in front of the striking arm. The old centred
  // placement could span eight body widths and completely hide the caster.
  if (fistContacts.has(c.moveId) && body?.width > 0) {
    const width = atlas.frameWidth(c.moveId, phase);
    scale = Math.min(scale, body.width * 1.8 / width);
    at.x += facing * width * scale * 0.30;
  }
  return atlas.place(c, c.moveId, phase, at.x, at.y, 0, scale, age, false, !offset,
    binding.family === 'melee' ? facing : 1);
}
// These native actors carry the flying art themselves without a contactProbe flag.
// Sibling actors in the same cast own preparation or impact and keep their own visuals.
const nativeFlightSelectors = new Map([[76, 0x0702], [441, 0x4302], [565, 0x5301]]);
const shrinkSteps = [0.77, 0.54, 0.31];

// Scale only along the painted beam axis. The measured extremities meet the native endpoints.
function placeBeam(atlas, id, key, start, end, scale, age, transient, alpha=1) {
  const span = atlas.span(key, 'beam');
  if (!span || !start || !end) return false;
  const dx=end.x-start.x, dy=end.y-start.y, distance=Math.hypot(dx,dy);
  if (distance < scale) return false;
  return atlas.place(id,key,'beam',start.x-dx*span.left/span.width,start.y-dy*span.left/span.width,
    Math.atan2(dy,dx),scale,age,false,transient,distance/(span.width*scale),alpha);
}

export function createAutoMoveAtlas({PIXI, front, ground, reducedMotion, plainHits = true}) {
  const atlas = createMoveAtlas({PIXI, front, ground, reducedMotion, records, maxSheets:12, mode:'auto',
    assetRoot:'assets/production/vfx/auto-moves/', labelPrefix:'auto-move'});
  const flights = new Map(), owned = new Set(), contactIds = new Set();
  const attachedContacts = new Map(), ownedTaunts = new Set();
  const parts = createPbPartLibrary(PIXI, ground, front, null, pack => showPacks.has(pack) || isAutoMoveSheet(pack));
  const crowns = createCrownWaves({parts, reducedMotion}), shows = createSignatureShows({parts, reducedMotion});
  const acts = createAutoMoveShows({parts, reducedMotion});
  const played = origin => shows.owns(origin) || acts.owns(origin); // a show carries this cast, its flying art and its blow too
  const hits = createClearHits({parts, reducedMotion, enabled: plainHits});
  const takesHit = (moveId, slot) => hits.takes(moveId) && !acts.owns({slot, moveId}); // a paid blow with a show of its own is more than the plain mark
  const falls = [], fielded = new Set();
  let settled = false;
  const strokes = new Map(), impacts = new Map(), loading = new Set(), contactClips = new Map();
  function prepare(pack) {
    const task = parts.preparePack(pack);
    if (!task || loading.has(task)) return;
    loading.add(task);
    task.then(() => loading.delete(task), () => loading.delete(task));
  }
  prepare(FALL_DUST.pack); // any battle can end in a knockout
  if (plainHits) prepare(CLEAR_HIT.pack);
  /** The middle of the body as drawn: a lying partner often reaches out to one side of its own feet. */
  const middle = body => body.framingBounds ? (body.framingBounds.left + body.framingBounds.right) / 2 : body.x;
  /** A beaten body meets the floor: dust pops up around it. False while its art is not in yet. */
  function settle(body, weight = 1) {
    if (!(body?.width > 0) || !parts.ready(FALL_DUST.pack)) return false;
    const {name, px} = FALL_DUST.sizes.find(size => weight <= size.upTo);
    // As wide as the body asks; a tall narrow one counts by its bulk.
    const width = Math.max(body.width * 0.8, Math.sqrt(body.width * (body.height || body.width)));
    falls.push({slot: body.slot, x: middle(body), y: body.groundY, name, scale: width * FALL_DUST.wide / px, ms: FALL_DUST.ms * (0.45 + 0.55 * weight), age: 0});
    return true;
  }
  function drawFalls(dt, bodies) {
    for (let i = falls.length - 1; i >= 0; i--) {
      const fall = falls[i], t = fall.age / fall.ms, body = bodies?.get(fall.slot);
      if (body?.down && t < FALL_DUST.slides) { fall.x += (middle(body) - fall.x) * Math.min(1, dt / 50); fall.y = body.groundY; } // it still slides a little way
      fall.age += dt;
      if (t >= 1) { falls.splice(i, 1); continue; }
      const at = reducedMotion ? FALL_DUST.still : t, look = {scale: fall.scale, alpha: reducedMotion ? 1 - t : 1};
      parts.draw(FALL_DUST.pack, `back-${fall.name}`, at, fall.x, fall.y, {...look, layer: 'under'});
      parts.draw(FALL_DUST.pack, `front-${fall.name}`, at, fall.x, fall.y, look);
    }
  }
  function drawImpact(accent) {
    const {element, x, y, width, age, duration, tint} = accent;
    const t = reducedMotion ? 0.16 : age/duration;
    const alpha = 1-t*t;
    if (accent.finisher) return accent.finisher.draw(parts,accent,t);
    if (accent.hand?.pack === 'martial' && parts.ready('forge'))
      return parts.draw('forge','stone-impact',t,x,y-width*0.26*t,{scale:width/55,alpha});
    if (accent.hand?.pack === 'glacier')
      return parts.draw('glacier','ice-impact',t,x,y,{scale:width/48,alpha});
    if (accent.hand?.pack === 'alloy-mill')
      return parts.draw('alloy-mill','shock-chip',t,x,y,{scale:width/54,flip:accent.side,alpha});
    if (element === 'MOON') {
      parts.draw('nocturne','impact',t,x,y,{scale:width/36,alpha});
      return parts.draw('forge','wisp',t,x,y-width*t*t*0.4,{scale:width/44,alpha});
    }
    if (element === 'FIRE') return parts.draw('forge','flare-burst',t,x,y,{scale:width/40,alpha});
    return parts.draw('motion-ink','hit-spark',t,x,y,{tint,scale:width/50,alpha});
  }
  function impact(event, hit, target) {
    if (played({slot:event.attackerSlot, moveId:event.moveId})) return; // the show has its own blow
    const key = event.moveId, finisher = beamFinishers.get(key), element = finisher?.element ?? singleBeamHits.get(key);
    if (!element && !fistContacts.has(key) && !rosterStrike(key) && key !== 337) return;
    if (finisher && !finisher.packs.every(parts.ready)) return element;
    if (!finisher && element && (!parts.ready('forge') || (element === 'MOON' && !parts.ready('nocturne')))) return element;
    if (!element && !parts.ready('motion-ink')) return;
    const accent = {element, x:hit.x, y:element ? target.top+target.height*0.50 : hit.y, width:target.width, age:0,
      duration:reducedMotion ? 140 : element ? 400 : 245, tint:BATTLE_FX_PALETTES[moveVfxSignature(key).paletteKey].main};
    if (finisher) {
      accent.finisher = finisher;
      accent.signature = moveVfxSignature(key);
      accent.side = hit.x > target.x ? -1 : 1;
      accent.height = target.height;
      accent.groundY = target.groundY;
      accent.lift = 0;
      accent.duration = reducedMotion ? 140 : element === 'WIND' ? 600 : 465;
    }
    const stroke = strokes.get(event.attackerSlot);
    if (stroke?.c.id === event.contactId && stroke?.hand) {
      accent.hand = stroke.hand;
      accent.side = stroke.side;
      // In vertical, point-blank exchanges keep the spark on the near side
      // of the target rather than hiding the head behind the contact flash.
      if (stroke.vertical && accent.hand.pack === 'forge') {
        accent.width *= 0.60;
        accent.y = target.top + target.height*(stroke.vertical > 0 ? 0.63 : 0.37);
      }
    }
    if (!drawImpact(accent)) return element;
    impacts.set(event.slot,accent);
  }
  // Only suppress sibling artwork for a matching cast drawn this frame.
  const drawn = new Map();
  // Long flurries can leave the *same* old actor alive for several more
  // ticks after the arm returns. Never revive that sprite at the end.
  const replaced = new Map();
  const ramLead = new Map();
  function mark(origin) {
    if (origin.actionId != null && origin.slot != null) drawn.set(origin.slot+'/'+origin.actionId, origin);
  }
  function showing(origin) {
    const match = drawn.get(origin.slot+'/'+origin.actionId);
    return match && match.slot === origin.slot && match.moveId === origin.moveId;
  }
  const cues = new Set(), claimedContacts = new Set(), claimedSupport = new Set();
  function remember(set, key) {
    set.add(key);
    if (set.size > 256) set.delete(set.values().next().value);
  }
  const recipients = new Map(), ownedSupport = new Set(), heals = new Set();
  // REVIVE_RELEASE_20261210: a revive is never launched, so its sheet would never be requested. Revive alpha and
  // beta load with the battle, and a revive whose sheet is still decoding waits up to 30 frames for it.
  const waitingRevives = new Map();
  let revivesRequested = false;
  function update(view, rect, scale, dt, events, bodies, held=false) {
    const partDt = held ? 0 : dt;
    ownedTaunts.clear(); owned.clear(); contactIds.clear(); ownedSupport.clear(); heals.clear(); atlas.beginFrame();
    if (!revivesRequested) { revivesRequested = true; atlas.request(28); atlas.request(29); }
    for (const [event, frames] of waitingRevives) if (frames >= 30) waitingRevives.delete(event); else waitingRevives.set(event, frames + 1);
    for (const event of [...waitingRevives.keys(), ...events]) {
      const neutral = event.type === 'NEUTRAL_RELEASE';
      const taunt=event.type==='TAUNT_RECIPIENT';
      const r = neutral ? event : (taunt || event.type === 'SUPPORT') ? event.receipt : null;
      if (!r) continue;
      const supportKey=r.actionId+'/'+r.targetSlot;
      if (!neutral && !r.result) { remember(claimedSupport,supportKey); continue; }
      const phase = neutral ? 'release' : 'recipient';
      if (!atlas.ready(r.moveId, phase)) {
        if (event.recovered && !waitingRevives.has(event)) { atlas.request(r.moveId); waitingRevives.set(event, 0); }
        continue;
      }
      waitingRevives.delete(event);
      const slot = neutral ? r.slot : r.targetSlot;
      if (!bodies?.get(slot)) continue;
      recipients.set(r, {key:r.moveId,phase,slot,age:0,recovered:Boolean(event.recovered)});
      if (taunt) ownedTaunts.add(r.id);
      else if (!neutral) {
        ownedSupport.add(r); remember(claimedSupport,supportKey);
        if (r.result === 'heal') heals.add(slot + '/' + (r.hpAfter-r.hpBefore));
      }
    }
    for (const [id, recipient] of recipients) {
      const {key,phase,slot,age,recovered} = recipient, body=bodies?.get(slot);
      // A revive plays while the partner is still getting up from the floor.
      if (!body || (body.down && !recovered) || age >= atlas.duration(key,phase)) { recipients.delete(id); continue; }
      atlas.place(id,key,phase,body.x,body.top+body.height*0.5,0,scale,age,false);
      recipient.age += dt;
    }
    drawn.clear();
    parts.beginFrame();
    for (const [id,clip] of contactClips) {
      clip.age += partDt;
      if (clip.age >= clip.duration || !clip.draw(clip.age/clip.duration,bodies)) contactClips.delete(id);
      else if (clip.strike) mark(clip.strike);
    }
    if (!reducedMotion) charge(parts,view,bodies,played);
    acts.follow(view,bodies);
    for (const event of events) if (event.type === 'MOVE_CONTACT' && (crowns.contact(event.contact,bodies) || shows.contact(event.contact) || acts.contact(event.contact,bodies))) contactIds.add(event.contact.id);
    crowns.update(view,bodies,partDt,rect,scale); shows.update(view,bodies,partDt,rect,scale); acts.update(view,bodies,partDt);
    // An ordinary attack shows its one mark (clearHits) and none of the sheets below.
    for (const event of events) if (event.type === 'MOVE_CONTACT' && takesHit(event.contact.moveId,event.contact.slot)) contactIds.add(event.contact.id);
    hits.update(partDt,bodies);
    drawFalls(partDt,bodies);
    for (const [slot,accent] of impacts) {
      accent.age += partDt;
      // Leave the ground mark at the hit and raise the column along the
      // existing launch. There is no second knock-up or simulation clock.
      if (partDt && accent.signature && !reducedMotion) {
        const body = bodies?.get(slot);
        if (body && !body.down) accent.lift = Math.min(accent.width*1.65,
          Math.max(0,body.groundY-body.y));
      }
      if (accent.age >= accent.duration) impacts.delete(slot);
      else drawImpact(accent);
    }
    for (const event of events) {
      if (event.type !== 'MOVE_CONTACT') continue;
      const c = event.contact;
      if (contactIds.has(c.id) || !fistContacts.has(c.moveId) || !atlas.ready(c.moveId,'contact') || !parts.ready('motion-ink')) continue;
      const body = bodies?.get(c.slot);
      if (!(body?.width > 0) || body.down || !bodies.get(c.targetSlot)) continue;
      const prior = strokes.get(c.slot);
      const alternate = prior && prior.c.actionId === c.actionId && !prior.alternate;
      const fire = moveVfxSignature(c.moveId).paletteKey === 'fire' && parts.ready('forge');
      const side = Math.sign(c.targetPoint[0]-c.casterPoint[0]) || 1;
      const hand = handPart(c.moveId), target = bodies.get(c.targetSlot);
      const point = {x:target.x-side*target.width*0.12,y:target.top+target.height*0.48};
      const vertical = Math.abs(target.x-body.x)<target.width*0.35 ? Math.sign(body.top+body.height*0.5-point.y) : 0;
      // A flurry has multiple contacts, but only one extended arm per caster.
      strokes.set(c.slot,{c, side, alternate, fire, point, vertical, hand:hand && parts.ready(hand.pack) ? hand : null,
        age:0, duration:reducedMotion ? 155 : hand && moveVfxSignature(c.moveId).tier==='basic' ? 220 : 315});
      contactIds.add(c.id);
      // The first contacts of a flurry may have drawn the plain sheet while this art was loading: one arm, not two.
      for (const [id,attached] of attachedContacts)
        if (attached.c.slot === c.slot && attached.c.actionId === c.actionId) attachedContacts.delete(id);
    }
    for (const [slot,stroke] of strokes) {
      // Age first: the frame after the contact is often a held one and must show the contact pose again.
      if (stroke.shown) stroke.age += partDt;
      stroke.shown = true;
      if (stroke.age >= stroke.duration || !drawJab(parts,stroke,bodies,reducedMotion)) {
        strokes.delete(slot);
        continue;
      }
      mark(stroke.c);
    }
    for (const [id,attached] of attachedContacts) {
      const {binding,c,phase}=attached;
      attached.age+=partDt;
      if (attached.age>=atlas.duration(c.moveId,phase) || !placeContact(atlas,binding,c,rect,scale,bodies,attached.age)) {
        attachedContacts.delete(id);continue;
      }
      if (fistContacts.has(c.moveId)) mark(c);
    }
    const live = new Set();
    // Ahead of the first cast, so it is not missed on a slow line.
    for (const c of view.combatants ?? []) if (c?.speciesId && !fielded.has(c.speciesId)) {
      fielded.add(c.speciesId);
      for (const move of signatureShowMovesOf(c.speciesId)) prepareShow(prepare,move);
      for (const pack of autoMoveShowPacksOf(c.speciesId)) prepare(pack);
    }
    if (!settled && fielded.size) { settled = true; parts.settle(); }
    for (const event of events) if (event.type === 'LAUNCH') {
      atlas.request(event.moveId);
      prepareParts(prepare,event.moveId);
    }
    const castOf = o => o.slot+'/'+o.actionId+'/'+o.moveId;
    const straightTips = new Set((view.nativeLifecycle?.effectActors ?? [])
      .filter(a => a.origin?.contactProbe && straightPart(a.origin) === 2).map(a => castOf(a.origin)));
    const straightDrawn = new Set();
    // The actor remains in its native allocation and collision lifecycle.
    for (const a of view.nativeLifecycle?.effectActors ?? []) {
      const o = a.origin;
      if (straightPart(o) === 1 && straightTips.has(castOf(o))) continue;
      if (played(o)) continue; // the show carries this cast, its flying art too
      const family = autoMoveBindings.get(o?.moveId)?.family;
      if (family !== 'travel' && family !== 'beam') continue;
      if (!o.contactProbe && !(nativeFlightSelectors.has(o.moveId) && nativeFlightSelectors.get(o.moveId) === o.selector)) continue;
      live.add(a.id);
      let shot = flights.get(a.id);
      if (!shot) {
        shot = {key:o.moveId, family, draw:atlas.ready(o.moveId,family), actionId:o.actionId, slot:o.slot, age:0, ended:null,
          straight:straightPart(o) === 2, from:[...a.point]};
        flights.set(a.id,shot);
        if (shot.draw && family === 'travel') {
          shot.size = projectileSize(atlas,shot.key,bodies?.get(o.slot),scale);
        }
        if (shot.key === 122 && shot.draw && !cues.has(o.actionId)) {
          const body=bodies?.get(o.slot);
          if (body && atlas.place(o,122,'cue',body.x+body.width*0.30*body.facing,body.top+body.height*0.5,
            0,scale,0,false,true)) remember(cues,o.actionId);
        }
      }
      if (!shot.draw) continue;
      if (family === 'beam') {
        const body=bodies?.get(o.slot);
        const paired = pairedBeam(o.moveId);
        const holdBeam = singleBeamHits.has(o.moveId) || stoppedBeams.has(o.moveId) || paired;
        const straight = shot.straight;
        // A point-blank target is struck by the mouth probe. It is still this ray that hit.
        const contact = (holdBeam || straight) && events.find(e=>e.type==='MOVE_CONTACT'
          && e.contact.actionId===o.actionId && e.contact.slot===o.slot && e.contact.moveId===o.moveId
          && (straight || e.contact.actorId===a.id))?.contact;
        const target = contact && bodies?.get(contact.targetSlot);
        // Pin the tip to this hit for a stopped projectile or a straight ray. Sweeping
        // rays still turn past the defender with their native probe.
        if (target && body && straight) {
          const cx = body.x, cy = body.top+body.height*0.5, tip = nearSide(body,target), reach = Math.hypot(tip.x-cx,tip.y-cy);
          // A second target behind the first one carries the ray on to it.
          if (!(shot.reach > reach)) {
            const fx = a.point[0]-shot.from[0], fy = a.point[1]-a.point[2]-shot.from[1]+shot.from[2], flown = Math.hypot(fx,fy);
            const tx = target.x-cx, ty = target.top+target.height*0.5-cy, gap = Math.max(1,Math.hypot(tx,ty));
            Object.assign(shot,{contactTip:tip, reach, struck:contact.targetSlot, since:0, clear:false,
              aim:flown > 4096 ? [fx/flown,fy/flown] : [tx/gap,ty/gap]});
          }
        } else if (target && body && paired && stoppedBeams.has(o.moveId)) {
          shot.contactTip = nearSide(body,target);
        } else if (target && body && stoppedBeams.has(o.moveId)) {
          const middle = target.top + target.height*0.5;
          const dx = target.x-body.x, dy = middle-body.top-body.height*0.5;
          // The ice breath can land almost vertically over the recipient.
          // Meet the near side along both axes for these close-range casts.
          const vertical = [128,201,203].includes(o.moveId);
          const length = Math.max(1,Math.hypot(dx,dy));
          shot.contactTip = {
            x:target.x - (vertical ? dx/length : Math.sign(dx))*target.width*0.35,
            y:middle - (vertical ? dy/length*target.height*0.28 : 0)
          };
        }
        if (shot.contactTip) shot.end = shot.contactTip;
        else if (target && body && paired) shot.end = nearSide(body,target);
        else if (!held || !shot.end || !holdBeam || target) shot.end = target
          ? {x:target.x, y:target.top+target.height*0.50} : project(a.point,rect,scale);
        let end = shot.end;
        if (straight && shot.contactTip && body) {
          // Point-blank the near side can lie inside the caster. Keep a short ray the way it was flying.
          const cx = body.x, cy = body.top+body.height*0.5;
          if (Math.hypot(end.x-cx,end.y-cy) < body.width) end = {x:cx+shot.aim[0]*body.width, y:cy+shot.aim[1]*body.width};
        }
        const start = body && beamStart(body,end,o.moveId);
        const beamScale = paired && body ? Math.min(scale,body.height*0.82/atlas.frameHeight(o.moveId,'beam')) : scale;
        let glow = 1;
        if (straight && shot.contactTip) {
          const struck = bodies?.get(shot.struck), now = struck && body && nearSide(body,struck);
          // Once the target is thrown clear of the tip, the ray stays only for the rest of the blow.
          if (!now || Math.hypot(now.x-shot.end.x,now.y-shot.end.y) > struck.width*0.6) shot.clear = true;
          if (shot.clear) glow = 1 - Math.max(0,shot.since-RAY_HOLD_MS)/RAY_OUT_MS;
          shot.since += partDt;
          if (glow <= 0) { owned.add(a.id); straightDrawn.add(castOf(o)); continue; }
        }
        if (start && placeBeam(atlas,shot,o.moveId,start,end,beamScale,shot.age,false,glow)) {
          owned.add(a.id);
          if (straight) straightDrawn.add(castOf(o));
          if (duplicateRays.has(o.moveId)) mark(o);
          if (singleBeamHits.has(o.moveId)) {
            mark(o);
            if (!reducedMotion && parts.ready('forge')) {
              parts.draw('forge',o.moveId === 227 ? 'wisp' : 'cinder-orb',Math.min(0.94,shot.age/430),
                start.x,start.y,{scale:body.width/80,rotation:Math.atan2(end.y-start.y,end.x-start.x) + Math.PI/2});
            }
          }
        }
        shot.age += holdBeam ? partDt : dt;
        continue;
      }
      owned.add(a.id);
      if (!shot.ended) {
        shot.point = a.point;
        shot.angle = Math.atan2(a.sin,a.cos) + ((a.flip & 1) ? Math.PI : 0);
      }
    }
    for (const event of events) {
      if (event.type !== 'MOVE_CONTACT') continue;
      const c = event.contact;
      if (contactIds.has(c.id)) continue;
      const binding = autoMoveBindings.get(c.moveId);
      const strike = rosterStrike(c.moveId);
      if (strike || (rosterSheet(c.moveId) && (binding?.family === 'target_single' || binding?.family === 'contact'))) {
        const spell = binding.family === 'target_single';
        const id = (spell || strike) && c.actionId != null ? [c.slot,c.actionId,c.moveId,c.targetSlot].join('/') : c.id;
        if ((spell || strike) && contactClips.has(id)) {
          contactIds.add(c.id);
          continue;
        }
        const clip = strike ? strikeClip(atlas,parts,c,binding,bodies,scale,reducedMotion)
          : spell ? targetSpell(atlas,c,binding,bodies,rect,scale,reducedMotion)
          : contactFlash(atlas,c,bodies,scale,reducedMotion);
        if (clip && clip.draw(0,bodies)) {
          if ((strike || c.moveId === 337) && parts.ready('motion-ink')) {
            clip.strike = c;
            mark(c);
          }
          contactClips.set(id,clip);
          contactIds.add(c.id);
          continue;
        }
      }
      if (binding && ['melee','target_single','contact'].includes(binding.family)) {
        if (placeContact(atlas, binding, c, rect, scale, bodies)) {
          contactIds.add(c.id);
          if (fistContacts.has(c.moveId)) mark(c);
          if(bodyAnchors.has(binding.anchor))attachedContacts.set(c.id,{binding,c,phase:binding.family==='target_single'?'target_single':'contact',age:0});
        }
      } else if (binding?.family === 'beam' || binding?.family === 'travel') {
        // A hit by the mouth part of a straight ray belongs to the one ray that is drawn.
        const ray = flights.has(c.actorId) || c.actorId == null ? null : [...flights].find(([,f])=>f.straight
          && f.actionId === c.actionId && f.slot === c.slot && f.key === c.moveId);
        const shot = ray ? ray[1] : flights.get(c.actorId), shotId = ray ? ray[0] : c.actorId;
        const same = shot?.actionId === c.actionId && shot.slot === c.slot && shot.key === c.moveId;
        if (same && !shot.draw && (singleBeamHits.has(c.moveId) || pairedBeam(c.moveId))) continue;
        if (binding.family === 'beam' && !(same && owned.has(shotId))) {
          // A non-projectile contact can supply a true endpoint even when there is no live beam actor.
          const start=project(c.casterPoint,rect,scale), end=project(c.targetPoint,rect,scale);
          const body=bodies?.get(c.slot);
          if(body) start.y -= body.height*0.5;
          if (placeBeam(atlas,c,c.moveId,start,end,scale,0,true) && singleBeamHits.has(c.moveId)) mark(c);
        }
        // This sheet has a beam only. Its target gets a pixel hit instead of
        // the generic explosion, but only while this cast has a visible beam.
        if (singleBeamHits.has(c.moveId) && showing(c)) {
          contactIds.add(c.id);
          continue;
        }
        if (c.moveId !== 76) {
          if (same && !shot.draw) continue;
          const travel = binding.family === 'travel' && rosterSheet(c.moveId);
          if (pairedBeam(c.moveId) || travel) {
            const flare = contactFlash(atlas,c,bodies,scale,reducedMotion,travel && rect);
            if (flare && flare.draw(0)) {
              contactClips.set(c.id,flare);
              contactIds.add(c.id);
              continue;
            }
          }
          const point=project(c.actorId ? c.sourcePoint : c.targetPoint,rect,scale);
          if (atlas.place(c.id,c.moveId,'contact',point.x,point.y,0,scale,0,false,true)) contactIds.add(c.id);
          continue;
        }
        if (!shot?.draw || shot.actionId !== c.actionId || shot.slot !== c.slot) continue;
        if (!shot.ended) { shot.ended = {age:0}; shot.point = c.sourcePoint; }
        contactIds.add(c.id);
      }
    }
    for (const [id,shot] of flights) {
      if (!live.has(id) && (!shot.ended || shot.ended.age >= 167)) { flights.delete(id); continue; }
      if (!shot.draw || shot.family === 'beam' || (shot.ended && shot.ended.age >= 167)) continue;
      const [x,y,z] = shot.point;
      const size = shot.ended ? shrinkSteps[Math.min(2,Math.floor(shot.ended.age*3/167))] : 1;
      atlas.place(shot,shot.key,'travel',rect.x+x/4096*scale,rect.y+(y-z)/4096*scale,
        shot.angle,shot.size*size,shot.age,false);
      if (shot.ended) shot.ended.age += dt;
      shot.age += rosterSheet(shot.key) && shot.key !== 76 ? partDt : dt;
    }
    for (const id of contactIds) remember(claimedContacts,id);
    const actors = view.nativeLifecycle?.effectActors ?? [];
    for (const a of actors) {
      const part = straightPart(a.origin);
      if ((part === 1 || part === 4) && straightDrawn.has(castOf(a.origin))) owned.add(a.id);
    }
    // #38 retires its wind-up one tick before the body hit. The frozen
    // renderer still has that sprite until retireOwned runs. Never take a
    // recycled ID or a different caster's wind-up.
    for (const [id,prior] of ramLead) {
      if (showing(prior) && !actors.some(a=>a.id === id)) owned.add(id);
    }
    ramLead.clear();
    for (const id of replaced.keys()) if (!actors.some(a=>a.id===id)) replaced.delete(id);
    for (const actor of actors) {
      const o=actor.origin;
      if (crowns.owns(o) || played(o) || (o && o.selector !== BLOCKED && takesHit(o.moveId,o.slot))) owned.add(actor.id);
      if (o?.moveId === 38 && o.selector === 0x5101 && !o.contactProbe) ramLead.set(actor.id,o);
      const lead = played(o) ? null : leadArt.get(o?.moveId);
      if (lead && !o.contactProbe && impactDiscs.has(o.selector) && !showing(o) && !replaced.has(actor.id)
        && parts.ready(lead.pack) && atlas.ready(o.moveId,o.moveId === 337 ? 'target_single' : 'contact')) {
        const t = reducedMotion ? 0.3 : ((view.animationFrame ?? 0) % 18)/18;
        if (drawLead(parts,actor,lead,bodies?.get(o.slot),rect,scale,t)) owned.add(actor.id);
      }
      const path = pathArt.get(o?.moveId);
      if (path && actor.point && bodies?.get(o.slot)?.width && parts.ready(path.pack) && atlas.ready(o.moveId,path.phase)) {
        const progress = reducedMotion ? 0.3 : ((view.animationFrame ?? 0) % 24)/24;
        if (drawPathActor(parts,actor,path,actors,bodies.get(o.slot),rect,scale,progress)) owned.add(actor.id);
      }
      const last = replaced.get(actor.id);
      if (last && last.slot===o?.slot && last.actionId===o.actionId && last.moveId===o.moveId && last.selector===o.selector)
        owned.add(actor.id);
      if (o && showing(o)) {
        const bank = duplicateRays.get(o.moveId);
        const duplicate = bank ? !o.contactProbe && (o.selector === bank+1 || o.selector === bank+4)
          : rosterStrike(o.moveId) || o.moveId === 337 ? !o.contactProbe && impactDiscs.has(o.selector)
          : overlappingFists.has(o.moveId) ? o.selector === 0x5101
          : singleBeamHits.has(o.moveId) && (o.selector === 0x9601 || o.selector === 0x9604);
        if (duplicate) {
          owned.add(actor.id);
          if (o.selector === 0x5101 || rosterStrike(o.moveId)) replaced.set(actor.id,o);
        }
      }
      if (o && (claimedContacts.has(o.contactId) || (o.supportTarget !== undefined && claimedSupport.has(o.actionId+'/'+o.supportTarget)))) owned.add(actor.id);
    }
    atlas.endFrame(dt);
  }
  return {update, supports:key=>records.has(key), ownsActor:id=>owned.has(id), ownsContact:id=>contactIds.has(id),
    impact, hasBeamFinisher:key=>beamFinishers.has(key), body:slot=>shows.body(slot) ?? crowns.body(slot), specialTick:shows.clock, settle, takesHit, showsMove:acts.ready, strike:hits.strike,
    ownsTaunt:id=>ownedTaunts.has(id),
    ownsNativeImpact:key=>claimedContacts.has(key) || acts.owns(key), // a hit's id, or whose move laid a ring on the ground
    ownsSupport:r=>ownedSupport.has(r), ownsHeal:(slot,amount)=>heals.has(slot+"/"+amount),
    diagnostics:()=>({...atlas.diagnostics(),flightIds:[...owned],contactIds:[...contactIds],
      pb:{draws:parts.drawCount(),misses:parts.misses(),pending:loading.size,strokes:strokes.size,impacts:impacts.size}}),
    dispose(passOn = false){
      parts.dispose(passOn); if (!passOn) releasePbMoveParts(); crowns.clear(); shows.clear(); acts.clear(); hits.clear(); falls.length = 0; loading.clear(); strokes.clear(); impacts.clear(); drawn.clear(); replaced.clear(); ramLead.clear();
      waitingRevives.clear(); attachedContacts.clear(); ownedTaunts.clear(); claimedContacts.clear();
      claimedSupport.clear(); cues.clear(); recipients.clear(); ownedSupport.clear(); heals.clear();
      flights.clear(); owned.clear(); contactIds.clear(); contactClips.clear(); atlas.dispose();
    }};
}
