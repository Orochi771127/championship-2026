// What a weather puts into the air over a hunt map (HUNT_WEATHER_20261223): falling rain with rings where it lands, a
// lightning stroke now and then, low fog the treetops stand out of, thick snow, blown sand, ash with glowing specks,
// mine dust, rays of a blazing sun.
//
// Same ways as sandWind.mjs and ambientLife.mjs: one small picture of noise, a handful of draws, everything moved on the
// GPU from a seed and the time inside a box that follows the camera. Nothing is made per frame. It hangs in the map's
// own space, so rocks and trees stand in front of it. Saver quality and reduced motion: nothing moves and nothing is
// drawn here; the light (huntWeatherLook.mjs) still tells the weather.
import { huntAmbientAllowed, huntAmbientRandom } from './ambientLife.mjs';
import { sandNoiseData } from './sandWind.mjs';
import { flashScale } from '../../presentationPreferences.js';

export const HUNT_WEATHER_PARTICLE_MAX = 640;
/** Lightning: one chance in every `every` seconds. Two soft flashes a stroke at most, never more. */
export const HUNT_LIGHTNING = Object.freeze({ every: 8, chance: 0.62, seconds: 0.9 });

// Lengths in tiles of 32 world px ("units"), speeds in units per second. `veil`: sheets at these heights; `under`: how
// many of them lie below the partners. `bits`: along [screen right, down], `streak` = how long one is drawn (seconds of
// its way), `px` = its width in screen pixels.
const AIR = Object.freeze({
  RAIN: Object.freeze({ bits: [{ count: 420, way: [-3.2, 24], high: 9, streak: 0.055, px: 1.5, color: 0xdcf0ff, alpha: 0.62 }], rings: 170,
    veil: { heights: [0.5, 2.4], under: 1, color: 0xb8cee4, alpha: 0.13, drift: 1.4, size: 1, streaky: 0 } }),
  STORM: Object.freeze({ bits: [{ count: 640, way: [-9, 28], high: 9, streak: 0.05, px: 1.4, color: 0xcfe4ff, alpha: 0.56 }], rings: 230, bolt: true,
    veil: { heights: [0.6, 2.6], under: 1, color: 0x8fa6cc, alpha: 0.2, drift: 5.5, size: 1, streaky: 0.45 } }),
  FOG: Object.freeze({ bits: [], veil: { heights: [0.3, 0.8, 1.4, 2.1, 3.0], under: 3, color: 0xeef4f8, alpha: 0.24, drift: 0.8, size: 0.9, streaky: 0, floor: 0.04 } }),
  SNOW: Object.freeze({ bits: [{ count: 460, way: [-3.4, 3.4], high: 8, streak: 0, px: 5, color: 0xffffff, alpha: 1, sway: 0.55 }],
    veil: { heights: [0.4, 1.6, 3], under: 1, color: 0xf6fbff, alpha: 0.2, drift: 4.6, size: 1.1, streaky: 0.6 } }),
  SUN: Object.freeze({ bits: [{ count: 46, way: [0.25, -0.12], high: 3, streak: 0, px: 2.4, color: 0xfff0b0, alpha: 0.9, sway: 0.5, blink: 1, glow: true }], rays: 7 }),
  SAND: Object.freeze({ bits: [{ count: 300, way: [-15, 1.2], high: 3.4, streak: 0.034, px: 1.6, color: 0xffeec0, alpha: 0.62 }],
    veil: { heights: [0.35, 1.1, 2.4], under: 1, color: 0xf2cf8c, alpha: 0.32, drift: 10, size: 0.9, streaky: 1, floor: 0.12 } }),
  ASH: Object.freeze({ bits: [{ count: 190, way: [-0.9, 1.5], high: 7, streak: 0, px: 3, color: 0x6b6470, alpha: 0.9, sway: 0.8 },
    { count: 60, way: [-0.5, -1.1], high: 5, streak: 0, px: 2.6, color: 0xff8a38, alpha: 1, sway: 0.6, blink: 1, glow: true }],
    veil: { heights: [0.7, 2.2], under: 1, color: 0x54444a, alpha: 0.3, drift: 1.5, size: 1, streaky: 0.2 } }),
  DUST: Object.freeze({ bits: [{ count: 130, way: [-1.1, 0.3], high: 3.4, streak: 0, px: 2.2, color: 0xf0d8ac, alpha: 0.7, sway: 0.7, blink: 0.5 }],
    veil: { heights: [0.35, 1.0, 2.0], under: 2, color: 0xd2b283, alpha: 0.28, drift: 1.8, size: 0.9, streaky: 0.35 } })
});
/** What this weather puts into the air, or null. */
export const huntWeatherAirOf = id => (Object.hasOwn(AIR, id ?? '') ? AIR[id] : null);
/** Weathers that sweep the map's everyday pollen, dust and fireflies out of the air. */
export const HUNT_WEATHER_SWEEPS = Object.freeze(new Set(['RAIN', 'STORM', 'SNOW', 'SAND']));

const BOX = `uniform float uTime; uniform vec3 uCenter; uniform float uRadius; uniform float uUnit; uniform vec3 uShine;
vec2 boxed( vec2 p ) { vec2 lo = uCenter.xz - uRadius; return mod( p - lo, 2.0 * uRadius ) + lo; }
vec3 toRight() { return vec3( viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0] ); }
vec4 onScreen( vec3 p ) { return projectionMatrix * viewMatrix * vec4( p, 1.0 ); }
`;

/** Rain, snow, sand, ash, motes: one quad each. */
function bitsMesh(THREE, shared, spec, seed) {
  const g = new THREE.InstancedBufferGeometry(), random = huntAmbientRandom(seed), seeds = Float32Array.from({ length: spec.count * 4 }, random);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = spec.count;
  const color = new THREE.Color(spec.color);
  const m = new THREE.ShaderMaterial({ name: 'weather-bits', transparent: true, depthWrite: false, blending: spec.glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ...shared, uWay: { value: new THREE.Vector2(...spec.way) }, uHigh: { value: spec.high }, uStreak: { value: spec.streak }, uPx: { value: spec.px }, uSway: { value: spec.sway ?? 0 },
      uBlink: { value: spec.blink ?? 0 }, uColor: { value: new THREE.Vector3(color.r, color.g, color.b) }, uAlpha: { value: spec.alpha }, uLit: { value: spec.glow ? 1 : 0 } },
    vertexShader: `attribute vec4 aSeed; uniform vec2 uWay; uniform float uHigh; uniform float uStreak; uniform float uPx; uniform float uSway; uniform float uBlink; uniform float uPixel; varying float vA; varying vec2 vC; ${BOX}
	void main() {
		float own = 0.75 + 0.5 * aSeed.w, high = uHigh * uUnit, turn = aSeed.z * 6.2831853; vec3 side = toRight(); vec2 way = uWay * own * uUnit;
		float h = mod( aSeed.z * high - way.y * uTime, high );
		vec2 p = aSeed.xy * 2.0 * uRadius + side.xz * way.x * uTime + uSway * uUnit * vec2( sin( uTime * 0.9 * own + turn ), cos( uTime * 0.7 * own + turn * 1.7 ) );
		vec4 at = viewMatrix * vec4( boxed( p ).x, uCenter.y + h, boxed( p ).y, 1.0 );
		vec3 along = ( viewMatrix * vec4( side * way.x - vec3( 0.0, way.y, 0.0 ), 0.0 ) ).xyz; vec2 dir = uStreak > 0.0 ? normalize( along.xy ) : vec2( 0.0, 1.0 );
		float wide = 0.5 * uPx * uPixel * ( 0.7 + 0.7 * aSeed.w ), tall = uStreak > 0.0 ? 0.5 * length( along.xy ) * uStreak : wide;
		at.xy += dir * tall * position.y + vec2( dir.y, - dir.x ) * wide * position.x;
		vC = position.xy; vA = smoothstep( 1.0, 0.82, h / high ) * ( uStreak > 0.0 ? 1.0 : smoothstep( 0.0, 0.06, h / high ) ) * mix( 1.0, 0.5 + 0.5 * sin( uTime * ( 1.6 + aSeed.w * 2.4 ) + turn * 3.0 ), uBlink );
		gl_Position = projectionMatrix * at;
	}`,
    fragmentShader: `uniform vec3 uColor; uniform float uAlpha; uniform float uStreak; uniform float uLit; uniform vec3 uShine; varying float vA; varying vec2 vC;
	void main() { float a = uStreak > 0.0 ? smoothstep( 1.0, 0.2, abs( vC.y ) ) : 1.0; gl_FragColor = vec4( uColor * mix( uShine, vec3( 1.6 ), uLit ), a * vA * uAlpha );
	#include <colorspace_fragment>
	}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'weather-bits'; mesh.renderOrder = 22; mesh.frustumCulled = false; return mesh;
}

/** Rings where drops land: every ring lives a moment, then opens somewhere else. */
function ringsMesh(THREE, shared, count) {
  const g = new THREE.InstancedBufferGeometry(), seeds = Float32Array.from({ length: count * 4 }, huntAmbientRandom(53));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({ name: 'weather-rings', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: shared,
    vertexShader: `attribute vec4 aSeed; varying vec2 vC; varying float vAge; ${BOX}
	void main() {
		float life = uTime * ( 1.5 + aSeed.z ) + aSeed.w, turn = floor( life ); vAge = fract( life ); vC = position.xz;
		vec2 place = fract( aSeed.xy + turn * vec2( 0.7548777, 0.5698403 ) ) * 2.0 * uRadius; float r = uUnit * ( 0.05 + 0.30 * sqrt( vAge ) ) * ( 0.7 + 0.6 * aSeed.z );
		vec2 at = boxed( place ) + position.xz * r; gl_Position = onScreen( vec3( at.x, uCenter.y + 0.02, at.y ) );
	}`,
    fragmentShader: `varying vec2 vC; varying float vAge; uniform vec3 uShine;
	void main() { float d = length( vC ), ring = smoothstep( 0.26, 0.05, abs( d - 0.72 ) ), drop = smoothstep( 0.5, 0.0, d ) * smoothstep( 0.22, 0.0, vAge ); float a = max( ring * ( 1.0 - vAge ) * 0.62, drop * 0.8 ); if ( a < 0.01 ) discard;
		gl_FragColor = vec4( vec3( 0.86, 0.95, 1.0 ) * uShine, a );
		#include <colorspace_fragment>
	}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'weather-rings'; mesh.renderOrder = -0.8; mesh.frustumCulled = false; return mesh;
}

/** Sheets of fog, haze or blown sand at a few heights: whatever is taller stands out of them. */
function veilMesh(THREE, shared, noise, spec, heights, order) {
  const at = [], index = [];
  heights.forEach((h, i) => { at.push(-1, h, -1, 1, h, -1, 1, h, 1, -1, h, 1); index.push(...[0, 2, 1, 0, 3, 2].map(k => k + i * 4)); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
  const color = new THREE.Color(spec.color), top = Math.max(...spec.heights);
  const m = new THREE.ShaderMaterial({ name: 'weather-veil', transparent: true, depthWrite: false,
    uniforms: { ...shared, uNoise: { value: noise }, uColor: { value: new THREE.Vector3(color.r, color.g, color.b) }, uVeil: { value: new THREE.Vector4(spec.alpha, spec.drift, 0.02 * spec.size, spec.streaky) }, uFloor: { value: spec.floor ?? 0.2 } },
    vertexShader: `varying vec3 vP; varying vec2 vWind; ${BOX} void main() { vec3 p = vec3( position.x * uRadius + uCenter.x, uCenter.y + position.y * uUnit, position.z * uRadius + uCenter.z ); vP = vec3( p.x / uUnit, position.y, p.z / uUnit ); vWind = - normalize( toRight().xz ); gl_Position = onScreen( p ); }`,
    fragmentShader: `uniform sampler2D uNoise; uniform vec3 uColor; uniform vec4 uVeil; uniform float uFloor; uniform float uTime; uniform vec3 uShine; varying vec3 vP; varying vec2 vWind;
	void main() {
		vec2 p = vP.xz + vP.y * vec2( 13.7, 7.1 ), q = vec2( dot( p, vWind ), dot( p, vec2( - vWind.y, vWind.x ) ) ); float way = uTime * uVeil.y * ( 0.8 + 0.16 * vP.y ), k = uVeil.z;
		vec2 bend = vec2( texture2D( uNoise, q * k * 0.5 + uTime * 0.004 ).g - 0.5 ) * 0.22;
		vec2 a = vec2( ( q.x - way ) * k, q.y * k * 1.5 ) + bend;
		float soft = texture2D( uNoise, a ).g * 0.62 + texture2D( uNoise, a * 2.3 + vec2( - uTime * 0.006, 0.37 ) ).g * 0.38;
		float line = texture2D( uNoise, vec2( ( q.x - way ) * k * 0.9, q.y * k * 2.6 ) + bend * 0.5 ).r * 0.6 + texture2D( uNoise, vec2( ( q.x - way * 1.3 ) * k * 1.6, q.y * k * 4.1 + 0.2 ) ).r * 0.4;
		float n = mix( smoothstep( 0.30, 0.68, soft ), smoothstep( 0.44, 0.74, line ) * ( 0.35 + 0.65 * smoothstep( 0.36, 0.62, soft ) ), uVeil.w );
		gl_FragColor = vec4( uColor * uShine, uVeil.x * ( uFloor + ( 1.0 - uFloor ) * n ) * mix( 1.0, 0.62, vP.y / ${top.toFixed(2)} ) );
		#include <colorspace_fragment>
	}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'weather-veil'; mesh.renderOrder = order; mesh.frustumCulled = false; return mesh;
}

/** Broad slanting rays that breathe, bound to the map: they pass by when the player looks further. */
function raysMesh(THREE, shared, count) {
  const g = new THREE.InstancedBufferGeometry(), random = huntAmbientRandom(31), seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([(i + 0.15 + random() * 0.7) / count, random(), random(), random()], i * 4);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4)); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({ name: 'weather-rays', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `attribute vec4 aSeed; uniform vec2 uHalf; varying vec2 vC; varying float vA; ${BOX}
	void main() {
		float span = 2.0 * uHalf.x + uHalf.y * 1.5, pan = dot( uCenter, toRight() ) * 0.8, x = mod( aSeed.x * span - pan, span ) - 0.5 * span; float wide = uUnit * ( 0.7 + 2.0 * aSeed.y );
		vC = position.xy; vA = 0.45 + 0.55 * sin( uTime * ( 0.22 + 0.25 * aSeed.z ) + aSeed.w * 6.28 ); vA *= smoothstep( 0.5, 0.42, abs( x ) / span );
		vec2 at = vec2( x + wide * position.x * ( 1.0 - 0.35 * position.y ) - 0.55 * uHalf.y * position.y, uHalf.y * position.y * 1.05 ); gl_Position = projectionMatrix * vec4( at, -10.0, 1.0 );
	}`,
    fragmentShader: `varying vec2 vC; varying float vA; void main() { float a = smoothstep( 1.0, 0.0, abs( vC.x ) ); a *= a * smoothstep( -1.0, 0.7, vC.y ) * max( vA, 0.0 ) * 0.26; gl_FragColor = vec4( vec3( 1.0, 0.84, 0.46 ), a );
	#include <colorspace_fragment>
	}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'weather-rays'; mesh.renderOrder = 23; mesh.frustumCulled = false; return mesh;
}

/** One stroke of lightning, from above the picture to the ground: a ragged stem with forks, a soft sheath round it, light where it lands. */
function boltMesh(THREE, shared, steps = 52, forks = 6, forkSteps = 16) {
  const at = [], index = [];
  const strip = (n, id) => { const from = at.length / 3; for (let i = 0; i <= n; i++) for (const side of [-1, 1]) at.push(i / n, side, id); for (let i = 0; i < n; i++) { const o = from + i * 2; index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } };
  strip(steps, 0); for (let i = 1; i <= forks; i++) strip(forkSteps, i); strip(1, 99);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setIndex(index);
  const m = new THREE.ShaderMaterial({ name: 'weather-bolt', transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `uniform vec3 uBolt; uniform vec2 uHalf; varying vec2 vS; varying float vThin; varying float vFoot; ${BOX}
	float dice( float i ) { return fract( sin( i * 91.7 + uBolt.z * 13.1 ) * 43758.5453 ) - 0.5; }
	float bend( float s, float n, float k ) { float i = floor( s * n ); return mix( dice( i + k ), dice( i + 1.0 + k ), fract( s * n ) ); }
	float stem( float s ) { return min( 1.0, s * 14.0 ) * ( bend( s, 6.0, 3.0 ) * 2.6 + bend( s, 15.0, 40.0 ) * 1.5 + bend( s, 39.0, 90.0 ) * 0.7 ) + s * dice( 77.0 ) * 6.0; }
	vec2 fork( float t, float id ) { float from = 0.2 + 0.62 * fract( id * 0.618 + dice( id ) * 0.3 ), way = mod( id, 2.0 ) * 2.0 - 1.0, reach = 0.10 + 0.14 * ( dice( id + 9.0 ) + 0.5 );
		return vec2( stem( from ) + way * t * reach * ( 13.0 + 9.0 * dice( id + 20.0 ) ) + min( 1.0, t * 5.0 ) * ( bend( t, 5.0, id * 7.0 ) * 1.3 + bend( t, 13.0, id * 11.0 ) * 0.6 ), from - t * reach ); }
	vec2 along( float t, float id ) { return id < 0.5 ? vec2( stem( t ), t ) : fork( t, id ); }
	void main() { float id = position.z, tall = uHalf.y * 2.2; vS = vec2( position.x, position.y ); vFoot = step( 50.0, id );
		vec4 at = viewMatrix * vec4( uBolt.x, uCenter.y, uBolt.y, 1.0 );
		if ( id > 50.0 ) { at.xy += vec2( position.x * 2.0 - 1.0, position.y * 0.62 ) * uUnit * 3.4; vS.x = position.x * 2.0 - 1.0; vThin = 1.0; }
		else {
			vec2 here = along( position.x, id ), next = along( position.x + 0.012, id ), run = normalize( vec2( ( next.x - here.x ) * uUnit, ( next.y - here.y ) * tall ) + vec2( 0.0, 1e-5 ) );
			vThin = id < 0.5 ? mix( 0.7, 1.0, position.x ) : 0.62 * ( 1.0 - position.x * 0.85 );
			at.xy += vec2( here.x * uUnit, here.y * tall ) + vec2( run.y, - run.x ) * position.y * uUnit * 1.25 * ( 0.45 + 0.55 * vThin );
		}
		gl_Position = projectionMatrix * at; }`,
    fragmentShader: `uniform float uFlash; varying vec2 vS; varying float vThin; varying float vFoot; void main() { float d = abs( vS.y ), wide = 0.10 * vThin + 0.02, core = smoothstep( wide + 0.05, wide * 0.5, d ), sheath = pow( max( 0.0, 1.0 - d ), 3.0 ) * 0.42 * vThin;
	float foot = pow( max( 0.0, 1.0 - length( vS ) ), 2.0 ) * 0.8, light = mix( core + sheath, foot, vFoot );
	gl_FragColor = vec4( mix( vec3( 0.45, 0.62, 1.0 ), vec3( 1.6, 1.7, 2.0 ), core * ( 1.0 - vFoot ) ), light * min( 1.0, uFlash * 1.6 ) );
	#include <colorspace_fragment>
	}` });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'weather-bolt'; mesh.renderOrder = 24; mesh.frustumCulled = false; mesh.visible = false; return mesh;
}

const chance = n => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
/** The lightning at a time in seconds: { stroke, flash 0..1, x, y } (x, y: where in the picture, -1..1). Pure. */
export function huntLightningAt(seconds) {
  const { every, chance: odds, seconds: lasts } = HUNT_LIGHTNING, stroke = Math.floor(seconds / every);
  if (chance(stroke) >= odds) return { stroke, flash: 0, x: 0, y: 0 };
  const since = seconds - stroke * every - 1 - chance(stroke + 0.5) * (every - 2 - lasts);
  if (since < 0 || since > lasts) return { stroke, flash: 0, x: 0, y: 0 };
  const flash = Math.exp(-since * 8) + (since > 0.17 ? 0.55 * Math.exp(-(since - 0.17) * 7) : 0);
  return { stroke, flash: Math.min(1, flash), x: chance(stroke + 0.25) * 1.5 - 0.75, y: chance(stroke + 0.75) * 1.1 - 0.7 };
}

/**
 * The air of one weather over one map. `unit`: how long 32 world px are in the scene. `onThunder(strength)`: a stroke
 * has begun. update() once a frame; `flash` then says how much brighter the picture is for this moment.
 */
export function createHuntWeatherAir({ THREE, scene, weather, unit = 1, groundHeight = 0, night = false, onThunder = null, doc = globalThis.document }) {
  const air = huntWeatherAirOf(weather);
  if (!air) return Object.freeze({ weather: null, update() {}, get flash() { return 0; }, dispose() {}, diagnostics: () => ({ weather: null, visible: false, draws: 0 }) });
  const shared = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3(0, groundHeight, 0) }, uRadius: { value: 12 }, uUnit: { value: unit }, uPixel: { value: 0.02 }, uHalf: { value: new THREE.Vector2(10, 10) },
    uShine: { value: new THREE.Vector3(...(night ? [0.34, 0.4, 0.62] : [1, 1, 1])) }, uFlash: { value: 0 }, uBolt: { value: new THREE.Vector3() } };
  const group = new THREE.Group(); group.name = 'hunt-weather'; group.visible = false;
  let noise = null, bolt = null, flash = 0, struck = null;
  air.bits.forEach((spec, i) => group.add(bitsMesh(THREE, shared, spec, 17 + i * 101)));
  if (air.rings) group.add(ringsMesh(THREE, shared, air.rings));
  if (air.veil) {
    noise = new THREE.DataTexture(sandNoiseData(29), 128, 128); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;
    const { heights, under } = air.veil;
    group.add(veilMesh(THREE, shared, noise, air.veil, heights.slice(0, under), -0.7)); if (heights.length > under) group.add(veilMesh(THREE, shared, noise, air.veil, heights.slice(under), 20));
  }
  if (air.rays) group.add(raysMesh(THREE, shared, air.rays));
  if (air.bolt) { bolt = boltMesh(THREE, shared); group.add(bolt); }
  scene.add(group);
  return Object.freeze({
    weather,
    get flash() { return flash; },
    update({ now, center, halfWidth, halfHeight, pixel = 0.02, right = null, forward = null }) {
      group.visible = huntAmbientAllowed(doc); flash = 0;
      if (!group.visible) return;
      const seconds = shared.uTime.value = (now % 3_600_000) / 1000;
      shared.uCenter.value.set(center[0], groundHeight, center[2]); shared.uHalf.value.set(halfWidth, halfHeight); shared.uPixel.value = pixel;
      shared.uRadius.value = Math.max(halfWidth, halfHeight * 1.8) * 1.15 + 3 * unit;
      if (!bolt) return;
      const at = huntLightningAt(seconds); flash = shared.uFlash.value = at.flash * flashScale(doc); bolt.visible = at.flash > 0.12;
      if (at.flash > 0 && struck !== at.stroke) {
        struck = at.stroke;
        const x = at.x * halfWidth, y = at.y * halfHeight * 1.2;
        shared.uBolt.value.set(center[0] + (right?.[0] ?? 0.7071) * x + (forward?.[0] ?? 0.7071) * y, center[2] + (right?.[2] ?? -0.7071) * x + (forward?.[2] ?? 0.7071) * y, at.stroke % 997);
        onThunder?.(0.6 + 0.4 * chance(at.stroke + 0.9));
      }
    },
    dispose() { scene.remove(group); for (const mesh of group.children) { mesh.geometry.dispose(); mesh.material.dispose(); } noise?.dispose(); },
    diagnostics: () => ({ weather, visible: group.visible, draws: group.children.length, flash })
  });
}
