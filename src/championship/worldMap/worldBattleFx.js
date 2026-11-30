// World map battle: what the fight looks like beyond bodies and red marks (batch 2, 2026-11-30).
//
// The zone scene (worldZoneScene.js) calls this once through its `fx` hook and then
// every frame with the battle's events. It draws:
//  - the partner's moves with the 3v3's own move effects (dataArenaPixelFxV2, pure
//    Graphics, no assets), at the place the field fight says they happen;
//  - the weight of an elite's or a boss's blow: hit-stop and shake through the scene,
//    a gathering ring during the wind-up and a mark left on the ground;
//  - what lies on the ground (coins, items, card charges), card areas (cover, smoke),
//    the partner's own zone moves in blue, a thrown card in flight, and short rings for
//    level-ups, heals, bursts and pick-ups.
//
// Presentation only: it reads battle.state and never changes it. Everything is driven
// by the dtMs the scene hands over (the one Pixi ticker); nothing here sets a timer.
// Its Graphics are created once, cleared and redrawn each frame, and destroyed in
// dispose(); timed effects live in a capped list.

import { createDataArenaPixelFxV2 } from '../presentation/dataArena/dataArenaPixelFxV2.js';

const FX_SCALE = 0.5;          // the 3v3 draws for a wider arena; half size sits right in a field
const PULSE_CAP = 48;
const BODY_LIFT = 18;          // from a body's feet to its middle, world px

export function createWorldBattleFx({ PIXI, ground, front, liftAt, battle, freeze = () => {}, shake = () => {}, reducedMotion = null }) {
  const calm = reducedMotion ?? Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const state = battle.state;
  const under = new PIXI.Graphics(), over = new PIXI.Graphics();
  const moveGround = new PIXI.Container(), moveFront = new PIXI.Container();
  moveGround.scale.set(FX_SCALE); moveFront.scale.set(FX_SCALE);
  ground.addChild(under, moveGround); front.addChild(moveFront, over);
  const moves = createDataArenaPixelFxV2({ PIXI, ground: moveGround, front: moveFront, quality: calm ? 'low' : 'high', reducedMotion: calm });
  const pulses = [];             // { kind, x, y, r, color, at, life, ... } in seconds of this layer's own clock
  let clock = 0, faults = 0, disposed = false;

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

  function onEvent(event) {
    const type = event.type;
    if (type === 'CAST') {
      safely(() => moves.cast({ x: sx(event.x), y: sy(event.x, event.y) - BODY_LIFT / FX_SCALE, moveId: event.moveId, windup: event.windup, follow: followBody(event.sourceId), angle: event.angle }));
    } else if (type === 'MOVE_RELEASE') {
      safely(() => moves.release({ x: sx(event.x), y: sy(event.x, event.y) - BODY_LIFT / FX_SCALE, angle: event.angle, moveId: event.moveId, melee: event.shape === 'DASH' || event.shape === 'BLINK', follow: followBody(event.sourceId) }));
      if (event.shape === 'NOVA' || event.shape === 'CONE' || event.shape === 'LINE') safely(() => moves.hit({ x: sx(event.tx), y: sy(event.tx, event.ty) - BODY_LIFT / FX_SCALE, groundY: sy(event.tx, event.ty), moveId: event.moveId, heavy: event.heavy, angle: event.angle }));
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
      safely(() => moves.hit({ x: sx(event.x), y: sy(event.x, event.y) - BODY_LIFT / FX_SCALE, groundY: sy(event.x, event.y), moveId: event.moveId, heavy: event.heavy, angle: event.angle }));
      if (event.heavy) { freeze(0.06); shake(4); }
    } else if (type === 'TELEGRAPH_HIT') {
      const mark = event.mark;
      if (event.friendly) safely(() => moves.area({ x: sx(mark.x), y: sy(mark.x, mark.y), radius: mark.radius / FX_SCALE, moveId: event.moveId }));
      else {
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
      under.arc(point.x, y, point.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * point.progress).stroke({ color: 0x7dffa0, width: 4, alpha: 0.95 });
    }
    // What lies on the ground.
    for (const drop of state.drops) {
      const born = now - drop.bornAt, hop = Math.max(0, Math.sin(Math.min(1, born / 0.35) * Math.PI)) * 9, bob = Math.sin(clock * 4 + drop.id) * 1.2;
      const y = drop.y - liftAt(drop.x, drop.y);
      under.ellipse(drop.x, y, 4.5, 2).fill({ color: 0x02070a, alpha: 0.35 });
      const top = y - 5 - hop - bob;
      if (drop.kind === 'COINS') over.poly([drop.x, top - 4.5, drop.x + 4, top, drop.x, top + 4.5, drop.x - 4, top]).fill({ color: 0xffd34d }).stroke({ color: 0x5a3a08, width: 1 });
      else if (drop.kind === 'CHARGE') over.roundRect(drop.x - 3.5, top - 5, 7, 10, 1.5).fill({ color: 0xbfe3ff }).stroke({ color: 0x16324a, width: 1 });
      else over.roundRect(drop.x - 4, top - 4, 8, 8, 2).fill({ color: 0x7dffa0 }).stroke({ color: 0x0f3a22, width: 1 }).rect(drop.x - 0.8, top - 2.5, 1.6, 5).fill({ color: 0xffffff }).rect(drop.x - 2.5, top - 0.8, 5, 1.6).fill({ color: 0xffffff });
    }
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

  return Object.freeze({
    /** events: the battle's events of this frame. dtMs: the scene's frame time. */
    frame(events, dtMs) {
      if (disposed) return;
      const dt = Math.min(100, Math.max(0, dtMs)) / 1000;
      clock += dt;
      for (const event of events) onEvent(event);
      safely(() => moves.update(dtMs));
      draw();
    },
    diagnostics: () => ({ pulses: pulses.length, faults, moves: moves.getDiagnostics?.() ?? null }),
    dispose() {
      if (disposed) return; disposed = true;
      pulses.length = 0;
      safely(() => moves.dispose());
      for (const node of [under, over, moveGround, moveFront]) { node.parent?.removeChild(node); node.destroy({ children: true }); }
    }
  });
}
