// Owner 2026-12-22: 「應該只需要挑那些特效不明顯的就好了，然後原本做的就不錯的就不要去改他了」. The table in
// dataArenaPbReadableMoves.js has a row only for a move whose own effect was too small to see or did not fit its name.
// These cases hold what it may and may not do: every part it names exists, it changes pictures only, and every move
// without a row is drawn exactly as before.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { READABLE_MOVES } from "../src/championship/presentation/dataArena/dataArenaPbReadableMoves.js";
import { READABLE_PACKS, createReadableEffects, mergeReadable, readablePart, readableSlow } from "../src/championship/presentation/dataArena/dataArenaPbReadableInk.js";
import { MOVE_SHOWS } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";
import { createPbPartLibrary } from "../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js";
import { PB324_MOVES } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { relayMove } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { speedStageMultiplier, statStageMultiplier } from "../src/championship/modes/dataArena/dataArenaTacticalArts.js";
import { PB324_DESC_I18N, PB324_DESC_ZH, PB324_MOVE_ZH } from "../src/championship/text/dataArenaPb324Text.js";

const ART = "assets/production/data-arena/pb-pixel-parts/", packs = new Map();
const pack = (name) => { if (!packs.has(name)) packs.set(name, JSON.parse(fs.readFileSync(`${ART}${name}.json`, "utf8"))); return packs.get(name); };
const clipsOf = (part) => { const [name, clip] = part.split("/"); return (clip.includes("*") ? ["start", "loop", "end"].map((stage) => clip.replace("*", stage)) : [clip]).map((each) => [name, each]); };
const rowsOf = (move) => Object.entries(move).filter(([, rows]) => Array.isArray(rows)).flatMap(([, rows]) => rows);
const OPTIONS = new Set(["at", "on", "f", "q", "qs", "x", "y", "r0", "r1", "flat", "spin", "phase", "radial", "front", "n", "gap", "each", "fan", "go", "up", "fall", "land", "aim", "face", "alt",
  "from", "to", "pop", "grow", "loop", "still", "open", "under", "tint", "a", "rot", "turn", "sx", "sy", "beam", "bare", "range", "jet", "tile", "path", "wave", "once", "only", "not", "of", "final"]);

test("every row names a catalogued move, a drawn part that exists and options the painter knows", () => {
  const known = new Set(PB324_MOVES.map((move) => move.id)), problems = [];
  for (const [id, move] of Object.entries(READABLE_MOVES)) {
    if (!known.has(id)) problems.push(`${id} is not a move`);
    for (const [part, scale, options = {}] of rowsOf(move)) {
      for (const [name, clip] of clipsOf(part)) if (!pack(name).clips[clip]?.length) problems.push(`${id}: ${name}/${clip}`);
      if (!(scale > 0 && scale < 5)) problems.push(`${id}: ${part} at ${scale}`);
      for (const key of Object.keys(options)) if (!OPTIONS.has(key)) problems.push(`${id}: ${part} asks for ${key}`);
    }
    for (const change of Object.values(move.boost ?? {})) if (change?.as) for (const [name, clip] of clipsOf(change.as)) if (!pack(name).clips[clip]?.length) problems.push(`${id}: ${name}/${clip}`);
  }
  assert.deepEqual(problems, []);
});

test("a part the older script draws is only resized, tinted, swapped or left out", () => {
  // Each name in `boost` must be a clip of that move's own packs: a typo would silently change nothing.
  const library = createPbPartLibrary({}, null, null), problems = [];
  for (const [id, move] of Object.entries(READABLE_MOVES)) for (const clip of Object.keys(move.boost ?? {})) {
    if (clip !== "*" && !library.packsOf(id).some((name) => pack(name).clips[clip])) problems.push(`${id}: ${clip}`);
  }
  assert.deepEqual(problems, []);
  const calls = [], draw = (...call) => { calls.push(call); return true; };
  readablePart("pb-215", draw)("psion", "spindle", 0.2, 5, 6, { rotation: 1, scale: 1 });
  assert.deepEqual(calls.pop(), ["psion", "spindle", 0.2, 5, 6, { rotation: 1, scale: READABLE_MOVES["pb-215"].boost.spindle }], "same place, moment and turn");
  assert.equal(readablePart("pb-046", draw)("normal-ink", "claw", 0, 0, 0, {}), true, "a part that is left out counts as drawn, so no code shape takes its place");
  assert.equal(calls.length, 0);
});

test("a move that was already good has no row, and without a row nothing about it changes", () => {
  const rows = new Set(Object.keys(READABLE_MOVES)), draw = () => true, { effects } = stage();
  assert.ok(!rows.has("pb-100"), "噴射火焰: 「做得還蠻好的，就不需要改了」");
  assert.ok(!rows.has("pb-060"), "火流星雨: 「之前的比較好」");
  const untouched = PB324_MOVES.map((move) => move.id).filter((id) => !rows.has(id));
  assert.equal(untouched.length, PB324_MOVES.length - rows.size);
  // Two in three until 2026-12-28, when the Owner had the moves redrawn whose name could not be seen.
  assert.ok(untouched.length > rows.size, "most moves keep the look they had");
  for (const id of untouched) {
    assert.equal(readablePart(id, draw), draw, id);
    assert.equal(readableSlow(id), 1, id);
    // A move with several shows (dataArenaMoveVariants.js) draws itself and has cases of its own.
    if (MOVE_SHOWS[id]) continue;
    assert.equal(READABLE_PACKS[id], undefined, id);
    assert.equal(effects[id], undefined, id);
  }
});

test("the layer only draws: it reads no rule and sends nothing back to the fight", () => {
  for (const file of ["dataArenaPbReadableInk.js", "dataArenaPbReadableMoves.js", "dataArenaBeamDress.js", "dataArenaBrawl.js"]) {
    const source = fs.readFileSync(`src/championship/presentation/dataArena/${file}`, "utf8");
    for (const [, from] of source.matchAll(/from "([^"]+)"/g)) assert.match(from, /^\.\/dataArenaPb|^\.\/dataArenaPixelJets|^\.\/dataArenaMoveVariants|^\.\/dataArenaBeamDress/, `${file} reads ${from}`);
  }
});

function stage() {
  const heroes = [], drawn = [];
  const effects = createReadableEffects((life, draw) => heroes.push({ life, draw, age: 0 }));
  const g = { part: (name, clip, phase, x, y, options) => { drawn.push({ name, clip, phase, x, y, ...options }); return true; }, top: {}, add: {}, under: {} };
  const play = (seconds, step = 1 / 60) => { for (let time = 0; time < seconds; time += step) for (const hero of heroes) { hero.age += step; if (hero.age < hero.life) hero.draw(hero, hero.age / hero.life, step, g); } return drawn; };
  return { effects, heroes, drawn, play };
}
const caster = () => ({ x: 200, y: 200, footY: 236 }), foe = () => ({ x: 360, y: 200, footY: 236 });

test("雷電連拳 gathers lightning on the fist, then lands a run of punches", () => {
  const { effects, drawn, play } = stage(), script = effects["pb-203"].script;
  script.cast({ x: 200, y: 200, follow: caster, foe, angle: 0, windup: 0.3 });
  play(0.3);
  assert.ok(drawn.some((part) => part.clip.startsWith("fist-")) && drawn.some((part) => part.clip.startsWith("bolt-")), "a charged fist");
  assert.ok(drawn.every((part) => part.x < 330), "beside the caster");
  drawn.length = 0;
  script.hit({ x: 360, y: 200, groundY: 236, angle: 0, follow: foe, caster, hitIndex: 0 });
  play(1);
  const beats = new Set(drawn.filter((part) => part.clip === "punch").map((part) => Math.round(part.y)));
  assert.ok(beats.size >= 4, "four punches, each at a height of its own");
});

test("凝視光束 opens an eye over the caster and the eye fires a beam that reaches the foe", () => {
  const { effects, drawn, play } = stage(), script = effects["pb-114"].script;
  script.cast({ x: 200, y: 200, follow: caster, foe, angle: 0, windup: 0.3 });
  play(0.3);
  assert.ok(drawn.some((part) => part.clip.startsWith("eye-") && part.y < 170));
  drawn.length = 0;
  script.release({ x: 200, y: 200, follow: caster, foe, angle: 0 });
  play(0.4);
  const beam = drawn.filter((part) => part.name === "kit-beam");
  assert.ok(beam.some((part) => part.clip.startsWith("impact-") && Math.abs(part.x - 360) < 2 && Math.abs(part.y - 200) < 2), "it ends on the foe");
  assert.ok(beam.some((part) => part.clip.startsWith("muzzle-") && part.y < 170), "it starts at the eye");
});

test("a flyer's ice ray slants down to a foe on the ground, and passes one that stepped aside", () => {
  const far = (at) => { // how far the ray's last tile starts from the flyer, and how high it is there
    const { effects, drawn, play } = stage(), flyer = () => ({ x: 200, y: 150, footY: 236 });
    effects["pb-113"].script.release({ x: 200, y: 150, follow: flyer, foe: () => at, angle: 0 }); play(0.4);
    const ray = drawn.filter((part) => part.name === "rime-fangs" && part.clip.startsWith("ray-")).slice(-12), last = ray.reduce((a, b) => (b.x > a.x ? b : a));
    return last;
  };
  for (const [name, at] of [["the partner", { x: 420, y: 206, footY: 236 }], ["the ice in its way", { x: 420, y: 206, footY: 238 }]]) { const end = far(at); assert.ok(end.x < 420 && end.x > 330 && end.y > 175, `${name}: ${end.x}, ${end.y}`); }
  const aside = far({ x: 420, y: 296, footY: 326 }); assert.ok(aside.x > 480 && Math.abs(aside.y - 150) < 2, "a foe 90 px aside is not followed");
});

test("the drops of 吸血蟲落 leave the struck foe and reach the caster", () => {
  const { effects, drawn, play } = stage();
  effects["pb-161"].script.hit({ x: 360, y: 200, groundY: 236, angle: 0, follow: foe, caster, hitIndex: 0 });
  play(0.6);
  const xs = drawn.filter((part) => part.clip === "vital-drop").map((part) => part.x);
  assert.ok(xs[0] > 340, "the first drop starts on the foe");
  assert.ok(Math.min(...xs) < 220, "the drops reach the caster");
});

test("a dash that is over takes its picture along: the next dash starts clean", () => {
  for (const id of ["pb-059", "pb-124", "pb-220", "pb-289"]) {
    const { effects, drawn, play } = stage(); let dashing = true;
    effects[id].script.release({ x: 200, y: 200, follow: () => (dashing ? caster() : null), foe, angle: 0 });
    play(0.2); assert.ok(drawn.length, id); dashing = false; play(0.05);
    drawn.length = 0; dashing = true; play(0.3);
    assert.equal(drawn.length, 0, `${id} came back on the next dash`);
  }
});

test("a phase replaces the older one, adds to it, or stands alone", () => {
  const seen = [], older = (name) => () => { seen.push(name); };
  const base = { cast: older("cast"), release: older("release"), hit: older("hit"), area: older("area") };
  const mine = (name) => () => { seen.push(`new ${name}`); };
  const merged = mergeReadable(base, { script: { release: mine("release"), hit: mine("hit") }, added: new Set(["hit"]) });
  for (const phase of ["cast", "release", "hit", "area"]) merged[phase]({});
  assert.deepEqual(seen, ["cast", "new release", "hit", "new hit", "area"]);
  const { effects } = stage();
  assert.equal(effects["pb-005"].script.bloom.length, 0, "a gain drawn whole mutes the older gain");
  assert.equal(effects["pb-114"].solo, true);
});

test("the sheets a row draws with load with its move, and only with it", () => {
  const library = createPbPartLibrary({}, null, null);
  for (const [id, extra] of Object.entries(READABLE_PACKS)) for (const name of extra) assert.ok(library.packsOf(id).includes(name), `${id} loads ${name}`);
  assert.ok(!library.packsOf("pb-100").some((name) => name.startsWith("kit-")));
});

test("the new sheets are recorded as original work", () => {
  const sources = JSON.parse(fs.readFileSync("tests/fixtures/pb-pixel-parts-sources.v1.json", "utf8"));
  const kits = fs.readdirSync(ART).filter((name) => /^kit-.*\.json$/.test(name)).map((name) => name.slice(0, -5));
  assert.equal(kits.length, 10);
  for (const name of kits) assert.equal(sources[name]?.rightsStatus, "ORIGINAL_CREATED", name);
});

// The old lines were 25 archetype templates handed to 326 moves, so a move that heals nobody could say it heals.
test("what a move's line says is what its rules do", () => {
  // Owner 2026-12-22 on 「速度 +1」: 「我真的不知道是加跑數嗎？」 So a line gives the per cent the rules really use.
  const word = { atk: "造成的傷害", def: "受到的傷害", spd: "移動速度", specialAttack: "特攻招式傷害", specialDefense: "受到的特攻招式傷害" };
  const percent = (stat, n) => Math.round(((stat === "spd" ? speedStageMultiplier(n) : /^def|Defense/.test(stat) ? 1 / statStageMultiplier(n) : statStageMultiplier(n)) - 1) * 100);
  const says = { foeAttack: () => /造成的傷害 -20%/, sleep: (n) => new RegExp(`睡著 ${n} 秒`), confuse: (n) => new RegExp(`混亂 ${n} 秒`), rest: (n) => new RegExp(`會睡 ${n} 秒`), lockOn: (n) => new RegExp(`${n} 秒內的下一招`),
    regenShare: (n) => new RegExp(`每秒回復 ${n * 100}% 生命`), heal: (n) => new RegExp(`回復 ${n * 100}% 生命`), weather: (kind) => ({ RAIN: /下雨 18 秒/, SAND: /沙暴 18 秒/ })[kind], wish: () => /下一隻上場的拍檔生命全滿/, shareHp: () => /平分/, trap: () => /浮石/, decoy: () => /替身/ };
  for (const move of PB324_MOVES) {
    const rule = relayMove(move.id, Boolean(move.ultimate)), line = PB324_DESC_ZH[move.id], name = `${move.id} ${line}`;
    assert.equal(/回復 30% 生命/.test(line), Boolean(rule.selfHeal), name);
    assert.equal(/擋下攻擊|格擋攻擊/.test(line), rule.type === "BARRIER", name);
    if (rule.comboHits > 1) assert.ok(!/打一擊|咬一口/.test(line), name);
    if (/ \d+ (下|口)/.test(line)) assert.equal(rule.type, "LUNGE", name);
    if (rule.type === "NOVA" && !rule.damage && !rule.selfHeal) for (const [stat, amount] of Object.entries(rule.selfBuff ?? {})) if (amount) {
      const change = percent(stat, amount), text = `${word[stat]} ${change > 0 ? "+" : ""}${change}%`;
      if (move.id !== "pb-036" || !stat.startsWith("special")) assert.ok(line.includes(text), `${name} lacks ${text}`);
    }
    for (const [key, value] of Object.entries(rule.support ?? {})) if (says[key]) assert.match(line, says[key](value), name);
    if (rule.onHit?.sleep) assert.match(line, says.sleep(rule.onHit.sleep), name);
    assert.doesNotMatch(line, /[+-]\d+(?![\d%])/, `${name}: a bare step says nothing`);
  }
});

test("every line is translated, none is left over, and no two names share the same characters", () => {
  const lines = new Set(Object.values(PB324_DESC_ZH));
  assert.deepEqual([...lines].filter((line) => ["en", "ja", "th", "vi"].some((locale) => !PB324_DESC_I18N[line]?.[locale])), []);
  assert.deepEqual(Object.keys(PB324_DESC_I18N).filter((line) => !lines.has(line)), []);
  const seen = new Map();
  for (const [id, name] of Object.entries(PB324_MOVE_ZH)) {
    const key = [...name].sort().join("");
    assert.ok(!seen.has(key), `${id} ${name} reads like ${seen.get(key)}`);
    seen.set(key, `${id} ${name}`);
  }
});
