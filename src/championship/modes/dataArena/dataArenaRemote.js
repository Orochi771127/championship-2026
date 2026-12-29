// Online 3v3 against another player (ONLINE_ARENA_3V3_20261217): what the two devices tell each other.
//
// Each device runs its own fight. Its own three are the `player` side; the other player's three stand where the AI
// rivals stand and only do what the other device reports. The side that is hit decides what the hit did, so a dodge
// that worked on your screen worked. Nothing here knows about sockets (online/arenaRoomLink.js) or the fight's rules.
//
// A frame is [simTime, event, event, ...]; an event is [kind, ...values]. Kinds, all said by a fighter about itself:
//   s snapshot   c cast        x cast cut short   d dash     g guard     p parry     t tactical art     h a rush touched
//   r recall     w next one in b burst begins     e burst ends
//   O energy orb appears (seat 0 only)            o energy orb taken     f fate bond
//   m two moves met (dataArenaReactions.js)
//   l how late the other one's frames read here (kept by the timeline, never played)
import { relayPartner } from './dataArenaRelayRoster.js';
import { partnerLook } from '../../contracts/championshipContracts.js';

/** Changed whenever two builds could not fight each other; both sides must bring the same one. */
export const ARENA_NET_VERSION = 12; // 12 (2026-12-29): moves act on each other (streams push, leaves burn, ice melts, water conducts, stone stops lightning); an older tab knows none of it. 11 (2026-12-29): moves are shown faster; an older tab would run its fight at another pace. 10 (2026-12-29): a switch slows both fights, a burst outlives it and charges can be broken; 9 (2026-12-29): streams push by distance and fire pushes nobody; an older tab would push otherwise. 8 (2026-12-28): the 27 PB power moves are ordinary moves; an older tab would cast them as ultimates. 7 (2026-12-28): a long ending holds the feet for a shorter time; an older tab would hold them longer. 6 (2026-12-26): the power key casts the partner's own special and shares one team meter with the burst; an older tab knows neither the move nor the meter. 5 (2026-12-25): a power move holds the fight 2 s; an older tab goes on after 0.55 s. 4 (2026-12-24): an evolution holds the fight 4 s or 5 s; an older tab goes on after 1.7 s. 3 (2026-12-23): the 3v3 range is larger; an older tab fights on the small field. 2 (2026-12-22): moves without damage settle on the device of the one they touch; an older tab would not
export const ARENA_NET = Object.freeze({
  snapshotSteps: 5, // 12 a second at 60 steps
  urgentSteps: 2,   // a hit or a new state is told at once, but never more often than this
  steerSeconds: 0.15, snapDistance: 180, easing: 14,
  airGuessSeconds: 0.45,
  touchSlack: 110, rushHold: 0.12 // a reported touch counts this far off; a rush that met nobody waits this long for it
});

const plain = value => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const MOVE_ID = /^[\w:.-]{1,48}$/;
export const netNumber = (value, lo, hi, fallback = 0) => { const n = Number(value); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback; };
export const netMoveId = value => typeof value === 'string' && MOVE_ID.test(value) ? value : null;
const round = (value, per) => Math.round((Number(value) || 0) * per) / per;

/** The player's own team as the other device needs it to show and feel it. Built from this match's options. */
export function arenaLoadout({ teamIds, relayLoadouts = {}, partnerPower = {}, relayProfiles = {}, relayBurstPlans = {}, relayCompanionSpecies = [], tacticalArt = null, looks = {} }) {
  const pick = (source, id) => source?.[id] ?? null;
  return { ids: [...teamIds], companions: [...relayCompanionSpecies], art: tacticalArt,
    moves: teamIds.map(id => pick(relayLoadouts, id)), power: teamIds.map(id => pick(partnerPower, id) ?? 1),
    profiles: teamIds.map(id => pick(relayProfiles, id)), bursts: teamIds.map(id => pick(relayBurstPlans, id)),
    // Shown only (UR, S, 5 stars): an older page does not send it and does not read it.
    looks: teamIds.map(id => partnerLook(pick(looks, id))),
    // The moves chosen for the forms they burst into, so that the other device has their pictures ready. An older page ignores it.
    formMoves: teamIds.map(id => { const form = pick(relayBurstPlans, id)?.form; return Number.isInteger(form) ? pick(relayLoadouts, `relay-species-${String(form).padStart(3, '0')}`) : null; }) };
}

/** A well-formed team whatever the other device sent, or null when it is no team at all. */
export function readArenaLoadout(raw) {
  if (!plain(raw) || !Array.isArray(raw.ids) || raw.ids.length !== 3 || new Set(raw.ids).size !== 3) return null;
  if (!raw.ids.every(id => typeof id === 'string' && id.length < 64 && relayPartner(id))) return null;
  const listed = (list, index) => Array.isArray(list) ? list[index] : null;
  const profileOf = value => {
    if (!plain(value)) return null;
    const own = {};
    for (const key of ['life', 'melee', 'ranged', 'guard', 'energy', 'speed', 'stage']) if (Number.isFinite(Number(value[key]))) own[key] = netNumber(value[key], 0.1, 4, 1);
    if (plain(value.resist)) own.resist = Object.fromEntries(Object.entries(value.resist).slice(0, 8).filter(([key]) => MOVE_ID.test(key)).map(([key, part]) => [key, netNumber(part, 0, 1)]));
    if (typeof value.passiveSkillII === 'string' && MOVE_ID.test(value.passiveSkillII)) own.passiveSkillII = value.passiveSkillII;
    return own;
  };
  const movesOf = list => Array.isArray(list) ? Object.freeze(list.map(netMoveId).filter(Boolean).slice(0, 8)) : Object.freeze([]);
  const burstOf = value => {
    if (!plain(value) || !Number.isInteger(value.form) || !relayPartner(`relay-species-${String(value.form).padStart(3, '0')}`)) return null;
    return { form: value.form, tier: value.tier === 2 ? 2 : 1, via: Number.isInteger(value.via) ? value.via : null,
      bloodline: typeof value.bloodline === 'string' && MOVE_ID.test(value.bloodline) ? value.bloodline : null, bond: netNumber(value.bond, 0, 100) };
  };
  return Object.freeze({ ids: Object.freeze([...raw.ids]), art: netMoveId(raw.art),
    companions: Object.freeze((Array.isArray(raw.companions) ? raw.companions : []).filter(id => typeof id === 'string' && /^species-\d{3}$/.test(id)).slice(0, 3)),
    moves: Object.freeze(raw.ids.map((_, i) => movesOf(listed(raw.moves, i)))),
    formMoves: Object.freeze(raw.ids.map((_, i) => movesOf(listed(raw.formMoves, i)))),
    power: Object.freeze(raw.ids.map((_, i) => netNumber(listed(raw.power, i), 0.5, 3, 1))),
    profiles: Object.freeze(raw.ids.map((_, i) => profileOf(listed(raw.profiles, i)))),
    bursts: Object.freeze(raw.ids.map((_, i) => burstOf(listed(raw.bursts, i)))),
    looks: Object.freeze(raw.ids.map((_, i) => partnerLook(listed(raw.looks, i)))) });
}

// What the owner's device alone decides about a fighter. Put back after every step of the watching device, so a hit it
// foresaw shows its spark and its number but takes nothing away until the owner says so.
export const NET_TIMERS = Object.freeze(['hitstun', 'burn', 'poison', 'paralyze', 'sleep', 'root', 'slowTimer', 'wet', 'ccImmune']);
export const NET_VALUES = Object.freeze(['slow', 'poisonStacks', 'atkStage', 'defStage', 'spdStage', 'specialAttackStage', 'specialDefenseStage']);
const FLAG = Object.freeze({ casting: 1, frozen: 2, recall: 4 });

export function writeSnapshot(body, { slot, hp, energy, burst }) {
  const flags = (body.cast || body.burstShots ? FLAG.casting : 0) | (body.frozenByIce ? FLAG.frozen : 0) | (body.recall ? FLAG.recall : 0);
  return ['s', slot, round(body.x, 10), round(body.y, 10), Math.round(body.vx || 0), Math.round(body.vy || 0), body.facing8 ?? 2, body.facing >= 0 ? 1 : -1, flags,
    hp.map(value => value > 0 ? Math.max(0.1, round(value, 10)) : 0), energy.map(Math.round), body.maxHp,
    NET_TIMERS.map(key => round(body[key], 100)), NET_VALUES.map(key => round(body[key], 100)),
    body.air ? [round(body.air.t, 100), round(body.air.dur, 100)] : 0,
    [round(body.barrier, 100), round(body.guardTimer, 100), round(body.invulnerable, 100), round(body.counterTimer, 100), round(body.tagShield, 100), Math.round(body.decoy?.hp ?? 0)],
    burst ? [burst.phase, Math.round(burst.gauge)] : 0];
}

export function readSnapshot(event) {
  if (!Array.isArray(event) || event.length < 17) return null;
  const [, slot, x, y, vx, vy, facing8, facing, flags, hp, energy, maxHp, timers, values, air, covers, burst] = event;
  if (![0, 1, 2].includes(slot) || !Number.isFinite(x) || !Number.isFinite(y) || ![hp, energy, timers, values, covers].every(Array.isArray) || hp.length !== 3) return null;
  const out = { slot, x, y, vx: netNumber(vx, -1500, 1500), vy: netNumber(vy, -1500, 1500), facing8: netNumber(facing8, 0, 7, 2) | 0, facing: facing >= 0 ? 1 : -1,
    casting: Boolean(flags & FLAG.casting), frozenByIce: Boolean(flags & FLAG.frozen), recall: Boolean(flags & FLAG.recall),
    hp: hp.map(value => netNumber(value, 0, 1e5)), energy: [0, 1, 2].map(i => netNumber(energy[i], 0, 1000)), maxHp: netNumber(maxHp, 1, 1e5, 1),
    air: Array.isArray(air) ? { t: netNumber(air[0], 0, 5), dur: netNumber(air[1], 0.05, 5, 1) } : null,
    barrier: netNumber(covers[0], 0, 20), guardTimer: netNumber(covers[1], 0, 5), invulnerable: netNumber(covers[2], 0, 5), counterTimer: netNumber(covers[3], 0, 20),
    tagShield: netNumber(covers[4], 0, 20), decoyHp: netNumber(covers[5], 0, 1e5),
    burst: Array.isArray(burst) && typeof burst[0] === 'string' ? { phase: burst[0], gauge: netNumber(burst[1], 0, 100) } : null, held: {} };
  NET_TIMERS.forEach((key, i) => { out.held[key] = netNumber(timers[i], 0, 60); });
  NET_VALUES.forEach((key, i) => { out.held[key] = netNumber(values[i], -10, 10); });
  return out;
}

/** Which cast is meant when the two devices speak of one: each counts the casts it tells and the ones it hears, in order. */
export function createCastLedger(keep = 24) {
  const books = [0, 1].map(() => ({ count: 0, acts: new Map() })); // 0: ours, 1: the other one's
  return Object.freeze({
    /** Every cast is counted, also one that is not played here (`actionId` null). */
    note(side, actionId) { const book = books[side]; book.acts.set(++book.count, actionId); book.acts.delete(book.count - keep); },
    /** [side, number] of a cast, or null when it is too long ago or was never told. */
    nameOf(actionId) { for (const side of [0, 1]) for (const [n, act] of books[side].acts) if (act === actionId) return [side, n]; return null; },
    actionOf(side, n) { return books[side]?.acts.get(n) ?? null; }
  });
}

/**
 * When the other device's events are played here. Both clocks count fight time and stop for the same films, so one
 * offset carries its time to ours: the largest lag seen lately plus a little. It goes up at once when something arrives
 * late and comes down slowly, so moves keep their rhythm on an uneven line.
 */
export function createArenaTimeline({ margin = 0.02, windowSeconds = 2.5, aheadSeconds = 30, frameEvents = 64, waitingEvents = 2000 } = {}) {
  const waiting = [], lags = [];
  let offset = null, at = 0, heard = null, theirs = null;
  return Object.freeze({
    get offset() { return offset ?? 0; },
    /** How late the other one's frames read on our clock, smoothed; told to it with every frame. */
    get heard() { return heard; },
    /** How far our clock runs ahead of the other one's. Each side's lag is the line's delay plus or minus this, so half the
     *  difference of the two is free of the delay, however the line changes. */
    get lead() { return heard === null || theirs === null ? 0 : (heard - theirs) / 2; },
    /** From something seen here until our word of it is played there, plus how much earlier it happened there: both ways. */
    get trip() { return Math.max(0, (offset ?? 0) + (theirs === null ? offset ?? 0 : theirs + margin)); },
    get waiting() { return waiting.length; },
    /** A frame that arrived while our clock read `now`. `still`: our clock stands (a film), so its lag says nothing. */
    receive(frame, now, { still = false } = {}) {
      if (!Array.isArray(frame) || !Number.isFinite(frame[0])) return false;
      const sent = frame[0], lag = now - sent;
      const spoken = frame.slice(1).filter(event => Array.isArray(event) && typeof event[0] === 'string');
      const events = spoken.filter(event => event[0] !== 'l');
      // Never from an honest device: a time far ahead of ours (it would hold everything behind it), a frame with more
      // events than a step can make, or a pile that is not being played. AI audit 2026-12-21: the pile is counted with
      // this frame's events (a full pile used to take one more frame and grow past the cap).
      if (lag < -aheadSeconds || events.length > frameEvents || spoken.length > frameEvents + 1 || waiting.length + events.length > waitingEvents) return false;
      if (!still) {
        lags.push({ now, lag });
        heard = heard === null ? lag : heard + (lag - heard) * 0.25;
        while (lags.length > 1 && now - lags[0].now > windowSeconds) lags.shift();
      }
      for (const event of spoken) if (event[0] === 'l' && Number.isFinite(event[1])) theirs = event[1];
      if (offset === null || lag + margin > offset) offset = lag + margin;
      for (const event of events) waiting.push({ sent, event });
      return true;
    },
    /** The events whose time has come, oldest first. */
    due(now) {
      if (offset === null) return [];
      if (now > at && lags.length) {
        const target = Math.max(...lags.map(entry => entry.lag)) + margin, excess = offset - target;
        if (excess > 0.005) offset -= Math.min(excess, Math.max(0.1, excess * 1.5) * (now - at));
      }
      at = now;
      let count = 0;
      while (count < waiting.length && waiting[count].sent + offset <= now + 1e-9) count++;
      return waiting.splice(0, count).map(entry => entry.event);
    }
  });
}
