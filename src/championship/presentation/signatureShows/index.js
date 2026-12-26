// Every partner's own special: [its move, its species, part pack, module, seldom used]. Two species can share a move and
// still have a show each. A battle fetches those of the partners on the field; a seldom used one waits until it is cast.
// Each exports `show`: {pack, strike, latest, ticks, after, leave, draw(parts, show), body?(show)}.
const ROWS = [
  [197, 88, 'star-dial', () => import('./starDial.js')],
  [359, 149, 'fire-scythe', () => import('./fireScythe.js')],
  [380, 156, 'bamboo-grove', () => import('./bambooGrove.js')],
  [451, 179, 'blood-moon', () => import('./bloodMoon.js')],
  [455, 180, 'sky-spear', () => import('./skySpear.js')],
  [496, 193, 'wing-cross', () => import('./wingCross.js')],
  [503, 195, 'low-sun', () => import('./lowSun.js')],
  [507, 196, 'bone-hoof', () => import('./boneHoof.js')],
  [512, 198, 'steel-pendulum', () => import('./steelPendulum.js')],
  [521, 201, 'puppet-mallet', () => import('./puppetMallet.js')],
  [524, 202, 'sand-pyramid', () => import('./sandPyramid.js')],
  [534, 205, 'crown-hoard', () => import('./crownHoard.js')],
  [537, 206, 'ice-wave', () => import('./iceWave.js')],
  [542, 208, 'phoenix-egg', () => import('./phoenixEgg.js')],
  [549, 210, 'rail-cannon', () => import('./railCannon.js')],
  [553, 211, 'mirror-ball', () => import('./mirrorBall.js')],
  [553, 229, 'brass-gong', () => import('./brassGong.js')],
  [561, 214, 'sea-temple', () => import('./seaTemple.js')],
  [565, 215, 'rose-throne', () => import('./roseThrone.js')],
  [572, 217, 'twin-blade', () => import('./twinBlade.js')],
  [584, 220, 'sun-fist', () => import('./sunFist.js')],
  [587, 221, 'moon-wheel', () => import('./moonWheel.js')]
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
