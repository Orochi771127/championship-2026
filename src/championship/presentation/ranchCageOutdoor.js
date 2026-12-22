// What the outdoor cages add to the ranch (Owner 2026-12-22, all cages remade): butterflies, falling petals, doors and
// flags that move by themselves, running water, and hedges that make way where two cages are joined.
//
// Drawing only, driven by ranchThreeScene.js and ranchCageAmbient.js: no ticker, no timer, no random number.
import * as THREE from '../../../node_modules/three/build/three.module.js';
import { RANCH_BARE_GROUND, RANCH_LAVA_GROUND } from './ranchGroundContact.js';

const TURN = Math.PI * 2, ease = k => k * k * (3 - 2 * k), clamp = k => Math.min(1, Math.max(0, k));
const noise = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

const VALUE = {};
export const RANCH_OUTDOOR_MOTIONS = Object.freeze({
  // A butterfly: loops round the flower it was put on, wings beating; now and then it sits still.
  flutter(part, t, out, power, kick) {
    const w = t * .55 + part.order * 2.1, r = part.extras?.reach ?? .55, sit = ease(clamp(Math.sin(w * .43 + part.order) * 3 - 2)), go = 1 - sit;
    out.x = r * Math.sin(w) * go; out.z = r * .7 * Math.sin(w * 2 + .6) * go; out.y = (.10 * Math.sin(w * 3.1) + .06 * Math.sin(t * 5.3)) * go - .12 * sit * (1 - kick) + .45 * ease(Math.sin(kick * Math.PI));
    out.ay = 1; out.angle = .7 * Math.sin(w * 1.3); out.sx = 1 - (.72 * (.5 + .5 * Math.sin(t * (sit > .5 ? 3 : 21) + part.order)));
  },
  // Loose petals and leaves: they come down on a slant, turn, are gone on the ground and start again.
  drift(part, t, out) {
    const k = (t / 6.5 + part.order * .29) % 1, fade = Math.min(1, k * 7, (1 - k) * 6);
    out.x = .75 * k + .10 * Math.sin(k * 11) - .3; out.y = .42 * (1 - k) - .06; out.z = .16 * Math.sin(k * 7 + part.order); out.ay = 1; out.angle = k * 2.6 + part.order; out.scale = Math.max(.001, ease(fade));
  },
  // A door: moves a little in the draught; when somebody looks at the house it swings by `open`, stays open a while and falls
  // shut. Two leaves with one `clock` go together.
  door(part, t, out, power, kick, mine) {
    const e = part.extras ?? {}, clocks = (part.node.parent.userData.clocks ??= {}), clock = clocks[e.clock ?? e.propId] ??= { from: -1e9 }; if (kick > .9 && mine && t - clock.from > 4.5) clock.from = t;
    const u = clamp((t - clock.from) / 4.5); out.ay = 1; out.angle = .025 * Math.sin(t * .8 + part.order) + (e.open ?? .6) * ease(clamp(u * 6)) * ease(clamp((1 - u) * 5));
  },
  // A tumbleweed: blown over the ground and back, rolling as far as it goes. `reach`: how far, `radius`: its own.
  roll(part, t, out, power, kick) { const w = t * .23 + part.order, x = (part.extras?.reach ?? 2) * ease(.5 + .5 * Math.sin(w)), r = part.extras?.radius ?? .16; out.x = -x; out.y = .05 * Math.abs(Math.sin(x * 4)) + .32 * Math.abs(Math.sin(kick * TURN)) * kick; out.az = 1; out.angle = x / r; },
  // A cart on rails: waits, runs `reach` along its own x (or `along`), waits, comes back; at once when somebody pushes it.
  shuttle(part, t, out, power, kick) { const k = (t / 14 + part.order * .3) % 1, go = ease(clamp((k - .30) / .18)) - ease(clamp((k - .78) / .18)); out[part.extras?.along ?? 'x'] = (part.extras?.reach ?? .7) * Math.max(go, ease(Math.sin(kick * Math.PI))); },
  // A crow: looks about, hops twice, flutters up when somebody comes near.
  hop(part, t, out, power, kick) { const k = t % 5.2, j = k > 3.4 && k < 4.4 ? Math.abs(Math.sin((k - 3.4) * TURN)) : 0; out.ay = 1; out.angle = .5 * Math.sin(Math.floor(t / 1.7) * 2.4); out.y = .09 * j + .5 * ease(Math.sin(kick * Math.PI)); out.sz = 1 + .3 * Math.abs(Math.sin(kick * 40)) * (kick > 0 ? 1 : 0); },
  // Sparks over the lava: a handful rises, sways, burns out and starts again.
  ember(part, t, out) { const k = (t / (2.3 + .4 * (part.order % 3)) + noise(part.order + 3)) % 1; out.y = .75 * k * (1.4 - .4 * k) - .15; out.x = .10 * Math.sin(k * 6 + part.order); out.ay = 1; out.angle = k * 1.5; out.scale = Math.max(.001, Math.min(1, k * 6, (1 - k) * 2.2)); },
  // A will-o'-the-wisp: wanders, never the same height twice.
  wander(part, t, out) { const w = t * .42 + part.order * 2; out.x = .5 * Math.sin(w) + .12 * Math.sin(w * 3.3); out.z = .4 * Math.sin(w * 1.3 + 1); out.y = .12 * Math.sin(w * 2.1); out.ay = 1; out.angle = .5 * Math.sin(t * 2); out.scale = 1 + .08 * Math.sin(t * 9) + .05 * Math.sin(t * 14.3); },
  // A bubble in the lava: swells, bursts, is away for a while; for somebody who looks it swells once more. The model shows it full.
  bubble(part, t, out, power, kick) { if (kick > 0) { const u = 1 - kick; out.show = u < .8; out.scale = 1 + .35 * ease(clamp(u / .7)); out.sy = u > .7 ? Math.max(.05, 1 - (u - .7) * 10) : 1; return; } const k = (t / (2.6 + .5 * (part.order % 4)) + noise(part.order)) % 1; out.show = k < .62; const g = clamp(k / .56); out.scale = Math.max(.02, ease(g)) * (k > .56 ? 1 + (k - .56) * 5 : 1); out.sy = k > .56 ? Math.max(.05, 1 - (k - .56) * 16) : 1; },
  // Clouds: hardly moving, never still.
  cloud(part, t, out) { const w = t * .16 + part.order * 1.9; out.x = .22 * Math.sin(w); out.y = .03 * Math.sin(w * 1.7); out.scale = 1 + .03 * Math.sin(w * 1.2 + 1); },
  // Hanging things, ropes, strings of flags, parasols: a small swing about `axis`.
  breeze(part, t, out) { const w = t * (part.extras?.pace ?? 1.6) + part.order * 1.1; out[{ x: 'ax', y: 'ay', z: 'az' }[part.axis] ?? 'az'] = 1; out.angle = (part.extras?.amp ?? .06) * (Math.sin(w) + .35 * Math.sin(w * 2.3)); },
  // A drive, a flight, a lid: runs through `keys` (thousandths, one column for each of `channels`) in `seconds`. Parts with one
  // `clock` start together. `loop` never stops, `every` starts by itself after so many seconds, anything else only for the
  // partner that uses this very part (`mine`). `hidden`: away while it rests. It runs on after the 1.25 seconds of a kick.
  play(part, t, out, power, kick, mine) {
    const e = part.extras, names = part.names ??= e.channels.split(' '), n = names.length, steps = e.keys.length / n - 1, clocks = (part.node.parent.userData.clocks ??= {}), clock = clocks[e.clock] ??= { from: -1e9, turn: Math.floor(t / (e.every || 1e9)) };
    let u = (t / e.seconds + part.order * .37) % 1;
    if (!e.loop) {
      const rest = t - clock.from > e.seconds;
      if (rest && kick > .9 && mine) clock.from = t;
      else if (e.every && Math.floor(t / e.every) !== clock.turn) { clock.turn = Math.floor(t / e.every); if (rest) clock.from = t; }
      u = (t - clock.from) / e.seconds; if (!(u >= 0 && u < 1)) { out.show = !e.hidden; return; }
    }
    const at = u * steps, i = Math.floor(at), f = at - i, row = k => (e.loop ? (k + steps) % steps : Math.min(steps, Math.max(0, k))) * n, v = VALUE; Object.assign(v, { x: 0, y: 0, z: 0, a: 0, b: 0, c: 0, w: 1000, i: 1000, j: 1000, k: 1000 });
    const r0 = row(i - 1), r1 = row(i), r2 = i + 1 >= steps && e.loop ? steps * n : row(i + 1), r3 = row(i + 2); let flip = 1;
    if (e.loop && names.includes('w') && i + 1 >= steps) { let d = 0; names.forEach((c, q) => { if ('abcw'.includes(c)) d += e.keys[r2 + q] * e.keys[r3 + q]; }); flip = d < 0 ? -1 : 1; }
    names.forEach((c, q) => { const s = 'abcw'.includes(c), A = e.keys[r0 + q], B = e.keys[r1 + q], C = e.keys[r2 + q], D = e.keys[r3 + q] * (s ? flip : 1); v[c] = s ? B + (C - B) * f : .5 * (2 * B + (C - A) * f + (2 * A - 5 * B + 4 * C - D) * f * f + (3 * B - A - 3 * C + D) * f * f * f); });
    out.x = v.x / 1000; out.y = v.y / 1000; out.z = v.z / 1000; out.sx = v.i / 1000; out.sy = v.j / 1000; out.sz = v.k / 1000;
    const l = Math.hypot(v.a, v.b, v.c), sign = v.w < 0 ? -1 : 1; if (l > 1e-3) { out.ax = v.a / l * sign; out.ay = v.b / l * sign; out.az = v.c / l * sign; out.angle = 2 * Math.atan2(l, Math.abs(v.w)); }
    if (e.hidden && Math.max(out.sx, out.sy, out.sz) < .02) out.show = false;
  }
});

// Places a partner uses that have no moving part of their own: middle on the map (native pixels), height, width and height of
// what a finger can hit, the colour of what flies up. `toss`: it is thrown and falls (water, straw, sand); else it drifts up.
const DEPTH = 16 * Math.sin(52 * Math.PI / 180);
const place = (x, y, z, w, h, color, toss = false) => { const a = x / 16, b = y / DEPTH; return Object.freeze({ x: (a + b) * Math.SQRT1_2, y: z, z: (b - a) * Math.SQRT1_2, w, h, color: Object.freeze(color), toss }); };
const WATER = [.62, .88, 1], STRAW = [.95, .80, .40], SAND = [.90, .77, .53], PETAL = [1, .72, .84], CHALK = [.96, .93, .84], LEAF = [.62, .86, .38], STONE = [.86, .88, .90], SNOW = [.94, .97, 1], EMBER = [1, .66, .24], WISP = [.55, .82, 1];
/** A flower bed: `bare` (half width and depth in native pixels) is soil under flowers, no grass comes up round the feet there. */
const bed = (x, y, rx, ry) => Object.freeze({ ...place(x, y, .15, rx / 14, .5, PETAL), bare: Object.freeze([rx, ry]) });
export const RANCH_OUTDOOR_PLACES = Object.freeze({
  // The waiting room's cushions lie still on its floor: a finger on one calls a partner to it.
  field_cm28_01: Object.freeze({ 'cushion-0': place(44, 50, .05, .9, .3, STRAW), 'cushion-1': place(156, 48, .05, .9, .3, STRAW), 'cushion-2': place(76, 150, .05, .9, .3, STRAW), 'cushion-3': place(216, 148, .05, .9, .3, STRAW) }),
  field_cm01_01: Object.freeze({ hopscotch: place(26, 57, .1, 1.2, .3, CHALK, true), pipes: place(58, 80, .5, 1.3, .9, STONE), shade: place(42, 27, .3, .9, .6, LEAF) }),
  field_cm07_01: Object.freeze({ 'lava-bath': place(108, 88, .05, 1.2, .3, EMBER, true), 'lava-spring': place(100, 44, .3, 1, .9, EMBER, true) }),
  field_cm08_01: Object.freeze({ nest: place(79, 150, .1, 1.6, .4, STRAW, true), 'white-stone': place(103, 160, .2, .9, .4, STONE) }),
  field_cm09_01: Object.freeze({ towel: place(118, 183.5, .1, .8, .3, SAND), surf: place(144, 142, .1, 1.6, .5, WATER, true), castle: place(169, 182, .3, .7, .6, SAND, true), boards: place(52, 154, .5, .7, 1, WATER), 'palm-shade': place(70, 121, .8, .7, 1.4, LEAF), lighthouse: place(242, 28, .9, .8, 1.8, STRAW) }),
  field_cm10_01: Object.freeze({ bridge: place(148, 148, .1, 3.4, .4, STRAW), hut: place(266, 57, .5, .9, .8, STRAW), ledge: place(48, 58, .1, 1.4, .4, LEAF), view: place(146, 182, .1, 1.4, .5, SNOW) }),
  field_cm11_01: Object.freeze({ 'owl-oak': place(50, 124, .5, .8, .8, STRAW), log: place(120, 176, .25, 1.4, .4, LEAF), mushrooms: place(11, 158, .2, .6, .5, PETAL), 'fir-path': place(214, 34, .6, .9, 1.2, LEAF) }),
  field_cm12_01: Object.freeze({ 'puddle-0': place(101, 58, .05, 1.12, .3, WATER, true), 'puddle-1': place(186, 156, .05, 0.9, .3, WATER, true), 'puddle-2': place(60, 34, .05, 0.76, .3, WATER, true), vines: place(180, 66, .9, .6, 1.5, LEAF) }),
  field_cm13_01: Object.freeze({ 'statue-l': place(59, 129.5, .9, .8, 1.6, STRAW), 'statue-r': place(133, 129.5, .9, .8, 1.6, STRAW), altar: place(96, 48.5, .8, 1.2, 1.4, STRAW), steps: place(96, 108, .1, 1.6, .4, STRAW) }),
  field_cm14_01: Object.freeze({ graves: place(35, 40, .4, 1, .8, STONE), 'wisp-0': place(27, 90.5, .62, .4, .5, WISP), 'wisp-2': place(107, 19, .6, .4, .5, WISP) }),
  field_cm24_01: Object.freeze({ statue: place(48, 46, 1, 1.2, 1.4, STRAW) }),
  field_royal_ranch_01: Object.freeze({ bed: place(46, 36, .5, 1.6, .9, STRAW), lion: place(77.5, 80, .6, .8, .9, STRAW) }),
  field_stellar_zoo_01: Object.freeze({ pad: place(178, 176.5, .3, 1.1, .9, [.78, .6, 1]), galaxy: place(91.5, 146, .05, 2.4, .3, [.78, .6, 1]) }),
  field_cm18_01: Object.freeze({ bench: place(96, 17, .4, 1, .7, PETAL), 'bed-0': bed(96, 51.5, 29, 23), 'bed-1': bed(48, 141, 30.5, 23.5), barrow: place(134.5, 64, .4, .7, .6, PETAL) }),
  field_cm20_01: Object.freeze({ arch: place(148, 14, .8, 1.2, 1.3, SAND), bones: place(231, 144, .3, .7, .6, STONE) }),
  field_cm21_01: Object.freeze({ lake: place(210, 62, .05, 1, .3, SNOW, true), snow: place(84, 132, .05, 1.4, .3, SNOW, true), snowman: place(184, 131, .4, .5, .8, SNOW, true), igloo: place(230, 83.6, .3, .7, .7, STRAW) }),
  field_cm25_01: Object.freeze({ pond: place(66.5, 60.5, .05, 1.8, .4, WATER, true), falls: place(138.5, 32, .7, .9, 1.5, WATER, true), feed: place(182, 41, .4, .6, .8, STRAW), 'straw-0': place(44, 37, .1, 1.2, .3, STRAW, true), 'straw-1': place(152, 73, .1, 1.2, .3, STRAW, true) }),
  field_cm26_01: Object.freeze({ trough: place(123, 53, .4, 1.6, .5, WATER, true), sunflowers: place(56, 57, .8, .7, 1.4, STRAW), 'straw-0': place(132, 80, .1, 1.3, .3, STRAW, true), 'straw-1': place(60, 119, .1, 1.3, .3, STRAW, true),
    'straw-2': place(116, 150, .1, 1.3, .3, STRAW, true), 'bath-0': place(84, 98, .05, 1.4, .3, SAND, true), 'bath-1': place(40, 139, .05, 1.4, .3, SAND, true), 'bath-2': place(150, 117, .05, 1.4, .3, SAND, true) }),
  field_cm35_01: Object.freeze({ 'lava-bath': place(72, 52, .05, 1.1, .3, EMBER, true), vent: place(42, 10.2, .4, .9, .8, STONE) }),
  field_cm37_01: Object.freeze({ stones: place(56, 72, .05, 1.7, .3, STONE), clouds: place(18, 32, .3, 1.2, .6, SNOW), signpost: place(23, 87.5, .5, .6, .9, STRAW) }),
  field_cm39_01: Object.freeze({ lagoon: place(40, 66, .1, 1.8, .5, WATER, true), chest: place(91.6, 45.5, .3, .7, .6, STRAW), 'palm-shade': place(89.5, 82, .8, .7, 1.4, LEAF) }),
  field_cm40_01: Object.freeze({ puddle: place(34, 62, .05, .9, .3, WATER, true), 'crystal-blue': place(13.5, 86.5, .4, .8, .8, WATER), 'crystal-purple': place(91.8, 72, .4, .7, .8, [.78, .6, 1]) }),
  field_cm32_01: Object.freeze({ birdhouse: place(48, 8.5, 1.1, .5, .6, WATER), bed: bed(48, 44, 26, 20.5) })
});

/** Running water: one picture with every step of its loop; two steps are laid over each other, so that it flows without a jerk. */
export function dressRanchWater(object) {
  const time = { value: 0 }, made = [], seen = new Map();
  object.traverse(o => {
    if (o.userData?.cageProp !== 'flip' || !o.isMesh) return;
    const [cols, count, fps, sx, sy] = o.userData.flip, key = o.userData.flip.join();
    if (!seen.has(key)) {
      const m = o.material.clone(); m.transparent = true; m.alphaTest = 0; m.depthWrite = false; m.side = THREE.DoubleSide; m.roughness = .35;
      m.onBeforeCompile = shader => {
        shader.uniforms.uFlow = time;
        shader.fragmentShader = `uniform float uFlow;\nvec4 flowStep(float n){return texture2D(map,vMapUv+vec2(mod(n,${cols.toFixed(1)})*${sx},-floor(n/${cols.toFixed(1)})*${sy}));}\n` + shader.fragmentShader.replace('#include <common>', '#include <common>').replace('#include <map_fragment>',
          `float at=mod(uFlow*${fps.toFixed(3)},${count.toFixed(1)}),n0=floor(at);vec4 flow=mix(flowStep(n0),flowStep(mod(n0+1.0,${count.toFixed(1)})),fract(at));diffuseColor*=flow;`);
        // The two functions need the sampler that <map_pars_fragment> declares.
        const [head, rest] = [shader.fragmentShader.match(/^uniform float uFlow;\nvec4 flowStep.*\n/)[0], shader.fragmentShader.replace(/^uniform float uFlow;\nvec4 flowStep.*\n/, '')];
        shader.fragmentShader = rest.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${head}`);
      };
      m.customProgramCacheKey = () => 'ranch-flow-' + key; seen.set(key, m); made.push(m);
    }
    o.material = seen.get(key); o.castShadow = false; o.renderOrder = 2;
  });
  // Clouds keep their soft edge and need no light of the sun.
  let soft = null; object.traverse(o => { if (o.userData?.cageProp !== 'cloud' || !o.isMesh) return; soft ??= new THREE.MeshBasicMaterial({ map: o.material.map, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); o.material = soft; o.castShadow = o.receiveShadow = false; });
  // Smoke that runs on a clock is drawn like the clouds.
  object.traverse(o => { if (!o.userData?.soft || !o.isMesh) return; soft ??= new THREE.MeshBasicMaterial({ map: o.material.map, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); o.material = soft; o.castShadow = o.receiveShadow = false; });
  if (soft) made.push(soft);
  // Glass: UV x is how much of it one sees (baked for the fixed camera of the ranch). A small ramp as its picture, so that it also works on the merged moving mesh.
  let ramp = null; const panes = new Map();
  object.traverse(o => {
    if (!Array.isArray(o.userData?.glass) || !o.isMesh) return; const key = o.userData.glass.join();
    if (!ramp) { const d = new Uint8Array(256 * 4).fill(255); for (let i = 0; i < 256; i++) d[i * 4 + 3] = i; ramp = new THREE.DataTexture(d, 256, 1); ramp.magFilter = ramp.minFilter = THREE.LinearFilter; ramp.needsUpdate = true; made.push(ramp); }
    if (!panes.has(key)) { const m = new THREE.MeshBasicMaterial({ map: ramp, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false }); m.color.setRGB(...o.userData.glass); panes.set(key, m); made.push(m); }
    o.material = panes.get(key); o.castShadow = o.receiveShadow = false; o.renderOrder = 4;
  });
  // A round picture that turns under the glass; water that leaps in an arc.
  object.traverse(o => {
    const turn = o.userData?.cageProp === 'turn', jet = Array.isArray(o.userData?.jet); if (!(turn || jet) || !o.isMesh) return; const m = turn ? o.material.clone() : new THREE.MeshBasicMaterial({ color: 0xd6f6ff, transparent: true, depthWrite: false, toneMapped: false, map: null });
    if (turn) m.onBeforeCompile = shader => { shader.uniforms.uFlow = time; shader.fragmentShader = 'uniform float uFlow;\n' + shader.fragmentShader.replaceAll(/#include <(map|emissivemap)_fragment>/g, (_, k) => THREE.ShaderChunk[k + '_fragment'].replaceAll(/v(Map|EmissiveMap)Uv/g, '(rotated)')).replace('void main() {', `void main() {\n  float tq=uFlow*${(o.userData.rate * TURN).toFixed(4)};vec2 rotated=mat2(cos(tq),sin(tq),-sin(tq),cos(tq))*(vMapUv-.5)+.5;`); };
    else { const [wait, period] = o.userData.jet; m.defines = { USE_UV: '' }; m.onBeforeCompile = shader => { shader.uniforms.uFlow = time; shader.fragmentShader = 'uniform float uFlow;\n' + shader.fragmentShader.replace('#include <map_fragment>', `float head=fract((uFlow-${wait.toFixed(3)})/${period.toFixed(3)})*${period.toFixed(3)}*1.55;float body=smoothstep(head-.62,head-.40,vUv.x)*(1.-smoothstep(head-.05,head,vUv.x));if(body<.02)discard;diffuseColor.a*=.86*body;`); }; }
    m.customProgramCacheKey = () => 'ranch-' + (turn ? 'turn' + o.userData.rate : 'jet' + o.userData.jet.join()); o.material = m; o.castShadow = o.receiveShadow = false; if (jet) o.renderOrder = 3; made.push(m);
  });
  return { set(seconds) { time.value = seconds; }, dispose() { for (const m of made) m.dispose(); } };
}

/**
 * What runs over the outer edge of a cage and falls (ranchPlinth.js), told by the colour of the floor picture. `sea`: it is
 * painted into that picture, moves in the shader (dressRanchSea) and wets the feet. `from`: only below this line of the map
 * (native pixels); the frozen lake of the ice field is as blue as its sea and lies above it.
 */
export const RANCH_OUTDOOR_FALLS = Object.freeze({
  field_cm09_01: Object.freeze({ kind: 'water', sea: true, from: 0 }), field_cm39_01: Object.freeze({ kind: 'water', sea: true, from: 0 }), field_cm21_01: Object.freeze({ kind: 'icewater', sea: true, from: 138 }),
  field_cm20_01: Object.freeze({ kind: 'sand', sea: false, from: 0 }), field_cm07_01: Object.freeze({ kind: 'lava', sea: false, from: 0 }), field_cm35_01: Object.freeze({ kind: 'lava', sea: false, from: 0 })
});
/** Water by its colour, bytes 0..255: clearly more blue than red, and not as light as snow. Sand, grass, foam and rock are not. */
export const isRanchSeaColour = (r, g, b) => b - r > 34 && r < 178;
const FALLS = Object.freeze({ water: isRanchSeaColour, icewater: isRanchSeaColour, lava: (r, g, b) => r > 165 && r - b > 85 && g < r * .82, sand: (r, g, b) => r > 150 && r - b > 34 && g > b });

/** A painted sea that moves: the picture bends with the swell, lines of light run over it, foam washes up the beach and back. `simple` (weak devices): the swell alone, two looks at the picture instead of four. */
export function dressRanchSea(object, { from = 0, simple = false } = {}) {
  const time = { value: 0 }, line = { value: from ? from / DEPTH * Math.SQRT2 : -1e4 }, floor = ranchFloorMesh(object), uv = floor && ranchFloorPlacement(floor.geometry); if (!uv) return { set() {}, dispose() {} };
  const m = floor.material = floor.material.clone(), turn = { value: new THREE.Matrix3().set(uv[0], uv[1], 0, uv[3], uv[4], 0, 0, 0, 1) };
  m.onBeforeCompile = shader => {
    shader.uniforms.uSeaTime = time; shader.uniforms.uSeaUv = turn; shader.uniforms.uSeaFrom = line;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea = vec3( ( modelMatrix * vec4( position, 1.0 ) ).xz, position.x + position.z );');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSea;\nuniform float uSeaTime;\nuniform float uSeaFrom;\nuniform mat3 uSeaUv;').replace('#include <map_fragment>', simple ? `
      vec4 seaNear = texture2D( map, vMapUv, 2.0 ); vec2 sw = vSea.xy;
      float sea = step( uSeaFrom, vSea.z ) * smoothstep( 0.05, 0.22, seaNear.b - seaNear.r ) * ( 1.0 - smoothstep( 0.36, 0.56, seaNear.r ) );
      vec2 swell = vec2( sin( sw.y * 2.1 + uSeaTime * 1.1 ), sin( sw.x * 1.9 - uSeaTime * 0.9 ) ) * 1.4;
      diffuseColor *= texture2D( map, vMapUv + ( uSeaUv * vec3( swell * 0.055 * sea, 0.0 ) ).xy );` : `
      vec4 seaTexel = texture2D( map, vMapUv ), seaNear = texture2D( map, vMapUv, 2.0 ), seaWide = texture2D( map, vMapUv, 4.0 );
      float below = step( uSeaFrom, vSea.z ), sea = below * smoothstep( 0.05, 0.22, seaNear.b - seaNear.r ) * ( 1.0 - smoothstep( 0.36, 0.56, seaNear.r ) ), st = uSeaTime; vec2 sw = vSea.xy;
      vec2 swell = vec2( sin( sw.y * 2.1 + st * 1.1 ) + 0.6 * sin( sw.x * 3.3 - sw.y * 1.7 + st * 1.7 ), sin( sw.x * 1.9 - st * 0.9 ) + 0.6 * sin( sw.y * 3.7 + sw.x * 1.3 - st * 1.5 ) );
      seaTexel = mix( seaTexel, texture2D( map, vMapUv + ( uSeaUv * vec3( swell * 0.055 * sea, 0.0 ) ).xy ), sea );
      vec2 sq = sw * 1.35 + 0.55 * vec2( sin( sw.y * 1.7 + st * 0.7 ), cos( sw.x * 1.5 - st * 0.6 ) );
      float net = sin( sq.x + st * 0.5 ) + sin( sq.y * 1.2 - st * 0.4 ) + sin( ( sq.x + sq.y ) * 0.8 + st * 0.3 );
      seaTexel.rgb += sea * vec3( 0.55, 0.95, 1.0 ) * ( 0.16 * ( 1.0 - smoothstep( 0.0, 0.16, abs( net ) ) ) + 0.05 * smoothstep( 1.2, 2.6, net ) );
      float shore = smoothstep( -0.12, 0.42, seaWide.b - seaWide.r ), wash = 0.5 + 0.5 * sin( st * 0.85 + 0.5 * sin( sw.x * 0.9 ) + 0.5 * cos( sw.y * 1.1 ) );
      float foam = ( 1.0 - smoothstep( 0.02, 0.10, abs( shore - 0.28 - 0.50 * wash ) ) ) * ( 1.0 - 0.7 * wash ) * step( 0.02, shore ) * step( shore, 0.98 ) * below * ( 1.0 - smoothstep( 0.40, 0.62, seaWide.r ) );
      seaTexel.rgb = mix( seaTexel.rgb, vec3( 0.90, 0.97, 0.98 ), 0.75 * foam );
      diffuseColor *= seaTexel;`);
  };
  m.customProgramCacheKey = () => simple ? 'ranch-sea-simple' : 'ranch-sea';
  return { set(seconds) { time.value = seconds; }, dispose() { m.dispose(); } };
}

/** Where it reaches the outer edge: [x0, z0, x1, z1] pieces in the cage's own coordinates. */
export function ranchFallEdges(object, grid, sample, { kind = 'water', from = 0 } = {}, parts = 4) {
  let rows = null; object.traverse(o => { if (Array.isArray(o.userData?.cageEdges)) rows = o.userData.cageEdges; }); if (!rows || !grid) return [];
  const out = [], n = rows.length / 4; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += rows[i * 4] / n; cz += rows[i * 4 + 1] / n; }
  for (let i = 0; i < n; i++) {
    const [x0, z0, x1, z1] = rows.slice(i * 4, i * 4 + 4), l = Math.hypot(x1 - x0, z1 - z0), nx = (z1 - z0) / l, nz = -(x1 - x0) / l; let run = null;
    for (let k = 0; k < parts; k++) {
      const a = k / parts, b = (k + 1) / parts, mx = x0 + (x1 - x0) * (a + b) / 2, mz = z0 + (z1 - z0) * (a + b) / 2;
      // One of the two sides of an edge lies in the cage; the other is off the picture or its plain grey. Lava counts with its dark crusts.
      const wet = Boolean([.45, -.45].some(d => { const s = sample(grid, mx + nx * d, mz + nz * d); return s && (FALLS[kind](s[0], s[1], s[2]) || (kind === 'lava' && s[3] === RANCH_LAVA_GROUND)); }) && (!from || mx + mz >= from / DEPTH * Math.SQRT2));
      if (wet) { if (run) { run[2] = x0 + (x1 - x0) * b; run[3] = z0 + (z1 - z0) * b; } else out.push(run = [x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b]); } else run = null;
    }
  }
  return out;
}

function blurCells(from, n, r, keep = null) { const to = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, k = 0; for (let b = Math.max(0, y - r); b <= Math.min(n - 1, y + r); b++) for (let a = Math.max(0, x - r); a <= Math.min(n - 1, x + r); a++) if (!keep || keep[b * n + a]) { s += from[b * n + a]; k++; } to[y * n + x] = k ? s / k : 0; } return to; }
/** 1 where the coarse picture shows lava; the dark crusts between the glowing veins belong to it too. */
function lavaCells(data, n) { const hot = new Float32Array(n * n); for (let i = 0; i < hot.length; i++) hot[i] = FALLS.lava(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) ? 1 : 0; return blurCells(hot, n, 2).map(k => k > .3 ? 1 : 0); }

/**
 * Which way painted lava runs: over the coarse ground picture, every piece of lava looks for the shortest way through lava to
 * where it falls off the land. Bytes per cell: to the right, down the map (128 is still), how much lava, 255.
 */
export function ranchLavaFlow(grid, edges) {
  const { uv, size: n, data } = grid, cells = n * n, du = (uv[0] - uv[1]) * Math.SQRT1_2, dv = (uv[3] + uv[4]) * Math.SQRT1_2, w = 1 / (n * Math.abs(du)), h = 1 / (n * Math.abs(dv)), out = new Uint8Array(cells * 4).fill(128);
  const blur = (from, r, keep) => blurCells(from, n, r, keep), lava = lavaCells(data, n), far = new Float32Array(cells).fill(Infinity);
  for (const [x0, z0, x1, z1] of edges) for (let k = 0; k <= 24; k++) {
    const x = x0 + (x1 - x0) * k / 24, z = z0 + (z1 - z0) * k / 24, cx = Math.floor((uv[0] * x + uv[1] * z + uv[2]) * n), cy = Math.floor((uv[3] * x + uv[4] * z + uv[5]) * n);
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const i = (cy + b) * n + cx + a; if (cx + a >= 0 && cx + a < n && cy + b >= 0 && cy + b < n && lava[i]) far[i] = 0; }
  }
  const near = [[1, 0, w], [0, 1, h], [1, 1, Math.hypot(w, h)], [-1, 1, Math.hypot(w, h)]];
  for (let pass = 0, moved = true; moved && pass < 40; pass++) {
    moved = false;
    for (const back of [false, true]) for (let k = 0; k < cells; k++) {
      const i = back ? cells - 1 - k : k, x = i % n, y = (i - x) / n; if (!lava[i]) continue;
      for (const [a, b, d] of near) for (const s of [1, -1]) { const p = x + a * s, q = y + b * s, j = q * n + p; if (p >= 0 && p < n && q >= 0 && q < n && far[j] + d < far[i] - 1e-6) { far[i] = far[j] + d; moved = true; } }
    }
  }
  let right = new Float32Array(cells), down = new Float32Array(cells);
  for (let i = 0; i < cells; i++) { if (!Number.isFinite(far[i])) continue; const x = i % n, y = (i - x) / n;
    for (const [a, b, d] of near) for (const s of [1, -1]) { const p = x + a * s, q = y + b * s, j = q * n + p; if (p >= 0 && p < n && q >= 0 && q < n && Number.isFinite(far[j])) { const fall = (far[i] - far[j]) / d / d; right[i] += a * s * w * fall; down[i] += b * s * h * fall; } } }
  right = blur(right, 2, lava); down = blur(down, 2, lava); const soft = blur(lava, 1);
  for (let i = 0; i < cells; i++) { const l = Math.hypot(right[i], down[i]) || 1, k = l > 1e-3 ? 1 : 0; out[i * 4] = 128 + Math.round(right[i] / l * k * 127); out[i * 4 + 1] = 128 + Math.round(down[i] / l * k * 127); out[i * 4 + 2] = Math.round(soft[i] * 255); out[i * 4 + 3] = 255; }
  return { data: out, size: n, scale: [du, dv] };
}

/** Painted lava that runs: the crusts drift down its course (ranchLavaFlow), the veins glow and breathe, by night as well. `simple` (weak devices): one look at the picture less, it runs all the same. */
export function dressRanchLava(object, grid, edges, { simple = false } = {}) {
  const floor = ranchFloorMesh(object); if (!floor || !grid) return { set() {}, dispose() {} };
  const flow = ranchLavaFlow(grid, edges), way = new THREE.DataTexture(flow.data, flow.size, flow.size), time = { value: 0 }, m = floor.material = floor.material.clone(); way.magFilter = way.minFilter = THREE.LinearFilter; way.needsUpdate = true;
  m.onBeforeCompile = shader => {
    shader.uniforms.uLavaTime = time; shader.uniforms.uLavaWay = { value: way }; shader.uniforms.uLavaScale = { value: new THREE.Vector2(...flow.scale) };
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLavaTime;\nuniform sampler2D uLavaWay;\nuniform vec2 uLavaScale;').replace('#include <map_fragment>', `
      vec3 lavaWay = texture2D( uLavaWay, vMapUv ).xyz; float lavaOn = smoothstep( 0.35, 0.80, lavaWay.z ), lavaStep = fract( uLavaTime * 0.26 ), lavaNext = fract( lavaStep + 0.5 );
      vec2 lavaRun = ( lavaWay.xy * 2.0 - 1.004 ) * uLavaScale * lavaOn; vec4 lavaTexel =
        mix( texture2D( map, vMapUv - lavaRun * ( lavaStep - 0.5 ) * 0.95 ), texture2D( map, vMapUv - lavaRun * ( lavaNext - 0.5 ) * 0.95 ), abs( 1.0 - 2.0 * lavaStep ) );
      ${simple ? '' : 'lavaTexel = mix( texture2D( map, vMapUv ), lavaTexel, lavaOn );'}
      float lavaHeat = lavaOn * smoothstep( 0.22, 0.75, lavaTexel.r - lavaTexel.b ) * ( 0.86 + 0.14 * sin( uLavaTime * 1.7 + ( vMapUv.x + vMapUv.y ) * 34.0 ) );
      diffuseColor *= lavaTexel;`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lavaTexel.rgb * lavaHeat * 0.42;');
  };
  m.customProgramCacheKey = () => simple ? 'ranch-lava-simple' : 'ranch-lava';
  return { set(seconds) { time.value = seconds; }, dispose() { m.dispose(); way.dispose(); } };
}

/** localEdges: [{a:{x,z},b:{x,z}}] of the joined edges in the cage's own coordinates (ranchThreeScene.js has them as `localEdges`). */
export function openRanchCageEdges(object, localEdges, near = .05) {
  let rows = null; object.traverse(o => { if (Array.isArray(o.userData?.cageEdges)) rows = o.userData.cageEdges; });
  if (!rows || !localEdges.length) return 0;
  object.userData.joinedEdges = localEdges;
  const on = (x, z, { a, b }) => { const l2 = (b.x - a.x) ** 2 + (b.z - a.z) ** 2, t = clamp(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / l2); return Math.hypot(x - a.x - t * (b.x - a.x), z - a.z - t * (b.z - a.z)) < near; }, open = new Set();
  for (let i = 0; i * 4 < rows.length; i++) { const [x0, z0, x1, z1] = rows.slice(i * 4, i * 4 + 4); if (localEdges.some(e => on(x0, z0, e) && on(x1, z1, e))) open.add(i + 1); }
  object.traverse(o => {
    if (Number.isInteger(o.userData?.cageEdge) && open.has(o.userData.cageEdge + 1)) o.visible = false;
    const edge = o.isMesh && o.geometry.getAttribute('_edge'), index = edge && o.geometry.index; if (!index) return;
    const kept = []; for (let i = 0; i < index.count; i += 3) if (!open.has(Math.round(edge.getX(index.getX(i))))) kept.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
    if (kept.length < index.count) { const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(o.geometry.attributes)) g.setAttribute(k, v); g.setIndex(kept); o.geometry = g; }   // the attributes stay shared between copies of the cage
  });
  return open.size;
}

/** Is the edge with this middle (the cage's own pixels, RANCH_CAGE_EDGE_THINGS) one of the joined ones? */
export function isRanchEdgeJoined(object, [px, py]) {
  const { x, z } = place(px, py, 0, 0, 0, []);
  return (object.userData.joinedEdges ?? []).some(({ a, b }) => Math.hypot((a.x + b.x) / 2 - x, (a.z + b.z) / 2 - z) < .2);
}

/** The remade outdoor cages carry the list of their outer edges; nothing else does. */
export function isRanchOutdoorModel(object) { let found = false; object.traverse(o => { if (Array.isArray(o.userData?.cageEdges)) found = true; }); return found; }

/** Leaves and grass bend from where they grow (`_wind_weight`: 0 at the root, 1 at the tip); their colour is in the vertices. */
export function swayRanchLeaves(object, time) {
  const done = [];
  object.traverse(o => {
    const m = o.material; if (o.userData?.cageProp !== 'leaves' || !o.isMesh || m.userData.outdoorWind) return;
    m.userData.outdoorWind = true; m.side = THREE.DoubleSide;
    m.onBeforeCompile = shader => {
      shader.uniforms.uWind = time;
      shader.vertexShader = 'uniform float uWind;\nattribute float _wind_weight;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float gust=.65+.35*sin(uWind*.37+position.x*.21-position.z*.17),bend=_wind_weight*.045*gust;
        transformed.x+=sin(uWind*1.5+position.x*.8+position.z*.4)*bend;transformed.z+=cos(uWind*1.1+position.z*.7)*bend*.6;`);
    };
    m.customProgramCacheKey = () => 'ranch-leaves-r1'; m.needsUpdate = true; done.push(m);
  });
  return done.length;
}

/** What the feet stand on, read from the floor's own picture. `uv`: the picture's place on the floor, u = a x + b z + c, v = d x + e z + f. */
/** How far down the map (native pixels) a point of the floor picture lies. */
const floorLine = ([a, b, c, d, e, f], u, v) => { const det = a * e - b * d, x = ((u - c) * e - b * (v - f)) / det, z = (a * (v - f) - (u - c) * d) / det; return (x + z) * Math.SQRT1_2 * DEPTH; };
const ranchFloorMesh = object => { let floor = null; object.traverse(o => { if (!floor && o.isMesh && /-floor$/.test(o.material?.name ?? '')) floor = o; }); return floor; };
export function ranchOutdoorGround(object, size = 96, places = {}, falls = null) {
  const floor = ranchFloorMesh(object);
  const image = floor?.material.map?.image, canvas = image && globalThis.document?.createElement?.('canvas'); if (!canvas) return null;
  const uv = ranchFloorPlacement(floor.geometry); if (!uv) return null;
  canvas.width = canvas.height = size; const ctx = canvas.getContext('2d', { willReadFrequently: true }); if (!ctx) return null;
  try {
    ctx.drawImage(image, 0, 0, size, size); ctx.fillStyle = '#7a5a3a';
    // One native pixel along the map, in the picture: the floor picture lies on the map as it is.
    const du = Math.abs(uv[0] - uv[1]) * Math.SQRT1_2 / 16, dv = Math.abs(uv[3] + uv[4]) * Math.SQRT1_2 / DEPTH;
    for (const { x, z, bare } of Object.values(places)) if (bare) { ctx.beginPath(); ctx.ellipse((uv[0] * x + uv[1] * z + uv[2]) * size, (uv[3] * x + uv[4] * z + uv[5]) * size, bare[0] * du * size, bare[1] * dv * size, 0, 0, Math.PI * 2); ctx.fill(); }
    const data = ctx.getImageData(0, 0, size, size).data;
    // Water is told by alpha 0, as on the older ground maps (sampleCageGround, ranchGroundKind); bare ice, which takes no footprint, by RANCH_BARE_GROUND.
    if (falls?.sea) for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) if (isRanchSeaColour(data[i], data[i + 1], data[i + 2])) data[i + 3] = floorLine(uv, (x + .5) / size, (y + .5) / size) >= (falls.from || -Infinity) ? 0 : RANCH_BARE_GROUND;
    if (falls?.kind === 'lava') lavaCells(data, size).forEach((k, i) => { if (k) data[i * 4 + 3] = RANCH_LAVA_GROUND; });
    return Object.freeze({ uv, size, data });
  } catch { return null; } finally { canvas.width = canvas.height = 0; }
}

/** The six numbers above, from three corners of the flat floor that do not lie on one line. */
export function ranchFloorPlacement(geometry) {
  const p = geometry.attributes.position, t = geometry.attributes.uv; if (!p || !t || p.count < 3) return null;
  const x0 = p.getX(0), z0 = p.getZ(0), u0 = t.getX(0), v0 = t.getY(0);
  for (let i = 1; i < p.count; i++) for (let j = i + 1; j < p.count; j++) {
    const x1 = p.getX(i) - x0, z1 = p.getZ(i) - z0, x2 = p.getX(j) - x0, z2 = p.getZ(j) - z0, det = x1 * z2 - x2 * z1; if (Math.abs(det) < 1) continue;
    const solve = (d1, d2, at) => { const a = (d1 * z2 - d2 * z1) / det, b = (x1 * d2 - x2 * d1) / det; return [a, b, at - a * x0 - b * z0]; };
    return [...solve(t.getX(i) - u0, t.getX(j) - u0, u0), ...solve(t.getY(i) - v0, t.getY(j) - v0, v0)];
  }
  return null;
}
