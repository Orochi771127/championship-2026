// Thousands of small models on one hunt map: trees, bushes, ferns, stones, tufts, flowers.
//
// One GLB holds every kind once; a placement file says where each stands. Each kind is drawn with one
// instanced call per material, and only the ones near the view are handed to the GPU: the list is
// rebuilt when the view has moved a step, never per frame. Positions are the map's own world
// pixels, the same as the walk grid, so nothing here can move a tile.
export const PLACEMENT_FIELDS = 6;                    // x, y, h, turn, size, tint
export const PLACEMENT_LIMIT = 20_000;
export const PART_TURN_DEGREES = 35;                  // the camera is fixed: a part never shows its back
export const PART_VIEW_STEP = 48;                     // world px the view may move before the list is rebuilt
export const PART_PX = 32;                            // world px per unit of a part (the ranch cages' unit)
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

export function createHuntPartLayer({ THREE, partsScene, placements, map, wind = null, toSun = [-30, 65, 40] }) {
  const group = new THREE.Group();
  group.name = 'hunt-parts';                         // its parent carries mapSpaceMatrix()
  const nodes = new Map(partsScene.children.map(node => [node.name, node]));
  const reach = shadeReach(map, toSun);
  const materials = new Map(), kinds = [], tone = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), scale = new THREE.Vector3();

  // The delivered materials are PBR with nothing to reflect: matt ones look the same here and cost less.
  function material(source, reacts) {
    const leaves = source.name === 'leaves', key = `${source.name}:${leaves && reacts}`;
    if (materials.has(key)) return materials.get(key);
    const made = new THREE.MeshLambertMaterial({ name: `hunt-part-${key}`, map: source.map ?? null, vertexColors: source.vertexColors, side: leaves ? THREE.DoubleSide : THREE.FrontSide });
    if (source.emissiveMap) { made.emissiveMap = source.emissiveMap; made.emissive.set(0xffffff); }
    if (leaves) wind?.attach(made, { reacts });
    materials.set(key, made);
    return made;
  }

  function shadeMaterial() {
    if (!materials.has('shade')) materials.set('shade', new THREE.MeshBasicMaterial({ name: 'hunt-part-shade' }));
    return materials.get('shade');
  }

  for (const { kind, rows } of placements) {
    const node = nodes.get(kind), extras = node?.userData ?? {}, count = rows.length / PLACEMENT_FIELDS;
    if (!node || !LAYERS.has(extras.layer)) throw new Error(`HUNT_PART_KIND:${kind}`);
    if (!count) continue;
    const matrices = new Float32Array(count * 16), colors = new Float32Array(count * 3);
    let largest = 0;
    for (let i = 0; i < count; i++) {
      const [x, y, h, turn, percent, tint] = rows.subarray(i * PLACEMENT_FIELDS, (i + 1) * PLACEMENT_FIELDS), size = percent / 100;
      largest = Math.max(largest, size);
      tone.compose(at.fromArray(mapSpacePoint(map, x, y, h / 100)), quaternion.setFromAxisAngle(up, turn / 127 * PART_TURN_DEGREES * Math.PI / 180), scale.setScalar(size)).toArray(matrices, i * 16);
      colors.set(placementTint(tint), i * 3);
    }
    const instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(matrices.length), 16), instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors.length), 3);
    instanceMatrix.setUsage(THREE.DynamicDrawUsage); instanceColor.setUsage(THREE.DynamicDrawUsage);
    const tall = extras.layer === 'tall', meshes = [];
    node.updateWorldMatrix(true, true);
    const inverse = new THREE.Matrix4().copy(node.matrixWorld).invert();
    // A crown throws the shade of its own plain hull (material `shade`): the same picture for a tenth of the triangles.
    let hull = false;
    node.traverse((source) => { hull ||= source.isMesh && source.material.name === 'shade'; });
    node.traverse((source) => {
      if (!source.isMesh) return;
      const part = source.material.name;
      const local = new THREE.Matrix4().multiplyMatrices(inverse, source.matrixWorld);
      if (local.elements.some((v, i) => Math.abs(v - (i % 5 === 0 ? 1 : 0)) > 1e-4)) throw new Error(`HUNT_PART_TRANSFORM:${kind}`);
      const mesh = new THREE.InstancedMesh(source.geometry, part === 'shade' ? shadeMaterial() : material(source.material, !tall), 0);
      mesh.instanceMatrix = instanceMatrix; mesh.instanceColor = instanceColor;
      mesh.name = `${kind}:${part}`; mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false;
      mesh.castShadow = part === 'shade' || (extras.layer !== 'flat' && (extras.height ?? 1) > 0.16 && !(hull && part === 'leaves')); mesh.receiveShadow = part !== 'shade';
      if (part !== 'props' && part !== 'glow' && wind) mesh.customDepthMaterial = wind.depthMaterial();
      if (part === 'shade') {                            // there for the sun only: nothing to draw in the picture itself
        mesh.onBeforeShadow = () => { mesh.count = mesh.userData.drawn; };
        mesh.onAfterShadow = () => { mesh.count = 0; };
      }
      group.add(mesh); meshes.push(mesh);
    });
    // How far a part shows past its foot, in world px: its crown, its height up the screen, and its shade.
    const crown = (extras.crown ?? 1) * largest * PART_PX, tallest = (extras.height ?? 1) * largest, dx = reach[0] * tallest, dy = reach[1] * tallest;
    kinds.push({ kind, rows, count, matrices, colors, instanceMatrix, instanceColor, meshes,
      left: crown + Math.max(0, dx), right: crown + Math.max(0, -dx), above: crown + Math.max(0, dy), below: crown + Math.max(tallest * PART_PX * map.c, -dy), triangles: meshes.filter(m => m.receiveShadow).reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3, 0) });
  }

  let key = '', drawn = 0, triangles = 0;
  function fill(test) {
    drawn = 0; triangles = 0;
    for (const k of kinds) {
      let n = 0;
      const m = k.instanceMatrix.array, c = k.instanceColor.array;
      for (let i = 0; i < k.count; i++) {
        if (!test(k, k.rows[i * PLACEMENT_FIELDS], k.rows[i * PLACEMENT_FIELDS + 1])) continue;
        m.set(k.matrices.subarray(i * 16, i * 16 + 16), n * 16); c.set(k.colors.subarray(i * 3, i * 3 + 3), n * 3); n++;
      }
      for (const [attribute, size] of [[k.instanceMatrix, 16], [k.instanceColor, 3]]) {
        attribute.clearUpdateRanges(); attribute.addUpdateRange(0, n * size); attribute.needsUpdate = true;
      }
      for (const mesh of k.meshes) { mesh.userData.drawn = n; mesh.count = mesh.receiveShadow ? n : 0; mesh.visible = n > 0; }
      drawn += n; triangles += n * k.triangles;
    }
  }

  return Object.freeze({
    group,
    /** rect: the visible world px. Returns true when other parts are drawn than before (the shadow map is stale then). */
    update(rect) {
      const step = PART_VIEW_STEP, next = [rect.left / step, rect.top / step, rect.right - rect.left, rect.bottom - rect.top].map(Math.floor).join(':');
      if (next === key) return false;
      key = next;
      const [left, top, right, bottom] = [rect.left - step, rect.top - step, rect.right + step, rect.bottom + step];
      fill((k, x, y) => x >= left - k.left && x <= right + k.right && y >= top - k.above && y <= bottom + k.below);
      return true;
    },
    /** Every part at once, for a one-time look at the whole map (sun shade); the next update() thins it out again. */
    showAll() { key = ''; fill(() => true); },
    dispose() {
      for (const k of kinds.splice(0)) for (const mesh of k.meshes) { group.remove(mesh); mesh.dispose(); }
      for (const m of materials.values()) m.dispose();
      materials.clear();
    },
    diagnostics: () => ({ kinds: kinds.length, placed: kinds.reduce((n, k) => n + k.count, 0), drawn, triangles, drawCalls: kinds.reduce((n, k) => n + k.meshes.filter(m => m.visible).length, 0) })
  });
}
