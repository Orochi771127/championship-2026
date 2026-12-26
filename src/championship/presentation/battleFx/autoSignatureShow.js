// The partners' own specials in the normal battle: this file only tells a show (presentation/signatureShows) who, whom
// and which tick. Presentation only: the battle keeps its launch, contact, damage and length. The tick is the one the
// partner's special drawings are played on (`clock`), so body and effects cannot drift apart.
import {SIGNATURE_SHOW_MOVES, signatureShow} from '../signatureShows/index.js';
import {landsAt, showTick} from '../signatureShows/stage.js';

const MOVES = new Set(SIGNATURE_SHOW_MOVES);
export const SHOW_PICTURES = 48; // the most pictures of one special at once; every show keeps to it by itself, this is the rail

export function createSignatureShows({parts, reducedMotion = false}) {
  const live = new Map(); // caster slot -> its show
  const shown = new Map(); // caster slot -> the move its last show was for: the battle's own sprites of it outlive the show
  let left = 0;
  const brush = {ready: pack => parts.ready(pack), draw: (...picture) => left-- > 0 && parts.draw(...picture)};
  const px = (at, rect, scale) => ({x: rect.x + at.x * scale, y: rect.y + at.y * scale, width: at.width * scale, height: at.height * scale});
  // Where the battle has it standing, not where a show has carried its drawing.
  const native = (body, rect, scale) => ({x: ((body.standX ?? body.x) - rect.x) / scale, y: ((body.standY ?? body.groundY) - rect.y) / scale, width: body.width / scale, height: body.height / scale});

  function begin(launch, cue, view, species, bodies, rect, scale) {
    const body = bodies?.get(launch.ownerSlot), look = signatureShow(launch.moveId, species);
    shown.delete(launch.ownerSlot);
    if (!look || !(body?.width > 0) || body.down || !parts.ready(look.pack)) return;
    let foe = bodies.get(launch.targetSlot);
    if (!(foe?.width > 0)) {
      let gap = Infinity; foe = null;
      for (const other of bodies.values()) if (other.team !== body.team && !other.down && other.width > 0) {
        const far = Math.hypot(other.x - body.x, other.groundY - body.groundY); if (far < gap) { gap = far; foe = other; }
      }
    }
    if (!foe) return;
    shown.set(launch.ownerSlot, launch.moveId);
    const from = native(body, rect, scale), to = native(foe, rect, scale);
    live.set(launch.ownerSlot, {look, moveId: launch.moveId, object: launch.object, start: cue.startFrame, begun: (view.animationFrame ?? view.clock?.frames ?? 0) - cue.startFrame, frame: 0, hitAt: 0, stand: from, tick: 0, struck: null, since: null, hit: false, again: [], leave: look.leave,
      late: landsAt(look, Math.hypot(to.x - from.x, to.y - from.y)) - 85, side: Math.sign(foe.x - body.x) || Math.sign(body.facing) || 1, from, to});
  }

  /** `dt`: ms of the picture. After its blow the battle hurries on to make up for the freeze; what falls and flies does not. */
  function update(view, bodies, dt, rect, scale) {
    const cue = view.specialPrelude, frame = view.animationFrame ?? view.clock?.frames ?? 0;
    for (const launch of view.nativeLifecycle?.active ?? []) {
      if (!MOVES.has(launch.moveId) || launch.phase !== 'PRELUDE' || cue?.slot !== launch.ownerSlot || cue.moveId !== launch.moveId) continue;
      if (live.get(launch.ownerSlot)?.start !== cue.startFrame) begin(launch, cue, view, view.combatants?.[launch.ownerSlot]?.speciesId, bodies, rect, scale);
    }
    for (const [slot, show] of live) {
      const {look} = show, body = bodies?.get(slot), tick = showTick(frame - show.start, show.late, look.strike);
      if (show.struck !== null) { show.since += dt * 0.06; show.again = show.again.map(age => age + dt * 0.06).filter(age => age < look.echo); }
      show.frame = frame; // of many hits the next may be on its way, also while the battle stands still
      const more = look.echo && (frame - show.hitAt < look.echo || (view.nativeLifecycle?.active ?? []).some(a => a.ownerSlot === slot && a.moveId === show.moveId));
      if (tick < 0 || (tick >= look.ticks && show.since >= look.after && !more)) { live.delete(slot); continue; }
      show.tick = tick;
      if (show.struck === null && (show.hit || tick >= look.latest)) { show.struck = tick; show.since = 0; }
      // It evolves: the new form stands where the battle has it. It is hit, thrown or walks off (its drawings end by the same
      // rule, stepSignatureMove): it goes back at once. A move shifts its caster a few pixels by itself, that is not it.
      if (body?.evolving) show.gone = true;
      const now = body ? native(body, rect, scale) : show.stand;
      if (tick <= 90) show.stand = now;
      else if (body && tick < show.leave && (body.down || body.acting === false || Math.hypot(now.x - show.stand.x, now.y - show.stand.y) > 24)) show.leave = tick;
      show.px = {from: px(show.from, rect, scale), at: px(now, rect, scale), to: px(show.to, rect, scale), side: show.side, tick, struck: show.struck, since: show.since, again: show.again, leave: show.leave, reducedMotion};
      left = SHOW_PICTURES;
      look.draw(brush, show.px);
    }
  }

  return {
    update,
    /** The battle's own hit: the grove comes down. */
    contact(c) {
      const show = live.get(c.slot);
      if (!show || show.moveId !== c.moveId) return false;
      // A move that hits many times: a show with an `echo` (how long one is seen) has a smaller blow for each of the others.
      if (show.struck !== null && show.look.echo && show.since > 8 && !(show.again.at(-1) < 8)) show.again.push(0);
      show.hit = true; show.hitAt = show.frame;
      return true;
    },
    /** True for the battle's plain effect sprites of a cast that has its show. */
    owns: origin => origin != null && shown.has(origin.slot) && shown.get(origin.slot) === origin.moveId,
    /** The tick of a caster's special drawings: its show's own. A show that began late (its parts came late) never turns them back. */
    clock(slot, tick) { const show = live.get(slot); return show ? Math.max(Math.min(tick, show.begun), showTick(tick, show.late, show.look.strike)) : tick; },
    /** Where the caster's drawing is, next to where the battle has it standing. */
    body(slot) { const show = live.get(slot); return show?.px && !show.gone ? show.look.body?.(show.px) ?? null : null; },
    size: () => live.size,
    clear: () => { live.clear(); shown.clear(); }
  };
}
