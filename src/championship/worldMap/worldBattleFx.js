// World map battle: what the fight looks like beyond bodies and red marks (batch 2, 2026-11-30).
//
// The zone scene (worldZoneScene.js) calls this once through its `fx` hook and then
// every frame with the battle's events. It draws:
//  - the partner's moves with the 3v3's own move effects (dataArenaPixelFxV2 and its
//    pixel art packs), at the place the field fight says they happen;
//  - the weight of an elite's or a boss's blow: hit-stop and shake through the scene,
//    a gathering ring during the wind-up and a mark left on the ground;
//  - map events (worldEvents.js): their props from one CC0 sheet among the bodies (props()), a marker
//    over each one still to use, a trial's ring and clock, a cursed chest's and a shrine's glow;
//  - card areas (cover, smoke) (drops are batch 1's worldLootFx.js now),
//    the partner's own zone moves in blue, a thrown card in flight, and short rings for
//    level-ups, heals, bursts and pick-ups.
//
// Presentation only: it reads battle.state and never changes it. Everything is driven
// by the dtMs the scene hands over (the one Pixi ticker); nothing here sets a timer.
// Its Graphics are created once, cleared and redrawn each frame, and destroyed in
// dispose(); timed effects live in a capped list.

import { createDataArenaPixelFxV2 } from '../presentation/dataArena/dataArenaPixelFxV2.js';
import { worldKitMoveIds } from './worldBattleMoves.js';

const FX_SCALE = 0.5;          // the 3v3 draws for a wider arena; half size sits right in a field
const PULSE_CAP = 48;
const BODY_LIFT = 18;          // from a body's feet to its middle, world px

export const WORLD_EVENT_SHEET = 'assets/production/props/world-events-r2/world-events.png';
// Frames of the sheet (its manifest.json `layout.frames`): [x, y, w, h] in art px, and the feet: the art px that
// stands on the ground. Merchant, shrine, trial and spring are 3D renders seen like the maps (52°, one art px = two
// world px; scripts/world-map/build-event-props-3d.py) with their shadow drawn in; the cursed chest is pixel art
// with a blob shadow like a body. A standing prop stands on its front edge, FOOT_Y world px in front of the event's
// point: nothing of a body-layer picture may lie below its feet, or the map's ground draws over it. The spring is
// laid flat on the ground (a decal), so a body in it draws over it.
export const WORLD_EVENT_FRAMES = Object.freeze({
  shrine: [2, 2, 54, 34], trial: [58, 2, 52, 36], spring: [112, 2, 47, 26], 'spring-dry': [161, 2, 47, 25],
  merchant: [210, 2, 76, 55], cursed: [288, 2, 16, 12], 'cursed-open': [306, 2, 16, 14]
});
export const WORLD_EVENT_FEET = Object.freeze({
  shrine: [25, 34], trial: [21, 36], spring: [23, 13], 'spring-dry': [23, 13], merchant: [39, 55], cursed: [8, 11], 'cursed-open': [8, 13]
});
const FOOT_Y = Object.freeze({ shrine: 18, trial: 22, merchant: 38 });
const FLAT = new Set(['spring', 'spring-dry']);
const BLOB_SHADOW = new Set(['cursed', 'cursed-open']);
const EVENT_TONE = Object.freeze({ SPRING: 0x6fd8ff, MERCHANT: 0xffd34d, SHRINE: 0x7dffcf, CURSED: 0xc070ff, TRIAL: 0xff6a4a });
const PROP_SCALE = 2;          // world px per art px, as the minions

/** The frame a map event shows now. */
export function worldEventFrame(event) {
  if (event.kind === 'SPRING') return event.status === 'READY' ? 'spring' : 'spring-dry';
  if (event.kind === 'CURSED') return event.status === 'READY' ? 'cursed' : 'cursed-open';
  return event.kind.toLowerCase();
}

export function createWorldBattleFx({ PIXI, ground, front, liftAt, battle, freeze = () => {}, shake = () => {}, reducedMotion = null, seen = () => true, baseUrl = globalThis.document?.baseURI }) {
  const calm = reducedMotion ?? Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const state = battle.state;
  const under = new PIXI.Graphics(), over = new PIXI.Graphics();
  const moveGround = new PIXI.Container(), moveFront = new PIXI.Container();
  moveGround.scale.set(FX_SCALE); moveFront.scale.set(FX_SCALE);
  ground.addChild(under, moveGround); front.addChild(moveFront, over);
  const moves = createDataArenaPixelFxV2({ PIXI, ground: moveGround, front: moveFront, quality: calm ? 'low' : 'high', reducedMotion: calm });
  // Every kit on the field has its moves' art asked for as soon as its unit is there (the session loaded the entry
  // roster's packs before the zone opened; a team that walks in later loads while it is still far away).
  const preparedKits = new WeakSet();
  function prepareKits() {
    for (const unit of [state.partner, ...state.enemies]) {
      const kit = unit?.kit;
      if (!kit || typeof kit !== 'object' || preparedKits.has(kit)) continue;
      preparedKits.add(kit);
      for (const id of worldKitMoveIds(kit)) moves.prepareMoveParts?.(id);
    }
  }
  const pulses = [];             // { kind, x, y, r, color, at, life, ... } in seconds of this layer's own clock
  let clock = 0, faults = 0, disposed = false;
  // The props' sheet: one texture, cut into frames once it has loaded. Until then events show only their marks.
  const sheet = { frames: null, owned: [] };
  if (baseUrl && globalThis.Image) {
    const image = new Image();
    image.src = new URL(WORLD_EVENT_SHEET, baseUrl).href;
    image.decode().then(() => {
      if (disposed) return;
      const base = PIXI.Texture.from(image); base.source.scaleMode = 'nearest'; sheet.owned.push(base);
      sheet.frames = Object.fromEntries(Object.entries(WORLD_EVENT_FRAMES).map(([key, [x, y, w, h]]) => {
        const texture = new PIXI.Texture({ source: base.source, frame: new PIXI.Rectangle(x, y, w, h) }); sheet.owned.push(texture);
        return [key, texture];
      }));
    }, error => { if (faults++ < 3) console.warn('[world battle fx] event props', error); });
  }

  const sx = x => x / FX_SCALE;
  const sy = (x, y) => (y - liftAt(x, y)) / FX_SCALE;
  const bodyOf = id => (id === state.tamer.id ? state.tamer : id === state.partner.id ? state.partner : state.enemies.find(body => body.id === id) ?? null);
  const safely = work => { try { work(); } catch (error) { if (faults++ < 3) console.warn('[world battle fx]', error); } };
  function pulse(kind, x, y, fields) {
    if (pulses.length >= PULSE_CAP) pulses.shift();
    pulses.push({ kind, x, y, at: clock, life: 0.45, r: 30, color: 0xffffff, ...fields });
  }
  // Where a body's middle is now, in the move layer's own px; null once it is gone.
  const followBody = id => () => {
    const body = bodyOf(id);
    if (!body || body.hp <= 0) return null;
    const foot = sy(body.x, body.y);
    return { x: sx(body.x), y: foot - BODY_LIFT / FX_SCALE, footY: foot };
  };

  // A move's drawing has both ends, as in the 3v3 scene: the body while it stands, else the point it was aimed at.
  const pointAt = (x, y) => ({ x: sx(x), y: sy(x, y) - BODY_LIFT / FX_SCALE, footY: sy(x, y) });
  const aimAt = (id, x, y) => { const body = followBody(id); return () => body() ?? pointAt(x, y); };
  // What each caster last let go: a blow that lands by touch (a dash, a blink) or a placed move that has just struck
  // draws its hit on the body it struck.
  const released = new Map();
  const archetypeOf = moveId => moves.look?.(moveId)?.v2Archetype ?? null;
  // Slams end in a ground shock: the 3v3 draws it on the slam's own event, here it lands with the blow.
  const SLAMS = new Set(['GRAB_SLAM', 'TELEKINESIS_SLAM', 'LEAP_SLAM', 'SHOCKWAVE_RING']);
  const slam = (moveId, x, y, radius = 128) => { if (SLAMS.has(archetypeOf(moveId))) safely(() => moves.craterShockwave?.({ x, y, moveId, radius })); };
  // A placed move (a zone that lands after `delay`): the set pieces the 3v3 starts when the zone is put down.
  function zonePlaced(event) {
    const x = sx(event.x), y = sy(event.x, event.y), radius = event.radius / FX_SCALE, delay = Math.max(0.2, event.delay);
    if (archetypeOf(event.moveId) === 'RADIAL_SALVO') {
      // Four rings of six shots, as in the 3v3, timed and aimed to land inside this one circle when it strikes.
      const from = followBody(event.sourceId)() ?? { x, footY: y }, salvo = [];
      for (let wave = 0; wave < 4; wave++) for (let spoke = 0; spoke < 6; spoke++) {
        const bearing = spoke * Math.PI / 3 + [0, 0.26, -0.2, 0.12][wave], span = radius * [0.86, 0.52, 0.7, 0.3][wave];
        const launch = delay * (wave * 0.14 + spoke * 0.006), flight = Math.max(0.12, delay * (0.5 + wave * 0.02 + (spoke % 3) * 0.02));
        salvo.push({ x: x + Math.cos(bearing) * span, y: y + Math.sin(bearing) * span * 0.6, bearing, launch, flight });
      }
      safely(() => moves.radialSalvo?.({ moveId: event.moveId, x: from.x, y: from.footY ?? from.y, salvo }));
    } else safely(() => moves.darkEvent?.('place', { moveId: event.moveId, x, y, radius, delay }));
  }
  function onEvent(event) {
    const type = event.type;
    if (type === 'CAST') {
      safely(() => moves.cast({ ...pointAt(event.x, event.y), moveId: event.moveId, windup: event.windup, follow: followBody(event.sourceId), foe: aimAt(event.targetId, event.tx, event.ty), angle: event.angle }));
    } else if (type === 'MOVE_RELEASE') {
      const caster = aimAt(event.sourceId, event.x, event.y), foe = aimAt(event.targetId, event.tx, event.ty);
      released.set(event.sourceId, { moveId: event.moveId, touch: event.shape === 'DASH' || event.shape === 'BLINK', angle: event.angle, hits: 0 });
      if (released.size > 64) released.delete(released.keys().next().value);
      safely(() => moves.release({ ...pointAt(event.x, event.y), angle: event.angle, moveId: event.moveId, melee: event.shape === 'DASH' || event.shape === 'BLINK', follow: followBody(event.sourceId), foe }));
      // A stream (a beam held from the mouth or the hand) is drawn between the two bodies, as the 3v3 draws it.
      if ((event.shape === 'LINE' || event.shape === 'SHOT') && moves.look?.(event.moveId)?.v2Archetype === 'STREAM_BEAM') safely(() => moves.beamStream({ moveId: event.moveId, followStart: caster, followEnd: foe, durationSec: 0.5 }));
      if (event.shape === 'NOVA' || event.shape === 'CONE' || event.shape === 'LINE') safely(() => moves.hit({ x: sx(event.tx), y: sy(event.tx, event.ty) - BODY_LIFT / FX_SCALE, groundY: sy(event.tx, event.ty), moveId: event.moveId, heavy: event.heavy, angle: event.angle, follow: foe, caster }));
      if (event.shape === 'NOVA') slam(event.moveId, sx(event.x), sy(event.x, event.y));
    } else if (type === 'HIT' && event.moveId && released.get(event.sourceId)?.touch && released.get(event.sourceId).moveId === event.moveId) {
      const blow = released.get(event.sourceId);
      // One blow a body here: it is the move's first and its last, so a combo's finisher is drawn too.
      safely(() => moves.hit({ x: sx(event.x), y: sy(event.x, event.y) - BODY_LIFT / FX_SCALE, groundY: sy(event.x, event.y), moveId: event.moveId, heavy: event.heavy, angle: blow.angle, hitIndex: blow.hits++, final: true,
        follow: aimAt(event.targetId, event.x, event.y), caster: aimAt(event.sourceId, event.x, event.y) }));
      slam(event.moveId, sx(event.x), sy(event.x, event.y));
      if (event.heavy && event.sourceKind === 'PARTNER') { freeze(0.05); shake(3); }
    } else if (type === 'TELEGRAPH') {
      if (event.moveId) zonePlaced(event);
    } else if (type === 'SHOT') {
      // The engine draws a shot wherever `follow` says it is: fly it from the caster to where the target is now.
      const from = { x: event.x, y: event.y }, startedAt = clock, travel = Math.max(0.05, event.travel);
      const follow = () => {
        const t = (clock - startedAt) / travel;
        if (t >= 1) return null;
        const target = bodyOf(event.targetId), tx = target?.x ?? event.tx, ty = target?.y ?? event.ty, ease = t * t * (3 - 2 * t);
        const x = from.x + (tx - from.x) * ease, y = from.y + (ty - from.y) * ease;
        return { x: sx(x), y: sy(x, y) - BODY_LIFT / FX_SCALE - Math.sin(t * Math.PI) * 10, footY: sy(x, y) };
      };
      safely(() => moves.projectile({ follow, moveId: event.moveId, angle: Math.atan2(event.ty - event.y, event.tx - event.x), lifeMs: travel * 1000 + 60 }));
    } else if (type === 'MOVE_HIT') {
      safely(() => moves.hit({ x: sx(event.x), y: sy(event.x, event.y) - BODY_LIFT / FX_SCALE, groundY: sy(event.x, event.y), moveId: event.moveId, heavy: event.heavy, angle: event.angle,
        follow: aimAt(event.targetId, event.x, event.y), caster: aimAt(event.sourceId, event.x, event.y) }));
      slam(event.moveId, sx(event.x), sy(event.x, event.y));
      if (event.heavy) { freeze(0.06); shake(4); }
    } else if (type === 'TELEGRAPH_HIT') {
      const mark = event.mark;
      // A placed move strikes: its own burst, whoever threw it. A foe's also keeps the warning marks below.
      if (event.moveId) {
        const at = { x: sx(mark.x), y: sy(mark.x, mark.y), radius: mark.radius / FX_SCALE, moveId: event.moveId };
        let drawn = false;
        safely(() => { drawn = Boolean(moves.darkEvent?.('burst', { ...at, actionId: mark.id })); });
        if (!drawn) safely(() => moves.area(at));
        slam(event.moveId, at.x, at.y, at.radius);
        // The strikes that follow this event are this move landing: each is drawn on the body it lands on.
        released.set(mark.sourceId, { moveId: event.moveId, touch: true, angle: 0, hits: 0 });
      }
      if (!event.friendly) {
        // The blow lands: the heavier it is, the longer the world holds its breath.
        const weight = event.weight ?? 1;
        if (weight >= 2) freeze(weight >= 3 ? 0.11 : 0.06);
        shake(weight * 3.5, 0.2 + weight * 0.05);
        pulse('CRATER', mark.x, mark.y, { shape: mark.shape, r: mark.radius || mark.length * 0.5, inner: mark.inner, angle: mark.angle, spread: mark.spread, length: mark.length, halfWidth: mark.halfWidth, life: 0.9 + weight * 0.25, color: 0x1a0f0a });
        pulse('FLASH', mark.x, mark.y, { shape: mark.shape, r: mark.radius || mark.length * 0.5, inner: mark.inner, angle: mark.angle, spread: mark.spread, length: mark.length, halfWidth: mark.halfWidth, life: 0.16, color: 0xfff1c0 });
      }
    } else if (type === 'WINDUP') pulse('GATHER', event.x, event.y, { sourceId: event.sourceId, r: 30 + event.weight * 12, life: event.warn, color: event.weight >= 3 ? 0xc58bff : 0xff7a3c });
    else if (type === 'HIT') { if (event.heavy && event.sourceKind === 'PARTNER') { freeze(0.05); shake(3); } }
    else if (type === 'BOSS_PHASE') { shake(10, 0.5); pulse('RING', event.x, event.y, { r: 150, life: 0.8, color: 0xc58bff, width: 6 }); }
    else if (type === 'BOSS_DOWN') { freeze(0.18); shake(13, 0.6); pulse('RING', event.x, event.y, { r: 200, life: 1.1, color: 0xfff1c0, width: 8 }); }
    else if (type === 'SUMMON') pulse('RING', event.x, event.y, { r: 80, life: 0.5, color: 0xff5a4a, width: 3 });
    else if (type === 'LEVEL_UP') pulse('RISE', event.x, event.y, { r: 26, life: 0.9, color: 0x7fe9ff });
    else if (type === 'HEAL') pulse('RISE', event.x, event.y, { r: 14, life: 0.6, color: 0x7dffa0 });
    else if (type === 'BLOCK' || type === 'SHIELD') pulse('RING', event.x, event.y, { r: 20, life: 0.3, color: 0x9fd8ff, width: 3 });
    else if (type === 'BURST_START') { shake(6, 0.4); pulse('RING', event.x, event.y, { r: 110, life: 0.7, color: 0xc58bff, width: 7 }); pulse('RISE', event.x, event.y, { r: 30, life: 1, color: 0xffe9ff }); }
    else if (type === 'BURST_END') pulse('RING', event.x, event.y, { r: 46, life: 0.4, color: 0x8a7aa8, width: 3 });
    else if (type === 'PARTNER_UP') pulse('RISE', event.x, event.y, { r: 22, life: 0.8, color: 0xfff1a0 });
    else if (type === 'PICKUP' || type === 'LOOT') pulse('RING', event.x, event.y, { r: 12, life: 0.25, color: 0xffe066, width: 2 });
    else if (type === 'ALERT') pulse('BANG', event.x, event.y, { life: 0.5, color: event.kind === 'MINION' ? 0xffd34d : 0xff5a3c });
    else if (type === 'RIVAL_HOSTILE') pulse('BANG', event.x, event.y, { life: 1.1, color: 0xff2a1a, big: true });
    else if (type === 'CARD_THROWN') pulse('CARD', event.x, event.y, { tx: event.tx, ty: event.ty, life: event.seconds, color: 0xfdf6e3 });
    else if (type === 'CARD_LAND') pulse('RING', event.x, event.y, { r: event.radius, life: 0.5, color: 0x9fd8ff, width: 4 });
    else if (type === 'EXTRACT_READY') pulse('RING', event.x, event.y, { r: 70, life: 0.7, color: 0x7dffa0, width: 5 });
    // Map events.
    else if (type === 'EVENT_DONE') { pulse('RING', event.x, event.y, { r: 60, life: 0.6, color: EVENT_TONE[event.kind] ?? 0xffffff, width: 5 }); pulse('RISE', event.x, event.y, { r: 26, life: 1, color: EVENT_TONE[event.kind] ?? 0xffffff }); if (event.result === 'FAILED') shake(4); }
    else if (type === 'SHRINE_PAID') { freeze(0.06); pulse('RING', event.x, event.y, { r: 34, life: 0.5, color: 0xff4a5a, width: 4 }); }
    else if (type === 'CURSE') { freeze(0.1); shake(9, 0.45); pulse('RING', event.x, event.y, { r: 150, life: 0.9, color: 0xc070ff, width: 7 }); }
    else if (type === 'TRIAL_START' || type === 'TRIAL_WAVE') { shake(type === 'TRIAL_WAVE' ? 5 : 3, 0.3); pulse('RING', event.x, event.y, { r: 160, life: 0.6, color: 0xff6a4a, width: 6 }); }
    else if (type === 'BOUGHT') pulse('RISE', event.x, event.y, { r: 18, life: 0.7, color: 0xffd34d });
    else if (type === 'BANKED') pulse('RISE', event.x, event.y, { r: 30, life: 0.9, color: 0x7dffa0 });
  }

  function markPath(target, mark, x, y, grow = 1) {
    if (mark.shape === 'CIRCLE') target.circle(x, y, mark.r * grow);
    else if (mark.shape === 'RING') target.circle(x, y, mark.r * grow);
    else if (mark.shape === 'CONE') target.moveTo(x, y).arc(x, y, mark.r * grow, mark.angle - mark.spread, mark.angle + mark.spread).closePath();
    else {
      const cos = Math.cos(mark.angle), sin = Math.sin(mark.angle), w = mark.halfWidth, l = mark.length * grow;
      target.poly([x - sin * w, y + cos * w, x + sin * w, y - cos * w, x + cos * l + sin * w, y + sin * l - cos * w, x + cos * l - sin * w, y + sin * l + cos * w]);
    }
    return target;
  }

  function draw() {
    under.clear(); over.clear();
    const now = state.time;
    // Card areas: cover is a calm blue floor, smoke a grey one.
    for (const area of state.zones) {
      const y = area.y - liftAt(area.x, area.y), fade = Math.min(1, (area.until - now) / 0.6);
      if (area.kind === 'SMOKE') {
        under.circle(area.x, y, area.radius).fill({ color: 0xc8d2dc, alpha: 0.3 * fade });
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + clock * 0.3; under.circle(area.x + Math.cos(a) * area.radius * 0.55, y + Math.sin(a) * area.radius * 0.5, area.radius * 0.36).fill({ color: 0xe6edf2, alpha: 0.22 * fade }); }
      } else under.circle(area.x, y, area.radius).fill({ color: 0x4fa8ff, alpha: 0.16 * fade }).stroke({ color: 0x9fd8ff, width: 2, alpha: 0.8 * fade });
    }
    // The partner's own zone moves: blue, so they never read as a thing to walk out of.
    for (const mark of state.telegraphs) {
      if (!mark.friendly || mark.resolved) continue;
      const y = mark.y - liftAt(mark.x, mark.y), k = Math.min(1, (now - mark.startedAt) / Math.max(0.01, mark.hitsAt - mark.startedAt));
      under.circle(mark.x, y, mark.radius).fill({ color: 0x3f9bff, alpha: 0.14 }).stroke({ color: 0x8fd0ff, width: 2, alpha: 0.9 });
      under.circle(mark.x, y, mark.radius * k).fill({ color: 0x8fd0ff, alpha: 0.22 });
    }
    // The way out fills as the tamer stands in it.
    const point = state.extraction;
    if (point && point.progress > 0 && !point.open) {
      const y = point.y - liftAt(point.x, point.y);
      // An arc continues from wherever the pen last stood unless it is moved to the arc's start first.
      under.moveTo(point.x, y - point.radius).arc(point.x, y, point.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * point.progress).stroke({ color: 0x7dffa0, width: 4, alpha: 0.95 });
    }
    drawEvents();
    // Timed effects.
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i], age = (clock - p.at) / p.life;
      if (age >= 1) { pulses.splice(i, 1); continue; }
      const y = p.y - liftAt(p.x, p.y), ease = 1 - (1 - age) * (1 - age);
      if (p.kind === 'RING') over.circle(p.x, y, p.r * (0.3 + 0.7 * ease)).stroke({ color: p.color, width: (p.width ?? 3) * (1 - age) + 0.5, alpha: 1 - age });
      else if (p.kind === 'RISE') { for (let k = 0; k < 3; k++) over.circle(p.x + (k - 1) * p.r * 0.45, y - 8 - ease * (22 + k * 6), 2.2 * (1 - age) + 0.6).fill({ color: p.color, alpha: 1 - age }); over.circle(p.x, y, p.r * (0.5 + 0.5 * ease)).stroke({ color: p.color, width: 2, alpha: 0.7 * (1 - age) }); }
      else if (p.kind === 'CRATER') markPath(under, p, p.x, y).fill({ color: p.color, alpha: 0.34 * (1 - age) });
      else if (p.kind === 'FLASH') markPath(under, p, p.x, y).fill({ color: p.color, alpha: 0.6 * (1 - age) });
      else if (p.kind === 'GATHER') {
        // A ring closing on the body that is about to strike.
        const body = bodyOf(p.sourceId), bx = body?.x ?? p.x, by = (body?.y ?? p.y) - liftAt(bx, body?.y ?? p.y) - BODY_LIFT;
        over.circle(bx, by, p.r * (1.6 - 1.3 * ease) + 4).stroke({ color: p.color, width: 2 + 3 * age, alpha: 0.35 + 0.6 * age });
      } else if (p.kind === 'BANG') {
        const rise = Math.min(1, age * 5), top = y - 44 - rise * 8, size = p.big ? 1.5 : 1;
        over.roundRect(p.x - 2 * size, top - 12 * size, 4 * size, 9 * size, 1.5).fill({ color: p.color, alpha: 1 - age * age }).circle(p.x, top, 2.2 * size).fill({ color: p.color, alpha: 1 - age * age });
      } else if (p.kind === 'CARD') {
        const x = p.x + (p.tx - p.x) * age, flat = p.y + (p.ty - p.y) * age, arc = Math.sin(age * Math.PI) * 34;
        const cy = flat - liftAt(x, flat) - 16 - arc, tilt = Math.cos(clock * 22) * 4;
        over.poly([x - 4, cy - 6 + tilt * 0.3, x + 4, cy - 6 - tilt * 0.3, x + 4, cy + 6 - tilt * 0.3, x - 4, cy + 6 + tilt * 0.3]).fill({ color: p.color }).stroke({ color: 0x1c2a3a, width: 1.2 });
      }
    }
  }

  // Marks round the map events: the glow of a cursed chest or a shrine, a trial's ring and clock, and a
  // small diamond floating over every event still to use, so a player can find them.
  function drawEvents() {
    for (const event of state.events ?? []) {
      if (!seen(event.x, event.y)) continue;
      const y = event.y - liftAt(event.x, event.y), tone = EVENT_TONE[event.kind] ?? 0xffffff, beat = 0.5 + 0.5 * Math.sin(clock * 3 + event.id);
      if (event.kind === 'TRIAL' && event.status === 'ACTIVE') {
        const alarm = event.outsideSince !== null && Math.sin(clock * 18) > 0;
        under.circle(event.x, y, event.ring).fill({ color: 0xff6a4a, alpha: 0.07 }).stroke({ color: alarm ? 0xffffff : 0xff6a4a, width: 3, alpha: 0.85 });
        under.moveTo(event.x, y - event.ring - 8).arc(event.x, y, event.ring + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * event.progress).stroke({ color: 0xffe066, width: 4, alpha: 0.9 });
      }
      if (event.status !== 'READY') continue;
      // The diamond floats over the prop's top: its feet row less any lean forward, or a flat spring's far rim.
      const frame = worldEventFrame(event), rise = (WORLD_EVENT_FEET[frame]?.[1] ?? 20) * PROP_SCALE - (FOOT_Y[frame] ?? 0);
      const near = state.nearEvent === event.id, top = y - rise - 14 - Math.sin(clock * 2.6 + event.id) * 3, size = near ? 7 : 5;
      over.poly([event.x, top - size, event.x + size * 0.8, top, event.x, top + size, event.x - size * 0.8, top]).fill({ color: tone }).stroke({ color: 0x10141c, width: 1.5 });
      if (near) over.circle(event.x, y, event.reach + 6).stroke({ color: tone, width: 2, alpha: 0.5 + beat * 0.4 });
    }
  }

  /** Map events' props for the scene's body layer, so bodies pass in front of and behind them. */
  function props(add, view) {
    if (!sheet.frames) return;
    for (const event of state.events ?? []) {
      if (!seen(event.x, event.y)) continue;
      if (view && (event.x < view.left - 140 || event.x > view.right + 140 || event.y < view.top - 140 || event.y > view.bottom + 140)) continue;
      const key = worldEventFrame(event), texture = sheet.frames[key], [, , w, h] = WORLD_EVENT_FRAMES[key], [fx, fy] = WORLD_EVENT_FEET[key];
      // Spent: grey, except the merchant (always open) and the spring (its frame already shows the mud).
      const used = event.status !== 'READY' && event.status !== 'ACTIVE' && event.kind !== 'MERCHANT' && event.kind !== 'SPRING';
      // A cursed chest or a shrine still to use glows on the ground under it, drawn with the ground shadows.
      if (event.status === 'READY' && (event.kind === 'CURSED' || event.kind === 'SHRINE')) {
        const beat = 0.5 + 0.5 * Math.sin(clock * 3 + event.id), radius = event.kind === 'SHRINE' ? 34 : 24;
        add({ texture: null, quad: null, worldX: event.x, worldY: event.y, shadow: { radiusX: radius + beat * 6, radiusY: (radius + beat * 6) * 0.45, color: EVENT_TONE[event.kind], alpha: 0.32 + beat * 0.22 } });
      }
      const S = PROP_SCALE, quad = [[-fx * S, -fy * S], [-fx * S, (h - fy) * S], [(w - fx) * S, (h - fy) * S], [(w - fx) * S, -fy * S]];
      add({ texture, quad, worldX: event.x, worldY: event.y + (FOOT_Y[key] ?? 0), color: used ? 0x8a8a8a : 0xffffff, groundTint: false, flat: FLAT.has(key),
        shadow: BLOB_SHADOW.has(key) ? { radiusX: w * S * 0.4, radiusY: w * S * 0.4 * 0.42, color: 0x02070a, alpha: 0.4 } : null });
    }
  }

  return Object.freeze({
    props,
    /** events: the battle's events of this frame. dtMs: the scene's frame time. */
    frame(events, dtMs) {
      if (disposed) return;
      const dt = Math.min(100, Math.max(0, dtMs)) / 1000;
      clock += dt;
      for (const event of events) onEvent(event);
      safely(prepareKits);
      safely(() => moves.update(dtMs));
      draw();
    },
    diagnostics: () => ({ pulses: pulses.length, faults, moves: moves.getDiagnostics?.() ?? null }),
    dispose() {
      if (disposed) return; disposed = true;
      pulses.length = 0;
      safely(() => moves.dispose());
      // The frames share the sheet's source: they go first, then the sheet with its source.
      const [base, ...cuts] = sheet.owned;
      for (const texture of cuts) texture.destroy(false);
      base?.destroy(true);
      sheet.owned.length = 0; sheet.frames = null;
      for (const node of [under, over, moveGround, moveFront]) { node.parent?.removeChild(node); node.destroy({ children: true }); }
    }
  });
}
