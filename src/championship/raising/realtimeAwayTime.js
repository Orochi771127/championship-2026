// Time away from the ranch -- OWNER_APPROVED_ADAPTATION 2026-12-18 (RANCH_AWAY_TIME_20261218, real time).
//
// NOT original behaviour. The ranch runs only on its own screen, so a partner that was asleep when the game closed
// at night started the same sleep over on every opening, and was still asleep in the afternoon. The time since the
// ranch last ran (the game closed, in the background, another screen, a hunt) is settled here in one step, at the
// pace the ranch itself keeps. Owner 2026-12-18:
//   growth            counts in full, to the end of the stage (the evolution waits for the player)
//   sleep             counts: it runs out, and the next ones come, on the ranch's own clock and 22:00-07:00 nap
//   HP, TP, stress    the slow HP recovery counts everywhere; the infirmaries and the hot spring keep treating
//   hunger            counts, but stops at the hungry bubble (satiety 2)
//   never             sickness, collapse, death, droppings, training, affection and journal rewards
import {nativeHuntSpeciesByIndex} from '../hunt/capture/nativeHuntSources.js';
import {REALTIME_RECOVERY_CAGES,REALTIME_RECOVERY_TICKS_PER_SECOND,isNightNap,localMinuteOfDay,realtimeHungerScale,
  realtimeRecoveryEffect,realtimeRecoveryTp} from '../time/realtimeClock.js';
import {normalizeNativeIndividualProfile} from './nativeIndividualProfile.js';
import {NATIVE_RAISING_LIFECYCLE_RULES as lifecycle} from './nativeRaisingLifecycle.js';
import {nativeCageConditionEffects} from './nativeRaisingOvernight.js';
import {enterNativeRaisingSleep,exitNativeRaisingSleep} from './nativeRaisingSleep.js';

/** The hungry bubble (nativeRaisingGrowth: satiety <= 2): time away makes a partner hungry, never hungrier. */
export const REALTIME_AWAY_SATIETY_FLOOR = 2;
// A sleep cycle of the youngest stage is twenty minutes and the night lays every partner down, so only the last
// day and night decide whether a partner is asleep now.
export const REALTIME_AWAY_SLEEP_MS = 24 * 3_600_000;
// nativeRaisingGrowth: 1/100 of the maximum HP every time the counter 460 passes ten units.
const HP_RECOVERY_UNITS = 11;

/**
 * Whether a stored profile is asleep. The actor's state is not saved, but field 178 is the sleep length while it
 * sleeps (30-180 units) and the time it can stay up while it is awake (360 units or more).
 */
export function nativeProfileAsleep(profile) {
  const index = profile?.fields?.['000'];
  if (!(index >= 8)) return false;
  return (profile.fields['178'] | 0) < nativeHuntSpeciesByIndex(index).field20;
}

/** The time away cut at 22:00 and 07:00 local time, oldest first: [{night, seconds}]. */
export function awaySleepSpans(fromMs, nowMs) {
  const spans = [];
  let t = Math.max(fromMs, nowMs - REALTIME_AWAY_SLEEP_MS);
  while (t < nowMs) {
    const minute = localMinuteOfDay(t), night = isNightNap(minute), turn = new Date(t);
    if (night && minute >= 12 * 60) turn.setDate(turn.getDate() + 1);
    turn.setHours(night ? 7 : 22, 0, 0, 0);
    const end = Math.min(nowMs, Math.max(t + 1000, turn.getTime()));
    spans.push({night, seconds: (end - t) / 1000});
    t = end;
  }
  return spans;
}

function settleSleep(profile, {spans, rate, asleep, canSleep, poolSlot, rng}) {
  let p = structuredClone(profile), carry = 0;
  const units = seconds => { const total = carry + seconds * rate, whole = Math.floor(total + 1e-9); carry = total - whole; return whole; };
  if (!canSleep) {
    // Carried, at work, collapsed or just woken by the player: it only grows tired, and lies down once it is free.
    // Its sleep counts as slept out: a sleep cut short would be a care mistake, and time away never adds one.
    if (asleep) p.fields['17c'] = Math.max(p.fields['17c'] | 0, p.fields['178'] | 0) >>> 0;
    const awake = asleep ? structuredClone(exitNativeRaisingSleep(p, poolSlot, rng)) : p, f = awake.fields;
    f['00c'] = Math.max(f['00c'] | 0, Math.min(f['178'] | 0, (f['00c'] | 0) + units(spans.reduce((sum, span) => sum + span.seconds, 0)))) >>> 0;
    return {profile: awake, asleep: false};
  }
  const lieDown = () => { p = structuredClone(enterNativeRaisingSleep(p, poolSlot, rng)); asleep = true; };
  const getUp = () => { p = structuredClone(exitNativeRaisingSleep(p, poolSlot, rng)); asleep = false; };
  for (const {night, seconds} of spans) {
    let left = units(seconds);
    if (night) {
      // beginNativeRaisingNap: one asleep starts its sleep again instead of waking, until the morning.
      if (!asleep) lieDown();
      p.fields['17c'] = ((p.fields['17c'] | 0) + left) % Math.max(1, p.fields['178'] | 0);
      continue;
    }
    while (left > 0) {
      const f = p.fields;
      if (asleep) {
        const step = Math.min(left, Math.max(1, (f['178'] | 0) + 1 - (f['17c'] | 0)));
        f['17c'] = ((f['17c'] | 0) + step) >>> 0; left -= step;
        if ((f['17c'] | 0) > (f['178'] | 0)) getUp();
      } else {
        const step = Math.min(left, Math.max(0, (f['178'] | 0) - (f['00c'] | 0)));
        f['00c'] = ((f['00c'] | 0) + step) >>> 0; left -= step;
        if ((f['00c'] | 0) >= (f['178'] | 0)) lieDown();
      }
    }
  }
  return {profile: p, asleep};
}

function settleHunger(f, units) {
  if ((f['008'] | 0) <= REALTIME_AWAY_SATIETY_FLOOR) return;
  const hold = Math.min(units, Math.max(0, 240 - (f['174'] | 0)));
  f['174'] = ((f['174'] | 0) + hold) >>> 0;
  if (units <= hold) return;
  const spent = (f['170'] | 0) + units - hold, satiety = (f['008'] | 0) - Math.floor(spent / 120);
  if (satiety <= REALTIME_AWAY_SATIETY_FLOOR) { f['008'] = REALTIME_AWAY_SATIETY_FLOOR; f['170'] = 0; }
  else { f['008'] = satiety; f['170'] = spent % 120; }
}

function settleRecovery(f, {units, seconds, cage, season}) {
  const maxHp = f['058'] | 0, maxTp = f['05c'] | 0;
  const heal = amount => { if (amount > 0 && (f['050'] | 0) < maxHp) f['050'] = Math.min(maxHp, (f['050'] | 0) + amount); };
  heal(Math.trunc(maxHp / 100) * Math.floor(units / HP_RECOVERY_UNITS));
  if (!REALTIME_RECOVERY_CAGES.includes(cage)) return;
  const ticks = Math.floor(seconds * REALTIME_RECOVERY_TICKS_PER_SECOND);
  for (const effect of nativeCageConditionEffects(cage, season)) {
    const steps = Math.floor(ticks / effect.interval);
    if (effect.kind === 1) {
      heal(realtimeRecoveryEffect(effect, maxHp, cage).delta * steps);
      const tp = realtimeRecoveryTp(effect, maxTp, cage) * steps;
      if (tp > 0 && (f['054'] | 0) < maxTp) f['054'] = Math.min(maxTp, (f['054'] | 0) + tp);
    } else if (effect.kind === 2 && effect.delta < 0) f['01c'] = Math.max(0, (f['01c'] | 0) + effect.delta * steps);
  }
}

/**
 * One partner after `seconds` away that end at `nowMs`. `rate` is its age units a real second (realtimeAgeRate) and
 * `units` the whole units that makes; `canSleep` is false for a partner that cannot lie down now.
 * Returns {profile, asleep}; the profile is the same object when nothing changed.
 */
export function settleRealtimeAwayTime(profile, {seconds, nowMs, units, rate, cage = 35, season = 0, canSleep = true, poolSlot = 0, rng}) {
  const index = profile.fields['000'], asleepBefore = nativeProfileAsleep(profile);
  if (!(seconds > 0)) return {profile, asleep: asleepBefore && canSleep};
  const generation = index < 8 ? 0 : nativeHuntSpeciesByIndex(index).generation, rule = lifecycle.species[index];
  let next = structuredClone(profile), asleep = false;
  // 成熟期 and later never age out; their age counter belongs to the ranch frames.
  if (generation < 4 && (index < 8 || rule)) {
    const life = index < 8 ? 60 : next.fields['04c'] ? lifecycle.extendedLife[generation] : rule.life, age = next.fields['18c'] >>> 0;
    next.fields['18c'] = Math.min(Math.max(age, life), age + units) >>> 0;
  }
  if (index >= 8 && rule) {
    settleHunger(next.fields, units * realtimeHungerScale(generation));
    settleRecovery(next.fields, {units, seconds, cage, season});
    ({profile: next, asleep} = settleSleep(next, {spans: awaySleepSpans(nowMs - seconds * 1000, nowMs), rate, asleep: asleepBefore, canSleep, poolSlot, rng}));
  }
  const same = Object.keys(next.fields).every(key => next.fields[key] === profile.fields[key])
    && Object.keys(next.narrowFields).every(key => next.narrowFields[key] === profile.narrowFields[key]);
  return {profile: same ? profile : normalizeNativeIndividualProfile(next), asleep};
}
