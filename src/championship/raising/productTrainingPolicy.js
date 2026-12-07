// Cage training on the real-time clock -- OWNER_APPROVED_ADAPTATION 2026-11-02 (awakening raising).
//
// NOT original behaviour; only the REALTIME_V1 ranch uses it (NATIVE keeps the traced writers untouched).
// - A partner trains when it enters a different cage (native), again every dwellSeconds it stays in one, and
//   once after a battle or a hunt (a minute after its last training at the earliest). Entering cages trains at
//   most once per cooldownSeconds, so moving a partner back and forth earns nothing extra.
// - Point gains (native kinds 0..10) are levelled: each point's best cage gives counterBestGain, the other
//   cages scale with it, so no family needs twice the training of another.
// - POINT_CAGE_NO_HP_20261201 (Owner 2026-12-01): a cage whose original training is a faction or race point
//   (FAMILY_UP) no longer costs HP per training, so a partner can live there and still go to battle at full HP.
//   Stat cages (STAT_UP) and resistance cages (RESIST_UP) keep the cost; food, stress and illness costs stay.
import {NATIVE_RAISING_LIFECYCLE_RULES as rules} from './nativeRaisingLifecycle.js';
import {AWAKENING_TRAINING_RULES, BURST_CONDITION_FIELDS, BURST_CONDITION_IDS} from '../contracts/productBurstEvolution.js';
import cageDefinitions from '../../data/championship/catalogs/cage-definitions.r1.json' with {type: 'json'};

/** Cage definitions that train a faction or race point: their trainings cost no HP on the real-time ranch. */
export const HP_FREE_TRAINING_CAGES = Object.freeze(cageDefinitions.records
  .filter(record => record.effect?.kind === 'FAMILY_UP').map(record => record.cageIndex));

const POINT_KINDS = 11;
/** Native training kind (0..10, field 0x100 + 4 kind) of each point condition id. */
export const TRAINING_KIND_OF_CONDITION = Object.freeze(Object.fromEntries(BURST_CONDITION_IDS.map((id, i) =>
  [id, (parseInt(BURST_CONDITION_FIELDS[i], 16) - 0x100) / 4])));

// DIAMOND_ECONOMY_20261102: the zoo (24) and the ranch (25) gave no training in the original (their
// feeding and cleaning moved to the gachapon's automation items). On the real-time ranch they train the
// beast family (kind 4) a little below the other grassland cages, with small HP / speed / bird extras.
export const PRODUCT_CAGE_PROGRAMS = Object.freeze({
  24: Object.freeze([{weight: 70, commands: [[4, 4]]}, {weight: 20, commands: [[4, 5], [21, 3]]}, {weight: 10, commands: [[6, 4]]}]
    .map(program => Object.freeze({...program, commands: Object.freeze(program.commands.map(c => Object.freeze(c)))}))),
  25: Object.freeze([{weight: 70, commands: [[4, 5]]}, {weight: 20, commands: [[4, 6], [16, 30]]}, {weight: 10, commands: [[16, 50]]}]
    .map(program => Object.freeze({...program, commands: Object.freeze(program.commands.map(c => Object.freeze(c)))})))
});
const programsOf = (cage, definition) => PRODUCT_CAGE_PROGRAMS[definition] ?? cage?.programs ?? [];

// The best single-program gain of each point kind across the cage catalog, and each cage's own best gain.
// The levelling scale reads the original programs only; recommendations include the overlay.
const gainsOf = programs => {
  const best = new Array(POINT_KINDS).fill(0);
  for (const program of programs) for (const [kind, delta] of program.commands ?? [])
    if (kind < POINT_KINDS && delta > best[kind]) best[kind] = delta;
  return best;
};
const cageGains = rules.cages.map((cage, definition) => gainsOf(programsOf(cage, definition)));
const originalGains = rules.cages.map(cage => gainsOf(cage?.programs ?? []));
const bestByKind = Array.from({length: POINT_KINDS}, (_, kind) => Math.max(0, ...originalGains.map(gains => gains[kind])));

/** Multiplier for a positive point gain of each native kind (0..10). */
export const TRAINING_POINT_SCALE = Object.freeze(bestByKind.map(best => best > 0 ? AWAKENING_TRAINING_RULES.counterBestGain / best : 1));
export function scaledPointGain(kind, delta) {
  return kind < POINT_KINDS && delta > 0 ? Math.max(1, Math.round(delta * TRAINING_POINT_SCALE[kind])) : delta;
}

/**
 * Cages that raise one point condition, best first: [{definition, gain}] with the levelled gain of one training.
 * The waiting room (35) trains nothing and is never listed.
 */
export function recommendedCages(conditionId, {limit = 3} = {}) {
  const kind = TRAINING_KIND_OF_CONDITION[conditionId];
  if (!Number.isInteger(kind)) return Object.freeze([]);
  return Object.freeze(cageGains.map((gains, definition) => ({definition, gain: scaledPointGain(kind, gains[kind])}))
    .filter(entry => entry.definition !== 35 && entry.gain > 0)
    .sort((a, b) => b.gain - a.gain || a.definition - b.definition).slice(0, limit).map(entry => Object.freeze(entry)));
}

// PARTNER_STATS_BUDGET_20261201 (Owner 2026-12-01: resistances fold into defence): on the real-time ranch every
// resistance gain (native kinds 11..15) also trains defence (kind 19) by the same amount. The resistance itself still
// rises, for the auto battle and the 3v3 element tag.
const RESIST_KINDS = new Set([11, 12, 13, 14, 15]);
const DEFENCE_KIND = 19;
const withDefence = (program) => {
  const extra = program.commands.filter(([kind, delta]) => RESIST_KINDS.has(kind) && delta > 0).map(([, delta]) => [DEFENCE_KIND, delta]);
  return extra.length ? Object.freeze({...program, commands: Object.freeze([...program.commands, ...extra].map(c => Object.freeze([...c])))}) : program;
};
/** Every cage's real-time programs: the product overlay or the original, with resistance gains also training defence. */
export const REALTIME_CAGE_PROGRAMS = Object.freeze(Object.fromEntries(rules.cages.map((cage, definition) => {
  const programs = programsOf(cage, definition), folded = programs.map(withDefence);
  // A cage with no resistance gain keeps its own (frozen) program list.
  return [definition, folded.every((program, i) => program === programs[i]) ? programs : Object.freeze(folded)];
})));

export const TRAINING_COOLDOWN_FRAMES = AWAKENING_TRAINING_RULES.cooldownSeconds * 60;
export const TRAINING_DWELL_FRAMES = AWAKENING_TRAINING_RULES.dwellSeconds * 60;
/** The policy the REALTIME_V1 ranch passes to its actors (dueMinimumFrames: the after-match minimum). */
export const REALTIME_TRAINING_POLICY = Object.freeze({cooldownFrames: TRAINING_COOLDOWN_FRAMES, dwellFrames: TRAINING_DWELL_FRAMES,
  dueMinimumFrames: AWAKENING_TRAINING_RULES.afterMatchMinimumSeconds * 60, pointScale: TRAINING_POINT_SCALE,
  cagePrograms: REALTIME_CAGE_PROGRAMS, hpFreeCages: HP_FREE_TRAINING_CAGES});

/**
 * One frame of a partner's real-time training clock (fields on the actor: trainingCooldown, trainingDwell,
 * trainingDue). True when a training is due now: after a battle or hunt (at least dueMinimumFrames after the last
 * training), or after dwellFrames in a training cage while healthy.
 */
export function realtimeTrainingDue(actor, policy, {healthy, trainingCage}) {
  if (actor.trainingCooldown > 0) actor.trainingCooldown--;
  actor.trainingDwell = (actor.trainingDwell ?? 0) + 1;
  return Boolean((actor.trainingDue && policy.cooldownFrames - (actor.trainingCooldown | 0) >= policy.dueMinimumFrames)
    || (actor.trainingDwell >= policy.dwellFrames && trainingCage && healthy));
}
/** A training started: the cooldown and the dwell period start over. */
export function beginRealtimeTraining(actor, policy) { actor.trainingCooldown = policy.cooldownFrames; actor.trainingDwell = 0; actor.trainingDue = false; }
/** Whether entering a different cage trains now (not during the cooldown). */
export function cageEntryTrains(actor) { return !(actor.trainingCooldown > 0); }
