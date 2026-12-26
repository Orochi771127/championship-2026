// Every partner's own special: [its move, its species, part pack, module, seldom used]. Two species can share a move and
// still have a show each. A battle fetches those of the partners on the field; a seldom used one waits until it is cast.
// Each exports `show`: {pack, strike, latest, ticks, after, leave, draw(parts, show), body?(show)}.
const ROWS = [
  [61, 34, 'plate-furnace', () => import('./plateFurnace.js')],
  [64, 35, 'crystal-boulder', () => import('./crystalBoulder.js')],
  [66, 36, 'static-fluff', () => import('./staticFluff.js')],
  [68, 37, 'bubble-jukebox', () => import('./bubbleJukebox.js')],
  [72, 38, 'azure-glove', () => import('./azureGlove.js')],
  [74, 39, 'ground-eye', () => import('./groundEye.js')],
  [77, 40, 'frostfire-cross', () => import('./frostfireCross.js')],
  [80, 41, 'shell-whirlpool', () => import('./shellWhirlpool.js')],
  [82, 42, 'swamp-tail', () => import('./swampTail.js')],
  [84, 43, 'candle-circle', () => import('./candleCircle.js')],
  [86, 44, 'pea-pod', () => import('./peaPod.js')],
  [88, 45, 'crystal-bloom', () => import('./crystalBloom.js')],
  [90, 46, 'prank-box', () => import('./prankBox.js')],
  [92, 47, 'water-ball', () => import('./waterBall.js')],
  [94, 48, 'cloud-twister', () => import('./cloudTwister.js')],
  [97, 49, 'horn-rod', () => import('./hornRod.js')],
  [134, 64, 'corona-wheel', () => import('./coronaWheel.js')],
  [140, 66, 'charcoal-kiln', () => import('./charcoalKiln.js')],
  [143, 67, 'rune-seal', () => import('./runeSeal.js')],
  [146, 68, 'rose-bud', () => import('./roseBud.js')],
  [149, 69, 'black-plume', () => import('./blackPlume.js')],
  [155, 71, 'flame-talon', () => import('./flameTalon.js')],
  [197, 88, 'star-dial', () => import('./starDial.js')],
  [323, 137, 'split-wave', () => import('./splitWave.js')],
  [359, 149, 'fire-scythe', () => import('./fireScythe.js')],
  [380, 156, 'bamboo-grove', () => import('./bambooGrove.js')],
  [451, 179, 'blood-moon', () => import('./bloodMoon.js')],
  [455, 180, 'sky-spear', () => import('./skySpear.js')],
  [481, 188, 'feather-blade', () => import('./featherBlade.js')],
  [484, 189, 'sun-grip', () => import('./sunGrip.js')],
  [488, 190, 'tide-pearl', () => import('./tidePearl.js')],
  [491, 191, 'golden-ram', () => import('./goldenRam.js')],
  [494, 192, 'griffin-crest', () => import('./griffinCrest.js')],
  [496, 193, 'wing-cross', () => import('./wingCross.js')],
  [499, 194, 'jungle-maw', () => import('./jungleMaw.js')],
  [503, 195, 'low-sun', () => import('./lowSun.js')],
  [507, 196, 'bone-hoof', () => import('./boneHoof.js')],
  [509, 197, 'holy-cross', () => import('./holyCross.js')],
  [512, 198, 'steel-pendulum', () => import('./steelPendulum.js')],
  [515, 199, 'cloak-fist', () => import('./cloakFist.js')],
  [518, 200, 'knife-wheel', () => import('./knifeWheel.js')],
  [521, 201, 'puppet-mallet', () => import('./puppetMallet.js')],
  [524, 202, 'sand-pyramid', () => import('./sandPyramid.js')],
  [528, 203, 'puffer-balloon', () => import('./pufferBalloon.js')],
  [530, 204, 'ink-core', () => import('./inkCore.js')],
  [534, 205, 'crown-hoard', () => import('./crownHoard.js')],
  [537, 206, 'ice-wave', () => import('./iceWave.js')],
  [539, 207, 'thunder-horn', () => import('./thunderHorn.js')],
  [542, 208, 'phoenix-egg', () => import('./phoenixEgg.js')],
  [547, 209, 'silver-moon', () => import('./silverMoon.js')],
  [549, 210, 'rail-cannon', () => import('./railCannon.js')],
  [553, 211, 'mirror-ball', () => import('./mirrorBall.js')],
  [553, 229, 'brass-gong', () => import('./brassGong.js')],
  [559, 213, 'dark-glaive', () => import('./darkGlaive.js')],
  [561, 214, 'sea-temple', () => import('./seaTemple.js')],
  [565, 215, 'rose-throne', () => import('./roseThrone.js')],
  [567, 216, 'wolf-shell', () => import('./wolfShell.js')],
  [572, 217, 'twin-blade', () => import('./twinBlade.js')],
  [575, 218, 'sky-rift', () => import('./skyRift.js')],
  [579, 219, 'drill-horn', () => import('./drillHorn.js')],
  [584, 220, 'sun-fist', () => import('./sunFist.js')],
  [587, 221, 'moon-wheel', () => import('./moonWheel.js')],
  [592, 222, 'sky-gate', () => import('./skyGate.js')],
  [592, 230, 'twin-wings', () => import('./twinWings.js')],
  [595, 223, 'lance-parade', () => import('./lanceParade.js')]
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
