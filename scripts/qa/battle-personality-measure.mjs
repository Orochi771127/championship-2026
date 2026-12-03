// BATTLE_PERSONALITY_20261201: how differently the eight personalities fight the ordinary (native) auto battle.
// Practice matches, ORIGINAL wiring; the player's three share one personality and the plan that personality gives;
// the opponents are 坦率 on ノーマルアタック. Same species, stats and seeds for every row.
// Usage: node scripts/qa/battle-personality-measure.mjs [seeds=8]
import { createBattleRuntime } from "../../src/championship/app/battleRuntime.js";
import { BATTLE_PERSONALITY_POLICY_PROFILE } from "../../src/championship/app/battleRosterSource.js";
import { createNativeHuntIndividual } from "../../src/championship/hunt/capture/nativeHuntIndividual.js";
import { nativeHuntSpeciesByIndex } from "../../src/championship/hunt/capture/nativeHuntSources.js";
import { nativeIndividualProfile } from "../../src/championship/raising/nativeIndividualProfile.js";

const SEEDS = Number(process.argv[2] ?? 8);
const ZH = ["坦率", "任性", "急躁", "悠閒", "熱血", "冷靜", "大膽", "膽小"], PLAN = ["必殺", "普通", "支援"];
function individual(id, personality, tactic) {
  const p = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({ species: nativeHuntSpeciesByIndex(217), rng: { next: () => 11 } })));
  p.fields["018"] = personality; p.fields["050"] = p.fields["058"] = 3000; p.fields["054"] = p.fields["05c"] = 400;
  return { instanceId: id, nativeProfile: p, tactic };
}
function run(personality, seed) {
  const plan = BATTLE_PERSONALITY_POLICY_PROFILE[personality];
  const rt = createBattleRuntime({ mode: 5, battleType: 0, seed, personalityPolicy: "ORIGINAL", aiPolicy: "IMPROVED_V1",
    playerIndividuals: [0, 1, 2].map((i) => individual(`A${i}`, personality, plan)), opponentIndividuals: [0, 1, 2].map((i) => individual(`B${i}`, 0, 1)) });
  try {
    rt.choosePracticeBattle({ arenaIndex: 7 }); const src = rt.startMatch(); let ticks = 0;
    for (; ticks < 60000 && !src.getView().outcome.ended; ticks++) src.tick();
    const d = rt.getPersonalityDiagnostics(), own = d.decisions.filter((x) => x.slot < 3);
    const by = (f) => own.filter(f).length;
    return { ticks, win: src.getView().outcome.verdict, temper: d.slots.filter((s) => s && s.slot < 3).reduce((a, s) => a + s.temper, 0),
      decisions: own.length, actions: by((x) => x.decision === "ACTION"), states: own.reduce((m, x) => (m[x.state] = (m[x.state] ?? 0) + 1, m), {}) };
  } finally { rt.dispose(); }
}
const first = run(0, 21); console.error("sample", JSON.stringify(first).slice(0, 300));
console.log("性格  打法  脾氣觸發/場  決策/場  出招/場  決策分布(state:次)  勝/場  長度(tick)");
for (let p = 0; p < 8; p++) {
  const rs = Array.from({ length: SEEDS }, (_, i) => run(p, 21 + i * 2));
  const avg = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
  const states = {}; for (const r of rs) for (const [k, v] of Object.entries(r.states)) states[k] = (states[k] ?? 0) + v / rs.length;
  const wins = rs.filter((r) => /ZERO/.test(String(r.win))).length / rs.length;
  console.log(`${ZH[p]}  ${PLAN[BATTLE_PERSONALITY_POLICY_PROFILE[p]]}  ${avg("temper").toFixed(1).padStart(5)}  ${avg("decisions").toFixed(0).padStart(5)}  ${avg("actions").toFixed(0).padStart(5)}  ${Object.entries(states).map(([k, v]) => `${k}:${v.toFixed(0)}`).join(" ")}  ${wins.toFixed(2)}  ${avg("ticks").toFixed(0)}`);
}
