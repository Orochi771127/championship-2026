// Hunt herds -- OWNER_APPROVED_ADAPTATION 2026-11-17 (LINE_FUSION_TAMER_TALENTS_DESIGN_20261117, plan section 5).
//
// NOT original behaviour. The native generation avoids repeating a species, so most species show a single
// partner and same-line fusion has nothing to catch twice. After the native encounter (and the rare lure) is
// built, the product adds more partners of species that are ALREADY out:
//
//   added = clamp(round(native count x 2), 12, 20), and never past 32 partners in all
//
// HUNT_SPAWN_CLUSTERS_20261130 (Owner 2026-11-30, 最多 32 隻): the 11-17 rule added 40 % (2 to 6) up to 20. Since
// the maps doubled in area (2026-11-25) that left too few partners to find, so the herd now brings a native 6-12
// to 18-32. 32 is the native spatial slot count (nativeWildSpatial.js reads 32 actors); the native draw and its
// RNG order are unchanged, the herd still comes after every native draw.
//
// The species with the fewest partners is filled first (so each tends to reach two); a tie goes to the more
// common species of the table (rare ones stay rare), then to the earlier one. A species only the rare lure
// called is not filled. No species is added, so no extra atlas is decoded.
//
// Each added partner is built and placed the way the encounter builds its own -- createNativeHuntIndividual,
// updateNativeHuntIndividual, AI and position initialisation -- from the same continuing RNG, after every
// native draw. The native actors before it are byte-identical with the herd on or off.

import { nativeHuntSpeciesByIndex } from "./nativeHuntSources.js";
import { createNativeHuntIndividual, updateNativeHuntIndividual, validateNativeSpeciesInput } from "./nativeHuntIndividual.js";
import { initializeNativeHuntAi, nativeHuntInitialSpeed } from "./nativeHuntActorInitialization.js";
import { initializeNativeHuntPosition } from "./nativeHuntSpawn.js";

export const HUNT_HERD_RULES = Object.freeze({ share: 2, min: 12, max: 20, total: 32 });

/** How many partners a herd adds to `nativeCount` native ones when `present` are already out. */
export function huntHerdCount(nativeCount, present = nativeCount, extra = 0) {
  if (!Number.isSafeInteger(nativeCount) || nativeCount < 1) return 0;
  // `extra` is the hunter talent 群聚嗅覺: more partners in the herd, still never past 32 in all.
  const wanted = Math.max(HUNT_HERD_RULES.min, Math.min(HUNT_HERD_RULES.max, Math.round(nativeCount * HUNT_HERD_RULES.share)))
    + (Number.isSafeInteger(extra) && extra > 0 ? extra : 0);
  return Math.max(0, Math.min(wanted, HUNT_HERD_RULES.total - present));
}

/**
 * The species the herd adds, in order.
 * @param {number[]} nativeSpecies species index of every native actor, in actor order
 * @param {{speciesIndex:number, weight:number}[]} candidates the table the encounter drew from
 * @param {number} [present] partners already out (native plus a lured one)
 */
export function planHuntHerd(nativeSpecies, candidates = [], present = nativeSpecies.length, extra = 0) {
  const count = new Map(), order = new Map();
  nativeSpecies.forEach((species, i) => { count.set(species, (count.get(species) ?? 0) + 1); if (!order.has(species)) order.set(species, i); });
  const weight = new Map((candidates ?? []).map(row => [row.speciesIndex, row.weight]));
  const added = [];
  for (let n = huntHerdCount(nativeSpecies.length, present, extra); n > 0; n--) {
    const next = [...count.keys()].sort((a, b) => count.get(a) - count.get(b)
      || (weight.get(b) ?? 0) - (weight.get(a) ?? 0) || order.get(a) - order.get(b))[0];
    if (next === undefined) break;
    added.push(next); count.set(next, count.get(next) + 1);
  }
  return added;
}

/** A prepared hunt entry with its herd added after the native (and lured) actors. */
export function appendProductHuntHerds(entry, { speciesByIndex = nativeHuntSpeciesByIndex, extra = 0 } = {}) {
  const { scene, encounter, rng, candidates } = entry;
  // The lured partner is the last actor; a species only it brought is not filled.
  const native = entry.rareLure ? encounter.actors.slice(0, -1) : encounter.actors;
  const plan = planHuntHerd(native.map(actor => actor.speciesIndex), candidates, encounter.actors.length, extra);
  if (plan.length === 0) return entry;
  const env = scene.environment, actors = [...encounter.actors], records = [...(encounter.records ?? [])];
  for (const speciesIndex of plan) {
    const species = validateNativeSpeciesInput(speciesByIndex(speciesIndex));
    const individual = createNativeHuntIndividual({ species, rng });
    updateNativeHuntIndividual(individual, { speciesByIndex, rng });
    individual.fields["004"] = actors.length;
    const ai = initializeNativeHuntAi(rng);
    const placement = initializeNativeHuntPosition({ rng, widthPixels: env.width * 8, heightPixels: env.height * 8, terrain: env });
    actors.push({ speciesIndex, individual, herd: true,
      ai: { ...ai, speedQ12: nativeHuntInitialSpeed(speciesByIndex(speciesIndex), individual.fields["018"]) },
      facing: placement.facing, positionQ12: placement.positionQ12, repair: placement.repair });
    records.push(individual);
  }
  return { ...entry, herd: Object.freeze({ added: Object.freeze([...plan]) }), encounter: { ...encounter, records, actors } };
}
