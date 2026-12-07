// ARENA_PERSONALITY_20261201: measure how differently the eight personalities play the trial 3v3.
// The player's three fight in AUTO with one personality; the rivals keep a neutral one. Same seeds for every row.
// Usage: node scripts/qa/arena-personality-measure.mjs [matches=12] [seconds=60]
import { createDataArenaSimulation } from "../../src/championship/modes/dataArena/dataArenaSimulation.js";
import { ARENA_PERSONALITY_IDS, arenaPersonality } from "../../src/championship/modes/dataArena/dataArenaPersonality.js";

const MATCHES = Number(process.argv[2] ?? 12), SECONDS = Number(process.argv[3] ?? 60), MIRROR = process.argv[4] === "mirror";
const TEAM = { partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard" };
const ZH = ["坦率", "任性", "急躁", "悠閒", "熱血", "冷靜", "大膽", "膽小"];

function play(personality, seed) {
  const relayPersonalities = Object.fromEntries(Object.values(TEAM).map((id) => [id, personality]));
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, controlMode: "AUTO", seed, relayRules: "pb",
    relayRivalDraft: false, relayPersonalities });
  const m = { near: 0, far: 0, radial: 0, lastD: null, frames: 0, dist: 0, lowFrames: 0, lowDist: 0, casts: 0, dashes: 0, guards: 0, perfect: 0, moves: new Set(), wasCasting: false };
  for (let f = 0; f < 60 * (SECONDS + 8); f++) {
    sim.step({});
    const st = sim.getState();
    if (!MIRROR) for (const r of st.rivals) r.persona = null;
    else for (const r of st.rivals) r.persona = arenaPersonality(personality);
    for (const e of sim.drainEvents()) {
      if (e.type === "DASH" && !e.lunge) m.dashes++;
      if (e.type === "GUARD_START" && e.side === "player") m.guards++;
      if (e.type === "PERFECT_DODGE") m.perfect++;
    }
    if (st.tournament?.status !== "FIGHT") continue;
    const P = st.player, R = st.rivals.find((r) => r.active && r.hp > 0);
    if (!R || P.hp <= 0) continue;
    const d = Math.hypot(P.x - R.x, P.y - R.y);
    if (m.lastD !== null) m.radial += (m.lastD - d) * 60; m.lastD = d;
    m.frames++; m.dist += d; if (d < 200) m.near++; if (d > 450) m.far++;
    if (P.hp / P.maxHp < 0.35) { m.lowFrames++; m.lowDist += d; }
    if (P.cast && !m.wasCasting) { m.casts++; m.moves.add(P.cast.moveId ?? P.cast.id); }
    m.wasCasting = Boolean(P.cast);
    if (m.frames >= 60 * SECONDS) break;
  }
  const min = m.frames / 3600 || 1;
  return { near: m.near / (m.frames || 1), far: m.far / (m.frames || 1), radial: m.radial / (m.frames || 1), dist: m.dist / (m.frames || 1), lowDist: m.lowFrames > 30 ? m.lowDist / m.lowFrames : null, casts: m.casts / min,
    dashes: m.dashes / min, guards: m.guards / min, perfect: m.perfect / min, moves: m.moves.size };
}

const rows = ARENA_PERSONALITY_IDS.map((id, index) => {
  const runs = Array.from({ length: MATCHES }, (_, i) => play(index, 101 + i * 17));
  const avg = (k) => { const v = runs.map((r) => r[k]).filter((x) => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  return { id, zh: ZH[index], radial: avg("radial"), near: avg("near"), far: avg("far"), dist: avg("dist"), lowDist: avg("lowDist"), casts: avg("casts"), dashes: avg("dashes"), guards: avg("guards"),
    perfect: avg("perfect"), moves: avg("moves") };
});
const f = (v, d = 0) => v === null ? "  -  " : v.toFixed(d).padStart(5);
console.log(MIRROR ? "鏡像（雙方同性格）" : "對手中性");
console.log("性格       近身% 遠離% 平均距離 殘血距離 出招/分 衝刺/分 防禦/分 完美閃/分 用招種類");
for (const r of rows) console.log(`${r.zh} ${r.id.padEnd(9)} ${f(r.near*100)} ${f(r.far*100)} ${f(r.dist)}   ${f(r.lowDist)}   ${f(r.casts, 1)}   ${f(r.dashes, 1)}   ${f(r.guards, 1)}   ${f(r.perfect, 1)}    ${f(r.moves, 1)}`);
