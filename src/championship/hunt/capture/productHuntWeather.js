// What a weather does to the partners of a hunt -- OWNER_APPROVED_ADAPTATION 2026-12-23 (HUNT_WEATHER_20261223).
//
// NOT original behaviour. Two things, and the number of partners stays what it was:
//  1. Partners of the weather's elements count double in the table the hunt draws from. No species is added to the
//     table and none is taken out; the saved appearance decay works as before.
//  2. On five maps one partner that no hunt offers otherwise may come, seldom. It takes the place of one partner the
//     herd added (productHuntHerds.js), of the species with the most partners out, never of a native or lured one.
// Catalogs and saved modifiers are not touched, so a save knows nothing of the weather.
import { speciesTaxonomy } from '../../contracts/speciesTaxonomy.js';
import { nativeHuntSpeciesByIndex } from './nativeHuntSources.js';
import { createNativeHuntIndividual, updateNativeHuntIndividual, validateNativeSpeciesInput } from './nativeHuntIndividual.js';
import { initializeNativeHuntAi, nativeHuntInitialSpeed } from './nativeHuntActorInitialization.js';

/** weight: how much more often the fitting partners are drawn; onlyPercent: how often the weather's own partner comes. */
export const HUNT_WEATHER_RULES = Object.freeze({ weight: 2, maxWeight: 7, onlyPercent: 10 });

/** The same pool source with the partners of these elements drawn more often. */
export function huntPoolInWeather(resolvePool, weather, elementOf = index => speciesTaxonomy(index)?.element) {
  if (!weather?.elements?.length) return resolvePool;
  return request => {
    const pool = resolvePool(request);
    return { ...pool, candidateInput: { ...pool.candidateInput, entries: pool.candidateInput.entries.map(row =>
      row.weight > 0 && weather.elements.includes(elementOf(row.speciesIndex))
        ? { ...row, weight: Math.min(HUNT_WEATHER_RULES.maxWeight, row.weight * HUNT_WEATHER_RULES.weight) } : row) } };
  };
}

/** Which partner of the herd gives up its place: the last one of the species with the most partners out. -1: nobody. */
export function huntWeatherPlace(actors) {
  const count = new Map();
  for (const { speciesIndex } of actors) count.set(speciesIndex, (count.get(speciesIndex) ?? 0) + 1);
  let best = -1;
  actors.forEach((actor, i) => { if (actor.herd && count.get(actor.speciesIndex) > 1
    && (best < 0 || count.get(actor.speciesIndex) >= count.get(actors[best].speciesIndex))) best = i; });
  return best;
}

/** A prepared entry with the weather's own partner in it, when `roll` (0..1) is lucky. The same number of partners. */
export function appendHuntWeatherPartner(entry, weather, roll, { speciesByIndex = nativeHuntSpeciesByIndex } = {}) {
  const speciesIndex = weather?.onlySpeciesIndex ?? null;
  if (speciesIndex === null || !(roll < HUNT_WEATHER_RULES.onlyPercent / 100)) return entry;
  const { encounter, rng } = entry, place = huntWeatherPlace(encounter.actors);
  if (place < 0) return entry;
  // Built the way the encounter builds its own, from the same continuing RNG, on the spot of the one it replaces.
  const species = validateNativeSpeciesInput(speciesByIndex(speciesIndex)), individual = createNativeHuntIndividual({ species, rng });
  updateNativeHuntIndividual(individual, { speciesByIndex, rng });
  individual.fields['004'] = place;
  const ai = initializeNativeHuntAi(rng), old = encounter.actors[place], actors = [...encounter.actors], records = [...(encounter.records ?? [])];
  actors[place] = { ...old, speciesIndex, individual, weatherOnly: true, ai: { ...ai, speedQ12: nativeHuntInitialSpeed(species, individual.fields['018']) } };
  if (records.length === actors.length) records[place] = individual;
  return { ...entry, weatherPartner: Object.freeze({ speciesIndex }), encounter: { ...encounter, records, actors } };
}
