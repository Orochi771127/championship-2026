// Owner 2026-12-28: twelve 3v3 moves whose name could not be seen were drawn anew. Each of them has to show the thing it is
// named after, in every one of the eight directions, without a rule of the fight being touched.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createReadableEffects } from "../src/championship/presentation/dataArena/dataArenaPbReadableInk.js";
import { MOVE_SHOWS, createMoveShowEffects, resetMoveShows, setNextMoveShow } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";
import { createPbPartLibrary } from "../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js";

const PACKS = ["sweep-tails", "beat-wings", "wrath-orb", "rime-fangs", "turning-tides", "swift-fists"], STEP = 1 / 60;
const read = (path) => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const HEADINGS = Array.from({ length: 8 }, (_, i) => i * Math.PI / 4);

function stage(make, angle) {
  const heroes = [], drawn = [], me = { x: 400, y: 400, footY: 436 }, foe = { x: 400 + 160 * Math.cos(angle), y: 400 + 160 * Math.sin(angle), footY: 436 + 160 * Math.sin(angle) };
  const effects = make((life, draw) => heroes.push({ life, draw, age: 0 })), tool = new Proxy({}, { get: (_, key) => () => tool });
  const g = { top: tool, under: tool, add: tool, part: (pack, clip, t, x, y, o = {}) => { drawn.push({ pack, clip, t, x, y, ...o }); return true; } };
  const play = (seconds) => { for (let time = 0; time < seconds; time += STEP) for (const hero of [...heroes]) { hero.age += STEP; if (hero.age < hero.life) hero.draw(hero, hero.age / hero.life, STEP, g); } return drawn; };
  return { effects, drawn, play, me, foe };
}
/** One cast of a move of the table, with every moment the arena reports for its kind. */
function cast(id, angle, { fallen = false } = {}) {
  const it = stage(createReadableEffects, angle), { script } = it.effects[id], follow = () => it.me, foe = () => it.foe;
  script.cast?.({ x: 400, y: 400, follow, foe, angle, windup: 0.3 }); it.play(0.3);
  script.release?.({ x: 400, y: 400, follow: fallen ? () => null : follow, foe, angle }); it.play(0.4);
  if (!fallen) for (const hitIndex of [0, 1]) script.hit?.({ x: it.foe.x, y: it.foe.y, groundY: it.foe.footY, angle, follow: foe, caster: follow, hitIndex, final: hitIndex === 1 });
  script.burst?.({ x: it.foe.x, y: it.foe.footY, angle }); it.play(1);
  return it.drawn;
}

test("each of the ten moves of the table shows what it is named after, whichever way it is cast", () => {
  const names = { "pb-153": ["steel-raise", "steel-sweep"], "pb-012": ["water-raise", "water-sweep"], "pb-075": ["wings-open", "wing-beat"], "pb-144": ["gape-front", "snap-front"], "pb-113": ["ray-loop", "rime-bloom"],
    "pb-092": ["orb-grow", "comet", "wrath-blast"], "pb-103": ["flip-wheel", "flip-heel"], "pb-170": ["mach-fist", "mach-hit"], "pb-222": ["gale-rear", "gale-front"] };
  const missing = [];
  for (const [id, clips] of Object.entries(names)) for (const angle of HEADINGS) {
    const seen = new Set(cast(id, angle).filter((part) => PACKS.includes(part.pack)).map((part) => part.clip));
    for (const clip of clips) if (!seen.has(clip)) missing.push(`${id} ${clip} at ${angle.toFixed(2)}`);
  }
  assert.deepEqual(missing, []);
  assert.ok(cast("pb-129", 0, { fallen: true }).some((part) => part.clip === "prayer"), "治癒祈願: its partner has fallen by then, and the prayer still stands over it");
});

test("a tail, a wing and a fist point where the blow goes, and are never upside down", () => {
  for (const [id, clip] of [["pb-153", "steel-sweep"], ["pb-012", "water-sweep"], ["pb-170", "mach-hit"], ["pb-092", "comet"]]) for (const angle of HEADINGS) {
    const part = cast(id, angle).find((each) => each.clip === clip), way = (part.rotation ?? 0) + (part.flip < 0 ? Math.PI : 0);
    assert.ok(Math.cos(way - angle) > 0.99, `${clip} at ${angle.toFixed(2)}`);
    assert.ok(Math.cos(part.rotation) > -0.01, `${clip} stands on its head at ${angle.toFixed(2)}`);
  }
});

test("a swinging tail comes to its end where the body last stood, also when the blow has ended the action", () => {
  const it = stage(createReadableEffects, 0); let here = true;
  it.effects["pb-153"].script.release({ x: 400, y: 400, follow: () => here ? it.me : null, foe: () => it.foe, angle: 0 });
  it.play(0.1); here = false; it.drawn.length = 0; it.play(0.4);
  assert.ok(it.drawn.length > 10 && it.drawn.every((part) => part.x === 400 && part.y === 400));
  const other = stage(createReadableEffects, 0); other.effects["pb-103"].script.release({ x: 400, y: 400, follow: () => null, foe: () => other.foe, angle: 0 });
  assert.equal(other.play(0.4).length, 0, "the others still end with the action");
});

test("a dash keeps its picture until the blow lands on a foe far away", () => {
  for (const [id, clip, lands] of [["pb-170", "mach-fist", 0.27], ["pb-075", "wings-open", 0.3], ["pb-103", "flip-wheel", 0.95]]) {
    const it = stage(createReadableEffects, 0);
    it.effects[id].script.release({ x: 400, y: 400, follow: () => it.me, foe: () => it.foe, angle: 0 });
    it.play(lands - 0.02); it.drawn.length = 0; it.play(0.02);
    assert.ok(it.drawn.some((part) => part.clip === clip), id);
  }
});

test("大漩渦 and 泥水巨浪 show a whirlpool and a wave in all three of their shows", () => {
  for (const [id, clip, shots] of [["pb-316", "whirlpool", 4], ["pb-187", "mud-wave", 1]]) for (const name of Object.keys(MOVE_SHOWS[id].shows).filter((key) => Number.isNaN(Number(key))).concat(MOVE_SHOWS[id].shows).filter((key, i, all) => typeof key === "string" && all.indexOf(key) === i)) for (const angle of [0, Math.PI / 2, Math.PI]) {
    resetMoveShows(); setNextMoveShow(name);
    const it = stage((live) => createMoveShowEffects(live), angle), script = it.effects[id], at = (body, more = {}) => () => ({ ...body, height: 88, ...more }), who = { casterId: 7, actionId: 3 };
    script.cast({ x: 400, y: 400, follow: at(it.me, who), foe: at(it.foe), angle, windup: 0.3 }); it.play(0.3);
    script.release?.({ follow: at(it.me, who), foe: at(it.foe), angle });
    script.projectile?.({ angle, life: 1, follow: at({ x: it.foe.x - 40 * Math.cos(angle), y: it.foe.y - 40 * Math.sin(angle), footY: it.foe.footY }, { ...who, angle, burstIndex: 0 }) }); it.play(0.1);
    for (let i = 0; i < shots; i++) { script.hit({ x: it.foe.x, y: it.foe.y, groundY: it.foe.footY, angle, final: i === shots - 1, caster: at(it.me, who) }); it.play(0.15); }
    it.play(0.6);
    assert.ok(it.drawn.some((part) => part.pack === "turning-tides" && part.clip === clip), `${id} ${name} at ${angle.toFixed(2)}`);
  }
});

test("the new sheets load with their own moves only, and the site may ship them", async () => {
  const { assertPublicBytes } = await import("../scripts/lib/public-runtime-boundary.mjs"), library = createPbPartLibrary({}, null, null);
  const list = read("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json").files, inputs = read("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json").publicPlaytest.files;
  for (const pack of PACKS) for (const kind of ["json", "png", "webp"]) {
    const path = `assets/production/data-arena/pb-pixel-parts/${pack}.${kind}`, row = list.find((file) => file.path === path);
    assert.ok(row && inputs.some((file) => file.path === path && file.sha256 === row.sha256), path);
    if (kind === "json") assert.doesNotThrow(() => assertPublicBytes(path, fs.readFileSync(new URL(`../${path}`, import.meta.url)), row), path);
  }
  const owner = { "sweep-tails": ["pb-153", "pb-012"], "beat-wings": ["pb-075"], "wrath-orb": ["pb-092"], "rime-fangs": ["pb-113", "pb-144"], "turning-tides": ["pb-103", "pb-187", "pb-316"], "swift-fists": ["pb-170", "pb-222"] };
  for (const [pack, ids] of Object.entries(owner)) for (const id of ids) assert.ok(library.packsOf(id).includes(pack), `${id} loads ${pack}`);
  for (const pack of PACKS) assert.ok(!library.packsOf("pb-100").includes(pack));
});
