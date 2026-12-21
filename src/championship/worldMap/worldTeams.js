// World map: AI tamer teams (batch 3, 2026-11-30).
//
// Other tamers are on the same trip, each with one partner. They hunt packs, head for a
// boss, pick up what lies on the ground, and leave through an extraction point. Meeting
// the player, a team weighs its strength against the player's and what the player is
// carrying, and either minds its own business or starts a fight. A boss's area attacks
// and the minions' shots hit them as they hit the player. A team whose tamer falls
// drops what it carried.
//
// A team's partner runs the same tree as the player's partner (worldBattleAi.js); the
// tamer has its own small tree here. Between zones a team is only a record that moves
// along the trip's map on a timer; it is a body only in the zone the player is in.
//
// WORLD_SIXTEEN_20261218 (Owner): a trip is 16 entrants, the player and 15 others. Each of the
// others is an entrant of worldEntrants.js (a name as a player types it, a walker, a seat) and
// starts in a zone of its own. Seats no person takes are played here; the record's `ai` flag
// says so and nothing drawn reads it. Away from the player the trip goes on: two entrants
// in one zone may fight, the wild takes some, and the HUD counts who is left.
//
// WORLD_ONLINE_20261218: a zone may hold several people (seats). A team at war fights one seat
// (`team.foe`); a shared trip hands over its records and moves the entrants that have no body itself.

import { action, BT_FAILURE, BT_SUCCESS, combine, condition, curves, selector, sequence } from './worldBehavior.js';
import { resolveWorldPartner, worldDefaultBurst } from './worldBattleMoves.js';
import { worldZoneRoster } from './worldBattleRoster.js';
import { WORLD_TILE, WORLD_ZONE_SIZE } from './worldZoneTerrain.js';
import { rollWorldEntrants } from './worldEntrants.js';

export const WORLD_TEAM_RULES = Object.freeze({
  count: 15,                // other entrants on a trip: 16 with the player
  hereMax: 2,               // entrants with a body in the player's zone at once
  tamer: Object.freeze({ hp: 190, speed: 112, radius: 5, think: 0.35, thinkSpread: [0.8, 1.3] }),
  // Away from the player, each time an entrant moves on: a fight with another entrant in its zone, or a fall to the wild.
  away: Object.freeze({ calm: 90, duel: 0.12, wild: 0.02 }),
  power: Object.freeze({ base: 0.9, perLevel: 0.05 }),
  levelEvery: 150,          // trip seconds for a team's level to rise by one
  travel: [75, 125],        // seconds a team spends in a zone before moving on
  bossWait: 200,
  heals: 2, healAt: 0.4, healShare: 0.45,
  fleeAt: 0.3,
  sight: 250,               // how far a team notices the player
  feud: Object.freeze({ decideEvery: 1.6, threshold: 0.6, calmRange: 520, calmSeconds: 8 }),
  standOff: [86, 140],      // distance a tamer keeps from what its partner fights
  loot: Object.freeze({ coinsPerLevel: 45, item: 'supply:vigor' })
});

const scores = [0, 0, 0, 0];
const exitDoor = exit => {
  const mid = ((exit.from + exit.to) / 2 + 0.5) * WORLD_TILE, inset = 1.2 * WORLD_TILE;
  return exit.side === 'N' ? { x: mid, y: inset } : exit.side === 'S' ? { x: mid, y: WORLD_ZONE_SIZE - inset } : exit.side === 'W' ? { x: inset, y: mid } : { x: WORLD_ZONE_SIZE - inset, y: mid };
};

/** The teams of a new trip. world: buildTripWorld() or null (then none travel). */
export function rollWorldTeams(world, random, rules = WORLD_TEAM_RULES, entrants = null) {
  if (!world) return [];
  const zones = world.zones.filter(zone => zone.stepsFromStart >= 1);
  const seats = entrants ?? rollWorldEntrants(random.fork('entrants'), { count: rules.count });
  // A zone each while there are zones (16 zones, 16 entrants): nobody starts beside the player or beside another.
  const homes = random.shuffle(zones), teams = [];
  for (let i = 0; i < rules.count && i < seats.length && homes.length; i++) {
    const home = homes[i % homes.length], seat = seats[i];
    const roster = worldZoneRoster(home.mapId), speciesId = random.pick(random.chance(0.4) ? roster.elites : roster.minions);
    teams.push({
      id: `R${i + 1}`, seat: seat.seat, name: seat.name, look: seat.look, ai: seat.ai !== false,
      speciesId, level: 1 + random.int(0, 2), mapId: home.mapId, status: 'ACTIVE',
      goal: random.weighted([[5, 'FARM'], [3, 'BOSS'], [1, 'EXTRACT']]), coins: random.int(20, 90), heals: rules.heals,
      tamerShare: 1, partnerShare: 1, bold: random.range(0.25, 1), nextTravelAt: random.range(rules.travel[0], rules.travel[1]), arrivedAt: 0
    });
  }
  return teams;
}

/**
 * How entrants with no body move along the trip's map (WORLD_ONLINE_20261218: shared by one person's zone fight and a
 * trip server). world: buildTripWorld() or null. random: the stream the moves draw from. records: the trip's entrant
 * records. news(type, record, extra): tells of a fall or a way out. hasBody(id): is that entrant on the ground somewhere.
 */
export function createWorldTravel({ world, random, records, news, hasBody, rules = WORLD_TEAM_RULES }) {
  const byMap = world ? new Map(world.zones.map(entry => [entry.mapId, entry])) : null;
  function nextZoneToward(fromMap, wants) {
    if (!byMap) return null;
    const seen = new Map([[fromMap, null]]), queue = [fromMap];
    for (let head = 0; head < queue.length; head++) {
      const at = byMap.get(queue[head]);
      if (at.mapId !== fromMap && wants(at)) { let step = at.mapId; while (seen.get(step) !== fromMap) step = seen.get(step); return step; }
      for (const exit of at.exits) if (!seen.has(exit.toMap)) { seen.set(exit.toMap, at.mapId); queue.push(exit.toMap); }
    }
    return null;
  }
  const goalZone = record => (record.goal === 'BOSS' ? at => Boolean(at.spawns?.boss) : record.goal === 'EXTRACT' ? at => Boolean(at.spawns?.extraction) : () => true);
  function travelTarget(record) {
    const at = byMap?.get(record.mapId);
    if (!at) return null;
    if (record.goal === 'FARM') { const exit = at.exits.length ? at.exits[Math.floor(random.next() * at.exits.length)] : null; return exit?.toMap ?? null; }
    if (goalZone(record)(at)) return null;
    return nextZoneToward(record.mapId, goalZone(record));
  }
  // Away from people the trip goes on. Never in a zone a person is in: what happens there is seen.
  function awayRisk(record, now, watched) {
    if (watched(record.mapId) || now < rules.away.calm) return false;
    const other = records.find(entry => entry !== record && entry.status === 'ACTIVE' && entry.mapId === record.mapId && !hasBody(entry.id));
    if (other && random.chance(rules.away.duel * (0.5 + Math.max(record.bold, other.bold)))) {
      const mine = record.level + record.bold + random.next() * 2, theirs = other.level + other.bold + random.next() * 2;
      const winner = mine >= theirs ? record : other, loser = winner === record ? other : record;
      winner.coins += loser.coins; loser.coins = 0; loser.status = 'OUT';
      news('RIVAL_DEFEATED', loser, { away: true, by: winner.id, byName: winner.name });
      return loser === record;
    }
    if (random.chance(rules.away.wild)) { record.coins = 0; record.status = 'OUT'; news('RIVAL_DEFEATED', record, { away: true, by: null }); return true; }
    return false;
  }
  /**
   * An entrant with no body lives on a timer. now: the trip clock. watched(mapId): is a person in that zone.
   * full(mapId): does that zone hold enough entrants on the ground. arrive(record, fromMap): it walks into a watched zone.
   */
  function advance(record, now, { watched, full, arrive }) {
    record.level = Math.max(record.level, 1 + Math.floor(now / rules.levelEvery));
    while (record.status === 'ACTIVE' && now >= record.nextTravelAt) {
      const at = byMap?.get(record.mapId);
      if (!at) return;
      if (awayRisk(record, now, watched)) return;
      if (record.goal === 'EXTRACT' && at.spawns?.extraction) { record.status = 'EXTRACTED'; news('RIVAL_EXTRACTED', record, { away: true }); return; }
      if (record.goal === 'BOSS' && at.spawns?.boss && now - record.arrivedAt < rules.bossWait) { record.nextTravelAt += 30; continue; }
      if (record.goal === 'BOSS' && at.spawns?.boss) record.goal = 'EXTRACT';
      else if (record.goal === 'FARM' && record.coins > 260) record.goal = random.chance(0.5) ? 'EXTRACT' : 'BOSS';
      const to = travelTarget(record);
      record.nextTravelAt += random.range(rules.travel[0], rules.travel[1]);
      if (!to) continue;
      if (watched(to) && full(to)) continue;
      record.coins += random.int(25, 60); record.arrivedAt = now;
      const from = record.mapId; record.mapId = to;
      if (watched(to)) { arrive(record, from); return; }
    }
  }
  return Object.freeze({ byMap, travelTarget, advance });
}

export function createWorldTeams(ctx, rules = WORLD_TEAM_RULES) {
  const { state, zone, world, carry, random, terrain, emit, alive, gap, hurt, heal, makeBody, setIntent, runIntent, stepCaster, foesOf, teams, feuds, outsiders, tamers } = ctx;
  const battleRules = ctx.rules;
  // WORLD_ONLINE_20261218: a shared trip hands over its own records (the trip moves entrants between zones);
  // one person's trip carries copies from zone to zone.
  const shared = Array.isArray(ctx.sharedRivals), tripTeams = ctx.tripTeams ?? null;
  const records = shared ? ctx.sharedRivals : carry?.rivals ? carry.rivals.map(record => ({ ...record })) : rollWorldTeams(world, random.fork('teams'), rules, ctx.entrants ?? null);
  const here = [];          // team objects in this zone
  state.rivals = records;
  function news(type, record, extra = {}) {
    const entry = { type, teamId: record.id, name: record.name, mapId: record.mapId, at: state.time, ...extra };
    state.feed.push(entry); if (state.feed.length > 12) state.feed.shift();
    emit(entry);
  }
  const travel = createWorldTravel({ world, random, records, news, hasBody: id => teams.has(id), rules });
  const { byMap, travelTarget } = travel;
  // One person's zone: the only zone anybody watches.
  const watchHere = { watched: mapId => mapId === zone.mapId, full: () => here.length >= rules.hereMax, arrive: (record, from) => arrive(record, from) };
  const advanceAway = record => travel.advance(record, state.time, watchHere);

  // ---- bodies in this zone ---------------------------------------------------------------
  function arrive(record, fromMap = null) {
    const power = rules.power.base + rules.power.perLevel * record.level;
    const kit = resolveWorldPartner({ speciesId: record.speciesId, power, burst: worldDefaultBurst(record.speciesId) }, { rules: battleRules });
    const door = fromMap ? zone.exits.find(exit => exit.toMap === fromMap) : null;
    let spot = door ? exitDoor(door) : null;
    if (!spot) {
      // Already here when a person walks in: at a pack's place, far from every person's way in.
      const people = ctx.seats().map(seat => seat.tamer);
      const places = ctx.packs.filter(pack => !pack.boss && people.every(tamer => Math.hypot(pack.x - tamer.x, pack.y - tamer.y) > 480));
      const place = places.length ? places[Math.floor(random.next() * places.length)] : { x: WORLD_ZONE_SIZE / 2, y: WORLD_ZONE_SIZE / 2 };
      spot = { x: place.x + 30, y: place.y + 20 };
    }
    spot = terrain.nearestOpen(spot.x, spot.y, 6, 12) ?? spot;
    const lead = makeBody('RIVAL_TAMER', record.id, spot.x, spot.y, { radius: rules.tamer.radius, speed: rules.tamer.speed, teamName: record.name, look: record.look });
    lead.maxHp = Math.round(rules.tamer.hp * (1 + 0.05 * (record.level - 1))); lead.hp = Math.max(1, Math.round(lead.maxHp * record.tamerShare));
    const side = terrain.nearestOpen(spot.x + 16, spot.y + 10, 6, 6) ?? spot;
    const mate = makeBody('RIVAL_PARTNER', record.id, side.x, side.y, {
      speciesId: kit.speciesId, radius: battleRules.partner.radius, element: kit.element, speed: kit.stats.speed, guard: kit.stats.guard,
      kit, readyAt: {}, order: null, energy: kit.stats.energyMax, energyAt: 0, statMelee: kit.stats.melee, statRanged: kit.stats.ranged, teamName: record.name
    });
    mate.maxHp = kit.stats.maxHp; mate.hp = Math.round(mate.maxHp * record.partnerShare);
    lead.alert = mate.alert = true;
    const team = { id: record.id, record, tamer: lead, partner: mate, strategy: 'BALANCED', focusId: null, player: false, board: null, tree: null,
      thinkAt: state.time + random.next() * rules.tamer.think, decideAt: state.time + 2, calmAt: 0, standAt: 0, extractAt: 0, plan: 'ROAM', away: false };
    state.enemies.push(lead, mate); outsiders.push(lead, mate); tamers.push(lead);
    teams.set(record.id, team); here.push(team);
    if (record.feud) { if (ctx.soleSeatId()) { feuds.add(record.id); team.foe = ctx.soleSeatId(); } else record.feud = false; }
    news('RIVAL_ENTER', record, { x: lead.x, y: lead.y, speciesId: kit.speciesId, level: record.level });
    return team;
  }
  function depart(team, how) {
    const record = team.record;
    record.tamerShare = team.tamer.hp / team.tamer.maxHp; record.partnerShare = Math.max(0, team.partner.hp / team.partner.maxHp);
    for (const body of [team.tamer, team.partner]) {
      const at = state.enemies.indexOf(body); if (at >= 0) state.enemies.splice(at, 1);
      const out = outsiders.indexOf(body); if (out >= 0) outsiders.splice(out, 1);
    }
    const watcher = tamers.indexOf(team.tamer); if (watcher >= 0) tamers.splice(watcher, 1);
    teams.delete(team.id); feuds.delete(team.id); record.feud = false; team.foe = null;
    here.splice(here.indexOf(team), 1);
    ctx.forgetBody(team.tamer.id, team.partner.id);
    if (how) news(how, record, { x: team.tamer.x, y: team.tamer.y });
  }
  /** A team turns on one person (seat: their seat id; one person's trip may leave it out). */
  function startFeud(teamId, reason, seat = ctx.soleSeatId()) {
    const team = teams.get(teamId);
    if (!team || team.player || feuds.has(teamId) || !ctx.seatById(seat)) return;
    feuds.add(teamId); team.record.feud = true; team.calmAt = 0; team.foe = seat;
    news('RIVAL_HOSTILE', team.record, { reason, x: team.tamer.x, y: team.tamer.y, seat });
  }
  function calm(team, seat = team.foe) {
    if (team.foe) ctx.standDown(team.id, team.foe);
    feuds.delete(team.id); team.record.feud = false; team.calmAt = 0; team.focusId = null; team.foe = null;
    news('RIVAL_CALM', team.record, { seat });
  }

  // ---- a tamer's decisions -------------------------------------------------------------------
  const board = team => team.board ?? (team.board = { now: 0, team, self: team.tamer, mark: null, drop: null, pack: null, door: null, foes: [] });
  function inMark(b) {
    b.mark = null;
    for (const mark of state.telegraphs) {
      if (mark.resolved || (mark.team !== 'W' && !(mark.team === b.team.foe && feuds.has(b.team.id)))) continue;
      if (mark.hitsAt - b.now < 1.3 && ctx.insideMark(mark, b.self, 6) && (!b.mark || mark.hitsAt < b.mark.hitsAt)) b.mark = mark;
    }
    return b.mark !== null;
  }
  function stepOut(b) {
    const self = b.self, mark = b.mark, dx = self.x - mark.x, dy = self.y - mark.y, far = Math.hypot(dx, dy) || 1;
    if (mark.shape === 'CIRCLE') {
      // At the centre start due east. Try adjacent exits in a fixed order, accounting
      // for the body's radius along the walk and the two pixels it stops short.
      const angle = dx || dy ? Math.atan2(dy, dx) : 0, to = mark.radius + self.radius + 16;
      for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
        const aim = angle + turn * Math.PI / 4;
        const spot = terrain.nearestOpen(mark.x + Math.cos(aim) * to, mark.y + Math.sin(aim) * to, self.radius, 3);
        if (!spot || Math.hypot(spot.x - mark.x, spot.y - mark.y) <= mark.radius + self.radius + 2) continue;
        const end = terrain.slide(self.x, self.y, spot.x - self.x, spot.y - self.y, self.radius);
        if (Math.hypot(end.x - spot.x, end.y - spot.y) > 0.01) continue;
        setIntent(self, 'TO', spot.x, spot.y, 1.3, 2, false);
        return BT_SUCCESS;
      }
      return BT_FAILURE;
    }
    let x, y;
    if (mark.shape === 'LINE' || mark.shape === 'CONE') {
      const nx = -Math.sin(mark.angle), ny = Math.cos(mark.angle), side = dx * nx + dy * ny >= 0 ? 1 : -1, push = (mark.halfWidth || mark.radius * mark.spread) + 30;
      x = self.x + nx * side * push; y = self.y + ny * side * push;
    } else { const to = mark.radius + self.radius + 16; x = mark.x + dx / far * to; y = mark.y + dy / far * to; }
    const spot = terrain.nearestOpen(x, y, self.radius, 3);
    if (!spot) return BT_FAILURE;
    setIntent(self, 'TO', spot.x, spot.y, 1.3, 2, false);
    return BT_SUCCESS;
  }
  const hurtShare = body => body.hp / body.maxHp;
  function wantsHeal(b) {
    const team = b.team;
    return team.record.heals > 0 && ((alive(team.partner) && hurtShare(team.partner) < rules.healAt) || hurtShare(team.tamer) < rules.healAt);
  }
  function drink(b) {
    const team = b.team, target = alive(team.partner) && hurtShare(team.partner) <= hurtShare(team.tamer) ? team.partner : team.tamer;
    team.record.heals--;
    heal(target, target.maxHp * rules.healShare, 'ITEM');
    emit({ type: 'RIVAL_ITEM', teamId: team.id, targetId: target.id, x: target.x, y: target.y });
    return BT_SUCCESS;
  }
  const mustFlee = b => !alive(b.team.partner) || hurtShare(b.team.tamer) < rules.fleeAt;
  function nearestDoor(b, toMap = null) {
    let best = null, far = Infinity;
    for (const exit of zone.exits) {
      if (toMap && exit.toMap !== toMap) continue;
      const door = exitDoor(exit), d = gap(door, b.self);
      if (d < far) { far = d; best = { ...door, toMap: exit.toMap }; }
    }
    b.door = best;
    return best;
  }
  function walkOut(b, how) {
    const team = b.team, door = b.door;
    if (!door) return BT_FAILURE;
    team.plan = how === 'RIVAL_FLED' ? 'FLEE' : 'LEAVE'; team.strategy = 'GUARD'; team.focusId = null;
    if (gap(door, b.self) <= 22) {
      const from = team.record.mapId;
      team.record.mapId = byMap ? door.toMap : team.record.mapId; team.record.arrivedAt = state.time;
      team.record.nextTravelAt = state.time + random.range(rules.travel[0], rules.travel[1]);
      if (!byMap) team.record.status = 'GONE';
      depart(team, how);
      if (tripTeams && byMap) tripTeams.moved(team.record, from);
      return BT_SUCCESS;
    }
    setIntent(b.self, 'TO', door.x, door.y, how === 'RIVAL_FLED' ? 1.15 : 1, 8, true);
    return BT_SUCCESS;
  }
  // Keep a little way back from what the partner is fighting.
  function standBack(b, target) {
    const self = b.self, far = gap(self, target), [near, wide] = rules.standOff;
    if (far > wide) setIntent(self, 'TO', target.x, target.y, 1, near + 10, true);
    else if (far < near) {
      const dx = self.x - target.x, dy = self.y - target.y, d = Math.hypot(dx, dy) || 1;
      const spot = terrain.nearestOpen(target.x + dx / d * (near + 24), target.y + dy / d * (near + 24), self.radius, 3);
      if (spot) setIntent(self, 'TO', spot.x, spot.y, 1, 4, false); else setIntent(self, 'HOLD');
    } else setIntent(self, 'HOLD');
  }
  function fightPlayer(b) {
    const team = b.team, foe = ctx.seatById(team.foe);
    if (!foe) { calm(team, null); return BT_SUCCESS; }
    const tamer = foe.tamer, mate = foe.mate;
    team.plan = 'FEUD'; team.strategy = 'ATTACK';
    // Go for the tamer when the partner is away from them or down; otherwise break the partner first.
    const exposed = !alive(mate) || gap(mate, tamer) > 150;
    team.focusId = exposed ? tamer.id : mate.id;
    standBack(b, exposed ? tamer : mate);
    const far = gap(b.self, tamer);
    if (far > rules.feud.calmRange) { if (!team.calmAt) team.calmAt = b.now + rules.feud.calmSeconds; else if (b.now >= team.calmAt) calm(team); }
    else team.calmAt = 0;
    return BT_SUCCESS;
  }
  function seesDrop(b) {
    b.drop = null; let far = 170;
    for (const entry of state.drops) { const d = gap(entry, b.self); if (d < far) { far = d; b.drop = entry; } }
    return b.drop !== null;
  }
  function grab(b) {
    const team = b.team;
    team.plan = 'LOOT';
    setIntent(b.self, 'TO', b.drop.x, b.drop.y, 1.1, 3, true);
    const worth = ctx.systems.items.takeNear(b.self);
    if (worth) team.record.coins += worth;
    return BT_SUCCESS;
  }
  const bossHere = () => state.enemies.find(body => body.kind === 'BOSS' && alive(body)) ?? null;
  function huntBoss(b) {
    const team = b.team, boss = bossHere();
    if (!boss) { team.record.goal = team.record.coins > 200 ? 'EXTRACT' : 'FARM'; return BT_FAILURE; }
    team.plan = 'BOSS'; team.strategy = 'BALANCED';
    team.focusId = gap(team.partner, boss) < 300 ? boss.id : null;
    standBack(b, boss);
    return BT_SUCCESS;
  }
  function useExit(b) {
    const team = b.team, point = state.extraction;
    team.plan = 'EXTRACT'; team.strategy = 'GUARD'; team.focusId = null;
    if (gap(point, b.self) > 26) { team.extractAt = 0; setIntent(b.self, 'TO', point.x, point.y, 1, 14, true); return BT_SUCCESS; }
    setIntent(b.self, 'HOLD');
    if (b.self.hitUntil > b.now - 1) team.extractAt = 0;
    else if (!team.extractAt) team.extractAt = b.now + 3.5;
    else if (b.now >= team.extractAt) { team.record.status = 'EXTRACTED'; depart(team, 'RIVAL_EXTRACTED'); }
    return BT_SUCCESS;
  }
  function seesPack(b) {
    b.pack = null; let far = Infinity;
    for (const pack of ctx.packs) {
      if (pack.boss || !pack.live || pack.clearedAt !== null) continue;
      const d = gap(pack, b.self); if (d < far) { far = d; b.pack = pack; }
    }
    return b.pack !== null;
  }
  function farm(b) {
    const team = b.team;
    team.plan = 'FARM'; team.strategy = 'BALANCED'; team.focusId = null;
    foesOf(team.partner, b.foes);
    let near = null, far = 210;
    for (const foe of b.foes) { const d = gap(foe, b.self); if (d < far) { far = d; near = foe; } }
    if (near) standBack(b, near); else setIntent(b.self, 'TO', b.pack.x, b.pack.y, 1, 90, true);
    return BT_SUCCESS;
  }
  function moveOn(b) {
    const team = b.team, record = team.record;
    if (b.now < record.nextTravelAt) return BT_FAILURE;
    const to = travelTarget(record);
    if (!to && byMap) { record.nextTravelAt = b.now + 40; return BT_FAILURE; }
    if (!nearestDoor(b, to)) return BT_FAILURE;
    return walkOut(b, 'RIVAL_LEFT');
  }
  function idle(b) {
    b.team.plan = 'ROAM'; b.team.focusId = null;
    setIntent(b.self, 'HOLD');
    return BT_SUCCESS;
  }
  const tamerTree = () => selector(
    sequence(condition(inMark), action(stepOut)),
    sequence(condition(wantsHeal), action(drink)),
    sequence(condition(b => mustFlee(b) && nearestDoor(b) !== null), action(b => walkOut(b, 'RIVAL_FLED'))),
    sequence(condition(b => feuds.has(b.team.id)), action(fightPlayer)),
    sequence(condition(seesDrop), action(grab)),
    sequence(condition(b => b.team.record.goal === 'BOSS' && Boolean(zone.spawns?.boss)), action(huntBoss)),
    sequence(condition(b => b.team.record.goal === 'EXTRACT' && state.extraction !== null), action(useExit)),
    action(moveOn),
    sequence(condition(seesPack), action(farm)),
    action(idle)
  );

  // Does this team go for a person? The nearest one in sight: strength, what they carry, and its own nerve.
  function weighFeud(team, now) {
    team.decideAt = now + rules.feud.decideEvery;
    if (feuds.has(team.id) || !alive(team.partner)) return;
    let seat = null, near = rules.sight;
    for (const other of ctx.seats()) { if (!alive(other.tamer)) continue; const far = gap(team.tamer, other.tamer); if (far <= near) { near = far; seat = other; } }
    if (!seat) return;
    const mate = seat.mate;
    const mine = hurtShare(team.partner) * team.partner.maxHp * (1 + 0.08 * team.record.level);
    const theirs = (alive(mate) ? hurtShare(mate) * mate.maxHp : 1) * (1 + 0.08 * seat.state.level);
    scores[0] = curves.linear(mine / theirs, 0.6, 1.4);
    scores[1] = Math.max(0.3, curves.linear(seat.systems.extraction.carried.coins, 40, 500));
    scores[2] = team.plan === 'BOSS' && bossHere() ? 0.45 : 1;
    scores[3] = team.record.bold;
    if (combine(scores, 4) >= rules.feud.threshold) startFeud(team.id, 'AMBUSH', seat.id);
  }

  function stepTeam(team, dt) {
    const lead = team.tamer, mate = team.partner, now = state.time;
    if (now >= team.decideAt) weighFeud(team, now);
    if (alive(lead) && now >= team.thinkAt) {
      // Not on an exact beat: a person's hands are not a clock.
      team.thinkAt = now + rules.tamer.think * random.range(rules.tamer.thinkSpread[0], rules.tamer.thinkSpread[1]);
      const b = board(team); b.now = now;
      (team.tree ?? (team.tree = tamerTree())).tick(b, 0);
    }
    if (!teams.has(team.id)) return;       // it left during its own decision
    if (alive(lead)) runIntent(lead, dt);
    if (alive(mate)) {
      if (now >= mate.energyAt) mate.energy = Math.min(mate.kit.stats.energyMax, mate.energy + mate.kit.stats.energyRegen * dt);
      stepCaster(mate, dt);
      if (now >= mate.thinkAt) { mate.thinkAt = now + battleRules.partner.think; ctx.brains.partner(mate, team); }
      if (!mate.cast && !mate.dash) runIntent(mate, dt); else if (!mate.dash) { mate.vx = 0; mate.vy = 0; }
    }
    for (const body of [lead, mate]) {
      if (!alive(body)) continue;
      if (now < body.burnUntil) { body.burnTick = (body.burnTick ?? 0) + dt; if (body.burnTick >= 0.5) { body.burnTick = 0; hurt(body, battleRules.status.burn.perSecond * 0.5 * body.guard, null, { crit: false, dot: true }); } }
      if (body.kbx || body.kby) { const next = terrain.slide(body.x, body.y, body.kbx * dt, body.kby * dt, body.radius); body.x = next.x; body.y = next.y; const fade = Math.exp(-9 * dt); body.kbx *= fade; body.kby *= fade; }
    }
  }

  return Object.freeze({
    /** Put the teams that are in this zone on the ground. Called once the fight's systems exist. */
    enter() {
      for (const record of records) {
        if (record.status !== 'ACTIVE') continue;
        if (record.mapId === zone.mapId && here.length < rules.hereMax) arrive(record);
        else if (!tripTeams) advanceAway(record);
      }
    },
    step(dt) {
      for (const team of here.slice()) stepTeam(team, dt);
      // A shared trip moves the entrants that have no body (the trip's director); one person's trip does it here.
      if (!tripTeams) for (const record of records) if (record.status === 'ACTIVE' && !teams.has(record.id)) advanceAway(record);
    },
    /** A shared trip: an entrant walks in from fromMap (null: it was here already). False when the zone holds enough. */
    admit(record, fromMap = null) {
      if (teams.has(record.id) || here.length >= rules.hereMax || record.status !== 'ACTIVE') return false;
      arrive(record, fromMap);
      return true;
    },
    /** How many entrants have a body here. */
    size: () => here.length,
    /** A seat is gone from the zone: the teams that fought it let it be. */
    forgetSeat(seat) { for (const team of here) if (team.foe === seat) calm(team, seat); },
    /** The entrants with a body here, as the trip should know them (life shares). */
    sync() { for (const team of here) { team.record.tamerShare = team.tamer.hp / team.tamer.maxHp; team.record.partnerShare = Math.max(0, team.partner.hp / team.partner.maxHp); } },
    startFeud,
    /** A team's own kill pays that team. */
    pay(teamId, coins) { const team = teams.get(teamId); if (team && !team.player) team.record.coins += coins; },
    /** A team's body fell. */
    onDown(body, source) {
      const team = teams.get(body.team);
      if (!team) return;
      if (body.kind === 'RIVAL_PARTNER') { ctx.seatOf(source)?.grantXp(battleRules.xp.RIVAL_PARTNER); emit({ type: 'RIVAL_PARTNER_DOWN', teamId: team.id, name: team.record.name, x: body.x, y: body.y }); return; }
      // The tamer is out: what the team carried lies on the ground, and the team is gone from the trip.
      const record = team.record, coins = record.coins + rules.loot.coinsPerLevel * record.level, items = ctx.systems.items;
      for (let i = 0; i < 3; i++) items.drop(body.x + Math.cos(i * 2.1) * 16, body.y + Math.sin(i * 2.1) * 12, 'COINS', Math.round(coins / 3));
      if (record.heals > 0) items.drop(body.x, body.y + 14, 'ITEM', rules.loot.item);
      record.coins = 0; record.status = 'OUT';
      team.partner.hp = 0;
      depart(team, null);
      const by = ctx.seatOf(source);
      news('RIVAL_DEFEATED', record, { x: body.x, y: body.y, by: source?.team ?? null, ...(by && !ctx.solo ? { byName: by.name } : {}) });
    },
    /** Teams in this zone (for the scene's labels): { id, name, look, plan, hostile, tamerId, partnerId, level }. seat: whose view (hostile to them). */
    list: (seat = ctx.soleSeatId()) => here.map(team => ({ id: team.id, name: team.record.name, look: team.record.look, plan: team.plan, hostile: feuds.has(team.id) && team.foe === seat, tamerId: team.tamer.id, partnerId: team.partner.id, level: team.record.level })),
    carryOut() {
      for (const team of here) {
        team.record.tamerShare = team.tamer.hp / team.tamer.maxHp; team.record.partnerShare = Math.max(0, team.partner.hp / team.partner.maxHp);
        // Left behind when the player walks on: the fight with them is over.
        team.record.feud = false;
      }
      return { rivals: records.map(record => ({ ...record })) };
    }
  });
}
