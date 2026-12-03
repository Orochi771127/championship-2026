// PARTNER_STATS_BUDGET_20261201: grade = individual values (bounds shift), 100 training points (50 a stat),
// resistances also train defence, and the 3v3 sees the grade.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createNativeHuntIndividual } from "../src/championship/hunt/capture/nativeHuntIndividual.js";
import { nativeHuntSpeciesByIndex } from "../src/championship/hunt/capture/nativeHuntSources.js";
import { applyPartnerStatRules, partnerTrainingPoints, partnerStatShares, nativeStatBounds, gradeStatShift, TRAINING_BUDGET }
  from "../src/championship/contracts/productPartnerStats.js";
import { arenaPartnerProfile } from "../src/championship/contracts/productArenaProfile.js";
import { REALTIME_CAGE_PROGRAMS, PRODUCT_CAGE_PROGRAMS } from "../src/championship/raising/productTrainingPolicy.js";
import { NATIVE_RAISING_LIFECYCLE_RULES } from "../src/championship/raising/nativeRaisingLifecycle.js";

const require = createRequire(import.meta.url);
const hunt = require("../src/data/championship/catalogs/hunt-entry.r1.json");
const hex = (n) => n.toString(16).padStart(3, "0");
const STAT_KEYS = ["058", "05c", "060", "064", "068", "06c"];
const fresh = (index) => ({ version: 1, fields: createNativeHuntIndividual({ species: nativeHuntSpeciesByIndex(index), rng: { next: () => 0 } }).fields });
const grade = (id, q) => ({ grade: id, q: Array(6).fill(q) });
function raised(profile, shares) {
  const f = { ...profile.fields };
  shares.forEach((share, i) => {
    const upper = f[hex(0xa8 + i * 8)], lower = f[hex(0xac + i * 8)], unit = i === 0 ? 10 : 1;
    f[STAT_KEYS[i]] = lower + Math.floor(share * (upper - lower) / unit) * unit;
  });
  f["050"] = f["058"]; f["054"] = f["05c"];
  return { ...profile, fields: f };
}

test("every catchable species: the grade shift is recognised, idempotent and reversible", () => {
  let checked = 0;
  for (const entry of hunt.species) {
    let profile; try { profile = fresh(entry.speciesIndex); } catch { continue; }
    const s = grade("S", 100), shifted = applyPartnerStatRules(profile, s);
    assert.notEqual(shifted, profile, `species ${entry.speciesIndex} shifts`);
    assert.equal(applyPartnerStatRules(shifted, s), shifted, "applying it again changes nothing");
    assert.deepEqual(applyPartnerStatRules(shifted, null).fields, profile.fields, "no grade puts it back");
    checked++;
  }
  assert.ok(checked > 150, `${checked} species`);
});

test("grade = individual values: a fully trained S stays about 15 % above a fully trained C of its species", () => {
  const base = fresh(121);
  const top = (g) => applyPartnerStatRules(raised(applyPartnerStatRules(base, g), [1, 1, 0, 0, 0, 0]), g).fields;
  const c = top(grade("C", 0)), s = top(grade("S", 100)), ur = top(grade("UR", 120));
  const native = nativeStatBounds(121, 0);
  assert.equal(c["058"], native.upper, "C at 0 quality tops out at the species' own ceiling");
  assert.ok(s["058"] / c["058"] > 1.13 && s["058"] / c["058"] <= 1.151, `S HP ${s["058"]} vs C ${c["058"]}`);
  assert.ok(ur["058"] > s["058"], "UR above S");
  assert.equal(gradeStatShift(null, 0, 1000), 0);
  // The shift is not training: a shifted partner at its new floor still has 0 points.
  assert.equal(partnerTrainingPoints(applyPartnerStatRules(base, grade("S", 100)).fields).total, 0);
});

test("training budget: 50 a stat, 100 in all; going over scales every stat back, so one stat grows at the others' cost", () => {
  const base = fresh(121);
  const two = applyPartnerStatRules(raised(base, [1, 0, 1, 0, 0, 0]));
  assert.deepEqual(partnerTrainingPoints(two.fields).points, [50, 0, 50, 0, 0, 0]);
  assert.equal(partnerTrainingPoints(two.fields).total, TRAINING_BUDGET.total);
  // Train speed on top of a full budget: everything scales to 100 total and speed holds its share.
  const more = applyPartnerStatRules(raised(two, [1, 0, 1, 0, 0, 0.5]));
  const pts = partnerTrainingPoints(more.fields);
  assert.ok(pts.total <= 100 && pts.total >= 97, `total ${pts.total}`);
  assert.ok(pts.points[0] < 50 && pts.points[2] < 50 && pts.points[5] > 15, pts.points.join("/"));
  // An old save with every stat at 80 % comes back as a balanced 100.
  const old = applyPartnerStatRules(raised(base, [0.8, 0.8, 0.8, 0.8, 0.8, 0.8]));
  const shares = partnerStatShares(old.fields);
  assert.ok(Math.abs(shares.reduce((a, b) => a + b, 0) * 50 - 100) < 2, "scaled back to about 100 points");
  assert.ok(Math.max(...shares) - Math.min(...shares) < 0.06, "its direction kept");
  assert.ok(old.fields["050"] <= old.fields["058"] && old.fields["054"] <= old.fields["05c"], "current HP and TP never above the new maximum");
  assert.equal(applyPartnerStatRules(old), old, "a partner inside the budget is left alone");
});

test("resistance gains also train defence on the real-time ranch; other programs are unchanged", () => {
  for (const [definition, programs] of Object.entries(REALTIME_CAGE_PROGRAMS)) {
    const original = PRODUCT_CAGE_PROGRAMS[definition] ?? NATIVE_RAISING_LIFECYCLE_RULES.cages[definition].programs;
    programs.forEach((program, i) => {
      const resist = original[i].commands.filter(([k, d]) => k >= 11 && k <= 15 && d > 0);
      const extra = program.commands.slice(original[i].commands.length);
      assert.deepEqual(extra.map((c) => [...c]), resist.map(([, d]) => [19, d]), `cage ${definition} program ${i}`);
    });
  }
  // The desert's main program: heat +3, cold -3, and now defence +3.
  assert.deepEqual(REALTIME_CAGE_PROGRAMS[19][0].commands.map((c) => [...c]), [[11, 3], [12, -3], [19, 3]]);
});

test("the 3v3 sees the grade: the same raising fights harder on an S than on a C", () => {
  const fields = applyPartnerStatRules(raised(fresh(121), [1, 0, 0, 0, 0, 1])).fields;
  const c = arenaPartnerProfile({ fields, generation: 3, grade: grade("C", 0) });
  const s = arenaPartnerProfile({ fields, generation: 3, grade: grade("S", 100) });
  assert.equal(c.life, 1.25);
  assert.ok(Math.abs(s.life / c.life - 1.15) < 1e-3 && Math.abs(s.speed / c.speed - 1.15) < 1e-3);
  assert.deepEqual(arenaPartnerProfile({ fields, generation: 3 }), c, "no grade reads as quality 0");
});

test("review fixes: a gachapon boost above the upper bound survives the shift and the budget; the readout never tops 100", () => {
  const base = applyPartnerStatRules(raised(fresh(121), [1, 0, 1, 0, 0, 0]));
  const upper = base.fields["0b8"]; // attack's upper bound (0xa8 + 2 * 8)
  const boosted = { ...base, fields: { ...base.fields, "060": upper + 7 } };
  const over = raised(base, [1, 0, 1, 0, 0, 0.6]); // 130 points
  const ruled = applyPartnerStatRules({ ...over, fields: { ...over.fields, "060": over.fields["0b8"] + 7 } });
  assert.equal(ruled.fields["060"] - applyPartnerStatRules(over).fields["060"], 7, "the +7 boost rides on top after the budget scaled");
  const s = applyPartnerStatRules(boosted, grade("S", 100));
  assert.equal(s.fields["060"] - s.fields["0b8"], 7, "and after the grade shift");
  const even = applyPartnerStatRules(raised(fresh(121), Array(6).fill(1 / 3)));
  const readout = partnerTrainingPoints(even.fields);
  assert.ok(readout.total <= 100 && readout.points.every((p) => p <= 50), readout.points.join("/"));
});
