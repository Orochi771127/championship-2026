// OWN_SPECIALS_20261226: a partner's own special in the 3v3. The show itself (presentation/signatureShows) is the one of
// the normal battle; this file only tells it who, whom and which tick. Presentation only: the simulation keeps the cast,
// the place of the blow and the damage.
import { loadSignatureShows, signatureShow } from '../signatureShows/index.js';
import { fetchPbPack, loadPbPack } from './dataArenaPbPartLibrary.js';
import { isOwnSpecial, ownSpecialOf, ownSpecialRecord } from '../../modes/dataArena/dataArenaSignature.js';

export const SHOW_PICTURES = 48; // the most pictures of one special at once, as in the normal battle
const TICKS = 60, BLOW_DELAY = 0.05; // ticks a second; from the release to the blow (ZONE delay of the special's rule)
/** How the body acts its own special: it gathers through the wind-up, then lets go in its big casting pose (without a plan it would only aim, as for a shot). */
const BODY_PLAN = Object.freeze({ windup: 'charge', release: 'special' });
export const ownSpecialPlan = (moveId) => isOwnSpecial(moveId) ? BODY_PLAN : null;
const BEAT = 10, BEATS = 3;          // a show made for many hits plays this many smaller blows after the one that counts

/** The tick of a cast's show: every show strikes at its own `strike`, so it is counted back from the blow. */
export function castTick(look, cast, film) {
  const held = film ? Math.max(0, film.duration - film.elapsed) : 0;
  const left = held + Math.max(0, cast.windup - cast.t) + BLOW_DELAY;
  return Math.min(look.strike - 1, Math.floor(look.strike - left * TICKS));
}
/** The fighters on the field, each with its burst evolution (the player's is kept on its place in the team). */
export function fieldedFighters(state) {
  const { player, rivals, relay } = state;
  return [{ speciesId: player.speciesId, burst: relay?.team?.[relay.active]?.burst ?? null }, ...rivals.filter((rival) => rival.active !== false)];
}
/** The specials the fighters on the field can cast now, burst form included: [species, special]. */
export function fieldedSpecials(bodies) {
  const own = new Map();
  for (const body of bodies) for (const species of [body?.speciesId, body?.burst?.form != null ? `species-${String(body.burst.form).padStart(3, '0')}` : null]) {
    const id = species && ownSpecialOf(species);
    if (id) own.set(species, id);
  }
  return [...own];
}

/** Ahead of a match: every show it can need, the pictures of the two who start; the bench's are only fetched. */
export async function preloadOwnSpecials(specials, bodies) {
  const first = new Set(fieldedSpecials(bodies).map(([species]) => species));
  await Promise.all(specials.map(async ({ moveId, speciesId }) => {
    await loadSignatureShows(ownSpecialRecord(moveId));
    const pack = signatureShow(ownSpecialRecord(moveId), speciesId)?.pack;
    if (pack && first.has(speciesId)) await loadPbPack(pack); else if (pack) fetchPbPack(pack);
  }));
}

/** `parts`: a part library of its own. `place(body)`: {x, y (the floor under its drawing), width, height} or null. */
export function createArenaSignatureShows({ parts, place, reducedMotion = false }) {
  const live = new Map(); // caster id -> its show
  let left = 0, wanted = new Set(), fielded = '';
  const brush = { ready: (pack) => parts.ready(pack), draw: (...picture) => left-- > 0 && parts.draw(...picture) };
  const lookOf = (moveId, species) => {
    const look = isOwnSpecial(moveId) ? signatureShow(ownSpecialRecord(moveId), species) : null;
    return look && parts.ready(look.pack) ? look : null;
  };

  return {
    /** Only the pictures of the fighters on the field stay decoded: one special takes about 8 MB. */
    field(bodies) {
      const list = fieldedSpecials(bodies), key = list.join();
      if (key === fielded) return;
      fielded = key;
      wanted = new Set();
      for (const [species, id] of list) {
        const want = () => {
          const pack = signatureShow(ownSpecialRecord(id), species)?.pack;
          if (!pack || fielded !== key) return Boolean(pack);
          wanted.add(pack);
          parts.preparePack(pack);
          return true;
        };
        if (!want()) void loadSignatureShows(ownSpecialRecord(id)).then(want); // loaded ahead of the match: at once
      }
    },
    /** Takes an event of a special whose show is here. True: nothing else draws it. */
    event(event, caster, foe) {
      if (!isOwnSpecial(event.moveId) && event.type !== 'CAST_INTERRUPTED') return false;
      if (event.type === 'ULT_CAST') {
        const look = caster && lookOf(event.moveId, caster.speciesId), from = look && place(caster), at = from && foe && place(foe);
        if (!at) return false;
        const cast = caster.cast;
        // The blow comes down where it was aimed; its size is the foe's.
        const to = { ...at, x: cast?.aimX ?? at.x, y: at.y + ((cast?.aimY ?? foe.y) - foe.y) };
        live.set(caster.id, { look, body: caster, species: caster.speciesId, actionId: event.actionId, moveId: event.moveId, from, to, stand: from,
          side: Math.sign(to.x - from.x) || Math.sign(caster.facing) || 1, tick: -1, struck: null, since: null, again: [], beats: look.echo && !reducedMotion ? BEATS : 0, leave: look.leave });
        return true;
      }
      const show = [...live.values()].find((entry) => event.actionId != null ? entry.actionId === event.actionId : entry.moveId === event.moveId && entry.body.team === event.team);
      if (!show) return false;
      if (event.type === 'CAST_INTERRUPTED' && show.struck === null) live.delete(show.body.id);
      if (event.type === 'ZONE_BURST' && show.struck === null) { show.tick = Math.max(show.tick, show.look.strike); show.struck = show.tick; show.since = 0; }
      return event.type !== 'CAST_INTERRUPTED';
    },
    /** `dt`: seconds the fight goes on; it stands still while the banner is up, and there the film's own clock counts. */
    update(dt, film) {
      parts.beginFrame();
      for (const pack of parts.held()) if (!wanted.has(pack) && ![...live.values()].some((show) => show.look.pack === pack)) parts.release(pack);
      for (const [id, show] of live) {
        const { look, body } = show, same = body.speciesId === show.species, now = same && body.hp > 0 ? place(body) : null;
        if (show.struck === null) {
          const cast = body.cast?.actionId === show.actionId ? body.cast : null;
          // Released: the blow is on its way. Neither a cast nor a blow any more: it was cut short.
          // Another held film on top of it stops it where it is; it never starts over.
          if (cast) show.tick = Math.max(show.tick, castTick(look, cast, film));
          else if (dt > 0 && (show.late = (show.late ?? 0) + dt) > 0.3) { live.delete(id); continue; }
          show.stand = now ?? show.stand;
        } else {
          show.since += dt * TICKS;
          show.tick = show.struck + Math.floor(show.since);
          show.again = show.again.map((age) => age + dt * TICKS).filter((age) => age < look.echo);
          if (show.beats && show.since >= BEAT * (BEATS + 1 - show.beats)) { show.beats--; show.again.push(0); }
          if (show.tick >= look.ticks && show.since >= look.after && !show.beats && !show.again.length) { live.delete(id); continue; }
          // Hit, thrown, walking off, swapped or fallen: its drawing goes back to it at once.
          if (show.tick < show.leave && (!now || Math.hypot(now.x - show.stand.x, now.y - show.stand.y) > 24)) show.leave = show.tick;
        }
        if (show.tick < 0) continue;
        show.px = { from: show.from, at: now ?? show.stand, to: show.to, side: show.side, tick: show.tick, struck: show.struck, since: show.since, again: show.again, leave: show.leave, reducedMotion };
        left = SHOW_PICTURES;
        look.draw(brush, show.px);
      }
    },
    /** Where a show has carried its caster's drawing, or null. */
    body(body) {
      const show = live.get(body?.id);
      return show?.px && show.species === body.speciesId && body.hp > 0 ? show.look.body?.(show.px) ?? null : null;
    },
    size: () => live.size,
    clear() { live.clear(); },
    dispose() { live.clear(); parts.dispose(); }
  };
}
