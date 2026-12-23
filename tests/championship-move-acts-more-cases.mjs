// Owner 2026-12-24: 「好」 to the 67 moves that needed it most (18 that never turned, 49 that hardly turned), three shows each.
// What every show owes the fight: its parts exist, it is at the foe when the blow counts, a shot that meets nobody comes
// down on the floor, it is right in all eight directions although it is written once, it ends, and it crowds nothing out.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { relayMove } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { actionToFinish } from "../src/championship/presentation/dataArena/dataArenaMoveChoreography.js";
import { createPbPartLibrary } from "../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js";
import { MOVE_CARDS, MOVE_SHOWS, createMoveShowEffects, moveShow, resetMoveShows, sampleShowBody, setNextMoveShow } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";

const STEP = 1 / 60, HEIGHT = 74, DIRECTIONS = Array.from({ length: 8 }, (_, i) => i * Math.PI / 4), PARTS = "assets/production/data-arena/pb-pixel-parts/";
const all = Object.entries(MOVE_CARDS).filter(([id]) => !process.env.ONLY || process.env.ONLY.split(",").includes(id.slice(3)));
// One move at a time: what its casts drew is thrown away before the next move, or 67 of them fill the memory.
let cards = all, every = [];
const checks = [], check = (title, run) => checks.push([title, run]);
const library = createPbPartLibrary({}, null, null), clips = new Map();
const clipsOf = (pack) => clips.get(pack) ?? clips.set(pack, new Set(Object.keys(JSON.parse(fs.readFileSync(`${PARTS}${pack}.json`, "utf8")).clips))).get(pack);
// The way in and the moment of the blow, as measured in the arena (23 December, foe 230 away); seconds after the button.
const HIGH = new Set(["pb-243", "pb-257", "pb-301", "pb-272", "pb-296", "pb-310", "pb-313", "pb-316"]), VOLLEY = { "pb-009": [6, 0.2], "pb-115": [5, 0.13], "pb-199": [5, 0.09], "pb-242": [4, 0.17], "pb-313": [5, 0.15], "pb-316": [4, 0.23] };
const BEHIND = 49, blend = new Map();
/** Goes through all three shows before it fails, so one run names everything that is wrong. */
const collect = (run) => () => { const wrong = new Set(); run((ok, message) => { if (!ok) wrong.add(message); }); assert.equal(wrong.size, 0, `\n${[...wrong].join("\n")}\n`); };

/** Plays one cast the way the arena does and writes down everything that is drawn and how the body stands. */
function play(id, name, { angle = 0, gap = 210, miss = false, named = true, acted = true } = {}) {
  const key = [id, name, angle, gap, miss, named, acted].join(); if (blend.has(key)) return blend.get(key);
  const move = relayMove(id, false), kind = MOVE_CARDS[id].kind, c = Math.cos(angle), s = Math.sin(angle), effects = [], frames = [], hitTimes = [], wrong = new Set();
  const packs = new Set([...library.packsOf(id), "shared-ink"]);
  const live = (life, draw) => effects.push({ life, draw, age: 0 }), script = createMoveShowEffects(live)[id];
  const me = { x: 600, y: 600, height: HEIGHT }, foe = miss ? null : { x: 600 + c * gap, y: 600 + s * gap, height: HEIGHT };
  const at = (b) => () => b && { x: b.x, y: b.y - HEIGHT * 0.42, footY: b.y, height: HEIGHT, ...(named && b === me ? { casterId: 7, actionId: 3 } : {}) };
  resetMoveShows(); setNextMoveShow(name);
  const action = { id: 3, moveId: id, windup: move.windup, startedAt: 0, releasedAt: null }, shots = [], combo = move.comboHits ?? [{}], [volley, apart] = VOLLEY[id] ?? [1, 0];
  let lunge = null, pending = null, left = move.distance ?? 0, due = [];
  const blow = (final) => script.hit({ x: foe.x, y: foe.y - (HIGH.has(id) ? 75 : 37), groundY: foe.y, angle, final, caster: at(me) });
  const contact = (time) => { let when = time; due = combo.map((hit, i) => ({ time: when += i ? hit.dt ?? 0.1 : 0, final: i === combo.length - 1 })); };
  script.cast({ x: me.x, y: me.y, follow: at(me), foe: at(foe), angle, windup: move.windup });
  for (let time = 0; time < 5; time += STEP) {
    if (action.releasedAt == null && time >= move.windup) {
      action.releasedAt = time;
      if (kind === "blink" && foe) { me.x = foe.x + c * BEHIND; me.y = foe.y + s * BEHIND; }
      script.release?.({ follow: at(me), foe: at(foe), angle });
      if (kind === "rush") lunge = {};
      if (kind === "blink" && foe) contact(time);
      if (id === "pb-067" || id === "pb-065") { const far = miss ? 240 : gap; script.beam({ followStart: () => ({ x: me.x + c * 30, y: me.y + s * 14 - 34 }), followEnd: () => ({ x: me.x + c * far, y: me.y + s * far - 34 }), durationSec: 0.7 }); if (foe) contact(time + 0.15); }
      if (id === "pb-234" && foe) contact(time + 0.18);
    }
    if (lunge && !pending) {
      me.x += c * move.speed * STEP; me.y += s * move.speed * STEP; left -= move.speed * STEP;
      if (foe && Math.hypot(foe.x - me.x, foe.y - me.y) < 58 || foe && (me.x - foe.x) * c + (me.y - foe.y) * s > 0) { me.x = foe.x - c * 56; me.y = foe.y - s * 56; if (move.strikeDelay) lunge.pending = pending = { timer: move.strikeDelay, total: move.strikeDelay }; else { lunge = null; contact(time); } }
      else if (left <= 0) lunge = null;
    } else if (lunge && pending && (pending.timer -= STEP) <= 0) { lunge = null; pending = null; contact(time); }
    if (kind === "shot" && action.releasedAt != null && !["pb-067", "pb-065", "pb-234"].includes(id)) for (let i = 0; i < volley; i++) {
      if (!shots[i] && time >= action.releasedAt + i * apart) {
        const shot = shots[i] = { x: me.x + c * 30, y: me.y + s * 30, gone: 0, dead: false };
        script.projectile?.({ angle, life: 1.2, follow: () => shot.dead ? null : { x: shot.x, y: shot.y - 26, footY: shot.y, angle, burstIndex: i, ...(named ? { casterId: 7, actionId: 3 } : {}) } });
      }
      const shot = shots[i]; if (!shot || shot.dead) continue;
      const speed = Math.min(move.speed, 1500); shot.x += c * speed * STEP; shot.y += s * speed * STEP; shot.gone += speed * STEP;
      if (foe && Math.hypot(foe.x - shot.x, foe.y - shot.y) < 36) { shot.dead = true; due.push({ time, final: i === volley - 1 }); }
      if (shot.gone > (move.range ?? 400)) shot.dead = true;
    }
    const parts = []; let orders = 0;
    const ink = new Proxy({}, { get: (_, tool) => (...n) => { if (tool === "fill" || tool === "stroke") orders++; n.forEach((v) => typeof v === "number" && assert.ok(Number.isFinite(v), `${id} ${name} ${String(tool)}`)); if (tool === "rect") parts.push({ clip: "ribbon", x: n[0] + n[2] / 2, y: n[1], size: n[2] * n[3] / 400 }); return ink; } });
    const g = { under: ink, top: ink, add: ink, part: (pack, clip, t, x, y, o = {}) => {
      for (const v of [t, x, y, o.scale ?? 1, o.scaleX ?? 1, o.scaleY ?? 1, o.rotation ?? 0, o.alpha ?? 1]) assert.ok(Number.isFinite(v), `${id} ${name} ${clip} at ${time}`);
      if (!packs.has(pack)) wrong.add(`${id} ${name} draws from ${pack}, which it never loads`); else if (!clipsOf(pack).has(clip)) wrong.add(`${id} ${name}: ${pack} has no ${clip}`);
      parts.push({ clip: `${pack}/${clip}`, x, y, size: 1 }); return true;
    } };
    const show = named ? moveShow(id, 7, 3) : null, body = show && acted && (action.releasedAt == null || time - action.releasedAt < 3) ? sampleShowBody(show, { action, time, angle, body: { lunge, x: me.x, y: me.y } }) : null;
    for (const e of [...effects]) { e.age += STEP; if (e.age < e.life) e.draw(e, e.age / e.life, STEP, g); }
    for (let i = effects.length - 1; i >= 0; i--) if (effects[i].age >= effects[i].life) effects.splice(i, 1);
    frames.push({ time, parts, orders, body, live: effects.length, released: action.releasedAt != null, me: { ...me }, shot: shots[0] && { ...shots[0] } });
    for (const hit of due.filter((hit) => hit.time <= time)) { blow(hit.final); hitTimes.push(time); } due = due.filter((hit) => hit.time > time);
    // Nothing left to see, nothing under way and the body is home: the rest would be empty.
    if (action.releasedAt != null && time > action.releasedAt + 0.5 && !effects.length && !due.length && !lunge && !body && shots.every((shot) => shot.dead) && (kind !== "shot" || ["pb-065", "pb-067", "pb-234"].includes(id) || shots.filter(Boolean).length === volley)) break;
  }
  const result = { frames, foe, me, hitAt: hitTimes[0] ?? null, hitTimes, wrong, move, kind, start: { x: 600, y: 600 } }; blend.set(key, result); return result;
}

test("every move of the third batch has three shows of its own", () => {
  if (!process.env.ONLY) assert.equal(all.length, 67);
  const names = Object.values(MOVE_SHOWS).flatMap((it) => it.shows);
  assert.equal(new Set(names).size, names.length, `shared: ${names.filter((name, i) => names.indexOf(name) !== i)}`);
  for (const [id, it] of cards) { assert.equal(Object.keys(it.shows).length, 3, id); assert.equal(MOVE_SHOWS[id], it.act); assert.ok(it.act.own, id); }
  for (const file of fs.readdirSync("src/championship/presentation/dataArena").filter((name) => /^dataArenaMoveAct/.test(name))) assert.doesNotMatch(fs.readFileSync(`src/championship/presentation/dataArena/${file}`, "utf8"), /Math\.random|Date\.now|performance\.now|setTimeout|setInterval/, file);
});

check("every part it draws exists and is loaded for its move", collect((ok) => { for (const [id, name] of every) for (const miss of [false, true]) for (const message of play(id, name, { miss }).wrong) ok(false, message); }));

check("the picture is at the foe when the blow counts, in all eight directions", collect((ok) => {
  for (const [id, name] of every) for (const angle of DIRECTIONS) {
    const { frames, foe, hitTimes } = play(id, name, { angle });
    ok(hitTimes.length, `${id} ${name} hits`);
    for (const hitAt of hitTimes) {
      const seen = frames.filter((f) => f.time > hitAt - 0.02 && f.time < hitAt + 0.07).flatMap((f) => f.parts);
      ok(seen.some((p) => Math.hypot(p.x - foe.x, p.y - (foe.y - 34)) < 66), `${id} ${name} ${angle.toFixed(1)} is not at the foe at ${hitAt.toFixed(2)}`);
    }
  }
}));

check("a shot that meets nobody comes down on the floor and stops there", collect((ok) => {
  for (const [id, name] of every) {
    if (MOVE_CARDS[id].kind !== "shot" || ["pb-065", "pb-067", "pb-234"].includes(id)) continue;
    const { frames, start } = play(id, name, { miss: true }), aim = 30 + 240 - (MOVE_SHOWS[id].near ?? 36), after = frames.filter((f) => f.shot && (f.shot.dead || f.shot.gone > (aim - 30) * 1.22 + 4)).flatMap((f) => f.parts);
    ok(after.length > 0, `${id} ${name} leaves something where it lands`);
    ok(after.some((p) => Math.abs(p.y - start.y) < 16 && p.x > start.x + 120), `${id} ${name} touches the floor`);
    const far = Math.max(...frames.flatMap((f) => f.parts.map((p) => p.x - start.x))); ok(far < 480, `${id} ${name} flies on for ${far}`);
  }
}));

check("every show ends and leaves room for other effects", collect((ok) => {
  for (const [id, name] of every) for (const miss of [false, true]) {
    const { frames } = play(id, name, { miss }), most = Math.max(...frames.map((f) => f.live)), busiest = Math.max(...frames.map((f) => f.parts.filter((p) => p.clip !== "ribbon").length));
    ok(most <= 2, `${id} ${name} keeps ${most} effects at once`);
    ok(busiest <= 90, `${id} ${name} draws ${busiest} parts in one frame`);
    ok(frames.at(-1).live === 0, `${id} ${name} never ends (${miss ? "miss" : "hit"})`);
  }
}));

check("a host that does not say who casts still gets the show", collect((ok) => {
  for (const [id, name] of every) ok(play(id, name, { named: false }).frames.some((f) => f.released && f.parts.length), `${id} ${name}`);
}));

check("the body acts with frames the partner has, stays whole and is seen when it strikes", collect((ok) => {
  for (const [id, name] of every) for (const angle of [0, Math.PI * 0.75]) {
    const { frames, hitTimes, kind } = play(id, name, { angle }), acted = frames.filter((f) => f.body); if (!acted.length) { ok(false, `${id} ${name} never acts`); continue; }
    ok(acted.length > 8, `${id} ${name}`);
    for (const { body, time } of acted) {
      ok(["charge", "ranged", "special", "melee"].includes(body.pose) && body.phase >= 0 && body.phase < 1, `${id} ${name} ${body.pose} ${body.phase}`);
      for (const v of Object.values(body.motion)) ok(Number.isFinite(v), `${id} ${name} at ${time}`);
      ok(body.motion.scaleX > 0.5 && body.motion.scaleX < 1.6 && body.motion.scaleY > 0.5 && body.motion.scaleY < 1.6 && body.motion.lift >= 0 && body.motion.lift < HEIGHT * 3.4, `${id} ${name} at ${time.toFixed(2)}`);
    }
    if (kind === "shot") continue;
    for (const hitAt of hitTimes) { const f = acted.find((frame) => frame.time > hitAt + 0.02); if (f) ok(f.body.motion.alpha > 0.5, `${id} ${name} is not to be seen as it strikes`); }
    // It never jumps: where it is drawn moves on from frame to frame, apart from the arena's own step behind the foe.
    for (let i = 1; i < acted.length; i++) {
      const [a, b] = [acted[i - 1], acted[i]]; if (b.time - a.time > STEP * 1.5 || a.body.motion.alpha < 0.3 || b.body.motion.alpha < 0.3 || kind === "blink" && a.released !== b.released) continue;
      const own = kind === "rush" ? [b.me.x - a.me.x, b.me.y - a.me.y] : [0, 0], leap = Math.hypot(own[0] + b.body.motion.dx - a.body.motion.dx, own[1] + b.body.motion.dy - a.body.motion.dy - (b.body.motion.lift - a.body.motion.lift));
      ok(leap < 66, `${id} ${name} jumps ${leap.toFixed(0)} at ${b.time.toFixed(2)}`);
    }
    const end = acted.at(-1); ok(Math.hypot(end.body.motion.dx, end.body.motion.dy) < 30 && end.body.motion.lift < 24, `${id} ${name} is not back when it ends: ${end.body.motion.dx.toFixed(0)} ${end.body.motion.dy.toFixed(0)} ${end.body.motion.lift.toFixed(0)}`);
  }
}));

check("three shows of a move are three different things to see", collect((ok) => {
  for (const [id, { shows }] of cards) {
    const views = Object.keys(shows).map((name) => { const { frames } = play(id, name), seen = new Set(), body = []; for (const f of frames) { for (const p of f.parts) seen.add(p.clip); if (f.body) body.push({ ...f.body.motion, direction: f.body.direction, pose: f.body.pose }); } return { seen, body }; });
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
      const [a, b] = [views[i], views[j]], same = [...a.seen].filter((clip) => b.seen.has(clip)).length / Math.min(a.seen.size, b.seen.size), n = Math.min(a.body.length, b.body.length);
      const moved = Array.from({ length: n }, (_, k) => Math.hypot(a.body[k].dx - b.body[k].dx, a.body[k].dy - b.body[k].dy, a.body[k].lift - b.body[k].lift)).reduce((x, y) => x + y, 0) / n;
      const turned = Array.from({ length: n }, (_, k) => a.body[k].direction !== b.body[k].direction || a.body[k].pose !== b.body[k].pose).filter(Boolean).length / n;
      ok(same < 0.75 || moved > 5 || turned > 0.15, `${id}: ${Object.keys(shows)[i]} and ${Object.keys(shows)[j]} share ${(same * 100).toFixed(0)} % and move ${moved.toFixed(1)} apart`);
    }
  }
}));

check("a show is written once and is right in all eight directions (Owner 2026-12-24)", collect((ok) => {
  // Opposite directions share height and mirror the ground, so half their difference is how far the picture has gone and
  // half their sum is how high it is; every axis has to agree with left and right.
  const middle = (frame, me) => { let n = 0, x = 0, y = 0; for (const p of frame.parts) { n += p.size; x += p.x * p.size; y += p.y * p.size; } return n ? { x: x / n - me.x, y: y / n - me.y } : null; };
  for (const [id, name] of every) {
    const axes = [0, 1, 2, 3].map((i) => {
      const angle = i * Math.PI / 4, [there, back] = [angle, angle + Math.PI].map((turn) => play(id, name, { angle: turn })), c = Math.cos(angle), s = Math.sin(angle);
      return there.frames.map((frame, k) => { const a = middle(frame, there.start), b = back.frames[k] && middle(back.frames[k], back.start); return a && b ? { along: ((a.x - b.x) * c + (a.y - b.y) * s) / 2, up: -(a.y + b.y) / 2 } : null; });
    });
    const off = { along: [], up: [] };
    axes[0].forEach((flat, k) => { if (flat) for (const axis of axes) if (axis[k]) { off.along.push(Math.abs(axis[k].along - flat.along)); off.up.push(Math.abs(axis[k].up - flat.up)); } });
    const usual = (list) => list.reduce((a, b) => a + b, 0) / list.length;
    ok(usual(off.along) < 16, `${id} ${name} goes ${usual(off.along).toFixed(1)} further one way than another`);
    ok(usual(off.up) < 6, `${id} ${name} is ${usual(off.up).toFixed(1)} higher one way than another`);
  }
}));

for (const card of all) test(`${card[0]}: every check`, () => {
  cards = [card]; every = Object.keys(card[1].shows).map((name) => [card[0], name]);
  try { for (const [title, run] of checks) { try { run(); } catch (error) { error.message = `${title}: ${error.message}`; throw error; } } } finally { blend.clear(); }
});

/** A bare stage for one move: casts and blows by hand, and a count of what is drawn where. */
function bench(id) {
  const effects = [], script = createMoveShowEffects((life, draw) => effects.push({ life, draw, age: 0 }))[id], ink = new Proxy({}, { get: () => () => ink });
  let seen = []; const g = { under: ink, top: ink, add: ink, part: (pack, clip, t, x, y) => { seen.push({ clip, x, y }); return true; } };
  const run = (seconds) => { seen = []; for (let t = 0; t < seconds; t += STEP) { for (const e of [...effects]) { e.age += STEP; if (e.age < e.life) e.draw(e, e.age / e.life, STEP, g); } for (let i = effects.length - 1; i >= 0; i--) if (effects[i].age >= effects[i].life) effects.splice(i, 1); } return seen; };
  const body = (x, y, who = {}) => () => ({ x, y: y - 30, footY: y, height: HEIGHT, ...who });
  return { script, run, body };
}

test("the same partner throws a move again and what it throws is seen again, also from a host that names nobody (pb-065, 2026-12-24)", () => {
  for (const [id, { kind }] of all) {
    if (kind !== "shot" || id === "pb-234") continue; // the slabs of pb-234 are not thrown
    for (const named of [true, false]) {
      resetMoveShows(); const { script, run, body } = bench(id), counts = [], name = Object.keys(MOVE_CARDS[id].shows)[0];
      for (let n = 1; n <= 3; n++) {
        const me = body(600, 600, named ? { casterId: 7, actionId: n } : {}), foe = body(840, 600), shot = { x: 630, dead: false }; setNextMoveShow(name);
        script.cast({ x: 600, y: 570, follow: me, foe, angle: 0, windup: 0.3 }); run(0.3); script.release({ follow: me, foe, angle: 0 });
        script.projectile({ angle: 0, life: 1, follow: () => shot.dead ? null : { x: shot.x, y: 574, footY: 600, angle: 0, burstIndex: 0, ...(named ? { casterId: 7, actionId: n } : {}) } });
        if (id === "pb-065" || id === "pb-067") script.beam({ followStart: () => ({ x: 630, y: 566 }), followEnd: () => ({ x: 840, y: 566 }), durationSec: 0.3 });
        let flying = 0; while (shot.x < 800) { shot.x += 12; flying += run(STEP / 2).length; }
        shot.dead = true; script.hit({ x: 840, y: 563, groundY: 600, angle: 0, final: true, caster: named ? me : null }); run(5); counts.push(flying);
      }
      assert.ok(counts[0] > 0 && Math.min(...counts) > counts[0] * 0.6, `${id} ${named ? "named" : "unnamed"} draws ${counts} on its way`);
    }
  }
});

test("a blow that names no caster belongs to the cast whose foe stands there", () => {
  for (const id of ["pb-009", "pb-235", "pb-272", "pb-300"]) {
    const [mine, other] = Object.keys(MOVE_CARDS[id].shows), answer = (both) => {
      resetMoveShows(); const { script, run, body } = bench(id), sides = [[1, 300, mine], ...(both ? [[2, 900, other]] : [])].map(([casterId, y, show]) => ({ show, y, follow: body(600, y, { casterId, actionId: 1 }), foe: body(820, y) }));
      for (const { show, y, follow, foe } of sides) { setNextMoveShow(show); script.cast({ x: 600, y: y - 30, follow, foe, angle: 0, windup: 0.1 }); }
      run(0.1); for (const { follow, foe } of sides) script.release({ follow, foe, angle: 0 }); run(0.3);
      script.hit({ x: 820, y: 263, groundY: 300, angle: 0, final: true, caster: null }); return [...new Set(run(0.4).filter((p) => p.y < 600).map((p) => p.clip))].sort().join();
    };
    const alone = answer(false); assert.ok(alone, id); assert.equal(answer(true), alone, `${id}: the other cast answered`);
  }
});

check("with reduced motion, where no body acts it, a show still ends with its blow or its miss", collect((ok) => {
  for (const [id, { kind, shows }] of cards) for (const name of Object.keys(shows)) for (const miss of [false, true]) {
    const { frames, hitTimes, move } = play(id, name, { acted: false, miss }), last = frames.filter((f) => f.live).at(-1)?.time ?? 0;
    if (kind === "shot" || !miss && !hitTimes.length) continue;
    // What the blow leaves on the ground may stay a little; the rush itself used to stay on the body for three seconds.
    const over = miss ? move.windup + (move.distance ?? 0) / (move.speed || 1) : hitTimes.at(-1); ok(last - over < 2, `${id} ${name}${miss ? " (missed)" : ""} stays ${(last - over).toFixed(1)} s`);
    // And it does not end before the blow falls.
    if (kind === "rush" && !miss) { const bare = frames.filter((f) => f.released && f.time < hitTimes[0] && !f.live).length * STEP; ok(bare < 0.06, `${id} ${name} shows nothing for ${bare.toFixed(2)} s before its blow`); }
  }
}));

check("no show asks for more than 400 drawing orders in one frame (scripts/qa/move-draw-cost-375.cjs)", collect((ok) => {
  for (const [id, { shows }] of cards) for (const name of Object.keys(shows)) { const most = Math.max(...play(id, name).frames.map((f) => f.orders)); ok(most <= 400, `${id} ${name}: ${most}`); }
}));

test("the scene tells every show who casts, so body and effect draw the same one", () => {
  const scene = fs.readFileSync("src/championship/presentation/dataArena/dataArenaPixiScene.js", "utf8");
  assert.match(scene, /\(ghostMove \|\| pbMoveBody\(event\.moveId\) \|\| showsOwnBody\(event\.moveId\)\)\) \{/);
  // As a finishing move it leaves by the same door: pb-065 also drew its old picture for a moment.
  assert.match(scene, /event\.performance && !pbMoveBody\(event\.moveId\) && !showsOwnBody\(event\.moveId\)/);
  assert.match(scene, /openMoveShows\(\(casterId\) => /); assert.match(scene, /dispose\(\) \{[\s\S]*?resetMoveShows\(\);/, "a closed scene is let go");
});

test("a body finishes its show after the arena has let go of the action", () => {
  const held = { id: 4, moveId: "pb-243", releasedAt: 1 }, shot = { id: 4, moveId: "pb-300", releasedAt: 1 }, own = { id: 5, moveId: "pb-010" };
  assert.equal(actionToFinish({ hp: 10, action: own }, held), own, "its own action comes first");
  assert.equal(actionToFinish({ hp: 10 }, held), held); assert.equal(actionToFinish({ hp: 10 }, held, { speed: 90 }), null, "it walks off");
  assert.equal(actionToFinish({ hp: 10, playOut: 0.4 }, held, { speed: 90 }), held, "the arena still holds it");
  assert.equal(actionToFinish({ hp: 0 }, held), null); assert.equal(actionToFinish({ hp: 10 }, held, { stopped: true }), null, "it was struck");
  assert.equal(actionToFinish({ hp: 10, cast: {} }, held), null, "the next move has begun"); assert.equal(actionToFinish({ hp: 10 }, { ...held, releasedAt: null }), null);
  assert.equal(actionToFinish({ hp: 10 }, shot), null, "after a shot it is free at once"); assert.equal(actionToFinish({ hp: 10 }, { ...held, moveId: "pb-001" }), null, "only moves with shows");
});

test("a body the arena throws over in a bow follows that bow and is not lifted twice (pb-130)", () => {
  for (const name of Object.keys(MOVE_CARDS["pb-130"].shows)) {
    resetMoveShows(); setNextMoveShow(name); const show = moveShow("pb-130", 7, 1), action = { id: 1, moveId: "pb-130", windup: 0.3, startedAt: 0, releasedAt: 0.3 };
    show.far = 230;
    for (let t = 0; t <= 1; t += 0.1) {
      const airZ = 90 * Math.sin(Math.PI * t), pose = sampleShowBody(show, { action, time: 0.3 + t * 0.5, angle: 0, body: { x: 600 + 170 * t, y: 600, airZ, leapSlam: { t: t * 0.5, duration: 0.5 } } });
      assert.ok(pose, name); assert.ok(airZ + pose.motion.lift > -1 && airZ + pose.motion.lift < HEIGHT * 3.4, `${name} is ${(airZ + pose.motion.lift).toFixed(0)} high at ${t.toFixed(1)}`);
      assert.ok(Math.abs(show.run - t) < 0.01, `${name} is ${show.run} along at ${t.toFixed(1)}`);
    }
  }
});
