// World map: the mode's own globe (2026-12-01).
//
// Owner 2026-12-01: 「狩獵玩法的那顆3D地球能不能也給大地圖玩法做使用？但跟狩獵分開」, and asked how to change
// zones given that the zones are joined on that globe. So the mode keeps one globe of its own for the
// trip, built from the hunt's world parts (terrain and landmarks: createGateWorldGeometry,
// createGateLandmarkGeometry, gateWorldRegion, all read-only) but never sharing the hunt's instance.
//  - Between zones (hop): the field pulls back into the globe, the current zone in front; a light runs
//    along this trip's path to the next zone while the globe turns; the next name shows; it zooms in
//    and the new zone opens. The hop lasts at least ~1.1 s and covers the next map's loading.
//  - It wears the same ground, models and sea as the hunt's globe (gateWorldArt.js), without the hunt's weather.
//  - Overview: this trip's sixteen zones, the paths between them, where the tamer is, what has been
//    visited (lit) and not (dim), boss and extraction marks once seen; drag to turn it.
// It renders on the mode's Pixi ticker only while shown (no frame callback of its own), and releases
// its renderer with the trip.

import * as THREE from '../../../node_modules/three/build/three.module.js';
import { createGateWorldGeometry, createGateLandmarkGeometry } from '../presentation/vs2/createGateSelectThreePresentation.js';
import { gateWorldRegion, sampleGateWorld } from '../presentation/vs2/gateWorldLayout.js';
import { dressGateWorld, lightGateWorld } from '../presentation/vs2/gateWorldArt.js';
import { disposeThreeRenderer } from '../presentation/threeRendererRelease.js';
import { cappedPixelRatio, currentQuality, prefersReducedMotion } from '../presentation/presentationPreferences.js';

export const WORLD_GLOBE_HOP_MS = 1100;
const xAxis = new THREE.Vector3(1, 0, 0), yAxis = new THREE.Vector3(0, 1, 0);
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** The paths of a trip: each pair of joined zones once. */
export function worldGlobeLinks(world) {
  const seen = new Set(), links = [];
  for (const zone of world.zones) for (const exit of zone.exits ?? []) {
    const key = [zone.mapId, exit.toMap].sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key); links.push([zone.mapId, exit.toMap]);
  }
  return links;
}

/** The world turn that brings a direction to the middle, a little above centre (as the hunt's globe does). */
function facing(direction) {
  const yaw = Math.atan2(direction.x, direction.z);
  const pitch = Math.atan2(direction.y, Math.hypot(direction.x, direction.z)) - 0.12;
  return new THREE.Quaternion().setFromAxisAngle(xAxis, pitch).multiply(new THREE.Quaternion().setFromAxisAngle(yAxis, -yaw));
}

/**
 * host: the mode's root; world: buildTripWorld(); ticker: the mode's Pixi ticker; zoneName(mapId).
 * Throws when WebGL is not there; the session then keeps the hunt gate between zones.
 */
export function createWorldGlobe({ host, world, ticker, zoneName = id => id, doc = host.ownerDocument }) {
  const quality = currentQuality();
  const renderer = new THREE.WebGLRenderer({ antialias: quality.threeAntialias, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const layer = doc.createElement('div');
  layer.className = 'wm-globe'; layer.hidden = true;
  const label = doc.createElement('b'); label.className = 'wm-globe__label';
  renderer.domElement.className = 'wm-globe__canvas';
  renderer.domElement.style.touchAction = 'none';
  layer.append(renderer.domElement, label);
  host.append(layer);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
  camera.position.set(0, 0.05, 9.4);
  lightGateWorld(scene, renderer);
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(2.46, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: { limb: { value: new THREE.Color(0x52e3ff) }, crown: { value: new THREE.Color(0xffc45a) } },
    vertexShader: 'varying vec3 vNormal; void main(){ vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 limb; uniform vec3 crown; varying vec3 vNormal; void main(){ float glow = pow(max(0.0, 0.74 - dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.6); vec3 tint = mix(limb, crown, smoothstep(-0.1, 0.9, vNormal.y)); gl_FragColor = vec4(tint * glow * 1.6, glow); }'
  }));
  scene.add(atmosphere);
  const root = new THREE.Group(); scene.add(root);
  const ground = new THREE.Mesh(createGateWorldGeometry({ detail: quality.threeAntialias }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.91, metalness: 0.02 }));
  const landmarks = new THREE.Mesh(createGateLandmarkGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }));
  root.add(ground, landmarks);
  const art = dressGateWorld({ ground, landmarks, quality, calm: !quality.threeAntialias || prefersReducedMotion(), maxAnisotropy: renderer.capabilities.getMaxAnisotropy() });

  // Zones of this trip: a marker each, on the region of its biome.
  const zones = new Map();
  for (const zone of world.zones) {
    const region = gateWorldRegion(zone.biomeId);
    if (!region) continue;
    const direction = new THREE.Vector3(...region.direction).normalize();
    const lift = sampleGateWorld(region.direction).radius;
    const material = new THREE.MeshStandardMaterial({ color: 0x8a97a3, emissive: 0x000000, roughness: 0.4, metalness: 0.3 });
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 1), material);
    marker.position.copy(direction).multiplyScalar(lift + 0.09);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 28), new THREE.MeshBasicMaterial({ color: 0x52e3ff, transparent: true, opacity: 0 }));
    ring.position.copy(direction).multiplyScalar(lift + 0.05);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
    root.add(marker, ring);
    zones.set(zone.mapId, { zone, direction, surface: lift, marker, ring, material });
  }
  // This trip's paths: an arc each, lifted off the ground in the middle.
  const arcs = new Map();
  const arcCurve = (a, b) => {
    const from = a.direction.clone().multiplyScalar(a.surface + 0.05), to = b.direction.clone().multiplyScalar(b.surface + 0.05);
    const mid = a.direction.clone().add(b.direction).normalize().multiplyScalar(Math.max(a.surface, b.surface) + 0.42);
    return new THREE.QuadraticBezierCurve3(from, mid, to);
  };
  for (const [a, b] of worldGlobeLinks(world)) {
    const za = zones.get(a), zb = zones.get(b);
    if (!za || !zb) continue;
    const curve = arcCurve(za, zb);
    const material = new THREE.MeshBasicMaterial({ color: 0x52e3ff, transparent: true, opacity: 0.22 });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.011, 5, false), material);
    root.add(tube);
    arcs.set([a, b].sort().join('|'), { curve, material, a, b });
  }
  // The light that runs along a path during a hop: a head and a short fading tail.
  const comet = new THREE.Group();
  const cometParts = [0, 1, 2, 3, 4].map(i => {
    const part = new THREE.Mesh(new THREE.SphereGeometry(0.06 - i * 0.009, 12, 8), new THREE.MeshBasicMaterial({ color: i ? 0x9fefff : 0xffffff, transparent: true, opacity: 1 - i * 0.18 }));
    comet.add(part); return part;
  });
  comet.visible = false; root.add(comet);

  let visited = new Set(), current = null, seenMarks = new Set(), visible = false, time = 0, drag = null, spin = null;
  function paint() {
    for (const [mapId, view] of zones) {
      const here = mapId === current, been = visited.has(mapId), marks = seenMarks.has(mapId);
      const boss = marks && view.zone.spawns?.boss, out = marks && view.zone.spawns?.extraction;
      view.material.color.setHex(here ? 0x52e3ff : boss ? 0xb98cff : out ? 0x3ddc84 : been ? 0xfff1c0 : 0x5d6670);
      view.material.emissive.setHex(here ? 0x1f7a8c : boss ? 0x3a1f66 : out ? 0x0f4f2b : been ? 0x5a4a20 : 0x000000);
      view.marker.scale.setScalar(here ? 1.6 : been || boss || out ? 1.15 : 0.85);
    }
    for (const arc of arcs.values()) {
      const lit = visited.has(arc.a) && visited.has(arc.b);
      arc.material.color.setHex(lit ? 0xffd23f : 0x52e3ff);
      arc.material.opacity = lit ? 0.75 : 0.22;
    }
  }
  function resize() {
    const width = host.clientWidth || 390, height = host.clientHeight || 844;
    renderer.setPixelRatio(cappedPixelRatio(quality.threePixelRatioCap)); renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Far enough that the globe and its glow (radius ~2.5) fit across a narrow screen and down a wide one.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.z = Math.max(8.2, 3.05 / (half * Math.min(1, camera.aspect)));
    camera.updateProjectionMatrix();
  }
  function draw(dt = 0) {
    time += dt;
    const here = zones.get(current);
    if (here) { const pulse = (time * 1.4) % 1; here.ring.material.opacity = 0.9 * (1 - pulse); here.ring.scale.setScalar(1 + pulse * 1.4); }
    for (const [mapId, view] of zones) if (mapId !== current) view.ring.material.opacity = 0;
    spin?.(dt); art.advance(dt);
    renderer.render(scene, camera);
  }
  const onTick = t => { if (visible) draw(Math.min(t.deltaMS, 100) / 1000); };
  function show() {
    if (visible) return;
    visible = true; layer.hidden = false; resize(); paint(); draw(0);
    ticker.add(onTick);
  }
  function hide() {
    if (!visible) return;
    visible = false; layer.hidden = true; spin = null; comet.visible = false;
    ticker.remove(onTick);
  }
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  // Drag to turn (overview only).
  renderer.domElement.addEventListener('pointerdown', event => { if (layer.dataset.mode !== 'overview') return; drag = { x: event.clientX, y: event.clientY }; renderer.domElement.setPointerCapture?.(event.pointerId); });
  renderer.domElement.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y; drag = { x: event.clientX, y: event.clientY };
    root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(yAxis, dx * 0.008)).premultiply(new THREE.Quaternion().setFromAxisAngle(xAxis, dy * 0.008));
  });
  const endDrag = () => { drag = null; };
  renderer.domElement.addEventListener('pointerup', endDrag); renderer.domElement.addEventListener('pointercancel', endDrag);

  return Object.freeze({
    /** What the trip has seen so far: the zone the tamer is in, zones visited, zones whose marks were seen. */
    update({ at, been = [], marks = [] }) { current = at; visited = new Set(been); seenMarks = new Set(marks); if (visible) paint(); },
    /**
     * Between zones: pull back to the globe, run the light from `from` to `to` while `work()` loads the next
     * zone, name it, then zoom in. Resolves after both the hop and the work are done.
     */
    async hop({ from, to, work, reducedMotion = false }) {
      const a = zones.get(from), b = zones.get(to);
      layer.dataset.mode = 'hop';
      label.textContent = `→ ${zoneName(to)}`;
      label.classList.remove('wm-globe__label--in');
      root.quaternion.copy(facing(a?.direction ?? new THREE.Vector3(0, 0, 1)));
      current = from; show();
      layer.classList.remove('wm-globe--out'); void layer.offsetWidth; layer.classList.add('wm-globe--in');
      const arc = a && b ? arcs.get([from, to].sort().join('|')) : null;
      const startQ = root.quaternion.clone(), endQ = facing(b?.direction ?? a?.direction ?? new THREE.Vector3(0, 0, 1));
      const forward = arc && arc.a !== from;
      const duration = reducedMotion ? 300 : WORLD_GLOBE_HOP_MS;
      let elapsed = 0, landed = false;
      const landing = new Promise(resolve => {
        spin = dt => {
          elapsed += dt * 1000;
          const t = Math.min(1, elapsed / duration), e = ease(t);
          root.quaternion.slerpQuaternions(startQ, endQ, e);
          if (arc) {
            comet.visible = true;
            cometParts.forEach((part, i) => part.position.copy(arc.curve.getPoint(Math.max(0, Math.min(1, forward ? 1 - (e - i * 0.035) : e - i * 0.035)))));
          }
          if (t >= 1 && !landed) {
            landed = true; comet.visible = false; current = to; visited.add(to); paint();
            label.classList.add('wm-globe__label--in');
            resolve();
          }
        };
      });
      await Promise.all([landing, work()]);
      await wait(reducedMotion ? 0 : 160);
      layer.classList.remove('wm-globe--in'); void layer.offsetWidth; layer.classList.add('wm-globe--out');
      await wait(reducedMotion ? 0 : 280);
      hide(); layer.classList.remove('wm-globe--out');
    },
    /** The overview: the whole trip, turned to the tamer's zone; drag to turn it. */
    showOverview() {
      layer.dataset.mode = 'overview';
      label.textContent = zoneName(current);
      label.classList.add('wm-globe__label--in');
      const here = zones.get(current);
      if (here) root.quaternion.copy(facing(here.direction));
      show();
    },
    hide,
    get shown() { return visible; },
    dispose() {
      hide(); art.dispose();
      scene.traverse(node => { node.geometry?.dispose?.(); node.material?.dispose?.(); });
      disposeThreeRenderer(renderer);
      layer.remove();
    }
  });
}
