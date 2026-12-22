// Water that flows (Owner 2026-12-23: 「這個水有辦法流動嗎」): the hot spring's pool. The model's floor picture holds the
// colour of the water and nothing that stands still in it; its part `waterfall` brings the numbers (scripts/
// ranch_cage_cm19.py): `pool` and `pool_in`, the outline at the stones and where the open water begins (x, z, x, z...),
// `rings`, x, z and radius of everything that breaks the surface, and `sheet`, the left and right edge of the fall from
// top to foot (x, y, z). Here they become one mesh in one draw: nets of light that drift away from the fall, rings that
// widen round stones, tub and yuzu, and streaks that run down the fall.
//
// Drawing only, driven by ranchCageAmbient.js: no ticker, no timer. Still water under reduced motion.
import * as THREE from '../../../node_modules/three/build/three.module.js';

/** What a body takes on below the surface of this water (linear RGB, ranchActorLight.js): milky, not the sea's blue. */
export const RANCH_POOL_TINT = Object.freeze([.36, .66, .63]);
const SURFACE = .02, NET_METRES = 3.6, NET_CELLS = 5, NET_SIZE = 128;
const pairs = flat => Array.isArray(flat) && flat.length >= 6 && flat.length % 2 === 0 && flat.every(Number.isFinite)
  ? Array.from({ length: flat.length / 2 }, (_, i) => [flat[i * 2], flat[i * 2 + 1]]) : null;
const triples = flat => Array.isArray(flat) && flat.length % 3 === 0 && flat.every(Number.isFinite)
  ? Array.from({ length: flat.length / 3 }, (_, i) => flat.slice(i * 3, i * 3 + 3)) : [];

/** The pool a model part brings, or null. */
export function readRanchCagePool(data) {
  const outer = pairs(data?.pool), inner = pairs(data?.pool_in);
  if (!outer || inner?.length !== outer.length) return null;
  const sheet = triples(data.sheet);
  return { outer, inner, rings: triples(data.rings), sheet: sheet.length >= 4 && sheet.length % 2 === 0 ? sheet : [] };
}
/** Is a point of the cage (its own x and z) in the water? */
export function inRanchCagePool(pool, x, z) {
  let odd = false;
  pool.outer.forEach(([ax, az], i) => {
    const [bx, bz] = pool.outer[(i + 1) % pool.outer.length];
    if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) odd = !odd;
  });
  return odd;
}

/** A net of light as a tile without a seam: how near each point is to the border between two cells, 0 to 255. */
export function ranchLightNet(size = NET_SIZE, cells = NET_CELLS) {
  const seed = (i, j, k) => { const n = Math.sin(((i % cells + cells) % cells) * 127.1 + ((j % cells + cells) % cells) * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
  const out = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * cells, v = y / size * cells, i = Math.floor(u), j = Math.floor(v); let first = 9, second = 9;
    for (let a = i - 2; a <= i + 2; a++) for (let b = j - 2; b <= j + 2; b++) {
      const d = Math.hypot(a + .1 + .8 * seed(a, b, 0) - u, b + .1 + .8 * seed(a, b, 1) - v);
      if (d < first) { second = first; first = d; } else if (d < second) second = d;
    }
    out[y * size + x] = Math.round(255 * Math.max(0, 1 - (second - first) / .34));
  }
  return out;
}

// One vertex row: where, what it is (0 water, 1 ring, 2 fall), and two numbers of its own.
function poolGeometry(pool, foot) {
  const position = [], kind = [], own = [], more = [], index = [], push = (x, y, z, k, a, b, c = 0, d = 0) => { position.push(x, y, z); kind.push(k); own.push(a, b); more.push(c, d); return kind.length - 1; };
  const n = pool.outer.length;
  for (const [x, z] of pool.outer) push(x, SURFACE, z, 0, 0, 0);
  for (const [x, z] of pool.inner) push(x, SURFACE, z, 0, 1, 0);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(i, j, n + i, j, n + j, n + i); }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pool.inner.map(([x, z]) => new THREE.Vector2(x, z)), [])) index.push(n + a, n + b, n + c);
  const quad = first => index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  // Two rings follow each other round every thing in the water; the fall's own are drawn by the water, which ends at the shore.
  pool.rings.filter(([x, z]) => Math.hypot(x - foot[0], z - foot[1]) > .7).forEach(([x, z, r], i) => { for (const turn of [0, .5]) quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => push(x, SURFACE + .004, z, 1, a, b, r, (i * .618 + turn) % 1))[0]); });
  let down = 0, last = null;
  for (let j = 0; j < pool.sheet.length; j += 2) {
    const [l, r] = [pool.sheet[j], pool.sheet[j + 1]], middle = l.map((v, k) => (v + r[k]) / 2);
    if (last) down += Math.hypot(...middle.map((v, k) => v - last[k]));
    last = middle;
    const a = push(...l, 2, -1, down), b = push(...r, 2, 1, down);
    if (j) index.push(a - 2, b - 2, a, b - 2, b, a);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, rows, size] of [['position', position, 3], ['aKind', kind, 1], ['aOwn', own, 2], ['aMore', more, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(rows, size));
  g.setIndex(index);
  return { geometry: g, fall: down };
}

const poolMaterial = (net, fall, foot, simple) => new THREE.ShaderMaterial({
  name: 'ranch-cage-pool', transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: simple ? { SIMPLE: 1 } : {},
  uniforms: { uTime: { value: 0 }, uLight: { value: 1 }, uNet: { value: net }, uFoot: { value: new THREE.Vector2(...foot) }, uFall: { value: fall },
    uCaustic: { value: new THREE.Color('#a9e2dc') }, uFoam: { value: new THREE.Color('#f1fbf8') } },
  vertexShader: `uniform float uTime;attribute float aKind;attribute vec2 aOwn;attribute vec2 aMore;
    varying float vKind;varying vec2 vOwn;varying vec2 vAt;varying float vAge;
    void main(){
      vec3 p=position;vAge=0.0;
      if(aKind>.5&&aKind<1.5){vAge=fract(uTime*.26+aMore.y);p.xz+=aOwn*(aMore.x*(1.04+.62*vAge)+.05);}
      vKind=aKind;vOwn=aOwn;vAt=p.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
    }`,
  fragmentShader: `uniform float uTime;uniform float uLight;uniform sampler2D uNet;uniform vec2 uFoot;uniform float uFall;uniform vec3 uCaustic;uniform vec3 uFoam;
    varying float vKind;varying vec2 vOwn;varying vec2 vAt;varying float vAge;
    float hash(float n){return fract(sin(n*91.7)*4375.85);}
    float net(vec2 p){return texture2D(uNet,p/${NET_METRES.toFixed(1)}).r;}
    void main(){
      float a;vec3 tint=uCaustic;
      if(vKind<.5){
        // The current leaves the fall and slows down; each of two drifting nets fades out before it starts again.
        vec2 away=vAt-uFoot;float far=length(away);vec2 run=away/max(far,.6)*mix(1.0,.34,smoothstep(1.0,7.0,far));
        vec2 warp=.07*vec2(sin(vAt.y*2.1+uTime*.8),cos(vAt.x*1.9-uTime*.7));
        float one=fract(uTime*.17),two=fract(uTime*.17+.5);
        float n1=net(vAt+warp-run*one*1.5);
        #ifdef SIMPLE
          float light=n1*(1.0-abs(one*2.0-1.0));
        #else
          float n2=net(vAt*1.07+vec2(1.7,.9)-warp-run*two*1.5);
          float light=mix(n2,n1,1.0-abs(one*2.0-1.0));
        #endif
        // In some places the water is calm and shows nothing; the places wander.
        float lively=smoothstep(-.75,.45,sin(vAt.x*1.15+uTime*.13)+sin(vAt.y*1.55+vAt.x*.5-uTime*.11));
        float line=smoothstep(.42,.72,light);
        tint=mix(uCaustic,uFoam,smoothstep(.74,.95,light)*.75);
        a=line*lively*vOwn.x*.86;
        // Where the fall comes down: foam, and waves that leave it in half circles.
        float wave=smoothstep(.72,.96,sin(far*10.5-uTime*4.6+.5*sin(vAt.x*3.0)))*(1.0-smoothstep(.5,2.1,far));
        float churn=(1.0-smoothstep(.18,.62,far))*(.6+.4*net(vAt*3.1-vec2(0.0,uTime*.9)));
        float fell=max(wave*.62,churn*.9)*smoothstep(0.0,.45,vOwn.x)*step(.01,uFall);
        tint=mix(tint,uFoam,fell);a=max(a,fell);
      }else if(vKind<1.5){
        float d=length(vOwn);
        a=smoothstep(.80,.88,d)*(1.0-smoothstep(.93,1.0,d))*pow(1.0-vAge,1.25)*smoothstep(0.0,.08,vAge)*.9;tint=uFoam;
      }else{
        // Seven strands, each with its own pace, faster as they fall; the last hand's breadth is foam.
        float row=floor((vOwn.x*.5+.5)*6.999),pace=1.0+.5*hash(row+3.0),v=vOwn.y;
        float s=fract(v*(1.05+.3*hash(row))-uTime*pace+hash(row+9.0)),lane=abs(fract((vOwn.x*.5+.5)*6.999)-.5)*2.0;
        float streak=smoothstep(0.0,.12,s)*(1.0-smoothstep(.34,.62,s))*(1.0-smoothstep(.55,.95,lane));
        float foam=smoothstep(uFall-.24,uFall,v)*(.55+.45*sin(uTime*13.0+row*2.4));
        a=max(streak*.92,foam*.85)*(1.0-smoothstep(.9,1.0,abs(vOwn.x)));tint=uFoam;
      }
      if(a<.01)discard;
      // By night the light on the water fades; darkened as well as see-through it would lie there like a stain.
      gl_FragColor=vec4(tint*mix(1.0,uLight,.12),a*mix(1.0,uLight,.7));
      #include <colorspace_fragment>
    }`
});

/** The water of one placed cage: a mesh for the cage's own space, and what has to be disposed with it. */
export function createRanchCagePool(pool, { simple = false } = {}) {
  const net = new THREE.DataTexture(ranchLightNet(), NET_SIZE, NET_SIZE, THREE.RedFormat);
  net.wrapS = net.wrapT = THREE.RepeatWrapping; net.magFilter = THREE.LinearFilter; net.minFilter = THREE.LinearMipmapLinearFilter; net.generateMipmaps = true; net.needsUpdate = true;
  const foot = pool.sheet.length ? pool.sheet.slice(-2).reduce((at, p) => [at[0] + p[0] / 2, at[1] + p[2] / 2], [0, 0]) : [0, 0];
  const { geometry, fall } = poolGeometry(pool, foot), material = poolMaterial(net, fall, foot, simple), mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'cage-pool-water'; mesh.renderOrder = 3; mesh.castShadow = mesh.receiveShadow = false; mesh.frustumCulled = false;   // rings grow in the shader
  return { mesh, owned: [geometry, material, net], set(time, light) { material.uniforms.uTime.value = time; material.uniforms.uLight.value = light; } };
}
