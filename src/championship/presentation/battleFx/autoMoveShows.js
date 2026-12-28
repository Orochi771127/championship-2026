// Moves of the normal battle that are drawn from the 3v3's pixel parts (rows: autoMoveShowRows.js). Presentation only: the
// battle keeps its launch, flight, contact and damage; this file hands its moments to the shared drawing engine and says
// which of the battle's older pictures give way. A move whose sheets are not loaded yet keeps the older pictures.
import {createReadableEffects, layersOf} from '../dataArena/dataArenaPbReadableInk.js';
import {AUTO_MOVE_SHOW_CASTERS, AUTO_MOVE_SHOWS} from './autoMoveShowRows.js';

const LEAD_TICKS = 24, BRIEF_TICKS = 36, FLIGHT_S = 0.34, WAIT_S = 1.4, AGAIN_S = 0.14, TALL = 85; // a body of the table stands about this tall
const STAGES = ['start', 'loop', 'end'], SHARED = 'shared-ink';
/** The drawings this move asks for ("pack/clip"), without the parts every move shares. */
export function partsOfAutoMove(moveId) {
  const parts = new Set(), add = part => { parts.add(part); parts.add(part + '-shine'); };
  for (const [part, , o] of layersOf(AUTO_MOVE_SHOWS[moveId] ?? {})) {
    if (part.startsWith(SHARED + '/')) continue;
    for (const name of part.includes('*') ? STAGES.map(stage => part.replace('*', stage)) : [part]) add(name);
    if (o?.beam && !o.bare) for (const end of ['muzzle', 'impact']) for (const stage of STAGES) add(`kit-beam/${end}-${stage}`);
  }
  return [...parts];
}
// Each move has one small sheet with only its own drawings (scripts/vfx/build_auto_move_sheets.py): the packs they come
// from hold many more, and whole they were a phone's picture memory for nothing.
const PACKS = new Map(Object.keys(AUTO_MOVE_SHOWS).map(id => [Number(id), Object.freeze(['auto-' + id])]));
const OWN = new Set([...PACKS.values()].flat());
/** The sheet this move draws with; none for a move without a show here. */
export const autoMoveShowPacks = moveId => PACKS.get(moveId) ?? [];
/** True for a sheet only these moves use: it goes when its partner no longer fights. */
export const isAutoMoveSheet = pack => OWN.has(pack);
/** The sheets a fielded partner may need. */
export const autoMoveShowPacksOf = species => {
  const id = Number(String(species).replace(/\D/g, ''));
  return [...new Set(Object.entries(AUTO_MOVE_SHOW_CASTERS).filter(([, caster]) => [caster].flat().includes(id)).flatMap(([moveId]) => autoMoveShowPacks(Number(moveId))))];
};

export function createAutoMoveShows({parts, reducedMotion = false}) {
  const live = [], casts = new Map(), shown = new Map(), late = new Map(), passed = new Set(); // caster slot -> its last cast, the move it was, a cast whose sheet came too late; casts a newer one took over from
  let unit = 1, pen = 1, telling = 0, sheet = ''; // the size and the move of the script that is speaking; of the picture being drawn
  const effects = createReadableEffects((life, draw) => live.push({life, draw, unit, moveId: telling, age: 0}), AUTO_MOVE_SHOWS);
  const g = {part(pack, clip, t, x, y, {scale = 1, scaleX = scale, scaleY = scale, ...look} = {}) {
    const own = pack !== SHARED;
    if (own && !parts.ready(sheet)) return false;
    return parts.draw(own ? sheet : pack, own ? pack + '/' + clip : clip, t, x * pen, y * pen, {...look, scaleX: scaleX * pen, scaleY: scaleY * pen});
  }};
  const ready = moveId => PACKS.has(moveId) && PACKS.get(moveId).every(pack => parts.ready(pack));
  const sizeOf = body => Math.min(1.5, Math.max(0.34, Math.sqrt(body.width * (body.height || body.width)) / TALL));
  const waist = body => body.top + body.height * 0.55; // rises with a body that leaves the ground
  /** A body in the table's units, seen at its waist. */
  const point = (body, at) => body && {x: (body.drawnX ?? body.x) / at, y: waist(body) / at, footY: body.groundY / at};
  const nearest = (body, bodies) => {
    let best = null, gap = Infinity;
    for (const other of bodies?.values() ?? []) if (other.team !== body.team && !other.down && other.width > 0) {
      const far = Math.hypot(other.x - body.x, other.groundY - body.groundY); if (far < gap) { gap = far; best = other; }
    }
    return best;
  };

  // The battle uses its object numbers again, often at once; `cast` counts every launch.
  const castOf = launch => launch.cast ?? launch.object;

  function begin(launch, bodies) {
    const before = casts.get(launch.ownerSlot); if (before) { before.flying = false; before.done = true; }
    const body = bodies?.get(launch.ownerSlot);
    if (!(body?.width > 0) || body.down || !ready(launch.moveId)) return null;
    const aimed = bodies.get(launch.targetSlot), foe = aimed?.width > 0 ? aimed : nearest(body, bodies);
    if (!foe) return null;
    const cast = {slot: launch.ownerSlot, moveId: launch.moveId, id: castOf(launch), script: effects[launch.moveId].script, targetSlot: foe.slot, body, foe,
      size: (sizeOf(body) + sizeOf(foe)) / 2, released: null, done: false, flying: false, hits: 0, last: -1, gone: 0};
    casts.set(cast.slot, cast); shown.set(cast.slot, cast.moveId);
    return cast;
  }
  /** Which way the move goes. A body that has dived onto its foe keeps the way it came. */
  const angleOf = cast => {
    const dx = cast.foe.x - cast.body.x, dy = waist(cast.foe) - waist(cast.body);
    return cast.angle != null && Math.hypot(dx, dy) < cast.foe.width * 0.6 ? cast.angle : Math.atan2(dy, dx);
  };
  /** What a phase of the table is told: who, whom and which way. The bodies are read again for every picture. */
  const event = (cast, more = {}) => {
    const at = unit = cast.size; telling = cast.moveId;
    return {...point(cast.body, at), angle: cast.angle = angleOf(cast), follow: () => cast.body.down ? null : {...point(cast.body, at), aim: cast.hits ? cast.angle : cast.angle = angleOf(cast)}, foe: () => point(cast.foe, at), ...more};
  };

  function release(cast) {
    cast.released = 0;
    cast.script.release?.(event(cast));
    if (!cast.script.projectile || reducedMotion) return; // less motion: no flight, the blow says it
    cast.flying = true;
    const from = point(cast.body, cast.size), at = cast.size;
    cast.script.projectile(event(cast, {life: WAIT_S, follow: () => {
      if (!cast.flying) return null;
      const to = point(cast.foe, at), late = Math.max(0, cast.released - FLIGHT_S) / (WAIT_S - FLIGHT_S), stop = 1 - Math.min(0.4, 26 / Math.max(1, Math.hypot(to.x - from.x, to.y - from.y)));
      const q = 0.85 * Math.min(1, cast.released / FLIGHT_S) + 0.15 * Math.min(1, late); // a slow battle: it creeps on, it never hangs still
      return {x: from.x + (to.x - from.x) * q * stop, y: from.y + (to.y - from.y) * q * stop, angle: cast.angle};
    }}));
  }

  /** New casts and releases. Before the hits of the same step: a move without a wind-up strikes as it is launched. */
  function follow(view, bodies) {
    const active = view.nativeLifecycle?.active ?? [], cue = view.specialPrelude;
    for (const id of passed) if (!active.some(a => castOf(a) === id)) passed.delete(id);
    for (const launch of active) {
      if (!PACKS.has(launch.moveId) || launch.phase === 'DONE' || passed.has(castOf(launch))) continue; // a partner may cast again while its last launch is still under way
      const waiting = launch.phase === 'PRELUDE', left = waiting && cue?.slot === launch.ownerSlot ? cue.endFrame - cue.frame : BRIEF_TICKS;
      let cast = casts.get(launch.ownerSlot);
      if (cast?.id !== castOf(launch)) {
        // Some moves are launched without the pause that announces the others: their wind-up shows as the wait begins.
        if ((waiting && left > LEAD_TICKS && left !== BRIEF_TICKS) || late.get(launch.ownerSlot) === castOf(launch)) continue;
        shown.delete(launch.ownerSlot);
        if (cast) passed.add(cast.id);
        cast = begin(launch, bodies);
        if (!cast) { if (!waiting) late.set(launch.ownerSlot, castOf(launch)); continue; }
        late.delete(launch.ownerSlot);
        if (waiting && !reducedMotion) cast.script.cast?.(event(cast, {windup: Math.max(0.12, left / 60)}));
      }
      if (!waiting && cast.released === null) release(cast);
    }
  }

  /** `dt`: ms of the picture, 0 while a hit holds it still. */
  function update(view, bodies, dt) {
    const active = view.nativeLifecycle?.active ?? [], step = dt / 1000;
    for (const [slot, cast] of casts) {
      cast.body = bodies?.get(slot) ?? cast.body; cast.foe = bodies?.get(cast.targetSlot) ?? cast.foe;
      if (cast.done || cast.released === null) continue;
      cast.released += step;
      if (cast.flying && cast.released >= WAIT_S) cast.flying = false;
      if (!active.some(a => a.ownerSlot === slot && castOf(a) === cast.id && a.phase !== 'DONE')) cast.gone += step;
      if (cast.gone > 0.3) { cast.flying = false; cast.done = true; }
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const hero = live[i]; hero.age += step;
      if (hero.age >= hero.life) live.splice(i, 1);
    }
    for (const hero of live) {
      pen = unit = hero.unit; telling = hero.moveId; sheet = 'auto-' + telling;
      if (!reducedMotion) { hero.draw(hero, hero.age / hero.life, step, g); if (hero.age >= hero.life) hero.life = 0; continue; }
      // Reduced motion: one still picture of the blow, no flight and no spin.
      const age = hero.age; hero.age = hero.life * 0.35; hero.draw(hero, 0.35, 0, g); hero.age = age;
    }
  }
  return {
    follow, update, ready,
    /** The battle's own hit. True when this file draws it. */
    contact(c, bodies) {
      if (!this.owns({slot: c.slot, moveId: c.moveId})) return false;
      const cast = casts.get(c.slot), foe = bodies?.get(c.targetSlot);
      if (!cast || !(foe?.width > 0)) return true;
      if (cast.released === null) release(cast);
      cast.flying = false;
      if (cast.last >= 0 && cast.released - cast.last < AGAIN_S && cast.struck === c.targetSlot) return true; // blows on top of each other: one picture
      cast.last = cast.released; cast.struck = c.targetSlot;
      const to = {...cast, foe}, at = unit = (sizeOf(foe) * 0.6 + cast.size * 0.4) * (AUTO_MOVE_SHOWS[c.moveId].blow ?? 1), spot = point(foe, at);
      telling = cast.moveId;
      cast.script.hit?.({x: spot.x, y: spot.y, groundY: spot.footY, angle: angleOf(to), hitIndex: cast.hits++, follow: () => point(foe, at), caster: () => point(cast.body, at), final: null});
      return true;
    },
    /** True for the battle's older pictures of a cast that has its show. */
    owns: origin => origin != null && shown.has(origin.slot) && shown.get(origin.slot) === origin.moveId,
    size: () => live.length,
    clear() { live.length = 0; casts.clear(); shown.clear(); late.clear(); passed.clear(); }
  };
}
