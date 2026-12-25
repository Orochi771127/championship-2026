// A knockout in the normal battle (Owner 2026-12-25: "超大一塊 … 反而像爆炸炸到"): no burst at the last blow; the body
// drops, and only when it meets the floor does a small cloud of dust pop up around it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createBattleFxLayer } from "../src/championship/presentation/battleFx/battleFxLayer.js";
import { FALL_DUST } from "../src/championship/presentation/battleFx/autoMoveAtlas.js";

function fakePixi() {
  const point = () => ({ x: 0, y: 0, set(x, y = x) { this.x = x; this.y = y; }, copyFrom(p) { this.x = p.x; this.y = p.y; } });
  class Container {
    constructor(options = {}) { Object.assign(this, { label: options.label, children: [], parent: null, visible: true, alpha: 1, rotation: 0, position: point(), scale: point() }); this.scale.set(1); }
    addChild(...nodes) { for (const node of nodes) { node.parent = this; this.children.push(node); } return nodes[0]; }
    removeChild(node) { this.children = this.children.filter((child) => child !== node); node.parent = null; }
    destroy() {} get width() { return 40; } get height() { return 16; }
  }
  class Sprite extends Container { constructor(texture) { super(); Object.assign(this, { texture, anchor: point(), tint: 0xffffff, blendMode: "normal" }); } }
  class Graphics extends Container {}
  for (const name of ["clear", "rect", "roundRect", "ellipse", "moveTo", "lineTo", "stroke", "fill", "poly"]) Graphics.prototype[name] = function () { return this; };
  class Text extends Container { constructor({ text, style }) { super(); Object.assign(this, { text, style: { ...style }, anchor: point() }); } }
  return { Container, Sprite, Graphics, Text, Texture: { from: () => ({ source: {}, destroy() {} }) } };
}
/** One knockout of slot 1. heights: [ms from the blow, native pixels off the floor]; a pause holds the whole battle. */
function fall({ heights = [[0, 0]], pausedUntil = 0, reducedMotion = false, atlas = true, revivedAt = Infinity, ms = 2600 } = {}) {
  const PIXI = fakePixi(), before = globalThis.document, gradient = { addColorStop() {} };
  const context = { createRadialGradient: () => gradient, fillRect() {}, translate() {}, scale() {}, beginPath() {}, arc() {}, fill() {} };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
  let now = 0; const settled = [], shakes = [], squashes = [], puffs = [];
  const lift = () => heights.filter(([at]) => at <= now).at(-1)[1];
  const body = () => ({ slot: 1, x: 150, y: 100 - lift(), groundY: 100, top: 60 - lift(), height: 40, width: 60, facing: -1, team: 1, liftNative: lift(), down: now < revivedAt });
  const ctx = { artRect: { x: 0, y: 0, width: 300, height: 200 }, nativeScale: 1, localTeam: 0, viewport: { width: 300, height: 200 }, opponentsOf: () => [0],
    slotInfo: (slot) => (slot === 1 ? body() : null), camera: { zoom: 1, x: 0, y: 0, director: { shake: (v) => shakes.push([now, v]), sequence() {}, slowMo() {} } },
    autoMoveAtlas: { ownsActor: () => false, ownsContact: () => false, body: () => null, settle: (info) => { settled.push([now, info]); return atlas; } } };
  try {
    const layer = createBattleFxLayer({ PIXI, worldBack: new PIXI.Container(), worldFront: new PIXI.Container(), screen: new PIXI.Container(), juicy: true, reducedMotion,
      describeMove: () => null, moveNameOf: () => "", nameOfSlot: () => "" });
    for (let first = true; now <= ms; now += 16, first = false) {
      const view = { combatants: [], impactEffects: [], nativeLifecycle: { effectActors: [], active: [], timing: { pause: now < pausedUntil ? 30 : 0 } } };
      layer.update(view, ctx, 16, first ? [{ type: "KO", slot: 1, teamDown: true }] : lift() === 0 && now > 1000 ? [{ type: "LANDED", slot: 1 }] : []);
      squashes.push([now, layer.actorFx(1)?.squashX ?? 1]); puffs.push([now, layer.getDiagnostics().particles]);
    }
    layer.dispose();
  } finally { globalThis.document = before; }
  return { settled, shakes, squashes, puffs };
}
const THROWN = [[0, 0], [700, 6], [900, 20], [1100, 9], [1200, 0]];

test("nothing bursts at the last blow; dust, thud and shake come when the thrown body meets the floor, once", () => {
  const { settled, shakes, squashes, puffs } = fall({ heights: THROWN, pausedUntil: 640 });
  assert.equal(settled.length, 1); assert.ok(settled[0][0] >= 1200 && settled[0][0] <= 1232, `at the landing, not at ${settled[0][0]} ms`);
  assert.equal(settled[0][1].slot, 1);
  assert.ok(puffs.every(([, n]) => (typeof n === "number" ? n : n.live ?? n.active ?? 0) === 0), "no soft clouds and no rubble besides");
  assert.deepEqual(shakes.map(([at]) => at), [settled[0][0]], "the ground shakes under the body, not at the blow");
  assert.ok(squashes.filter(([at]) => at < 1200).every(([, x]) => x < 1.001) && squashes.some(([at, x]) => at >= 1200 && x > 1.05), "the body gives as it lands");
});

test("a fighter that only sinks down has its dust once it lies there; the battle's own hold does not count", () => {
  const plain = fall().settled, held = fall({ pausedUntil: 900 }).settled;
  assert.equal(plain.length, 1); assert.equal(held.length, 1);
  assert.ok(plain[0][0] > 300 && plain[0][0] < 600, String(plain[0][0])); assert.ok(held[0][0] - 900 > 300 && held[0][0] - 900 < 600, String(held[0][0]));
});

test("a partner brought back before it lands raises no dust; reduced motion keeps the dust and drops the shake", () => {
  assert.equal(fall({ heights: THROWN, pausedUntil: 640, revivedAt: 1000 }).settled.length, 0);
  const calm = fall({ heights: THROWN, pausedUntil: 640, reducedMotion: true });
  assert.equal(calm.settled.length, 1); assert.equal(calm.shakes.length, 0); assert.ok(calm.squashes.every(([, x]) => x < 1.001));
});

test("without its picture a few small puffs stand in, never a cloud", () => {
  const counts = fall({ heights: THROWN, pausedUntil: 640, atlas: false }).puffs.map(([, n]) => (typeof n === "number" ? n : n.live ?? n.active ?? 0));
  assert.ok(Math.max(...counts) > 0 && Math.max(...counts) <= 4, String(Math.max(...counts))); assert.equal(counts.at(-1), 0);
});

test("the dust is a small cloud with a back and a front, little higher than a lying body and gone in about half a second", () => {
  const data = JSON.parse(fs.readFileSync(`assets/production/data-arena/pb-pixel-parts/${FALL_DUST.pack}.json`, "utf8")), of = (clip) => data.clips[clip].map((f) => data.frames[f]);
  const back = of("back"), front = of("front"), all = [...back, ...front], bodies = (px) => px * FALL_DUST.wide / FALL_DUST.px;
  assert.equal(back.length, front.length, "both halves keep one time"); assert.equal(Math.max(...all.map((f) => f[2])), FALL_DUST.px);
  assert.ok(FALL_DUST.wide <= 1.7 && FALL_DUST.ms <= 650); assert.ok(bodies(Math.max(...all.map((f) => f[5]))) < 1, "no mushroom cloud: the old one stood three bodies wide and two high");
  assert.ok(bodies(Math.max(...front.map((f) => f[5]))) < 0.35, "what lies before the body never covers it");
});
