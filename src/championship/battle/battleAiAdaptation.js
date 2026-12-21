// Improved battle AI, version 1 -- OWNER_APPROVED_ADAPTATION 2026-10-13.
//
// This is NOT original behaviour. The original approach states 4/5 (OVL19
// 021161F0 / 02116314, CPU-verified) only start a walk when the target is at
// least 48 px away, and only launch when it is under 32 px and not vertical.
// A combatant that stands still (notification 1, or the held pose after an
// attack or support, 8..12) inside that band neither walks nor attacks. Its
// cooldown then re-runs the ladder, which usually picks state 4 again. Two
// fighters can hold that stand-off for seconds, most visibly against an arena
// wall. See docs/reports/battle-corner-stall-2026-10-13.
//
// What this layer may do, and nothing more:
//   - read only what both sides can see: its own world point, state,
//     notification and animation, and its target's world point;
//   - issue the original walk notification (7) toward the point the original
//     handler already aims at, so the original handler still decides the
//     launch, its range and its vertical rule;
//   - when that aim point lies outside the arena bounds (the target is on a
//     wall), aim at the same offset on the target's other side;
//   - act only after the original rule has left it idle for a while, at most
//     a few times per decision, and never during hit, down or recovery
//     notifications, an unfinished attack pose, or a negative status.
// It draws no random number, reads no future RNG and no opponent decision,
// changes no stat, timer, cooldown, resource, damage or victory rule, and
// keeps the existing clock. Both teams use it alike.

export const BATTLE_AI_ADAPTATION_V1 = 'IMPROVED_V1';
export const BATTLE_AI_ORIGINAL = 'ORIGINAL';
export const BATTLE_AI_POLICIES = Object.freeze([BATTLE_AI_ORIGINAL, BATTLE_AI_ADAPTATION_V1]);

/** Battle frames the original rule may leave a combatant idle before it walks. */
export const BATTLE_AI_IDLE_FRAMES = 20;
/** Walk kicks per decision; after that the original rule is left alone. */
export const BATTLE_AI_KICKS_PER_DECISION = 3;
/** Walk notification and the codes the original holds a standing pose with. */
const WALK = 7;
const MOVING = new Set([2, 3, 7]);
const STANDING = new Set([1, 8, 9, 10, 11, 12]);
/** World bounds the original clamps x to (02112C20 tail): 32..384 px. */
const X_MIN = 32 * 4096, X_MAX = 384 * 4096, OFFSET = 65536, MARGIN = 4 * 4096;

const vertical = a => (a > 0x2000 && a < 0x6000) || (a > 0xa000 && a < 0xe000);

/** The point the original approach aims at, and the reachable one we use. */
export function battleAiApproachAim(point, targetPoint, angle) {
  const right = angle < 0x4000 || angle >= 0xc000;
  const original = targetPoint[0] + (right ? -OFFSET : OFFSET);
  const mirrored = targetPoint[0] + (right ? OFFSET : -OFFSET);
  const reachable = x => x >= X_MIN + MARGIN && x <= X_MAX - MARGIN;
  return {x: reachable(original) || !reachable(mirrored) ? original : mirrored, y: targetPoint[1], mirrored: !reachable(original) && reachable(mirrored)};
}

/**
 * Called once per battle frame for a combatant in state 4 or 5, after the
 * original handler. Returns what it did, for the history.
 */
export function stepBattleAiApproach(c, h, memo) {
  // The handler runs on its entry frame with counter 0: a new decision.
  if (c.stateCounter === 0) { memo.idleSince = null; memo.kicks = 0; }
  if (![4, 5].includes(c.state) || !h.target) { memo.idleSince = null; return null; }
  const notification = c.field17C;
  // Hit, knock-back, down and recovery notifications, a negative status, an
  // attack pose still playing, or no walk speed: the original owns the frame.
  const legal = STANDING.has(notification) && !c.statusCode && h.walkSpeed() > 0
    && (notification === 1 || h.finished());
  if (MOVING.has(notification) || !legal) {
    memo.idleSince = null;
    // While walking, keep the aim reachable when the target is on a wall.
    if (MOVING.has(notification) && h.distance < 48 * 4096) {
      const aim = battleAiApproachAim(h.point, h.targetPoint, h.angle);
      if (aim.mirrored) { c.field44 = h.angleTo(aim.x, aim.y); return 'AIM_MIRRORED'; }
    }
    return null;
  }
  memo.idleSince ??= h.frame;
  if (h.frame - memo.idleSince < BATTLE_AI_IDLE_FRAMES || memo.kicks >= BATTLE_AI_KICKS_PER_DECISION) return null;
  // Inside the original's dead band only: farther than 48 px it walks by itself,
  // and under 32 px off the vertical it launches by itself.
  const deadBand = h.distance < 48 * 4096 && (h.distance >= 32 * 4096 || vertical(h.angle));
  if (!deadBand) return null;
  const aim = battleAiApproachAim(h.point, h.targetPoint, h.angle);
  c.field44 = h.angleTo(aim.x, aim.y);
  h.notify(WALK);
  memo.idleSince = null; memo.kicks += 1;
  return aim.mirrored ? 'WALK_MIRRORED' : 'WALK';
}

// OWNER_APPROVED_ADAPTATION 2026-11-11 (「角色打到一半會突然站在原地不動」).
//
// A second stand-still the original rule can hold, found by running the
// improved battles headless: launch states 14 and 15 abort on their entry
// frame while the combatant still carries an attack notification (8..11,
// OVL19 02116B68 / 02116D68). The pose has finished playing, but nothing sets
// the notification back until the fighter walks or is hit. A fighter whose
// decision keeps choosing a move that needs no walk (the wait-for-slot states
// 6 / 7, then 15) therefore re-selects and aborts every three frames; one case
// stood for twelve seconds.
//
// After BATTLE_AI_POSE_ABORTS such aborts in a row, with the pose finished, no
// action of its own in the script VM and no negative status, this layer issues
// the original standing notification (1), exactly what a finished pose is. The
// original launch handler then runs unchanged on the next entry. It draws no
// random number and changes no stat, timer, cooldown, resource or target.
export const BATTLE_AI_POSE_ABORTS = 8;
const HELD_ATTACK_POSE = new Set([8, 9, 10, 11]);
/** True while a fighter still carries an attack notification that aborts launch states 14 / 15. */
export function battleAiHoldsAttackPose(c) { return HELD_ATTACK_POSE.has(c?.field17C); }

/** Called on every frame of launch states 14 / 15, before the original handler. */
export function stepBattleAiLaunchPose(c, h, memo) {
  if (![14, 15].includes(c.state) || c.stateCounter !== 0) return null;
  // The entry frame would launch, or aborts for the other reason (+0x180 < 0): not this stall.
  if (!HELD_ATTACK_POSE.has(c.field17C) || c.field180 < 0) { memo.poseAborts = 0; return null; }
  if (c.field154 || c.statusCode || !h.finished()) return null;
  memo.poseAborts = (memo.poseAborts ?? 0) + 1;
  if (memo.poseAborts < BATTLE_AI_POSE_ABORTS) return null;
  memo.poseAborts = 0;
  h.notify(1);
  return 'POSE_RELEASED';
}

// OWNER_APPROVED_ADAPTATION 2026-10-22: menus' improved AI may use its first
// skill after five ACTIVE combat seconds, rather than waiting for reserve
// tiers (900 ticks each). The owning session clock excludes READY/FIGHT,
// asset waits, hitstop and exclusive presentations. 300 ticks is the first
// tick at/after five seconds at the established 33513982/560190 Hz cadence.
export const BATTLE_AI_OPENING_SKILL_TICKS = Math.ceil(5 * 33513982 / 560190);
// BATTLE_PERSONALITY_20261201 (Owner 2026-12-01: 「這些要影響一般對戰」, 「差異也要明顯」): under the original
// personality wiring (+0x18 set) a cautious personality waits longer before that first skill - 膽小 6 s, 悠閒 / 冷靜
// 8 s; the rest keep the five seconds. Never earlier than five: a first skill at 2-4 s left the battle's 3D effects
// unrendered for about 40 s in the full-map gate (the effects are still loading), so no personality may undercut it.
// Only when it is willing to spend; never energy, cost or damage.
export const BATTLE_AI_OPENING_SKILL_SECONDS_BY_PERSONALITY = Object.freeze([5, 5, 5, 8, 5, 8, 5, 6]);
const ticksOf = (seconds) => Math.ceil(seconds * 33513982 / 560190);
/** The opening-skill wait of a combatant, in battle ticks. */
export function battleAiOpeningSkillTicks(combatant, personalityWired = false) {
  const s = BATTLE_AI_OPENING_SKILL_SECONDS_BY_PERSONALITY[combatant?.field18];
  return personalityWired && Number.isFinite(s) ? Math.max(BATTLE_AI_OPENING_SKILL_TICKS, ticksOf(s)) : BATTLE_AI_OPENING_SKILL_TICKS;
}

/** Called only at the existing legal decision gate, never from a new timer. */
export function chooseBattleAiOpeningSkill({policy, clock, launched, combatant, buckets, rng, personalityWired = false}) {
  if (policy !== BATTLE_AI_ADAPTATION_V1 || launched || clock < battleAiOpeningSkillTicks(combatant, personalityWired)
    || combatant.statusCode || combatant.pendingField24 > 0 || combatant.currentHp <= 0) return null;
  // A willingness-to-spend adaptation, NOT extra energy. Native initialization
  // still rechecks and charges the exact cost and owns target/range/locks/hits.
  const choices = [5, 6].flatMap(state => (buckets[state] ?? [])
    .filter(action => action.costField48 <= combatant.metricLimit)
    .map(action => ({state, action})));
  if (!choices.length) return null;
  const roll = rng.next(216);
  const {state, action} = choices[roll % choices.length];
  return {decision:'ACTION', state, action, roll, reserve:combatant.metricLimit,
    evidence:'OWNER_APPROVED_OPENING_SKILL_2026_10_22'};
}


// Local auto-battle roles choose among actions the individual already owns.
// State, range, timing, TP debit and contact remain with the normal battle runtime.
export function choosePartnerRoleAction({style, actor, allies, threats, styles, buckets, costs, clock, personalityWired}) {
  if (!style || actor.statusCode || actor.pendingField24 > 0 || actor.currentHp <= 0 ||
      clock < battleAiOpeningSkillTicks(actor, personalityWired) || clock < (actor.nextRoleChoice ?? 0)) return null;

  const skills = [actor.source12C, actor.source130].filter(id => Number.isFinite(costs[id]) && costs[id] <= actor.metricLimit);
  const ratio = c => c.currentHp / Math.max(1, c.maxHp);
  const living = allies.map((c, index) => ({c, index})).filter(({c}) => c.currentHp > 0 && !(c.flags9A & 2));
  const aid = (id, index) => ({decision:'TARGETED_ACTION', state:7, actionId:id, target:{index}, role:style});
  const attack = (state, action) => action ? {decision:'ACTION', state, action, role:style} : null;
  const ordinary = () => attack(4, buckets[4][0]);
  if (style === 'SUPPORT') {
    const wounded = living.filter(({c}) => ratio(c) <= 0.68).sort((a,b) => ratio(a.c) - ratio(b.c));
    if (wounded.length) {
      const heals = skills.filter(id => id >= 2 && id <= 7);
      const group = heals.filter(id => id >= 5).sort((a,b) => a-b);
      const single = heals.filter(id => id <= 4).sort((a,b) => a-b);
      const id = (wounded.length > 1 ? group.at(-1) : single.at(-1)) ?? heals.at(-1);
      if (id) return aid(id, wounded[0].index);
    }
    // A partner with a recovery skill needs its TP when it goes down.
    if (skills.some(id => id === 28 || id === 29) || skills.some(id => id >= 2 && id <= 7)) return ordinary();
  }
  if (style === 'DEFENSE' || style === 'SPEED') {
    const guard = style === 'DEFENSE';
    const id = skills.find(id => guard ? id === 12 || id === 13 : id === 14 || id === 15);
    const candidates = living.filter(({c,index}) => !c.field160 &&
      (guard ? threats[index] > 0 || ratio(c) < 0.75 : ['ATTACK','SKILL'].includes(styles[index])));
    const priority = ({c,index}) => guard ? threats[index] + 1 - ratio(c) : (styles[index] === 'ATTACK' ? 2 : 1) + ratio(c);
    candidates.sort((a,b) => priority(b) - priority(a));
    if (id && candidates.length) return aid(id,candidates[0].index);
  }
  if (style === 'ATTACK') return ordinary();
  if (style === 'SKILL') {
    const ready = [5,6].flatMap(state => buckets[state].filter(a => a.costField48 <= actor.metricLimit).map(action => ({state,action})));
    const low = actor.metricLimit * 3 < actor.metricBase;
    ready.sort((a,b) => (low ? a.action.costField48 - b.action.costField48 : 0) || b.action.power - a.action.power);
    if (ready.length) return attack(ready[0].state,ready[0].action);
  }
  return null;
}


/** The original recovery handler spends this partner's TP if it gets back up. */
export function preserveRecoveryBudget(decision, actor, buckets, costs) {
  const spend = decision.action?.costField48 ?? 0;
  if (!spend || !buckets[4]?.length) return decision;
  const recovery = [actor.source12C, actor.source130].find(id => (id === 28 || id === 29) && costs[id] <= actor.metricLimit);
  if (!recovery || actor.metricLimit - spend >= costs[recovery]) return decision;
  return {decision:'ACTION', state:4, action:buckets[4][0], role:'SUPPORT'};
}


/** Keep the personality's target on ties. Only a living, targetable opponent can replace it. */
export function choosePartnerRoleTarget(style, fallback, enemies, slots, alliesAimingAt) {
  if (style !== 'ATTACK' && style !== 'SPEED' || !enemies.length) return fallback;
  const rank = style === 'ATTACK' ? alliesAimingAt : i => 1 - slots[i].currentHp / Math.max(1,slots[i].maxHp);
  let best = enemies.includes(fallback) ? fallback : enemies[0];
  for (const enemy of enemies) if (rank(enemy) > rank(best)) best = enemy;
  return best;
}
