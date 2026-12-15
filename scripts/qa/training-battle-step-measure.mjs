// TRAINING_BATTLE_STEP_20261213: what a stat trained to its upper bound is worth in the ordinary (native) auto battle.
// Practice matches, three of one species a side, same individuals and seeds for every row; side A trains the named
// stats to their bound (and so stands one curve step higher there), side B stays untrained.
// A run of 20 seeds on three species takes about 25 minutes (some four seconds a battle).
// Usage: node scripts/qa/training-battle-step-measure.mjs [seeds=24] [speciesIndex,...]
import { createBattleRuntime } from "../../src/championship/app/battleRuntime.js";
import { createNativeHuntIndividual } from "../../src/championship/hunt/capture/nativeHuntIndividual.js";
import { nativeHuntSpeciesByIndex } from "../../src/championship/hunt/capture/nativeHuntSources.js";
import { nativeIndividualProfile } from "../../src/championship/raising/nativeIndividualProfile.js";
import { trainingBattleProfile, TRAINING_BATTLE_STATS } from "../../src/championship/contracts/productPartnerStats.js";
import { GRADE_STATS } from "../../src/championship/contracts/productLineFusion.js";

const SEEDS = Number(process.argv[2] ?? 24);
const SPECIES = (process.argv[3] ?? "34,90,150,217").split(",").map(Number);
const ROWS = [[], ["ATK"], ["DEF"], ["WIS"], ["SPD"], ["ATK", "DEF"], ["WIS", "SPD"]];
const hex = (n) => n.toString(16).padStart(3, "0");

function individual(id, speciesIndex, trained) {
  const p = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({ species: nativeHuntSpeciesByIndex(speciesIndex), rng: { next: () => 11 } })));
  for (const entry of TRAINING_BATTLE_STATS) {
    if (!trained.includes(entry.id)) continue;
    p.fields[GRADE_STATS[entry.stat].key] = p.fields[hex(0xa8 + entry.stat * 8)];
  }
  return { instanceId: id, nativeProfile: trainingBattleProfile(p), tactic: 1 };
}
function run(speciesIndex, trained, seed) {
  const rt = createBattleRuntime({ mode: 5, battleType: 0, seed, personalityPolicy: "ORIGINAL", aiPolicy: "IMPROVED_V1",
    playerIndividuals: [0, 1, 2].map((i) => individual(`A${i}`, speciesIndex, trained)),
    opponentIndividuals: [0, 1, 2].map((i) => individual(`B${i}`, speciesIndex, [])) });
  try {
    rt.choosePracticeBattle({ arenaIndex: 7 }); const src = rt.startMatch(); let ticks = 0;
    for (; ticks < 60000 && !src.getView().outcome.ended; ticks++) src.tick();
    const view = src.getView(), hp = (from) => view.combatants?.slice(from, from + 3).reduce((a, c) => a + Math.max(0, c?.currentHp ?? 0), 0) ?? 0;
    return { ticks, verdict: String(view.outcome.verdict), ownHp: hp(0), foeHp: hp(3) };
  } finally { rt.dispose(); }
}
const sample = run(SPECIES[0], [], 21); console.error("sample", JSON.stringify(sample));
console.log("species  trained      A wins  draws  ticks");
for (const speciesIndex of SPECIES) {
  for (const trained of ROWS) {
    const rs = Array.from({ length: SEEDS }, (_, i) => run(speciesIndex, trained, 21 + i * 2));
    const wins = rs.filter((r) => /ZERO|PLAYER|WIN/.test(r.verdict)).length, verdicts = {};
    for (const r of rs) verdicts[r.verdict] = (verdicts[r.verdict] ?? 0) + 1;
    console.log(`${String(speciesIndex).padStart(4)}  ${(trained.join("+") || "none").padEnd(9)}  ${String(wins).padStart(3)}/${SEEDS}  ${JSON.stringify(verdicts)}  ${Math.round(rs.reduce((a, r) => a + r.ticks, 0) / rs.length)}`);
  }
}
