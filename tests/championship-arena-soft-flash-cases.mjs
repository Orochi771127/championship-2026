// 設定 → 閃光強度: a move that lights up the whole screen follows it. 標準 plays the flash, 柔和 about a third of it,
// and reduced motion none. All 326 moves run through the real effects layer, so a new whole-screen flash that
// forgets the setting fails here too. Moves whose picture packs are not loaded here play their simpler drawing;
// the sunlight move plays nothing without its pack, so its script is run directly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDataArenaPixelFxV2 } from '../src/championship/presentation/dataArena/dataArenaPixelFxV2.js';
import { createPbTemplateEngine, PB_DECLARATIVE_MOVES } from '../src/championship/presentation/dataArena/dataArenaPbMoveTemplates.js';
import { SOFT_FLASH_SCALE } from '../src/championship/presentation/presentationPreferences.js';

const IDS = Array.from({ length: 326 }, (_, i) => `pb-${String(i + 1).padStart(3, '0')}`);
const light = (c) => typeof c === 'number' && Math.min(c >> 16 & 255, c >> 8 & 255) > 200;

function pixi(seen) {
  class Node {
    constructor() { this.children = []; for (const k of ['anchor', 'scale', 'position', 'pivot', 'skew']) this[k] = { x: 0, y: 0, set() {}, copyFrom() {} }; }
    addChild(...c) { this.children.push(...c); return c[0]; }
    addChildAt(c) { this.children.push(c); return c; }
    getChildIndex() { return 0; }
    removeChild() {} removeChildren() { this.children = []; } destroy() {}
  }
  class Graphics extends Node {
    constructor() {
      super();
      const proxy = new Proxy(this, { get: (t, key) => key in t ? t[key] : key === 'then' ? undefined : (...a) => {
        if (key === 'rect') t.wide = a[2] >= 1000 && a[3] >= 800;
        else if (key === 'fill') { const f = a[0] ?? {}; if (t.wide && light(f.color ?? f)) seen(f.alpha ?? 1); }
        else t.wide = false;
        return proxy;
      } });
      return proxy;
    }
  }
  class Texture { static from() { return new Texture(); } constructor() { this.width = this.height = 48; this.source = { scaleMode: 'nearest' }; } destroy() {} }
  return { Node, PIXI: { Container: Node, Graphics, Texture, Sprite: class extends Node { constructor(t) { super(); this.texture = t; } },
    Rectangle: class { constructor(x, y, width, height) { Object.assign(this, { x, y, width, height }); } } } };
}

/** The brightest whole-screen flash of every move, under one setting. */
function peaks(flash, reducedMotion = false) {
  const kept = globalThis.document, out = new Map();
  globalThis.document = { documentElement: { dataset: { flash } }, createElement: () => ({ getContext: () => new Proxy({}, {
    get: (_t, k) => k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {} }) }) };
  try {
    let now = null;
    const { Node, PIXI } = pixi((a) => { if (a > 0.05 * (flash === 'soft' ? SOFT_FLASH_SCALE : 1)) out.set(now, Math.max(out.get(now) ?? 0, a)); });
    for (now of IDS) {
      const fx = createDataArenaPixelFxV2({ PIXI, ground: new Node(), front: new Node(), quality: 'high', reducedMotion });
      const at = (x) => ({ x, y: 370, follow: () => ({ x, y: 370, footY: 400 }), angle: 0, moveId: now });
      fx.cast({ ...at(300), windup: 0.5, foe: () => ({ x: 480, y: 370, footY: 400 }) });
      for (let i = 0; i < 10; i++) fx.update(50);
      fx.release({ ...at(300), foe: () => ({ x: 480, y: 370, footY: 400 }) });
      for (let i = 0; i < 4; i++) fx.update(50);
      fx.hit({ ...at(480), groundY: 400, hitIndex: 0, final: true, heavy: true });
      for (let i = 0; i < 40; i++) fx.update(50);
      fx.dispose();
    }
  } finally { globalThis.document = kept; }
  return out;
}

test('every whole-screen flash of the 326 moves follows 閃光強度, and none plays with reduced motion', () => {
  const standard = peaks('standard'), soft = peaks('soft');
  for (const id of ['pb-085', 'pb-244']) assert.ok(standard.get(id) > 0.6, `${id} still flashes at the standard setting: ${standard.get(id)}`);
  for (const id of ['pb-110', 'pb-179', 'pb-200', 'pb-213']) assert.ok(standard.has(id), `${id} is seen`);
  assert.deepEqual([...soft.keys()], [...standard.keys()], 'the same moves flash');
  // The pixel brush draws alpha in steps of 1/32.
  for (const [id, peak] of standard) assert.ok(Math.abs(soft.get(id) - peak * SOFT_FLASH_SCALE) < 1 / 32, `${id}: ${peak} -> ${soft.get(id)}`);
  assert.deepEqual([...peaks('standard', true)], [], 'reduced motion shows no whole-screen flash');
});

test('the sunlight move follows it as well', () => {
  const peak = (extra) => {
    let best = 0; const heroes = [];
    const { PIXI } = pixi((a) => { best = Math.max(best, a); });
    const px = new Proxy({}, { get: () => () => {} });
    const g = { top: new PIXI.Graphics(), add: new PIXI.Graphics(), under: new PIXI.Graphics(), part: () => false };
    const engine = createPbTemplateEngine({ spawnP() {}, addHero: (h) => heroes.push({ age: 0, ...h }), addDecal() {}, rand: () => 0.5, ...extra }, px);
    engine.compileAll(PB_DECLARATIVE_MOVES).sunnyDay.release({ x: 300, y: 370, follow: () => ({ x: 300, y: 370, footY: 400 }), angle: 0 });
    // Only the flash is measured (0.73 s to 1.03 s), not the faint daylight on the floor that stays afterwards.
    for (let i = 0; i < 60; i++) for (const h of heroes) { h.age += 1 / 60; h.draw(h, h.age / h.life, 1 / 60, { ...g, under: new (pixi(() => {}).PIXI.Graphics)() }); }
    return best;
  };
  const standard = peak({ flashPeak: 1 });
  assert.ok(standard > 0.5, `the flash is there: ${standard}`);
  assert.ok(Math.abs(peak({ flashPeak: SOFT_FLASH_SCALE }) / standard - SOFT_FLASH_SCALE) < 0.01);
  assert.equal(peak({ flashPeak: 0 }), 0);
});
