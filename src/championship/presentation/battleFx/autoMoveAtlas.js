// Auto's native effect pool owns motion and contact. Keys are battle records in Auto mode.
import {createMoveAtlas} from '../moveAtlas.js';
import {createPbPartLibrary} from '../dataArena/dataArenaPbPartLibrary.js';
import {moveVfxSignature} from '../vfx/moveVfxSignatures.js';
import {BATTLE_FX_PALETTES} from './battleFxPalettes.js';
import {autoMoveBindings} from './autoMoveBindings.js';

const records = new Map([...autoMoveBindings.keys()].map(key => [key, key]));
const bodyAnchors = new Map([
  ['caster_head', [0.12, 0.82]], ['caster_shoulder', [0.22, 0.66]],
  ['caster_limb', [0.35, 0.46]], ['caster_front_foot', [0.30, 0.12]],
  ['caster_body', [0.10, 0.48]], ['target_body', [0, 0.45]]
]);

function project(point, rect, scale) {
  return {x:rect.x+point[0]/4096*scale, y:rect.y+(point[1]-point[2])/4096*scale};
}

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
// Only the stopped probes above can pin an endpoint. A contact
// effect must never stop a moving ray or erase a second sweep.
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

// Use the same packed, nearest-sampled parts as the PB player. The native
// prelude, contact receipts and individual bodies supply the timing and pose.
function prepareParts(prepare, key) {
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
  }
}

function charge(parts, view, bodies) {
  const cue = view.specialPrelude;
  if (!cue || cue.endFrame - cue.frame > 16) return;
  const key = view.nativeLifecycle?.active?.find(a => a.ownerSlot === cue.slot && a.phase === 'PRELUDE')?.moveId;
  const body = bodies?.get(cue.slot);
  if (!body || body.down || !(body.width > 0)) return;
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

function beamContact(atlas, c, bodies, unit, reduced) {
  const caster = bodies?.get(c.slot), target = bodies?.get(c.targetSlot);
  const key = c.moveId, phase = 'contact';
  if (!caster || !target?.width || !atlas.ready(key,phase)) return null;
  const at = nearSide(caster,target);
  const w = atlas.frameWidth(key,phase), h = atlas.frameHeight(key,phase);
  const pivot = atlas.pivot(key,phase);
  const size = Math.min(unit, target.width*1.12/h, target.width*2.8/w);
  const side = Math.sign(target.x-caster.x) || 1;
  const duration = atlas.duration(key,phase);
  const x = at.x - (w*0.5 - pivot.x)*size*side;
  const y = at.y - (h*0.5 - pivot.y)*size;
  return {age:0, duration:reduced ? 155 : Math.min(duration,440), draw(t) {
    const progress = reduced ? 0.24 : t;
    const scale = size*(0.83+0.17*Math.sin(progress*Math.PI));
    return atlas.place(c,key,phase,x,y,0,scale,progress*duration,false,false,side,1-progress**3);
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
function placeBeam(atlas, id, key, start, end, scale, age, transient) {
  const span = atlas.span(key, 'beam');
  if (!span || !start || !end) return false;
  const dx=end.x-start.x, dy=end.y-start.y, distance=Math.hypot(dx,dy);
  if (distance < scale) return false;
  return atlas.place(id,key,'beam',start.x-dx*span.left/span.width,start.y-dy*span.left/span.width,
    Math.atan2(dy,dx),scale,age,false,transient,distance/(span.width*scale));
}

export function createAutoMoveAtlas({PIXI, front, ground, reducedMotion}) {
  const atlas = createMoveAtlas({PIXI, front, ground, reducedMotion, records, maxSheets:12, mode:'auto',
    assetRoot:'assets/production/vfx/auto-moves/', labelPrefix:'auto-move'});
  const flights = new Map(), owned = new Set(), contactIds = new Set();
  const attachedContacts = new Map(), ownedTaunts = new Set();
  const parts = createPbPartLibrary(PIXI, ground, front);
  const strokes = new Map(), impacts = new Map(), loading = new Set(), beamContacts = new Map();
  function prepare(pack) {
    const task = parts.preparePack(pack);
    if (!task || loading.has(task)) return;
    loading.add(task);
    task.then(() => loading.delete(task), () => loading.delete(task));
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
    const key = event.moveId, finisher = beamFinishers.get(key), element = finisher?.element ?? singleBeamHits.get(key);
    if (!element && !fistContacts.has(key)) return;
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
    for (const [id,flare] of beamContacts) {
      flare.age += partDt;
      if (flare.age >= flare.duration || !flare.draw(flare.age/flare.duration)) beamContacts.delete(id);
    }
    parts.beginFrame();
    if (!reducedMotion) charge(parts,view,bodies);
    for (const [slot,accent] of impacts) {
      accent.age += partDt;
      // Leave the ground mark at the hit and raise the column along the
      // existing launch. There is no second knock-up or simulation clock.
      if (partDt && accent.signature && !reducedMotion) {
        const body = bodies?.get(slot);
        if (body && !body.down) accent.lift = Math.min(accent.width*1.65,
          Math.max(0,accent.groundY-body.groundY));
      }
      if (accent.age >= accent.duration) impacts.delete(slot);
      else drawImpact(accent);
    }
    for (const event of events) {
      if (event.type !== 'MOVE_CONTACT') continue;
      const c = event.contact;
      if (!fistContacts.has(c.moveId) || !atlas.ready(c.moveId,'contact') || !parts.ready('motion-ink')) continue;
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
    }
    for (const [slot,stroke] of strokes) {
      if (stroke.age >= stroke.duration || !drawJab(parts,stroke,bodies,reducedMotion)) {
        strokes.delete(slot);
        continue;
      }
      mark(stroke.c);
      stroke.age += partDt;
    }
    for (const [id,attached] of attachedContacts) {
      const {binding,c,phase}=attached;
      if (attached.age>=atlas.duration(c.moveId,phase) || !placeContact(atlas,binding,c,rect,scale,bodies,attached.age)) {
        attachedContacts.delete(id);continue;
      }
      if (fistContacts.has(c.moveId)) mark(c);
      attached.age+=dt;
    }
    const live = new Set();
    for (const event of events) if (event.type === 'LAUNCH') {
      atlas.request(event.moveId);
      prepareParts(prepare,event.moveId);
    }
    // The actor remains in its native allocation and collision lifecycle.
    for (const a of view.nativeLifecycle?.effectActors ?? []) {
      const o = a.origin;
      const family = autoMoveBindings.get(o?.moveId)?.family;
      if (family !== 'travel' && family !== 'beam') continue;
      if (!o.contactProbe && !(nativeFlightSelectors.has(o.moveId) && nativeFlightSelectors.get(o.moveId) === o.selector)) continue;
      live.add(a.id);
      let shot = flights.get(a.id);
      if (!shot) {
        shot = {key:o.moveId, family, draw:atlas.ready(o.moveId,family), actionId:o.actionId, slot:o.slot, age:0, ended:null};
        flights.set(a.id,shot);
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
        const contact = holdBeam && events.find(e=>e.type==='MOVE_CONTACT'
          && e.contact.actionId===o.actionId && e.contact.slot===o.slot && e.contact.moveId===o.moveId
          && e.contact.actorId===a.id)?.contact;
        const target = contact && bodies?.get(contact.targetSlot);
        // Pin the tip to this hit for a stopped projectile. Sweeping rays
        // still turn past the defender with their native probe.
        if (target && body && paired && stoppedBeams.has(o.moveId)) {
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
        const end = shot.end;
        const start = body && beamStart(body,end,o.moveId);
        const beamScale = paired && body ? Math.min(scale,body.height*0.82/atlas.frameHeight(o.moveId,'beam')) : scale;
        if (start && placeBeam(atlas,shot,o.moveId,start,end,beamScale,shot.age,false)) {
          owned.add(a.id);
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
      if (binding && ['melee','target_single','contact'].includes(binding.family)) {
        if (placeContact(atlas, binding, c, rect, scale, bodies)) {
          contactIds.add(c.id);
          if (fistContacts.has(c.moveId)) mark(c);
          if(bodyAnchors.has(binding.anchor))attachedContacts.set(c.id,{binding,c,phase:binding.family==='target_single'?'target_single':'contact',age:dt});
        }
      } else if (binding?.family === 'beam' || binding?.family === 'travel') {
        const shot = flights.get(c.actorId);
        const same = shot?.actionId === c.actionId && shot.slot === c.slot && shot.key === c.moveId;
        if (same && !shot.draw && (singleBeamHits.has(c.moveId) || pairedBeam(c.moveId))) continue;
        if (binding.family === 'beam' && !(same && owned.has(c.actorId))) {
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
          if (pairedBeam(c.moveId)) {
            const flare = beamContact(atlas,c,bodies,scale,reducedMotion);
            if (flare && flare.draw(0)) {
              beamContacts.set(c.id,flare);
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
        shot.angle,scale*(shot.key===76 ? 0.5 : 1)*size,shot.age,false);
      if (shot.ended) shot.ended.age += dt;
      shot.age += dt;
    }
    for (const id of contactIds) remember(claimedContacts,id);
    const actors = view.nativeLifecycle?.effectActors ?? [];
    for (const id of replaced.keys()) if (!actors.some(a=>a.id===id)) replaced.delete(id);
    for (const actor of actors) {
      const o=actor.origin;
      const last = replaced.get(actor.id);
      if (last && last.slot===o?.slot && last.actionId===o.actionId && last.moveId===o.moveId && last.selector===o.selector)
        owned.add(actor.id);
      if (o && showing(o)) {
        const bank = duplicateRays.get(o.moveId);
        const duplicate = bank ? !o.contactProbe && (o.selector === bank+1 || o.selector === bank+4)
          : overlappingFists.has(o.moveId) ? o.selector === 0x5101
          : singleBeamHits.has(o.moveId) && (o.selector === 0x9601 || o.selector === 0x9604);
        if (duplicate) {
          owned.add(actor.id);
          if (o.selector === 0x5101) replaced.set(actor.id,o);
        }
      }
      if (o && (claimedContacts.has(o.contactId) || (o.supportTarget !== undefined && claimedSupport.has(o.actionId+'/'+o.supportTarget)))) owned.add(actor.id);
    }
    atlas.endFrame(dt);
  }
  return {update, supports:key=>records.has(key), ownsActor:id=>owned.has(id), ownsContact:id=>contactIds.has(id),
    impact, hasBeamFinisher:key=>beamFinishers.has(key),
    ownsTaunt:id=>ownedTaunts.has(id),
    ownsNativeImpact:id=>claimedContacts.has(id),
    ownsSupport:r=>ownedSupport.has(r), ownsHeal:(slot,amount)=>heals.has(slot+"/"+amount),
    diagnostics:()=>({...atlas.diagnostics(),flightIds:[...owned],contactIds:[...contactIds],
      pb:{draws:parts.drawCount(),misses:parts.misses(),pending:loading.size,strokes:strokes.size,impacts:impacts.size}}),
    dispose(){
      parts.dispose(); loading.clear(); strokes.clear(); impacts.clear(); drawn.clear(); replaced.clear();
      waitingRevives.clear(); attachedContacts.clear(); ownedTaunts.clear(); claimedContacts.clear();
      claimedSupport.clear(); cues.clear(); recipients.clear(); ownedSupport.clear(); heals.clear();
      flights.clear(); owned.clear(); contactIds.clear(); beamContacts.clear(); atlas.dispose();
    }};
}
