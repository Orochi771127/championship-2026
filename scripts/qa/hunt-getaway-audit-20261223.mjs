// How often a roped wild one gets away on a rebuilt map, for two versions of the walk grid with the same seeds.
//   node scripts/qa/hunt-getaway-audit-20261223.mjs Desert [other catalog.json]
// Every wild one of real hunts (own start place, own speed) runs for its escape cell while nobody pulls.
// The share that is gone after 5, 10 and 20 seconds is the number; pulling and slowing work the same on both grids.
// Then the same wild ones with a player who pulls steadily: the real rope rules, the finger half a second after the bind
// on the side the wild one runs away from, `PULLS` screen pixels away. `caught` is the share that drops before it is gone.
import fs from 'node:fs';
import { listChampionshipGates } from '../../src/championship/gate/gateCatalog.js';
import { prepareNativeHuntEntry } from '../../src/championship/hunt/capture/nativeHuntEntryTransaction.js';
import { createNativeHuntPersistentState } from '../../src/championship/hunt/capture/nativeHuntPersistentState.js';
import { resolveProductHuntPoolSources } from '../../src/championship/hunt/capture/nativeHuntSources.js';
import { createChannelRng } from '../../src/championship/battle/battleRngChannel.js';
import { appendProductHuntHerds } from '../../src/championship/hunt/capture/productHuntHerds.js';
import { spreadHuntActors } from '../../src/championship/hunt/capture/productHuntSpawnSpread.js';
import { huntEscapeFlow } from '../../src/championship/hunt/capture/huntPathSteering.js';
import { stepNativeHuntMovement } from '../../src/championship/hunt/capture/nativeHuntMovement.js';
import { createNativeHuntFieldControls } from '../../src/championship/hunt/capture/nativeHuntFieldControls.js';
import { nativeHuntToolSpecies, nativeRopeRow } from '../../src/championship/hunt/capture/nativeHuntToolRules.js';
import { huntRopeCoefficient } from '../../src/championship/hunt/capture/huntRopeTactics.js';
import { HUNT_EQUIPMENT_ITEMS } from '../../src/championship/hunt/loadout/huntEquipmentCatalog.js';

const LIVE = 'src/data/championship/catalogs/hunt-art-expansions-20261023.json', Q = 4096, TICKS = 60, LIMIT = 40 * TICKS;
const controllers = () => ({ obstacle: 0, secondaryBlocked: false, sideEffectsClosed: true });
const biomeId = process.argv[2] ?? 'Desert', files = [LIVE, ...process.argv.slice(3)], ENTRIES = 24;
const gate = listChampionshipGates().find(g => g.biomeId === biomeId);

function run(env, flow, actor) {
  let s = { positionQ12: [...actor.positionQ12], destinationQ12: [...actor.positionQ12], directionQ12: [0, 1, 0], speedQ12: actor.speedQ12,
    pull13: 0, followFlag: 0, followTarget: 0, distanceAccumulatorQ12: 0, facing: 1, terrainPose: 7 };
  const memo = {};
  for (let t = 0; t < LIMIT; t++) {
    const tile = [Math.trunc((s.positionQ12[0] >> 12) / 8), Math.trunc((s.positionQ12[1] >> 12) / 8)];
    if (env.readDirectionCell(...tile).escapeBoundary) return { ticks: t, tile };
    const to = flow.nextPointFrom(s.positionQ12[0] / Q, s.positionQ12[1] / Q, memo);
    const dx = to ? to[0] * Q - s.positionQ12[0] : 0, dy = to ? to[1] * Q - s.positionQ12[1] : 0, l = Math.hypot(dx, dy);
    const cell = l < Q / 2 ? null : { targetQ12: [Math.round(dx / l * Q), Math.round(dy / l * Q), 0], blendQ12: Q };
    s = stepNativeHuntMovement(s, 3, { width: env.width, height: env.height, readTerrain: env.readTerrain,
      readDirectionCell: cell ? () => cell : env.readDirectionCell, queryControllers: controllers, camera: [0, 0] }).state;
  }
  return { ticks: Infinity };
}

const PULLS = [60, 100], FRAME_MS = 1000 * 560190 / 33513982, ROPES = HUNT_EQUIPMENT_ITEMS.filter(i => i.equipmentClass === 'ROPE');
// The first rope of the shop that holds this partner at all; the same one on both grids.
const ropeFor = species => ROPES.find(r => huntRopeCoefficient(nativeRopeRow(r.nativeItemIndex), nativeHuntToolSpecies(species))) ?? ROPES.at(-1);
function pulled(env, record, px, seed) {
  const item = ropeFor(record.speciesIndex);
  const controls = createNativeHuntFieldControls({ records: [structuredClone(record)], wildIds: ['w'], environment: env, rng: createChannelRng(seed), consumeItem: () => true, maxCardG: 255,
    boosts: null, loadout: { getSelectedEquipment: () => [{ ...item, quantity: 99, selected: true }] } });
  const [a] = controls.actors; controls.selectTool('ROPE'); controls.tick(FRAME_MS); a.events.push({ code: 0x23 });
  let from = null, side = [0, 1], down = 0, held = false;
  for (let t = 0; t < LIMIT; t++) {
    controls.tick(FRAME_MS);
    if (a.hidden || !a.actorActive) return 'gone';
    if (a.currentHp <= 0) return 'caught';
    if (a.aiState === 8) down++;
    if (held && !a.bound) return 'loose';
    const p = a.positionQ12.map(v => v / Q); if (from) { const dx = p[0] - from[0], dy = p[1] - from[1], l = Math.hypot(dx, dy); if (l > .2) side = [-dx / l, -dy / l]; } from = p;
    if (down < 30) continue;
    const at = [(p[0] + side[0] * px) * 2, (p[1] - 10 + side[1] * px) * 2];
    if (!held) { held = controls.pointerDown(p[0] * 2, (p[1] - 8) * 2); if (!held) continue; }
    controls.pointerMove(...at);
  }
  return 'open';
}

const out = {};
for (const file of files) {
  const expansion = JSON.parse(fs.readFileSync(file, 'utf8')), times = [], ends = {}, pulls = PULLS.map(() => ({}));
  let closed = 0, way = 0;
  for (let k = 0; k < ENTRIES; k++) {
    const rng = createChannelRng(0x77 + k * 104729);
    const entry = appendProductHuntHerds(prepareNativeHuntEntry({ biomeId, expansion, clock: { clockMinutes: (k % 2 ? 13 : 22) * 60, season: k % 4 },
      rngSnapshot: { version: 1, ...rng.snapshot() }, persistentState: createNativeHuntPersistentState(), resolvePool: resolveProductHuntPoolSources }));
    const env = entry.scene.environment, flow = huntEscapeFlow(env);
    for (const actor of spreadHuntActors(entry.encounter.actors, env)) {
      const tx = Math.floor(actor.positionQ12[0] / Q / 8), ty = Math.floor(actor.positionQ12[1] / Q / 8);
      if (env.isBlocked(tx, ty)) closed++;
      way += flow.distanceAt(tx, ty) ?? 0;
      const speedQ12 = actor.speedQ12 ?? actor.record?.ai?.speedQ12 ?? actor.ai?.speedQ12;
      if (!speedQ12) throw Error('HUNT_GETAWAY_SPEED');
      PULLS.forEach((px, i) => { const how = pulled(env, actor, px, 0x55 + k * 1000 + times.length); pulls[i][how] = (pulls[i][how] ?? 0) + 1; });
      const end = run(env, flow, { positionQ12: actor.positionQ12, speedQ12 });
      times.push(end.ticks / TICKS); if (end.tile) { const key = end.tile.map(v => v >> 3 << 3).join(','); ends[key] = (ends[key] ?? 0) + 1; }
    }
  }
  const share = s => Number((times.filter(t => t <= s).length / times.length * 100).toFixed(1)), sorted = [...times].sort((a, b) => a - b);
  out[file] = { gate: gate.gateId, hunts: ENTRIES, wild: times.length, startOnClosedTile: closed, wayTiles: Number((way / times.length).toFixed(1)),
    goneIn3s: share(3), goneIn5s: share(5), goneIn10s: share(10), goneIn20s: share(20), medianSeconds: Number(sorted[sorted.length >> 1].toFixed(1)),
    pulledSteadily: Object.fromEntries(PULLS.map((px, i) => [px, Object.fromEntries(Object.entries(pulls[i]).map(([k, n]) => [k, Number((n / times.length * 100).toFixed(1))]))])), ends };
}
console.log(JSON.stringify(out, null, 1));
