// Every partner's own special: [its move, its species, part pack, module, seldom used]. Two species can share a move and
// still have a show each. A battle fetches those of the partners on the field; a seldom used one waits until it is cast.
// Each exports `show`: {pack, strike, latest, ticks, after, leave, draw(parts, show), body?(show)}.
const ROWS = [
  [380, 156, 'bamboo-grove', () => import('./bambooGrove.js')],
  [584, 220, 'sun-fist', () => import('./sunFist.js')]
];
const rows = new Map();
for (const [moveId, species, pack, load, seldom = false] of ROWS) rows.set(moveId, [...rows.get(moveId) ?? [], {moveId, species, pack, load, seldom, show: null, loading: null}]);
const number = species => Number(/(\d+)$/.exec(species ?? '')?.[1] ?? NaN);

export const SIGNATURE_SHOW_MOVES = Object.freeze([...rows.keys()]);
/** The moves whose shows a partner on the field should have ready. */
export const signatureShowMovesOf = species => { const id = number(species); return [...rows.values()].flat().filter(row => row.species === id && !row.seldom).map(row => row.moveId); };
export const signatureShowPacks = moveId => (rows.get(moveId) ?? []).map(row => row.pack);
/** Fetches the shows of a move. One that does not come leaves the battle's plain effects. */
export function loadSignatureShows(moveId) {
  return Promise.all((rows.get(moveId) ?? []).map(row => row.loading ??= row.load().then(module => { row.show = module.show; }, () => { row.loading = null; })));
}
/** The show this caster plays, or null: none, or not here yet. */
export function signatureShow(moveId, species) {
  const own = rows.get(moveId), id = number(species);
  return (own?.find(row => row.species === id) ?? own?.[0])?.show ?? null;
}
