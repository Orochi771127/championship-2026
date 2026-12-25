// The normal battle's real move atlas on a renderer that only remembers what is on screen (shared by the wave and dust tests).
import fs from "node:fs";
import { createAutoMoveAtlas } from "../../src/championship/presentation/battleFx/autoMoveAtlas.js";

const PACKS = "assets/production/data-arena/pb-pixel-parts/", NAMES = ["fall-dust", "crown-wave", "clear-hit"];

export async function realAtlas(t, { reducedMotion = false, plainHits = true } = {}) {
  const saved = { document: globalThis.document, fetch: globalThis.fetch, createImageBitmap: globalThis.createImageBitmap, Image: globalThis.Image };
  t.after(() => { for (const [key, value] of Object.entries(saved)) if (value === undefined) delete globalThis[key]; else globalThis[key] = value; });
  globalThis.document = { baseURI: "https://battle.test/" };
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.Image = class { decode() { return Promise.resolve(); } };
  globalThis.fetch = async (url) => { const path = new URL(url).pathname.slice(1), json = path.endsWith(".json");
    return { ok: true, headers: { get: () => (json ? "application/json" : "image/png") }, blob: async () => null, json: async () => JSON.parse(fs.readFileSync(path, "utf8")) }; };
  // Which clip a picture is: its place on the sheet, looked up in the packs.
  const clips = new Map();
  for (const pack of NAMES) { const data = JSON.parse(fs.readFileSync(`${PACKS}${pack}.json`, "utf8")); for (const [clip, ids] of Object.entries(data.clips)) for (const id of ids) clips.set(`${pack}:${data.frames[id].slice(0, 4)}`, `${pack}/${clip}`); }
  class Rectangle { constructor(...at) { this.at = at; } }
  class Texture { static from() { return new Texture(); } constructor({ frame } = {}) { this.frame = frame; this.source = {}; } destroy() {} }
  class Sprite { constructor(texture) { this.texture = texture; this.visible = true; } position = { set: (x, y) => Object.assign(this, { x, y }) }; pivot = { set() {} }; anchor = { set() {} }; scale = { set: (x, y = x) => Object.assign(this, { sx: x, sy: y }) }; destroy() {} }
  const layer = () => { const live = new Set(); return { live, addChild: (s) => live.add(s), removeChild: (s) => live.delete(s) }; }, layers = { front: layer(), ground: layer() };
  const player = createAutoMoveAtlas({ PIXI: { Texture, Rectangle, ImageSource: Texture, Sprite }, front: layers.front, ground: layers.ground, reducedMotion, plainHits });
  const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve)); };
  await settle();
  return {
    player, settle,
    step: ({ view = {}, bodies, dt = 1000 / 60, events = [], held = false }) => player.update({ ...view, nativeLifecycle: { effectActors: [], active: [], ...view.nativeLifecycle } }, { x: 0, y: 0 }, 1, dt, events, bodies, held),
    shown: (name) => [...layers[name].live].filter((s) => s.visible).map((s) => ({ x: s.x, y: s.y, sx: s.sx, clip: NAMES.map((pack) => clips.get(`${pack}:${s.texture.frame?.at}`)).find(Boolean) })).filter((s) => s.clip)
  };
}
