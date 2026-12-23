// Living furniture of a ranch cage (Owner 2026-12-22, CAGE_PROPS_20261222): bags swing, a wooden dummy whirls, a straw
// rival rocks and a drum rings when a partner's blow lands; treadmill belts and flywheels turn while one is on them;
// the water dispenser bubbles when one drinks, and every lamp lights its floor from dusk to dawn. The models mark
// their parts themselves (scripts/build-cage-batch1-maps.py, build-cage-batch2-maps.py): node extras `cageProp`
// 'bag' | 'spin' | 'sway' | 'drum' | 'lever' | 'button' | 'valve' | 'belt' | 'wheel' | 'glow', `propId` (the furniture's
// name in ranchCagePropUse.js), `cageLights`, `cageWater` and `cageSpots`. Any cage built that way gets the same life, with
// no list here. What moves by itself (gears, fans, gas, the light in the fibres) is ranchCageAmbient.js.
//
// Drawing only, driven by the ranch scene's render(): no ticker, no timer, no gameplay. Everything is made once per
// cage and reused; partners' uses arrive as plain rows from raising/ranchCagePropUse.js.
import * as THREE from '../../../node_modules/three/build/three.module.js';
import { createRanchCageAmbient, isRanchCageMotion } from './ranchCageAmbient.js';
import { createRanchBall, ranchBallFlight, restRanchBall, sendRanchBall, stepRanchBall } from './ranchCageBalls.js';
import { RANCH_OUTDOOR_PLACES, isRanchEdgeJoined } from './ranchCageOutdoor.js';
import { RANCH_CAGE_EDGE_THINGS, RANCH_CAGE_PROPS } from '../raising/ranchCagePropUse.js';
import { getCageDefinitionByModuleId } from '../cage/productCageCatalog.js';

export const RANCH_BAG_SWING = Object.freeze({ omega: 4.3, damping: .12, impulse: 1.2, limit: .245, hold: .055, squash: .09 });
/** The straw rival stands on a springy post: quicker than a hanging bag, and it calms sooner. */
export const RANCH_RIVAL_SWAY = Object.freeze({ omega: 8.2, damping: .13, impulse: 2.5, limit: .3, hold: .05, squash: .06 });
/** A speed bag on its short chain: light, fast, soon at rest. */
export const RANCH_SPEED_BAG = Object.freeze({ omega: 17, damping: .085, impulse: 9, limit: .85, hold: 0, squash: .05 });
const SPIN = Object.freeze({ omega: 3.4, damping: .82, kick: 9, turns: 2 });
const BELT_SPEED = 1.15, WHEEL_SPEED = 7.5, DRIVE_EASE = 3.2;
const GLOW = Object.freeze({ MORNING: .22, DUSK: .62, NIGHT: 1 });
/** How brightly a cage's lamps burn in a day period (0 by day). */
export const ranchCageGlow = period => GLOW[period] ?? 0;

export const createBagSwing = () => ({ angle: 0, speed: 0, hold: 0, pending: 0, squash: 0, twist: 0, twistSpeed: 0 });
/** A blow from the left pushes right (direction 1), and the other way round. */
export function hitBagSwing(swing, direction, tune = RANCH_BAG_SWING) {
  swing.hold = tune.hold; swing.pending = Math.sign(direction) || 1; swing.squash = 1;
}
/** A finger's push: no hold, a third of a blow. */
export function nudgeBagSwing(swing, direction, tune = RANCH_BAG_SWING) { swing.speed += (Math.sign(direction) || 1) * tune.impulse * .34; swing.squash = Math.max(swing.squash, .4); }
/** A damped pendulum in small fixed steps, so a slow frame never throws the bag. */
export function stepBagSwing(swing, seconds, tune = RANCH_BAG_SWING) {
  let left = Math.min(.1, Math.max(0, seconds));
  const { omega, damping, impulse, limit } = tune;
  while (left > 1e-6) {
    const dt = Math.min(1 / 120, left); left -= dt;
    // The bag gives for a moment under the blow before it flies: the weight of the hit.
    if (swing.hold > 0) { swing.hold -= dt; if (swing.hold <= 0 && swing.pending) { swing.speed += impulse * swing.pending; swing.twistSpeed += 1.6 * swing.pending; swing.pending = 0; } continue; }
    swing.speed += (-omega * omega * Math.sin(swing.angle) - 2 * damping * omega * swing.speed) * dt;
    swing.angle += swing.speed * dt;
    if (Math.abs(swing.angle) > limit) { swing.angle = Math.sign(swing.angle) * limit; swing.speed *= -.25; }
    swing.twistSpeed += (-9 * swing.twist - 1.5 * swing.twistSpeed) * dt; swing.twist += swing.twistSpeed * dt;
    swing.squash = Math.max(0, swing.squash - dt * 5.5);
  }
  return swing;
}

/** The wooden dummy: every blow sends it one more turn round, and it always ends facing the way it was built. */
export const createPropSpin = () => ({ angle: 0, speed: 0, goal: 0 });
export function hitPropSpin(spin, direction, share = 1) {
  const way = Math.sign(direction) || 1, turn = Math.PI * 2;
  if (share === 1 && Math.abs(spin.goal + way * turn - spin.angle) <= SPIN.turns * turn) spin.goal += way * turn;
  spin.speed += way * SPIN.kick * share;
}
export function stepPropSpin(spin, seconds) {
  let left = Math.min(.1, Math.max(0, seconds));
  while (left > 1e-6) {
    const dt = Math.min(1 / 120, left); left -= dt;
    spin.speed += (SPIN.omega * SPIN.omega * (spin.goal - spin.angle) - 2 * SPIN.damping * SPIN.omega * spin.speed) * dt;
    spin.angle += spin.speed * dt;
  }
  if (Math.abs(spin.goal - spin.angle) < .003 && Math.abs(spin.speed) < .02) spin.angle = spin.speed = spin.goal = 0;
  return spin;
}

/** A knife switch: it snaps shut under the blow, holds while the current runs, and falls open again. Radians, by seconds since the blow. */
export function ranchLeverAngle(t) {
  if (!(t >= 0) || t > 3.1) return 0;
  const k = t < .09 ? t / .09 : t < 2.5 ? 1 : 1 - (t - 2.5) / .6;
  return -.36 * k * k * (3 - 2 * k);
}
/** Struck again before it has fallen open, the switch closes from where it is: the seconds to start at, so that it never jumps. */
export const ranchLeverAgain = t => !(t >= 0) || t > 3.1 ? 0 : t < .09 ? t : t < 2.5 ? .09 : .09 * (1 - (t - 2.5) / .6);
/** A big round button: down at once, up with a small delay. Metres, by seconds since the push. */
export const ranchButtonDrop = t => !(t >= 0) || t > .5 ? 0 : -.05 * (t < .06 ? t / .06 : t < .22 ? 1 : 1 - (t - .22) / .28);

/** Places without a moving part of their own that a partner can still use (a tank to look into): `cageSpots`, five numbers and a colour under each name. */
export function cagePropSpots(rows) {
  const spots = new Map();
  for (const [id, row] of Object.entries(rows ?? {})) {
    const [x, y, z, w, h, r, g, b] = Array.isArray(row) ? row : [];
    if ([x, y, z, w, h, r, g, b].every(Number.isFinite)) spots.set(id, { id, x, y, z, w, h, color: [r, g, b] });
  }
  return spots;
}

/** The lamps of a cage: nine numbers each (scripts/build-cage-batch1-maps.py). */
export function cagePropLights(flat) {
  const lights = [];
  if (Array.isArray(flat)) for (let i = 0; i + 8 < flat.length; i += 9) {
    const [x, z, radius, strength, height, halo, r, g, b] = flat.slice(i, i + 9);
    if ([x, z, radius, strength, height, halo, r, g, b].every(Number.isFinite)) lights.push({ x, z, radius, strength, height, halo, color: [r, g, b] });
  }
  return lights;
}

function softTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d'), fall = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, 1], [.18, .8], [.42, .4], [.7, .12], [1, 0]]) fall.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = fall; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
// A blow in the partners' own pixel drawing: a 15 x 15 star with a white heart.
function starTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 15;
  const g = canvas.getContext('2d'), dot = (x, y, c) => { g.fillStyle = c; g.fillRect(7 + x, 7 + y, 1, 1); };
  for (let i = 1; i <= 7; i++) for (const [x, y] of [[i, 0], [-i, 0], [0, i], [0, -i]]) dot(x, y, i > 5 ? '#ff9a3c' : '#ffd95a');
  for (let i = 1; i <= 4; i++) for (const [x, y] of [[i, i], [-i, i], [i, -i], [-i, -i]]) dot(x, y, i > 3 ? '#ff9a3c' : '#ffd95a');
  for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) if (Math.abs(x) + Math.abs(y) < 4) dot(x, y, '#ffffff');
  for (const [x, y] of [[3, 1], [3, -1], [-3, 1], [-3, -1], [1, 3], [-1, 3], [1, -3], [-1, -3]]) dot(x, y, '#ffffff');
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false; texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// The drum's sound made visible: one pixel ring that opens from the skin.
function ringTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 33;
  const g = canvas.getContext('2d');
  for (let y = 0; y < 33; y++) for (let x = 0; x < 33; x++) {
    const d = Math.hypot(x - 16, y - 16);
    if (d > 13.4 && d < 16.2) { g.fillStyle = d > 15.2 ? '#ffb347' : '#fff4d0'; g.fillRect(x, y, 1, 1); }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = THREE.NearestFilter; texture.generateMipmaps = false; texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The cage's own floor, as flat triangles [[x, z] x 3]: light falls on it and never on the open air beside it. */
function floorTriangles(object) {
  const out = [], v = [0, 1, 2].map(() => new THREE.Vector3());
  object.updateWorldMatrix(true, true);
  const inverse = object.matrixWorld.clone().invert();
  object.traverse(o => {
    if (!o.isMesh || !o.name.endsWith('-runtime-static')) return;
    const p = o.geometry.attributes.position, index = o.geometry.index, matrix = inverse.clone().multiply(o.matrixWorld);
    for (let i = 0; i < (index?.count ?? p.count); i += 3) {
      v.forEach((q, k) => q.fromBufferAttribute(p, index ? index.getX(i + k) : i + k).applyMatrix4(matrix));
      if (v.every(q => q.y > -.02)) out.push(v.map(q => [q.x, q.z]));
    }
  });
  return out;
}
/** A triangle cut to the square round a lamp. */
export function clipToSquare(polygon, x, z, r) {
  let out = polygon;
  for (const [axis, sign, edge] of [[0, 1, x + r], [0, -1, -(x - r)], [1, 1, z + r], [1, -1, -(z - r)]]) {
    const inside = p => p[axis] * sign <= edge, next = [];
    out.forEach((p, i) => {
      const q = out[(i + 1) % out.length];
      if (inside(p)) next.push(p);
      if (inside(p) !== inside(q)) { const t = (edge * sign - p[axis]) / (q[axis] - p[axis]); next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    });
    out = next; if (!out.length) break;
  }
  return out;
}
// Lamp colours are added to a floor that the night tint then turns blue: they start deeper than they should look.
const deep = (color, strength) => color.map(c => Math.pow(c, 1.6) * strength);

/** One additive mesh with every floor pool and halo of a cage: one draw call. */
function lampMesh(lights, floor, material, { right, up, toward }) {
  const position = [], uv = [], color = [], index = [];
  const quad = (centre, a, b, tint) => {
    const n = position.length / 3;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      position.push(centre[0] + a.x * s + b.x * t, centre[1] + a.y * s + b.y * t, centre[2] + a.z * s + b.z * t);
      uv.push((s + 1) / 2, (t + 1) / 2); color.push(...tint);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const l of lights) {
    // Above thin floor sheets (.06), below a partner's ankles; the depth test keeps it off furniture and partners.
    const tint = deep(l.color, l.strength * .4);
    for (const triangle of floor) {
      const cut = clipToSquare(triangle, l.x, l.z, l.radius), n = position.length / 3;
      for (const [x, z] of cut) { position.push(x, .066, z); uv.push(.5 + (x - l.x) / l.radius / 2, .5 + (z - l.z) / l.radius / 2); color.push(...tint); }
      for (let i = 2; i < cut.length; i++) index.push(n, n + i - 1, n + i);
    }
    if (l.halo > 0) {
      const size = l.halo * .62;
      quad([l.x + toward.x * .35, l.height + toward.y * .35, l.z + toward.z * .35], right.clone().multiplyScalar(size), up.clone().multiplyScalar(size), deep(l.color, l.strength * .42));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'cage-lamp-light'; mesh.renderOrder = 4; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}

const PARTICLES = 14, FLAT = new THREE.Vector3(1, 1, 1);
// Where a blow meets the thing, from its pivot: `side` towards the partner, `up`, and `near` towards the camera.
const CONTACT = Object.freeze({ bag: { side: .24, up: -1.12, near: .5 }, spin: { side: .24, up: .86, near: .4 }, sway: { side: .26, up: .86, near: .4 },
  speed: { side: .16, up: -.62, near: .35 }, lever: { side: 0, up: .4, near: .35 }, button: { side: 0, up: .12, near: .2 }, valve: { side: 0, up: .05, near: .3 } });
const STRUCK = new Set(['bag', 'speed', 'spin', 'sway', 'drum', 'lever', 'button', 'bell', 'net', 'bar', 'tip', 'rope', 'curtain']), DRIVEN = new Set(['belt', 'wheel']), HANDY = new Set(['lever', 'button', 'valve']);
/** Parts that tremble and settle by themselves: how fast, how long, and which way each gives is in `quiver` below. */
const QUIVER = Object.freeze({ net: [17, 1.5], bar: [34, 1.6], tip: [15, 1.5], rope: [26, 1.9], bell: [44, 1.1] }), CURTAIN_SECONDS = 3.4;
/** Of the parts that live by themselves, those a partner can also go to. */
const WATCHED = new Set(['holo', 'charge', 'bed', 'pad', 'tipper', 'lamp', 'parasol', 'door', 'flutter', 'hop', 'shuttle', 'play']), QUIET = new Set(['bed', 'needle', 'lamp', 'parasol']), GLINT = Object.freeze({ bubble: 0xffa83d, roll: 0xe6c487, charge: 0xfff2a8, pad: 0xa8ffe0, tipper: 0xd9f6ff }), SPARK = Object.freeze({ lever: 0xfff0a0, button: 0xffc9a0, valve: 0xe6f2ff });
function createPart(node) {
  const motion = node.userData.cageProp;
  return { node, motion, id: node.userData.propId ?? motion, home: node.position.clone(), base: node.quaternion.clone(), pitch: node.userData.pitch ?? 0,
    swing: motion === 'bag' || motion === 'speed' || motion === 'sway' ? createBagSwing() : null, tune: motion === 'sway' ? RANCH_RIVAL_SWAY : motion === 'speed' ? RANCH_SPEED_BAG : RANCH_BAG_SWING, pull: node.userData.pull ?? null, bend: null,
    spin: motion === 'spin' || motion === 'valve' ? createPropSpin() : null, axis: node.userData.axis, rate: node.userData.rate, since: -1, ring: 0, clock: 0, speed: 0, at: 0, push: 0, busy: false, moved: false };
}
export function createRanchCageProps(scene, { right, up, toward, simple = false } = {}) {
  const cages = [], glowMaterials = new Set(), seen = new Map(), owned = new Set();
  const ambient = createRanchCageAmbient({ right, up, toward, simple });
  let lampMaterial = null, ropeMaterial = null, star = null, ring = null, particles = null, glow = null, disposed = false;
  const at = new THREE.Vector3(), axis = new THREE.Vector3(), ray = new THREE.Ray(), box = new THREE.Box3(), turn = new THREE.Quaternion(), angles = new THREE.Euler();

  /** Read one placed cage: its moving parts, its glowing parts and its lamps. */
  function attach(object, placement) {
    const parts = new Map(), balls = new Map(), alive = []; let lights = [], water = null, spots = new Map();
    object.traverse(o => {
      if (!o.visible && o.userData?.cageProp) return;                                    // gone with a joined edge
      const kind = o.userData?.cageProp, inherited = o.parent?.userData?.cageProp;
      // Lamp shades, floor-level rims, belts and small wheels would add a shadow draw each for a shadow nobody can see.
      if (o.isMesh && (kind === 'glow' || inherited === 'glow' || DRIVEN.has(kind) || DRIVEN.has(inherited) || HANDY.has(kind) || /-set-props-rim-joint/.test(`${o.name} ${o.parent?.name}`))) o.castShadow = false;
      if (STRUCK.has(kind) || DRIVEN.has(kind) || (kind === 'valve' && o.userData.use)) { const part = createPart(o); if (kind === 'rope') part.bend = bendable(o); parts.set(part.id, part); }
      else if (kind === 'ball') { const ball = createRanchBall(o); balls.set(ball.id, ball); }
      else if (isRanchCageMotion(kind)) alive.push(createPart(o));
      if (kind === 'glow') o.traverse(m => { for (const material of [].concat(m.material ?? [])) glowMaterials.add(material); });
      if (o.userData?.cageLights) lights = cagePropLights(o.userData.cageLights);
      if (Array.isArray(o.userData?.cageWater)) water = o.userData.cageWater;
      if (o.userData?.cageSpots) spots = cagePropSpots(o.userData.cageSpots);
    });
    const map = getCageDefinitionByModuleId(placement.moduleId)?.cageDefinitionIndex, edgeThings = RANCH_CAGE_EDGE_THINGS[map] ?? {}, visited = new Set((RANCH_CAGE_PROPS[map] ?? []).map(p => p.id));
    for (const [id, spot] of Object.entries(RANCH_OUTDOOR_PLACES[placement.fieldId] ?? {})) if (!edgeThings[id] || !isRanchEdgeJoined(object, edgeThings[id])) spots.set(id, { id, ...spot });
    // The dispenser stands still; a finger finds it by its water.
    if (water && visited.has('dispenser') && !spots.has('dispenser')) spots.set('dispenser', { id: 'dispenser', x: water[0], y: water[1], z: water[2], w: .7, h: 1.2, color: [.62, .88, 1] });
    const life = ambient.attach(object, placement, alive);
    for (const mesh of life?.meshes ?? []) if (glowMaterials.has(mesh.userData.copyOf)) glowMaterials.add(mesh.material);
    if (!parts.size && !balls.size && !lights.length && !life && !spots.size) return;
    const cage = { object, placement, water, parts, balls, spots, life, watched: new Map(alive.filter(p => WATCHED.has(p.motion) || p.node.userData.use || (visited.has(p.id) && !spots.has(p.id))).map(p => [p.id, p])), lamp: null };
    if (lights.length) {
      if (!lampMaterial) {
        const map = softTexture(); owned.add(map);
        lampMaterial = new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
        owned.add(lampMaterial);
      }
      cage.lamp = lampMesh(lights, floorTriangles(object), lampMaterial, { right, up, toward }); owned.add(cage.lamp.geometry); object.add(cage.lamp);
    }
    cages.push(cage);
  }

  /** Ropes give in the middle and hold at the posts: one morph, made here, because the model only knows them straight. */
  function bendable(node) {
    let bend = null;
    node.traverse(mesh => {
      if (bend || !mesh.isMesh) return;
      const rows = mesh.geometry.getAttribute('position'), given = new Float32Array(rows.count * 3); let half = .001;
      for (let i = 0; i < rows.count; i++) half = Math.max(half, Math.abs(rows.getX(i)));
      for (let i = 0; i < rows.count; i++) { const k = rows.getX(i) / half; given[i * 3 + 2] = Math.max(0, 1 - k * k); }
      mesh.geometry.morphAttributes.position = [new THREE.BufferAttribute(given, 3)]; mesh.geometry.morphTargetsRelative = true;
      // A bending and a rigid mesh may not share a material: three would switch programs every frame.
      ropeMaterial ??= mesh.material.clone(); owned.add(ropeMaterial); mesh.material = ropeMaterial; mesh.updateMorphTargets(); mesh.frustumCulled = false; bend = mesh;
    });
    return bend;
  }

  /** Directions of the screen in the space of a cage's props group, where its balls live. */
  function ballSpace(node) {
    const back = node.parent.getWorldQuaternion(turn).invert(), side = new THREE.Vector3().copy(right).setY(0).normalize().applyQuaternion(back);
    return { side, far: new THREE.Vector3().copy(toward).setY(0).normalize().negate().applyQuaternion(back) };
  }
  function send(cage, use, moment) {
    const ball = cage.balls.get(use.prop); if (!ball) return false;
    const direction = use.face ? 1 : -1, net = cage.parts.get(use.kind === 'KICK' && use.face ? `${use.prop}-2` : use.prop), spot = cage.spots.get(use.prop);
    let plate = null;
    if (spot) plate = ball.node.parent.worldToLocal(new THREE.Vector3(spot.x, spot.y, spot.z).add(cage.object.position));
    ball.net = net ?? null;
    sendRanchBall(ball, ranchBallFlight(use.kind, moment, { home: ball.home, net: net?.home, plate, ...ballSpace(ball.node), direction, radius: ball.radius, count: use.hits }));
    return true;
  }
  /** A ball whose blow never came (nobody was looking, or the player was called away) goes home: rolling in sight, at once out of sight. */
  function fetchBall(cage, ball, uses, covered) {
    if (!ball.moved || ball.legs.length || ball.node.position.distanceToSquared(ball.home) < 1e-8) return;
    if (uses.some(use => use.instanceId === cage.placement.instanceId && use.prop === ball.id && use.phase === 'USE' && use.cue > use.hits)) return;
    if (covered || !cage.object.visible) restRanchBall(ball);
    else { ball.net = null; sendRanchBall(ball, [{ to: ball.home, seconds: .6, hop: .2, ease: 'even', mark: null, size: 1 }]); }
  }
  /** A part trembles; the bell also parts the curtains of its hall. */
  function shake(cage, part, share = 1) {
    if (part.motion === 'curtain') { part.push = CURTAIN_SECONDS; return; }
    part.ring = share; part.clock = 0;
    if (part.motion === 'bell') for (const other of cage.parts.values()) if (other.motion === 'curtain') other.push = CURTAIN_SECONDS;
  }

  function impactSprites() {
    if (star) return;
    const map = starTexture(); owned.add(map);
    const material = new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }); owned.add(material);
    star = new THREE.Sprite(material); star.visible = false; star.renderOrder = 9; star.userData.life = 0; scene.add(star);
    const waves = ringTexture(); owned.add(waves);
    const ink = new THREE.SpriteMaterial({ map: waves, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }); owned.add(ink);
    ring = new THREE.Sprite(ink); ring.visible = false; ring.renderOrder = 9; ring.userData.life = 0; scene.add(ring);
    const geometry = new THREE.BufferGeometry(), rows = new Float32Array(PARTICLES * 3).fill(-999);
    geometry.setAttribute('position', new THREE.BufferAttribute(rows, 3));
    const dots = new THREE.PointsMaterial({ color: 0xffe9c4, size: 3, sizeAttenuation: false, transparent: true, depthWrite: false, toneMapped: false });
    owned.add(geometry); owned.add(dots);
    particles = { points: new THREE.Points(geometry, dots), rows, items: Array.from({ length: PARTICLES }, () => ({ life: 0 })), next: 0 };
    particles.points.frustumCulled = false; particles.points.visible = false; particles.points.renderOrder = 8; scene.add(particles.points);
  }
  function emit(count, make) {
    for (let i = 0; i < count; i++) { Object.assign(particles.items[particles.next], make(i)); particles.next = (particles.next + 1) % PARTICLES; }
  }

  const throwAgain = part => { part.since = part.motion === 'lever' ? ranchLeverAgain(part.since) : 0; };
  function strike(part, use, cage) {
    const direction = use.face ? 1 : -1;
    if (QUIVER[part.motion] || part.motion === 'curtain') {
      shake(cage, part);
      if (simple) return;
      // The giant flower gives pollen; a heap of hay: straws fly up and rain down again.
      if (use.kind === 'LOOK') { impactSprites(); part.node.getWorldPosition(at).addScaledVector(toward, .3); toss([1, .82, .36], at.x, at.y + .2, at.z, .5, 7); return; }
      if (use.kind === 'RIVAL') { impactSprites(); part.node.getWorldPosition(at).addScaledVector(toward, .4); toss([.95, .80, .40], at.x, at.y + .45, at.z, .7, 10); return; }
      if (part.motion !== 'bell') return;
      impactSprites(); part.node.getWorldPosition(at); ring.position.copy(at).addScaledVector(toward, .3); ring.userData.life = 1;
      return;
    }
    if (HANDY.has(part.motion)) {
      if (part.spin) hitPropSpin(part.spin, direction); else throwAgain(part);
      ambient.kick(cage.life);
      if (simple) return;
      // A switch sparks, a button clicks, a valve hisses: a handful of drops of light and no star.
      impactSprites(); part.node.getWorldPosition(at).addScaledVector(toward, CONTACT[part.motion].near); at.y += CONTACT[part.motion].up;
      particles.points.material.color.setHex(use.kind === 'PUMP' ? 0x9fe0ff : SPARK[part.motion]);
      emit(part.motion === 'lever' ? 10 : 6, i => {
        const angle = (i * .618 % 1) * Math.PI * 2, speed = 1.3 + (i * 5 % 3) * .7, along = Math.cos(angle) * speed;
        return { life: .26 + (i * 3 % 4) * .06, x: at.x, y: at.y, z: at.z, vx: right.x * along, vz: right.z * along, vy: Math.abs(Math.sin(angle)) * speed + .5, g: 4.5, drag: 1.6 };
      });
      return;
    }
    if (part.swing) hitBagSwing(part.swing, direction, part.tune);
    else if (part.spin) hitPropSpin(part.spin, direction);
    else { part.ring = 1; part.clock = 0; }
    if (simple) return;
    impactSprites();
    part.node.getWorldPosition(at);
    if (part.motion === 'drum') {
      // The sound leaves the skin: a ring opens in front of it instead of a star.
      at.addScaledVector(axis.set(1, 0, 0).applyQuaternion(part.base).applyQuaternion(part.node.parent.getWorldQuaternion(turn)), .37);
      ring.position.copy(at).addScaledVector(toward, .3); ring.userData.life = 1;
      return;
    }
    // Where the glove meets the leather: the near side, chest high.
    const { side, up: high, near } = CONTACT[part.motion];
    at.addScaledVector(right, -direction * side).addScaledVector(toward, near); at.y += high;
    star.position.copy(at); star.userData.life = 1; star.material.rotation = (use.hits % 2) * .4;
    particles.points.material.color.setHex(part.motion === 'sway' ? 0xf2d27a : part.motion === 'spin' ? 0xe0b07a : 0xffe9c4);
    // Chips fly out round the blow, fast and then dragging, each on its own way.
    emit(8, i => {
      const angle = i / 8 * Math.PI * 2 + (use.hits % 3) * .3, speed = 3.1 + (i * 5 % 3) * .9, along = Math.cos(angle) * speed;
      return { life: .2 + (i * 3 % 4) * .035, x: at.x, y: at.y, z: at.z, vx: right.x * along, vz: right.z * along, vy: Math.sin(angle) * speed * .8 + .4, g: 3, drag: 6 };
    });
  }
  /** Honest work: two drops fly back off the partner on every other beat. */
  function sweat(part, use) {
    if (simple || use.hits % 2) return;
    impactSprites(); part.node.getWorldPosition(at).addScaledVector(toward, .3); at.y += part.motion === 'belt' ? 1.05 : part.rate ? .15 : .95;
    const back = use.face ? -1 : 1;
    particles.points.material.color.setHex(0xbfeaff);
    emit(3, i => ({ life: .34 + i * .05, x: at.x + right.x * back * .2, y: at.y + i * .07, z: at.z + right.z * back * .2, vx: right.x * back * (.9 + i * .35), vz: right.z * back * (.9 + i * .35), vy: 1.2 + i * .3, g: 5.5, drag: .6 }));
  }
  function bubbles(cage) {
    if (simple) return;
    impactSprites();
    const [x, y, z] = cage.water, point = at.set(x, y, z).add(cage.object.position);
    particles.points.material.color.setHex(0xd9f6ff);
    emit(5, i => ({ life: .8 + i * .07, x: point.x + right.x * (i - 2) * .045, y: point.y + i * .03, z: point.z + right.z * (i - 2) * .045, vx: 0, vz: 0, vy: .34 + (i % 2) * .1, g: 0, drag: 0 }));
  }

  /** Straw, sand, water: a handful flies up and falls again. */
  function toss(color, x, y, z, wide, count = 9) {
    particles.points.material.color.setRGB(...color, THREE.SRGBColorSpace);
    emit(count, i => { const side = (i * .618 % 1) - .5; return { life: .55 + (i * 3 % 4) * .08, x: x + right.x * side * wide, y: y + (i % 3) * .05, z: z + right.z * side * wide, vx: right.x * side * 1.5, vz: right.z * side * 1.5, vy: 1.5 + (i * 5 % 3) * .4, g: 5, drag: .7 }; });
  }

  /** A partner looks into a tank, at the hologram, or charges on its pad: the place answers. */
  function answer(cage, use) {
    const spot = cage.spots.get(use.prop), part = cage.watched.get(use.prop);
    if (!spot && !part) return;
    // Only the thing itself answers; a tank has bubbles of its own and leaves the hall alone.
    if (part && part.motion !== 'tipper') ambient.kick(cage.life, part);           // the bamboo has gone over already, on the cue
    if (simple || QUIET.has(part?.motion)) return;
    impactSprites();
    if (spot?.toss) toss(spot.color, cage.object.position.x + spot.x, cage.object.position.y + spot.y, cage.object.position.z + spot.z, spot.w * .6);
    else if (spot) {
      particles.points.material.color.setRGB(...spot.color, THREE.SRGBColorSpace);
      emit(7, i => ({ life: .7 + (i * 3 % 4) * .1, x: cage.object.position.x + spot.x + right.x * ((i * .618 % 1) - .5) * spot.w, y: cage.object.position.y + spot.y - spot.h * .3 + (i % 3) * .08,
        z: cage.object.position.z + spot.z + right.z * ((i * .618 % 1) - .5) * spot.w, vx: 0, vz: 0, vy: .5 + (i % 3) * .16, g: 0, drag: 0 }));
    } else {
      part.node.getWorldPosition(at).addScaledVector(toward, .25);
      const pad = part.motion === 'charge' || part.motion === 'pad', wide = pad ? .62 : .34;
      particles.points.material.color.setHex(GLINT[part.motion] ?? 0xb9f4ff);
      emit(PARTICLES - 4, i => { const angle = i / (PARTICLES - 4) * Math.PI * 2; return { life: .42 + (i % 3) * .1, x: at.x + Math.cos(angle) * wide, y: at.y + (pad ? .05 : 0), z: at.z + Math.sin(angle) * wide, vx: 0, vz: 0, vy: 1.5 + (i % 3) * .35, g: 0, drag: 1.2 }; });
    }
  }

  function stepImpacts(seconds) {
    if (!star) return;
    star.userData.life = Math.max(0, star.userData.life - seconds * 6.2);
    const k = star.userData.life; star.visible = k > 0;
    if (k > 0) { star.scale.setScalar(.42 + (1 - k) * (1 - k) * .55); star.material.opacity = Math.min(1, k * 1.8); }
    const w = ring.userData.life = Math.max(0, ring.userData.life - seconds * 2.6); ring.visible = w > 0;
    if (w > 0) { ring.scale.setScalar(.7 + (1 - w * w) * 1.5); ring.material.opacity = Math.min(1, w * 1.4); }
    let alive = false;
    particles.items.forEach((p, i) => {
      if (p.life > 0) { const keep = Math.exp(-p.drag * seconds); p.life -= seconds; p.vx *= keep; p.vz *= keep; p.vy = p.vy * keep - p.g * seconds; p.x += p.vx * seconds; p.y += p.vy * seconds; p.z += p.vz * seconds; }
      const on = p.life > 0; alive ||= on;
      particles.rows[i * 3] = on ? p.x : -999; particles.rows[i * 3 + 1] = on ? p.y : -999; particles.rows[i * 3 + 2] = on ? p.z : -999;
    });
    if (alive || particles.points.visible) particles.points.geometry.attributes.position.needsUpdate = true;
    particles.points.visible = alive;
  }

  /** One frame of one part. */
  function movePart(part, seconds, still) {
    const { node, swing, spin } = part;
    if (still) {
      if (!part.moved) return;
      if (swing) Object.assign(swing, createBagSwing()); if (spin) Object.assign(spin, createPropSpin());
      part.ring = part.speed = part.at = part.push = 0; part.since = -1; part.moved = false;
      node.position.copy(part.home); node.quaternion.copy(part.base); node.scale.copy(FLAT); if (part.bend) part.bend.morphTargetInfluences[0] = 0;
      return;
    }
    if (swing) {
      if (!(swing.angle || swing.speed || swing.hold > 0 || swing.squash)) return;
      stepBagSwing(swing, seconds, part.tune);
      if (Math.abs(swing.angle) < .0004 && Math.abs(swing.speed) < .002 && swing.hold <= 0) { swing.angle = 0; swing.speed = 0; }
      // A bag hangs from its pivot, the rival stands on it: the same push tips them the opposite way.
      angles.set(0, swing.twist * .35, part.motion === 'sway' ? -swing.angle : swing.angle);
      const give = swing.squash * swing.squash * part.tune.squash;
      node.scale.set(1 - give, 1 + give * .35, 1 + give * .5);
    } else if (spin) {
      if (!(spin.angle || spin.speed || spin.goal)) return;
      stepPropSpin(spin, seconds);
      if (part.motion === 'valve' && part.axis === 'y') angles.set(0, 0, -spin.angle); else angles.set(0, spin.angle, 0);
    } else if (QUIVER[part.motion]) {
      if (part.ring <= 0) return;
      const [pace, calm] = QUIVER[part.motion]; part.clock += seconds; part.ring = Math.max(0, part.ring - seconds * calm);
      const k = part.ring * part.ring * Math.cos(part.clock * pace);
      angles.set(0, 0, 0);
      if (part.motion === 'net') node.scale.set(part.pull === 'x' ? 1 + .3 * Math.abs(k) : 1 - .12 * k, part.pull === 'x' ? 1 : 1 + .26 * k, part.pull === 'x' ? 1 : 1 - .12 * k);
      else if (part.motion === 'bar') { angles.set(.5 * k, 0, .012 * k); node.position.copy(part.home); node.position.y += .035 * Math.abs(k); }
      else if (part.motion === 'tip') angles.set(-.2 * Math.abs(k), 0, 0);
      else if (part.motion === 'bell') angles.set(.12 * k, 0, .07 * k);
      else if (part.bend) part.bend.morphTargetInfluences[0] = .34 * k;
    } else if (part.motion === 'curtain') {
      part.push = Math.max(0, part.push - seconds);
      const goal = part.push > 0 ? 1 : 0;
      if (!goal && !part.speed) return;
      part.speed = goal ? Math.min(1, part.speed + seconds * 1.7) : Math.max(0, part.speed - seconds * .8);
      const open = part.speed * part.speed * (3 - 2 * part.speed);
      node.scale.set(1 - .6 * open, 1, node.userData.rail ? 1 : 1 + .35 * open); angles.set(0, 0, 0);
    } else if (part.motion === 'lever' || part.motion === 'button') {
      if (part.since < 0) return;
      part.since += seconds; if (part.since > 3.2) part.since = -1;
      if (part.motion === 'lever') angles.set(ranchLeverAngle(part.since), 0, 0);
      else { angles.set(0, 0, 0); node.position.copy(part.home); node.position.y += ranchButtonDrop(part.since); }
    } else if (part.motion === 'drum') {
      if (part.ring <= 0) return;
      part.clock += seconds; part.ring = Math.max(0, part.ring - seconds * 2.2);
      const k = part.ring * part.ring, beat = Math.cos(part.clock * 52) * k;
      node.scale.set(1 + beat * .07, 1 - beat * .022, 1 - beat * .022); angles.set(0, 0, -k * .035);
    } else {
      part.push = Math.max(0, part.push - seconds);
      const goal = part.busy || part.push > 0 ? 1 : 0;
      if (!goal && !part.speed) return;
      part.speed = goal ? Math.min(1, part.speed + seconds * DRIVE_EASE) : Math.max(0, part.speed - seconds * DRIVE_EASE * .5);
      if (part.motion === 'belt') {
        // The slats are alike: sliding one slat's width and starting again reads as an endless belt.
        part.at = (part.at + BELT_SPEED * part.speed * seconds) % (part.pitch || 1);
        node.position.copy(part.home).addScaledVector(axis.set(1, 0, 0).applyQuaternion(part.base), -part.at); part.moved = true;
        return;
      }
      part.at = (part.at + (part.rate || WHEEL_SPEED) * part.speed * seconds) % (Math.PI * 2); angles.set(0, 0, -part.at);
    }
    part.moved = true;
    node.quaternion.copy(part.base).multiply(turn.setFromEuler(angles));
  }

  function setGlow(value) {
    if (glow === value) return;
    glow = value;
    for (const material of glowMaterials) material.emissiveIntensity = .55 + 2.5 * value;
    if (lampMaterial) lampMaterial.opacity = value;
    for (const cage of cages) if (cage.lamp) cage.lamp.visible = value > .01;
  }

  return {
    attach,
    /** Run something that draws every cage as a solid (the sun's shade): light is no solid. */
    withoutLamps(task) {
      const lit = cages.filter(c => c.lamp?.visible);
      const airy = ambient.shadeless();
      for (const c of lit) c.lamp.visible = false; for (const mesh of airy) mesh.visible = false;
      try { return task(); } finally { for (const c of lit) c.lamp.visible = true; for (const mesh of airy) mesh.visible = true; }
    },
    /**
     * The furniture under a tap: `ground` is where the tap meets height 0 in world space. It gets a light push.
     * `look`: only say what is there, touch nothing.
     */
    tap(ground, { still = false, look = false } = {}) {
      if (disposed) return null;
      ray.direction.copy(toward).negate().normalize(); ray.origin.set(ground.x, ground.y ?? 0, ground.z).addScaledVector(toward, 60);
      let best = null, close = Infinity;
      for (const cage of cages) {
        if (!cage.object.visible || !cage.placement.instanceId) continue;
        for (const part of cage.parts.values()) {
          // A fingertip is wider than a bag at phone size; a flat belt or a wheel stands for the whole machine over it.
          box.setFromObject(part.node).expandByScalar(.3);
          if (DRIVEN.has(part.motion)) box.max.y += .7;
          if (!ray.intersectsBox(box)) continue;
          const distance = ray.distanceSqToPoint(box.getCenter(at));
          if (distance < close) { close = distance; best = { cage, part }; }
        }
        for (const ball of cage.balls.values()) {
          if (!ray.intersectsBox(box.setFromObject(ball.node).expandByScalar(.22))) continue;
          const distance = ray.distanceSqToPoint(box.getCenter(at));
          if (distance < close) { close = distance; best = { cage, part: ball }; }
        }
        for (const part of [...cage.watched.values(), ...cage.spots.values()]) {
          if (part.node) box.setFromObject(part.node).expandByScalar(.2);
          else { at.set(part.x, part.y, part.z).add(cage.object.position); box.min.set(at.x - part.w / 2, at.y - part.h / 2, at.z - part.w / 2); box.max.set(at.x + part.w / 2, at.y + part.h / 2, at.z + part.w / 2); }
          if (part.motion === 'charge') box.max.y += .7;
          if (!ray.intersectsBox(box)) continue;
          const distance = ray.distanceSqToPoint(box.getCenter(at));
          if (distance < close) { close = distance; best = { cage, part }; }
        }
      }
      if (!best) return null;
      const { cage, part } = best;
      if (!still && !look) {
        // A tank to look into is a place, not a part: it has no node.
        if (part.node) part.node.getWorldPosition(at);
        const direction = (at.x - ground.x) * right.x + (at.z - ground.z) * right.z;
        if (part.legs) { if (!part.legs.length) sendRanchBall(part, [{ to: part.home, seconds: .42, hop: .34, ease: 'even', mark: null, size: 1 }]); }
        else if (cage.watched.has(part.id) || cage.spots.has(part.id)) { if (part.motion === 'tipper') ambient.kick(cage.life, part); answer(cage, { prop: part.id }); }
        else if (QUIVER[part.motion] || part.motion === 'curtain') shake(cage, part, .7);
        else if (HANDY.has(part.motion)) { if (part.spin) hitPropSpin(part.spin, direction, .3); else throwAgain(part); }
        else if (part.swing) nudgeBagSwing(part.swing, direction, part.tune);
        else if (part.spin) hitPropSpin(part.spin, direction, .3);
        else if (part.motion === 'drum') { part.ring = .6; part.clock = 0; }
        else part.push = .5;
      }
      return { instanceId: cage.placement.instanceId, moduleId: cage.placement.moduleId, prop: part.id, motion: part.motion ?? (part.legs ? 'ball' : 'spot') };
    },
    /** `uses`: [{id, instanceId, prop, kind, phase, face, hits, on}]. */
    update({ uses = [], seconds = 0, period = null, still = false, covered = false } = {}) {
      if (disposed || !cages.length) return;
      const target = ranchCageGlow(period);
      // Lamps come on over about two seconds, like the ranch's own evening tint.
      setGlow(glow === null || still ? target : Math.abs(target - glow) < .01 ? target : glow + Math.sign(target - glow) * Math.min(Math.abs(target - glow), seconds * .5));
      const present = new Set();
      for (const cage of cages) { for (const part of cage.parts.values()) part.busy = false; for (const part of cage.watched.values()) part.busy = false; }
      for (const use of uses) {
        present.add(use.id);
        const cage = cages.find(c => c.placement.instanceId === use.instanceId), part = cage?.parts.get(use.at ?? use.prop), playing = cage?.balls.has(use.prop);
        const place = cage?.watched.get(use.prop);
        if (part && use.on) part.busy = true;
        if (place && use.on) place.busy = true;
        const before = seen.get(use.id), key = `${use.instanceId}/${use.prop}`;
        if (playing && use.phase === 'USE' && before?.key === key && use.cue > before.cue && cage.object.visible && !still && !covered) send(cage, use, 'cue');
        if (place?.motion === 'tipper' && use.phase === 'USE' && before?.key === key && use.cue > before.cue && !still && !covered) ambient.kick(cage.life, place);
        // The first look at a use only sets the count: opening the ranch never replays a blow.
        if (use.phase === 'USE' && before?.key === key && use.hits > before.hits && !covered) {
          if (cage?.object.visible && !still) {
            if (playing) send(cage, use, 'hit');
            else if (part) { if (DRIVEN.has(part.motion)) sweat(part, use); else strike(part, use, cage); }
            else if (use.kind === 'DRINK' && cage.water) bubbles(cage);
            else answer(cage, use);
          }
        }
        seen.set(use.id, { key, hits: use.hits, cue: use.cue ?? 0 });
      }
      for (const id of seen.keys()) if (!present.has(id)) seen.delete(id);
      for (const cage of cages) {
        for (const ball of cage.balls.values()) { if (still) { restRanchBall(ball); continue; } if (stepRanchBall(ball, seconds) && ball.net) shake(cage, ball.net); fetchBall(cage, ball, uses, covered); }
        for (const part of cage.parts.values()) movePart(part, seconds, still);
      }
      // Whoever runs in the wheel makes the current: the cells fill, the light in the floor runs faster.
      for (const cage of cages) if (cage.life) cage.life.busy = !still && [...cage.parts.values()].some(p => p.busy && p.motion === 'wheel');
      ambient.update({ seconds, still, covered, glow: glow ?? 0 });
      stepImpacts(seconds);
    },
    /** Whoever stands here stands in a cage's pool. */
    poolAt: world => !disposed && ambient.poolAt(world),
    diagnostics: () => ({ cages: cages.length, ambient: ambient.diagnostics(), glow: glow ?? 0, bagAngle: Math.max(0, ...cages.flatMap(c => [...c.parts.values()].map(p => Math.abs(p.swing?.angle ?? 0)))),
      moving: cages.reduce((n, c) => n + [...c.parts.values()].filter(p => p.speed || p.ring || p.spin?.speed || p.swing?.speed).length, 0) }),
    dispose() {
      if (disposed) return; disposed = true; ambient.dispose();
      for (const cage of cages) cage.lamp?.removeFromParent();
      star?.removeFromParent(); ring?.removeFromParent(); particles?.points.removeFromParent();
      for (const item of owned) item.dispose();
      owned.clear(); cages.length = 0; seen.clear(); glowMaterials.clear();
    }
  };
}
