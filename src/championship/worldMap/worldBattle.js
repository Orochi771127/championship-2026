// World map battle: the field fight of one zone (batches 2 and 3, 2026-11-30).
//
// One tamer the player walks, one AI partner that fights with its own 3v3 kit, the
// zone's packs of minions that shoot plain bullet patterns, elites and bosses whose
// attacks are announced on the ground before they land, a danger level that rises
// with the time spent in the trip, and a trip level earned from the fight.
// Items, cards, chests and drops (worldItems.js), AI tamer teams (worldTeams.js) and
// carrying loot out (worldExtraction.js) are systems that join this fight.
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
import { createWorldTeams } from './worldTeams.js';
import { createWorldExtraction } from './worldExtraction.js';
import { createWorldBoons, emptyWorldMods, fillWorldMods, WORLD_BOON_RULES } from './worldBoons.js';
import { createWorldEvents, WORLD_EVENT_RULES } from './worldEvents.js';

const TAU = Math.PI * 2;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ELEMENT_COLOR = Object.freeze({ FIRE: 0xff7a3c, WATER: 0x4fb4ff, ICE: 0x9fe8ff, THUNDER: 0xffe14a, WIND: 0x9cf0b0, EARTH: 0xd0a060, WOOD: 0x6fdc5a, METAL: 0xc8d2e0, SUN: 0xfff0a0, MOON: 0xb48cff });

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
 */
export function createZoneBattle({ terrain, zone, entry, carry = null, partner, seed = 1, world = null, bring = null, hand = null, roster = null, boonChoice = 'TIMED', rules = WORLD_BATTLE_RULES, perks = null, entrants = null }) {
  // What the trip's boons add (worldBoons.js). The fight reads this table at a few fixed places.
  const mods = fillWorldMods(emptyWorldMods(), carry?.boons);
  // JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B, for the whole trip (every zone): the talent 疾步 makes the tamer
  // walk faster (on top of the boons), and the 超頻協議 makes every wild partner stronger in HP and attack.
  if (perks?.tamerSpeed > 0) mods.tamerSpeed += Math.min(0.15, perks.tamerSpeed);
  const overclock = perks?.enemyPercent > 0 ? 1 + Math.min(100, perks.enemyPercent) / 100 : 1;
  const random = createWorldRandom(seed);
  const nav = createWorldNav(terrain);
  const species = roster ?? worldZoneRoster(zone.mapId);
  const tier = zone.tier ?? 0;
  let nextId = 1;
  const events = [];
  const emit = event => { events.push(event); return event; };
  const alive = body => body !== null && body.hp > 0;
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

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

  const kitBase = partner.loadout ?? resolveWorldPartner(partner, { rules });
  const state = {
    mapId: zone.mapId, time: carry?.time ?? 0, zoneTime: 0, status: 'RUNNING', danger: 1, dangerProgress: 0,
    level: carry?.level ?? 1, xp: carry?.xp ?? 0, xpToNext: 0, kills: carry?.kills ?? 0, bossKills: carry?.bossKills ?? 0,
    coins: 0, strategy: carry?.strategy ?? 'BALANCED', focusId: null, skillReadyAt: 0,
    tamer: null, partner: null, enemies: [], telegraphs: [], bullets: [], chests: [], drops: [], zones: [],
    moves: [], burst: { gauge: carry?.burst?.gauge ?? 0, max: kitBase.burst?.gaugeMax ?? 100, phase: 'NONE', until: 0, available: Boolean(kitBase.burst) },
    extraction: null, rivals: [], feed: [], secondWindUsed: Boolean(carry?.secondWindUsed), recallUntil: 0, dodgeReadyAt: 0,
    // Cursed chests opened this trip (worldEvents.js): each makes every zone body tougher.
    curses: carry?.curses ?? 0, events: [], nearEvent: null, shop: null
  };
  state.xpToNext = worldXpToNext(state.level, rules);
  if (kitBase.burst) state.burst.phase = state.burst.gauge >= state.burst.max ? 'READY' : 'CHARGING';

  const levelBonus = perLevel => 1 + perLevel * (state.level - 1);
  const tamer = state.tamer = makeBody('TAMER', 'P', entry.x, entry.y, { radius: rules.tamer.radius, speed: rules.tamer.speed, baseHp: rules.tamer.hp, guts: carry?.tamer?.guts ?? 0 });
  const startSpot = terrain.nearestOpen(entry.x + 16, entry.y + 10, rules.partner.radius, 6) ?? entry;
  const mate = state.partner = makeBody('PARTNER', 'P', startSpot.x, startSpot.y, {
    speciesId: kitBase.speciesId, radius: rules.partner.radius, element: kitBase.element, energy: carry?.partner?.energy ?? kitBase.stats.energyMax,
    energyAt: 0, readyAt: {}, kit: kitBase, order: null, downs: carry?.partner?.downs ?? 0, weakUntil: 0
  });
  // The player's side as one record; AI teams (worldTeams.js) use the same shape.
  const playerTeam = { id: 'P', tamer, partner: mate, strategy: state.strategy, focusId: null, player: true, recallUntil: 0, recallArrived: false };
  const teams = new Map([['P', playerTeam]]);
  const feuds = new Set();          // AI team ids at war with the player

  // Life is always derived: base, trip level and burst form. Hit points keep their share.
  function refreshStats({ keepShare = true } = {}) {
    const tamerShare = tamer.hp / tamer.maxHp, mateShare = mate.hp / mate.maxHp;
    tamer.maxHp = Math.round(tamer.baseHp * levelBonus(rules.level.tamerPerLevel) * Math.max(0.3, 1 + mods.tamerHp));
    const bursting = state.burst.phase === 'ACTIVE';
    mate.maxHp = Math.round(kitBase.stats.maxHp * levelBonus(rules.level.partnerPerLevel) * (bursting ? kitBase.burst.hpRatio : 1) * Math.max(0.3, 1 + mods.partnerHp));
    mate.speed = kitBase.stats.speed; mate.guard = kitBase.stats.guard;
    if (keepShare) { tamer.hp = Math.max(tamer.hp > 0 ? 1 : 0, Math.round(tamer.maxHp * tamerShare)); mate.hp = mate.hp > 0 ? Math.max(1, Math.round(mate.maxHp * mateShare)) : 0; }
  }
  tamer.maxHp = tamer.hp = 1; mate.maxHp = mate.hp = 1;
  refreshStats({ keepShare: false });
  tamer.hp = carry?.tamer ? clamp(Math.round(tamer.maxHp * carry.tamer.share), 1, tamer.maxHp) : tamer.maxHp;
  mate.hp = carry?.partner ? clamp(Math.round(mate.maxHp * carry.partner.share), 0, mate.maxHp) : mate.maxHp;

  const kitOf = body => (body === mate && state.burst.phase === 'ACTIVE' ? kitBase.burst : body.kit);
  const teamOf = body => teams.get(body.team) ?? null;
  const hostile = (a, b) => a.team !== b.team && (a.team === 'W' || b.team === 'W'
    || (a.team === 'P' ? feuds.has(b.team) : b.team === 'P' ? feuds.has(a.team) : false));
  // Everybody who is not the zone's own: the bodies a wild shot can hit.
  const outsiders = [tamer, mate];
  const tamers = [tamer];
  function foesOf(body, out) {
    out.length = 0;
    if (body.team === 'W') { for (const other of outsiders) if (alive(other)) out.push(other); return out; }
    for (const other of state.enemies) if (alive(other) && hostile(body, other)) out.push(other);
    if (body.team !== 'P' && feuds.has(body.team)) { if (alive(tamer)) out.push(tamer); if (alive(mate)) out.push(mate); }
    return out;
  }
  const bodyById = id => (id === tamer.id ? tamer : id === mate.id ? mate : state.enemies.find(body => body.id === id) ?? null);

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
  function chargeBurst(points) {
    const burst = state.burst;
    if (burst.phase !== 'CHARGING' || !(points > 0)) return;
    burst.gauge = Math.min(burst.max, burst.gauge + points);
    if (burst.gauge >= burst.max) { burst.phase = 'READY'; emit({ type: 'BURST_READY' }); }
  }
  /**
   * raw: damage before the target's guard. opts: element (attacker's), moveId, heavy,
   * crit (may it crit), bullet (a minion shot), fromX/fromY and knock for knockback.
   */
  function hurt(target, raw, source = null, opts = {}) {
    if (!alive(target) || state.status !== 'RUNNING' || !(raw > 0)) return 0;
    if (opts.bullet && state.time < target.invulnUntil) return 0;
    // Mid-dodge nothing lands on the tamer.
    if (target === tamer && tamer.dodge && state.time < tamer.dodge.until) { if (!opts.silent) emit({ type: 'DODGED', x: tamer.x, y: tamer.y, bullet: Boolean(opts.bullet) }); return 0; }
    let amount = raw / target.guard, weak = 0, crit = false;
    if (opts.element && target.element) {
      const percent = elementMultiplierPercent(opts.element, target.element);
      weak = percent > 100 ? 1 : percent < 100 ? -1 : 0; amount *= percent / 100;
    }
    if (state.time < target.markUntil) amount *= 1.15;
    // A body standing open after its own attack takes more: the reward for having dodged it.
    if (target.cast && state.time >= target.cast.spentFrom) amount *= rules.spentBonus;
    if (state.time < target.coverUntil) amount *= 1 - target.cover;
    if (opts.bullet && target.team === 'P') amount *= 1 - mods.bulletWard;
    // A tamer standing by its partner is sheltered (a boon).
    if (target === tamer && mods.guardAura > 0 && alive(mate) && gap(tamer, mate) <= WORLD_BOON_RULES.guardRange) amount *= 1 - mods.guardAura;
    if (!opts.bullet) {
      amount *= 1 + (random.next() * 2 - 1) * rules.damage.variance;
      if ((opts.crit ?? (source ? source.team !== 'W' : false)) && random.chance(rules.damage.critChance + (source && state.time < source.mightUntil ? source.critBonus ?? 0 : 0))) { crit = true; amount *= rules.damage.critMultiplier; }
    }
    let dealt = Math.max(1, Math.round(amount));
    if (state.time < target.shieldUntil && target.shield > 0) {
      const soaked = Math.min(target.shield, dealt); target.shield -= soaked; dealt -= soaked;
      if (dealt <= 0) { emit({ type: 'BLOCK', targetId: target.id, x: target.x, y: target.y, amount: soaked }); return 0; }
    }
    if (target === tamer && dealt >= target.hp && tamer.guts > 0) { tamer.guts--; dealt = target.hp - 1; emit({ type: 'GUTS', x: tamer.x, y: tamer.y }); if (dealt <= 0) return 0; }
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
    // A player's blow on an AI team starts a feud with it; theirs on the player is their choice (worldTeams).
    if (source?.team === 'P' && target.team !== 'W' && target.team !== 'P' && !feuds.has(target.team)) systems.teams.startFeud(target.team, 'ATTACKED');
    if (source === mate) chargeBurst(dealt * rules.burst.perDealt);
    if (target === mate) chargeBurst(dealt * rules.burst.perTaken);
    if (target === tamer) chargeBurst(dealt * rules.burst.perTamerTaken);
    if (target === tamer || target === mate) systems.extraction.interrupt();
    if (target.hp <= 0) down(target, source);
    return dealt;
  }
  function grantXp(amount) {
    if (!(amount > 0) || state.level >= rules.level.max) return;
    state.xp += amount;
    while (state.level < rules.level.max && state.xp >= state.xpToNext) {
      state.xp -= state.xpToNext; state.level++; state.xpToNext = worldXpToNext(state.level, rules);
      refreshStats();
      heal(tamer, tamer.maxHp * rules.level.healShare, 'LEVEL'); heal(mate, mate.maxHp * rules.level.healShare, 'LEVEL');
      emit({ type: 'LEVEL_UP', level: state.level, x: tamer.x, y: tamer.y });
      systems.boons.earn('LEVEL');
    }
  }
  function down(target, source) {
    emit({ type: 'DOWN', targetId: target.id, kind: target.kind, x: target.x, y: target.y, speciesId: target.speciesId });
    target.cast = null; target.dash = null; target.vx = target.vy = 0;
    cancelMarks(target.id);
    if (state.focusId === target.id) { state.focusId = null; playerTeam.focusId = null; }
    if (target === tamer) { systems.extraction.lose(); state.status = 'DEFEATED'; emit({ type: 'RUN_END', result: 'DEFEATED', summary: systems.extraction.summary() }); return; }
    if (target === mate) {
      // A second wind (a boon): once a trip the partner gets straight back up.
      if (mods.secondWind > 0 && !state.secondWindUsed) {
        state.secondWindUsed = true; mate.hp = Math.max(1, Math.round(mate.maxHp * 0.4)); mate.invulnUntil = state.time + 1;
        emit({ type: 'PARTNER_UP', x: mate.x, y: mate.y, reason: 'SECOND_WIND' });
        return;
      }
      mate.downs++;
      if (state.burst.phase === 'ACTIVE') endBurst(true);
      emit({ type: 'PARTNER_DOWN', x: mate.x, y: mate.y });
      return;
    }
    if (target.team !== 'W') { systems.teams.onDown(target, source); return; }
    const byPlayer = source?.team === 'P';
    if (byPlayer) {
      state.kills++; if (target.kind === 'BOSS') state.bossKills++;
      // The prize for the elite or the boss is offered before the level its experience brings.
      if (target.kind === 'ELITE' || target.kind === 'BOSS') systems.boons.earn(target.kind);
      grantXp(rules.xp[target.kind] ?? 0);
      if (mods.killHeal > 0) heal(mate, mate.maxHp * mods.killHeal, 'BOON');
      if (mods.killHealTamer > 0) heal(tamer, tamer.maxHp * mods.killHealTamer, 'BOON');
    }
    systems.items.dropFrom(target, byPlayer ? 'P' : source?.team ?? null);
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
      // Was the tamer standing in it during its last half second? Then walking out is a near miss.
      if (!mark.resolved && mark.team === 'W' && !mark.grazed && state.time >= mark.hitsAt - 0.5 && alive(tamer) && insideWorldMark(mark, tamer)) mark.grazed = true;
      if (mark.resolved || state.time < mark.hitsAt) continue;
      mark.resolved = true;
      const source = bodyById(mark.sourceId);
      // Out of it at the last moment, or dodging straight through it: both are a near miss.
      const through = Boolean(tamer.dodge) && insideWorldMark(mark, tamer);
      if (alive(tamer) && ((mark.grazed && !insideWorldMark(mark, tamer)) || (mark.team === 'W' && through))) {
        emit({ type: 'NEAR_MISS', x: tamer.x, y: tamer.y, weight: mark.weight, boon: mods.nearMissEnergy > 0, through });
        // With the boon it also fires the partner up: energy now, and its next move hits harder.
        if (mods.nearMissEnergy > 0 && alive(mate)) { mate.energy = Math.min(kitBase.stats.energyMax, mate.energy + mods.nearMissEnergy); mate.focusBonus = Math.max(mate.focusBonus, 0.25); }
      }
      emit({ type: 'TELEGRAPH_HIT', mark, weight: mark.weight, moveId: mark.moveId, friendly: mark.friendly });
      const victims = mark.team === 'W' ? outsiders : foesOf(source ?? mate, scratch);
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

  // ---- partner moves (the player's partner and AI teams' partners) --------------------
  const moveDamage = (body, move) => {
    const kit = kitOf(body), own = body === mate;
    let scale = (move.melee ? body.statMelee ?? kitBase.stats.melee : body.statRanged ?? kitBase.stats.ranged);
    if (own) {
      scale = (move.melee ? kitBase.stats.melee : kitBase.stats.ranged) * levelBonus(rules.level.partnerPerLevel) * (1 + mods.partnerDamage);
      if (move.slot === 'ULTIMATE') scale *= 1 + mods.ultimateDamage;
      if (state.burst.phase === 'ACTIVE') scale *= kit.multiplier;
      if (state.time < mate.weakUntil) scale *= kitBase.burst?.weakMultiplier ?? 1;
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
    const angle = Math.atan2(target.y - body.y, target.x - body.x), haste = state.time < body.hasteUntil ? body.haste : 1;
    body.readyAt[move.id] = state.time + move.cooldown / haste * (body !== mate ? 1 : move.slot === 'BASIC' ? 1 - mods.basicHaste : 1 - mods.cooldown);
    body.energy -= move.energy; body.energyAt = state.time + rules.partner.energyDelay;
    if (move.slot === 'BASIC') body.energy = Math.min(kitOf(body).stats?.energyMax ?? kitBase.stats.energyMax, body.energy + rules.partner.basicEnergy);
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
        team: body.team, sourceId: body.id, damage, element, status: move.status, moveId: move.id, weight: move.heavy ? 3 : 2, friendly: body.team === 'P' });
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
    const beats = spec.beats.map(beat => {
      const hitsAt = now + beat.at * pace;
      return { spec: beat, hitsAt, showAt: hitsAt - Math.min(beat.at, beat.lead ?? beat.at) * pace, lockAt: beat.lock === undefined ? -Infinity : hitsAt - beat.lock * pace, mark: null, done: false, leapt: false };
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
  const memory = carry?.zones?.[zone.mapId] ?? { bossDead: false, chests: [], cleared: {}, extractionUsed: 0 };
  const packs = [];
  const zoneSpecies = {
    minions: random.shuffle(species.minions).slice(0, 3),
    elites: random.shuffle(species.elites).slice(0, 2),
    boss: species.bosses.length ? random.pick(species.bosses) : null
  };
  const patternsHere = rules.patternsByTier[Math.min(rules.patternsByTier.length - 1, Math.floor(tier / 2))];
  const wildAlive = () => state.enemies.reduce((count, body) => count + (body.team === 'W' && alive(body) ? 1 : 0), 0);
  function spawnWild(kind, speciesId, x, y, packIndex, slot) {
    const base = kind === 'BOSS' ? rules.boss : kind === 'ELITE' ? rules.elite : rules.minion, scale = worldEnemyScale(tier, state.danger, rules);
    const spot = terrain.nearestOpen(x, y, base.radius, 8) ?? { x, y };
    const element = worldSpeciesElement(speciesId);
    const body = makeBody(kind, 'W', spot.x, spot.y, {
      speciesId, radius: base.radius, speed: base.speed, guard: base.guard, element, attackScale: scale.attack * overclock,
      pack: packIndex, slot, homeX: spot.x, homeY: spot.y, wander: random.next() * TAU, sleep: true,
      bulletColor: ELEMENT_COLOR[element] ?? 0xff5a4a, attackAt: {}, nextAttackAt: 0, lastAttack: null, phase: 0, combo: 0
    });
    body.maxHp = body.hp = Math.round(base.hp * scale.hp * overclock * (1 + mods.enemyHp) * (1 + WORLD_EVENT_RULES.cursed.enemyHpPerCurse * state.curses));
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
  zone.spawns.packs.forEach((spot, index) => {
    const pack = { x: spot.x, y: spot.y, size: spot.size, elite: Boolean(spot.elite), clearedAt: memory.cleared[index] ?? null, live: false };
    packs.push(pack);
    // A pack the player cleared stays cleared until its respawn time has passed.
    if (pack.clearedAt === null || state.time - pack.clearedAt >= respawnSeconds()) spawnPack(pack, index);
  });
  function respawnSeconds() { return Math.max(rules.respawn.least, rules.respawn.base - rules.respawn.perDanger * (state.danger - 1)); }
  let boss = null;
  if (zone.spawns.boss && zoneSpecies.boss && !memory.bossDead) {
    const index = packs.length;
    packs.push({ x: zone.spawns.boss.x, y: zone.spawns.boss.y, size: 0, elite: false, clearedAt: null, live: true, boss: true });
    boss = spawnWild('BOSS', zoneSpecies.boss, zone.spawns.boss.x, zone.spawns.boss.y, index, 0);
    const guards = random.int(rules.boss.escort[0], rules.boss.escort[1]), guardSpecies = random.pick(zoneSpecies.minions);
    for (let i = 0; i < guards; i++) {
      const angle = i / guards * TAU;
      spawnWild('MINION', guardSpecies, boss.x + Math.cos(angle) * 54, boss.y + Math.sin(angle) * 44, index, i + 1);
    }
  }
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
    // A hunter goes round the partner for the tamer once its pack is in the fight.
    if (body.hunter && prey && alive(tamer) && gap(tamer, body) < rule.aggro * 1.7) { prey = tamer; best = gap(tamer, body); }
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
    emit({ type: 'DANGER_UP', level, extraction: systems.extraction.hint() });
    // An ambush walks in from out of sight.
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

  // ---- burst evolution (press only, as in the 3v3) ---------------------------------------
  function startBurst() {
    const burst = state.burst;
    if (state.status !== 'RUNNING' || burst.phase !== 'READY' || !alive(mate) || !kitBase.burst) return false;
    burst.phase = 'ACTIVE'; burst.until = state.time + kitBase.burst.seconds; burst.gauge = 0;
    mate.speciesId = kitBase.burst.speciesId; mate.element = kitBase.burst.element ?? mate.element; mate.cast = null; mate.readyAt = {};
    refreshStats();
    heal(mate, mate.maxHp * rules.burst.healShare, 'BURST');
    mate.energy = kitBase.stats.energyMax;
    emit({ type: 'BURST_START', targetId: mate.id, speciesId: mate.speciesId, from: kitBase.speciesId, tier: kitBase.burst.tier, seconds: kitBase.burst.seconds, x: mate.x, y: mate.y });
    return true;
  }
  function endBurst(fallen = false) {
    const burst = state.burst;
    if (burst.phase !== 'ACTIVE') return;
    burst.phase = 'CHARGING'; burst.until = 0;
    mate.speciesId = kitBase.speciesId; mate.element = kitBase.element; mate.cast = null; mate.readyAt = {};
    mate.weakUntil = state.time + kitBase.burst.weakSeconds;
    refreshStats();
    emit({ type: 'BURST_END', targetId: mate.id, speciesId: mate.speciesId, fallen, x: mate.x, y: mate.y });
  }

  // ---- systems that join the fight ---------------------------------------------------------
  const ctx = {
    rules, state, random, terrain, nav, zone, tier, world, carry, memory, emit, alive, gap, hostile, foesOf, bodyById, teamOf, kitOf, teams, feuds,
    outsiders, tamers, makeBody, mods, spawnPack, wildAlive, setIntent, runIntent, stepTo, pace, held, hurt, heal, addStatus, addMark, grantXp, chargeBurst, wake,
    moveReady, startMove, moveDamage, attackReady, startAttack, stepCaster, insideMark: insideWorldMark, refreshStats, packs, zoneSpecies,
    player: playerTeam, kitBase, nextId: () => nextId++,
    // WORLD_SIXTEEN_20261218: the trip's other entrants (worldEntrants.js), rolled before the first zone so the way in can show them.
    entrants
  };
  const systems = {};
  systems.boons = createWorldBoons(ctx, mods, { choice: boonChoice });
  systems.extraction = createWorldExtraction(ctx);
  systems.items = createWorldItems(ctx, { bring, hand });
  systems.teams = createWorldTeams(ctx);
  systems.events = createWorldEvents(ctx);
  ctx.systems = systems;
  const brains = createWorldBrains(ctx);
  ctx.brains = brains;
  systems.teams.enter();
  // Boons carried into this zone count from the first frame.
  refreshStats();
  systems.boons.resume();

  function refreshMoves() {
    const kit = kitOf(mate), list = [...kit.moves, ...(kit.ultimate ? [kit.ultimate] : [])];
    state.moves.length = list.length;
    list.forEach((move, slot) => {
      const row = state.moves[slot] ?? (state.moves[slot] = {});
      row.slot = slot; row.id = move.id; row.cooldown = move.cooldown; row.energy = move.energy; row.ultimate = move.slot === 'ULTIMATE';
      row.readyAt = mate.readyAt[move.id] ?? 0; row.ready = alive(mate) && state.time >= row.readyAt && mate.energy >= move.energy;
    });
    state.skillReadyAt = state.moves[0]?.readyAt ?? 0;
    state.coins = systems.extraction.carried.coins;
  }
  stepDanger();
  refreshMoves();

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

  function step(dt, input = { x: 0, y: 0 }) {
    if (state.status !== 'RUNNING' || !(dt > 0)) return state;
    // A choice of boons the fight waits for (boonChoice 'PAUSE').
    if (systems.boons.waiting()) return state;
    dt = Math.min(dt, 0.1);
    state.time += dt; state.zoneTime += dt;
    stepDanger();

    // The tamer: the player's stick or keys, or the dash of a dodge.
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
      if (state.burst.phase === 'ACTIVE' && state.time >= state.burst.until) endBurst();
      stepCaster(mate, dt);
      if (state.time >= mate.thinkAt) { mate.thinkAt = state.time + rules.partner.think; playerTeam.strategy = state.strategy; playerTeam.focusId = state.focusId;
        if (playerTeam.recallUntil && state.time >= playerTeam.recallUntil) { playerTeam.recallUntil = 0; state.recallUntil = 0; emit({ type: 'RECALL_END', reason: 'TIME' }); }
        brains.partner(mate, playerTeam); }
      if (!mate.cast && !mate.dash) runIntent(mate, dt);
      else if (!mate.dash) { mate.vx = 0; mate.vy = 0; }
      stepStatuses(mate, dt);
    } else { mate.vx = 0; mate.vy = 0; }

    // The zone's own bodies. Those far from every tamer sleep.
    const reach = rules.activeRadius;
    for (let i = 0; i < state.enemies.length; i++) {
      const body = state.enemies[i];
      if (body.team !== 'W' || !alive(body)) continue;
      let near = false;
      for (const watcher of tamers) if (alive(watcher) && Math.abs(watcher.x - body.x) < reach && Math.abs(watcher.y - body.y) < reach) { near = true; break; }
      if (!near) { body.vx = 0; body.vy = 0; if (!body.alert) continue; body.alert = false; body.targetId = 0; continue; }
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
    systems.events.step();
    systems.extraction.step(dt);
    systems.boons.step();
    stepRespawn();
    refreshMoves();
    return state;
  }

  return Object.freeze({
    state, rules, kit: kitBase,
    step,
    /** Drain the events raised since the last call. */
    takeEvents() { return events.splice(0, events.length); },
    setStrategy(strategy) { if (WORLD_STRATEGIES.includes(strategy)) { state.strategy = strategy; emit({ type: 'STRATEGY', strategy }); } },
    /** Order the partner onto one enemy; null clears the order. Pointing at an AI team's body starts a fight with it. */
    focus(enemyId) {
      const target = enemyId ? state.enemies.find(body => body.id === enemyId && alive(body)) : null;
      state.focusId = target ? target.id : null;
      // Pointing at an enemy is a new order: a recall still running is over.
      if (target && state.recallUntil > state.time) { state.recallUntil = 0; playerTeam.recallUntil = 0; emit({ type: 'RECALL_END', reason: 'FOCUS' }); }
      if (target && target.team !== 'W' && !feuds.has(target.team)) systems.teams.startFeud(target.team, 'CHALLENGED');
      return state.focusId;
    },
    /**
     * Recall: the partner gives up what it chases, runs back to the tamer and deals with whoever is near them.
     * It does not teleport and nothing is shielded. Lasts rules.recall.seconds; pressing again starts it anew.
     */
    recall() {
      if (state.status !== 'RUNNING' || !alive(mate)) return false;
      state.focusId = null; playerTeam.focusId = null; mate.order = null;
      state.recallUntil = playerTeam.recallUntil = state.time + rules.recall.seconds; playerTeam.recallArrived = false;
      mate.thinkAt = 0;
      emit({ type: 'RECALL', until: state.recallUntil, x: tamer.x, y: tamer.y });
      return true;
    },
    /**
     * Dodge: the tamer dashes a short way along (x, y), or the way it last walked. On a cooldown
     * (state.dodgeReadyAt). Returns false while it cools down or the tamer is held.
     */
    dodge(x = 0, y = 0) {
      const rule = rules.tamer.dodge;
      if (state.status !== 'RUNNING' || !alive(tamer) || state.time < state.dodgeReadyAt || held(tamer) || tamer.dodge) return false;
      let dx = x, dy = y, far = Math.hypot(dx, dy);
      if (far < 0.08) { dx = tamer.aimX ?? tamer.facing; dy = tamer.aimY ?? 0; far = Math.hypot(dx, dy) || 1; }
      // A dash that a wall would stop at once does not start, and costs nothing.
      const reach = terrain.slide(tamer.x, tamer.y, dx / far * rule.distance, dy / far * rule.distance, tamer.radius);
      if (Math.hypot(reach.x - tamer.x, reach.y - tamer.y) < rule.distance * 0.3) { emit({ type: 'DODGE_BLOCKED', x: tamer.x, y: tamer.y }); return false; }
      const speed = rule.distance / rule.seconds;
      tamer.dodge = { vx: dx / far * speed, vy: dy / far * speed, until: state.time + rule.seconds };
      state.dodgeReadyAt = state.time + rule.cooldown * (1 - mods.dodgeCooldown);
      systems.extraction.interrupt();
      emit({ type: 'DODGE', x: tamer.x, y: tamer.y, dx: dx / far, dy: dy / far, seconds: rule.seconds, readyAt: state.dodgeReadyAt });
      return true;
    },
    /** A move button: slot 0..2 are the kit's moves, the last slot the ultimate. The partner uses it at once if it can. */
    castSkill(slot = 0) {
      const row = state.moves[slot];
      if (state.status !== 'RUNNING' || !row || !alive(mate)) return false;
      const kit = kitOf(mate), move = [...kit.moves, ...(kit.ultimate ? [kit.ultimate] : [])][slot];
      if (state.time < (mate.readyAt[move.id] ?? 0) || mate.energy < move.energy) return false;
      mate.order = { move, at: state.time }; mate.thinkAt = 0;
      return true;
    },
    burst: startBurst,
    /** A warp: the tamer and the partner arrive together at (x, y); shots in the air are gone. */
    place(x, y) {
      const spot = terrain.nearestOpen(x, y, tamer.radius, 6) ?? { x, y };
      tamer.x = spot.x; tamer.y = spot.y; tamer.vx = tamer.vy = 0;
      const side = terrain.nearestOpen(spot.x + 16, spot.y + 10, mate.radius, 6) ?? spot;
      mate.x = side.x; mate.y = side.y; mate.vx = mate.vy = 0; mate.cast = null; mate.dash = null; mate.order = null;
      while (state.bullets.length) bulletPool.push(state.bullets.pop());
      emit({ type: 'WARPED', x: spot.x, y: spot.y });
    },
    useItem: id => systems.items.use(id),
    /** Start the event the tamer stands at: state.nearEvent (spring, shrine, cursed chest, trial). */
    activateEvent: id => systems.events.activate(id),
    /** Buy ware `index` of the merchant's stall the tamer stands at (state.shop), with carried coins. */
    buy: index => systems.events.buy(index),
    /** Take one of the boons on offer (state.offer.options), by its index. */
    chooseBoon: index => systems.boons.choose(index),
    throwCard: (index, x, y) => systems.items.throwCard(index, x, y),
    bank: () => systems.extraction.bank(),
    leave: () => systems.extraction.leave(),
    /** What the next zone's battle needs: pass it as `carry`. */
    carryOut() {
      if (state.burst.phase === 'ACTIVE') endBurst();
      memory.chests = state.chests.filter(chest => chest.opened).map(chest => chest.index);
      return {
        time: state.time, level: state.level, xp: state.xp, kills: state.kills, bossKills: state.bossKills, strategy: state.strategy,
        tamer: { share: tamer.hp / tamer.maxHp, hp: tamer.hp, maxHp: tamer.maxHp, guts: tamer.guts },
        partner: { share: mate.hp / mate.maxHp, hp: mate.hp, maxHp: mate.maxHp, energy: mate.energy, downs: mate.downs },
        burst: { gauge: state.burst.gauge },
        zones: { ...(carry?.zones ?? {}), [zone.mapId]: memory },
        secondWindUsed: Boolean(state.secondWindUsed),
        ...systems.items.carryOut(), ...systems.extraction.carryOut(), ...systems.teams.carryOut(), ...systems.boons.carryOut(), ...systems.events.carryOut()
      };
    },
    /** The other entrants with a body in this zone: [{ id, name, look, plan, hostile, tamerId, partnerId, level }]. */
    rivals: () => systems.teams.list(),
    /** The trip's result so far (banked and carried loot, level, kills, time). */
    summary: () => systems.extraction.summary(),
    diagnostics: () => ({ bodies: state.enemies.length + 2, wildAlive: wildAlive(), bullets: state.bullets.length, bulletsSkipped, marks: state.telegraphs.length, floods: nav.floods, packs: packs.length })
  });
}
