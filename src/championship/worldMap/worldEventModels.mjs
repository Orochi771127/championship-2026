// World map: the things that stand in a zone as models (Owner 2026-12-23): merchant stall, shrine, trial stone, spring,
// both chests, warp gate and the way-out beacon. They stand in the hunt map's own scene, so its sun, shade, night and
// depth are theirs too. Before, they were flat pictures and painted rings.
//
// Presentation only: it reads the battle's events and chests and never changes them. One file per kind of land
// (parts.glb, five of them), loaded with the zone and freed with it. Every copy shares the file's geometry and the
// few materials made here; only the ones near the view are drawn. Nothing here has a timer: the zone scene calls
// frame() once per frame, the map's own pass asks update() whether a shade can have moved.
import { verifiedExternalBytes } from '../presentation/vs2/huntThree/externalMapAssets.mjs';
import { ownDracoLifecycle } from '../presentation/vs2/huntThree/dracoLifecycle.mjs';
import { createResourceDisposer } from '../presentation/vs2/huntThree/lifecycle.mjs';
import { mapSpaceMatrix, mapSpacePoint, PART_PX } from '../presentation/vs2/huntThree/partInstances.mjs';
import { createHuntWind } from '../presentation/vs2/huntThree/wind.mjs';

export const WORLD_EVENT_MODELS = Object.freeze({
  directory: 'assets/production/props/world-events-r3-20261223/',
  themes: Object.freeze({
    grass: Object.freeze({ file: 'parts.glb', sha256: '779b153ae96d52343bc291319f637a33ca63ac012d52aeae87191eb9bc492372', bytes: 420508 }),
    sand: Object.freeze({ file: 'parts.glb', sha256: '48c98a6a0d140f3daf61a0531343539508c94abf19e8248524278ed792c3e2e5', bytes: 432448 }),
    snow: Object.freeze({ file: 'parts.glb', sha256: '446d1e9eac2bc5593a4f1de433fdd2d7ac3f0a8b7d326fef5198acc32c32237d', bytes: 430196 }),
    ash: Object.freeze({ file: 'parts.glb', sha256: '10fbdc03a7a26edb49f724bd89a6be5157fcc59f8477ee7f38427ffff6faa5c6', bytes: 462328 }),
    hall: Object.freeze({ file: 'parts.glb', sha256: '641ec0094ff74e773810047195bc644270d21c88be5b50c15f161d089fe58291', bytes: 459644 })
  })
});
const THEME_OF = Object.freeze({ hm08: 'sand', hm09: 'hall', hm10: 'hall', hm11: 'hall', hm13: 'snow', hm14: 'ash', hm15: 'ash', hm16: 'sand', hm18: 'sand' });
export const worldEventTheme = mapKey => THEME_OF[mapKey] ?? 'grass';

/** A lid's hinge on the chest (units from the chest's foot), how far it opens, and in what time. */
export const CHEST_LID = Object.freeze({ up: 0.47, back: -0.35, open: -1.92, seconds: 0.35, ajar: -0.3 });
const VIEW_MARGIN = 170;                    // world px round the view: a stall's own size and its evening shade
const FOOT_EDGE = 0.2;                      // units past a thing's foot where no stone or tuft of the map may stand
const SPENT = 0x8a8a8a;
const WARP_TURN = 0.7;                      // radians per second
const easeOutBack = t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

/** What an event looks like now: which model, which of its pieces, spent or alive. */
export function worldEventLook(event) {
  const ready = event.status === 'READY';
  if (event.kind === 'SPRING') return { model: 'spring', pieces: ready ? ['spring', 'spring-water'] : ['spring', 'spring-mud'], spent: false, dark: !ready, open: false };
  if (event.kind === 'CURSED') return { model: 'cursed', pieces: ['cursed-body', 'cursed-lid'], spent: false, dark: !ready, open: !ready };
  if (event.kind === 'MERCHANT') return { model: 'stall', pieces: ['stall'], spent: false, dark: false, open: false };
  const spent = !ready && event.status !== 'ACTIVE';
  return { model: event.kind.toLowerCase(), pieces: [event.kind.toLowerCase()], spent, dark: spent, open: false };
}

const WATER_FRAGMENT = `#include <map_fragment>
	{
		vec2 p = vEventSpot * 5.0; float t = uEventTime;
		vec2 q = p + 0.55 * vec2( sin( p.y * 1.7 + t * 1.1 ), cos( p.x * 1.9 - t * 0.9 ) );
		float w = sin( q.x * 2.3 + t * 1.7 ) * sin( q.y * 2.9 - t * 1.3 ) + 0.5 * sin( q.x * 5.1 - q.y * 3.7 + t * 2.3 );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.86, 0.98, 1.0 ), smoothstep( 0.62, 1.05, w ) * 0.55 );
	}`;

export function createWorldEventModels({ THREE, GLTFLoader, DRACOLoader, dracoDecoderPath, scene, map, mapKey, fieldId = '', signal, calm = false, clearGround = null, baseUrl = globalThis.location?.href, load = null }) {
  const group = new THREE.Group(), owned = [], disposer = createResourceDisposer(), objects = new Map(), wind = createHuntWind({ THREE, fieldId, scale: PART_PX / map.k });
  group.name = 'world-events'; group.matrixAutoUpdate = false; group.matrix.copy(mapSpaceMatrix(THREE, map)); scene.add(group);
  const clock = { value: 0 };
  let models = null, looks = null, changed = false, disposed = false, round = 0;

  async function fetchModels() {
    const theme = worldEventTheme(mapKey), asset = WORLD_EVENT_MODELS.themes[theme], base = new URL(`${WORLD_EVENT_MODELS.directory}${theme}/`, baseUrl);
    // Its pictures lie in the file itself: nothing else may be fetched (as authoredMapAssets.mjs does it).
    const manager = new THREE.LoadingManager(); manager.setURLModifier(url => { if (url.startsWith('blob:') || url.startsWith('data:')) return url; throw new Error('WORLD_EVENT_EXTERNAL_RESOURCE'); });
    const bytes = await verifiedExternalBytes(asset, base, signal), draco = ownDracoLifecycle(new DRACOLoader().setDecoderPath(dracoDecoderPath).setWorkerLimit(1), THREE.REVISION).loader;
    try { return await new GLTFLoader(manager).setDRACOLoader(draco).parseAsync(bytes, ''); } finally { draco.dispose(); }
  }
  const material = (from, options = {}) => { const m = new THREE.MeshLambertMaterial(Object.assign({ name: `event-${from.name}`, map: from.map ?? null, vertexColors: from.vertexColors, side: from.side }, options)); owned.push(m); return m; };
  function makeLooks(gltf) {
    const from = {}; gltf.scene.traverse(node => { if (node.isMesh) from[node.material.name] ??= node.material; });
    const glow = { emissiveMap: from.glow.emissiveMap ?? from.glow.map, emissive: 0xffffff };
    looks = {
      props: material(from.props), 'props-spent': material(from.props, { color: SPENT }),
      glow: material(from.glow, glow), 'glow-dark': material(from.glow, { color: SPENT }),
      water: material(from.props, { name: 'event-water' })
    };
    if (from.leaves) { looks.leaves = wind.attach(material(from.leaves)); looks['leaves-spent'] = wind.attach(material(from.leaves, { color: SPENT })); }
    looks.water.onBeforeCompile = shader => {
      shader.uniforms.uEventTime = clock;
      shader.vertexShader = `varying vec2 vEventSpot;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvEventSpot = position.xz + vec2( 0.0, position.y );')}`;
      shader.fragmentShader = `varying vec2 vEventSpot; uniform float uEventTime;\n${shader.fragmentShader.replace('#include <map_fragment>', WATER_FRAGMENT)}`;
    };
    looks.water.customProgramCacheKey = () => 'world-event-water';
  }
  const ready = (async () => {
    const gltf = await (load ?? fetchModels)();
    if (disposed) { disposer.gltf(gltf); return; }
    models = { gltf, of: new Map(gltf.scene.children.map(node => [node.name, node])) }; makeLooks(gltf);
  })();
  ready.catch(() => {});                                  // the zone scene waits for `ready` and reports it

  /** One standing thing: its pieces with shared geometry, on the ground at world px (x, y). */
  function stand(id, pieces, x, y, height) {
    const node = new THREE.Group(), parts = new Map(), foot = new THREE.Box3(); node.name = id;
    for (const name of pieces) {
      const source = models.of.get(name); if (!source) throw new Error(`WORLD_EVENT_PIECE_MISSING:${name}`);
      const piece = new THREE.Group(); piece.name = name;
      source.traverse(from => {
        if (!from.isMesh) return;
        if (!name.endsWith('-lid') && from.material.name === 'props') foot.expandByPoint((from.geometry.boundingBox ?? (from.geometry.computeBoundingBox(), from.geometry.boundingBox)).min).expandByPoint(from.geometry.boundingBox.max);
        const mesh = new THREE.Mesh(from.geometry, name === 'spring-water' ? looks.water : looks[from.material.name]);
        mesh.userData.look = from.material.name; mesh.castShadow = from.material.name !== 'glow' && name !== 'spring-water'; mesh.receiveShadow = true; piece.add(mesh);
      });
      if (name.endsWith('-lid')) piece.position.set(0, CHEST_LID.up, CHEST_LID.back);
      parts.set(name, piece); node.add(piece);
    }
    // Heights are the map's own (scene units); this space counts 32 world px per unit.
    node.position.fromArray(mapSpacePoint(map, x, y, height * map.k / PART_PX)); node.visible = false; group.add(node);
    if (clearGround && !foot.isEmpty()) {
      const side = PART_PX, deep = PART_PX * map.s;
      clearGround(x, y, { left: (FOOT_EDGE - foot.min.x) * side, right: (FOOT_EDGE + foot.max.x) * side, up: (FOOT_EDGE - foot.min.z) * deep, down: (FOOT_EDGE + foot.max.z) * deep });
    }
    const made = { node, parts, x, y, seen: 0, key: '', openedAt: null, shade: 0, lid: parts.get('chest-lid') ?? parts.get('cursed-lid') ?? null };
    objects.set(id, made); return made;
  }
  function dress(thing, spent, dark) {
    for (const [name, piece] of thing.parts) for (const mesh of piece.children) {
      const look = mesh.userData.look; if (name === 'spring-water') continue;
      mesh.material = look === 'glow' ? looks[dark ? 'glow-dark' : 'glow'] : looks[spent ? `${look}-spent` : look];
    }
  }
  function showing(thing, inSight, view) {
    thing.seen = round;
    const on = inSight && thing.x > view.left - VIEW_MARGIN && thing.x < view.right + VIEW_MARGIN && thing.y > view.top - VIEW_MARGIN && thing.y < view.bottom + VIEW_MARGIN;
    if (thing.node.visible !== on) { thing.node.visible = on; changed = true; }
    return on;
  }
  /** Shut, lifted a little while it is worked on, or thrown back once it is open. */
  function moveLid(thing, open, progress, time) {
    if (open && thing.openedAt === null) thing.openedAt = thing.key === '' ? -1e6 : time;      // met already open: no show
    const t = open ? Math.min(1, (time - thing.openedAt) / CHEST_LID.seconds) : 0;
    const turn = open ? CHEST_LID.open * (calm ? 1 : easeOutBack(t)) : CHEST_LID.ajar * progress, shake = !open && progress > 0 && !calm ? Math.sin(time * 42) * 0.05 * progress : 0;
    thing.lid.rotation.x = turn; thing.node.rotation.z = shake;
    // The shade is drawn again for a real move of the lid, not for every shiver of the lock.
    if (Math.abs(turn - thing.shade) > (t === 1 || turn === 0 ? 1e-4 : 0.3)) { thing.shade = turn; changed = true; }
  }

  return Object.freeze({
    ready,
    /**
     * state: the battle's; zone: its warps and way out; seen(x, y): the tamer has seen this place;
     * view: the shown part of the map in world px; heightAt(x, y): the ground's height.
     */
    frame({ state, zone, time, seen, view, heightAt }) {
      if (!models || disposed) return;
      round++; clock.value = calm ? 0 : time % 3600;
      looks.glow.emissiveIntensity = calm ? 1 : 1 + 0.35 * Math.sin(time * 3);
      const at = (id, pieces, x, y) => objects.get(id) ?? stand(id, pieces, x, y, heightAt(x, y));
      for (const event of state.events ?? []) {
        const look = worldEventLook(event);
        const thing = at(`event:${event.id}`, look.model === 'spring' ? ['spring', 'spring-water', 'spring-mud'] : look.pieces, event.x, event.y);
        if (!showing(thing, seen(event.x, event.y), view)) continue;
        if (thing.lid) moveLid(thing, look.open, 0, time);
        const key = `${look.pieces}:${look.spent}:${look.dark}`;
        if (key !== thing.key) { thing.key = key; dress(thing, look.spent, look.dark); if (look.model === 'spring') for (const [name, piece] of thing.parts) piece.visible = look.pieces.includes(name); changed = true; }
      }
      for (const chest of state.chests ?? []) {
        const thing = at(`chest:${chest.id}`, ['chest-body', 'chest-lid'], chest.x, chest.y);
        if (!showing(thing, seen(chest.x, chest.y), view)) continue;
        moveLid(thing, Boolean(chest.opened), chest.progress ?? 0, time);
        const old = Boolean(chest.opened) && time - thing.openedAt > 4, key = old ? 'spent' : chest.opened ? 'open' : 'shut';
        if (key !== thing.key) { thing.key = key; dress(thing, old, key !== 'shut'); }
      }
      for (let i = 0; i < (zone.warps?.length ?? 0); i++) for (const end of ['a', 'b']) {
        const [tx, ty] = zone.warps[i][end], thing = at(`warp:${i}${end}`, ['warp'], tx * 16 + 8, ty * 16 + 8);
        if (showing(thing, seen(thing.x, thing.y), view) && !calm) for (const mesh of thing.parts.get('warp').children) if (mesh.userData.look === 'glow') mesh.rotation.y = time * WARP_TURN % (Math.PI * 2);
      }
      const out = zone.spawns?.extraction;
      if (out) showing(at('beacon', ['beacon'], out.x, out.y), seen(out.x, out.y), view);
      for (const thing of objects.values()) if (thing.seen !== round && thing.node.visible) { thing.node.visible = false; changed = true; }
    },
    /** From the map's own pass, before it draws: true when a shade can have moved since the last call. */
    update({ now }) { if (!models || disposed) return false; wind.update({ now }); const moved = changed; changed = false; return moved; },
    diagnostics: () => ({ theme: worldEventTheme(mapKey), standing: objects.size, shown: [...objects.values()].filter(o => o.node.visible).length }),
    dispose() {
      if (disposed) return; disposed = true;
      scene.remove(group); objects.clear(); wind.dispose(); for (const m of owned) m.dispose();
      if (models) disposer.gltf(models.gltf);
      models = looks = null;
    }
  });
}
