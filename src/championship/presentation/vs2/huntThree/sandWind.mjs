// Sand on the move for a desert map: sand that runs over the ground, a thin veil of it in the air, grains, and prints
// that whoever walks leaves behind and the wind fills again.
//
// One small picture of noise (made here), a few samples in the ground's own shader (groundBlend.mjs hands in its
// place), and three draws: veil, grains, prints. Nothing is counted per grain on the CPU; every object is made once
// and used again. Saver quality and reduced motion: the dunes stay, everything that moves is gone. Space: the map's
// own, x to the right, z towards the player, y up, 1 unit = 2 tiles.
import { huntAmbientAllowed } from './ambientLife.mjs';
import { PART_PX } from './partInstances.mjs';

/** Speeds in units per second. steps: nobody has more prints than this, the next one covers the oldest (Owner 2026-12-23). */
export const SAND_WIND = Object.freeze({ toward: [0.94, 0.34], ground: 5.2, veil: 8.5, grains: 13, grainCount: 150, prints: 160, steps: 3, printLife: 1.5, cover: 0.32, light: 0xffe9a8, dark: 0x9a6418 });

/** 128 x 128, repeats without a seam. R: long streaks, G: soft clouds, B: fine grain. */
export function sandNoiseData(seed = 7, N = 128) {
  const data = new Uint8Array(N * N * 4); let s = seed; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const ease = t => t * t * (3 - 2 * t);
  const grid = (w, h) => {
    const g = Float32Array.from({ length: w * h }, rnd), a = (p, q) => g[(q % h) * w + p % w];
    return (x, y) => { const fx = x * w, fy = y * h, i = Math.floor(fx), j = Math.floor(fy), u = ease(fx - i), v = ease(fy - j); return (a(i, j) * (1 - u) + a(i + 1, j) * u) * (1 - v) + (a(i, j + 1) * (1 - u) + a(i + 1, j + 1) * u) * v; };
  };
  const layers = list => list.map(([w, h, k]) => [grid(w, h), k]), sum = (l, x, y) => l.reduce((t, [f, k]) => t + f(x, y) * k, 0);
  const streak = layers([[3, 16, .5], [5, 31, .32], [9, 57, .18]]), cloud = layers([[4, 4, .55], [9, 9, .3], [19, 19, .15]]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4, x = i / N, y = j / N; data[o] = 255 * sum(streak, x, y); data[o + 1] = 255 * sum(cloud, x, y); data[o + 2] = 255 * rnd(); data[o + 3] = 255; }
  return data;
}

// uSandDunes: red = dunes (0.5 is level), green = how much wind gets there; read as numbers, first row = far edge.
const FIELD = `uniform sampler2D uSandNoise; uniform vec4 uSandWind; uniform vec3 uSandLight; uniform vec3 uSandDark; uniform sampler2D uSandDunes; uniform vec2 uSandSize; uniform vec3 uSandShine;
vec4 sandMap( vec2 p ) { return texture2D( uSandDunes, p / uSandSize + 0.5 ); }
vec2 sandAxes( vec2 p ) { vec2 q = vec2( dot( p, uSandWind.xy ), dot( p, vec2( - uSandWind.y, uSandWind.x ) ) ); q.y += ( texture2D( uSandNoise, q * 0.013 ).g - 0.5 ) * 5.0; return q; }
float sandGust( vec2 q, float t ) { return smoothstep( 0.44, 0.66, texture2D( uSandNoise, vec2( q.x * 0.011 - t * 0.036, q.y * 0.017 ) ).g ); }
`;

/** What the ground's shader gets: `pars` before main, `body` after its own colour. `place` and `up` name its varyings. */
export function sandGroundText(place = 'vHuntGround', up = 'vHuntUp') {
  return { pars: FIELD, body: `
	{
		vec4 sm = sandMap( ${place} ); float dn = sm.r - 0.502;
		diffuseColor.rgb = dn > 0.0 ? mix( diffuseColor.rgb, uSandLight, dn * 1.35 ) : mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.66, 0.44, 0.22 ), min( 1.0, - dn * 1.9 ) );
		if ( uSandWind.w > 0.0 ) {
			vec2 q = sandAxes( ${place} ); float t = uSandWind.z, gust = sandGust( q, t ), wind = uSandWind.w * sm.g;
			vec2 a = vec2( q.x * 0.036 - t * ${(SAND_WIND.ground * 0.036).toFixed(4)}, q.y * 0.105 );
			float s = texture2D( uSandNoise, a ).r * 0.62 + texture2D( uSandNoise, a * vec2( 2.1, 1.9 ) + vec2( - t * 0.06, 0.31 ) ).r * 0.38;
			float run = smoothstep( 0.50, 0.70, s ) * ( 0.25 + 0.75 * gust ) * smoothstep( 0.55, 0.9, ${up} ) * wind;
			float shade = smoothstep( 0.50, 0.70, texture2D( uSandNoise, a + vec2( 0.012, - 0.022 ) ).r ) * ( 0.25 + 0.75 * gust ) * wind;
			diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.86, 0.76, 0.62 ), shade * 0.45 * ( 1.0 - run ) );
			diffuseColor.rgb = mix( diffuseColor.rgb, uSandLight, run * 0.50 );
		}
	}` };
}

const TO_SCREEN = 'projectionMatrix * modelViewMatrix';

function veilMesh(THREE, uniforms) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, .28, -1, 1, .28, -1, 1, .28, 1, -1, .28, 1, -1, 1.25, -1, 1, 1.25, -1, 1, 1.25, 1, -1, 1.25, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2, 4, 6, 5, 4, 7, 6]);
  const m = new THREE.ShaderMaterial({ name: 'sand-veil', transparent: true, depthWrite: false, uniforms,
    vertexShader: `uniform vec4 uAt; varying vec3 vP; void main() { vec3 p = vec3( position.x * uAt.z + uAt.x, position.y, position.z * uAt.w + uAt.y ); vP = p; gl_Position = ${TO_SCREEN} * vec4( p, 1.0 ); }`,
    fragmentShader: `varying vec3 vP; ${FIELD}
	void main() {
		float high = step( 0.7, vP.y ), t = uSandWind.z; vec2 q = sandAxes( vP.xz + high * 17.0 ); float gust = sandGust( q, t );
		vec2 a = vec2( q.x * mix( 0.024, 0.017, high ) - t * mix( ${(SAND_WIND.veil * 0.024).toFixed(4)}, ${(SAND_WIND.veil * 1.35 * 0.017).toFixed(4)}, high ), q.y * mix( 0.062, 0.034, high ) );
		float s = texture2D( uSandNoise, a ).r * 0.55 + texture2D( uSandNoise, a * vec2( 1.7, 2.3 ) - vec2( t * 0.09, 0.4 ) ).r * 0.45;
		float w = smoothstep( 0.49, 0.80, s ) * gust * sandMap( vP.xz ).g;
		gl_FragColor = vec4( mix( uSandLight, vec3( 1.0, 0.97, 0.86 ), 0.35 ) * uSandShine, w * mix( 0.36, 0.26, high ) * uSandWind.w );
		#include <colorspace_fragment>
	}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.name = 'sand-veil'; return mesh;
}

/** Short strokes along the wind, all worked out on the GPU. */
function grainLines(THREE, uniforms, count = SAND_WIND.grainCount) {
  const a = new Float32Array(count * 8); let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < count; i++) { const x = rnd(), y = rnd(), z = rnd(); for (let k = 0; k < 2; k++) a.set([x, y, z, k], (i * 2 + k) * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(a, 4));
  const m = new THREE.ShaderMaterial({ name: 'sand-grains', transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute vec4 aSeed; uniform vec4 uAt; varying float vA; ${FIELD}
	void main() { float t = uSandWind.z, v = ${SAND_WIND.grains.toFixed(1)} * ( 0.7 + aSeed.z * 0.6 ); vec2 box = 2.0 * uAt.zw, lo = uAt.xy - uAt.zw; vec2 p = aSeed.xy * box + uSandWind.xy * v * t; p = mod( p - lo, box ) + lo;
		float gust = sandGust( sandAxes( p ), t ); float h = 0.12 + 1.3 * aSeed.z * aSeed.z + 0.12 * sin( t * 3.0 + aSeed.x * 40.0 ); vA = gust * uSandWind.w * sandMap( p ).g * ( 0.4 + 0.6 * aSeed.y );
		p -= uSandWind.xy * aSeed.w * ( 0.22 + 0.3 * aSeed.z ); gl_Position = ${TO_SCREEN} * vec4( p.x, h, p.y, 1.0 ); }`,
    fragmentShader: 'varying float vA; uniform vec3 uSandShine; void main() { gl_FragColor = vec4( vec3( 1.0, 0.95, 0.76 ) * uSandShine, vA * 0.75 );\n#include <colorspace_fragment>\n}' });
  const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 21; l.name = 'sand-grains'; return l;
}

/** Plain dents, no paw pictures. */
function printMesh(THREE, uniforms, limit) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  for (const [name, size, fill] of [['aAt', 4, 0], ['aBorn', 2, -1e6]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(limit * size).fill(fill), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); }
  g.instanceCount = limit;
  const m = new THREE.ShaderMaterial({ name: 'sand-prints', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms,
    vertexShader: `attribute vec4 aAt; attribute vec2 aBorn; uniform float uNow; uniform vec4 uSandWind; varying vec2 vP; varying vec2 vSun; varying vec2 vWind; varying float vLeft;
	void main() { vLeft = clamp( ( aBorn.y - uNow ) / ${SAND_WIND.cover.toFixed(2)}, 0.0, 1.0 ); float c = cos( aAt.z ), s = sin( aAt.z ); vP = position.xz * 1.25; vec2 r = position.xz * aAt.w * 1.25 * vec2( 1.0, 0.74 );
		vSun = vec2( c, - s ) * 0.88 + vec2( s, c ) * 0.47; vWind = vec2( c, - s ) * uSandWind.x + vec2( s, c ) * uSandWind.y; vec3 w = vec3( aAt.x + c * r.x - s * r.y, 0.014, aAt.y + s * r.x + c * r.y ); gl_Position = vLeft > 0.0 ? ${TO_SCREEN} * vec4( w, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 ); }`,
    fragmentShader: `varying vec2 vP; varying vec2 vSun; varying vec2 vWind; varying float vLeft; uniform vec3 uSandLight; uniform vec3 uSandDark; uniform vec3 uSandShine;
	float dent( vec2 p ) { float r = length( vec2( p.x, p.y * ( 1.0 + 0.18 * p.x ) ) ); return - smoothstep( 0.80, 0.34, r ) + 0.42 * exp( - pow( ( r - 0.90 ) / 0.15, 2.0 ) ); }
	void main() { float e = 0.07, h = dent( vP ); vec2 n = vec2( dent( vP + vec2( e, 0.0 ) ) - h, dent( vP + vec2( 0.0, e ) ) - h ) / e; float l = dot( n, vSun ), deep = max( 0.0, - h );
		float fill = smoothstep( 0.0, 0.6, vLeft * 1.6 - 0.5 + 0.42 * dot( vP, vWind ) );          // the side the wind comes from goes first
		float a = clamp( abs( l ) * 0.34 + deep * 0.30, 0.0, 0.74 ) * fill; if ( a < 0.01 ) discard;
		gl_FragColor = vec4( ( l > 0.0 ? uSandDark : mix( uSandLight, uSandDark, deep * 0.55 ) ) * uSandShine, a );
		#include <colorspace_fragment>
	}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1.2; mesh.name = 'sand-prints'; return mesh;
}

/** dunes: the map's own picture (see FIELD); map: the hunt map's projection. The group goes under the node that carries map space. */
export function createHuntSand({ THREE, dunes, map, fieldId = '', doc = globalThis.document, limit = SAND_WIND.prints }) {
  const noise = new THREE.DataTexture(sandNoiseData(), 128, 128), [wx, wz] = SAND_WIND.toward, l = Math.hypot(wx, wz), night = fieldId.endsWith('_02');
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;
  const uniforms = {
    uSandNoise: { value: noise }, uSandDunes: { value: dunes }, uSandWind: { value: new THREE.Vector4(wx / l, wz / l, 0, 0) }, uSandSize: { value: new THREE.Vector2(2880 / PART_PX, 2880 / (PART_PX * map.s)) },
    uSandLight: { value: new THREE.Color(SAND_WIND.light) }, uSandDark: { value: new THREE.Color(SAND_WIND.dark) }, uSandShine: { value: new THREE.Vector3(...(night ? [0.24, 0.28, 0.42] : [1, 1, 1])) },
    uAt: { value: new THREE.Vector4(0, 0, 30, 30) }, uNow: { value: 0 }
  };
  const group = new THREE.Group(), veil = veilMesh(THREE, uniforms), grains = grainLines(THREE, uniforms), prints = printMesh(THREE, uniforms, limit);
  group.name = 'hunt-sand'; group.add(veil, grains, prints); group.visible = false;
  const at = prints.geometry.attributes.aAt, born = prints.geometry.attributes.aBorn, walkers = new Map(), spare = [];
  let next = 0, moving = false, clock = 0, laid = 0;

  function lay(w, x, z, angle, size) {
    const side = .15 * size * w.side, i = next; next = (next + 1) % limit; laid++;
    at.setXYZW(i, x - Math.sin(angle) * side, z + Math.cos(angle) * side, angle, .10 + .078 * size); born.setXY(i, clock, clock + SAND_WIND.printLife);
    if (w.count === SAND_WIND.steps) { const old = w.mine[0]; born.setY(old, Math.min(born.getY(old), clock + SAND_WIND.cover)); w.mine.copyWithin(0, 1); w.count--; }
    w.mine[w.count++] = i; at.needsUpdate = born.needsUpdate = true;
  }
  return Object.freeze({
    group, uniforms, ground: sandGroundText(),
    get moving() { return moving; },
    /** rect: the shown part of the map in world px. */
    update({ now, rect }) {
      moving = huntAmbientAllowed(doc); group.visible = moving; uniforms.uSandWind.value.w = moving ? 1 : 0;
      if (!moving) return;
      clock = uniforms.uNow.value = uniforms.uSandWind.value.z = (now % 3_600_000) / 1000;
      if (!rect) return;
      const half = PART_PX * 2, k = PART_PX * map.s;
      uniforms.uAt.value.set(((rect.left + rect.right) / 2 - 1440) / PART_PX, ((rect.top + rect.bottom) / 2 - 1440) / k, (rect.right - rect.left) / half + 3, (rect.bottom - rect.top) / (half * map.s) + 4);
    },
    /** Everybody whose feet are on the ground, all alike: walk(id, world x, world y, width of the body in world px). settle() ends the round. */
    walk(id, worldX, worldY, width = 24) {
      if (!moving) return;
      const x = (worldX - 1440) / PART_PX, z = (worldY - 1440) / (PART_PX * map.s), size = Math.max(.6, Math.min(2.4, width / 28)); let w = walkers.get(id);
      if (!w) { w = spare.pop() ?? { x: 0, z: 0, side: 1, seen: 0, count: 0, mine: new Int16Array(SAND_WIND.steps) }; w.x = x; w.z = z; w.count = 0; w.seen = clock; walkers.set(id, w); return; }
      w.seen = clock; const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz);
      if (d > 3) { w.x = x; w.z = z; return; }                       // carried or sent elsewhere: no line of prints
      if (d < .30 + .26 * size) return;
      lay(w, x, z, Math.atan2(dz, dx), size); w.x = x; w.z = z; w.side = -w.side;
    },
    settle() { for (const [id, w] of walkers) if (w.seen !== clock) { walkers.delete(id); spare.push(w); } },
    dispose() { for (const mesh of [veil, grains, prints]) { mesh.geometry.dispose(); mesh.material.dispose(); } noise.dispose(); group.removeFromParent(); walkers.clear(); spare.length = 0; },
    diagnostics: () => ({ moving, walkers: walkers.size, laid })
  });
}
