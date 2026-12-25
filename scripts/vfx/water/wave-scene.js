// Water wave template (three.js, authoring tool only: the game never loads it).
//
// One breaking wave: a sheet of water swept along the crest from a cross-section that moves through seven stages
// (flat, swell, steep, curl, plunge, pile, wash). The shader answers with a tone number, not a colour, so a frame is
// drawn in eight flat tones; foam puffs and drops are stamped as pixel discs against the same depth. The page then adds
// the dark rim and the line where the lip hangs in front of the face. bake-water-waves.mjs turns the frames into sheets.
import * as THREE from 'three';

export const TONES = [null, [10, 32, 74], [18, 66, 134], [30, 112, 194], [58, 170, 232], [132, 220, 248], [204, 241, 255], [255, 255, 255]];
/** Screen angle the wave runs in (0 = right, 90 = towards the viewer). Left is the mirror of right. */
export const HEADINGS = {r: 0, dr: 45, d: 90, ur: -45, u: -90};
const EL = 38, SS = 4;

// ---- the cross-section: 13 points from the back foot over the crest and the lip to the front foot
const X = [
  [-0.80, -0.68, -0.55, -0.42, -0.28, -0.14, 0.00, 0.12, 0.24, 0.36, 0.48, 0.60, 0.72],
  [-0.95, -0.72, -0.50, -0.30, -0.10, 0.06, 0.18, 0.25, 0.30, 0.36, 0.44, 0.56, 0.75],
  [-0.92, -0.68, -0.46, -0.25, -0.04, 0.13, 0.27, 0.33, 0.31, 0.27, 0.27, 0.37, 0.64],
  [-0.88, -0.63, -0.39, -0.15, 0.10, 0.40, 0.70, 0.90, 0.68, 0.36, 0.10, 0.12, 0.50],
  [-0.78, -0.52, -0.27, 0.00, 0.28, 0.60, 0.94, 1.14, 0.86, 0.52, 0.28, 0.32, 0.66],
  [-0.70, -0.46, -0.20, 0.06, 0.32, 0.58, 0.84, 1.02, 1.08, 1.13, 1.18, 1.22, 1.28],
  [-0.62, -0.40, -0.16, 0.10, 0.36, 0.62, 0.88, 1.08, 1.16, 1.24, 1.31, 1.38, 1.46]];
const Y = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0.08, 0.22, 0.38, 0.50, 0.53, 0.48, 0.42, 0.36, 0.27, 0.16, 0.06, 0],
  [0, 0.12, 0.34, 0.62, 0.86, 0.95, 0.90, 0.79, 0.68, 0.50, 0.29, 0.10, 0],
  [0, 0.15, 0.42, 0.75, 1.00, 1.10, 0.98, 0.68, 0.84, 0.82, 0.48, 0.13, 0],
  [0, 0.15, 0.40, 0.66, 0.84, 0.86, 0.62, 0.08, 0.42, 0.53, 0.34, 0.10, 0],
  [0, 0.12, 0.24, 0.34, 0.40, 0.42, 0.36, 0.26, 0.19, 0.13, 0.08, 0.04, 0],
  [0, 0.03, 0.05, 0.05, 0.06, 0.05, 0.05, 0.05, 0.04, 0.03, 0.02, 0.01, 0]];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const wave1 = (z, seed) => Math.sin(z * 7.1 + seed) * 0.5 + Math.sin(z * 12.7 + seed * 2.3) * 0.3 + Math.sin(z * 23.3 + seed * 1.7) * 0.2;
function spline(table, k, q) {
  const i = clamp(Math.floor(k), 0, 5), f = clamp(k - i), at = j => mix(table[i][clamp(j, 0, 12)], table[i + 1][clamp(j, 0, 12)], f);
  const p = q * 12, j = Math.min(11, Math.floor(p)), t = p - j, a = at(j - 1), b = at(j), c = at(j + 1), d = at(j + 2);
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

// ---- clips. stage(t) = where the cross-section is; loop = seconds do not end; `spray`, `puffs` = what flies.
const roller = {width: 0.95, height: 1, lag: 0.5, bow: 0.16, claws: 13, claw: 0.17, unit: 66};
// The crown: five fingers of water are thrown up out of the crest and bend forward, the middle one the highest; each
// lets go of a bead at its tip. Round and bent, or on an ice field they read as a mountain (first bake, 2026-12-25).
const SPIKES = [[-0.74, 0.62], [-0.38, 0.86], [0, 1.12], [0.38, 0.86], [0.74, 0.62]];
const spikeAt = z => { let v = 0; for (const [at, high] of SPIKES) v = Math.max(v, high * Math.max(0, 1 - ((z - at) / 0.125) ** 2) ** 1.15); return v; };
const crown = {...roller, width: 1.3, height: 1.05, lag: 0.4, bow: 0.22, claws: 8, claw: 0.13, unit: 76, spikes: 0.66, view: [300, 260], el: 34};
export const CLIPS = {
  rise: {...roller, frames: 8, spread: t => mix(0.3, 1, ease(t / 0.55)), stage: t => mix(0.15, 3, ease(t)), churn: 0.8, foam: 0.75, base: 0.7},
  roll: {...roller, frames: 8, loop: true, stage: t => 3.02 + 0.1 * Math.sin(t * Math.PI * 2), churn: 1, foam: 1, base: 1, lip: 1},
  crash: {...roller, frames: 14, stage: t => (t < 0.26 ? mix(3.05, 4, ease(t / 0.26)) : t < 0.5 ? mix(4, 5, (t - 0.26) / 0.24) : mix(5, 6, ease((t - 0.5) / 0.4))), churn: 0.8, foam: 1, base: 1, burst: 0.2, dry: t => clamp((t - 0.52) / 0.48)},
  // the whale's ultimate: water swells in front of it, stands up as a crown, runs and breaks
  'crown-rise': {...crown, frames: 12, spread: t => mix(0.22, 1, ease(t / 0.6)), stage: t => mix(0.3, 3, ease(t)), churn: 0.8, foam: 0.8, base: 0.8},
  'crown-roll': {...crown, frames: 8, loop: true, stage: t => 3.02 + 0.08 * Math.sin(t * Math.PI * 2), churn: 1, foam: 1, base: 1.1},
  'crown-crash': {...crown, frames: 16, stage: t => (t < 0.24 ? mix(3.05, 4, ease(t / 0.24)) : t < 0.46 ? mix(4, 5, (t - 0.24) / 0.22) : mix(5, 6, ease((t - 0.46) / 0.42))), churn: 0.8, foam: 1, base: 1.1, burst: 0.18, dry: t => clamp((t - 0.52) / 0.48)},
};

const VERT = `attribute vec3 info; varying vec3 vInfo; varying vec3 vN; varying float vDepth;
void main(){vInfo=info;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vDepth=-p.z;gl_Position=projectionMatrix*p;}`;
const FRAG = `precision highp float; varying vec3 vInfo; varying vec3 vN; varying float vDepth;
uniform float uTime,uFoam,uDry,uSeed,uFlip;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
// value noise that repeats every 'per' cells along y, so a looping clip closes on itself
float n2(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);float y0=mod(i.y,per),y1=mod(i.y+1.,per);
 return mix(mix(h(vec2(i.x,y0)),h(vec2(i.x+1.,y0)),f.x),mix(h(vec2(i.x,y1)),h(vec2(i.x+1.,y1)),f.x),f.y);}
float fbm(vec2 p,float per){return n2(p,per)*.55+n2(p*2.+7.3,per*2.)*.3+n2(p*4.+3.1,per*4.)*.15;}
void main(){
 float u=vInfo.x,z=vInfo.y,s=vInfo.z;vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
 float light=dot(n,normalize(vec3(-.45,.75,.5)));
 float lip=smoothstep(.30,.42,u)*(1.-smoothstep(.70,.74,u)),face=smoothstep(.70,.74,u);
 // water drawn up the face and over the back: long streaks
 float streak=n2(vec2(z*9.,u*4.-uTime*8.),8.)*.7+n2(vec2(z*21.+4.,u*6.-uTime*8.),8.)*.3;
 float tone=light>.80?4.:light>.36?3.:2.;
 if(streak>.66)tone+=1.;else if(streak<.27)tone-=1.;
 if(face>.5){tone=streak>.62?4.:streak>.44?3.:2.;if(u>.9)tone+=1.;}
 tone=clamp(tone,2.,5.);
 // foam: starts along the crest, takes the lip, then everything
 float rim=1.-smoothstep(.0,.11,abs(u-.57)),low=smoothstep(.9,1.,u)+(1.-smoothstep(.0,.10,u))*.7;
 float amount=mix(0.,.36,smoothstep(1.3,2.2,s))*smoothstep(.40,.56,u)*(1.-face)+rim*mix(0.,.62,smoothstep(1.6,2.9,s))+low*.42*smoothstep(.6,1.6,s);
 amount=mix(amount,.50,smoothstep(3.8,4.9,s))*uFoam;
 // the tail frays out into the floor
 float tail=fbm(vec2(z*6.+9.,u*10.-uTime*8.),8.);if(u<.16*tail+.02&&s>.5)discard;if(u<.16*tail+.055)tone=6.;
 float f=fbm(vec2(z*7.5,u*8.-uTime*8.),8.);
 if(f<amount){tone=light>.30||f<amount-.2?7.:6.;}else if(f<amount+.07)tone=max(tone,5.);
 // the wash dries up from its edges in patches
 if(uDry>0.){float d=fbm(vec2(z*5.+3.,u*7.),16.);if(d<uDry*.95+.02)discard;if(d<uDry*.95+.10)tone=6.;}
 float depth=clamp(vDepth/12.,0.,.99999)*255.;
 gl_FragColor=vec4(tone/255.,floor(depth)/255.,fract(depth),1.);}`;

export function createWaveScene() {
  const NU = 96, NZ = 200, count = (NU + 1) * (NZ + 1), pos = new Float32Array(count * 3), info = new Float32Array(count * 3), index = [];
  for (let i = 0; i < NZ; i++) for (let j = 0; j < NU; j++) { const a = i * (NU + 1) + j, b = a + NU + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geometry.setAttribute('info', new THREE.BufferAttribute(info, 3)); geometry.setIndex(index);
  const uniforms = {uTime: {value: 0}, uFoam: {value: 1}, uDry: {value: 0}, uSeed: {value: 1.7}, uFlip: {value: 1}};
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: FRAG, uniforms, side: THREE.DoubleSide})); mesh.frustumCulled = false;
  const scene = new THREE.Scene(), root = new THREE.Group(); root.add(mesh); scene.add(root);
  const renderer = new THREE.WebGLRenderer({antialias: false}); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 12);
  let target = null, spread = 1; // spread: how much of its ground a wave that is getting up has taken

  /** Where the crest line is and how high the wave stands at z (-1..1 across it). */
  function slice(clip, z, stage) {
    const across = Math.abs(z), taper = Math.pow(Math.max(0, 1 - Math.pow(across, 2.6)), 0.7);
    let s = stage, h = clip.height * mix(0.10, 1, taper) * (0.97 + 0.05 * wave1(z * 1.3, 2)), claw = 0;
    const lag = clip.lag * across * across; s = stage < 3.2 ? Math.max(0, stage - lag * clamp(stage)) : Math.max(3, stage - lag * (1 - clamp((stage - 3.4) / 1.4)) * 0.6);
    const warp = z + 0.09 * Math.sin(z * 5.3 + 1) + 0.05 * Math.sin(z * 11.9), c = Math.abs(Math.cos(warp * Math.PI * clip.claws / 2));
    claw = Math.pow(c, 1.3) * (0.25 + 1.15 * hash(Math.round(warp * clip.claws / 2) + 3)); // each claw its own length
    return {s, h, claw, bow: clip.bow * (1 - across * across) - clip.bow * 0.5};
  }
  function shape(clip, stage, z, q) {
    const it = slice(clip, z, stage), p = q * 12; let x = spline(X, it.s, q), y = spline(Y, it.s, q) * it.h;
    // the lip ends in claws of water that reach out and down
    const tip = Math.exp(-((p - 7) ** 2) / 0.9) * clamp((it.s - 1.9) / 0.8) * (1 - clamp((it.s - 4) / 0.7));
    x += tip * clip.claw * (it.claw - 0.35) * 1.25; y -= tip * clip.claw * (it.claw - 0.35) * 0.9;
    // crown spikes grow out of the crest once the wave stands, and sink when it breaks
    if (clip.spikes) { const grow = clamp((it.s - 1.7) / 1.2) * (1 - clamp((it.s - 3.5) / 1)), at = Math.exp(-((p - 4.9) ** 2) / 0.75) * spikeAt(z) * clip.spikes * grow; y += at; x += at * (0.62 * at - 0.12); }
    // seen from above the wave is a half moon: its ends are short and lie back, its tail is round
    const across = Math.abs(z), short = 1 - 0.62 * across ** 3; x = 0.34 + (x - 0.34) * short;
    // a broken wave is a heap, not a sheet
    const heap = clamp(it.s - 3.9) * clamp((6 - it.s) / 0.8) * clamp(q * 5) * clamp((1 - q) * 5); y += heap * 0.20 * (0.5 + wave1(z * 1.1 + x * 0.9, 4)) * (1 - across ** 3);
    return [0.15 + (x + it.bow - 0.15) * spread, Math.max(0, y) * mix(0.55, 1, spread), z * clip.width * (1 - 0.10 * clamp((0.5 - q) * 2) ** 2) * spread];
  }

  function frame(name, n, heading = 'r', elevation = null) {
    const clip = CLIPS[name], t = clip.loop ? n / clip.frames : n / (clip.frames - 1), stage = clip.stage(t), dry = clip.dry?.(t) ?? 0, k = clip.unit; spread = clip.spread?.(t) ?? 1;
    const el = (elevation ?? clip.el ?? EL) * Math.PI / 180, W = clip.view?.[0] ?? 236, H = clip.view?.[1] ?? 200, OX = W >> 1, OY = Math.round(H * 0.62);
    for (let i = 0; i <= NZ; i++) for (let j = 0; j <= NU; j++) {
      const a = (i * (NU + 1) + j) * 3, z = i / NZ * 2 - 1, q = j / NU, [x, y, w] = shape(clip, stage, z, q);
      pos[a] = x; pos[a + 1] = y; pos[a + 2] = w; info[a] = q; info[a + 1] = z * clip.width; info[a + 2] = slice(clip, z, stage).s;
    }
    geometry.attributes.position.needsUpdate = geometry.attributes.info.needsUpdate = true; geometry.computeVertexNormals();
    uniforms.uTime.value = clip.loop ? t : t * clip.churn; uniforms.uFoam.value = clip.foam; uniforms.uDry.value = dry;
    // turn the wave so that it runs along the wanted angle ON SCREEN; the floor is seen at a slant
    const th = (typeof heading === 'number' ? heading : HEADINGS[heading]) * Math.PI / 180, yaw = Math.atan2(-Math.sin(th) / Math.max(0.05, Math.sin(el)), Math.cos(th));
    root.rotation.y = yaw; root.updateMatrixWorld(true);
    camera.left = -OX / k; camera.right = (W - OX) / k; camera.top = OY / k; camera.bottom = -(H - OY) / k;
    camera.position.set(0, Math.sin(el) * 6, Math.cos(el) * 6); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    if (!target || target.width !== W * SS || target.height !== H * SS) { target?.dispose(); target = new THREE.WebGLRenderTarget(W * SS, H * SS, {minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter}); }
    renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera);
    const raw = new Uint8Array(W * SS * H * SS * 4); renderer.readRenderTargetPixels(target, 0, 0, W * SS, H * SS, raw);
    // one pixel = the tone most of its 16 samples have
    const tone = new Uint8Array(W * H), depth = new Float32Array(W * H).fill(99), votes = new Uint8Array(8);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      votes.fill(0); let hit = 0, near = 99;
      for (let b = 0; b < SS; b++) for (let a = 0; a < SS; a++) { const o = ((H * SS - 1 - (y * SS + b)) * W * SS + x * SS + a) * 4; if (!raw[o + 3]) continue; hit++; votes[raw[o]]++; near = Math.min(near, (raw[o + 1] + raw[o + 2] / 255) / 255 * 12); }
      if (hit < SS * SS / 2) continue; let best = 2; for (let v = 2; v < 8; v++) if (votes[v] > votes[best]) best = v; tone[y * W + x] = best; depth[y * W + x] = near;
    }
    // the lip in front of the face: a dark line on the far side of every step in depth
    const lined = tone.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const o = y * W + x; if (!tone[o]) continue; for (const d of [-1, 1, -W, W]) if (tone[o + d] && depth[o] - depth[o + d] > 0.16) { lined[o] = 2; break; } }
    const point = new THREE.Vector3(), place = (x, y, z) => { point.set(x, y, z).applyMatrix4(root.matrixWorld); const deep = 6 - (point.y * Math.sin(el) + point.z * Math.cos(el)); point.project(camera); return [(point.x + 1) / 2 * W, (1 - point.y) / 2 * H, deep]; };
    /** A foam ball in three tones, or a drop of one or two. */
    const ball = (x, y, deep, r, drop = false) => {
      const cx = Math.round(x), cy = Math.round(y), R = Math.ceil(r); if (r < 0.45) return;
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const d = Math.hypot(a, b); if (d > r + 0.2) continue; const X1 = cx + a, Y1 = cy + b; if (X1 < 1 || Y1 < 1 || X1 >= W - 1 || Y1 >= H - 1) continue; const o = Y1 * W + X1; if (deep > depth[o] + 0.05) continue;
        const low = (a * 0.5 + b) / Math.max(1, r); lined[o] = drop ? (low > 0.35 ? 5 : 7) : low > 0.72 ? 4 : low > 0.3 ? 6 : 7; if (!drop) depth[o] = Math.min(depth[o], deep); }
    };
    const life = (seed, rate, offset = 0) => { const q = t * rate + hash(seed) + offset; return q - Math.floor(q); };
    // foam that boils along the front foot
    if (clip.base) for (let i = 0; i < 22; i++) {
      const z = (i / 21 * 2 - 1) * 0.93 + (hash(i + 60) - 0.5) * 0.08, it = slice(clip, z, stage), front = it.s < 4 ? 12 : 9, q = clip.loop ? life(i, 1) : life(i, 1.4), on = clamp((stage - 0.8) * 1.4) * (1 - clamp((stage - 4.6) / 0.9));
      if (on <= 0) continue; const x = 0.15 + (spline(X, it.s, 1) + it.bow - 0.21 + 0.16 * q) * spread, y = 0.03 + 0.18 * Math.sin(Math.PI * q) * hash(i + 9), [px, py, deep] = place(x, y, z * clip.width * spread); ball(px, py, deep - 0.1, (2.2 + 4.2 * hash(i + 30)) * Math.sin(Math.PI * clamp(q * 0.8 + 0.2)) * on * clip.base * k / 66);
    }
    if (clip.spikes && stage > 2.2 && stage < 4.6) SPIKES.forEach(([z, high], i) => {
      const [x, y, w] = shape(clip, stage, z, 4.9 / 12), [px, py, deep] = place(x, y + 0.03 + 0.02 * Math.sin((t + i * 0.2) * Math.PI * 2), w); ball(px, py, deep - 0.5, 4.0 * (0.7 + 0.3 * high) * clamp((stage - 2.2) * 2) * clamp((4.6 - stage) * 2) * k / 76);
      // the beads it lets go of
      for (let b = 0; b < 2; b++) { const q = clip.loop ? life(i * 2 + b + 80, 1) : life(i * 2 + b + 80, 1.5), [bx, by, near] = place(x + 0.02 + 0.22 * q, y + 0.08 + (0.62 - 0.2 * b) * q - 0.42 * q * q, w + (b - 0.5) * 0.12 * q); ball(bx, by, near - 0.5, (2.6 - 1.7 * q) * clamp((stage - 2.4) * 2) * clamp((4.4 - stage) * 2), true); }
    });
    // drops torn off the lip
    if (stage > 1.7 && stage < 4.2) for (let i = 0; i < 20; i++) {
      const z = (hash(i + 100) * 2 - 1) * 0.86, it = slice(clip, z, 3), q = clip.loop ? life(i + 40, 1) : life(i + 40, 1.6), [x0, y0] = shape(clip, Math.min(stage, 3.4), z, 0.5);
      const x = x0 - 0.1 + (0.35 - 0.75 * hash(i + 7)) * q, y = y0 + (0.55 + 0.5 * hash(i + 21)) * q - 0.85 * q * q, [px, py, deep] = place(x, Math.max(0, y), z * clip.width + (hash(i + 3) - 0.5) * 0.25 * q); ball(px, py, deep - 0.4, (1.7 - 1.1 * q) * clamp((stage - 1.7) * 2), true);
    }
    // the blow: foam and drops thrown up along the whole front
    if (clip.burst != null && t >= clip.burst) {
      const q = (t - clip.burst) / (1 - clip.burst);
      for (let i = 0; i < 30; i++) { const z = (hash(i + 200) * 2 - 1) * 0.9, a = hash(i + 210), up = 1.1 + 1.5 * hash(i + 220), s = q * 1.25, x = 0.98 + (a * 1.0 - 0.32) * Math.min(1, s * 1.5), y = up * s * 1.5 - 2.6 * s * s, [px, py, deep] = place(x, Math.max(0.02, y), z * clip.width * (1 + 0.3 * s)); if (y < -0.12) continue; ball(px, py, deep - 0.2, (2.6 + 5.6 * hash(i + 230)) * (1 - clamp(s)) * k / 66); }
      for (let i = 0; i < 34; i++) { const z = (hash(i + 300) * 2 - 1) * 0.95, up = 1.7 + 1.9 * hash(i + 320), s = q * 1.25, x = 0.95 + (hash(i + 310) * 1.6 - 0.45) * s, y = up * s - 2.7 * s * s; if (y < 0) continue; const [px, py, deep] = place(x, y, z * clip.width * (1 + 0.6 * s)); ball(px, py, deep - 0.4, 1.9 - 1.0 * s, true); }
    }
    // the dark rim, then colours
    const rgba = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x; let v = lined[o]; if (!v && x && y && x < W - 1 && y < H - 1 && (lined[o - 1] || lined[o + 1] || lined[o - W] || lined[o + W])) v = 1; if (v) { rgba.set(TONES[v], o * 4); rgba[o * 4 + 3] = 255; } }
    return {w: W, h: H, ox: OX, oy: OY, rgba};
  }
  return {frame};
}
