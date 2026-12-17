// Lists the item icon programme's files (ITEM_ICON_STYLE_20261214) in the two publication lists and
// refreshes their hashes (WEB_BUILD_INPUTS.v1.json, PUBLIC_RUNTIME_ALLOWLIST.v1.json).
//
//   node scripts/item-icons/pin-item-icon-files.mjs [--check]
//
// The pictures come from the programme's own manifest (assets/production/items/icon-style-r1/manifest.json)
// and from the folder manifests named below; the modules are the ones whose icon paths the programme
// changed. Only rows this script names are touched; every other row stays as it is. A picture that is not
// listed yet is added to all three lists. Writes LF, never CRLF.
//
// It also keeps the hunt map's placed-tool pictures in step: the redrawn cells' geometry file is pinned in
// PUBLIC_RENDER_SOURCES.v1.json, the old reference cells the game no longer draws leave the lists, and the
// hunt effect descriptor and PUBLIC_RUNTIME_INDEX.json are written again from the projection.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { projectPublicRenderSources, PUBLIC_RENDER_RECIPE } from '../lib/public-render-projection.mjs';
import { selectedMapProjections } from '../lib/public-map-projection.mjs';
import { projectPublicMetadata } from '../lib/public-metadata-projection.mjs';
import { publicRuntimeIndex, PUBLIC_RUNTIME_INDEX_PATH } from '../lib/public-runtime-boundary.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const WEB = 'docs/contracts/championship/WEB_BUILD_INPUTS.v1.json';
const ALLOW = 'docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json';
const MANIFESTS = Object.freeze([
  'assets/production/items/icon-style-r1/manifest.json',
  'assets/production/ui/move-icons-pb-r1/manifest.json'
]);
// Modules and data whose bytes the programme changed (already listed; only their hashes move).
const CHANGED_SOURCES = Object.freeze([
  'championship.html', // carries the ?v= cache tags of the two style sheets below
  'src/championship/gacha/cyberGacha.js',
  'src/championship/app/cyberGachaView.js',
  'src/championship/app/cyberGacha.css',
  'src/championship/app/ui/screenLayout.css',
  'src/championship/app/vs2Screens.js',
  'src/championship/app/vs4Screens.js',
  'src/championship/app/ranchBackpack.js',
  'src/championship/app/ranchDiscoveryJournal.js',
  'src/championship/app/main.js',
  'src/championship/app/championshipStandaloneApp.js',
  'src/championship/presentation/shopGoodsUiArt.js',
  // HUNT_PLACED_DEPTH_20261214 / HUNT_HELD_PICKUP_20261214: trap art sorted with the partners, hand takes the held one
  'src/championship/presentation/huntFeedbackArt.js',
  'src/championship/presentation/vs2/createHuntFieldPixiPresentation.js',
  'src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs',
  'src/championship/hunt/capture/nativeHuntFieldControls.js',
  'src/championship/worldMap/worldEventHud.js',
  'src/championship/worldMap/worldHud.js',
  // RANCH_FOOD_GROUNDED_20261215: food and droppings get the partners' ground shadow
  'src/championship/presentation/intRh2/createRaisingFieldPixiPresentation.js',
  'src/championship/presentation/ranchThreeScene.js'
]);

// RANCH_FOOD_GROUNDED_20261215: the platter and cake in the Owner's care style (their manifest lists `cells` and
// stays an authoring record), the two small data files the scene reads and the module that reads the floor
// contacts. A published JSON file must name its fields. The flat vectors they replace leave the lists.
const RANCH_FOOD = 'assets/production/items/ranch-food-r1/manifest.json';
const RANCH_FOOD_JSON = Object.freeze({
  'src/data/championship/ranch-food-cells.v1.json': ['schemaVersion', 'cells', 'scenery', 'src', 'sha256', 'role', 'pose', 'nativeWidth', 'nativeHeight', 'nativeAnchorX', 'nativeAnchorY'],
  'src/data/championship/raising-care-ground.v1.json': ['schemaVersion', 'rows']
});
const RANCH_FOOD_FILES = Object.freeze([...Object.keys(RANCH_FOOD_JSON), 'src/championship/presentation/intRh2/raisingCareGround.js',
  'src/championship/presentation/intRh2/ranchCareMotion.js']);
const REJECTED_VECTOR_FOOD = /^assets\/production\/raising-care-r1\/(?:feast|cake)-\d\.svg$/;

const HUNT_PLACED = 'assets/production/items/hunt-placed-r1/manifest.json';
const HUNT_REFERENCE_CELLS = 'assets/production/internal-faithful-baseline/hunt-feedback-v1/';
// REFERENCE_ATLAS_UNPUBLISHED_20261217: the battle plays the game's own drawings; only the cells' numbers are published.
const BATTLE_REFERENCE_ART = 'assets/production/internal-faithful-baseline/battle-effects-v1/';
// RANCH_REACTIONS_20261217: what a ranch partner shows over its head is drawn by this game; the reference cells leave.
const RANCH_REACTIONS = 'assets/production/items/ranch-reactions-r1/manifest.json';
const RAISING_REFERENCE_CELLS = 'assets/production/internal-faithful-baseline/raising-feedback-v1/';
const ART_INDEX = 'assets/production/ART_PRODUCTION_INDEX.json';

const sha = file => createHash('sha256').update(readFileSync(resolve(ROOT, file))).digest('hex');
const read = file => JSON.parse(readFileSync(resolve(ROOT, file), 'utf8'));
const write = (file, value) => writeFileSync(resolve(ROOT, file), `${JSON.stringify(value, null, 2)}\n`);

export function itemIconFiles() {
  const pictures = [...MANIFESTS.flatMap(file => read(file).files.map(row => row.path)),
    ...read(RANCH_FOOD).cells.map(cell => cell.src), ...read(RANCH_FOOD).scenery.map(cell => cell.src), ...RANCH_FOOD_FILES,
    ...read(RANCH_REACTIONS).cells.map(cell => cell.src)];
  return Object.freeze({ pictures: Object.freeze([...new Set(pictures)]), sources: CHANGED_SOURCES });
}

export function pinItemIconFiles({ check = false } = {}) {
  const web = read(WEB), allow = read(ALLOW), problems = [];
  const { pictures, sources } = itemIconFiles();
  const upsert = (list, path, hash, mayAdd) => {
    const row = list.find(entry => entry.path === path);
    if (!row) {
      if (!mayAdd) throw new Error(`ITEM_ICON_SOURCE_NOT_LISTED ${path}`);
      problems.push(`missing ${path}`); list.push({ path, sha256: hash });
    } else if (row.sha256 !== hash) { problems.push(`stale ${path}`); row.sha256 = hash; }
  };
  const fields = (list, path) => {
    const row = list.find(entry => entry.path === path), want = RANCH_FOOD_JSON[path];
    if (want && JSON.stringify(row.jsonFields) !== JSON.stringify(want)) { problems.push(`fields ${path}`); row.jsonFields = [...want]; }
  };
  for (const [paths, mayAdd] of [[pictures, true], [sources, false]]) {
    for (const path of paths) {
      if (!existsSync(resolve(ROOT, path))) throw new Error(`ITEM_ICON_FILE_MISSING ${path}`);
      const hash = sha(path);
      if (!web.files.includes(path)) {
        if (!mayAdd) throw new Error(`ITEM_ICON_SOURCE_NOT_LISTED ${path}`);
        problems.push(`unlisted ${path}`); web.files.push(path);
      }
      upsert(web.publicPlaytest.files, path, hash, mayAdd);
      upsert(allow.files, path, hash, mayAdd);
      fields(allow.files, path);
    }
  }
  syncHuntPlacedFrames({ web, allow, problems, check });
  if (!check && problems.length) { write(WEB, web); write(ALLOW, allow); }
  return problems;
}

// The projection reads the recipe from disk, so the recipe is the one file written before the lists.
function syncHuntPlacedFrames({ web, allow, problems, check }) {
  const recipe = read(PUBLIC_RENDER_RECIPE);
  for (const [role, path] of [['hunt-placed', HUNT_PLACED], ['ranch-reactions', RANCH_REACTIONS]]) {
    const source = recipe.sources.find(row => row.role === role), hash = sha(path);
    if (source?.path === path && source.sha256 === hash) continue;
    problems.push(`stale ${PUBLIC_RENDER_RECIPE} ${role}`);
    if (check) return;
    if (source) Object.assign(source, { path, sha256: hash });
    else recipe.sources.push({ role, path, sha256: hash });
    write(PUBLIC_RENDER_RECIPE, recipe);
  }
  const index = read(ART_INDEX);
  // A placed frame the manifest no longer lists (a bank animated again with other cell numbers) leaves the lists too.
  const placedRoot = HUNT_PLACED.replace('manifest.json', ''), placedNow = new Set(read(HUNT_PLACED).banks.flatMap(bank => bank.cells.map(cell => cell.src)));
  const dropped = file => file.startsWith(HUNT_REFERENCE_CELLS) || file.startsWith(RAISING_REFERENCE_CELLS) || file.startsWith(BATTLE_REFERENCE_ART) || REJECTED_VECTOR_FOOD.test(file) || file === RANCH_FOOD
    || file.startsWith(placedRoot) && file.endsWith('.webp') && !placedNow.has(file);
  const before = allow.files.length;
  web.files = web.files.filter(file => !dropped(file));
  web.publicPlaytest.files = web.publicPlaytest.files.filter(row => !dropped(row.path));
  allow.files = allow.files.filter(row => !dropped(row.path));
  if (allow.files.length !== before) problems.push(`${before - allow.files.length} row(s) of pictures no longer drawn`);
  const setHash = (path, hash) => {
    for (const row of [web.publicPlaytest.files.find(entry => entry.path === path), allow.files.find(entry => entry.path === path),
      ...allow.assets.filter(entry => entry.src === path)]) {
      if (!row) throw new Error(`ITEM_ICON_SOURCE_NOT_LISTED ${path}`);
      if (row.sha256 !== hash) { problems.push(`stale ${path}`); row.sha256 = hash; }
    }
  };
  const settle = (path, bytes) => {
    const file = resolve(ROOT, path);
    if (!existsSync(file) || !readFileSync(file).equals(bytes)) { problems.push(`rewrite ${path}`); if (!check) writeFileSync(file, bytes); }
    setHash(path, createHash('sha256').update(bytes).digest('hex'));
  };
  const render = projectPublicRenderSources({ root: ROOT, input: web, index });
  for (const role of ['hunt-feedback', 'raising-feedback', 'battle-effects']) {
    const descriptor = render.descriptors.find(row => row.role === role);
    settle(descriptor.path, descriptor.bytes);
  }
  const selected = new Map([...render.media, ...selectedMapProjections({ root: ROOT, input: web }).files, ...projectPublicMetadata({ root: ROOT, input: web }).media]);
  settle(PUBLIC_RUNTIME_INDEX_PATH, Buffer.from(`${JSON.stringify(publicRuntimeIndex(allow, index, selected), null, 2)}\n`));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const problems = pinItemIconFiles({ check });
  if (check && problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(check ? 'item icon files: lists are current' : `item icon files: ${problems.length} row(s) updated`);
}
