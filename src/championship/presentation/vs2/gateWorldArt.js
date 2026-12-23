// The picture on the world globe (Owner 2026-12-23: 「這個球還需要優化嗎？…那種彩色的區域，現在看起來就很low」).
//
// Every region wears the ground of its own hunt map, small copies of that map's own models stand on it, the sea moves,
// thin clouds drift, and a region under weather has it over it. Both globes use this module: the one that chooses a hunt
// (createGateSelectThreePresentation.js) and the world map mode's own (worldMap/worldGlobe.js).
//
// Presentation only. Places, points and controls stay with the globes. Nothing here has a clock: the globe that owns the
// picture calls advance(). Until the files are there the globe is a plain sea; if they do not come it wears its old
// painted ground (createGateWorldGeometry, createGateLandmarkGeometry).
import * as THREE from '../../../../node_modules/three/build/three.module.js';
import { gateWorldPoint, gateWorldRegion } from './gateWorldLayout.js';
import { verifiedExternalBytes } from './huntThree/externalMapAssets.mjs';
import { ownDracoLifecycle } from './huntThree/dracoLifecycle.mjs';
import { abortable } from './huntThree/lifecycle.mjs';
import { flashScale } from '../presentationPreferences.js';

export const GATE_WORLD_ART = Object.freeze({
  directory: 'assets/production/gate/world-r1-20261223/',
  surface: Object.freeze({ file: 'surface.webp', sha256: '73f1f2c4ebd282d5dfd739010e82bcaed7ae2afc127e5bb332a07daa70987818', bytes: 321804 }),
  sky: Object.freeze({ file: 'sky.webp', sha256: '2699f017ca9dfc0fa58983c7cde4bb0dabccfbcb97a0f26824e43f768c71f228', bytes: 29598 }),
  veil: Object.freeze({ file: 'veil.webp', sha256: '77834a456f89a4987f10069a040de057b8c537ef98f7758b1d3c72b4bcab1cb1', bytes: 3786 }),
  models: Object.freeze({ file: 'models.glb', sha256: 'dd9ed701a36951be18e765adfe15480ea70351956934887bcbd0298335b9ef3a', bytes: 675080 })
});
/** The globe moves slowly: this many milliseconds between two pictures are enough while nobody turns it. */
export const GATE_WORLD_FRAME_MS = 40;
const SEA = 0x1b5fb0;
const REVEAL_SECONDS = 0.45;
const CLOUD_RADIUS = 2.27;
// Weather over a region: [size, height over the middle of the globe, tint, how thick] for each veil; `fall` is what
// comes out of it: tint, how many, speed (rounds per second, below zero it rises), width and length of one.
const RAIN_FALL = Object.freeze({ tint: 0xa9dcff, count: 16, speed: 1.5, wide: 0.0042, long: 0.055, deep: 0.2 });
export const GATE_WORLD_SKIES = Object.freeze({
  RAIN: Object.freeze({ veils: [[0.52, 2.355, 0xc3cfe2, 0.78], [0.4, 2.385, 0xe6edf7, 0.6]], fall: RAIN_FALL }),
  STORM: Object.freeze({ veils: [[0.58, 2.355, 0x7b86a8, 0.9], [0.46, 2.39, 0x99a4c4, 0.7]], fall: RAIN_FALL, flash: true }),
  SNOW: Object.freeze({ veils: [[0.54, 2.4, 0xe9f3ff, 0.62], [0.4, 2.43, 0xffffff, 0.5]], fall: Object.freeze({ tint: 0xffffff, count: 16, speed: 0.32, wide: 0.011, long: 0.011, deep: 0.22 }) }),
  FOG: Object.freeze({ veils: [[0.72, 2.17, 0xf1f6ff, 0.5], [0.6, 2.21, 0xffffff, 0.42]] }),
  SAND: Object.freeze({ veils: [[0.7, 2.18, 0xf2cf92, 0.62], [0.52, 2.24, 0xffe2b0, 0.5]] }),
  DUST: Object.freeze({ veils: [[0.66, 2.18, 0xc9b9a6, 0.6], [0.5, 2.23, 0xe0d5c8, 0.45]] }),
  ASH: Object.freeze({ veils: [[0.56, 2.45, 0x5d5157, 0.8], [0.42, 2.49, 0x7b6e74, 0.6]], fall: Object.freeze({ tint: 0xffa35c, count: 12, speed: -0.42, wide: 0.0085, long: 0.0085, deep: 0.26 }) })
});
const FLASH = new THREE.Color(0xf4f6ff);
const VEILS_MAX = 16 * 2, FALL_MAX = 16 * 16;

/** The light both globes stand in. */
export function lightGateWorld(scene, renderer) {
  renderer.toneMapping = THREE.NoToneMapping;
  scene.add(new THREE.HemisphereLight(0xe6f2ff, 0x51628a, 1.75));
  const key = new THREE.DirectionalLight(0xfff0d8, 2.3);
  key.position.set(4.2, 3.5, 5.5);
  scene.add(key);
}

async function picture(asset, base, signal, { colour = false, width = 0 } = {}) {
  const bytes = await verifiedExternalBytes(asset, base, signal);
  const options = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  if (width) Object.assign(options, { resizeWidth: width, resizeHeight: width / 2, resizeQuality: 'high' });
  const bitmap = await abortable(createImageBitmap(new Blob([bytes], { type: 'image/webp' }), options), signal, late => late.close?.());
  const texture = new THREE.Texture(bitmap);
  // An ImageBitmap goes up with its first row first, whatever flipY says: the lookup is turned instead.
  texture.flipY = false; texture.repeat.y = -1; texture.offset.y = 1; texture.wrapS = THREE.RepeatWrapping;
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

async function models(base, signal) {
  const [{ GLTFLoader }, { DRACOLoader }, bytes] = await Promise.all([
    import('../../../../node_modules/three/examples/jsm/loaders/GLTFLoader.js'),
    import('../../../../node_modules/three/examples/jsm/loaders/DRACOLoader.js'),
    verifiedExternalBytes(GATE_WORLD_ART.models, base, signal)
  ]);
  const manager = new THREE.LoadingManager();
  manager.setURLModifier(url => { if (url.startsWith('blob:')) return url; throw new Error('GATE_WORLD_EXTERNAL_RESOURCE'); });
  const decoder = new URL('../../../../node_modules/three/examples/jsm/libs/draco/', import.meta.url).href;
  const draco = ownDracoLifecycle(new DRACOLoader().setDecoderPath(decoder).setWorkerLimit(1), THREE.REVISION).loader;
  try {
    const free = gltf => gltf?.scene.traverse(node => { node.geometry?.dispose(); node.material?.dispose?.(); });
    const gltf = await abortable(new GLTFLoader(manager).setDRACOLoader(draco).parseAsync(bytes, ''), signal, free);
    let mesh = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(node => { if (node.isMesh) mesh ??= node; });
    if (!mesh) throw new Error('GATE_WORLD_MODELS_MISSING');
    mesh.geometry.applyMatrix4(mesh.matrixWorld);
    mesh.material.dispose();
    return mesh.geometry;
  } finally { draco.dispose(); }
}

function freeGateWorldArt(art) {
  for (const texture of [art.surface, art.sky, art.veil]) if (texture) { texture.dispose(); texture.image?.close?.(); }
  art.geometry?.dispose();
}

/** The four files: all of them, or none and nothing left behind. `small`: half the ground picture (saver quality). */
async function loadGateWorldArt({ base, signal, small }) {
  const art = {}, take = (key, load) => load.then(value => { art[key] = value; });
  const results = await Promise.allSettled([
    take('surface', picture(GATE_WORLD_ART.surface, base, signal, { colour: true, width: small ? 1024 : 0 })),
    take('sky', picture(GATE_WORLD_ART.sky, base, signal)), take('veil', picture(GATE_WORLD_ART.veil, base, signal)),
    take('geometry', models(base, signal))
  ]);
  const failed = results.find(result => result.status === 'rejected');
  if (failed) { freeGateWorldArt(art); throw failed.reason; }
  return art;
}

function groundMaterial(surface, sky, clock, reveal) {
  const material = new THREE.MeshStandardMaterial({ name: 'gate-world-ground', map: surface, roughness: 0.95, metalness: 0 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uSky: { value: sky }, uTime: clock, uReveal: reveal, uSea: { value: new THREE.Color(SEA) } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uSky; uniform float uTime, uReveal; uniform vec3 uSea;')
      .replace('#include <map_fragment>', '#include <map_fragment>\n\tdiffuseColor.rgb = mix( uSea, diffuseColor.rgb, uReveal );')
      // Swell and glints on open water only, at one size all over the globe (measured on the ball, not on the picture).
      .replace('#include <opaque_fragment>', `
	float water = texture2D( uSky, vMapUv ).r * uReveal;
	float around = vMapUv.x * 6.2832, down = vMapUv.y * 3.1416;
	vec3 at = vec3( cos( around ) * sin( down ), cos( down ), sin( around ) * sin( down ) ) * 46.0;
	vec3 roll = at + 1.7 * sin( at.yzx * 0.61 + vec3( uTime * 0.5, 1.3, uTime * 0.4 ) );
	float swell = sin( roll.x + uTime * 0.6 ) * sin( roll.y * 1.7 - uTime * 0.4 ) * sin( roll.z + 1.1 );
	float crest = sin( roll.y * 3.1 + 2.0 * sin( roll.x * 0.7 + roll.z * 0.6 ) + uTime );
	vec3 bent = normalize( normal + vec3( swell, crest * 0.4, 0.0 ) * 0.07 );
	float glint = pow( max( dot( reflect( - normalize( vec3( 0.42, 0.5, 0.76 ) ), bent ), normalize( vViewPosition ) ), 0.0 ), 30.0 );
	outgoingLight += water * ( vec3( 1.0, 0.96, 0.86 ) * glint * 0.5 + vec3( 0.3, 0.55, 0.66 ) * smoothstep( 0.93, 1.0, crest ) * smoothstep( 0.12, 0.5, swell ) * 0.34 );
	#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'gate-world-ground';
  return material;
}

/** The loose cloud over one region: flat, torn at the edge, slowly turning in itself. */
function createVeils(veil, clock, reveal) {
  const material = new THREE.MeshLambertMaterial({ name: 'gate-world-veil', alphaMap: veil, transparent: true, depthWrite: false });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uTime: clock, uReveal: reveal });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aVeil; varying float vThick; uniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvThick = aVeil.x;\n\tfloat turn = aVeil.y + uTime * ( mod( float( gl_InstanceID ), 2.0 ) * 0.09 - 0.05 );\n\ttransformed.xy = mat2( cos( turn ), sin( turn ), - sin( turn ), cos( turn ) ) * transformed.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vThick; uniform float uReveal;')
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n\tdiffuseColor.a *= vThick * uReveal;');
  };
  material.customProgramCacheKey = () => 'gate-world-veil';
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute('aVeil', new THREE.InstancedBufferAttribute(new Float32Array(VEILS_MAX * 2), 2));
  const mesh = new THREE.InstancedMesh(geometry, material, VEILS_MAX);
  mesh.name = 'gate-world-veils'; mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 3;
  return mesh;
}

/** Rain, snow and embers of every region in one draw. */
function createFall(clock, reveal) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  geometry.setAttribute('aFall', new THREE.InstancedBufferAttribute(new Float32Array(FALL_MAX * 3), 3));
  geometry.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(FALL_MAX * 3), 3));
  const material = new THREE.ShaderMaterial({
    name: 'gate-world-fall', transparent: true, depthWrite: false, uniforms: { uTime: clock, uReveal: reveal },
    vertexShader: `attribute vec3 aFall; attribute vec3 aTint; uniform float uTime; varying vec4 vTint;
      void main() {
        float way = fract( aFall.x + uTime * aFall.y );
        vec4 at = instanceMatrix * vec4( position, 1.0 );
        at.xyz -= normalize( instanceMatrix[ 1 ].xyz ) * way * aFall.z;
        vTint = vec4( aTint, smoothstep( 0.0, 0.15, way ) * smoothstep( 1.0, 0.75, way ) );
        gl_Position = projectionMatrix * modelViewMatrix * at;
      }`,
    fragmentShader: `uniform float uReveal; varying vec4 vTint;
      void main() { gl_FragColor = vec4( vTint.rgb, vTint.a * 0.85 * uReveal );
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.InstancedMesh(geometry, material, FALL_MAX);
  mesh.name = 'gate-world-fall'; mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = 4;
  return mesh;
}

/** Puts the weather over its regions. `weather`: { biomeId: 'RAIN' | ... }. Returns the veils that flash. */
function layWeather(weather, veils, fall) {
  const up = new THREE.Vector3(0, 1, 0), out = new THREE.Vector3(0, 0, 1), colour = new THREE.Color();
  const place = new THREE.Object3D(), side = new THREE.Vector3(), flashes = [];
  const veilShape = veils.geometry.getAttribute('aVeil'), way = fall.geometry.getAttribute('aFall'), tint = fall.geometry.getAttribute('aTint');
  let v = 0, f = 0;
  for (const [biomeId, id] of Object.entries(weather)) {
    const region = gateWorldRegion(biomeId), sky = GATE_WORLD_SKIES[id];
    if (!region || !sky) continue;
    // Beside the region's point, so its number stays free.
    const over = new THREE.Vector3(...gateWorldPoint(region, 0.15, 0.17)).normalize();
    for (const [size, height, hex, thick] of sky.veils) {
      place.position.copy(over).multiplyScalar(height); place.quaternion.setFromUnitVectors(out, over); place.scale.set(size * 1.2, size, 1); place.updateMatrix();
      veils.setMatrixAt(v, place.matrix); veils.setColorAt(v, colour.setHex(hex)); veilShape.setXY(v, thick, v * 2.4);
      if (sky.flash) flashes.push({ index: v, colour: colour.clone() });
      v += 1;
    }
    if (!sky.fall) continue;
    const { tint: hex, count, speed, wide, long, deep } = sky.fall, [size, height] = sky.veils[0];
    place.quaternion.setFromUnitVectors(up, over); colour.setHex(hex);
    for (let i = 0; i < count; i += 1) {
      const angle = i * 2.4, reach = size * 0.34 * Math.sqrt((i + 0.5) / count);
      side.set(Math.cos(angle) * reach, 0, Math.sin(angle) * reach).applyQuaternion(place.quaternion);
      place.position.copy(over).multiplyScalar(height - 0.02).add(side); place.scale.set(wide, long, wide); place.updateMatrix();
      fall.setMatrixAt(f, place.matrix); way.setXYZ(f, (i * 0.618) % 1, speed * (0.85 + (i % 4) * 0.1), deep); tint.setXYZ(f, colour.r, colour.g, colour.b);
      f += 1;
    }
  }
  veils.count = v; fall.count = f;
  for (const part of [veils.instanceMatrix, veils.instanceColor, veilShape, fall.instanceMatrix, way, tint]) if (part) part.needsUpdate = true;
  return flashes;
}

/** How bright a storm cloud flashes at a moment: two short beats every seven seconds. */
export function gateWorldFlash(seconds) {
  const t = seconds % 7;
  return Math.max(0, 1 - Math.abs(t - 5.1) / 0.09, (1 - Math.abs(t - 5.42) / 0.14) * 0.7);
}

/**
 * Dresses a globe. `ground`: the mesh of createGateWorldGeometry; `landmarks`: the old landmarks, shown again only when
 * the files do not come. `calm`: no motion (reduced motion, saver quality, no clock). `onReady(ok)` after the change.
 * `load` stands in for the files in tests.
 */
export function dressGateWorld({ ground, landmarks, quality, calm = false, onReady = null, baseUrl = globalThis.location?.href, maxAnisotropy = 1, load = null }) {
  const loading = new AbortController(), painted = ground.material, plain = new THREE.MeshStandardMaterial({ name: 'gate-world-sea', color: SEA, roughness: 0.95 });
  const clock = { value: 0 }, reveal = { value: 0 }, root = new THREE.Group(), mixed = new THREE.Color();
  root.name = 'gate-world-art'; ground.add(root);
  let weather = {}, weatherKey = '', files = null, dressed = null, flashes = [], flashing = false, disposed = false, state = 'LOADING';
  ground.material = plain; landmarks.visible = false;

  const repaintWeather = () => { if (dressed) flashes = layWeather(weather, dressed.veils, dressed.fall); };
  const ready = (async () => {
    const art = await (load ?? loadGateWorldArt)({ base: new URL(GATE_WORLD_ART.directory, baseUrl), signal: loading.signal, small: !quality.threeAntialias });
    if (disposed) { freeGateWorldArt(art); return false; }
    const { surface, sky, veil, geometry } = files = art;
    surface.anisotropy = Math.min(8, maxAnisotropy);
    const minis = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ name: 'gate-world-models', vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    minis.name = 'gate-world-models';
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(CLOUD_RADIUS, 64, 40), new THREE.MeshLambertMaterial({ name: 'gate-world-clouds', alphaMap: sky, transparent: true, depthWrite: false, opacity: 0 }));
    clouds.name = 'gate-world-clouds'; clouds.rotation.y = 0.5; clouds.renderOrder = 2;
    const veils = createVeils(veil, clock, reveal), fall = createFall(clock, reveal);
    root.add(minis, clouds, veils, fall);
    ground.material = groundMaterial(surface, sky, clock, reveal); ground.geometry.deleteAttribute('color');
    dressed = { minis, clouds, veils, fall }; state = 'READY';
    repaintWeather(); show(calm ? 1 : 0);
    return true;
  })().catch(error => {
    if (disposed) return false;
    if (error?.name !== 'AbortError') console.warn(`GATE_WORLD_ART_FALLBACK: ${error.message}`);
    state = 'PAINTED'; ground.material = painted; landmarks.visible = true;
    return false;
  }).then(ok => { if (!disposed) onReady?.(ok); return ok; });

  /** The land comes up out of the sea: 0 not there, 1 there. */
  function show(amount) {
    reveal.value = amount;
    const eased = 1 - (1 - amount) ** 3;
    dressed.minis.scale.setScalar(0.955 + 0.045 * eased);
    dressed.clouds.material.opacity = 0.78 * amount;
  }

  return Object.freeze({
    ready,
    get state() { return state; },
    /** True while a later picture would look different: only then is a frame worth drawing. */
    get moving() { return state === 'READY' && !calm; },
    advance(seconds) {
      if (!dressed || calm) return;
      clock.value += seconds;
      if (reveal.value < 1) show(Math.min(1, reveal.value + seconds / REVEAL_SECONDS));
      dressed.clouds.rotation.y += seconds * 0.012;
      if (flashes.length) {
        const flash = gateWorldFlash(clock.value) * flashScale();
        if (flash > 0 || flashing) {
          for (const { index, colour } of flashes) dressed.veils.setColorAt(index, mixed.copy(colour).lerp(FLASH, flash));
          dressed.veils.instanceColor.needsUpdate = true;
        }
        flashing = flash > 0;
      }
    },
    /** `{ biomeId: weather id }`; regions left out have a clear sky. */
    setWeather(next) {
      const key = Object.entries(next).filter(([, id]) => id).map(([biome, id]) => `${biome}:${id}`).sort().join();
      if (key === weatherKey) return;
      weatherKey = key; weather = Object.fromEntries(Object.entries(next).filter(([, id]) => id)); repaintWeather();
    },
    dispose() {
      if (disposed) return;
      disposed = true; loading.abort(); root.removeFromParent();
      for (const node of root.children) { node.geometry.dispose(); node.material.dispose(); node.dispose?.(); }
      for (const material of new Set([plain, painted, ground.material])) material.dispose();
      if (files) freeGateWorldArt(files);
      files = dressed = null;
    }
  });
}
