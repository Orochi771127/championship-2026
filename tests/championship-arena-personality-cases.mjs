// ARENA_PERSONALITY_20261201: personality as a 3v3 play style (trial rules), the rank-led AI and the resistance cut.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { ARENA_PERSONALITY_IDS, arenaPersonality, arenaPersonalityNow, rivalPersonalityIndex }
  from "../src/championship/modes/dataArena/dataArenaPersonality.js";
import { arenaPartnerProfile, ARENA_RESIST_AXES } from "../src/championship/contracts/productArenaProfile.js";

const TEAM = { partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard" };
const all = (p) => Object.fromEntries(Object.values(TEAM).map((id) => [id, p]));
const sim = (cfg = {}) => createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, seed: 101, relayRules: "pb", relayRivalDraft: false, ...cfg });

test("eight personalities in native order; unknown reads as 坦率; the low-HP turn only below its line", () => {
  assert.deepEqual(ARENA_PERSONALITY_IDS, ["STRAIGHT", "WILFUL", "HASTY", "EASYGOING", "HOTBLOOD", "CALM", "BOLD", "TIMID"]);
  assert.equal(arenaPersonality(8).id, "STRAIGHT");
  assert.equal(arenaPersonality(null).id, "STRAIGHT");
  const timid = arenaPersonality(7);
  assert.equal(arenaPersonalityNow(timid, 0.9).hold, 320);
  assert.equal(arenaPersonalityNow(timid, 0.2).hold, 460, "膽小 runs further once hurt");
  for (const id of ARENA_PERSONALITY_IDS) {
    const p = arenaPersonality(ARENA_PERSONALITY_IDS.indexOf(id));
    // A style, never a stat: no damage, speed or TP knob exists.
    assert.ok(!("damage" in p) && !("speed" in p) && !("tp" in p), id);
  }
});

test("a rival's personality comes from the match seed: the same on a replay, different across matches, no RNG drawn", () => {
  assert.equal(rivalPersonalityIndex(101, 0), rivalPersonalityIndex(101, 0));
  const seen = new Set(Array.from({ length: 40 }, (_, i) => rivalPersonalityIndex(1000 + i * 7, i % 3)));
  assert.ok(seen.size >= 6, `${seen.size} different personalities over 40 matches`);
  const a = sim(), b = sim();
  for (let f = 0; f < 240; f++) { a.step({}); b.step({}); }
  assert.ok(a.getState().rivals[0].persona, "a trial rival has a personality");
  assert.equal(a.getState().rivals[0].persona.id, b.getState().rivals[0].persona.id);
  assert.equal(a.getSnapshot().relay.rivalPersonality, a.getState().rivals.find((r) => r.active && r.hp > 0)?.persona?.id ?? null);
  // The classic rules keep no personality.
  const classic = sim({ relayRules: "classic" }); for (let f = 0; f < 240; f++) classic.step({});
  assert.equal(classic.getState().rivals[0].persona ?? null, null);
});

test("manual play is untouched: the player's own personality changes nothing it does by itself", () => {
  const run = (p) => { const s = sim({ controlMode: "MANUAL", relayPersonalities: all(p) }); for (let f = 0; f < 600; f++) s.step({}); const P = s.getState().player; return [Math.round(P.x), Math.round(P.y), P.hp]; };
  assert.deepEqual(run(4), run(0));
  assert.deepEqual(run(7), run(0));
});

test("auto play: 任性 keeps to its two favourite moves; the difference in where hot-blooded and timid fighters stand is plain", () => {
  // 任性: every kit move it casts is one of its own first two (the ultimate and the basic are not kit moves).
  const outside = (p) => {
    const s = sim({ controlMode: "AUTO", relayPersonalities: all(p) }); let off = 0, kitCasts = 0, was = false;
    for (let f = 0; f < 60 * 40; f++) { s.step({}); const st = s.getState(), P = st.player; for (const r of st.rivals) r.persona = null;
      if (P.cast && !was) { const id = P.cast.moveId ?? P.cast.id; const at = P.kit?.moves?.indexOf(id) ?? -1; if (at >= 0) { kitCasts++; if (at >= 2) off++; } }
      was = Boolean(P.cast); }
    return { off, kitCasts };
  };
  const wilful = outside(1), straight = outside(0);
  assert.ok(wilful.kitCasts > 0 && wilful.off === 0, `任性 cast ${wilful.off} of ${wilful.kitCasts} kit moves outside its two favourites`);
  assert.ok(straight.off > 0, "坦率 does use its third and fourth moves");
  const near = (p) => {
    let n = 0, frames = 0;
    for (const seed of [101, 118, 135]) {
      const s = sim({ controlMode: "AUTO", seed, relayPersonalities: all(p) });
      for (let f = 0; f < 60 * 45; f++) { s.step({}); const st = s.getState(); for (const r of st.rivals) r.persona = arenaPersonality(p);
        if (st.tournament?.status !== "FIGHT") continue; const R = st.rivals.find((r) => r.active && r.hp > 0); if (!R) continue;
        frames++; if (Math.hypot(st.player.x - R.x, st.player.y - R.y) < 200) n++; }
    }
    return n / frames;
  };
  const hot = near(4), timid = near(7);
  assert.ok(hot > timid * 1.5, `熱血 spends ${(hot * 100).toFixed(0)} % of the fight close, 膽小 ${(timid * 100).toFixed(0)} %`);
});

test("difficulty chips are gone: the screen reads the tamer rank and passes the AI skill", () => {
  const screen = fs.readFileSync(new URL("../src/championship/app/dataArenaScreen.js", import.meta.url), "utf8");
  assert.ok(!screen.includes("da-tactical-bar__diff"), "no difficulty chips");
  assert.ok(screen.includes("? arenaAiSkill() : null") && screen.includes("relayPersonalities: typeof relayTrial"));
  // The skill reaches the trial rival's choices (dodge, guard, move noise): the same seed plays out differently.
  // It shows only once a dodge or guard roll falls between the two skills: for this team mostly after 30 s.
  const trace = (skill, seed = 101) => { const s = sim({ controlMode: "AUTO", seed, relayAiSkill: skill }); const xs = []; for (let f = 0; f < 60 * 45; f++) { s.step({}); if (f % 60 === 0) xs.push(Math.round(s.getState().rivals[0].x)); } return xs.join(","); };
  assert.ok([101, 118, 135].some((seed) => trace(0.55, seed) !== trace(1, seed)), "a low-rank and a top-rank rival play differently");
  assert.equal(trace(1), trace(1), "and the same rank plays the same on a replay");
});

test("a raised resistance shows in the 3v3 profile (each takes up to 10 % off its two elements)", () => {
  const fields = { "070": 30, "0d8": 40, "0dc": 20 }; // heat: value 30 between 20 and 40
  const p = arenaPartnerProfile({ fields, generation: 3 });
  assert.deepEqual(Object.keys(p.resist), ARENA_RESIST_AXES);
  assert.equal(p.resist.HEAT, 0.5);
  assert.equal(p.resist.COLD, 0);
});
