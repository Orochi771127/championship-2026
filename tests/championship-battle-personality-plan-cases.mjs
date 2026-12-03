// BATTLE_PERSONALITY_20261201: personality in the ordinary (native) auto battle - the original wiring in title and
// password matches, the personality's own plan when the player set none, and a personality-timed first skill.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createChampionshipStandaloneApp } from "../src/championship/app/championshipStandaloneApp.js";
import { BATTLE_PERSONALITY_POLICY_PROFILE } from "../src/championship/app/battleRosterSource.js";
import { battleAiOpeningSkillTicks, BATTLE_AI_OPENING_SKILL_TICKS, BATTLE_AI_OPENING_SKILL_SECONDS_BY_PERSONALITY }
  from "../src/championship/battle/battleAiAdaptation.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
function app(clockPolicy) {
  const data = new Map(), storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) };
  return createChampionshipStandaloneApp({ storage, locks: null, cages: read("docs/contracts/championship/raising-home-presentation.v1.json").cages,
    catalog: read("src/data/championship/catalogs/creature-species.r1.json"), clockPolicy,
    rngClock: () => ({ hour: 13, minute: 20, second: 50 }), now: () => "2026-12-01T00:00:00.000Z" });
}

test("title and password matches run the original personality wiring; the link battle keeps the baseline", () => {
  const main = readFileSync(new URL("../src/championship/app/main.js", import.meta.url), "utf8");
  assert.match(main, /mode:1, battleType:0,playerIndividuals:party\.individuals,rng:rngPreparation\.rng,\s*personalityPolicy:FREE_PRACTICE_PERSONALITY_POLICY/);
  assert.match(main, /mode:4,battleType:0,[^\n]*\n\s*personalityPolicy:FREE_PRACTICE_PERSONALITY_POLICY/);
  assert.doesNotMatch(main, /mode:3,battleType:0[^)]*personalityPolicy/);
});

test("the first skill waits by personality only under the personality wiring", () => {
  assert.deepEqual(BATTLE_AI_OPENING_SKILL_SECONDS_BY_PERSONALITY, [5, 5, 5, 8, 5, 8, 5, 6]);
  const calm = battleAiOpeningSkillTicks({ field18: 5 }, true), timid = battleAiOpeningSkillTicks({ field18: 7 }, true);
  assert.ok(calm > timid && timid > BATTLE_AI_OPENING_SKILL_TICKS, "cautious personalities wait longer");
  // Never earlier than the original five seconds (the battle's 3D effects are still loading before then).
  for (let p = 0; p < 8; p++) assert.ok(battleAiOpeningSkillTicks({ field18: p }, true) >= BATTLE_AI_OPENING_SKILL_TICKS);
  assert.equal(battleAiOpeningSkillTicks({ field18: 0 }, true), BATTLE_AI_OPENING_SKILL_TICKS, "坦率 keeps the five seconds");
  assert.equal(battleAiOpeningSkillTicks({ field18: 5 }, false), BATTLE_AI_OPENING_SKILL_TICKS, "baseline battles are unchanged");
});

test("real-time clock: a partner with no plan fights by its personality; a chosen ノーマルアタック is kept", async () => {
  const rt = app("REALTIME_V1");
  try {
    await rt.newGame();
    const id = rt.getRaisingInstances()[0]?.instanceId;
    assert.ok(id, "a partner exists");
    const personality = rt.getPartnerPersonality(id);
    assert.equal(rt.getBattleTactic(id), BATTLE_PERSONALITY_POLICY_PROFILE[personality] ?? 1);
    assert.equal(rt.setBattleTactic(id, 1).ok, true);
    assert.equal(rt.getBattleTactic(id), 1, "the player's own choice beats the personality");
  } finally { await rt.dispose(); }
  const native = app(undefined);
  try {
    await native.newGame();
    const id = native.getRaisingInstances()[0]?.instanceId;
    assert.equal(native.getBattleTactic(id), 1, "the native clock keeps the old default");
  } finally { await native.dispose(); }
});
