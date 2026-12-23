// Liquids that flow: clear water, the sea with surf on its shore, swamp, sewage, ice water and lava.
//
// The water of the hunt maps was a still picture with light dashes sliding over it, and the lava swapped two
// stills. Now each surface is drawn in its own material's fragment shader, from the ground position: a pattern
// carried along by a current (two copies, half a cycle apart, so that it never jumps), bent by a second slower
// one, and foam, scum or glow that follows the real distance to the shore. One small picture of noise is made
// in memory per map and read at sizes and angles that never line up: no repeat can be seen, and no file is added.
// The picture stands still, still painted, with reduced motion and in saver quality.
//
// Surfaces: named materials of the present GLB maps, or `liquid-<style>` in a remade map's land.
import { huntAmbientAllowed } from './ambientLife.mjs';
import { mapSpaceMatrix } from './partInstances.mjs';

export const LIQUID_SURFACES = Object.freeze({
  // The lake of the painted meadow, a mesh of its own. No lamp dims a painted map: `night` is how much darker its
  // painted lake was by night, measured on the two pictures (linear red, green, blue).
  hm01: Object.freeze({ material: 'hm01-water', style: 'clear', night: Object.freeze([0.12, 0.26, 0.45]) }),
  hm05: Object.freeze({ material: 'Swamp water patch surface', style: 'swamp' }),
  hm06: Object.freeze({ material: 'Static water patches', style: 'sea' }),
  // The factory's shallow channel is no mesh of its own, only a colour of the painted floor: `tone` finds it.
  hm10: Object.freeze({ material: 'HM10 industrial painted vertex palette', style: 'sewage', tone: Object.freeze([0.15, 0.20, 0.03]), current: Object.freeze([0.30, 0.03]) }),
  hm11: Object.freeze({ material: 'HM11 olive wet surface', style: 'sewage' }),
  hm13: Object.freeze({ material: 'HM13 blue open water', style: 'ice' }),
  hm17: Object.freeze({ material: 'HM17 oasis water static source-phase appearance', style: 'clear' })
});

/** current: units per second [right, down the screen]; colours are sRGB: deep, shallow, light, foam. */
export const LIQUID_STYLES = Object.freeze({
  clear: Object.freeze({ current: [0.16, 0.10], deep: 0x1d7fa0, shallow: 0x58c4bd, light: 0xc9f6ec, foam: 0xf2fffa }),
  sea: Object.freeze({ current: [0.10, 0.16], deep: 0x15669e, shallow: 0x3fb6c4, light: 0xa5e8ee, foam: 0xf6fffd }),
  swamp: Object.freeze({ current: [0.055, 0.035], deep: 0x2c4a35, shallow: 0x5b7444, light: 0x9db866, foam: 0xbdcf86 }),
  sewage: Object.freeze({ current: [0.06, 0.30], deep: 0x3d4a24, shallow: 0x6e7a35, light: 0xb3bb5c, foam: 0xb7b985 }),
  ice: Object.freeze({ current: [0.07, 0.05], deep: 0x133f63, shallow: 0x2f7ba0, light: 0xc3ecf8, foam: 0xf4fcff }),
  lava: Object.freeze({ current: [0.05, 0.07], deep: 0x3a1512, shallow: 0xd8380f, light: 0xff9a1f, foam: 0xffe27a })
});
export const LIQUID_NIGHT_LIGHT = 0.6;
const LOOK_COLOURS = new Set(['deep', 'shallow', 'light', 'foam']);

/** A remade map's own colours (its manifest's kit.liquid): { clear: { deep, shallow, light, foam, current } }, whatever it leaves out stays the style's. */
export function validateLiquidLooks(looks) {
  if (looks === undefined || looks === null) return {};
  if (typeof looks !== 'object' || Array.isArray(looks)) throw new Error('HUNT_LIQUID_LOOKS');
  for (const [style, look] of Object.entries(looks)) {
    if (!Object.hasOwn(LIQUID_STYLES, style) || !look || typeof look !== 'object') throw new Error(`HUNT_LIQUID_LOOK:${style}`);
    for (const [key, value] of Object.entries(look)) {
      const good = LOOK_COLOURS.has(key) ? Number.isInteger(value) && value >= 0 && value <= 0xffffff
        : key === 'current' && Array.isArray(value) && value.length === 2 && value.every(Number.isFinite) && Math.hypot(...value) > 0.03 && Math.hypot(...value) < 0.5;
      if (!good) throw new Error(`HUNT_LIQUID_LOOK:${style}.${key}`);
    }
  }
  return looks;
}
export const SHORE_CELLS = 360;                          // the shore map: 8 world px per cell
export const SHORE_REACH = 6;                            // units from the shore after which the distance reads 1

/** Periodic noise, RGBA bytes: soft noise, distance to the nearest cell border, a second soft noise, a number per cell. */
export function liquidNoise(size = 256, seed = 7) {
  let s = seed >>> 0;
  const random = () => { s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = new Uint8Array(size * size * 4);
  const soft = (n) => {
    const g = Float32Array.from({ length: n * n }, random);
    return (x, y) => {
      const u = x / size * n, v = y / size * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b);
      const at = (k, l) => g[((l % n + n) % n) * n + (k % n + n) % n];
      return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
    };
  };
  const one = [4, 9, 21].map(soft), two = [5, 10, 22].map(soft), sum = (f, x, y) => 255 * (f[0](x, y) * 0.55 + f[1](x, y) * 0.3 + f[2](x, y) * 0.15);
  const cells = 9, points = Array.from({ length: cells * cells }, () => [random(), random(), random()]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v);
    let first = 9, second = 9, id = 0;
    for (let l = -1; l <= 1; l++) for (let k = -1; k <= 1; k++) {
      const p = points[((j + l + cells) % cells) * cells + (i + k + cells) % cells], dx = i + k + p[0] - u, dy = j + l + p[1] - v, d = Math.sqrt(dx * dx + dy * dy);
      if (d < first) { second = first; first = d; id = p[2]; } else if (d < second) second = d;
    }
    const o = (y * size + x) * 4;
    out[o] = sum(one, x, y);
    out[o + 1] = 255 * Math.min(1, (second - first) * 1.6);
    out[o + 2] = sum(two, x, y);
    out[o + 3] = 255 * id;
  }
  return out;
}

/** Fills a triangle given in cell coordinates. */
function fillTriangle(cells, size, a, b, c) {
  const top = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)), end = Math.min(size - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
  for (let y = top; y <= end; y++) {
    const at = y + 0.5; let left = Infinity, right = -Infinity;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      if ((p[1] <= at) === (q[1] <= at)) continue;
      const x = p[0] + (at - p[1]) / (q[1] - p[1]) * (q[0] - p[0]);
      left = Math.min(left, x); right = Math.max(right, x);
    }
    for (let x = Math.max(0, Math.ceil(left - 0.5)); x <= Math.min(size - 1, Math.floor(right - 0.5)); x++) cells[y * size + x] = 1;
  }
}

/**
 * Distance to the shore for every cell of the map as bytes (0 = shore or land, 255 = SHORE_REACH units and more).
 * triangles: flat list of ground points in map cells [x, y, x, y, x, y, ...]; stretch: ground units a cell is deep per cell width.
 */
export function shoreDistance(triangles, { size = SHORE_CELLS, unitsPerCell = 0.25, stretch = 1.22, reach = SHORE_REACH } = {}) {
  const wet = new Uint8Array(size * size), far = 1e6, d = new Float32Array(size * size);
  for (let i = 0; i < triangles.length; i += 6) fillTriangle(wet, size, [triangles[i], triangles[i + 1]], [triangles[i + 2], triangles[i + 3]], [triangles[i + 4], triangles[i + 5]]);
  // The edge of the map is no shore. Two passes over the neighbours are exact enough for foam.
  const side = unitsPerCell, down = unitsPerCell * stretch, slant = Math.hypot(side, down);
  for (let i = 0; i < d.length; i++) d[i] = wet[i] ? far : 0;
  const relax = (i, x, y, dy, step) => {
    let best = d[i]; if (!best) return; const row = y + dy;
    if (x - step >= 0 && x - step < size) best = Math.min(best, d[i - step] + side);
    if (row >= 0 && row < size) for (let k = -1; k <= 1; k++) if (x + k >= 0 && x + k < size) best = Math.min(best, d[row * size + x + k] + (k ? slant : down));
    d[i] = best;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) relax(y * size + x, x, y, -1, 1);
  for (let y = size - 1; y >= 0; y--) for (let x = size - 1; x >= 0; x--) relax(y * size + x, x, y, 1, -1);
  return Uint8Array.from(d, v => Math.min(255, Math.round(v / reach * 255)));
}

/** The triangles of the liquid meshes as map cells. tone: only the ones painted in this colour, on the ground. */
export function liquidTriangles(THREE, meshes, toMap, sin, { size = SHORE_CELLS, tone = null } = {}) {
  const out = [], point = new THREE.Vector3(), matrix = new THREE.Matrix4(), cell = size / 90;            // 90 units across
  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true, false); matrix.multiplyMatrices(toMap, mesh.matrixWorld);
    const { index, attributes: { position, color } } = mesh.geometry;
    if (!position?.array || (tone && !color?.array)) continue;
    const count = index?.count ?? position.count, tri = []; let other = false;
    for (let i = 0; i < count; i++) {
      const at = index ? index.getX(i) : i;
      point.fromBufferAttribute(position, at).applyMatrix4(matrix);
      if (tone && (Math.abs(point.y) > 0.05 || Math.hypot(color.getX(at) - tone[0], color.getY(at) - tone[1], color.getZ(at) - tone[2]) > 0.05)) other = true;
      tri.push((point.x + 45) * cell, (point.z * sin + 45) * cell);
      if (tri.length === 6) { if (!other && Math.abs((tri[2] - tri[0]) * (tri[5] - tri[1]) - (tri[4] - tri[0]) * (tri[3] - tri[1])) > 1e-4) out.push(...tri); tri.length = 0; other = false; }
    }
  }
  return out;
}

const PARS = `varying vec2 vLiquid;
uniform sampler2D uLiquidNoise;
uniform sampler2D uLiquidShore;
uniform vec4 uLiquidFlow;                               // seconds, current right, current down, light amount
uniform vec3 uLiquidDeep;
uniform vec3 uLiquidShallow;
uniform vec3 uLiquidLight;
uniform vec3 uLiquidFoam;
uniform float uLiquidSin;
vec2 lqTurn( vec2 p, float c, float s ) { return vec2( c * p.x - s * p.y, s * p.x + c * p.y ); }
// A picture carried by the current v (units per second). Two copies fade in and out half a cycle apart.
vec4 lqCarried( vec2 p, vec2 v, float size, float rate ) {
	float a = fract( uLiquidFlow.x * rate ), b = fract( uLiquidFlow.x * rate + 0.5 );
	vec4 one = texture2D( uLiquidNoise, ( p - v * ( a - 0.5 ) / rate ) / size );
	vec4 two = texture2D( uLiquidNoise, ( p - v * ( b - 0.5 ) / rate ) / size + vec2( 0.37, 0.61 ) );
	return mix( one, two, abs( 1.0 - 2.0 * a ) );
}
float lqShore( vec2 p ) { return texture2D( uLiquidShore, vec2( p.x / 90.0, p.y * uLiquidSin / 90.0 ) + 0.5 ).r * ${SHORE_REACH.toFixed(1)}; }
`;

// Every style gives: vec3 body (lit by the map's sun, takes its shadows) and vec3 shine (added on top).
const START = `
	vec2 p = vLiquid; float t = uLiquidFlow.x;
	vec4 wide = texture2D( uLiquidNoise, lqTurn( p, 0.86, 0.5 ) / 23.0 + vec2( t * 0.004, - t * 0.003 ) );
	vec2 bend = ( vec2( wide.r, wide.b ) - 0.5 );
	vec2 v = uLiquidFlow.yz * ( 0.7 + 0.6 * wide.b ) + lqTurn( uLiquidFlow.yz, 0.0, 1.0 ) * bend.x * 2.2;
	float shore = max( 0.0, lqShore( p + bend * 0.5 ) + ( texture2D( uLiquidNoise, p / 2.9 ).r - 0.5 ) * 0.34 );
`;
const STYLE = {
  // Net of light on the bed, two sizes against each other; a thin line of foam breathes at the edge.
  clear: `
	float one = lqCarried( p + bend * 1.6, v, 7.3, 0.21 ).g, two = lqCarried( lqTurn( p, 0.8, 0.6 ) - bend * 1.3, v * 0.7, 4.7, 0.17 ).g;
	float net = smoothstep( 0.17, 0.0, one ) * 0.70 + smoothstep( 0.12, 0.0, two ) * 0.42;
	body = mix( uLiquidShallow, uLiquidDeep, smoothstep( 0.2, 3.4, shore + bend.y * 1.8 ) );
	body = mix( body, body * 0.86, smoothstep( 0.45, 0.62, lqCarried( p, v, 11.0, 0.12 ).r ) );
	shine = uLiquidLight * net * ( 0.30 - 0.17 * smoothstep( 0.4, 3.5, shore ) );
	float rim = 0.20 + 0.10 * sin( t * 0.9 + wide.r * 14.0 );
	body = mix( body, uLiquidFoam, 0.75 * smoothstep( 0.09, 0.03, abs( shore - rim ) ) + 0.35 * smoothstep( rim, 0.0, shore ) );`,
  // Swell far out; near the land each wave stands up, breaks, runs up the shore and leaves lace behind.
  sea: `
	float rough = lqCarried( p + bend * 2.0, v, 9.1, 0.16 ).r, lace = lqCarried( lqTurn( p, 0.8, 0.6 ) + bend, v, 3.6, 0.23 ).g;
	body = mix( uLiquidShallow, uLiquidDeep, smoothstep( 0.3, 4.6, shore + bend.y * 1.4 ) );
	float swell = sin( ( p.y * 1.5 + p.x * 0.35 ) + bend.x * 9.0 - t * 0.7 + rough * 3.0 );
	body *= 1.0 + 0.10 * swell; body = mix( body, uLiquidLight, 0.34 * smoothstep( 0.80, 1.0, swell ) * smoothstep( 0.42, 0.62, rough ) );
	shine = uLiquidLight * smoothstep( 0.13, 0.0, lqCarried( p + bend * 1.7, v, 6.1, 0.19 ).g ) * 0.10;
	float near = smoothstep( 3.4, 1.0, shore ), broken = smoothstep( 0.42, 0.56, texture2D( uLiquidNoise, p / 8.9 + vec2( t * 0.006, 0.0 ) ).b ), roll = fract( shore * 0.42 + t * 0.13 + bend.x * 1.5 + rough * 0.22 );
	float crest = smoothstep( 0.80, 0.94, roll ) * smoothstep( 1.0, 0.975, roll ), wake = smoothstep( 0.30, 0.0, roll ) * smoothstep( 0.0, 0.03, roll );
	float foam = near * broken * ( crest * smoothstep( 0.30, 0.52, rough + near * 0.14 ) * 0.9 + wake * smoothstep( 0.17, 0.04, lace ) * 0.8 );
	float reach = 0.34 + 0.24 * sin( t * 0.62 + wide.r * 17.0 + p.x * 0.12 );
	foam = max( foam, smoothstep( reach, reach - 0.10, shore ) * ( 0.55 + 0.45 * smoothstep( 0.25, 0.05, lace ) ) );
	body = mix( body, uLiquidFoam, clamp( foam, 0.0, 1.0 ) * 0.92 );`,
  // Slow dark swirls, a skin of duckweed that drifts, bubbles that rise and burst.
  swamp: `
	float swirl = lqCarried( p + ( vec2( lqCarried( p, v, 8.3, 0.06 ).r, wide.b ) - 0.5 ) * 4.4, v, 6.7, 0.08 ).r;
	body = mix( uLiquidShallow, uLiquidDeep, smoothstep( 0.1, 2.6, shore + ( swirl - 0.5 ) * 3.2 ) );
	body = mix( body, uLiquidLight, 0.13 * smoothstep( 0.05, 0.0, abs( fract( swirl * 4.0 ) - 0.5 ) - 0.05 ) );
	vec2 q = p - v * t * 0.35; vec4 weed = texture2D( uLiquidNoise, ( q + bend * 0.8 ) / 5.3 ), leafy = texture2D( uLiquidNoise, q / 1.25 );
	float mat = smoothstep( 0.645, 0.685, weed.r * 0.8 + wide.r * 0.35 - 0.07 * smoothstep( 0.3, 2.5, shore ) ) * step( 0.16, leafy.g );
	body = mix( body, mix( vec3( 0.10, 0.24, 0.04 ), vec3( 0.32, 0.52, 0.10 ), leafy.a ), mat * 0.9 );
	vec2 cell = floor( p * 0.9 ), spot = fract( p * 0.9 ) - 0.5; float seed = texture2D( uLiquidNoise, ( cell + 0.5 ) / 37.0 ).a, age = fract( t * 0.16 + seed * 7.0 );
	float bubble = step( 0.72, seed ) * smoothstep( 0.03, 0.0, abs( length( spot - ( vec2( seed, fract( seed * 9.0 ) ) - 0.5 ) * 0.5 ) - 0.05 - age * 0.13 ) - 0.008 ) * ( 1.0 - age ) * step( 0.05, age );
	body = mix( body, uLiquidFoam, bubble * 0.8 + 0.40 * smoothstep( 0.26, 0.10, shore ) );`,
  // Streaks drawn out along the current, clots of scum riding on it.
  sewage: `
	vec2 d = normalize( uLiquidFlow.yz ), along = vec2( dot( p, d ), dot( p, vec2( - d.y, d.x ) ) ) + bend * 1.6; float speed = length( uLiquidFlow.yz );
	float streak = lqCarried( along * vec2( 0.34, 1.25 ), vec2( speed * 0.34, 0.0 ), 5.1, 0.14 ).r, thin = lqCarried( along * vec2( 0.30, 1.7 ), vec2( speed * 0.45, 0.0 ), 3.7, 0.19 ).b;
	body = mix( uLiquidShallow, uLiquidDeep, smoothstep( 0.36, 0.62, streak + smoothstep( 0.0, 2.0, shore ) * 0.08 ) );
	body = mix( body, uLiquidLight, 0.55 * smoothstep( 0.60, 0.72, thin ) );
	vec2 q = along - vec2( speed * t, 0.0 ); float clot = texture2D( uLiquidNoise, q / 6.1 ).r * 0.62 + texture2D( uLiquidNoise, q / 2.3 ).b * 0.38, lace = texture2D( uLiquidNoise, q / 1.9 ).g;
	body = mix( body, uLiquidFoam, smoothstep( 0.60, 0.65, clot ) * ( 0.35 + 0.4 * smoothstep( 0.06, 0.20, lace ) ) + 0.45 * smoothstep( 0.24, 0.06, shore ) );
	shine = uLiquidLight * smoothstep( 0.70, 0.78, streak ) * 0.10;`,
  // Cold open water: dark, faint net, plates of thin ice broken off at the edge and rocking there.
  ice: `
	float net = smoothstep( 0.15, 0.0, lqCarried( p + bend * 1.5, v, 6.7, 0.15 ).g );
	body = mix( uLiquidShallow, uLiquidDeep, smoothstep( 0.0, 1.1, shore + bend.y * 0.6 ) );
	body = mix( body, body * 0.84, smoothstep( 0.46, 0.60, lqCarried( p, v, 10.3, 0.10 ).r ) );
	shine = uLiquidLight * net * 0.13;
	vec2 rock = vec2( sin( t * 0.5 + wide.r * 9.0 ), cos( t * 0.43 + wide.b * 9.0 ) ) * 0.05; vec4 plate = texture2D( uLiquidNoise, ( p + rock ) / 5.9 );
	float ice = step( shore, plate.a * plate.a * 1.3 ) * smoothstep( 0.10, 0.17, plate.g ), lip = step( shore, plate.a * plate.a * 1.3 ) * smoothstep( 0.10, 0.17, plate.g ) * smoothstep( 0.34, 0.20, plate.g );
	body = mix( body, mix( uLiquidLight * 0.86, uLiquidFoam, plate.r ), ice * 0.82 ); body = mix( body, uLiquidFoam, lip * 0.7 );`,
  // Plates of dark crust on the melt: they drift, the cracks between them glow and pulse, the edge is hottest.
  lava: `
	vec2 w = p + bend * 2.6; vec4 big = lqCarried( w, v, 8.7, 0.07 ), small = lqCarried( lqTurn( w, 0.8, 0.6 ), v * 1.5, 3.9, 0.10 );
	float pulse = 0.5 + 0.5 * sin( t * 0.7 + wide.r * 12.0 ), melt = smoothstep( 0.50, 0.66, wide.b * 0.45 + big.r * 0.6 );
	float crack = smoothstep( 0.26 + 0.16 * melt, 0.02, big.g ) + 0.45 * smoothstep( 0.13, 0.0, small.g ) * ( 0.35 + 0.65 * melt );
	float heat = clamp( crack * ( 0.60 + 0.34 * pulse ) + 0.42 * melt + 0.34 * smoothstep( 0.8, 0.0, shore ), 0.0, 1.25 );
	body = uLiquidDeep * ( 0.7 + 0.8 * small.r ) * ( 1.0 - 0.8 * smoothstep( 0.2, 0.7, heat ) );
	shine = uLiquidShallow * smoothstep( 0.12, 0.55, heat ) + ( uLiquidLight - uLiquidShallow ) * smoothstep( 0.42, 0.85, heat ) + ( uLiquidFoam - uLiquidLight ) * smoothstep( 0.82, 1.2, heat );`
};

const VERTEX_ANCHOR = '#include <begin_vertex>', BODY_ANCHOR = '#include <color_fragment>', SHINE_ANCHOR = '#include <opaque_fragment>';

/** Draws the liquid in a compiled-shader record; false (nothing changed) when Three's text is not the expected one. */
export function patchLiquidShader(shader, uniforms, style, { part = false } = {}) {
  if (!STYLE[style] || !shader?.vertexShader?.includes(VERTEX_ANCHOR) || !shader.fragmentShader?.includes(BODY_ANCHOR) || !shader.fragmentShader.includes(SHINE_ANCHOR)) return false;
  shader.vertexShader = `varying vec2 vLiquid;\n${part ? 'varying float vLiquidUp;\n' : ''}uniform mat4 uLiquidToMap;\n${shader.vertexShader.replace(VERTEX_ANCHOR, `${VERTEX_ANCHOR}\n\tvec4 lqAt = uLiquidToMap * modelMatrix * vec4( transformed, 1.0 );\n\tvLiquid = lqAt.xz;${part ? '\n\tvLiquidUp = abs( lqAt.y );' : ''}`)}`;
  // part: the material also paints other things, so the liquid covers only what the shore map calls wet.
  const cover = part ? 'smoothstep( 0.02, 0.22, lqShore( vLiquid ) ) * step( vLiquidUp, 0.05 )' : '1.0';
  shader.fragmentShader = (part ? 'varying float vLiquidUp;\n' : '') + PARS + shader.fragmentShader
    .replace(BODY_ANCHOR, `${BODY_ANCHOR}\n\tvec3 lqShine;\n\t{\n\tvec3 body = vec3( 0.0 ), shine = vec3( 0.0 );${START}${STYLE[style]}\n\tfloat lqCover = ${cover};\n\tdiffuseColor = vec4( mix( diffuseColor.rgb, body, lqCover ), 1.0 ); lqShine = shine * uLiquidFlow.w * lqCover;\n\t}`)
    .replace('#include <emissivemap_fragment>', (text) => part ? text : 'totalEmissiveRadiance = vec3( 0.0 );')
    .replace(SHINE_ANCHOR, `outgoingLight += lqShine;\n\t${SHINE_ANCHOR}`);
  Object.assign(shader.uniforms, uniforms);
  return true;
}

const NONE = Object.freeze({ count: 0, update() {}, dispose() {}, diagnostics: () => ({ materials: 0, patched: 0, skipped: 0, moving: false }) });

/** surfaces: extra { material, style } rows, such as the lava of the manifest; looks: the map's own colours per style. */
export function createHuntLiquidFlow({ THREE, root, map, mapKey, fieldId = '', surfaces = [], looks = null, doc = globalThis.document }) {
  if (!root || !map) return NONE;
  const own = validateLiquidLooks(looks);
  const rows = new Map([LIQUID_SURFACES[mapKey], ...surfaces].filter(Boolean).map(row => [row.material, row])), found = new Map();
  root.traverse((mesh) => {
    for (const m of [].concat(mesh.material ?? [])) {
      const row = rows.get(m?.name), style = row?.style ?? (m?.name?.startsWith('liquid-') ? m.name.slice(7) : null);
      if (!LIQUID_STYLES[style]) continue;
      if (!found.has(m)) found.set(m, { style, tone: row?.tone ?? null, current: row?.current ?? own[style]?.current ?? LIQUID_STYLES[style].current, night: fieldId.endsWith('_02') ? row?.night ?? null : null, meshes: [] });
      found.get(m).meshes.push(mesh);
    }
  });
  if (!found.size) return NONE;
  const toMap = mapSpaceMatrix(THREE, map).invert(), started = globalThis.performance?.now?.() ?? 0;
  const data = (bytes, size, format, wrap, mipmaps) => {
    const texture = new THREE.DataTexture(bytes, size, size, format);
    Object.assign(texture, { wrapS: wrap, wrapT: wrap, magFilter: THREE.LinearFilter, minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, generateMipmaps: mipmaps, unpackAlignment: 1, needsUpdate: true });
    return texture;
  };
  const noise = data(liquidNoise(), 256, THREE.RGBAFormat, THREE.RepeatWrapping, true);
  const shore = data(shoreDistance([...found.values()].flatMap(f => liquidTriangles(THREE, f.meshes, toMap, map.s, { tone: f.tone })), { stretch: 1 / map.s }), SHORE_CELLS, THREE.RedFormat, THREE.ClampToEdgeWrapping, false);
  const buildMs = (globalThis.performance?.now?.() ?? 0) - started, time = { value: 0 }, restore = [], used = new Set();
  let patched = 0, skipped = 0, moving = false;
  for (const [material, { style, tone, current, night }] of found) {
    const look = { ...LIQUID_STYLES[style], ...own[style] }, colour = (hex) => { const c = new THREE.Color(hex); if (night) c.setRGB(c.r * night[0], c.g * night[1], c.b * night[2]); return { value: c }; }, light = style === 'lava' || !fieldId.endsWith('_02') ? 1 : LIQUID_NIGHT_LIGHT; used.add(style);
    const uniforms = {
      uLiquidNoise: { value: noise }, uLiquidShore: { value: shore }, uLiquidToMap: { value: toMap }, uLiquidSin: { value: map.s },
      uLiquidFlow: { value: new THREE.Vector4(0, current[0], current[1], light) },
      uLiquidDeep: colour(look.deep), uLiquidShallow: colour(look.shallow), uLiquidLight: colour(look.light), uLiquidFoam: colour(look.foam)
    };
    const before = { onBeforeCompile: material.onBeforeCompile, customProgramCacheKey: material.customProgramCacheKey, flow: uniforms.uLiquidFlow.value };
    restore.push(() => { material.onBeforeCompile = before.onBeforeCompile; material.customProgramCacheKey = before.customProgramCacheKey; material.needsUpdate = true; });
    material.onBeforeCompile = (shader, renderer) => { before.onBeforeCompile?.call(material, shader, renderer); if (patchLiquidShader(shader, uniforms, style, { part: Boolean(tone) })) patched++; else skipped++; };
    material.customProgramCacheKey = () => `hunt-liquid-${style}${tone ? '-part' : ''}:${before.customProgramCacheKey?.call(material) ?? ''}`;
    material.needsUpdate = true;
    found.get(material).flow = uniforms.uLiquidFlow.value;
  }
  return Object.freeze({
    count: found.size,
    update({ now }) {
      moving = huntAmbientAllowed(doc);
      if (moving) time.value = (now % 3_600_000) / 1000;
      for (const { flow } of found.values()) flow.x = time.value;
    },
    dispose() { for (const undo of restore.splice(0)) undo(); noise.dispose(); shore.dispose(); },
    diagnostics: () => ({ materials: found.size, patched, skipped, moving, style: [...used].join(','), buildMs: Math.round(buildMs) })
  });
}
