// World map battle: the field fight of one zone (batches 2 and 3, 2026-11-30).
//
// One tamer the player walks, one AI partner that fights with its own 3v3 kit, the
// zone's packs of minions that shoot plain bullet patterns, elites and bosses whose
// attacks are announced on the ground before they land, a danger level that rises
// with the time spent in the trip, and a trip level earned from the fight.
// Items, cards, chests and drops (worldItems.js), AI tamer teams (worldTeams.js) and
// carrying loot out (worldExtraction.js) are systems that join this fight.
//
// WORLD_ONLINE_20261218 (Owner: the world map is a game for several people): the fight is a
// zone shared by SEATS. A seat is one person's side: their tamer, their partner, their
// trip level, what they carry, their cards and their boons. The zone's own bodies, its
// chests, drops and events, and the entrants the game plays belong to the zone. One
// person on their own is one seat with the team id 'P' (createZoneBattle below), and
// plays exactly as before; a trip server puts several seats in one zone (createZoneCore).
//
// The zone scene reads this through the interface in
// docs/planning/WORLD_MAP_WORK_SPLIT_2026-11-30_ZH_TW.md. Pure: no DOM, no Pixi, no
// save; the same seed and inputs replay the same fight. Positions are hunt world px.

import { elementMultiplierPercent } from '../contracts/speciesTaxonomy.js';
import { WORLD_BATTLE_RULES, WORLD_STRATEGIES, worldEnemyScale, worldXpToNext } from './worldBattleRules.js';
import { createWorldRandom } from './worldRandom.js';
import { createWorldNav } from './worldBattleNav.js';
import { resolveWorldPartner, worldSpeciesElement } from './worldBattleMoves.js';
import { worldMinionStyle, worldZoneRoster } from './worldBattleRoster.js';
import { createWorldBrains } from './worldBattleAi.js';
import { createWorldItems } from './worldItems.js';
import { createWorldTeams, WORLD_TEAM_RULES } from './worldTeams.js';
import { createWorldExtraction, worldExtractionHint } from './worldExtraction.js';
import { createWorldBoons, emptyWorldMods, fillWorldMods, WORLD_BOON_RULES } from './worldBoons.js';
import { createWorldEvents, WORLD_EVENT_RULES } from './worldEvents.js';

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ELEMENT_COLOR = Object.freeze({ FIRE: 0xff7a3c, WATER: 0x4fb4ff, ICE: 0x9fe8ff, THUNDER: 0xffe14a, WIND: 0x9cf0b0, EARTH: 0xd0a060, WOOD: 0x6fdc5a, METAL: 0xc8d2e0, SUN: 0xfff0a0, MOON: 0xb48cff });

// A seat's view of the fight is one object, as the solo fight's state always was: the seat's own
// fields, and the zone's fields read through to the zone. The order is the solo state's.
const VIEW_KEYS = Object.freeze(['mapId', 'time', 'zoneTime', 'status', 'danger', 'dangerProgress', 'level', 'xp', 'xpToNext', 'kills', 'bossKills', 'coins',
  'strategy', 'focusId', 'skillReadyAt', 'tamer', 'partner', 'enemies', 'telegraphs', 'bullets', 'chests', 'drops', 'zones', 'moves', 'burst', 'extraction',
  'rivals', 'feed', 'secondWindUsed', 'recallUntil', 'dodgeReadyAt', 'curses', 'events', 'nearEvent', 'shop']);
const ZONE_KEYS = new Set(['mapId', 'time', 'zoneTime', 'danger', 'dangerProgress', 'enemies', 'telegraphs', 'bullets', 'chests', 'drops', 'zones', 'rivals', 'feed', 'curses', 'events']);
/** Seat-vs-seat feud rules: like an AI team's (worldTeams.js), they calm down once far apart for a while. */
export const WORLD_SEAT_FEUD = Object.freeze({ calmRange: WORLD_TEAM_RULES.feud.calmRange, calmSeconds: WORLD_TEAM_RULES.feud.calmSeconds });

/** Is a body inside a ground mark? margin widens the mark (a body leaving wants to clear it). */
export function insideWorldMark(mark, body, margin = 0) {
  const dx = body.x - mark.x, dy = body.y - mark.y, gap = Math.hypot(dx, dy), pad = body.radius + margin;
  if (mark.shape === 'CIRCLE') return gap <= mark.radius + pad;
  if (mark.shape === 'RING') return gap >= mark.inner - pad && gap <= mark.radius + pad;
  if (mark.shape === 'CONE') {
    if (gap > mark.radius + pad) return false;
    if (gap <= pad) return true;
    const turn = Math.atan2(Math.sin(Math.atan2(dy, dx) - mark.angle), Math.cos(Math.atan2(dy, dx) - mark.angle));
    return Math.abs(turn) <= mark.spread + Math.asin(Math.min(1, pad / gap));
  }
  const along = dx * Math.cos(mark.angle) + dy * Math.sin(mark.angle), across = -dx * Math.sin(mark.angle) + dy * Math.cos(mark.angle);
  return along >= -pad && along <= mark.length + pad && Math.abs(across) <= mark.halfWidth + pad;
}

/**
 * terrain: createWorldZoneTerrain(). zone: one zone of buildTripWorld() (mapId, tier,
 * spawns, exits). entry: where the tamer enters. carry: carryOut() of the zone before,
 * or null at the start of a trip. partner: { instanceId, speciesId, profile, power?,
 * burst? } (see worldBattleMoves.resolveWorldPartner). seed: this entry's seed.
 * Optional: world (buildTripWorld(), lets AI teams travel between zones), bring
 * (supplements taken into the trip), hand (tamer card ids), roster (species override).
 *
 * The fight of one person: one seat 'P' in a zone of its own (WORLD_ONLINE_20261218).
 */
export function createZoneBattle({ terrain, zone, entry, carry = null, partner, seed = 1, world = null, bring = null, hand = null, roster = null, boonChoice = 'TIMED', rules = WORLD_BATTLE_RULES, perks = null, entrants = null }) {
  const core = createZoneCore({ terrain, zone, seed, world, roster, rules, carry, entrants, overclock: perks?.enemyPercent ?? 0, solo: true });
  const seat = core.join({ id: 'P', entry, carry, partner, bring, hand, boonChoice, perks });
  core.populate();
  return Object.freeze({
    state: seat.state, rules, kit: seat.kit,
    step(dt, input = { x: 0, y: 0 }) { core.step(dt, () => input); return seat.state; },
    /** Drain the events raised since the last call. */
    takeEvents: core.takeEvents,
    setStrategy: seat.setStrategy,
    /** Order the partner onto one enemy; null clears the order. Pointing at an AI team's body starts a fight with it. */
    focus: seat.focus,
    /**
     * Recall: the partner gives up what it chases, runs back to the tamer and deals with whoever is near them.
     * It does not teleport and nothing is shielded. Lasts rules.recall.seconds; pressing again starts it anew.
     */
    recall: seat.recall,
    /**
     * Dodge: the tamer dashes a short way along (x, y), or the way it last walked. On a cooldown
     * (state.dodgeReadyAt). Returns false while it cools down or the tamer is held.
     */
    dodge: seat.dodge,
    /** A move button: slot 0..2 are the kit's moves, the last slot the ultimate. The partner uses it at once if it can. */
    castSkill: seat.castSkill,
    burst: seat.burst,
    /** A warp: the tamer and the partner arrive together at (x, y); shots in the air are gone. */
    place: seat.place,
    useItem: seat.useItem,
    /** Start the event the tamer stands at: state.nearEvent (spring, shrine, cursed chest, trial). */
    activateEvent: seat.activateEvent,
    /** Buy ware `index` of the merchant's stall the tamer stands at (state.shop), with carried coins. */
    buy: seat.buy,
    /** Take one of the boons on offer (state.offer.options), by its index. */
    chooseBoon: seat.chooseBoon,
    throwCard: seat.throwCard,
    bank: seat.bank,
    leave: seat.leave,
    /** What the next zone's battle needs: pass it as `carry`. */
    carryOut() {
      const own = seat.carryOut(), here = core.carryZone();
      return {
        time: here.time, level: own.level, xp: own.xp, kills: own.kills, bossKills: own.bossKills, strategy: own.strategy,
        tamer: own.tamer, partner: own.partner, burst: own.burst,
        zones: { ...(carry?.zones ?? {}), [zone.mapId]: here.memory },
        secondWindUsed: own.secondWindUsed,
        pack: own.pack, hand: own.hand, carried: own.carried, banked: own.banked, coinBonus: own.coinBonus,
        rivals: here.rivals, boons: own.boons, boonQueue: own.boonQueue, boonPity: own.boonPity, boonSerial: own.boonSerial, curses: here.curses
      };
    },
    /** The other entrants with a body in this zone: [{ id, name, look, plan, hostile, tamerId, partnerId, level }]. */
    rivals: seat.rivals,
    /** The trip's result so far (banked and carried loot, level, kills, time). */
    summary: seat.summary,
    diagnostics: core.diagnostics
  });
}

/**
 * The fight of one zone, shared by every seat in it (WORLD_ONLINE_20261218).
 * terrain, zone, seed, world, roster, rules: as createZoneBattle.
 * solo: one person's trip (createZoneBattle): the seat's end ends the zone, and the zone keeps the solo rules
 *   (a boon's tougher enemies, a staked trip's stronger wild partners).
 * carry: solo only, the player's carry (its time, zone memory, entrant records and curses).
 * Shared trip (a trip server): time (the trip clock), memory (this zone's memory from earlier visits, kept by the trip),
 * rivals (the trip's entrant records, the same objects the trip holds), curses, tripTeams (the trip moves entrants that
 * have no body: { moved(record, fromMap) } is told when one walks out of this zone).
 * Seats join with join() and go with part(); step(dt, inputOf) runs the zone with each seat's stick.
 */
export function createZoneCore({ terrain, zone, seed = 1, world = null, roster = null, rules = WORLD_BATTLE_RULES, carry = null, entrants = null, overclock: stake = 0, solo = false,
  time = null, memory: zoneMemory = null, rivals = null, curses = null, tripTeams = null }) {
  // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B: the 超頻協議 makes every wild partner stronger in HP and attack (a solo trip's stake).
  const overclock = stake > 0 ? 1 + Math.min(100, stake) / 100 : 1;
  const random = createWorldRandom(seed);
  const nav = createWorldNav(terrain);
  const species = roster ?? worldZoneRoster(zone.mapId);
  const tier = zone.tier ?? 0;
  let nextId = 1;
  const events = [];
  const emit = event => { events.push(event); return event; };
  const alive = body => body !== null && body.hp > 0;
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // What the zone's systems read of the trip: a solo trip's carry, or what the trip server hands over.
  const tripCarry = solo ? carry : { curses: curses ?? 0 };

  // ---- bodies ---------------------------------------------------------------------
  function makeBody(kind, team, x, y, fields) {
    return {
      id: nextId++, kind, team, speciesId: null, x, y, vx: 0, vy: 0, facing: 1, radius: 5, hp: 1, maxHp: 1,
      hitUntil: 0, flashUntil: 0, attackUntil: 0, attackAngle: 0, castId: 0, alert: false,
      speed: 80, guard: 1, element: null, scale: 1, kbx: 0, kby: 0, cast: null, dash: null, thinkAt: 0, lastHurtBy: 0,
      imode: 'HOLD', ix: x, iy: y, ispeed: 0, istop: 2, targetId: 0,
      burnUntil: 0, slowUntil: 0, slowMove: 1, rootUntil: 0, poisonUntil: 0, markUntil: 0, coverUntil: 0, cover: 0,
      shieldUntil: 0, shield: 0, hasteUntil: 0, haste: 1, mightUntil: 0, might: 1, focusBonus: 0, invulnUntil: 0,
      ...fields
    };
  }

  // The zone's own state. A seat reads it through its view (seatView).
  const state = {
    mapId: zone.mapId, time: time ?? carry?.time ?? 0, zoneTime: 0, status: 'RUNNING', danger: 1, dangerProgress: 0,
    enemies: [], telegraphs: [], bullets: [], chests: [], drops: [], zones: [], extraction: null, rivals: [], feed: [], curses: tripCarry?.curses ?? 0, events: []
  };
  state.extraction = zone.spawns?.extraction ? { x: zone.spawns.extraction.x, y: zone.spawns.extraction.y } : null;

  // ---- seats ------------------------------------------------------------------------
  const seatList = [];              // seats in this zone, in the order they came
  const seatsByTeam = new Map();
  const seatOf = body => (body ? seatsByTeam.get(body.team) ?? null : null);
  const isSeat = team => seatsByTeam.has(team);
  const active = seat => seat.state.status === 'RUNNING';
  const teams = new Map();          // every side with bodies here: seats and AI teams
  const feuds = new Set();          // AI team ids at war with a seat (the team's `foe` says which)
  const pairs = new Map();          // seat-vs-seat feuds: 'a|b' -> { a, b, calmAt }
  const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  // Everybody who is not the zone's own: the bodies a wild shot can hit.
  const outsiders = [];
  const tamers = [];

  const teamOf = body => teams.get(body.team) ?? null;
  function atWar(x, y) {
    const sx = seatsByTeam.has(x), sy = seatsByTeam.has(y);
    if (sx && sy) return pairs.has(pairKey(x, y));
    if (sx) return feuds.has(y) && teams.get(y)?.foe === x;
    if (sy) return feuds.has(x) && teams.get(x)?.foe === y;
    return false;
  }
  const hostile = (a, b) => a.team !== b.team && (a.team === 'W' || b.team === 'W' || atWar(a.team, b.team));
  function foesOf(body, out) {
    out.length = 0;
    if (body.team === 'W') { for (const other of outsiders) if (alive(other)) out.push(other); return out; }
    for (const other of state.enemies) if (alive(other) && hostile(body, other)) out.push(other);
    for (const seat of seatList) {
      if (seat.id === body.team || !active(seat) || !atWar(body.team, seat.id)) continue;
      if (alive(seat.tamer)) out.push(seat.tamer); if (alive(seat.mate)) out.push(seat.mate);
    }
    return out;
  }
  function bodyById(id) {
    for (const seat of seatList) { if (id === seat.tamer.id) return seat.tamer; if (id === seat.mate.id) return seat.mate; }
    return state.enemies.find(body => body.id === id) ?? null;
  }
  const kitOf = body => { const seat = seatOf(body); return seat && body === seat.mate && seat.state.burst.phase === 'ACTIVE' ? seat.kitBase.burst : body.kit; };
  /** A body is gone or down: no seat's partner is told to chase it any more. */
  function forgetBody(...ids) {
    for (const seat of seatList) if (ids.includes(seat.state.focusId)) { seat.state.focusId = null; seat.team.focusId = null; }
  }
  /**
   * Two sides stop fighting. A seat's order to go for the other side ends with the war, and so does what is still on its
   * way to it (a blow not let go yet, a shot in the air, a burn): any of them would start the war again by itself.
   */
  function standDown(x, y) {
    const across = (from, to) => Boolean(from && to) && ((from.team === x && to.team === y) || (from.team === y && to.team === x));
    for (const id of [x, y]) {
      const side = teams.get(id), seat = seatsByTeam.get(id);
      if (seat && across(seat.mate, bodyById(seat.state.focusId))) {
        seat.state.focusId = null; seat.team.focusId = null; seat.mate.order = null; seat.mate.thinkAt = 0;
      }
      for (const body of [side?.tamer, side?.partner]) {
        if (!body) continue;
        if (body.cast && !body.cast.released && across(body, bodyById(body.cast.targetId))) body.cast = null;
        if (across(bodyById(body.burnBy), body)) body.burnUntil = body.poisonUntil = 0;
      }
    }
    for (let i = pendingHits.length - 1; i >= 0; i--) if (across(bodyById(pendingHits[i].sourceId), bodyById(pendingHits[i].targetId))) pendingHits.splice(i, 1);
  }
  // The nearest standing seat tamer within `within` of a body, or null.
  function nearestSeatTamer(body, within) {
    let best = null, far = within;
    for (const seat of seatList) { if (!active(seat) || !alive(seat.tamer)) continue; const d = gap(seat.tamer, body); if (d < far) { far = d; best = seat.tamer; } }
    return best;
  }

  // ---- movement -------------------------------------------------------------------
  const pace = body => body.speed * (state.time < body.slowUntil ? body.slowMove : 1) * terrain.speedAt(body.x, body.y);
  const held = body => state.time < body.rootUntil;
  function stepTo(body, dx, dy, dt) {
    const next = terrain.slide(body.x, body.y, dx, dy, body.radius);
    body.vx = (next.x - body.x) / dt; body.vy = (next.y - body.y) / dt;
    if (Math.abs(body.vx) > 1) body.facing = Math.sign(body.vx);
    body.x = next.x; body.y = next.y;
  }
  const steerOut = { x: 0, y: 0 };
  function runIntent(body, dt) {
    if (body.imode === 'HOLD' || held(body)) { body.vx = 0; body.vy = 0; return; }
    const dx = body.ix - body.x, dy = body.iy - body.y, far = Math.hypot(dx, dy);
    if (far <= body.istop) { body.vx = 0; body.vy = 0; return; }
    const step = Math.min(far - body.istop, pace(body) * body.ispeed * dt);
    if (body.inav && far > 40 && !nav.clearWalk(body.x, body.y, body.ix, body.iy)) {
      const left = nav.steer(nav.fieldTo(body.ix, body.iy, 110), body.x, body.y, steerOut);
      if (left >= 0) { stepTo(body, steerOut.x * step, steerOut.y * step, dt); return; }
    }
    stepTo(body, dx / far * step, dy / far * step, dt);
  }
  function setIntent(body, mode, x = body.x, y = body.y, speed = 1, stop = 2, useNav = false) {
    body.imode = mode; body.ix = x; body.iy = y; body.ispeed = speed; body.istop = stop; body.inav = useNav;
  }
  function knock(body, fromX, fromY, speed) {
    if (!(speed > 0) || body.kind === 'BOSS') return;
    const dx = body.x - fromX, dy = body.y - fromY, far = Math.hypot(dx, dy) || 1, k = body.kind === 'ELITE' ? 0.4 : 1;
    body.kbx += dx / far * speed * k; body.kby += dy / far * speed * k;
  }

  // ---- damage, status, healing ------------------------------------------------------
  function addStatus(target, type, source = null, power = 1) {
    if (!type || !alive(target)) return;
    const rule = rules.status[type];
    if (!rule) return;
    const hold = rules.status.holdScale[target.kind] ?? 1, until = state.time + rule.seconds * (type === 'burn' || type === 'poison' ? 1 : hold);
    if (type === 'burn') { target.burnUntil = until; target.burnBy = source?.id ?? 0; }
    else if (type === 'poison') { target.poisonUntil = until; target.burnBy = source?.id ?? 0; }
    else if (type === 'slow' || type === 'paralyze') { target.slowUntil = Math.max(target.slowUntil, until); target.slowMove = rule.move; }
    else if (type === 'root' || type === 'freeze') {
      if (hold <= 0.25) { target.slowUntil = Math.max(target.slowUntil, state.time + rule.seconds); target.slowMove = 0.7; }
      else target.rootUntil = Math.max(target.rootUntil, until);
    }
    emit({ type: 'STATUS', targetId: target.id, status: type, until, power });
  }
  function heal(target, amount, reason = 'HEAL') {
    if (!alive(target) || !(amount > 0)) return 0;
    const gained = Math.min(target.maxHp - target.hp, Math.round(amount));
    if (gained <= 0) return 0;
    target.hp += gained;
    emit({ type: 'HEAL', targetId: target.id, kind: target.kind, x: target.x, y: target.y, amount: gained, reason });
    return gained;
  }
  function wake(body) {
    if (body.alert || body.team !== 'W') return;
    for (const other of state.enemies) {
      if (other.team !== 'W' || other.pack !== body.pack || other.alert || !alive(other)) continue;
      other.alert = true; other.sleep = false;
      emit({ type: 'ALERT', sourceId: other.id, kind: other.kind, x: other.x, y: other.y });
    }
  }
  /** Two seats at war: started by a blow or by pointing a partner at the other (a person's choice, as with an AI team). */
  function startPair(from, to, reason) {
    const key = pairKey(from, to);
    if (from === to || pairs.has(key) || !isSeat(from) || !isSeat(to)) return;
    pairs.set(key, { a: from, b: to, calmAt: 0 });
    const by = seatsByTeam.get(from), target = seatsByTeam.get(to);
    target.emit({ type: 'RIVAL_HOSTILE', teamId: from, name: by.name, reason, x: by.tamer.x, y: by.tamer.y });
  }
  function startFeudWith(seat, team, reason) {
    if (isSeat(team)) startPair(seat.id, team, reason);
    else if (!feuds.has(team)) systems.teams.startFeud(team, reason, seat.id);
  }
  /**
   * raw: damage before the target's guard. opts: element (attacker's), moveId, heavy,
   * crit (may it crit), bullet (a minion shot), fromX/fromY and knock for knockback.
   */
  function hurt(target, raw, source = null, opts = {}) {
    if (!alive(target) || state.status !== 'RUNNING' || !(raw > 0)) return 0;
    if (opts.bullet && state.time < target.invulnUntil) return 0;
    const owner = seatOf(target), by = seatOf(source), isTamer = owner !== null && target === owner.tamer;
    // Mid-dodge nothing lands on the tamer.
    if (isTamer && target.dodge && state.time < target.dodge.until) { if (!opts.silent) owner.emit({ type: 'DODGED', x: target.x, y: target.y, bullet: Boolean(opts.bullet) }); return 0; }
    let amount = raw / target.guard, weak = 0, crit = false;
    if (opts.element && target.element) {
      const percent = elementMultiplierPercent(opts.element, target.element);
      weak = percent > 100 ? 1 : percent < 100 ? -1 : 0; amount *= percent / 100;
    }
    if (state.time < target.markUntil) amount *= 1.15;
    // A body standing open after its own attack takes more: the reward for having dodged it.
    if (target.cast && state.time >= target.cast.spentFrom) amount *= rules.spentBonus;
    if (state.time < target.coverUntil) amount *= 1 - target.cover;
    if (opts.bullet && owner) amount *= 1 - owner.mods.bulletWard;
    // A tamer standing by its partner is sheltered (a boon).
    if (isTamer && owner.mods.guardAura > 0 && alive(owner.mate) && gap(target, owner.mate) <= WORLD_BOON_RULES.guardRange) amount *= 1 - owner.mods.guardAura;
    if (!opts.bullet) {
      amount *= 1 + (random.next() * 2 - 1) * rules.damage.variance;
      if ((opts.crit ?? (source ? source.team !== 'W' : false)) && random.chance(rules.damage.critChance + (source && state.time < source.mightUntil ? source.critBonus ?? 0 : 0))) { crit = true; amount *= rules.damage.critMultiplier; }
    }
    let dealt = Math.max(1, Math.round(amount));
    if (state.time < target.shieldUntil && target.shield > 0) {
      const soaked = Math.min(target.shield, dealt); target.shield -= soaked; dealt -= soaked;
      if (dealt <= 0) { emit({ type: 'BLOCK', targetId: target.id, x: target.x, y: target.y, amount: soaked }); return 0; }
    }
    if (isTamer && dealt >= target.hp && target.guts > 0) { target.guts--; dealt = target.hp - 1; owner.emit({ type: 'GUTS', x: target.x, y: target.y }); if (dealt <= 0) return 0; }
    target.hp = Math.max(0, target.hp - dealt);
    target.hitUntil = state.time + 0.22;
    // The body's hurt flash (the scene reads flashUntil). A burn or poison tick (`dot`) drains HP without it, so a burning
    // body no longer blinks every half second. Owner 2026-12-12 「燃燒狀態的只要閃一下不要一直閃」. hitUntil keeps its rule role.
    if (!opts.dot) target.flashUntil = state.time + 0.22;
    if (source) target.lastHurtBy = source.id;
    if (opts.bullet) target.invulnUntil = state.time + 0.25;
    if (opts.knock) knock(target, opts.fromX ?? source?.x ?? target.x, opts.fromY ?? source?.y ?? target.y, opts.knock);
    emit({ type: 'HIT', targetId: target.id, kind: target.kind, x: target.x, y: target.y, amount: dealt, sourceId: source?.id ?? null,
      sourceKind: source?.kind ?? null, crit, weak, moveId: opts.moveId ?? null, heavy: Boolean(opts.heavy), bullet: Boolean(opts.bullet) });
    wake(target);
    // A seat's blow on an AI team (or on another seat) starts a feud with it; theirs on a seat is their choice (worldTeams).
    if (by && target.team !== 'W' && target.team !== by.id) startFeudWith(by, target.team, 'ATTACKED');
    if (by && source === by.mate) by.chargeBurst(dealt * rules.burst.perDealt);
    if (owner && target === owner.mate) owner.chargeBurst(dealt * rules.burst.perTaken);
    if (isTamer) owner.chargeBurst(dealt * rules.burst.perTamerTaken);
    if (owner) owner.systems.extraction.interrupt();
    if (target.hp <= 0) down(target, source);
    return dealt;
  }
  function down(target, source) {
    emit({ type: 'DOWN', targetId: target.id, kind: target.kind, x: target.x, y: target.y, speciesId: target.speciesId });
    target.cast = null; target.dash = null; target.vx = target.vy = 0;
    cancelMarks(target.id);
    forgetBody(target.id);
    const owner = seatOf(target);
    if (owner && target === owner.tamer) { owner.defeated(source); return; }
    if (owner && target === owner.mate) { owner.partnerDown(source); return; }
    if (target.team !== 'W') { systems.teams.onDown(target, source); return; }
    const by = seatOf(source);
    if (by) {
      by.state.kills++; if (target.kind === 'BOSS') by.state.bossKills++;
      // The prize for the elite or the boss is offered before the level its experience brings.
      if (target.kind === 'ELITE' || target.kind === 'BOSS') by.systems.boons.earn(target.kind);
      by.grantXp(rules.xp[target.kind] ?? 0);
      if (by.mods.killHeal > 0) heal(by.mate, by.mate.maxHp * by.mods.killHeal, 'BOON');
      if (by.mods.killHealTamer > 0) heal(by.tamer, by.tamer.maxHp * by.mods.killHealTamer, 'BOON');
    }
    systems.items.dropFrom(target, by ? by.id : source?.team ?? null);
    if (target.kind === 'BOSS') { memory.bossDead = true; emit({ type: 'BOSS_DOWN', x: target.x, y: target.y, speciesId: target.speciesId, by: source?.team ?? null }); }
    const pack = packs[target.pack];
    if (pack && !state.enemies.some(other => other.team === 'W' && other.pack === target.pack && alive(other))) {
      pack.clearedAt = state.time; memory.cleared[target.pack] = state.time;
      emit({ type: 'PACK_CLEARED', pack: target.pack, x: pack.x, y: pack.y });
    }
  }

  // ---- ground marks (announced area hits) and delayed single hits ---------------------
  function addMark(fields) {
    const mark = { id: nextId++, shape: 'CIRCLE', x: 0, y: 0, radius: 0, inner: 0, angle: 0, spread: 0, length: 0, halfWidth: 0,
      startedAt: state.time, hitsAt: state.time, resolved: false, team: 'W', sourceId: 0, damage: 0, weight: 1, element: null, status: null, moveId: null, friendly: false, ...fields };
    state.telegraphs.push(mark);
    emit({ type: 'TELEGRAPH', id: mark.id, shape: mark.shape, x: mark.x, y: mark.y, weight: mark.weight, friendly: mark.friendly, sourceId: mark.sourceId,
      moveId: mark.moveId, radius: mark.radius, delay: Math.max(0, mark.hitsAt - state.time) });
    return mark;
  }
  function cancelMarks(sourceId) {
    for (const mark of state.telegraphs) if (mark.sourceId === sourceId && !mark.resolved && !mark.friendly) { mark.resolved = true; mark.cancelled = true; mark.hitsAt = Math.min(mark.hitsAt, state.time); }
  }
  const scratch = [];
  function stepMarks() {
    for (const mark of state.telegraphs) {
      // Was a tamer standing in it during its last half second? Then walking out is a near miss.
      if (!mark.resolved && mark.team === 'W' && state.time >= mark.hitsAt - 0.5) {
        for (const seat of seatList) if (active(seat) && alive(seat.tamer) && !mark.grazed?.includes(seat.id) && insideWorldMark(mark, seat.tamer)) (mark.grazed ??= []).push(seat.id);
      }
      if (mark.resolved || state.time < mark.hitsAt) continue;
      mark.resolved = true;
      const source = bodyById(mark.sourceId);
      for (const seat of seatList) {
        if (!active(seat)) continue;
        // Out of it at the last moment, or dodging straight through it: both are a near miss.
        const tamer = seat.tamer, mate = seat.mate, through = Boolean(tamer.dodge) && insideWorldMark(mark, tamer);
        if (alive(tamer) && ((mark.grazed?.includes(seat.id) && !insideWorldMark(mark, tamer)) || (mark.team === 'W' && through))) {
          seat.emit({ type: 'NEAR_MISS', x: tamer.x, y: tamer.y, weight: mark.weight, boon: seat.mods.nearMissEnergy > 0, through });
          // With the boon it also fires the partner up: energy now, and its next move hits harder.
          if (seat.mods.nearMissEnergy > 0 && alive(mate)) { mate.energy = Math.min(seat.kitBase.stats.energyMax, mate.energy + seat.mods.nearMissEnergy); mate.focusBonus = Math.max(mate.focusBonus, 0.25); }
        }
      }
      emit({ type: 'TELEGRAPH_HIT', mark, weight: mark.weight, moveId: mark.moveId, friendly: mark.friendly });
      const victims = mark.team === 'W' ? outsiders : foesOf(source ?? (solo ? seatList[0].mate : { team: mark.team }), scratch);
      for (const body of victims.slice()) {
        if (!alive(body) || !insideWorldMark(mark, body)) continue;
        if (mark.damage > 0) hurt(body, mark.damage, source, { element: mark.element, moveId: mark.moveId, heavy: mark.weight >= 3, knock: mark.weight * 60, fromX: mark.x, fromY: mark.y, crit: mark.friendly });
        if (mark.status) addStatus(body, mark.status, source);
      }
    }
    let kept = 0;
    for (const mark of state.telegraphs) if (state.time < mark.hitsAt + (mark.cancelled ? 0 : 0.35)) state.telegraphs[kept++] = mark;
    state.telegraphs.length = kept;
  }
  const pendingHits = [];
  function stepPendingHits() {
    for (let i = pendingHits.length - 1; i >= 0; i--) {
      const hit = pendingHits[i];
      if (state.time < hit.at) continue;
      pendingHits.splice(i, 1);
      const source = bodyById(hit.sourceId), target = bodyById(hit.targetId);
      if (!alive(target)) continue;
      emit({ type: 'MOVE_HIT', moveId: hit.moveId, sourceId: hit.sourceId, targetId: target.id, x: target.x, y: target.y, angle: hit.angle, heavy: hit.heavy });
      hurt(target, hit.damage, source, { element: hit.element, moveId: hit.moveId, heavy: hit.heavy, knock: hit.knock, fromX: hit.fromX, fromY: hit.fromY });
      addStatus(target, hit.status, source);
    }
  }

  // ---- partner moves (every seat's partner and AI teams' partners) --------------------
  const moveDamage = (body, move) => {
    const kit = kitOf(body), seat = seatOf(body), own = seat !== null && body === seat.mate;
    let scale = (move.melee ? body.statMelee ?? body.kit?.stats?.melee : body.statRanged ?? body.kit?.stats?.ranged);
    if (own) {
      const base = seat.kitBase, mods = seat.mods;
      scale = (move.melee ? base.stats.melee : base.stats.ranged) * seat.levelBonus(rules.level.partnerPerLevel) * (1 + mods.partnerDamage);
      if (move.slot === 'ULTIMATE') scale *= 1 + mods.ultimateDamage;
      if (seat.state.burst.phase === 'ACTIVE') scale *= kit.multiplier;
      if (state.time < body.weakUntil) scale *= base.burst?.weakMultiplier ?? 1;
      // A shared zone keeps its bodies as they are: the curse boon's tougher enemies are paid by its taker's partner alone.
      if (!solo && mods.enemyHp > 0) scale /= 1 + mods.enemyHp;
    }
    if (state.time < body.mightUntil) scale *= body.might;
    if (body.focusBonus > 0 && move.slot !== 'BASIC') { scale *= 1 + body.focusBonus; body.focusBonus = 0; }
    return move.damage * scale;
  };
  function moveReady(body, move) {
    return alive(body) && !body.cast && !body.dash && state.time >= (body.readyAt[move.id] ?? 0) && body.energy >= move.energy;
  }
  /** Begin a move at a foe (or a point {x, y}). Returns false when it cannot start. */
  function startMove(body, move, target) {
    if (!moveReady(body, move) || !target) return false;
    const seat = seatOf(body), own = seat !== null && body === seat.mate;
    const angle = Math.atan2(target.y - body.y, target.x - body.x), haste = state.time < body.hasteUntil ? body.haste : 1;
    body.readyAt[move.id] = state.time + move.cooldown / haste * (!own ? 1 : move.slot === 'BASIC' ? 1 - seat.mods.basicHaste : 1 - seat.mods.cooldown);
    body.energy -= move.energy; body.energyAt = state.time + rules.partner.energyDelay;
    if (move.slot === 'BASIC') body.energy = Math.min(kitOf(body).stats?.energyMax ?? seat?.kitBase.stats.energyMax ?? body.kit.stats.energyMax, body.energy + rules.partner.basicEnergy);
    body.cast = { move, startedAt: state.time, releaseAt: state.time + move.windup / haste, endAt: state.time + (move.windup + move.recovery) / haste,
      tx: target.x, ty: target.y, angle, targetId: target.id ?? 0, released: false };
    body.attackUntil = body.cast.endAt; body.attackAngle = angle; body.castId++;
    if (Math.abs(Math.cos(angle)) > 0.2) body.facing = Math.sign(Math.cos(angle));
    emit({ type: 'CAST', sourceId: body.id, targetId: target.id ?? 0, kind: body.kind, moveId: move.id, moveType: move.type, slot: move.slot, x: body.x, y: body.y, tx: target.x, ty: target.y, angle, windup: move.windup, heavy: move.heavy });
    return true;
  }
  function releaseMove(body) {
    const cast = body.cast, move = cast.move, foes = foesOf(body, scratch).slice();
    const target = bodyById(cast.targetId), damage = moveDamage(body, move), element = body.element;
    // Aim follows a living target until the release; a point stays where it was thrown.
    if (alive(target)) { cast.tx = target.x; cast.ty = target.y; cast.angle = Math.atan2(target.y - body.y, target.x - body.x); }
    const angle = cast.angle, base = { moveId: move.id, heavy: move.heavy, element };
    emit({ type: 'MOVE_RELEASE', sourceId: body.id, targetId: cast.targetId, kind: body.kind, moveId: move.id, moveType: move.type, shape: move.shape, slot: move.slot,
      x: body.x, y: body.y, tx: cast.tx, ty: cast.ty, angle, radius: move.radius, length: move.length, heavy: move.heavy, beam: Boolean(move.beam) });
    const strike = (foe, share = 1, knockSpeed = 90) => { hurt(foe, damage * share, body, { ...base, knock: knockSpeed, fromX: body.x, fromY: body.y }); addStatus(foe, move.status, body); };
    if (move.shape === 'SHOT') {
      if (!alive(target)) return;
      const far = gap(body, target), travel = clamp(far / Math.max(60, move.speed), 0.06, 0.6);
      for (let i = 0; i < Math.max(1, move.count); i++) pendingHits.push({ at: state.time + travel + i * 0.08, sourceId: body.id, targetId: target.id, damage, element, moveId: move.id,
        heavy: move.heavy, status: move.status, angle, knock: 70, fromX: body.x, fromY: body.y });
      emit({ type: 'SHOT', sourceId: body.id, targetId: target.id, moveId: move.id, x: body.x, y: body.y, tx: target.x, ty: target.y, travel, count: move.count, beam: Boolean(move.beam) });
    } else if (move.shape === 'CONE') {
      const mark = { shape: 'CONE', x: body.x, y: body.y, angle, spread: move.spread, radius: move.radius }, share = Math.max(1, Math.round(move.count * 0.67));
      for (const foe of foes) if (insideWorldMark(mark, foe)) strike(foe, share, 60);
    } else if (move.shape === 'DASH') {
      const steps = Math.ceil(move.length / 8), sx = Math.cos(angle) * move.length / steps, sy = Math.sin(angle) * move.length / steps;
      let x = body.x, y = body.y;
      const stopAt = alive(target) ? gap(body, target) - target.radius - body.radius - 2 : move.length;
      for (let i = 0; i < steps && (i + 1) * (move.length / steps) <= Math.max(8, stopAt + 10); i++) { if (!terrain.fits(x + sx, y + sy, body.radius)) break; x += sx; y += sy; }
      const mark = { shape: 'LINE', x: body.x, y: body.y, angle, length: Math.hypot(x - body.x, y - body.y) + 18, halfWidth: move.halfWidth };
      const seconds = clamp(Math.hypot(x - body.x, y - body.y) / Math.max(120, move.speed), 0.05, 0.22);
      body.dash = { fromX: body.x, fromY: body.y, toX: x, toY: y, startedAt: state.time, until: state.time + seconds };
      for (const foe of foes) if (insideWorldMark(mark, foe)) strike(foe, 1, 150);
    } else if (move.shape === 'LINE') {
      const mark = { shape: 'LINE', x: body.x, y: body.y, angle, length: move.length, halfWidth: move.halfWidth };
      for (const foe of foes) if (insideWorldMark(mark, foe)) strike(foe, 1, 80);
    } else if (move.shape === 'NOVA') {
      for (const foe of foes) if (gap(foe, body) <= move.radius + foe.radius) strike(foe, 1, 140);
      emit({ type: 'SKILL', x: body.x, y: body.y, radius: move.radius, fromX: body.x, fromY: body.y, moveId: move.id });
    } else if (move.shape === 'ZONE') {
      const far = Math.hypot(cast.tx - body.x, cast.ty - body.y), reach = Math.min(far, move.range) / (far || 1);
      addMark({ shape: 'CIRCLE', x: body.x + (cast.tx - body.x) * reach, y: body.y + (cast.ty - body.y) * reach, radius: move.radius, hitsAt: state.time + move.delay,
        team: body.team, sourceId: body.id, damage, element, status: move.status, moveId: move.id, weight: move.heavy ? 3 : 2, friendly: isSeat(body.team) });
    } else if (move.shape === 'BLINK') {
      if (!alive(target)) return;
      const spot = terrain.nearestOpen(target.x - Math.cos(angle) * (target.radius + body.radius + 4), target.y - Math.sin(angle) * (target.radius + body.radius + 4), body.radius, 3);
      if (spot) { body.x = spot.x; body.y = spot.y; }
      for (const foe of foes) if (gap(foe, target) <= move.radius + foe.radius) strike(foe, 1, 120);
    } else if (move.shape === 'SHIELD') {
      body.shield = body.maxHp * 0.25; body.shieldUntil = state.time + move.delay;
      emit({ type: 'SHIELD', targetId: body.id, x: body.x, y: body.y, seconds: move.delay });
    }
  }
  function stepCaster(body, dt) {
    if (body.dash) {
      const dash = body.dash, t = clamp((state.time - dash.startedAt) / Math.max(0.001, dash.until - dash.startedAt), 0, 1), ease = 1 - (1 - t) * (1 - t);
      const x = dash.fromX + (dash.toX - dash.fromX) * ease, y = dash.fromY + (dash.toY - dash.fromY) * ease;
      body.vx = (x - body.x) / dt; body.vy = (y - body.y) / dt; body.x = x; body.y = y;
      if (t >= 1) body.dash = null;
    }
    const cast = body.cast;
    if (!cast) return;
    if (!cast.move) stepAttack(body, dt);
    else if (!cast.released && state.time >= cast.releaseAt) { cast.released = true; releaseMove(body); }
    if (body.cast === cast && state.time >= cast.endAt) body.cast = null;
  }

  // ---- elite and boss attacks: a string of announced beats ----------------------------
  const paceOf = body => (body.kind === 'BOSS' ? Math.pow(rules.boss.phaseHaste, body.phase ?? 0) : 1);
  function attackReady(body, id) { return alive(body) && !body.cast && state.time >= (body.attackAt[id] ?? 0) && state.time >= body.nextAttackAt; }
  // Where one beat's mark lies now: under the foe, round the body, or down the aim line.
  function placeBeat(body, cast, beat, out) {
    const foe = bodyById(cast.targetId), aimX = alive(foe) ? foe.x : cast.tx, aimY = alive(foe) ? foe.y : cast.ty;
    const base = beat.fixed ? cast.angle : Math.atan2(aimY - body.y, aimX - body.x), angle = base + (beat.turn ?? 0) * cast.flip;
    const aim = beat.aim ?? (beat.shape === 'CIRCLE' ? 'TARGET' : beat.shape === 'RING' ? 'SELF' : 'AIM');
    out.angle = angle;
    if (aim === 'TARGET') {
      // It reaches a little past its range, never across the map.
      const far = Math.hypot(aimX - body.x, aimY - body.y), reach = Math.min(1, cast.reach / (far || 1));
      out.x = body.x + (aimX - body.x) * reach; out.y = body.y + (aimY - body.y) * reach;
    } else if (aim === 'MARCH') { out.x = body.x + Math.cos(angle) * beat.ahead; out.y = body.y + Math.sin(angle) * beat.ahead; }
    else { out.x = body.x; out.y = body.y; }
    return out;
  }
  const spot = { x: 0, y: 0, angle: 0 };
  function startAttack(body, id, target) {
    const spec = rules.attacks[id];
    if (!spec || !attackReady(body, id) || !alive(target)) return false;
    const pace = paceOf(body), now = state.time, angle = Math.atan2(target.y - body.y, target.x - body.x);
    let delay = 0;
    const beats = spec.beats.map(beat => {
      const lead = Math.min(beat.at, beat.lead ?? beat.at) * pace;
      const showAt = now + beat.at * pace + delay - lead;
      // Keep the chain in order. Allow one tick to show the mark and a full stride
      // clear before impact, even at the shared trip's 20 Hz. Tracking stops at lock.
      // Only circles aimed at the foe: one round the boss itself (aim SELF) is answered by
      // standing off or the dodge, as designed.
      if (body.kind === 'BOSS' && beat.shape === 'CIRCLE' && (beat.aim ?? 'TARGET') === 'TARGET') {
        const tick = 1 / 20, speed = rules.tamer.speed;
        const chase = beat.lock === undefined ? 0 : rules.tracking.chase;
        const distance = beat.radius + rules.tamer.radius + speed * tick;
        const walkTime = (distance - chase * (beat.lock ?? 0) * pace) / (speed - chase);
        delay += Math.max(0, walkTime + tick - lead);
      }
      const hitsAt = now + beat.at * pace + delay;
      return { spec: beat, hitsAt, showAt, lockAt: beat.lock === undefined ? -Infinity : hitsAt - beat.lock * pace, mark: null, done: false, leapt: false };
    });
    const strikeEnd = beats[beats.length - 1].hitsAt + 0.4;
    const gapRule = body.kind === 'BOSS' ? rules.boss.attackGap : rules.elite.attackGap;
    // A boss strings attacks together, more often the lower its life; a chained attack skips the rest after it.
    const chained = body.kind === 'BOSS' && body.combo < 2 && random.chance(rules.boss.comboChance[body.phase] ?? 0);
    const spent = chained ? 0 : spec.spent;
    body.combo = chained ? body.combo + 1 : 0;
    body.cast = { move: null, attackId: id, startedAt: now, releaseAt: strikeEnd, strikeEnd, spentFrom: spent > 0 ? strikeEnd : Infinity, endAt: strikeEnd + spent, beats,
      tx: target.x, ty: target.y, angle, flip: random.chance(0.5) ? 1 : -1, reach: spec.range[1] * 1.15, targetId: target.id, released: true, spentSaid: false };
    body.attackAt[id] = body.cast.endAt + random.range(gapRule[0], gapRule[1]) * 1.6;
    body.nextAttackAt = chained ? strikeEnd + rules.boss.comboGap : body.cast.endAt + random.range(gapRule[0], gapRule[1]) * pace;
    body.lastAttack = id; body.attackUntil = strikeEnd; body.attackAngle = angle; body.castId++;
    if (Math.abs(Math.cos(angle)) > 0.2) body.facing = Math.sign(Math.cos(angle));
    emit({ type: 'WINDUP', sourceId: body.id, kind: body.kind, attackId: id, tell: spec.tell, x: body.x, y: body.y, angle, warn: beats[0].hitsAt - now, total: strikeEnd - now, beats: beats.length, weight: spec.weight });
    return true;
  }
  function stepAttack(body, dt) {
    const cast = body.cast, spec = rules.attacks[cast.attackId], foe = bodyById(cast.targetId);
    if (alive(foe)) { cast.tx = foe.x; cast.ty = foe.y; }
    for (let index = 0; index < cast.beats.length; index++) {
      const beat = cast.beats[index], b = beat.spec;
      if (beat.done) continue;
      if (!beat.mark && b.shape !== 'VOLLEY' && state.time >= beat.showAt) {
        placeBeat(body, cast, b, spot);
        beat.mark = addMark({ shape: b.shape, x: spot.x, y: spot.y, angle: spot.angle, radius: b.radius ?? 0, inner: b.inner ?? 0, spread: b.spread ?? 0, length: b.length ?? 0, halfWidth: b.halfWidth ?? 0,
          hitsAt: beat.hitsAt, lockAt: beat.lockAt, team: 'W', sourceId: body.id, damage: b.damage * body.attackScale, weight: spec.weight, element: body.element, attackId: cast.attackId, beat: index });
        body.attackAngle = spot.angle;
        if (Math.abs(Math.cos(spot.angle)) > 0.2 && b.shape !== 'RING') body.facing = Math.sign(Math.cos(spot.angle));
      } else if (beat.mark && !beat.mark.resolved && state.time < beat.lockAt) {
        // Still following, at a creep: the mark commits only at its lock time.
        placeBeat(body, cast, b, spot);
        const mark = beat.mark, dx = spot.x - mark.x, dy = spot.y - mark.y, far = Math.hypot(dx, dy), step = rules.tracking.chase * dt;
        if (far <= step) { mark.x = spot.x; mark.y = spot.y; } else { mark.x += dx / far * step; mark.y += dy / far * step; }
        const turn = Math.atan2(Math.sin(spot.angle - mark.angle), Math.cos(spot.angle - mark.angle)), swing = rules.tracking.swing * dt;
        mark.angle += Math.abs(turn) <= swing ? turn : Math.sign(turn) * swing;
        body.attackAngle = mark.angle;
      }
      // A leap leaves the ground just before its circle lands and comes down on it.
      if (b.leap && beat.mark && !beat.leapt && state.time >= beat.hitsAt - 0.32) {
        beat.leapt = true;
        const land = terrain.nearestOpen(beat.mark.x, beat.mark.y, body.radius, 4) ?? body;
        body.dash = { fromX: body.x, fromY: body.y, toX: land.x, toY: land.y, startedAt: state.time, until: beat.hitsAt };
      }
      if (state.time < beat.hitsAt) continue;
      beat.done = true;
      if (b.shape === 'VOLLEY') {
        const shots = { speed: b.speed, damage: b.damage }, turn = (b.turn ?? 0) + cast.angle;
        body.pattern = 'VOLLEY';
        for (let i = 0; i < b.shots; i++) fireBullet(body, turn + i / b.shots * TAU, shots);
        emit({ type: 'BULLET_FIRE', sourceId: body.id, x: body.x, y: body.y, angle: turn, pattern: 'VOLLEY' });
      } else if (b.dash && beat.mark) {
        // The charge carries the body down its own line.
        const angle = beat.mark.angle, steps = Math.ceil(b.length / 8), sx = Math.cos(angle) * b.length / steps, sy = Math.sin(angle) * b.length / steps;
        let x = body.x, y = body.y;
        for (let i = 0; i < steps; i++) { if (!terrain.fits(x + sx, y + sy, body.radius)) break; x += sx; y += sy; }
        body.dash = { fromX: body.x, fromY: body.y, toX: x, toY: y, startedAt: state.time, until: state.time + 0.22 };
      }
      emit({ type: 'IMPACT', sourceId: body.id, kind: body.kind, attackId: cast.attackId, beat: index, last: index === cast.beats.length - 1, x: body.x, y: body.y, weight: spec.weight });
    }
    if (!cast.spentSaid && state.time >= cast.spentFrom) { cast.spentSaid = true; emit({ type: 'SPENT', sourceId: body.id, kind: body.kind, x: body.x, y: body.y, until: cast.endAt }); }
  }

  // ---- bullets: minion fire ------------------------------------------------------------
  const bulletPool = [];
  let bulletsSkipped = 0;
  function fireBullet(source, angle, pattern) {
    if (state.bullets.length >= rules.bullets.cap) { bulletsSkipped++; return; }
    const bullet = bulletPool.pop() ?? {};
    bullet.id = nextId++; bullet.x = source.x; bullet.y = source.y; bullet.vx = Math.cos(angle) * pattern.speed; bullet.vy = Math.sin(angle) * pattern.speed;
    bullet.radius = rules.bullets.radius; bullet.color = source.bulletColor; bullet.kind = source.pattern; bullet.team = 'W';
    bullet.damage = pattern.damage * source.attackScale; bullet.bornAt = state.time; bullet.dieAt = state.time + rules.bullets.life; bullet.sourceId = source.id; bullet.element = source.element;
    state.bullets.push(bullet);
  }
  function firePattern(source, angle) {
    const pattern = rules.patterns[source.pattern];
    if (pattern.ring) for (let i = 0; i < pattern.shots; i++) fireBullet(source, angle + i * pattern.spread, pattern);
    else for (let i = 0; i < pattern.shots; i++) fireBullet(source, angle + (i - (pattern.shots - 1) / 2) * pattern.spread, pattern);
    emit({ type: 'BULLET_FIRE', sourceId: source.id, x: source.x, y: source.y, angle, pattern: source.pattern });
  }
  function stepBullets(dt) {
    const list = state.bullets;
    for (let i = list.length - 1; i >= 0; i--) {
      const bullet = list[i];
      bullet.x += bullet.vx * dt; bullet.y += bullet.vy * dt;
      let spent = state.time >= bullet.dieAt || !terrain.walkableAt(bullet.x, bullet.y) || systems.items.blocksBullet(bullet);
      if (!spent) {
        for (const body of outsiders) {
          if (!alive(body) || Math.hypot(body.x - bullet.x, body.y - bullet.y) > bullet.radius + body.radius + 2) continue;
          hurt(body, bullet.damage, bodyById(bullet.sourceId), { bullet: true, element: bullet.element, crit: false });
          spent = true; break;
        }
      }
      if (spent) { list[i] = list[list.length - 1]; list.pop(); bulletPool.push(bullet); }
    }
  }

  // ---- the zone's own bodies ------------------------------------------------------------
  const memory = (solo ? carry?.zones?.[zone.mapId] : zoneMemory) ?? { bossDead: false, chests: [], cleared: {}, extractionUsed: 0 };
  const packs = [];
  let zoneSpecies = null, patternsHere = null;
  const wildAlive = () => state.enemies.reduce((count, body) => count + (body.team === 'W' && alive(body) ? 1 : 0), 0);
  // A solo trip's curse boon makes the zone's bodies tougher; a shared zone never changes for one person's boon.
  const enemyHpMod = () => (solo ? seatList[0]?.mods.enemyHp ?? 0 : 0);
  function spawnWild(kind, speciesId, x, y, packIndex, slot) {
    const base = kind === 'BOSS' ? rules.boss : kind === 'ELITE' ? rules.elite : rules.minion, scale = worldEnemyScale(tier, state.danger, rules);
    const spot = terrain.nearestOpen(x, y, base.radius, 8) ?? { x, y };
    const element = worldSpeciesElement(speciesId);
    const body = makeBody(kind, 'W', spot.x, spot.y, {
      speciesId, radius: base.radius, speed: base.speed, guard: base.guard, element, attackScale: scale.attack * overclock,
      pack: packIndex, slot, homeX: spot.x, homeY: spot.y, wander: random.next() * TAU, sleep: true,
      bulletColor: ELEMENT_COLOR[element] ?? 0xff5a4a, attackAt: {}, nextAttackAt: 0, lastAttack: null, phase: 0, combo: 0
    });
    body.maxHp = body.hp = Math.round(base.hp * scale.hp * overclock * (1 + enemyHpMod()) * (1 + WORLD_EVENT_RULES.cursed.enemyHpPerCurse * state.curses));
    body.thinkAt = state.time + random.next() * base.think;
    if (kind === 'MINION') {
      body.style = worldMinionStyle(speciesId, rules.rushShare);
      body.pattern = patternsHere[(slot + packIndex * 3 + Math.floor(random.next() * 2)) % patternsHere.length];
      body.fireAt = state.time + random.range(0.6, 1.8); body.fire = null; body.mode = 'IDLE';
      body.hunter = slot % rules.hunterEvery === 0;
    } else {
      const pool = kind === 'BOSS' ? rules.bossAttacks : rules.eliteAttacks, picked = random.shuffle(pool);
      const known = kind === 'BOSS' ? rules.attackKit.BOSS : rules.attackKit.ELITE;
      body.attacks = picked.slice(0, known);
      body.lockedAttacks = kind === 'BOSS' ? picked.slice(known, known + rules.boss.phases.length * rules.attackKit.bossPerPhase) : [];
      body.scale = kind === 'BOSS' ? 2 : 1.25;
    }
    state.enemies.push(body);
    return body;
  }
  function spawnPack(pack, index, { announce = false } = {}) {
    const growth = Math.floor((state.danger - 1) / rules.danger.packGrowth);
    const count = pack.elite ? random.int(rules.elite.escort[0], rules.elite.escort[1]) : clamp(pack.size + growth, 2, 8);
    if (wildAlive() + count + (pack.elite ? 1 : 0) > rules.aliveCap) return false;
    const minionSpecies = random.pick(zoneSpecies.minions);
    if (pack.elite) spawnWild('ELITE', random.pick(zoneSpecies.elites), pack.x, pack.y, index, 0);
    for (let i = 0; i < count; i++) {
      const angle = i / count * TAU + random.next(), spread = 20 + random.next() * 18;
      spawnWild('MINION', minionSpecies, pack.x + Math.cos(angle) * spread, pack.y + Math.sin(angle) * spread * 0.8, index, i + 1);
    }
    pack.clearedAt = null; pack.live = true;
    if (announce) emit({ type: 'PACK_SPAWN', pack: index, x: pack.x, y: pack.y, elite: pack.elite });
    return true;
  }
  function respawnSeconds() { return Math.max(rules.respawn.least, rules.respawn.base - rules.respawn.perDanger * (state.danger - 1)); }
  function summonRound(body, count) {
    const guardSpecies = random.pick(zoneSpecies.minions);
    for (let i = 0; i < count && wildAlive() < rules.aliveCap; i++) {
      const angle = i / count * TAU + random.next();
      const minion = spawnWild('MINION', guardSpecies, body.x + Math.cos(angle) * 60, body.y + Math.sin(angle) * 48, body.pack, 20 + i);
      minion.alert = true; minion.sleep = false; minion.hunter = i % 2 === 0;
    }
    emit({ type: 'SUMMON', sourceId: body.id, x: body.x, y: body.y, count });
  }
  function stepBossPhase(body) {
    const next = rules.boss.phases[body.phase];
    if (next === undefined || body.hp > body.maxHp * next) return;
    body.phase++;
    if (body.lockedAttacks.length) body.attacks = [...body.attacks, ...body.lockedAttacks.splice(0, rules.attackKit.bossPerPhase)];
    emit({ type: 'BOSS_PHASE', sourceId: body.id, phase: body.phase, x: body.x, y: body.y });
    if (body.phase === 1) emit({ type: 'BOSS_ENRAGE', x: body.x, y: body.y });
    summonRound(body, random.int(rules.boss.phaseSummon[0], rules.boss.phaseSummon[1]));
    wake(body);
  }

  // Minions: a few states and one cheap decision every third of a second.
  const preyOut = [];
  function thinkMinion(body) {
    const rule = rules.minion, foes = foesOf(body, preyOut);
    let prey = null, best = body.alert ? rule.aggro * 1.7 : rule.aggro;
    for (const foe of foes) { const far = gap(foe, body); if (far < best) { best = far; prey = foe; } }
    // A hunter goes round the partner for a person's tamer once its pack is in the fight.
    if (body.hunter && prey) { const target = nearestSeatTamer(body, rule.aggro * 1.7); if (target) { prey = target; best = gap(target, body); } }
    const fromHome = Math.hypot(body.x - body.homeX, body.y - body.homeY);
    if (prey && !body.alert) wake(body);
    if (!prey || (fromHome > rule.leash && best > rule.aggro)) {
      if (body.alert && !prey) body.alert = false;
      body.targetId = 0;
      if (fromHome > 28) { body.mode = 'RETURN'; setIntent(body, 'TO', body.homeX, body.homeY, 0.8, 6); }
      else {
        body.mode = 'IDLE'; body.wander += 0.9;
        if (body.hp < body.maxHp) body.hp = Math.min(body.maxHp, body.hp + body.maxHp * 0.08);
        setIntent(body, 'TO', body.homeX + Math.cos(body.wander) * 16, body.homeY + Math.sin(body.wander * 0.8) * 11, 0.35, 3);
      }
      return;
    }
    body.targetId = prey.id; body.mode = 'HUNT';
    // A slot round the prey keeps a pack spread out instead of stacked on one spot.
    const slotAngle = body.slot * 2.4 + body.pack * 0.7 + Math.sin(state.time * 0.3 + body.slot) * 0.5;
    if (body.style === 'RUSH') {
      const reach = rule.rush.reach + prey.radius;
      setIntent(body, 'TO', prey.x + Math.cos(slotAngle) * (reach - 4), prey.y + Math.sin(slotAngle) * (reach - 4) * 0.8, 1, 3);
    } else {
      const band = (rule.kite.near + rule.kite.far) / 2;
      if (best < rule.kite.near || best > rule.kite.far) setIntent(body, 'TO', prey.x + Math.cos(slotAngle) * band, prey.y + Math.sin(slotAngle) * band * 0.85, best < rule.kite.near ? 0.9 : 1, 6);
      else setIntent(body, 'TO', prey.x + Math.cos(slotAngle + 0.5) * band, prey.y + Math.sin(slotAngle + 0.5) * band * 0.85, 0.4, 6);
    }
  }
  function actMinion(body) {
    const rule = rules.minion, prey = body.targetId ? bodyById(body.targetId) : null;
    if (body.fire) {
      if (state.time >= body.fire.nextAt) {
        const pattern = rules.patterns[body.pattern];
        firePattern(body, body.fire.angle);
        if (--body.fire.left > 0) body.fire.nextAt = state.time + pattern.repeatGap; else body.fire = null;
      }
      return;
    }
    if (!alive(prey) || body.mode !== 'HUNT' || held(body)) return;
    const far = gap(body, prey);
    if (body.style === 'RUSH') {
      if (body.bite && state.time >= body.bite.at) {
        if (alive(prey) && far <= rule.rush.reach + prey.radius + 8) hurt(prey, rule.rush.bite * body.attackScale, body, { element: body.element, knock: 40 });
        body.bite = null;
      } else if (!body.bite && state.time >= body.fireAt && far <= rule.rush.reach + prey.radius + 2) {
        body.fireAt = state.time + rule.rush.biteEvery; body.bite = { at: state.time + rule.rush.biteWindup };
        body.attackUntil = state.time + rule.rush.biteWindup + 0.15; body.attackAngle = Math.atan2(prey.y - body.y, prey.x - body.x); body.castId++;
      }
      return;
    }
    if (state.time < body.fireAt || far > rule.kite.far * 1.35 || systems.items.silenced(body)) return;
    const pattern = rules.patterns[body.pattern];
    body.fireAt = state.time + random.range(rule.kite.fireEvery[0], rule.kite.fireEvery[1]);
    body.fire = { angle: Math.atan2(prey.y - body.y, prey.x - body.x), left: pattern.repeat, nextAt: state.time + 0.18 };
    body.attackUntil = state.time + 0.3 + (pattern.repeat - 1) * (pattern.repeatGap ?? 0); body.attackAngle = body.fire.angle; body.castId++;
  }

  // ---- danger: the trip gets harder with time --------------------------------------------
  function stepDanger() {
    const rule = rules.danger, level = clamp(1 + Math.floor(state.time / rule.every), 1, rule.max);
    state.dangerProgress = level >= rule.max ? 1 : (state.time % rule.every) / rule.every;
    if (level === state.danger) return;
    const first = state.zoneTime === 0;
    state.danger = level;
    if (first) return;
    emit({ type: 'DANGER_UP', level, extraction: worldExtractionHint(zone, world, state.extraction) });
    // An ambush walks in from out of sight, round one of the people here.
    const here = seatList.filter(active);
    if (!here.length) return;
    const tamer = here.length === 1 ? here[0].tamer : random.pick(here).tamer;
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = random.next() * TAU, far = random.range(rule.ambushRange[0], rule.ambushRange[1]);
      const x = tamer.x + Math.cos(angle) * far, y = tamer.y + Math.sin(angle) * far;
      if (!terrain.fits(x, y, 8) || !nav.clearWalk(x, y, tamer.x, tamer.y)) continue;
      const index = packs.length, pack = { x, y, size: random.int(rule.ambushSize[0], rule.ambushSize[1]), elite: level >= rule.eliteAmbushFrom && random.chance(0.35), clearedAt: null, live: false, ambush: true };
      packs.push(pack);
      if (spawnPack(pack, index, { announce: true })) for (const body of state.enemies) if (body.pack === index) { body.alert = true; body.sleep = false; }
      break;
    }
  }
  function stepRespawn() {
    const wait = respawnSeconds();
    for (let index = 0; index < packs.length; index++) {
      const pack = packs[index];
      if (pack.boss || pack.ambush || pack.clearedAt === null || state.time - pack.clearedAt < wait) continue;
      if (tamers.some(body => alive(body) && Math.hypot(body.x - pack.x, body.y - pack.y) < rules.respawn.away)) continue;
      // Clear the fallen of the old pack before the new one takes its place.
      state.enemies = state.enemies.filter(body => !(body.team === 'W' && body.pack === index && !alive(body)));
      if (spawnPack(pack, index)) delete memory.cleared[index];
    }
  }
  // Two seats at war calm down once their tamers have stayed far apart for a while.
  function stepPairs() {
    for (const [key, pair] of pairs) {
      const a = seatsByTeam.get(pair.a), b = seatsByTeam.get(pair.b);
      if (!a || !b || !active(a) || !active(b)) { pairs.delete(key); continue; }
      if (gap(a.tamer, b.tamer) <= WORLD_SEAT_FEUD.calmRange) { pair.calmAt = 0; continue; }
      if (!pair.calmAt) { pair.calmAt = state.time + WORLD_SEAT_FEUD.calmSeconds; continue; }
      if (state.time < pair.calmAt) continue;
      pairs.delete(key);
      standDown(a.id, b.id);
      a.emit({ type: 'RIVAL_CALM', teamId: b.id, name: b.name });
      b.emit({ type: 'RIVAL_CALM', teamId: a.id, name: a.name });
    }
  }

  // ---- systems that join the fight ---------------------------------------------------------
  const ctx = {
    rules, state, random, terrain, nav, zone, tier, world, carry: tripCarry, memory, emit, alive, gap, hostile, foesOf, bodyById, teamOf, kitOf, teams, feuds, standDown,
    outsiders, tamers, makeBody, spawnPack, wildAlive, setIntent, runIntent, stepTo, pace, held, hurt, heal, addStatus, addMark, wake,
    moveReady, startMove, moveDamage, attackReady, startAttack, stepCaster, insideMark: insideWorldMark, packs, nextId: () => nextId++,
    // WORLD_SIXTEEN_20261218: the trip's other entrants (worldEntrants.js), rolled before the first zone so the way in can show them.
    entrants,
    // WORLD_ONLINE_20261218: the seats, for the systems the zone shares.
    solo, isSeat, seatOf, seatById: id => seatsByTeam.get(id) ?? null, seats: () => seatList.filter(active), forgetBody,
    soleSeatId: () => (seatList.length === 1 ? seatList[0].id : null),
    sharedRivals: solo ? null : rivals, tripTeams: solo ? null : tripTeams
  };
  const systems = {};
  ctx.systems = systems;
  let brains = null, populated = false;

  /** The zone's packs, boss, chests, events and entrants: once, after a solo trip's seat or before the first shared one. */
  function populate() {
    if (populated) return;
    populated = true;
    zoneSpecies = {
      minions: random.shuffle(species.minions).slice(0, 3),
      elites: random.shuffle(species.elites).slice(0, 2),
      boss: species.bosses.length ? random.pick(species.bosses) : null
    };
    ctx.zoneSpecies = zoneSpecies;
    patternsHere = rules.patternsByTier[Math.min(rules.patternsByTier.length - 1, Math.floor(tier / 2))];
    zone.spawns.packs.forEach((spot, index) => {
      const pack = { x: spot.x, y: spot.y, size: spot.size, elite: Boolean(spot.elite), clearedAt: memory.cleared[index] ?? null, live: false };
      packs.push(pack);
      // A pack the player cleared stays cleared until its respawn time has passed.
      if (pack.clearedAt === null || state.time - pack.clearedAt >= respawnSeconds()) spawnPack(pack, index);
    });
    if (zone.spawns.boss && zoneSpecies.boss && !memory.bossDead) {
      const index = packs.length;
      packs.push({ x: zone.spawns.boss.x, y: zone.spawns.boss.y, size: 0, elite: false, clearedAt: null, live: true, boss: true });
      const boss = spawnWild('BOSS', zoneSpecies.boss, zone.spawns.boss.x, zone.spawns.boss.y, index, 0);
      const guards = random.int(rules.boss.escort[0], rules.boss.escort[1]), guardSpecies = random.pick(zoneSpecies.minions);
      for (let i = 0; i < guards; i++) {
        const angle = i / guards * TAU;
        spawnWild('MINION', guardSpecies, boss.x + Math.cos(angle) * 54, boss.y + Math.sin(angle) * 44, index, i + 1);
      }
    }
    systems.items = createWorldItems(ctx);
    systems.teams = createWorldTeams(ctx);
    systems.events = createWorldEvents(ctx);
    for (const seat of seatList) seat.attach();
    brains = createWorldBrains(ctx);
    ctx.brains = brains;
    systems.teams.enter();
    for (const seat of seatList) seat.settle();
    stepDanger();
    for (const seat of seatList) seat.refreshMoves();
  }

  // ---- one seat: a person's tamer and partner --------------------------------------------
  /**
   * id: the seat's team id ('P' for a solo trip). entry: where the tamer stands. carry: the seat's carry from the
   * zone before (the solo carry, or a shared trip's per-seat part). partner, bring, hand, boonChoice, perks: as
   * createZoneBattle. name, look: how other people see this tamer.
   */
  function join({ id = 'P', entry, carry: seatCarry = null, partner, bring = null, hand = null, boonChoice = 'TIMED', perks = null, name = '', look = null }) {
    if (seatsByTeam.has(id) || id === 'W' || teams.has(id)) throw new Error(`WORLD_SEAT_TAKEN ${id}`);
    // What the trip's boons add (worldBoons.js). The fight reads this table at a few fixed places.
    // Batch B, for the whole trip (every zone): the talent 疾步 makes the tamer walk faster (on top of the boons).
    const talent = perks?.tamerSpeed > 0 ? { tamerSpeed: Math.min(0.15, perks.tamerSpeed) } : null;
    const mods = fillWorldMods(emptyWorldMods(), seatCarry?.boons);
    if (talent) mods.tamerSpeed += talent.tamerSpeed;
    const kitBase = partner.loadout ?? resolveWorldPartner(partner, { rules });
    // The seat's view: its own fields, and the zone's read through (a solo seat's status is the zone's).
    const own = {
      status: 'RUNNING', level: seatCarry?.level ?? 1, xp: seatCarry?.xp ?? 0, xpToNext: 0, kills: seatCarry?.kills ?? 0, bossKills: seatCarry?.bossKills ?? 0,
      coins: 0, strategy: seatCarry?.strategy ?? 'BALANCED', focusId: null, skillReadyAt: 0, tamer: null, partner: null,
      moves: [], burst: { gauge: seatCarry?.burst?.gauge ?? 0, max: kitBase.burst?.gaugeMax ?? 100, phase: 'NONE', until: 0, available: Boolean(kitBase.burst) },
      extraction: null, secondWindUsed: Boolean(seatCarry?.secondWindUsed), recallUntil: 0, dodgeReadyAt: 0, nearEvent: null, shop: null
    };
    const st = {};
    for (const key of VIEW_KEYS) {
      if (ZONE_KEYS.has(key) || (solo && key === 'status')) Object.defineProperty(st, key, { get: () => state[key], set: value => { state[key] = value; }, enumerable: true, configurable: true });
      else st[key] = own[key];
    }
    st.xpToNext = worldXpToNext(st.level, rules);
    if (kitBase.burst) st.burst.phase = st.burst.gauge >= st.burst.max ? 'READY' : 'CHARGING';

    const levelBonus = perLevel => 1 + perLevel * (st.level - 1);
    const tamer = st.tamer = makeBody('TAMER', id, entry.x, entry.y, { radius: rules.tamer.radius, speed: rules.tamer.speed, baseHp: rules.tamer.hp, guts: seatCarry?.tamer?.guts ?? 0 });
    const startSpot = terrain.nearestOpen(entry.x + 16, entry.y + 10, rules.partner.radius, 6) ?? entry;
    const mate = st.partner = makeBody('PARTNER', id, startSpot.x, startSpot.y, {
      speciesId: kitBase.speciesId, radius: rules.partner.radius, element: kitBase.element, energy: seatCarry?.partner?.energy ?? kitBase.stats.energyMax,
      energyAt: 0, readyAt: {}, kit: kitBase, order: null, downs: seatCarry?.partner?.downs ?? 0, weakUntil: 0
    });
    if (!solo) { tamer.teamName = name; tamer.look = look; mate.teamName = name; }
    // The seat's side as one record; AI teams (worldTeams.js) use the same shape.
    const team = { id, tamer, partner: mate, strategy: st.strategy, focusId: null, player: true, recallUntil: 0, recallArrived: false };
    const seatEmit = event => { event.seat = id; return emit(event); };
    const seat = { id, name, look, state: st, tamer, mate, team, kitBase, mods, emit: seatEmit, systems: null, levelBonus };
    // Life is always derived: base, trip level and burst form. Hit points keep their share.
    function refreshStats({ keepShare = true } = {}) {
      const tamerShare = tamer.hp / tamer.maxHp, mateShare = mate.hp / mate.maxHp;
      tamer.maxHp = Math.round(tamer.baseHp * levelBonus(rules.level.tamerPerLevel) * Math.max(0.3, 1 + mods.tamerHp));
      const bursting = st.burst.phase === 'ACTIVE';
      mate.maxHp = Math.round(kitBase.stats.maxHp * levelBonus(rules.level.partnerPerLevel) * (bursting ? kitBase.burst.hpRatio : 1) * Math.max(0.3, 1 + mods.partnerHp));
      mate.speed = kitBase.stats.speed; mate.guard = kitBase.stats.guard;
      if (keepShare) { tamer.hp = Math.max(tamer.hp > 0 ? 1 : 0, Math.round(tamer.maxHp * tamerShare)); mate.hp = mate.hp > 0 ? Math.max(1, Math.round(mate.maxHp * mateShare)) : 0; }
    }
    tamer.maxHp = tamer.hp = 1; mate.maxHp = mate.hp = 1;
    refreshStats({ keepShare: false });
    tamer.hp = seatCarry?.tamer ? clamp(Math.round(tamer.maxHp * seatCarry.tamer.share), 1, tamer.maxHp) : tamer.maxHp;
    mate.hp = seatCarry?.partner ? clamp(Math.round(mate.maxHp * seatCarry.partner.share), 0, mate.maxHp) : mate.maxHp;

    function chargeBurst(points) {
      const burst = st.burst;
      if (burst.phase !== 'CHARGING' || !(points > 0)) return;
      burst.gauge = Math.min(burst.max, burst.gauge + points);
      if (burst.gauge >= burst.max) { burst.phase = 'READY'; seatEmit({ type: 'BURST_READY' }); }
    }
    function grantXp(amount) {
      if (!(amount > 0) || st.level >= rules.level.max) return;
      st.xp += amount;
      while (st.level < rules.level.max && st.xp >= st.xpToNext) {
        st.xp -= st.xpToNext; st.level++; st.xpToNext = worldXpToNext(st.level, rules);
        refreshStats();
        heal(tamer, tamer.maxHp * rules.level.healShare, 'LEVEL'); heal(mate, mate.maxHp * rules.level.healShare, 'LEVEL');
        seatEmit({ type: 'LEVEL_UP', level: st.level, x: tamer.x, y: tamer.y });
        seat.systems.boons.earn('LEVEL');
      }
    }
    // ---- burst evolution (press only, as in the 3v3) ---------------------------------------
    function startBurst() {
      const burst = st.burst;
      if (st.status !== 'RUNNING' || burst.phase !== 'READY' || !alive(mate) || !kitBase.burst) return false;
      burst.phase = 'ACTIVE'; burst.until = state.time + kitBase.burst.seconds; burst.gauge = 0;
      mate.speciesId = kitBase.burst.speciesId; mate.element = kitBase.burst.element ?? mate.element; mate.cast = null; mate.readyAt = {};
      refreshStats();
      heal(mate, mate.maxHp * rules.burst.healShare, 'BURST');
      mate.energy = kitBase.stats.energyMax;
      emit({ type: 'BURST_START', targetId: mate.id, speciesId: mate.speciesId, from: kitBase.speciesId, tier: kitBase.burst.tier, seconds: kitBase.burst.seconds, x: mate.x, y: mate.y });
      return true;
    }
    function endBurst(fallen = false) {
      const burst = st.burst;
      if (burst.phase !== 'ACTIVE') return;
      burst.phase = 'CHARGING'; burst.until = 0;
      mate.speciesId = kitBase.speciesId; mate.element = kitBase.element; mate.cast = null; mate.readyAt = {};
      mate.weakUntil = state.time + kitBase.burst.weakSeconds;
      refreshStats();
      emit({ type: 'BURST_END', targetId: mate.id, speciesId: mate.speciesId, fallen, x: mate.x, y: mate.y });
    }
    function partnerDown(source) {
      // A second wind (a boon): once a trip the partner gets straight back up.
      if (mods.secondWind > 0 && !st.secondWindUsed) {
        st.secondWindUsed = true; mate.hp = Math.max(1, Math.round(mate.maxHp * 0.4)); mate.invulnUntil = state.time + 1;
        seatEmit({ type: 'PARTNER_UP', x: mate.x, y: mate.y, reason: 'SECOND_WIND' });
        return;
      }
      mate.downs++;
      if (st.burst.phase === 'ACTIVE') endBurst(true);
      seatEmit({ type: 'PARTNER_DOWN', x: mate.x, y: mate.y });
      // Another person's partner knocked this one out: their experience, as for an entrant's partner.
      const by = seatOf(source);
      if (by && by !== seat) by.grantXp(rules.xp.RIVAL_PARTNER ?? 0);
    }
    function defeated(source) {
      const by = seatOf(source);
      // In a shared zone what this tamer carried lies on the ground for whoever takes it.
      if (!solo) {
        const coins = seat.systems.extraction.carried.coins, found = seat.systems.items.pile('found');
        for (let i = 0; i < 3 && coins > 0; i++) systems.items.drop(tamer.x + Math.cos(i * 2.1) * 16, tamer.y + Math.sin(i * 2.1) * 12, 'COINS', Math.round(coins / 3));
        let index = 0;
        for (const [itemId, count] of Object.entries(found)) for (let n = 0; n < count; n++, index++) systems.items.drop(tamer.x + Math.cos(index * 1.3) * 22, tamer.y + Math.sin(index * 1.3) * 18, 'ITEM', itemId);
      }
      seat.systems.extraction.lose();
      st.status = 'DEFEATED';
      seatEmit({ type: 'RUN_END', result: 'DEFEATED', summary: seat.systems.extraction.summary() });
      if (solo) return;
      if (by && by !== seat) { by.state.kills++; by.grantXp(rules.xp.RIVAL_PARTNER ?? 0); }
      // The others hear of it as they hear of any entrant's fall.
      emit({ type: 'RIVAL_DEFEATED', teamId: id, name, mapId: zone.mapId, at: state.time, x: tamer.x, y: tamer.y, by: source?.team ?? null, ...(by ? { byName: by.name } : {}) });
      retire();
    }
    /** The seat's bodies leave the zone: nothing hits them, nothing chases them. */
    function retire() {
      for (const list of [outsiders, tamers]) for (const body of [tamer, mate]) { const at = list.indexOf(body); if (at >= 0) list.splice(at, 1); }
      const at = seatList.indexOf(seat); if (at >= 0) seatList.splice(at, 1);
      seatsByTeam.delete(id); teams.delete(id);
      forgetBody(tamer.id, mate.id);
      for (const key of [...pairs.keys()]) if (key.split('|').includes(id)) pairs.delete(key);
      systems.teams?.forgetSeat?.(id);
      for (const mark of state.telegraphs) if (mark.team === id && !mark.resolved) { mark.resolved = true; mark.cancelled = true; }
    }

    function refreshMoves() {
      const kit = kitOf(mate), list = [...kit.moves, ...(kit.ultimate ? [kit.ultimate] : [])];
      st.moves.length = list.length;
      list.forEach((move, slot) => {
        const row = st.moves[slot] ?? (st.moves[slot] = {});
        row.slot = slot; row.id = move.id; row.cooldown = move.cooldown; row.energy = move.energy; row.ultimate = move.slot === 'ULTIMATE';
        row.readyAt = mate.readyAt[move.id] ?? 0; row.ready = alive(mate) && state.time >= row.readyAt && mate.energy >= move.energy;
      });
      st.skillReadyAt = st.moves[0]?.readyAt ?? 0;
      st.coins = seat.systems.extraction.carried.coins;
    }
    function stepBodies(dt, input) {
      // The tamer: the person's stick or keys, or the dash of a dodge.
      const push = Math.hypot(input.x, input.y);
      if (push > 0.08) { tamer.aimX = input.x / push; tamer.aimY = input.y / push; }
      if (tamer.dodge) {
        const roll = tamer.dodge, left = Math.min(dt, Math.max(0, roll.until - (state.time - dt)));
        stepTo(tamer, roll.vx * left, roll.vy * left, dt);
        if (state.time >= roll.until) tamer.dodge = null;
      } else if (push > 0.08 && !held(tamer)) {
        const scale = Math.min(1, push) / push, speed = pace(tamer) * (1 + mods.tamerSpeed);
        stepTo(tamer, input.x * scale * speed * dt, input.y * scale * speed * dt, dt);
      } else { tamer.vx = 0; tamer.vy = 0; }
      stepStatuses(tamer, dt);

      // The partner.
      if (alive(mate)) {
        if (state.time >= mate.energyAt) mate.energy = Math.min(kitBase.stats.energyMax, mate.energy + kitBase.stats.energyRegen * (1 + mods.energyRegen) * dt);
        if (st.burst.phase === 'ACTIVE' && state.time >= st.burst.until) endBurst();
        stepCaster(mate, dt);
        if (state.time >= mate.thinkAt) { mate.thinkAt = state.time + rules.partner.think; team.strategy = st.strategy; team.focusId = st.focusId;
          if (team.recallUntil && state.time >= team.recallUntil) { team.recallUntil = 0; st.recallUntil = 0; seatEmit({ type: 'RECALL_END', reason: 'TIME' }); }
          brains.partner(mate, team); }
        if (!mate.cast && !mate.dash) runIntent(mate, dt);
        else if (!mate.dash) { mate.vx = 0; mate.vy = 0; }
        stepStatuses(mate, dt);
      } else { mate.vx = 0; mate.vy = 0; }
    }
    // A body this seat's partner may be pointed at: the zone's own, an entrant's, or another person's.
    function focusable(bodyId) {
      const body = state.enemies.find(entry => entry.id === bodyId && alive(entry));
      if (body) return body;
      for (const other of seatList) if (other !== seat && active(other)) for (const entry of [other.tamer, other.mate]) if (entry.id === bodyId && alive(entry)) return entry;
      return null;
    }

    Object.assign(seat, {
      chargeBurst, grantXp, refreshStats, refreshMoves, partnerDown, defeated, retire, stepBodies,
      waiting: () => seat.systems.boons.waiting(),
      /** The seat's systems, once the zone's exist. */
      attach() {
        const sctx = Object.create(ctx);
        Object.assign(sctx, { state: st, emit: seatEmit, carry: seatCarry, mods, kitBase, player: team, seat, grantXp, chargeBurst, refreshStats,
          boonStream: id === 'P' ? 'boons' : `boons:${id}` });
        seat.systems = sctx.systems = { teams: systems.teams };
        seat.systems.boons = createWorldBoons(sctx, mods, { choice: solo ? boonChoice : 'TIMED', extra: talent });
        seat.systems.extraction = createWorldExtraction(sctx);
        seat.systems.items = systems.items.forSeat(sctx, { bring, hand, carry: seatCarry });
        seat.systems.events = systems.events.forSeat(sctx);
      },
      /** Boons carried into this zone count from the first frame. */
      settle() { refreshStats(); seat.systems.boons.resume(); }
    });
    seatList.push(seat); seatsByTeam.set(id, seat); teams.set(id, team);
    outsiders.push(tamer, mate); tamers.push(tamer);
    if (populated) { seat.attach(); seat.settle(); refreshMoves(); }

    // ---- what a person does ----------------------------------------------------------------
    const running = () => st.status === 'RUNNING' && state.status === 'RUNNING';
    return Object.freeze({
      id, state: st, kit: kitBase,
      setStrategy(strategy) { if (WORLD_STRATEGIES.includes(strategy)) { st.strategy = strategy; seatEmit({ type: 'STRATEGY', strategy }); } },
      focus(enemyId) {
        const target = enemyId ? focusable(enemyId) : null;
        st.focusId = target ? target.id : null;
        // Pointing at an enemy is a new order: a recall still running is over.
        if (target && st.recallUntil > state.time) { st.recallUntil = 0; team.recallUntil = 0; seatEmit({ type: 'RECALL_END', reason: 'FOCUS' }); }
        if (target && target.team !== 'W') startFeudWith(seat, target.team, 'CHALLENGED');
        return st.focusId;
      },
      recall() {
        if (!running() || !alive(mate)) return false;
        st.focusId = null; team.focusId = null; mate.order = null;
        st.recallUntil = team.recallUntil = state.time + rules.recall.seconds; team.recallArrived = false;
        mate.thinkAt = 0;
        seatEmit({ type: 'RECALL', until: st.recallUntil, x: tamer.x, y: tamer.y });
        return true;
      },
      dodge(x = 0, y = 0) {
        const rule = rules.tamer.dodge;
        if (!running() || !alive(tamer) || state.time < st.dodgeReadyAt || held(tamer) || tamer.dodge) return false;
        let dx = x, dy = y, far = Math.hypot(dx, dy);
        if (far < 0.08) { dx = tamer.aimX ?? tamer.facing; dy = tamer.aimY ?? 0; far = Math.hypot(dx, dy) || 1; }
        // A dash that a wall would stop at once does not start, and costs nothing.
        const reach = terrain.slide(tamer.x, tamer.y, dx / far * rule.distance, dy / far * rule.distance, tamer.radius);
        if (Math.hypot(reach.x - tamer.x, reach.y - tamer.y) < rule.distance * 0.3) { seatEmit({ type: 'DODGE_BLOCKED', x: tamer.x, y: tamer.y }); return false; }
        const speed = rule.distance / rule.seconds;
        tamer.dodge = { vx: dx / far * speed, vy: dy / far * speed, until: state.time + rule.seconds };
        st.dodgeReadyAt = state.time + rule.cooldown * (1 - mods.dodgeCooldown);
        seat.systems.extraction.interrupt();
        seatEmit({ type: 'DODGE', x: tamer.x, y: tamer.y, dx: dx / far, dy: dy / far, seconds: rule.seconds, readyAt: st.dodgeReadyAt });
        return true;
      },
      castSkill(slot = 0) {
        const row = st.moves[slot];
        if (!running() || !row || !alive(mate)) return false;
        const kit = kitOf(mate), move = [...kit.moves, ...(kit.ultimate ? [kit.ultimate] : [])][slot];
        if (state.time < (mate.readyAt[move.id] ?? 0) || mate.energy < move.energy) return false;
        mate.order = { move, at: state.time }; mate.thinkAt = 0;
        return true;
      },
      burst: () => (state.status === 'RUNNING' ? startBurst() : false),
      place(x, y) {
        const spot = terrain.nearestOpen(x, y, tamer.radius, 6) ?? { x, y };
        tamer.x = spot.x; tamer.y = spot.y; tamer.vx = tamer.vy = 0;
        const side = terrain.nearestOpen(spot.x + 16, spot.y + 10, mate.radius, 6) ?? spot;
        mate.x = side.x; mate.y = side.y; mate.vx = mate.vy = 0; mate.cast = null; mate.dash = null; mate.order = null;
        // Alone in the zone, a warp leaves the shots in the air behind; others are still in them.
        if (seatList.length === 1) while (state.bullets.length) bulletPool.push(state.bullets.pop());
        seatEmit({ type: 'WARPED', x: spot.x, y: spot.y });
      },
      useItem: itemId => seat.systems.items.use(itemId),
      activateEvent: eventId => seat.systems.events.activate(eventId),
      buy: index => seat.systems.events.buy(index),
      chooseBoon: index => seat.systems.boons.choose(index),
      throwCard: (index, x, y) => seat.systems.items.throwCard(index, x, y),
      bank: () => seat.systems.extraction.bank(),
      /** A shared trip: the person is gone for good (a line that never came back, the trip's last minute). They fall where they stand. */
      forfeit() {
        if (solo || st.status !== 'RUNNING') return false;
        defeated(null);
        return true;
      },
      leave() {
        if (!seat.systems.extraction.leave()) return false;
        // Out of a shared zone: the others hear of it as of any entrant who gets out.
        if (!solo) { emit({ type: 'RIVAL_EXTRACTED', teamId: id, name, mapId: zone.mapId, at: state.time, x: tamer.x, y: tamer.y }); retire(); }
        return true;
      },
      /** The seat's own part of what the next zone needs (a solo trip adds the zone's: createZoneBattle). */
      carryOut() {
        if (st.burst.phase === 'ACTIVE') endBurst();
        return {
          level: st.level, xp: st.xp, kills: st.kills, bossKills: st.bossKills, strategy: st.strategy,
          tamer: { share: tamer.hp / tamer.maxHp, hp: tamer.hp, maxHp: tamer.maxHp, guts: tamer.guts },
          partner: { share: mate.hp / mate.maxHp, hp: mate.hp, maxHp: mate.maxHp, energy: mate.energy, downs: mate.downs },
          burst: { gauge: st.burst.gauge },
          secondWindUsed: Boolean(st.secondWindUsed),
          ...seat.systems.items.carryOut(), ...seat.systems.extraction.carryOut(), ...seat.systems.boons.carryOut()
        };
      },
      rivals: () => systems.teams.list(id),
      summary: () => seat.systems.extraction.summary(),
      /** A shared zone: is this seat still in it (not fallen, not out, not gone to another zone)? */
      get here() { return seatsByTeam.get(id) === seat; }
    });
  }

  function stepStatuses(body, dt) {
    if (!alive(body)) return;
    if (state.time < body.burnUntil) { body.burnTick = (body.burnTick ?? 0) + dt; if (body.burnTick >= 0.5) { body.burnTick = 0; hurt(body, rules.status.burn.perSecond * 0.5 * body.guard, bodyById(body.burnBy), { crit: false, bullet: false, dot: true }); } }
    if (alive(body) && state.time < body.poisonUntil) { body.poisonTick = (body.poisonTick ?? 0) + dt; if (body.poisonTick >= 0.5) { body.poisonTick = 0; hurt(body, Math.min(40, body.maxHp * rules.status.poison.share * 0.5) * body.guard, bodyById(body.burnBy), { crit: false, dot: true }); } }
    if (body.kbx || body.kby) {
      const next = terrain.slide(body.x, body.y, body.kbx * dt, body.kby * dt, body.radius);
      body.x = next.x; body.y = next.y;
      const fade = Math.exp(-9 * dt); body.kbx *= fade; body.kby *= fade;
      if (Math.abs(body.kbx) + Math.abs(body.kby) < 4) body.kbx = body.kby = 0;
    }
  }

  const still = { x: 0, y: 0 };
  /** One frame. inputOf(seatId) -> { x, y }, each seat's stick. */
  function step(dt, inputOf = () => still) {
    if (state.status !== 'RUNNING' || !(dt > 0) || !populated) return state;
    // A choice of boons the fight waits for (boonChoice 'PAUSE', a solo trip only).
    if (solo && seatList[0]?.waiting()) return state;
    dt = Math.min(dt, 0.1);
    state.time += dt; state.zoneTime += dt;
    stepDanger();
    for (const seat of seatList.slice()) if (active(seat)) seat.stepBodies(dt, inputOf(seat.id) ?? still);

    // The zone's own bodies. Those far from every tamer sleep.
    const reach = rules.activeRadius;
    for (let i = 0; i < state.enemies.length; i++) {
      const body = state.enemies[i];
      if (body.team !== 'W' || !alive(body)) continue;
      let near = false;
      for (const watcher of tamers) if (alive(watcher) && Math.abs(watcher.x - body.x) < reach && Math.abs(watcher.y - body.y) < reach) { near = true; break; }
      // A fleeing tamer can leave the active area before the boss has walked home.
      if (!near && !(body.kind === 'BOSS' && Math.hypot(body.x - body.homeX, body.y - body.homeY) > 30)) {
        body.vx = 0; body.vy = 0; if (!body.alert) continue; body.alert = false; body.targetId = 0; continue;
      }
      if (body.kind === 'MINION') {
        if (state.time >= body.thinkAt) { body.thinkAt = state.time + rules.minion.think; thinkMinion(body); }
        actMinion(body);
        if (body.fire || body.bite) { body.vx = 0; body.vy = 0; } else runIntent(body, dt);
      } else {
        if (body.kind === 'BOSS') stepBossPhase(body);
        stepCaster(body, dt);
        if (state.time >= body.thinkAt) { body.thinkAt = state.time + (body.kind === 'BOSS' ? rules.boss.think : rules.elite.think); brains.elite(body); }
        if (!body.cast && !body.dash) runIntent(body, dt); else if (!body.dash) { body.vx = 0; body.vy = 0; }
      }
      stepStatuses(body, dt);
    }
    systems.teams.step(dt);
    stepPendingHits();
    stepMarks();
    stepBullets(dt);
    systems.items.step(dt);
    for (const seat of seatList) if (active(seat)) seat.systems.items.step(dt);
    systems.events.step();
    for (const seat of seatList.slice()) {
      if (!active(seat)) continue;
      seat.systems.events.step(); seat.systems.extraction.step(dt); seat.systems.boons.step();
    }
    stepPairs();
    stepRespawn();
    for (const seat of seatList) seat.refreshMoves();
    return state;
  }

  return Object.freeze({
    state, rules, zone,
    join, populate, step,
    /** Drain the events raised since the last call. A seat's own events carry `seat`. */
    takeEvents() { return events.splice(0, events.length); },
    /** A seat walks on to another zone: its bodies leave this one. Returns nothing; read its carryOut() first. */
    part(id) { const seat = seatsByTeam.get(id); if (seat) seat.retire(); },
    /** The seats still here, in the order they came. */
    seats: () => seatList.filter(active).map(seat => seat.id),
    /** What the zone leaves behind: its memory, the entrants' records and the trip's curses (a solo carryOut's zone part). */
    carryZone() {
      memory.chests = state.chests.filter(chest => chest.opened).map(chest => chest.index);
      return { time: state.time, memory, ...systems.teams.carryOut(), ...systems.events.carryOut() };
    },
    /** The zone is over (its last person left): nothing more happens in it. */
    close() { state.status = 'CLOSED'; },
    /** A shared trip: an entrant walks in from fromMap. False when the zone holds enough of them. */
    admit: (record, fromMap = null) => systems.teams.admit(record, fromMap),
    /** A shared trip: does this entrant have a body here? */
    holds: teamId => teams.has(teamId) && !seatsByTeam.has(teamId),
    /** How many entrants have a body here. */
    crowd: () => systems.teams.size(),
    /** Are these two sides (seat ids or entrant ids) fighting each other here? */
    atWar: (a, b) => atWar(a, b),
    diagnostics: () => ({ bodies: state.enemies.length + seatList.length * 2, wildAlive: wildAlive(), bullets: state.bullets.length, bulletsSkipped, marks: state.telegraphs.length, floods: nav.floods, packs: packs.length })
  });
}
