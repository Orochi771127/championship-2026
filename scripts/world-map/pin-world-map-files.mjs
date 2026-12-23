// Lists the world map mode's modules in the two publication lists and refreshes the hashes of
// files this branch changed (WEB_BUILD_INPUTS.v1.json, PUBLIC_RUNTIME_ALLOWLIST.v1.json).
//
//   node scripts/world-map/pin-world-map-files.mjs [--check]
//
// The game reaches the mode through import() from app/main.js, which the build's closure check does
// not follow, so every module is also a moduleEntry (see the Pages publication notes). Only files
// this script names are touched; every other row stays as it is. Writes LF, never CRLF.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const WEB = 'docs/contracts/championship/WEB_BUILD_INPUTS.v1.json';
const ALLOW = 'docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json';

// The mode's own files. A module the game imports dynamically is also a module entry.
export const WORLD_MAP_FILES = Object.freeze([
  { path: 'src/championship/worldMap/worldMapSession.js', entry: true },
  { path: 'src/championship/worldMap/worldLayoutPlanner.js', entry: true },
  { path: 'src/championship/worldMap/worldRun.js', entry: true },
  { path: 'src/championship/worldMap/worldZoneTerrain.js', entry: true },
  { path: 'src/championship/worldMap/worldFog.js', entry: true },
  { path: 'src/championship/worldMap/worldZoneScene.js', entry: true },
  // The body layer moved to the hunt's folder unchanged (PR #342); the world map is its first runtime user.
  { path: 'src/championship/presentation/vs2/huntThree/batchedActorLayer.mjs', entry: true },
  { path: 'src/championship/worldMap/worldBulletLayer.mjs', entry: true },
  { path: 'src/championship/worldMap/worldLootFx.js', entry: true },
  { path: 'src/championship/worldMap/worldHud.js', entry: true },
  { path: 'src/championship/worldMap/worldWindupPose.js', entry: true },
  { path: 'src/championship/worldMap/worldFodderArt.js', entry: true },
  { path: 'src/championship/worldMap/worldSoak.js', entry: true },
  { path: 'src/championship/worldMap/worldBoonPick.js', entry: true },
  { path: 'src/championship/worldMap/worldGateFx.js', entry: true },
  { path: 'src/championship/worldMap/worldGlobe.js', entry: true },
  { path: 'src/championship/worldMap/worldEventHud.js', entry: true },
  { path: 'src/championship/worldMap/worldCoinMark.js', entry: true },   // the game's coin picture (2026-12-18)
  { path: 'src/championship/worldMap/worldTamerArt.js', entry: true },
  { path: 'src/championship/worldMap/worldTamerPick.js', entry: true },
  // WORLD_SIXTEEN_20261218: the trip's 16 entrants, their names (text layer) and the board that seats them on the way in.
  { path: 'src/championship/worldMap/worldEntrants.js', entry: true },
  { path: 'src/championship/text/worldEntrantNames.js', entry: true },
  { path: 'src/championship/worldMap/worldLobby.js', entry: true },
  // WORLD_ONLINE_20261218: the device side of a shared trip. The session imports both; they only run on the local QA page.
  { path: 'src/championship/worldMap/worldOnline.js', entry: true },
  { path: 'src/championship/worldMap/worldWire.js', entry: true },
  // The tamer's 16 CC0 walkers (2026-12-06) and the same 16 standing, for the picker (2026-12-07).
  { path: 'assets/production/world-map/tamer-townspeople-cc0-r1/townspeople-walk.png', entry: false },
  { path: 'assets/production/world-map/tamer-townspeople-cc0-r1/townspeople-portraits.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/axolotl.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/axolotl-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/bamboo.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/bamboo-yellow.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/bat-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/bat-yellow.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/bear.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/beast.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/beast-grey.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/butterfly.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/butterfly-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/cyclops.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/cyclops-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/dragon.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/dragon-yellow.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/eye.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/eye-red.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/fish.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/fish-red.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/flame.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/flame-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/heart-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/heart-red.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/kappa-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/kappa-red.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/lantern-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/lantern-red.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/larva.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/larva-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/lizard.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/lizard-dark.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/mole.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/mole-grey.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/mollusc.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/mollusc-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/mouse.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/mouse-black.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/mushroom.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/mushroom-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/octopus.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/octopus-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/octopus-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/owl.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/owl-dark.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/panda.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/racoon.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/racoon-gold.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/reptile.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/reptile-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/rex.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/rex-grey.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/skull.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/skull-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/slime.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/slime-blue.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/slime-bog.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/slime-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/snake.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/snake-green.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/snake-lime.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/snake-red.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/spider-red.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/spider-yellow.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/spirit.png', entry: false },
  { path: 'assets/production/world-map/field-minions-cc0-r1/spirit-red.png', entry: false },
  // Stall, shrine, trial stone, spring, chests, warp gates and the way-out beacon as models, one file per kind of land (2026-12-23).
  { path: 'src/championship/worldMap/worldEventModels.mjs', entry: true },
  { path: 'assets/production/props/world-events-r3-20261223/grass/parts.glb', entry: false },
  { path: 'assets/production/props/world-events-r3-20261223/sand/parts.glb', entry: false },
  { path: 'assets/production/props/world-events-r3-20261223/snow/parts.glb', entry: false },
  { path: 'assets/production/props/world-events-r3-20261223/ash/parts.glb', entry: false },
  { path: 'assets/production/props/world-events-r3-20261223/hall/parts.glb', entry: false },
  // Batches 2 and 3: the field fight, its effects, items, AI teams and extraction.
  { path: 'src/championship/worldMap/worldBattle.js', entry: true },
  // The picture on both world globes, and the weather over the hunt maps (2026-12-23).
  { path: 'src/championship/presentation/vs2/gateWorldArt.js', entry: false },
  { path: 'src/championship/hunt/huntWeather.js', entry: false },
  { path: 'src/championship/hunt/capture/productHuntWeather.js', entry: false },
  { path: 'src/championship/presentation/huntWeatherGlyph.js', entry: false },
  { path: 'src/championship/presentation/huntWeatherSound.js', entry: false },
  { path: 'src/championship/presentation/vs2/huntThree/huntWeatherLook.mjs', entry: false },
  { path: 'src/championship/presentation/vs2/huntThree/huntWeatherAir.mjs', entry: false },
  { path: 'assets/production/gate/world-r1-20261223/surface.webp', entry: false },
  { path: 'assets/production/gate/world-r1-20261223/sky.webp', entry: false },
  { path: 'assets/production/gate/world-r1-20261223/veil.webp', entry: false },
  { path: 'assets/production/gate/world-r1-20261223/models.glb', entry: false },
  { path: 'src/championship/worldMap/worldBattleAi.js', entry: true },
  { path: 'src/championship/worldMap/worldBattleFx.js', entry: true },
  { path: 'src/championship/worldMap/worldBattleMoves.js', entry: true },
  { path: 'src/championship/worldMap/worldBattleNav.js', entry: true },
  { path: 'src/championship/worldMap/worldBattleRoster.js', entry: true },
  { path: 'src/championship/worldMap/worldBattleRules.js', entry: true },
  { path: 'src/championship/worldMap/worldBehavior.js', entry: true },
  { path: 'src/championship/worldMap/worldBoons.js', entry: true },
  { path: 'src/championship/worldMap/worldEvents.js', entry: true },
  { path: 'src/championship/worldMap/worldExtraction.js', entry: true },
  { path: 'src/championship/worldMap/worldItems.js', entry: true },
  { path: 'src/championship/worldMap/worldRandom.js', entry: true },
  { path: 'src/championship/worldMap/worldTeams.js', entry: true },
  { path: 'src/championship/worldMap/worldMap.css', entry: false }
]);

const sha = file => createHash('sha256').update(readFileSync(resolve(ROOT, file))).digest('hex');
const read = file => JSON.parse(readFileSync(resolve(ROOT, file), 'utf8'));
const write = (file, value) => writeFileSync(resolve(ROOT, file), `${JSON.stringify(value, null, 2)}\n`);

// Pictures the mode drew before and no longer loads.
const RETIRED = new Set(['assets/production/props/world-events-r2/world-events.png']);

export function pinWorldMapFiles({ check = false } = {}) {
  const web = read(WEB), allow = read(ALLOW), problems = [];
  for (const path of RETIRED) if (web.files.includes(path) || allow.files.some(row => row.path === path)) {
    problems.push(`retired ${path}`);
    web.files = web.files.filter(file => file !== path);
    web.publicPlaytest.files = web.publicPlaytest.files.filter(row => row.path !== path);
    allow.files = allow.files.filter(row => row.path !== path);
  }
  const upsert = (list, path, hash) => {
    const row = list.find(entry => entry.path === path);
    if (!row) { problems.push(`missing ${path}`); list.push({ path, sha256: hash }); }
    else if (row.sha256 !== hash) { problems.push(`stale ${path}`); row.sha256 = hash; }
  };
  for (const { path, entry } of WORLD_MAP_FILES) {
    if (!existsSync(resolve(ROOT, path))) throw new Error(`WORLD_MAP_FILE_MISSING ${path}`);
    const hash = sha(path);
    if (!web.files.includes(path)) { problems.push(`not a build input ${path}`); web.files.push(path); }
    if (entry && !web.moduleEntries.includes(path)) { problems.push(`not a module entry ${path}`); web.moduleEntries.push(path); }
    upsert(web.publicPlaytest.files, path, hash);
    upsert(allow.files, path, hash);
  }
  // Every other listed file whose bytes changed (main.js, the text tables, the prism) gets its new hash.
  for (const list of [web.publicPlaytest.files, allow.files]) for (const row of list) {
    if (!row.path?.startsWith('src/') || !existsSync(resolve(ROOT, row.path))) continue;
    const hash = sha(row.path);
    if (hash !== row.sha256) { problems.push(`stale ${row.path}`); row.sha256 = hash; }
  }
  if (!check) {
    // The lists are not kept in any order: new rows are appended, existing rows stay where they are.
    write(WEB, web); write(ALLOW, allow);
  }
  return [...new Set(problems)];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const problems = pinWorldMapFiles({ check });
  for (const line of problems) console.log(line);
  console.log(check ? (problems.length ? `FAILED: ${problems.length}` : 'OK: the world map files are listed with current hashes') : `updated ${problems.length} row(s)`);
  process.exit(check && problems.length ? 1 : 0);
}
