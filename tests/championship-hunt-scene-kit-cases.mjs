// The files of a remade hunt map: manifest, parts, placements, mask, ground (sceneKit.mjs and the shipped hm03 kit).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import fs from 'node:fs';
import { MAPS } from '../src/championship/presentation/vs2/huntThree/manifestBindings.mjs';
import { MASK_HEIGHT, MASK_WIDTH, validateSceneKit, landMaterial, landCastsShadow } from '../src/championship/presentation/vs2/huntThree/sceneKit.mjs';
import { PLACEMENT_LIMIT, planPartCalls, readPlacements } from '../src/championship/presentation/vs2/huntThree/partInstances.mjs';

const manifestOf = (key) => JSON.parse(fs.readFileSync(MAPS[key].directory + MAPS[key].manifest.file, 'utf8'));
const glb = (file) => { const b = fs.readFileSync(file); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };
const kits = Object.keys(MAPS).filter(key => manifestOf(key).kit);
// What a phone pays is what one screen of it draws, so that is the first limit. The models before the remake drew 1.23 million
// triangles in every frame of hm03 on a phone; a remade map may draw a third of that in its fullest screen.
const VIEW = { width: 512, height: 1109, triangles: 410_000 };                // 375 x 812 px at the hunt's scale 0.732, in world px
// The kinds that stand by the hundred, so that no single one eats that share: a crown is 1,000 to 1,800 leaf triangles, the ranch cages' own is 2,600.
// cactus 470: the canyon's own plant, 65 of them on the whole map, about four in a screen.
// snow lumps, aloes, hibiscus, star flowers, shrubs and sprigs: the small kinds of the snow map, the oasis and the ruins, as their makers built them.
// tuft 80 (60 before): the savanna's blades are folded, so that they are not black against its low sun: 66 and 72 triangles, 439 tufts on the whole map.
const LIMITS = { tree: 2000, far: 1400, fir: 520, spruce: 1000, reed: 220, cattail: 90, lily: 130, palm: 220, cushion: 200, shell: 40, cactus: 470, snow: 130, aloe: 80, hibiscus: 250, star: 60, shrub: 190, sprig: 60, bush: 490, boulder: 120, stone: 120, cobble: 60, rail: 70, lantern: 180, fern: 560, broad: 400, pebble: 80, slab: 40, leafy: 40, 'leaf-a': 50, 'leaf-b': 50, taro: 90, tuft: 80, weed: 40, pebbles: 60, flower: 150, mushroom: 460, rock: 200, 'log-a': 520, 'stump-a': 260, leaves: 40, cave: 6000 };
const OWN = { hm04: { palm: 830 } };                    // one map's own limits: the jungle's palms are its trees, 553 to 823 triangles (a tree may have 2,000); everywhere else a palm stays a small one
const CALLS = 28;                                         // and a phone's main thread pays by the call: the first hm03 kit took up to 60, trunk, crown and every variant apart
const RARE = 40, LANDMARK = 4000, BIG = { 'plant-a': 4100, kapok: 4600 };   // a kind placed fewer times than this on a whole map is a landmark: one or two in a screen; BIG: the factory's one cooling plant has 4,018, each of the jungle's two old trees 4,576
// leaf-a, leaf-b, taro: the jungle's big leaves, up to 142 of a kind on the whole map, 50 to 86 triangles each.

test('a kit block is refused when a file has no identity or the ground count is wrong', () => {
  const row = (file) => ({ file, sha256: 'a'.repeat(64), bytes: 10 }), kit = { schema: 'HUNT_SCENE_KIT.v1', parts: row('parts.glb'), placements: row('placements.json'), mask: row('mask.webp'), ground: [{ id: 'grass', ...row('ground-grass.webp') }] };
  assert.equal(validateSceneKit(kit), kit);
  for (const bad of [{ ...kit, schema: 'x' }, { ...kit, ground: [] }, { ...kit, ground: Array(6).fill(kit.ground[0]) }, { ...kit, parts: { ...kit.parts, sha256: 'zz' } }, { ...kit, mask: undefined }, { ...kit, liquid: { clear: { deep: '#1f7cc4' } } }, { ...kit, wade: [[1, 2, 3]] }, { ...kit, wade: [[5, 0, 4, 9]] }, { ...kit, depth: { ...kit.mask, sha256: 'zz' } }]) assert.throws(() => validateSceneKit(bad));
  const wet = { ...kit, liquid: { clear: { deep: 0x1f7cc4 } } }; assert.equal(validateSceneKit(wet), wet);
});

test('every remade map keeps its projection and fields, and its parts are light enough for a phone', () => {
  assert.ok(kits.includes('hm03'));
  for (const key of kits) {
    const m = manifestOf(key), dir = MAPS[key].directory, doc = glb(dir + m.kit.parts.file), kinds = new Map(doc.scenes[0].nodes.map(i => [doc.nodes[i].name, doc.nodes[i]]));
    assert.deepEqual(m.fields, MAPS[key].fields); validateSceneKit(m.kit);
    const placed = readPlacements(JSON.parse(fs.readFileSync(dir + m.kit.placements.file, 'utf8')), { map: key, kinds: new Set(kinds.keys()) }), total = placed.reduce((n, p) => n + p.rows.length / 6, 0);
    if (key === 'hm11') { assert.deepEqual([total, [...kinds.keys()], doc.meshes], [0, ['none'], undefined], 'the sewer alone has everything in its land'); continue; }
    assert.ok(total > 300 && total <= PLACEMENT_LIMIT, `${key} ${total} parts`);
    const heavy = [], sizes = [];
    for (const { kind, rows } of placed) {
      const count = rows.length / 6;
      const { extras, children } = kinds.get(kind); assert.ok(['tall', 'mid', 'low', 'flat'].includes(extras.layer), kind);
      const prims = children.flatMap(i => doc.meshes[doc.nodes[i].mesh].primitives), names = prims.map(p => doc.materials[p.material].name), tris = prims.reduce((n, p, i) => n + (names[i] === 'shade' ? 0 : doc.accessors[p.indices].count / 3), 0);
      assert.equal(new Set(names).size, names.length, kind); assert.ok(names.every(n => ['leaves', 'props', 'glow', 'shade'].includes(n)), kind);
      const name = Object.keys(LIMITS).find(k => kind.startsWith(k)), limit = kind.includes('-far') ? LIMITS.far : OWN[key]?.[name] ?? LIMITS[name]; assert.ok(tris <= (count < RARE ? BIG[kind] ?? LANDMARK : limit ?? 0), `${kind} ${tris} triangles, ${count} times`);
      sizes.push({ kind, count, layer: extras.layer, triangles: tris, glow: names.includes('glow') });
      for (let i = 0; i < rows.length; i += 6) { const size = rows[i + 4] / 100 * 32; heavy.push([rows[i], rows[i + 1], kind, extras.crown * size, extras.height * size * Math.cos(m.projection.elevationDegrees * Math.PI / 180)]); }
      prims.forEach((p, i) => { if (names[i] === 'leaves') assert.ok(p.attributes._WIND_WEIGHT !== undefined && p.attributes.COLOR_0 !== undefined, kind); });
    }
    // A copy costs what its whole unit has (partInstances.mjs: small variants share one call and each copy carries them all).
    const { units, fixed } = planPartCalls(sizes), unitOf = new Map(units.flatMap(u => u.map(k => [k.kind, u]))), costOf = new Map(sizes.map(k => [k.kind, unitOf.get(k.kind)?.reduce((n, u) => n + u.triangles, 0) ?? k.triangles]));
    const screen = (left, top) => { const calls = new Set(); let tris = 0; for (const [x, y, kind, crown, tall] of heavy) if (x > left - crown && x < left + VIEW.width + crown && y > top - crown && y < top + VIEW.height + tall) { tris += costOf.get(kind); calls.add(unitOf.get(kind) ?? `${Math.floor(x / 720)}:${Math.floor(y / 720)}`); } return [tris, calls.size]; };
    let fullest = [0], most = [0]; assert.ok(fixed.every(k => k.count <= 8));
    for (let top = 0; top + VIEW.height <= 2880; top += 160) for (let left = 0; left + VIEW.width <= 2880; left += 160) { const [n, calls] = screen(left, top); if (n > fullest[0]) fullest = [n, left, top]; if (calls > most[0]) most = [calls, left, top]; }
    assert.ok(fullest[0] <= VIEW.triangles, `${key}: the screen at ${fullest[1]},${fullest[2]} draws ${fullest[0]} triangles`);
    assert.ok(most[0] <= CALLS, `${key}: the screen at ${most[1]},${most[2]} takes ${most[0]} calls`);
    const mask = fs.readFileSync(dir + m.kit.mask.file); assert.equal(mask.toString('ascii', 12, 16), 'VP8L', 'the mask is lossless');
    const bits = mask.readUInt32LE(21); assert.deepEqual([(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1], [MASK_WIDTH, MASK_HEIGHT]);
    assert.ok(fs.readdirSync(dir).reduce((n, f) => n + fs.statSync(dir + f).size, 0) < 4.5 * 1048576, `${key} download`);
  }
});

test('the kit is loaded only for a map that has one, and goes with the map', () => {
  const loader = fs.readFileSync('src/championship/presentation/vs2/huntThree/authoredMapAssets.mjs', 'utf8'), map = fs.readFileSync('src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs', 'utf8');
  assert.match(loader, /manifest\.kit/); assert.match(map, /cleanup\('scene kit',\(\)=>kit\?\.dispose\(\)\)/); assert.match(map, /cleanup\('shadow window',\(\)=>shadowWindow\?\.dispose\(\)\)/);
});

test('what glows in the land keeps its own light and throws no shadow; the rock beside it does', () => {
  const map = new THREE.Texture(), melt = landMaterial(THREE, new THREE.MeshStandardMaterial({ name: 'glow-lava', emissive: 0xff6a12, emissiveMap: map, emissiveIntensity: 0.82 }));
  assert.equal(melt.emissive.getHex(), 0xff6a12); assert.equal(melt.emissiveMap, map); assert.equal(melt.emissiveIntensity, 0.82); assert.equal(landCastsShadow(melt), false);
  const lamp = landMaterial(THREE, new THREE.MeshStandardMaterial({ name: 'glow', color: 0, emissive: 0xfff4de })); assert.equal(lamp.emissive.getHex(), 0xfff4de, 'the sewer\'s lamps are lit'); assert.equal(landCastsShadow(lamp), false);
  const rock = landMaterial(THREE, new THREE.MeshStandardMaterial({ name: 'cliff', emissive: 0x222222, map })); assert.equal(rock.map, map); assert.equal(rock.emissive.getHex(), 0); assert.equal(landCastsShadow(rock), true);
  for (const name of ['ground', 'liquid-lava']) assert.equal(landCastsShadow({ name }), false, name);
});
