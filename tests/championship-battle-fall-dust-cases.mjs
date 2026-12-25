// A knockout in the normal battle (Owner 2026-12-25: "超大一塊 … 反而像爆炸炸到"): no burst at the last blow; the body
// drops, and only when it meets the floor does a small cloud of dust pop up around it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createBattleFxLayer, fallWeight } from "../src/championship/presentation/battleFx/battleFxLayer.js";
import { FALL_DUST } from "../src/championship/presentation/battleFx/autoMoveAtlas.js";
import { realAtlas } from "./helpers/auto-atlas.mjs";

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
/** One knockout of slot 1. heights: [ms of the battle from the blow, native pixels off the floor]; stands: [from, to] = the battle stands still for that long. */
function fall({ heights = [[0, 0]], pausedUntil = 0, stands = [0, 0], reducedMotion = false, atlas = true, revivedAt = Infinity, ms = 2600, size = [60, 40] } = {}) {
  const PIXI = fakePixi(), before = globalThis.document, gradient = { addColorStop() {} };
  const context = { createRadialGradient: () => gradient, fillRect() {}, translate() {}, scale() {}, beginPath() {}, arc() {}, fill() {} };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
  let now = 0, fought = 0, frame = 0; const settled = [], shakes = [], squashes = [], puffs = [];
  const lift = () => heights.filter(([at]) => at <= fought).at(-1)[1];
  const body = () => ({ slot: 1, x: 150, y: 100 - lift(), groundY: 100, top: 100 - size[1] - lift(), height: size[1], width: size[0], facing: -1, team: 1, liftNative: lift(), down: now < revivedAt });
  const ctx = { artRect: { x: 0, y: 0, width: 300, height: 200 }, nativeScale: 1, localTeam: 0, viewport: { width: 300, height: 200 }, opponentsOf: () => [0],
    slotInfo: (slot) => (slot === 1 ? body() : null), camera: { zoom: 1, x: 0, y: 0, director: { shake: (v) => shakes.push([now, v]), sequence() {}, slowMo() {} } },
    autoMoveAtlas: { ownsActor: () => false, ownsContact: () => false, body: () => null, settle: (info, weight) => { settled.push([now, info, weight, fought]); return atlas; } } };
  try {
    const layer = createBattleFxLayer({ PIXI, worldBack: new PIXI.Container(), worldFront: new PIXI.Container(), screen: new PIXI.Container(), juicy: true, reducedMotion,
      describeMove: () => null, moveNameOf: () => "", nameOfSlot: () => "" });
    for (let first = true; now <= ms; now += 16, first = false) {
      if (now < stands[0] || now >= stands[1]) { fought += first ? 0 : 16; if (now >= pausedUntil) frame++; }
      const view = { clock: { frames: frame }, combatants: [], impactEffects: [], nativeLifecycle: { effectActors: [], active: [], timing: { pause: now < pausedUntil ? 30 : 0 } } };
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

test("while the battle stands still (another special, a room battle that waits) the dust waits with the body", () => {
  const stand = (from, long) => fall({ heights: THROWN, pausedUntil: 640, stands: [from, from + long], ms: 2600 + long }).settled;
  for (const [from, what] of [[660, "still on its feet"], [1000, "in the air"]]) for (const long of [3000, 12000]) {
    const settled = stand(from, long); assert.equal(settled.length, 1, `${what}, ${long} ms`);
    assert.ok(settled[0][3] >= 1200 && settled[0][3] <= 1232, `${what}, ${long} ms: at the landing, not at ${settled[0][3]}`);
  }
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

test("each partner has the dust of its own size: a hatchling a puff, a giant a thud that shakes the ground (Owner 2026-12-25)", () => {
  // The ends and the middle of the size table (10, 20 and 27 native pixels on the field), at a native scale of 1.
  const drop = (n) => { const r = fall({ heights: THROWN, pausedUntil: 640, size: [n, n] }); return { weight: r.settled[0][2], shake: r.shakes[0][1] }; };
  const [small, middle, large] = [10, 20, 27].map(drop);
  assert.equal(middle.weight, 1); assert.ok(small.weight === 0.5 && large.weight > 1.3); assert.ok(small.shake < middle.shake * 0.5 && large.shake > middle.shake * 1.4);
  assert.equal(fallWeight({ width: 80, height: 80 }, 4), 1, "the screen's own scale does not make a partner heavier");
  const cloudFor = (w) => FALL_DUST.sizes.find((size) => w <= size.upTo).name;
  assert.deepEqual([small, middle, large].map((d) => cloudFor(d.weight)), ["s", "m", "l"]);
  // stage-body-size: extra small 0.75, humanoid 0.88, standard 1, large 1.15, giant 1.35, each with 5 % either way.
  for (const [factor, name] of [[0.75, "s"], [0.88, "m"], [1, "m"], [1.15, "l"], [1.35, "l"]]) for (const vary of [0.95, 1.05]) assert.equal(cloudFor(factor * vary), name, String(factor * vary));
});

test("the clouds stay small beside the body: each has a back and a front, and none is the old explosion", () => {
  const data = JSON.parse(fs.readFileSync(`assets/production/data-arena/pb-pixel-parts/${FALL_DUST.pack}.json`, "utf8")), most = (list, k) => Math.max(...list.map((f) => f[k]));
  let before = 0;
  for (const { name, px } of FALL_DUST.sizes) {
    const [back, front] = ["back", "front"].map((half) => data.clips[`${half}-${name}`].map((f) => data.frames[f])), bodies = (n) => n * FALL_DUST.wide / px;
    assert.equal(back.length, front.length, "both halves keep one time"); assert.equal(Math.max(most(back, 2), most(front, 2)), px, name);
    assert.ok(bodies(most(back, 5)) < 1.15, `${name}: ${bodies(most(back, 5))} bodies high; the old cloud stood three wide and two high`);
    assert.ok(bodies(most(front, 5)) < 0.4, `${name}: what lies before the body never covers it`);
    assert.ok(px > before * 1.3, "a larger body has a larger picture, not the same one stretched"); before = px;
  }
  assert.ok(FALL_DUST.wide <= 1.7 && FALL_DUST.ms <= 650);
});

test("the atlas shows the cloud of the body's size, one half behind the fighters and one before them, and takes it away", async (t) => {
  const { player, step, shown } = await realAtlas(t), widths = [];
  for (const [weight, name] of [[0.5, "s"], [1, "m"], [1.35, "l"]]) {
    const body = { slot: 3, x: 200, y: 100, groundY: 100, top: 20, width: 80, height: 80, down: true, team: 1 }, bodies = new Map([[3, body]]);
    assert.equal(player.settle(body, weight), true); step({ bodies, dt: 0 }); step({ bodies, dt: 150 });
    for (const [layer, half] of [["ground", "back"], ["front", "front"]]) assert.deepEqual(shown(layer).map((s) => s.clip), [`fall-dust/${half}-${name}`], `${name} ${half}`);
    widths.push(shown("ground")[0].sx);
    for (let i = 0; i < 20; i++) step({ bodies, dt: 50 });
    assert.equal(shown("ground").length + shown("front").length, 0, "nothing stays");
  }
  assert.ok(widths[0] > widths[1] && widths[1] > widths[2], "each picture is drawn to the body, not stretched from one");
});

test("the public list names every field of the three new packs, so the site can be built", async () => {
  const { assertPublicBytes } = await import("../scripts/lib/public-runtime-boundary.mjs");
  const list = JSON.parse(fs.readFileSync(new URL("../docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json", import.meta.url), "utf8"));
  for (const pack of ["fall-dust", "great-wave", "crown-wave"]) {
    const path = `assets/production/data-arena/pb-pixel-parts/${pack}.json`, row = list.files.find((file) => file.path === path);
    assert.doesNotThrow(() => assertPublicBytes(path, fs.readFileSync(new URL(`../${path}`, import.meta.url)), row), pack);
  }
});
