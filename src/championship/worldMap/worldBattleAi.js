// World map battle: how partners, elites and bosses decide (batch 2, 2026-11-30).
//
// Built on worldBehavior.js: a tree picks the broad course (finish what I am doing, obey
// an order, step out of an announced hit, come back to my tamer, fight, follow), and a
// score picks WHICH foe and WHICH move. One tree per body, built once; a decision only
// sets the body's intent (where to walk) or starts a move, and the fight's own step
// carries it out every frame.
//
// The same partner tree drives the player's partner and an AI tamer's partner: it reads
// a `team` record ({ tamer, strategy, focusId }) and never asks whose it is.

import { action, BT_FAILURE, BT_SUCCESS, choose, combine, condition, curves, selector, sequence } from './worldBehavior.js';

const AREA_SHAPES = new Set(['NOVA', 'ZONE', 'CONE', 'LINE', 'DASH']);
const RANGED_SHAPES = new Set(['SHOT', 'CONE', 'LINE', 'ZONE']);
const pair = [0, 0, 0, 0];

export function createWorldBrains(ctx) {
  const { rules, state, terrain, nav, alive, gap, foesOf, bodyById, kitOf, setIntent, moveReady, startMove, attackReady, startAttack, insideMark, wake } = ctx;

  // ---- shared helpers ---------------------------------------------------------------
  /** How many of `foes` a move would catch if cast at `target` now. */
  function catchCount(self, move, target, foes) {
    if (!AREA_SHAPES.has(move.shape)) return 1;
    const angle = Math.atan2(target.y - self.y, target.x - self.x);
    const mark = move.shape === 'NOVA' ? { shape: 'CIRCLE', x: self.x, y: self.y, radius: move.radius }
      : move.shape === 'ZONE' ? { shape: 'CIRCLE', x: target.x, y: target.y, radius: move.radius }
        : move.shape === 'CONE' ? { shape: 'CONE', x: self.x, y: self.y, angle, spread: move.spread, radius: move.radius }
          : { shape: 'LINE', x: self.x, y: self.y, angle, length: move.length, halfWidth: move.halfWidth };
    let count = 0;
    for (const foe of foes) if (insideMark(mark, foe)) count++;
    return count;
  }
  const reachOf = (move, target) => (move.shape === 'NOVA' ? move.radius * 0.85 : move.range) + target.radius;

  // ---- partner ------------------------------------------------------------------------
  function partnerBoard(self) {
    return self.board ?? (self.board = { now: 0, self, team: null, foes: [], target: null, move: null, danger: null, options: [] });
  }
  function hasOrder(b) {
    const order = b.self.order;
    if (!order) return false;
    if (b.now - order.at > 2.5) { b.self.order = null; return false; }
    return true;
  }
  function nearestFoe(b, within) {
    let best = null, far = within;
    for (const foe of b.foes) { const d = gap(foe, b.self); if (d < far) { far = d; best = foe; } }
    return best;
  }
  function runOrder(b) {
    const self = b.self, move = self.order.move;
    foesOf(self, b.foes);
    const focus = b.team.focusId ? bodyById(b.team.focusId) : null;
    // A tapped ranged move walks up to any foe the player can see, however short its reach is.
    const sight = RANGED_SHAPES.has(move.shape) ? 360 : 220;
    const target = (alive(focus) ? focus : null) ?? nearestFoe(b, Math.max(sight, move.range + 120));
    if (move.shape === 'SHIELD') { self.order = null; return startMove(self, move, self) ? BT_SUCCESS : BT_FAILURE; }
    if (!target) { self.order = null; return BT_FAILURE; }
    if (gap(self, target) <= reachOf(move, target)) { self.order = null; return startMove(self, move, target) ? BT_SUCCESS : BT_FAILURE; }
    setIntent(self, 'TO', target.x, target.y, 1.1, Math.max(10, reachOf(move, target) - 8), true);
    return BT_SUCCESS;
  }
  function inDanger(b) {
    const self = b.self;
    if (b.team.strategy === 'ATTACK') return false;
    b.danger = null;
    for (const mark of state.telegraphs) {
      if (mark.resolved || mark.team === self.team || (mark.team !== 'W' && !ctx.hostile(self, { team: mark.team }))) continue;
      // A wide mark takes longer to walk out of, so it is left earlier.
      const lead = Math.max(rules.partner.dodgeLead + 0.4, (mark.radius || mark.halfWidth * 2 || 60) / (self.speed * 1.3) + 0.45);
      if (mark.hitsAt - b.now > lead || !insideMark(mark, self, 6)) continue;
      if (!b.danger || mark.hitsAt < b.danger.hitsAt) b.danger = mark;
    }
    return b.danger !== null;
  }
  /** The nearest point outside a ground mark, written into `pair` as x, y. */
  function wayOut(mark, self) {
    const dx = self.x - mark.x, dy = self.y - mark.y, far = Math.hypot(dx, dy), pad = self.radius + 14;
    let ux = far > 1 ? dx / far : Math.cos(self.id * 2.4), uy = far > 1 ? dy / far : Math.sin(self.id * 2.4);
    if (mark.shape === 'CIRCLE') { pair[0] = mark.x + ux * (mark.radius + pad); pair[1] = mark.y + uy * (mark.radius + pad); return; }
    if (mark.shape === 'RING') {
      const inward = far - mark.inner < mark.radius - far && mark.inner > pad + 8, to = inward ? mark.inner - pad : mark.radius + pad;
      pair[0] = mark.x + ux * to; pair[1] = mark.y + uy * to; return;
    }
    if (mark.shape === 'CONE') {
      const at = Math.atan2(dy, dx), turn = Math.atan2(Math.sin(at - mark.angle), Math.cos(at - mark.angle)), side = turn >= 0 ? 1 : -1;
      const sideways = far * (mark.spread - Math.abs(turn)) + pad, outward = mark.radius - far + pad;
      if (outward < sideways) { pair[0] = mark.x + ux * (mark.radius + pad); pair[1] = mark.y + uy * (mark.radius + pad); return; }
      const out = mark.angle + side * (mark.spread + Math.min(0.9, pad / Math.max(20, far) + 0.2));
      pair[0] = mark.x + Math.cos(out) * Math.max(far, 24); pair[1] = mark.y + Math.sin(out) * Math.max(far, 24); return;
    }
    const nx = -Math.sin(mark.angle), ny = Math.cos(mark.angle), across = dx * nx + dy * ny, side = across >= 0 ? 1 : -1;
    const push = mark.halfWidth - Math.abs(across) + pad;
    pair[0] = self.x + nx * side * push; pair[1] = self.y + ny * side * push;
  }
  // Would standing at (x, y) put this body inside a hit that is still to land?
  const probe = { x: 0, y: 0, radius: 0 };
  function unsafeSpot(b, x, y) {
    if (b.team.strategy === 'ATTACK') return false;
    probe.x = x; probe.y = y; probe.radius = b.self.radius;
    for (const mark of state.telegraphs) {
      if (mark.resolved || mark.team === b.self.team || (mark.team !== 'W' && !ctx.hostile(b.self, { team: mark.team }))) continue;
      if (insideMark(mark, probe, 6)) return true;
    }
    return false;
  }
  function dodge(b) {
    const self = b.self;
    wayOut(b.danger, self);
    const spot = terrain.nearestOpen(pair[0], pair[1], self.radius, 3);
    if (!spot) return BT_FAILURE;
    setIntent(self, 'TO', spot.x, spot.y, 1.3, 2, false);
    return BT_SUCCESS;
  }
  // Recalled: until it has reached its tamer it only runs; after that it guards.
  const recalled = b => b.team.recallUntil > b.now;
  const runningBack = b => recalled(b) && !b.team.recallArrived && alive(b.team.tamer);
  function runBack(b) {
    const self = b.self, owner = b.team.tamer;
    self.targetId = 0;
    if (gap(self, owner) <= rules.recall.arrive) { b.team.recallArrived = true; return BT_FAILURE; }
    setIntent(self, 'TO', owner.x, owner.y, rules.recall.pace, rules.recall.arrive - 8, true);
    return BT_SUCCESS;
  }
  const stanceOf = b => (recalled(b) ? 'GUARD' : b.team.strategy);
  const leashOf = strategy => (strategy === 'GUARD' ? rules.partner.guardRing * 1.7 : strategy === 'ATTACK' ? rules.partner.attackLeash : rules.partner.leash + 30);
  function strayed(b) {
    const owner = b.team.tamer;
    return alive(owner) && !b.team.focusId && gap(b.self, owner) > leashOf(stanceOf(b));
  }
  function comeBack(b) {
    const owner = b.team.tamer;
    b.target = null; b.self.targetId = 0; // No pursuit while returning to the leash.
    setIntent(b.self, 'TO', owner.x, owner.y, 1.15, 24, true);
    return BT_SUCCESS;
  }
  function scoreFoe(foe, b) {
    const self = b.self, owner = b.team.tamer, strategy = stanceOf(b), rule = rules.partner;
    const toOwner = alive(owner) ? gap(foe, owner) : gap(foe, self), toSelf = gap(foe, self), afterOwner = foe.targetId === owner.id ? 1 : 0.65;
    const hurtShare = 1 - 0.4 * (foe.hp / foe.maxHp);
    if (strategy === 'GUARD') {
      if (toOwner > rule.guardRing && !(foe.targetId === owner.id && toOwner < 170)) return 0;
      pair[0] = curves.linear(toOwner, 190, 20); pair[1] = afterOwner; pair[2] = 0.7 + 0.3 * hurtShare;
      return combine(pair, 3);
    }
    if (strategy === 'ATTACK') {
      if (toOwner > rule.attackLeash) return 0;
      pair[0] = curves.linear(toSelf, rule.attackLeash, 20); pair[1] = foe.kind === 'MINION' ? 0.8 : 1; pair[2] = hurtShare;
      return combine(pair, 3);
    }
    if ((!foe.alert && foe.team === 'W' && toSelf > rule.aggro * 0.6) || toOwner > rule.leash) return 0;
    pair[0] = curves.linear(toSelf, rule.aggro * 1.6, 20); pair[1] = afterOwner; pair[2] = hurtShare;
    return combine(pair, 3);
  }
  function findTarget(b) {
    const self = b.self;
    foesOf(self, b.foes);
    const focus = b.team.focusId ? bodyById(b.team.focusId) : null;
    if (alive(focus)) { b.target = focus; self.targetId = focus.id; return true; }
    b.target = choose(b.foes, b, scoreFoe, { last: alive(b.target) ? b.target : null, stick: 0.1, floor: 0.02 });
    self.targetId = b.target?.id ?? 0;
    return b.target !== null;
  }
  function scoreMove(move, b) {
    const self = b.self, target = b.target;
    if (!moveReady(self, move)) return 0;
    // While it saves for the ultimate it spends nothing on ordinary moves: basic attacks only (they refill it).
    if (b.saving && move.slot === 'MOVE') return 0;
    if (move.shape === 'SHIELD') return self.hp < self.maxHp * 0.5 ? 0.9 : 0;
    const hits = Math.max(1, catchCount(self, move, target, b.foes));
    let slot = 1;
    if (move.slot === 'BASIC') slot = 0.5;
    else if (move.slot === 'ULTIMATE') slot = b.team.strategy === 'ATTACK' || target.kind !== 'MINION' || hits >= 3 ? 1 : 0;
    // A zone that roots is worth casting even though it does no damage.
    const worth = move.damage > 0 ? move.damage * hits * Math.max(1, Math.round(move.count * 0.67)) : 18 * hits;
    pair[0] = Math.max(0.15, curves.linear(worth, 0, 70)); pair[1] = slot;
    pair[2] = move.slot === 'MOVE' && self.energy - move.energy < 10 ? 0.7 : 1;
    return combine(pair, 3);
  }
  // Nobody taps the ultimate in this mode (Owner 2026-12-01: the player only walks the tamer), so the
  // partner saves for it itself: when the ultimate is worth casting and will be off cooldown by the time
  // basic attacks have refilled the energy, it stops spending on ordinary moves until it can cast it.
  function savingUp(b, kit) {
    const self = b.self, ult = kit.ultimate, target = b.target;
    if (!ult || self.energy >= ult.energy) return false;
    // The same bar the ultimate itself must pass: not on a lone minion, unless it would catch three.
    if (!(b.team.strategy === 'ATTACK' || target.kind !== 'MINION' || catchCount(self, ult, target, b.foes) >= 3)) return false;
    const refill = (self.kit?.stats?.energyRegen ?? rules.partner.energyRegen) + rules.partner.basicEnergy / Math.max(0.3, kit.basic.cooldown);
    return Math.max(0, (self.readyAt[ult.id] ?? 0) - b.now) <= (ult.energy - self.energy) / refill;
  }
  function pickMove(b) {
    const kit = kitOf(b.self), options = b.options;
    b.saving = savingUp(b, kit);
    options.length = 0;
    options.push(kit.basic);
    for (const move of kit.moves) options.push(move);
    if (kit.ultimate) options.push(kit.ultimate);
    const best = choose(options, b, scoreMove, { last: null, floor: 0.01 });
    b.move = best ?? kit.basic;
    // A shield has no enemy range check: its target is the caster, as for an ordered shield.
    return best !== null && (best.shape === 'SHIELD' || gap(b.self, b.target) <= reachOf(best, b.target));
  }
  const castPicked = b => (startMove(b.self, b.move, b.move.shape === 'SHIELD' ? b.self : b.target) ? BT_SUCCESS : BT_FAILURE);
  function approach(b) {
    const self = b.self, target = b.target, want = Math.max(12, reachOf(b.move, target) * 0.85);
    // It does not walk into a hit that is about to land; it waits at the edge.
    if (gap(self, target) > want && !(want < 60 && unsafeSpot(b, target.x, target.y))) setIntent(self, 'TO', target.x, target.y, 1, want - 4, true);
    else setIntent(self, 'HOLD');
    return BT_SUCCESS;
  }
  function follow(b) {
    const self = b.self, owner = b.team.tamer;
    self.targetId = 0;
    if (!alive(owner)) { setIntent(self, 'HOLD'); return BT_SUCCESS; }
    const side = owner.facing >= 0 ? -1 : 1, far = gap(self, owner);
    if (unsafeSpot(b, owner.x + side * 20, owner.y + 12)) { setIntent(self, 'HOLD'); return BT_SUCCESS; }
    setIntent(self, 'TO', owner.x + side * 20, owner.y + 12, far > 90 ? 1.2 : 1, far > 34 ? 6 : 26, true);
    return BT_SUCCESS;
  }
  const partnerTree = () => selector(
    condition(b => b.self.cast !== null || b.self.dash !== null),
    sequence(condition(inDanger), action(dodge)),
    sequence(condition(runningBack), action(runBack)),
    sequence(condition(hasOrder), action(runOrder)),
    sequence(condition(strayed), action(comeBack)),
    sequence(condition(findTarget), selector(sequence(condition(pickMove), action(castPicked)), action(approach))),
    action(follow)
  );

  // ---- elite and boss -------------------------------------------------------------------
  function eliteBoard(self) {
    return self.board ?? (self.board = { now: 0, self, foes: [], prey: null, attack: null });
  }
  function scorePrey(foe, b) {
    const self = b.self, rule = self.kind === 'BOSS' ? rules.boss : rules.elite, far = gap(foe, self);
    const fromHome = Math.hypot(foe.x - self.homeX, foe.y - self.homeY);
    if (far > (self.alert ? rule.aggro * 1.7 : rule.aggro) || fromHome > rule.leash + rule.aggro) return 0;
    pair[0] = curves.linear(far, rule.aggro * 1.8, 20);
    pair[1] = self.lastHurtBy === foe.id ? 1 : 0.75;
    // A boss goes for tamers: knocking one out ends that team.
    pair[2] = self.kind === 'BOSS' ? (foe.kind === 'TAMER' || foe.kind === 'RIVAL_TAMER' ? 1 : 0.8) : 0.9;
    return combine(pair, 3);
  }
  function findPrey(b) {
    const self = b.self;
    foesOf(self, b.foes);
    b.prey = choose(b.foes, b, scorePrey, { last: alive(b.prey) ? b.prey : null, stick: 0.12, floor: 0.02 });
    self.targetId = b.prey?.id ?? 0;
    if (b.prey && !self.alert) wake(self);
    if (!b.prey && self.alert) self.alert = false;
    return b.prey !== null;
  }
  // An attack suits a distance band: gap closers for a foe far off, sweeps and bursts for one close in.
  function scoreAttack(id, b) {
    const self = b.self, spec = rules.attacks[id];
    if (!attackReady(self, id)) return 0;
    const far = gap(self, b.prey), [least, most] = spec.range;
    let crowd = 0;
    for (const foe of b.foes) if (gap(foe, self) <= most * 1.1) crowd++;
    pair[0] = far > most ? curves.linear(far, most * 1.3, most) : far < least ? 0.35 : 1;
    pair[1] = crowd >= 2 ? 1 : 0.8;
    pair[2] = self.lastAttack === id ? 0.35 : 1;
    return combine(pair, 3);
  }
  function pickAttack(b) {
    b.attack = choose(b.self.attacks, b, scoreAttack, { last: null, floor: 0.3 });
    return b.attack !== null;
  }
  const beginAttack = b => (startAttack(b.self, b.attack, b.prey) ? BT_SUCCESS : BT_FAILURE);
  function close(b) {
    const self = b.self, prey = b.prey;
    let want = Infinity;
    for (const id of self.attacks) want = Math.min(want, rules.attacks[id].range[1]);
    want = Math.max(20, want * 0.75);
    if (gap(self, prey) > want) setIntent(self, 'TO', prey.x, prey.y, 1, want - 4, true);
    else setIntent(self, 'HOLD');
    return BT_SUCCESS;
  }
  const awayFromHome = b => Math.hypot(b.self.x - b.self.homeX, b.self.y - b.self.homeY) > 30;
  function goHome(b) { setIntent(b.self, 'TO', b.self.homeX, b.self.homeY, 0.8, 8, true); return BT_SUCCESS; }
  function rest(b) {
    const self = b.self;
    if (self.hp < self.maxHp) self.hp = Math.min(self.maxHp, self.hp + self.maxHp * 0.03);
    if (self.kind === 'BOSS') { setIntent(self, 'HOLD'); return BT_SUCCESS; }
    self.wander += 0.4;
    setIntent(self, 'TO', self.homeX + Math.cos(self.wander) * 14, self.homeY + Math.sin(self.wander * 0.8) * 10, 0.3, 3);
    return BT_SUCCESS;
  }
  const eliteTree = () => selector(
    condition(b => b.self.cast !== null || b.self.dash !== null),
    sequence(condition(findPrey), selector(sequence(condition(pickAttack), action(beginAttack)), action(close))),
    sequence(condition(awayFromHome), action(goHome)),
    action(rest)
  );

  return Object.freeze({
    /** One decision of a partner. team: { tamer, strategy, focusId }. */
    partner(self, team) {
      const board = partnerBoard(self);
      board.now = state.time; board.team = team;
      (self.tree ?? (self.tree = partnerTree())).tick(board, 0);
    },
    /** One decision of an elite or a boss. */
    elite(self) {
      const board = eliteBoard(self);
      board.now = state.time;
      (self.tree ?? (self.tree = eliteTree())).tick(board, 0);
    },
    wayOut, catchCount
  });
}
