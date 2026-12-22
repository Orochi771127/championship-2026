// The files of a remade hunt map: manifest, parts, placements, mask, ground (sceneKit.mjs and the shipped hm03 kit).
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { MAPS } from '../src/championship/presentation/vs2/huntThree/manifestBindings.mjs';
import { MASK_HEIGHT, MASK_WIDTH, validateSceneKit } from '../src/championship/presentation/vs2/huntThree/sceneKit.mjs';
import { PLACEMENT_LIMIT, readPlacements } from '../src/championship/presentation/vs2/huntThree/partInstances.mjs';

const manifestOf = (key) => JSON.parse(fs.readFileSync(MAPS[key].directory + MAPS[key].manifest.file, 'utf8'));
const glb = (file) => { const b = fs.readFileSync(file); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };
const kits = Object.keys(MAPS).filter(key => manifestOf(key).kit);
const LIMITS = { tree: 1500, far: 760, fir: 260, bush: 420, fern: 220, tuft: 60, flower: 130, mushroom: 300, rock: 200, log: 400, stump: 260, leaves: 40, cave: 6000 };
const RARE = 40;                                          // a kind placed fewer times than this on a whole map may have 500 triangles

test('a kit block is refused when a file has no identity or the ground count is wrong', () => {
  const row = (file) => ({ file, sha256: 'a'.repeat(64), bytes: 10 }), kit = { schema: 'HUNT_SCENE_KIT.v1', parts: row('parts.glb'), placements: row('placements.json'), mask: row('mask.webp'), ground: [{ id: 'grass', ...row('ground-grass.webp') }] };
  assert.equal(validateSceneKit(kit), kit);
  for (const bad of [{ ...kit, schema: 'x' }, { ...kit, ground: [] }, { ...kit, ground: Array(6).fill(kit.ground[0]) }, { ...kit, parts: { ...kit.parts, sha256: 'zz' } }, { ...kit, mask: undefined }]) assert.throws(() => validateSceneKit(bad));
});

test('every remade map keeps its projection and fields, and its parts are light enough for a phone', () => {
  assert.ok(kits.includes('hm03'));
  for (const key of kits) {
    const m = manifestOf(key), dir = MAPS[key].directory, doc = glb(dir + m.kit.parts.file), kinds = new Map(doc.scenes[0].nodes.map(i => [doc.nodes[i].name, doc.nodes[i]]));
    assert.deepEqual(m.fields, [`field_${key}_01`, `field_${key}_02`]); validateSceneKit(m.kit);
    const placed = readPlacements(JSON.parse(fs.readFileSync(dir + m.kit.placements.file, 'utf8')), { map: key, kinds: new Set(kinds.keys()) }), total = placed.reduce((n, p) => n + p.rows.length / 6, 0);
    assert.ok(total > 3000 && total <= PLACEMENT_LIMIT, `${key} ${total} parts`);
    for (const { kind } of placed) {
      const { extras, children } = kinds.get(kind); assert.ok(['tall', 'mid', 'low', 'flat'].includes(extras.layer), kind);
      const prims = children.flatMap(i => doc.meshes[doc.nodes[i].mesh].primitives), names = prims.map(p => doc.materials[p.material].name), tris = prims.reduce((n, p, i) => n + (names[i] === 'shade' ? 0 : doc.accessors[p.indices].count / 3), 0);
      assert.equal(new Set(names).size, names.length, kind); assert.ok(names.every(n => ['leaves', 'props', 'glow', 'shade'].includes(n)), kind);
      const limit = kind.includes('-far') ? LIMITS.far : LIMITS[Object.keys(LIMITS).find(k => kind.startsWith(k))]; assert.ok(tris <= Math.max(limit ?? 2000, placed.filter(p => p.kind === kind).length < RARE ? 500 : 0), `${kind} ${tris} triangles`);
      prims.forEach((p, i) => { if (names[i] === 'leaves') assert.ok(p.attributes._WIND_WEIGHT !== undefined && p.attributes.COLOR_0 !== undefined, kind); });
    }
    const mask = fs.readFileSync(dir + m.kit.mask.file); assert.equal(mask.toString('ascii', 12, 16), 'VP8L', 'the mask is lossless');
    const bits = mask.readUInt32LE(21); assert.deepEqual([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1], [MASK_WIDTH, MASK_HEIGHT]);
    assert.ok(fs.readdirSync(dir).reduce((n, f) => n + fs.statSync(dir + f).size, 0) < 4.5 * 1048576, `${key} download`);
  }
});

test('the kit is loaded only for a map that has one, and goes with the map', () => {
  const loader = fs.readFileSync('src/championship/presentation/vs2/huntThree/authoredMapAssets.mjs', 'utf8'), map = fs.readFileSync('src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs', 'utf8');
  assert.match(loader, /manifest\.kit/); assert.match(map, /cleanup\('scene kit',\(\)=>kit\?\.dispose\(\)\)/); assert.match(map, /cleanup\('shadow window',\(\)=>shadowWindow\?\.dispose\(\)\)/);
});
