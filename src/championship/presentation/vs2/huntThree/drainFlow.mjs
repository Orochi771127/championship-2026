// What runs out of the drain pipes (2026-11-26, thick since 2026-12-23): the factory (hm10) and the sewer (hm11)
// drew outflow ribbons under their pipes that stood still. The delivered "drain phase" GLBs are pixels
// reconstructed from reference art and stay out of the product; this is an original, procedural replacement:
// the same sludge as in the canal pours as one thick rope, sinks slowly, spreads at the foot and creeps on
// to the canal. Its colours are the map's own sewage colours (liquidFlow.mjs), so both always match.
//
// One mesh per map, laid a hair above the painted ribbons (in world px). With reduced motion and in saver
// quality it stands still, like the canal. Presentation only.
import { huntAmbientAllowed } from './ambientLife.mjs';
import { LIQUID_STYLES } from './liquidFlow.mjs';

// path: [screenX, screenY, height, widthPx] from the pipe mouth to the canal. map.ground()
// takes screen px (a point at height h is placed so it shows at that screen y).
const ribbon = (x, y, path) => Object.freeze(path.map(([dy, h, w]) => Object.freeze([x, y + dy, h, w])));
// The factory's three pipes: the fall is 16 px high, then the tongue creeps over the wet floor to the canal.
const HM10 = [[-1.2, 0.78, 24], [1.4, 0.75, 24], [5.8, 0.56, 24], [12.6, 0.2, 26], [15.7, 0.03, 44], [26, 0.02, 52], [60, 0.02, 46], [98.8, 0.02, 48]];
const HM11 = [[0, 0.01, 18], [91, 0.01, 41]];
export const DRAIN_STREAMS = Object.freeze({
  hm10: Object.freeze([ribbon(784, 1120, HM10), ribbon(1544, 1120, HM10), ribbon(24.8, 1696, HM10)]),
  hm11: Object.freeze([ribbon(447.5, 96, HM11), ribbon(1471.5, 96, HM11), ribbon(959.5, 912, HM11), ribbon(1408, 1344, HM11)])
});

const LIFT = 0.015;

/** Ribbon geometry arrays (position via the map projection, along/across in px). */
export function drainFlowGeometry(map, streams) {
  const position = [], along = [], across = [], length = [], wide = [], index = [];
  for (const path of streams) {
    let base = position.length / 3, run = 0;
    const total = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
    path.forEach(([x, y, h, w], i) => {
      if (i) run += Math.hypot(x - path[i - 1][0], y - path[i - 1][1]);
      for (const side of [-0.5, 0.5]) {
        // A point at height h shows k*c*h px higher on screen: keep it over the drawn ribbon.
        position.push(...map.ground(x + side * w, y, h + LIFT));
        along.push(run); across.push(side + 0.5); length.push(total); wide.push(w);
      }
      if (i) { const a = base + (i - 1) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
  }
  return { position, along, across, length, wide, index };
}

const VERTEX = `
attribute float aAlong;
attribute float aAcross;
attribute float aLength;
attribute float aWide;
varying vec4 vRope;                                     // px from the mouth, px from the middle, px to the end, width
void main() {
  vRope = vec4( aAlong, ( aAcross - 0.5 ) * aWide, aLength - aAlong, aWide );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

const FRAGMENT = `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uLight;
varying vec4 vRope;
float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float soft( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
void main() {
  float down = vRope.x, sink = down - uTime * 7.0;       // px: it sinks slowly, all of it together
  // The edge swells and draws in as lumps pass; thinner in the fall, broad at the foot.
  float edge = vRope.w * 0.5 * ( 0.50 + 0.38 * soft( vec2( sink * 0.05, 3.0 + step( 0.0, vRope.y ) * 9.0 ) ) + 0.12 * soft( vec2( sink * 0.19, 21.0 + step( 0.0, vRope.y ) * 9.0 ) ) );
  float r = vRope.y / edge, body = 1.0 - r * r; if ( body <= 0.0 ) discard;
  float dome = sqrt( body ), strings = soft( vec2( vRope.y * 0.26 + 1.6 * soft( vec2( sink * 0.03, 1.0 ) ), sink * 0.028 ) ), lump = soft( vec2( r * 0.9, sink * 0.075 ) );
  float face = dot( normalize( vec3( r, lump - 0.5, 0.35 + dome ) ), vec3( -0.55, -0.35, 0.76 ) );
  vec3 colour = mix( uDeep, uShallow, 0.30 + 0.55 * strings );
  colour *= 0.62 + 0.62 * clamp( face, 0.0, 1.0 ); colour *= 0.72 + 0.28 * smoothstep( 0.0, 0.35, body );
  colour += uLight * ( 0.10 * smoothstep( 0.72, 0.95, face ) + 0.22 * smoothstep( 0.90, 1.0, face ) * smoothstep( 0.45, 0.75, lump ) );
  // Two folds run down it and wander: dark in the crease, light on the lip beside it.
  for ( int i = 0; i < 2; i++ ) {
    float side = float( i ) * 2.0 - 1.0, fold = r - side * 0.34 - 0.5 * ( soft( vec2( sink * 0.035, 31.0 + side * 7.0 ) ) - 0.5 ), deepFold = 0.45 + 0.55 * soft( vec2( sink * 0.06, 47.0 + side * 5.0 ) );
    colour *= 1.0 - 0.42 * deepFold * smoothstep( 0.13, 0.0, abs( fold ) ); colour += uLight * 0.10 * deepFold * smoothstep( 0.12, 0.0, abs( fold - 0.17 ) );
  }
  gl_FragColor = vec4( colour, smoothstep( 0.0, 0.22, body ) * smoothstep( 0.0, 4.0, vRope.z ) );
  #include <colorspace_fragment>
}`;

/** look: the map's own sewage colours; whatever it leaves out stays the style's. */
export function createHuntDrainFlow({ THREE, scene, map, mapKey, look = null, doc = globalThis.document }) {
  const streams = DRAIN_STREAMS[mapKey], tone = { ...LIQUID_STYLES.sewage, ...look };
  if (!streams) return Object.freeze({ count: 0, update() {}, dispose() {}, diagnostics: () => ({ streams: 0, moving: false }) });
  const g = drainFlowGeometry(map, streams);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(g.position, 3));
  geometry.setAttribute('aAlong', new THREE.Float32BufferAttribute(g.along, 1));
  geometry.setAttribute('aAcross', new THREE.Float32BufferAttribute(g.across, 1));
  geometry.setAttribute('aLength', new THREE.Float32BufferAttribute(g.length, 1));
  geometry.setAttribute('aWide', new THREE.Float32BufferAttribute(g.wide, 1));
  geometry.setIndex(g.index);
  const c = (hex) => { const v = new THREE.Color(hex); return new THREE.Vector3(v.r, v.g, v.b); };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, forceSinglePass: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uTime: { value: 0 }, uDeep: { value: c(tone.deep) }, uShallow: { value: c(tone.shallow) }, uLight: { value: c(tone.light) } }
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `hunt-drain-flow-${mapKey}`;
  mesh.renderOrder = 1;
  scene.add(mesh);
  let moving = false;
  return Object.freeze({
    count: streams.length,
    update({ now }) {
      moving = huntAmbientAllowed(doc);
      if (moving) material.uniforms.uTime.value = (now % 3_600_000) / 1000;
    },
    dispose() { scene.remove(mesh); geometry.dispose(); material.dispose(); },
    diagnostics: () => ({ streams: streams.length, moving })
  });
}
