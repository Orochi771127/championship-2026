// Wind for the hunt maps' plants, and plants that give way to whoever walks past.
//
// Leaves and grass carry _wind_weight (0 at the foot, 1 at the tip; the attribute the ranch cages use). The
// vertex shader leans them with a slow gust that travels over the map plus a small flutter of each
// leaf. The same text goes into the depth material, so a plant's shade moves with it. Everything is
// one uniform per frame: no objects, no buffers, no extra draw call. Saver quality and reduced
// motion hold every plant still.
import { huntAmbientAllowed } from './ambientLife.mjs';

/** sway, flutter: units a full-weight tip moves; gust: how much of the sway comes and goes; night fields blow softer. */
export const HUNT_WIND = Object.freeze({ sway: 0.055, flutter: 0.011, night: 0.7, passers: 10, passRadius: 0.62, passPush: 0.16 });

const VERTEX_ANCHOR = '#include <begin_vertex>';

const pars = (passers) => `attribute float _wind_weight;
uniform vec4 uHuntWind;
${passers ? `uniform vec4 uHuntPassers[ ${passers} ];\nuniform float uHuntPasserCount;\n` : ''}`;

const body = (passers) => `${VERTEX_ANCHOR}
	if ( _wind_weight > 0.0 ) {
		#ifdef USE_INSTANCING
			vec2 hwRoot = ( modelMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ) ).xz;
		#else
			vec2 hwRoot = ( modelMatrix * vec4( position, 1.0 ) ).xz;
		#endif
		float hwT = uHuntWind.x;
		float hwGust = 0.55 + 0.45 * sin( hwRoot.x * 0.21 + hwRoot.y * 0.13 - hwT * 0.55 ) * sin( hwRoot.x * 0.07 - hwRoot.y * 0.11 + hwT * 0.23 );
		vec2 hwLean = vec2( 0.35 + sin( hwT * 1.5 + hwRoot.x * 0.8 + hwRoot.y * 0.4 ), 0.55 * cos( hwT * 1.1 + hwRoot.y * 0.7 ) ) * hwGust * uHuntWind.y;
		vec2 hwFlutter = vec2( sin( hwT * 5.3 + position.y * 9.0 + position.x * 13.0 ), cos( hwT * 4.7 + position.x * 11.0 - position.z * 7.0 ) ) * uHuntWind.z;
		transformed.xz += ( hwLean + hwFlutter ) * _wind_weight;
${passers ? `		for ( int i = 0; i < ${passers}; i ++ ) {
			if ( float( i ) >= uHuntPasserCount ) break;
			vec2 hwAway = hwRoot - uHuntPassers[ i ].xy;
			float hwNear = 1.0 - smoothstep( 0.0, uHuntPassers[ i ].z, length( hwAway ) );
			vec2 hwPush = normalize( hwAway + vec2( 0.001, 0.0013 ) ) * hwNear * uHuntPassers[ i ].w * _wind_weight;
			transformed.xz += hwPush;
			transformed.y -= length( hwPush ) * 0.45;
		}
` : ''}	}`;

/** Adds the wind to a compiled-shader record; false (nothing changed) when Three's text is not the expected one. */
export function patchWindShader(shader, uniforms, { passers = 0 } = {}) {
  if (!shader?.vertexShader?.includes(VERTEX_ANCHOR)) return false;
  shader.vertexShader = pars(passers) + shader.vertexShader.replace(VERTEX_ANCHOR, body(passers));
  Object.assign(shader.uniforms, uniforms);
  return true;
}

/** Rooted weights for a plant that has none: still up to `foot` of its height, then rising to 1 at the top. */
export function addRootedWindWeights(THREE, geometry, foot = 0.35) {
  const position = geometry?.attributes?.position;
  if (!position || geometry.attributes._wind_weight) return Boolean(position);
  let low = Infinity, high = -Infinity;
  for (let i = 0; i < position.count; i++) { const y = position.getY(i); if (y < low) low = y; if (y > high) high = y; }
  const start = low + (high - low) * foot, span = Math.max(1e-6, high - start), weights = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) weights[i] = Math.max(0, (position.getY(i) - start) / span) ** 1.4;
  geometry.setAttribute('_wind_weight', new THREE.BufferAttribute(weights, 1));
  return true;
}

/** scale: scene units per unit of the swaying models (the lean is in the models' own units, the passers in the scene's). */
export function createHuntWind({ THREE, fieldId = '', scale = 1, doc = globalThis.document }) {
  const amount = fieldId.endsWith('_02') ? HUNT_WIND.night : 1;
  const passers = Array.from({ length: HUNT_WIND.passers }, () => new THREE.Vector4());
  const uniforms = {
    uHuntWind: { value: new THREE.Vector4(0, 0, 0, 0) },
    uHuntPassers: { value: passers },
    uHuntPasserCount: { value: 0 }
  };
  const depthMaterials = new Map(), restore = [];
  let moving = false, patched = 0, skipped = 0;

  /** The material sways from now on. `reacts`: it also gives way to passers-by (grass, ferns, bushes). */
  function attach(material, { reacts = false } = {}) {
    const before = { onBeforeCompile: material.onBeforeCompile, customProgramCacheKey: material.customProgramCacheKey };
    const options = { passers: reacts ? HUNT_WIND.passers : 0 };
    restore.push(() => { material.onBeforeCompile = before.onBeforeCompile; material.customProgramCacheKey = before.customProgramCacheKey; material.needsUpdate = true; });
    material.onBeforeCompile = (shader, renderer) => {
      before.onBeforeCompile?.call(material, shader, renderer);
      if (patchWindShader(shader, uniforms, options)) patched++; else skipped++;
    };
    material.customProgramCacheKey = () => `hunt-wind-${options.passers}:${before.customProgramCacheKey?.call(material) ?? ''}`;
    material.needsUpdate = true;
    return material;
  }

  /**
   * The depth material of a swaying mesh, so that its shade sways too. One per `use` (instanced, fixed, ...): a
   * material that serves both kinds of mesh makes Three look its program up again at every draw.
   */
  function depthMaterial(use = 'instanced', prepare = null) {
    if (!depthMaterials.has(use)) {
      const material = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
      prepare?.(material); depthMaterials.set(use, attach(material));
    }
    return depthMaterials.get(use);
  }

  return Object.freeze({
    uniforms, attach, depthMaterial,
    get moving() { return moving; },
    update({ now }) {
      moving = huntAmbientAllowed(doc);
      const v = uniforms.uHuntWind.value;
      if (moving) v.set((now % 3_600_000) / 1000, HUNT_WIND.sway * amount, HUNT_WIND.flutter * amount, 0);
      else v.set(v.x, 0, 0, 0);
    },
    /** points: [x, z] ground points in scene units. The caller hands in every partner alike; the rest is dropped. */
    setPassers(points) {
      const count = moving ? Math.min(points.length, passers.length) : 0;
      for (let i = 0; i < count; i++) passers[i].set(points[i][0], points[i][1], HUNT_WIND.passRadius * scale, HUNT_WIND.passPush);
      uniforms.uHuntPasserCount.value = count;
    },
    dispose() { for (const undo of restore.splice(0)) undo(); for (const m of depthMaterials.values()) m.dispose(); depthMaterials.clear(); },
    diagnostics: () => ({ moving, patched, skipped, passers: uniforms.uHuntPasserCount.value })
  });
}
