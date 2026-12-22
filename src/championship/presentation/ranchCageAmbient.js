// The life of a cage that needs nobody (Owner 2026-12-22, CAGE_PROPS_20261222): gears, fans, robot arms and a belt
// with its goods keep going, light runs along the glass fibres in the floor, gas and steam rise as see-through wisps,
// bubbles climb behind glass. The models say what they have (scripts/cage-batch3): node extras `cageProp` (a kind of
// MOTIONS below) with `rate`, `axis`, `pitch`..., and on the props group `cageFlows` and `cageVapour`, plain numbers.
//
// Drawing only, driven by ranchCageProps.js: no ticker, no timer. All small moving parts of a cage are drawn as one
// skinned mesh per material, all its gas as one mesh and all its fibres as one, so a hall full of machines costs a
// phone four draws, not forty.
import * as THREE from '../../../node_modules/three/build/three.module.js';
import { createRanchCagePool, inRanchCagePool, readRanchCagePool } from './ranchCagePool.js';
import { RANCH_OUTDOOR_MOTIONS } from './ranchCageOutdoor.js';

const TURN = Math.PI * 2;
/** Native pixels a tick on the factory belt (ranch-conveyor.r1.json) in metres a second: goods and riders keep step. */
export const RANCH_TRACK_SPEED = .5563;
const ease = x => x * x * (3 - 2 * x);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** 0 to 1 and back with a rest at both ends: `move` is the share of one round that one way takes. */
export function ranchPause(phase, move = .32) {
  const p = ((phase % 1) + 1) % 1;
  return p < move ? ease(p / move) : p < .5 ? 1 : p < .5 + move ? 1 - ease((p - .5) / move) : 0;
}
/** A stamp: down hard, a short stay, up slowly. 0 is up, 1 is down. */
export function ranchStamp(phase) {
  const p = ((phase % 1) + 1) % 1;
  return p < .07 ? (p / .07) ** 2 : p < .2 ? 1 : p < .62 ? 1 - ease((p - .2) / .42) : 0;
}
/** A number from 0 to 1 that looks random and is the same every time. */
export const ranchNoise = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const AXES = Object.freeze({ x: [1, 0, 0], y: [0, 0, -1], z: [0, 1, 0] });   // the model's own axes, as the game file turns them
/** Bamboo full of water: 0 lies on its stone, 1 is tipped. Seconds from the moment it goes over; the knock comes at .42. */
export const ranchTip = s => s < 0 || s > .74 ? 0 : s < .2 ? (s / .2) ** 2 : s < .3 ? 1 : s < .42 ? 1 - ((s - .3) / .12) ** 2 : .1 * Math.sin((s - .42) / .32 * Math.PI);
/** The theatre's lamp hangs a little aside and comes over the table when somebody lies there. */
const swingLamp = (part, t, out, power, kick) => { out.ay = 1; out.angle = (.2 + .05 * Math.sin(t * .5)) * (1 - part.load) + .1 * kick * Math.sin(kick * Math.PI * 3); };
/**
 * One pose of one part: `out` = {x, y, z, ax, ay, az, angle, scale, show}. `t` seconds of this cage's life, `power` 0 to 1
 * how hard a partner drives the place just now, `kick` 1 to 0 after a partner or a finger set something off.
 */
export const RANCH_CAGE_MOTIONS = Object.freeze({
  fan(part, t, out) { [out.ax, out.ay, out.az] = AXES[part.axis] ?? AXES.z; out.angle = -t * (part.rate || 5); },
  gear(part, t, out) { [out.ax, out.ay, out.az] = AXES.y; out.angle = -t * (part.rate || .6); },
  holo(part, t, out, power, kick) { out.ay = 1; out.angle = .6 * Math.sin(t * .8) + ease(1 - kick) * TURN * (kick > 0 ? 1 : 0); out.y = .045 * Math.sin(t * 1.7); out.scale = 1 + .14 * kick * Math.sin(kick * Math.PI); },
  // A leap of current: another of its four poses fourteen times a second, now and then none.
  arc(part, t, out, power, kick) {
    const n = Math.floor(t * 14), pose = Math.floor(ranchNoise(n) * 4);
    out.ax = pose === 1 ? 1 : 0; out.ay = pose === 2 ? 1 : 0; out.az = pose === 3 ? 1 : 0; out.angle = pose ? Math.PI : 0;
    out.show = ranchNoise(n + .5) < .8 + .2 * Math.max(power, kick);
  },
  press(part, t, out, power, kick) { out.y = -.22 * Math.max(ranchStamp(t / 3.2), kick > 0 ? ranchStamp(1 - kick) : 0); },
  arm(part, t, out) { out.ay = 1; out.angle = (part.sweep || .75) * (ranchPause(t / 6.4 + part.order * .37) - .5); },
  fork(part, t, out) { out.y = .3 * ranchPause(t / 9, .2); },
  track(part, t, out) { out.x = (t * RANCH_TRACK_SPEED) % (part.pitch || 1); },
  // Goods come out of the press and are gone at the belt's end; there are always as many of them.
  cargo(part, t, out) {
    const at = ((part.start || 0) + t * RANCH_TRACK_SPEED) % (part.run || 1);
    out.x = at - (part.start || 0); out.scale = ease(clamp(((part.run || 1) - at) / .3)) || .001;
  },
  // Gauges are never quite still, and climb when the place is worked hard. A valve turns when somebody touches the plant.
  // The scale's own is nearly still while nobody stands on it, and trembles on the weight of whoever does.
  needle(part, t, out, power, kick) { [out.ax, out.ay, out.az] = AXES[part.axis] ?? AXES.y; const calm = part.weigh ? .15 + .5 * part.load : 1; out.angle = calm * (.10 * Math.sin(t * 2.3 + part.order * 2) + .05 * Math.sin(t * 7.1 + part.order)) + (part.weigh ? Math.max(1.5 * part.load, .8 * ease(kick)) : .7 * Math.max(power, ease(kick))); },
  valve(part, t, out, power, kick) { [out.ax, out.ay, out.az] = AXES[part.axis] ?? AXES.y; out.angle = kick > 0 ? TURN * .5 * ease(1 - kick) : 0; },
  float(part, t, out, power, kick) { const w = t * 1.3 + part.order * 1.7; out.x = .02 * Math.sin(w * .6); out.y = .016 * Math.sin(w) + .09 * kick * Math.sin(kick * TURN); out.ay = 1; out.angle = .1 * Math.sin(w * .5); },
  // The mark lies just over its plate: it lifts and widens, for under the plate nobody would see it.
  charge(part, t, out, power, kick) { const give = Math.sin(kick * Math.PI); out.y = .004 * (1 + Math.sin(t * 6)) * power + .02 * give; out.scale = 1 + .07 * give; },
  bulb(part, t, out, power, kick) { out.show = true; out.scale = 1 + .06 * Math.max(power, kick) * (.6 + .4 * Math.sin(t * 9 + part.order)); },
  // The bank fills while somebody runs, cell by cell, and drains back to its usual level.
  cell(part, t, out, power) { out.show = part.level < (part.full ?? 5) + (5 - (part.full ?? 5)) * power || (power > .02 && part.level < 1 + ((t * 5 + part.bank) % 5)); },
  // A flag turns about its pole in the wind; a flame is never the same height twice.
  flag(part, t, out, power, kick) { const w = t * 1.9 + part.order * 1.3; out.ay = 1; out.angle = .17 * Math.sin(w) + .06 * Math.sin(w * 2.7) + .3 * kick * Math.sin(kick * 18); },
  flame(part, t, out, power, kick) { out.ay = 1; out.angle = .5 * Math.sin(t * 1.3); out.scale = 1 + .07 * Math.sin(t * 11) + .05 * Math.sin(t * 17.3) + .3 * ease(kick); },
  beacon(part, t, out) { out.ay = 1; out.angle = t * 3; out.show = true; },
  // Care rooms and the hot spring. `part.load` goes from 0 to 1 while a partner uses this thing, or the one it stands `near`.
  bed(part, t, out, power, kick) { out.y = -.034 * Math.max(part.load * (1 + .14 * Math.sin(t * 2.1)), ease(kick)); },
  pad(part, t, out, power, kick) { const up = Math.max(part.load, ease(kick)); out.y = .003 * (1 + Math.sin(t * 2)) + .06 * up * (.6 + .4 * Math.sin(t * 4.4)); out.scale = 1 + .012 * Math.sin(t * 2) + .16 * ease(kick); },
  scan(part, t, out) { out.z = .5 * part.load * (1 - Math.cos(t * 2.1)); out.scale = 1 + .012 * Math.sin(t * 2.4) * (1 - part.load); },
  lamp: swingLamp, lamplight: swingLamp,
  lantern(part, t, out) { const w = t * 1.35 + part.order * 1.1; out.ax = 1; out.az = .5; out.angle = .085 * Math.sin(w) + .03 * Math.sin(w * 2.3); },
  noren(part, t, out) { const w = t * 1.5 + part.order * .85; out.ax = 1; out.angle = .085 * Math.sin(w) + .04 * Math.sin(w * 2.1); },
  parasol(part, t, out, power, kick) { out.ax = Math.cos(t * .31); out.az = Math.sin(t * .31); out.angle = .032 + .014 * Math.sin(t * 1.1) + .05 * kick * Math.sin(kick * Math.PI * 3); },
  // Fills for some seconds, tips over the basin, falls back and knocks on its stone. A partner or a finger makes it tip at once.
  tipper(part, t, out, power, kick) { [out.ax, out.ay, out.az] = AXES.y; out.angle = -.4 * Math.max(ranchTip(t % 7.4 - 6.2), kick > 0 ? ranchTip((1 - kick) * 1.25) : 0); },
  fall() {},                                                                    // its water runs in ranchCagePool.js
  ...RANCH_OUTDOOR_MOTIONS
});
export const isRanchCageMotion = kind => Object.hasOwn(RANCH_CAGE_MOTIONS, kind);

const POSE = { x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, angle: 0, scale: 1, sx: 1, sy: 1, sz: 1, show: true };

/** `cageFlows`: count, width, phase, gap, r, g, b, then the points x, z of one fibre; and the next. */
export function readRanchCageFlows(flat) {
  const flows = [];
  for (let i = 0; Array.isArray(flat) && i + 7 < flat.length;) {
    const [n, width, phase, gap, r, g, b] = flat.slice(i, i + 7); i += 7;
    if (!(Number.isInteger(n) && n > 1 && i + n * 2 <= flat.length)) break;
    flows.push({ width, phase, gap, color: [r, g, b], points: Array.from({ length: n }, (_, k) => [flat[i + k * 2], flat[i + k * 2 + 1]]) });
    i += n * 2;
  }
  return flows;
}
const VAPOUR_ROW = 14;
/** `cageVapour`: kind (0 gas, 1 low haze, 2 bubble), x, y, z, height, r0, r1, strength, rate, seed, r, g, b. */
export function readRanchCageVapour(flat) {
  const rows = [], size = VAPOUR_ROW - 1;
  for (let i = 0; Array.isArray(flat) && i + size <= flat.length; i += size) {
    const [kind, x, y, z, height, r0, r1, strength, rate, seed, r, g, b] = flat.slice(i, i + size);
    if ([kind, x, y, z, height, r0, r1, strength, rate, seed, r, g, b].every(Number.isFinite)) rows.push({ kind, x, y, z, height, r0, r1, strength, rate, seed, color: [r, g, b] });
  }
  return rows;
}

const FLOW_TAIL = .95, FLOW_SPEED = 1.7;
/** The light in the fibres: one ribbon mesh; the tail runs out past the end, so no light is ever cut off. */
function flowGeometry(flows) {
  const position = [], along = [], light = [], color = [], index = [];
  for (const flow of flows) {
    const p = flow.points, cum = [0];
    for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const run = cum.at(-1) + FLOW_TAIL, gap = run / Math.max(1, Math.round(run / (flow.gap || 1.7))), first = position.length / 3;
    p.forEach(([x, z], i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, half = flow.width;                       // twice the slot: the head throws a little light on the floor beside it
      for (const side of [-1, 1]) {
        position.push(x + nx * half * side, .068, z + nz * half * side); along.push(cum[i], side * half);
        light.push(gap, flow.phase * gap, flow.width); color.push(...flow.color);
      }
      if (i) { const n = first + i * 2; index.push(n - 2, n - 1, n, n, n - 1, n + 1); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 2));
  g.setAttribute('aLight', new THREE.Float32BufferAttribute(light, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  return g;
}
const flowMaterial = () => new THREE.ShaderMaterial({
  name: 'ranch-cage-flow', transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
  uniforms: { uRun: { value: 0 }, uPower: { value: 0 } },
  vertexShader: `attribute vec2 aAlong;attribute vec3 aLight;varying vec2 vAlong;varying vec3 vLight;varying vec3 vHue;
    void main(){vAlong=aAlong;vLight=aLight;vHue=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader: `uniform float uRun;uniform float uPower;varying vec2 vAlong;varying vec3 vLight;varying vec3 vHue;
    void main(){
      float gap=vLight.x,w=vLight.z,side=abs(vAlong.y);
      float behind=mod(vLight.y+uRun-vAlong.x,gap),k=clamp(1.0-behind/${FLOW_TAIL.toFixed(2)},0.0,1.0);
      float edge=w*(.16+.24*k),fibre=1.0-smoothstep(w*.22,w*.28,side),tail=k*(1.0-smoothstep(edge*.75,edge,side));
      float d=length(vec2(min(behind,gap-behind),side)),head=1.0-smoothstep(w*.34,w*.52,d),core=1.0-smoothstep(w*.2,w*.36,d);
      float halo=.42*pow(1.0-clamp(d/w,0.0,1.0),1.6)+.2*k*k*(1.0-smoothstep(w*.3,w*.95,side));
      // Where no light passes the glass is dark; a passing one fills it and leaves it glowing for a moment.
      vec3 tint=mix(vHue*(.1+.16*uPower),vHue,clamp(max(tail*1.35,max(head,halo*3.0)),0.0,1.0));
      tint=mix(tint,vec3(1.0),clamp(max(core,(k-.62)*1.7*step(side,edge*.6)),0.0,1.0));
      float a=clamp(max(max(fibre*.94,tail),max(head,halo)),0.0,1.0);
      if(a<.01)discard;
      gl_FragColor=vec4(tint,a);
      #include <colorspace_fragment>
    }`
});

const PUFFS = Object.freeze([6, 2, 1]);
/** Every wisp and bubble of a cage as quads; the shader lets them rise, widen and thin out. */
function vapourGeometry(rows, simple) {
  const position = [], corner = [], shape = [], life = [], color = [], index = [];
  for (const row of rows) {
    const puffs = Math.max(1, Math.round(PUFFS[row.kind] * (simple ? .5 : 1)));
    for (let k = 0; k < puffs; k++) {
      const n = position.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        position.push(row.x, row.y, row.z); corner.push(x, y); shape.push(row.height, row.r0, row.r1, row.kind);
        life.push(row.rate, (row.seed + k / puffs) % 1, ranchNoise(row.seed * 31 + k)); color.push(...row.color, row.strength);
      }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 2));
  g.setAttribute('aShape', new THREE.Float32BufferAttribute(shape, 4));
  g.setAttribute('aLife', new THREE.Float32BufferAttribute(life, 3));
  g.setAttribute('aTone', new THREE.Float32BufferAttribute(color, 4));
  g.setIndex(index);
  return g;
}
const vapourMaterial = ({ right, up, toward }) => new THREE.ShaderMaterial({
  name: 'ranch-cage-vapour', transparent: true, depthWrite: false,
  uniforms: { uTime: { value: 0 }, uLight: { value: 1 }, uRight: { value: right.clone() }, uUp: { value: up.clone() }, uToward: { value: toward.clone() } },
  vertexShader: `uniform float uTime;uniform vec3 uRight;uniform vec3 uUp;uniform vec3 uToward;
    attribute vec2 aCorner;attribute vec4 aShape;attribute vec3 aLife;attribute vec4 aTone;
    varying vec2 vUv;varying vec4 vTone;varying vec3 vLife;
    void main(){
      float age=fract(uTime*aLife.x+aLife.y),turn=aLife.z*6.283,gas=step(aShape.w,1.5);
      float r=mix(aShape.y,aShape.z,pow(age,.8))*mix(1.0,1.75,gas);
      vec3 p=position+vec3(0.0,aShape.x*age,0.0);
      p+=uRight*sin(turn+age*4.4+uTime*.3)*mix(.012,.10*(.3+age),gas);
      p+=(uRight*aCorner.x+uUp*aCorner.y)*r+uToward*mix(.05,.12,gas);
      float haze=step(.5,aShape.w)*gas;
      float fade=mix(smoothstep(0.0,.06,age)*(1.0-smoothstep(.94,1.0,age)),mix(smoothstep(0.0,.12,age)*pow(1.0-age,.85)*1.7,sin(age*3.1416),haze),gas);
      vUv=aCorner;vTone=vec4(aTone.rgb,aTone.a*fade);vLife=vec3(age,aLife.z,gas);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
    }`,
  fragmentShader: `uniform float uLight;varying vec2 vUv;varying vec4 vTone;varying vec3 vLife;
    float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
    float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);}
    void main(){
      float d=length(vUv),a;vec3 tint=vTone.rgb;
      if(vLife.z>.5){
        vec2 q=vUv*1.7+vec2(vLife.y*37.0,vLife.y*11.0-vLife.x*1.5);
        float n=soft(q)*.65+soft(q*2.3)*.35;
        a=(1.0-smoothstep(.1,1.0,d+(n-.42)*.95))*(.55+.6*n);tint=mix(tint,vec3(1.0),.22*n);
      }else{
        // A bubble: a bright rim, a clear middle, one highlight.
        a=(1.0-smoothstep(.82,1.0,d))*(.35+.65*smoothstep(.35,.85,d));a=max(a,1.0-smoothstep(.12,.3,length(vUv-vec2(-.35,.35))));
      }
      a*=vTone.a;if(a<.006)discard;
      gl_FragColor=vec4(tint*uLight,a);
      #include <colorspace_fragment>
    }`
});

/** Big enough to throw a shadow of their own; a gauge's needle or a gear in its housing is not. */
const SHADED = new Set(['arm', 'press', 'fork', 'cargo']);
/** Several meshes of one material as one skinned mesh; every part keeps its node, and the node is its only bone. */
export function mergeRanchCageParts(object, parts) {
  // A material drawn both on bones and without them changes its program twice a frame: the moving parts take a copy.
  const groups = new Map(), merged = [], copies = new Map();
  for (const part of parts) {
    const mesh = part.node, cast = SHADED.has(part.motion), key = `${mesh.material?.uuid}|${cast}`;
    if (!mesh.isMesh || !mesh.visible || Array.isArray(mesh.material)) continue;   // hidden: it made way at a joined edge
    if (!groups.has(key)) groups.set(key, { material: mesh.material, cast, meshes: [] });
    groups.get(key).meshes.push(mesh);
  }
  for (const { material, cast, meshes } of groups.values()) {
    const vertices = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0), indices = meshes.reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.attributes.position.count), 0);
    const position = new Float32Array(vertices * 3), normal = new Float32Array(vertices * 3), uv = new Float32Array(vertices * 2);
    const bone = new Uint16Array(vertices * 4), weight = new Float32Array(vertices * 4), index = new (vertices > 65535 ? Uint32Array : Uint16Array)(indices);
    let v = 0, i = 0;
    meshes.forEach((mesh, b) => {
      const { position: p, normal: n, uv: t } = mesh.geometry.attributes, list = mesh.geometry.index;
      for (let k = 0; k < p.count; k++) {
        const at = v + k;
        position[at * 3] = p.getX(k); position[at * 3 + 1] = p.getY(k); position[at * 3 + 2] = p.getZ(k);
        if (n) { normal[at * 3] = n.getX(k); normal[at * 3 + 1] = n.getY(k); normal[at * 3 + 2] = n.getZ(k); }
        if (t) { uv[at * 2] = t.getX(k); uv[at * 2 + 1] = t.getY(k); }
        bone[at * 4] = b; weight[at * 4] = 1;
      }
      for (let k = 0, count = list?.count ?? p.count; k < count; k++) index[i++] = v + (list ? list.getX(k) : k);
      v += p.count;
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4)); geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    if (!copies.has(material)) copies.set(material, material.clone());
    const mesh = new THREE.SkinnedMesh(geometry, copies.get(material)); mesh.userData.copyOf = material;
    mesh.name = 'cage-moving-parts'; mesh.frustumCulled = false; mesh.castShadow = cast; mesh.receiveShadow = false;
    object.add(mesh); object.updateWorldMatrix(true, true);
    mesh.bind(new THREE.Skeleton(meshes, meshes.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    for (const m of meshes) m.visible = false;                                  // its place still moves; the merged mesh draws it
    merged.push(mesh);
  }
  return merged;
}

/** The ambient side of ranchCageProps.js: one per ranch scene. */
export function createRanchCageAmbient({ right, up, toward, simple = false } = {}) {
  const cages = [], owned = new Set(), spin = new THREE.Quaternion(), axis = new THREE.Vector3(), step = new THREE.Vector3();
  let flow = null, vapour = null, light = 1, disposed = false;
  const own = item => { owned.add(item); return item; };

  /** Take over the parts of a placed cage that this module moves. `parts`: rows of ranchCageProps.js. */
  function attach(object, placement, parts) {
    let flows = [], rows = [], pool = null;
    object.traverse(o => {
      if (Array.isArray(o.userData?.cageFlows)) flows = readRanchCageFlows(o.userData.cageFlows);
      if (Array.isArray(o.userData?.cageVapour)) rows = readRanchCageVapour(o.userData.cageVapour);
      if (Array.isArray(o.userData?.pool)) pool = readRanchCagePool(o.userData);
    });
    const moving = parts.filter(p => isRanchCageMotion(p.motion));
    if (!moving.length && !flows.length && !rows.length) return null;
    moving.forEach((part, order) => {
      const extras = part.node.userData;
      Object.assign(part, { extras, order, rate: extras.rate, axis: extras.axis ?? 'z', pitch: extras.pitch, start: extras.start, run: extras.run, sweep: extras.sweep, level: extras.level, bank: extras.bank, full: extras.full, load: 0, kick: 0, weigh: extras.use === true, near: moving.find(p => p.id === extras.near) ?? part });
    });
    const cage = { object, placement, parts: moving, time: ranchNoise(cages.length + 1) * 40, run: 0, power: 0, busy: false, kick: 0, meshes: mergeRanchCageParts(object, moving), flow: null, vapour: null, pool, water: null, moved: null };   // null: not posed yet, neither moving nor at rest
    for (const mesh of cage.meshes) { own(mesh.geometry); own(mesh.material); }
    if (flows.length) {
      flow ??= own(flowMaterial());
      cage.flow = new THREE.Mesh(own(flowGeometry(flows)), flow); cage.flow.name = 'cage-flow-light'; cage.flow.renderOrder = 3;
      cage.flow.onBeforeRender = () => { flow.uniforms.uRun.value = cage.run; flow.uniforms.uPower.value = cage.power; flow.uniformsNeedUpdate = true; };
      object.add(cage.flow);
    }
    if (rows.length) {
      vapour ??= own(vapourMaterial({ right, up, toward }));
      cage.vapour = new THREE.Mesh(own(vapourGeometry(rows, simple)), vapour); cage.vapour.name = 'cage-vapour'; cage.vapour.renderOrder = 7; cage.vapour.frustumCulled = false;
      cage.vapour.onBeforeRender = () => { vapour.uniforms.uTime.value = cage.time; vapour.uniforms.uLight.value = light; vapour.uniformsNeedUpdate = true; };
      object.add(cage.vapour);
    }
    if (pool) {
      cage.water = createRanchCagePool(pool, { simple }); cage.water.owned.forEach(own);
      cage.water.mesh.onBeforeRender = () => cage.water.set(cage.time, light); object.add(cage.water.mesh);
    }
    for (const mesh of [cage.flow, cage.vapour]) if (mesh) mesh.castShadow = mesh.receiveShadow = false;
    cages.push(cage);
    return cage;
  }

  function pose(cage, part) {
    Object.assign(POSE, { x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, angle: 0, scale: 1, sx: 1, sy: 1, sz: 1, show: true });
    // What answers one partner (the hologram it looks at) leaves the rest of the hall alone.
    RANCH_CAGE_MOTIONS[part.motion](part, cage.time, POSE, cage.power, Math.max(cage.kick, part.kick), part.kick > 0);
    const { node } = part;
    node.position.copy(part.home).add(step.set(POSE.x, POSE.y, POSE.z).applyQuaternion(part.base));
    node.quaternion.copy(part.base);
    if (POSE.angle) node.quaternion.multiply(spin.setFromAxisAngle(axis.set(POSE.ax, POSE.ay, POSE.az), POSE.angle));
    if (POSE.show) node.scale.set(POSE.scale * POSE.sx, POSE.scale * POSE.sy, POSE.scale * POSE.sz); else node.scale.setScalar(.0001);
  }

  return {
    attach,
    /** A partner or a finger set something off in this cage: the hologram turns, the press stamps, bulbs flash. */
    kick(cage, only = null) {
      if (!cage) return;
      if (!only) { cage.kick = 1; return; }
      only.kick = 1; if (only.motion === 'lamp') for (const part of cage.parts) if (part.motion === 'lamplight') part.kick = 1;
    },
    update({ seconds = 0, still = false, covered = false, glow = 0 } = {}) {
      if (disposed || covered) return;
      light = 1 - .5 * glow;
      for (const cage of cages) {
        if (!cage.object.visible) continue;
        if (still) {
          // Reduced motion: everything stands as it was built, gas and light are held where they are. What only comes with a
          // drive (`hidden`: the rocket's fire and smoke) stays away.
          if (cage.moved !== false) for (const part of cage.parts) { part.node.position.copy(part.home); part.node.quaternion.copy(part.base); part.node.scale.setScalar(part.extras.hidden || (part.motion === 'cell' && part.level >= (part.full ?? 5)) ? .0001 : 1); part.load = part.kick = 0; }
          cage.moved = false; continue;
        }
        const dt = Math.min(.1, Math.max(0, seconds));
        cage.power += ((cage.busy ? 1 : 0) - cage.power) * (1 - Math.exp(-dt * (cage.busy ? 1.1 : .55)));
        cage.kick = Math.max(0, cage.kick - dt * .8);
        cage.time += dt; cage.run += dt * FLOW_SPEED * (1 + 1.1 * cage.power);
        for (const part of cage.parts) { part.kick = Math.max(0, part.kick - dt * .8); part.load += ((part.near.busy ? 1 : 0) - part.load) * (1 - Math.exp(-dt * 3.4)); pose(cage, part); }
        cage.moved = true;
      }
    },
    /** Does this point of the ranch lie in the pool of a cage? */
    poolAt: ({ x, z }) => cages.some(c => c.pool && inRanchCagePool(c.pool, x - c.object.position.x, z - c.object.position.z)),
    /** Light and gas are no solids: hidden while the sun's shade is drawn. */
    shadeless: () => cages.flatMap(c => [c.flow, c.vapour, c.water?.mesh]).filter(m => m?.visible),
    diagnostics: () => ({ cages: cages.length, parts: cages.reduce((n, c) => n + c.parts.length, 0), power: Math.max(0, ...cages.map(c => c.power)) }),
    dispose() {
      if (disposed) return; disposed = true;
      for (const cage of cages) {
        for (const mesh of cage.meshes) { mesh.skeleton.dispose(); mesh.removeFromParent(); }
        cage.flow?.removeFromParent(); cage.vapour?.removeFromParent(); cage.water?.mesh.removeFromParent();
      }
      for (const item of owned) item.dispose();
      owned.clear(); cages.length = 0;
    }
  };
}
