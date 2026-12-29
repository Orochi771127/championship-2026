// Two fighters of the 3v3 on open floor who cast at each other, step by step: what the tests of moves that meet are made of.
import assert from "node:assert/strict";
import { createDataArenaSimulation } from "../../src/championship/modes/dataArena/dataArenaSimulation.js";

/** `late`: how many steps the second one waits. as: { move: the way it is shown }. */
export function meet({ mine, theirs, gap = 210, angle = 0, late = 0, by = "player", frames = 240, setup = null, at = [600, 480], as = {} }) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard",
    controlMode: "MANUAL", seed: 5, relayRules: "pb", relayRivalDraft: false });
  for (let i = 0; i < 200; i++) sim.step({});
  const st = sim.getState(), P = st.player, R = st.rivals[0]; st.reviewPuppetRivals = true;
  for (const b of [P, R]) Object.assign(b, { vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, followThrough: 0, playOut: 0, cooldowns: {}, energy: 100,
    invulnerable: 0, hitstun: 0, guardTimer: 0, tagShield: 0, ccImmune: 0, maxHp: 9000, hp: 9000 });
  const c = Math.cos(angle) * gap / 2, s = Math.sin(angle) * gap / 2;
  P.x = at[0] - c; P.y = at[1] - s; R.x = at[0] + c; R.y = at[1] + s; sim.drainEvents();
  const [me, foe] = by === "player" ? [P, R] : [R, P], events = [], heads = [];
  for (const [id, way] of Object.entries(as)) sim.internals.reactions?.showAs(id, way);
  for (let f = 0; f < frames; f++) {
    if (f === Math.max(0, -late)) assert.ok(sim.internals.beginCast(me, mine, foe.x, foe.y), mine);
    if (f === Math.max(0, late)) assert.ok(sim.internals.beginCast(foe, theirs, me.x, me.y), theirs);
    setup?.(f, { sim, st, me, foe });
    sim.step({});
    if (st.duel) heads.push({ f, s: st.duel.s, x: st.duel.x, y: st.duel.y, phase: st.duel.phase });
    for (const e of sim.drainEvents()) events.push({ ...e, f });
  }
  const took = (body) => events.filter((e) => e.type === (body === P ? "PLAYER_HIT" : "RIVAL_HIT"));
  return { events, heads, st, me, foe, mineTook: took(me), theirsTook: took(foe), of: (kind) => events.filter((e) => e.type === "REACTION" && e.kind === kind) };
}
