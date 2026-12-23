// Thousands of small models on one hunt map: trees, bushes, ferns, stones, tufts, flowers.
//
// One GLB holds every kind once; a placement file says where each stands. A kind (or a family of small
// variants) is drawn with one instanced call, and only the ones near the view are handed to the GPU: the list
// is rebuilt when the view has moved a step, never per frame. What stands a few times on the whole map is built
// into fixed blocks (mergeParts.mjs). Positions are the map's own world pixels, the same as the walk grid, so
// nothing here can move a tile.
import { installMergedPart, mergePartGeometry } from './mergeParts.mjs';

export const PLACEMENT_FIELDS = 6;                    // x, y, h, turn, size, tint
export const PLACEMENT_LIMIT = 24_000;
export const PART_TURN_DEGREES = 35;                  // the camera is fixed: a part never shows its back
export const PART_VIEW_STEP = 48;                     // world px the view may move before the list is rebuilt
export const PART_PX = 32;                            // world px per unit of a part (the ranch cages' unit)
export const FAMILY_TRIANGLES = 750;                  // variants share a call up to this many triangles together: each copy carries them all
export const FIXED_COPIES = 8;                       // a kind that stands no more often than this goes into the fixed blocks
const FIXED_BLOCK = 720;                             // world px
const LAYERS = new Set(['tall', 'mid', 'low', 'flat']);

/** Validates a placement file and returns [{ kind, rows: Int32Array }] with the rows nearest to the camera first. */
export function readPlacements(json, { map, kinds, size = 2880 }) {
  if (json?.schema !== 'HUNT_PLACEMENTS.v1' || json.map !== map || typeof json.kinds !== 'object') throw new Error('HUNT_PLACEMENTS_SCHEMA');
  let total = 0;
  const out = [];
  for (const [kind, flat] of Object.entries(json.kinds)) {
    if (!kinds.has(kind)) throw new Error(`HUNT_PLACEMENTS_UNKNOWN_KIND:${kind}`);
    if (!Array.isArray(flat) || flat.length % PLACEMENT_FIELDS || !flat.every(Number.isSafeInteger)) throw new Error(`HUNT_PLACEMENTS_ROW:${kind}`);
    const count = flat.length / PLACEMENT_FIELDS; total += count;
    if (total > PLACEMENT_LIMIT) throw new Error('HUNT_PLACEMENTS_LIMIT');
    const order = Array.from({ length: count }, (_, i) => i * PLACEMENT_FIELDS).sort((a, b) => flat[b + 1] - flat[a + 1]);
    const rows = new Int32Array(flat.length);
    order.forEach((from, i) => { for (let k = 0; k < PLACEMENT_FIELDS; k++) rows[i * PLACEMENT_FIELDS + k] = flat[from + k]; });
    for (let i = 0; i < rows.length; i += PLACEMENT_FIELDS) {
      const [x, y, , turn, percent, tint] = rows.subarray(i, i + PLACEMENT_FIELDS);
      if (x < 0 || y < 0 || x > size || y > size || Math.abs(turn) > 127 || percent < 20 || percent > 400 || tint < 0 || tint > 255) throw new Error(`HUNT_PLACEMENTS_RANGE:${kind}`);
    }
    out.push({ kind, rows });
  }
  return out;
}

/** The matrix that takes map space (origin at the map's centre, +X screen right, +Z to the camera, 32 px per unit) into the scene. */
export function mapSpaceMatrix(THREE, map) {
  const o = map.ground(1440, 1440, 0), x = map.ground(1440 + PART_PX, 1440, 0), z = map.ground(1440, 1440 + PART_PX * map.s, 0);
  const scale = Math.hypot(x[0] - o[0], x[2] - o[2]);
  return new THREE.Matrix4().makeBasis(
    new THREE.Vector3(x[0] - o[0], 0, x[2] - o[2]), new THREE.Vector3(0, scale, 0), new THREE.Vector3(z[0] - o[0], 0, z[2] - o[2])
  ).setPosition(o[0], o[1], o[2]);
}

/** Map-space position h units above the ground spot at world px (x, y), the walk grid's own point. */
export function mapSpacePoint(map, x, y, h = 0) {
  return [(x - 1440) / PART_PX, h, (y - 1440) / (PART_PX * map.s)];
}

/** Where the shade of a point `one unit` high falls, in world px from the point's own ground spot: [right, down]. */
export function shadeReach(map, toSun) {
  const o = map.screen([0, 0, 0]), p = map.screen([-toSun[0] / toSun[1], 0, -toSun[2] / toSun[1]]), unit = PART_PX / map.k;
  return [(p[0] - o[0]) * unit, (p[1] - o[1]) * unit];
}

/** tint 0..255 -> a light and warmth change around 128. */
export function placementTint(tint) {
  const d = (tint - 128) / 128, light = 1 + 0.17 * d;
  return [light * (1 + 0.05 * d), light, light * (1 - 0.07 * d)];
}

const trianglesOf = (geometry) => (geometry.index?.count ?? geometry.attributes.position.count) / 3;
/** tuft-a, tuft-b -> tuft: the variants of one kind. */
export const partFamily = (kind) => kind.replace(/-[^-]+$/, '');

/**
 * Which kinds share a draw call. kinds: [{ kind, count, layer, triangles, glow }] -> { units: [[kind, ...]], fixed: [kind] }.
 * A copy in a unit costs the triangles of all its members, so only small kinds share.
 */
export function planPartCalls(kinds) {
  const families = new Map(), fixed = [];
  for (const k of kinds) {
    if (k.count <= FIXED_COPIES && (k.layer === 'tall' || k.layer === 'mid')) { fixed.push(k); continue; }
    const key = `${partFamily(k.kind)}:${k.layer}`, all = families.get(key) ?? families.set(key, []).get(key), open = all.at(-1);
    if (!k.glow && open && !open[0].glow && open.reduce((n, o) => n + o.triangles, k.triangles) <= FAMILY_TRIANGLES) open.push(k);
    else all.push([k]);
  }
  return { units: [...families.values()].flat(), fixed };
}

export function createHuntPartLayer({ THREE, partsScene, placements, map, wind = null, toSun = [-30, 65, 40] }) {
  const group = new THREE.Group(), hulls = new THREE.Group();
  group.name = 'hunt-parts';                         // its parent carries mapSpaceMatrix()
  hulls.name = 'hunt-part-hulls';                    // seen by the sun alone: hidden until the shadow map is drawn
  const nodes = new Map(partsScene.children.map(node => [node.name, node]));
  const reach = shadeReach(map, toSun);
  const materials = new Map(), units = [], blocks = [], quaternion = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), scale = new THREE.Vector3();
  let picture = null, placed = 0;
  partsScene.traverse((source) => { if (source.isMesh && source.material.name === 'props') picture ??= source.material.map ?? null; });

  // The delivered materials are PBR with nothing to reflect: matt ones look the same here and cost less.
  function material(key, { reacts = false, variants = false, glow = null } = {}) {
    if (materials.has(key)) return materials.get(key);
    const made = new THREE.MeshLambertMaterial({ name: `hunt-part-${key}`, map: glow ? glow.map : picture, vertexColors: true, side: THREE.DoubleSide });
    if (glow?.emissiveMap) { made.emissiveMap = glow.emissiveMap; made.emissive.set(0xffffff); }
    installMergedPart(made, { variants, picture: Boolean(made.map) });
    wind?.attach(made, { reacts });
    materials.set(key, made);
    return made;
  }
  function hullMaterial() {
    if (!materials.has('shade')) materials.set('shade', new THREE.MeshBasicMaterial({ name: 'hunt-part-shade' }));
    return materials.get('shade');
  }
  const openHulls = () => { hulls.visible = true; };
  const castWith = (mesh, use, variants = false) => { if (wind) mesh.customDepthMaterial = wind.depthMaterial(use, variants ? m => installMergedPart(m, { variants }) : null); };

  function readKind({ kind, rows }) {
    const node = nodes.get(kind), extras = node?.userData ?? {};
    if (!node || !LAYERS.has(extras.layer)) throw new Error(`HUNT_PART_KIND:${kind}`);
    const body = [], hull = [];
    let glow = null, props = null;
    node.updateWorldMatrix(true, true);
    const inverse = new THREE.Matrix4().copy(node.matrixWorld).invert();
    node.traverse((source) => {
      if (!source.isMesh) return;
      const local = new THREE.Matrix4().multiplyMatrices(inverse, source.matrixWorld);
      if (local.elements.some((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) > 1e-4)) throw new Error(`HUNT_PART_TRANSFORM:${kind}`);
      if (source.material.name === 'shade') hull.push(source.geometry);
      else if (source.material.name === 'glow') glow = source;
      else { body.push(source.geometry); if (source.material.name === 'props') props = source.geometry; }
    });
    // A crown throws the shade of its own plain hull (material `shade`): the same picture for a tenth of the triangles.
    if (hull.length && props) hull.push(props);
    const count = rows.length / PLACEMENT_FIELDS;
    let largest = 0;
    for (let i = 4; i < rows.length; i += PLACEMENT_FIELDS) largest = Math.max(largest, rows[i] / 100);
    // How far a part shows past its foot, in world px: its crown, its height up the screen, and its shade.
    const crown = (extras.crown ?? 1) * largest * PART_PX, tallest = (extras.height ?? 1) * largest, dx = reach[0] * tallest, dy = reach[1] * tallest;
    return { kind, rows, count, body, hull, glow, layer: extras.layer, casts: extras.layer !== 'flat' && (extras.height ?? 1) > 0.16, triangles: body.reduce((n, g) => n + trianglesOf(g), 0) + (glow ? trianglesOf(glow.geometry) : 0),
      left: crown + Math.max(0, dx), right: crown + Math.max(0, -dx), above: crown + Math.max(0, dy), below: crown + Math.max(tallest * PART_PX * map.c, -dy) };
  }
  const place = ([x, y, h, turn, percent], target) => target.compose(at.fromArray(mapSpacePoint(map, x, y, h / 100)), quaternion.setFromAxisAngle(up, turn / 127 * PART_TURN_DEGREES * Math.PI / 180), scale.setScalar(percent / 100));

  // Every copy of the unit's kinds in one list, nearest to the camera first; `partShown` says which variant a copy is.
  function addUnit(members) {
    const variants = members.length > 1, tall = members[0].layer === 'tall', count = members.reduce((n, k) => n + k.count, 0), order = [];
    members.forEach((k, which) => { for (let i = 0; i < k.count; i++) order.push([k.rows.subarray(i * PLACEMENT_FIELDS, (i + 1) * PLACEMENT_FIELDS), which]); });
    order.sort((a, b) => b[0][1] - a[0][1]);
    const matrices = new Float32Array(count * 16), colors = new Float32Array(count * 3), of = new Uint8Array(count), spots = new Int16Array(count * 2), gone = new Uint8Array(count), matrix = new THREE.Matrix4();
    order.forEach(([row, which], i) => { place(row, matrix).toArray(matrices, i * 16); colors.set(placementTint(row[5]), i * 3); of[i] = which; spots[i * 2] = row[0]; spots[i * 2 + 1] = row[1]; });
    const list = (size) => new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage);
    const instanceMatrix = list(16), instanceColor = list(3), shown = variants ? list(1) : null, name = members.map(k => k.kind).join('+'), hull = members.some(k => k.hull.length), meshes = [];
    const add = (parent, geometry, look, part) => {
      if (shown && geometry.attributes._part_variant) geometry.setAttribute('partShown', shown);
      const mesh = new THREE.InstancedMesh(geometry, look, 0);
      mesh.instanceMatrix = instanceMatrix; mesh.instanceColor = instanceColor;
      mesh.name = `${name}:${part}`; mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = part !== 'hull';
      parent.add(mesh); meshes.push(mesh);
      return mesh;
    };
    const merged = (pick, options) => mergePartGeometry(THREE, members.flatMap((k, variant) => pick(k).map(geometry => ({ geometry, variant }))), options);
    const key = `${tall ? 'tall' : 'low'}${variants ? '-variants' : ''}`, body = add(group, merged(k => k.body), material(key, { reacts: !tall, variants }), 'body');
    body.castShadow = !hull && members.every(k => k.casts);
    if (body.castShadow) { body.onBeforeShadow = openHulls; castWith(body, variants ? 'variants' : 'instanced', variants); }
    if (hull) {
      const cast = add(hulls, merged(k => k.hull.length ? k.hull : k.casts ? k.body : [], { shadeOnly: true }), hullMaterial(), 'hull');
      cast.castShadow = true; castWith(cast, variants ? 'variants' : 'instanced', variants);
    }
    for (const k of members) if (k.glow) add(group, mergePartGeometry(THREE, [{ geometry: k.glow.geometry }]), material('glow', { glow: k.glow.material }), 'glow');
    units.push({ members, count, matrices, colors, of, spots, gone, instanceMatrix, instanceColor, shown, meshes, triangles: members.reduce((n, k) => n + k.triangles, 0) });
  }

  /** Landmarks and other rare things: built where they stand, one mesh per block of the map. */
  function addFixed(kinds) {
    const byBlock = new Map();
    for (const k of kinds) for (let i = 0; i < k.count; i++) {
      const row = k.rows.subarray(i * PLACEMENT_FIELDS, (i + 1) * PLACEMENT_FIELDS), key = `${Math.floor(row[0] / FIXED_BLOCK)}-${Math.floor(row[1] / FIXED_BLOCK)}`;
      if (!byBlock.has(key)) byBlock.set(key, []);
      byBlock.get(key).push({ k, row, matrix: place(row, new THREE.Matrix4()), tone: placementTint(row[5]) });
    }
    for (const [key, things] of byBlock) {
      const meshes = [], add = (geometry, look, part) => {
        const mesh = new THREE.Mesh(geometry, look);
        mesh.name = `fixed-${key}:${part}`; mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = true; mesh.castShadow = part === 'body'; mesh.onBeforeShadow = openHulls;
        group.add(mesh); meshes.push(mesh);
        return mesh;
      };
      castWith(add(mergePartGeometry(THREE, things.flatMap(({ k, matrix, tone }) => k.body.map(geometry => ({ geometry, matrix, tone })))), material('fixed'), 'body'), 'fixed');
      const lit = things.filter(({ k }) => k.glow);
      if (lit.length) add(mergePartGeometry(THREE, lit.map(({ k, matrix }) => ({ geometry: k.glow.geometry, matrix }))), material('glow-fixed', { glow: lit[0].k.glow.material }), 'glow');
      blocks.push({ things, meshes, triangles: things.reduce((n, { k }) => n + k.triangles, 0) });
    }
  }

  const kinds = placements.filter(p => p.rows.length).map(readKind), plan = planPartCalls(kinds);
  for (const k of kinds) placed += k.count;
  if (plan.fixed.length) addFixed(plan.fixed);
  // The sun's pass walks the group in order: whatever throws a shade before the hulls opens them (openHulls), so they
  // never cost a call in the picture itself. This empty mesh does it where nothing else in view throws one.
  const gate = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), hullMaterial());
  gate.name = 'hunt-part-gate'; gate.frustumCulled = false; gate.castShadow = true; gate.scale.setScalar(0); gate.visible = false; gate.onBeforeShadow = openHulls;
  hulls.visible = false;
  for (const members of plan.units) addUnit(members);
  if (hulls.children.length) group.add(gate, hulls);

  let key = '', drawn = 0, triangles = 0;
  function fill(test) {
    drawn = 0; triangles = 0;
    for (const u of units) {
      let n = 0;
      const m = u.instanceMatrix.array, c = u.instanceColor.array, v = u.shown?.array;
      for (let i = 0; i < u.count; i++) {
        const k = u.members[u.of[i]];
        if (u.gone[i] || !test(k, u.spots[i * 2], u.spots[i * 2 + 1])) continue;
        m.set(u.matrices.subarray(i * 16, i * 16 + 16), n * 16); c.set(u.colors.subarray(i * 3, i * 3 + 3), n * 3); if (v) v[n] = u.of[i];
        n++;
      }
      for (const attribute of [u.instanceMatrix, u.instanceColor, u.shown]) if (attribute) {
        attribute.clearUpdateRanges(); attribute.addUpdateRange(0, n * attribute.itemSize); attribute.needsUpdate = true;
      }
      for (const mesh of u.meshes) { mesh.count = n; mesh.visible = n > 0; }
      drawn += n; triangles += n * u.triangles;
    }
    for (const b of blocks) {
      const near = b.things.filter(({ k, row }) => test(k, row[0], row[1])).length;
      for (const mesh of b.meshes) mesh.visible = near > 0;
      drawn += near; if (near) triangles += b.triangles;
    }
    gate.visible = hulls.children.some(m => m.visible) && !group.children.some(m => m.visible && m.castShadow && m !== gate);
  }

  return Object.freeze({
    group,
    /** Call before every draw. rect: the visible world px. Returns true when other parts are drawn than before (the shadow map is stale then). */
    update(rect) {
      hulls.visible = false;
      const step = PART_VIEW_STEP, next = [rect.left / step, rect.top / step, rect.right - rect.left, rect.bottom - rect.top].map(Math.floor).join(':');
      if (next === key) return false;
      key = next;
      const [left, top, right, bottom] = [rect.left - step, rect.top - step, rect.right + step, rect.bottom + step];
      fill((k, x, y) => x >= left - k.left && x <= right + k.right && y >= top - k.above && y <= bottom + k.below);
      return true;
    },
    /**
     * Something is put on the open ground here (world map mode's stall, chests, gates): the ankle-high parts inside
     * the box (world px round x, y) are left out from now on, so no stone or tuft comes through its floor.
     */
    clear(x, y, { left, right, up, down }) {
      for (const u of units) {
        if (u.members[0].layer !== 'low' && u.members[0].layer !== 'flat') continue;
        for (let i = 0; i < u.count; i++) {
          const dx = u.spots[i * 2] - x, dy = u.spots[i * 2 + 1] - y;
          if (dx >= -left && dx <= right && dy >= -up && dy <= down) { u.gone[i] = 1; key = ''; }
        }
      }
    },
    /** Every part at once, for a one-time look at the whole map (sun shade); the next update() thins it out again. */
    showAll() { key = ''; fill(() => true); },
    dispose() {
      for (const { meshes } of [...units.splice(0), ...blocks.splice(0)]) for (const mesh of meshes) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.dispose?.(); }
      gate.geometry.dispose(); group.remove(gate, hulls);
      for (const m of materials.values()) m.dispose();
      materials.clear();
    },
    diagnostics: () => {
      const seen = [...units, ...blocks].flatMap(u => u.meshes).filter(m => m.visible);
      return { kinds: kinds.length, placed, drawn, triangles, drawCalls: seen.filter(m => m.parent === group).length + gate.visible, hullCalls: seen.filter(m => m.parent === hulls).length };
    }
  });
}
