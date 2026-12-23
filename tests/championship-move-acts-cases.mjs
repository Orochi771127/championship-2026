// Owner 2026-12-24: 「這三種都可以留，然後你再看其他招式有沒有也可以做類似的更新，但是不一樣，不是照抄」.
// Fourteen moves with three shows of their own kind (the second eight after 「好 繼續」). These cases hold what every show owes the fight: it is at the foe when the
// blow counts, a shot that meets nobody comes down on the floor, it works in all eight directions, on the world map too,
// and it never crowds other effects out.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { relayMove } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { MOVE_ACTS } from "../src/championship/presentation/dataArena/dataArenaMoveActs.js";
import { MOVE_SHOWS, createMoveShowEffects, moveShow, resetMoveShows, sampleShowBody, setNextMoveShow } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";

const FILES = ["dataArenaMoveActs.js", "dataArenaMoveActsElements.js", "dataArenaMoveActTools.js"].map((name) => `src/championship/presentation/dataArena/${name}`), STEP = 1 / 60, HEIGHT = 74, DIRECTIONS = Array.from({ length: 8 }, (_, i) => i * Math.PI / 4);
const ULTIMATE = new Set(["pb-020", "pb-160", "pb-308"]), LOW_QUALITY_EFFECTS = 10;
const every = Object.entries(MOVE_ACTS).flatMap(([id, { shows }]) => shows.map((name) => [id, name]));

const CLOSE = { "pb-100": 150, "pb-078": 180, "pb-210": 190, "pb-099": 190 }, RUSH = new Set(["pb-126", "pb-099", "pb-308"]);
/** Plays one cast the way the arena does and writes down everything that is drawn and how the body stands. */
function play(id, name, { angle = 0, gap = 200, miss = false, named = true, seconds = 4 } = {}) {
  const move = relayMove(id, ULTIMATE.has(id)), c = Math.cos(angle), s = Math.sin(angle), effects = [], frames = [];
  const live = (life, draw) => effects.push({ life, draw, age: 0 });
  const script = createMoveShowEffects(live)[id], me = { x: 600, y: 600, height: HEIGHT }, foe = miss ? null : { x: 600 + c * gap, y: 600 + s * gap, height: HEIGHT }, burst = move.burstShots, volley = burst?.count ?? move.count ?? 1, apart = burst?.dt ?? 0.15;
  const at = (b) => () => b && { x: b.x, y: b.y - HEIGHT * 0.42, footY: b.y, height: HEIGHT, ...(named && b === me ? { casterId: 7, actionId: 3 } : {}) };
  resetMoveShows(); setNextMoveShow(name);
  const action = { id: 3, moveId: id, windup: move.windup, startedAt: 0, releasedAt: null }, shots = [];
  let hitAt = null, lunge = null, pending = null, left = move.distance ?? 0;
  script.cast({ x: me.x, y: me.y, follow: at(me), foe: at(foe), angle, windup: move.windup });
  for (let time = 0; time < seconds; time += STEP) {
    if (action.releasedAt == null && time >= move.windup) {
      action.releasedAt = time;
      script.release?.({ follow: at(me), foe: at(foe), angle });
      if (move.type === "LUNGE") lunge = {};
      if (script.beam) { const start = time; script.beam({ followStart: () => ({ x: me.x + c * 30, y: me.y - 34 }), followEnd: () => ({ x: me.x + c * (miss ? 183 : gap), y: me.y + s * (miss ? 183 : gap) - 30 }), durationSec: 0.8 }); hitAt = start + 0.54; }
    }
    if (lunge && !pending) {
      me.x += c * move.speed * STEP; me.y += s * move.speed * STEP; left -= move.speed * STEP;
      if (foe && Math.hypot(foe.x - me.x, foe.y - me.y) < 58) { if (move.strikeDelay) lunge.pending = pending = { timer: move.strikeDelay, total: move.strikeDelay }; else { lunge = null; hitAt = time; } }
      else if (left <= 0) lunge = null;
    } else if (lunge && pending && (pending.timer -= STEP) <= 0) { lunge = null; pending = null; hitAt = time; }
    if (move.type === "ZONE" && action.releasedAt != null && hitAt == null && foe && time >= action.releasedAt + move.delay) hitAt = time;
    if (action.releasedAt != null && !script.beam && move.type !== "LUNGE" && move.type !== "ZONE") for (let i = 0; i < volley; i++) {
      const born = action.releasedAt + i * apart;
      if (!shots[i] && time >= born) {
        const shot = shots[i] = { x: me.x + c * 30, y: me.y + s * 30, gone: 0, dead: false };
        script.projectile?.({ angle, life: 1.2, follow: () => shot.dead ? null : { x: shot.x, y: shot.y - 26, footY: shot.y, angle, burstIndex: i, ...(named ? { casterId: 7, actionId: 3 } : {}) } });
      }
      const shot = shots[i]; if (!shot || shot.dead) continue;
      shot.x += c * move.speed * STEP; shot.y += s * move.speed * STEP; shot.gone += move.speed * STEP;
      if (foe && Math.hypot(foe.x - shot.x, foe.y - shot.y) < 36 + (move.radius > 20 ? move.radius - 11 : 0)) { shot.dead = true; hitAt ??= time; }
      if (shot.gone > move.range) shot.dead = true;
    }
    const parts = [], ink = new Proxy({}, { get: (_, key) => (...n) => { n.forEach((v) => typeof v === "number" && assert.ok(Number.isFinite(v), `${id} ${name} ${String(key)}`)); return ink; } });
    const g = { under: ink, top: ink, add: ink, part: (pack, clip, t, x, y, o = {}) => { for (const v of [t, x, y, o.scale ?? 1, o.scaleX ?? 1, o.scaleY ?? 1, o.rotation ?? 0, o.alpha ?? 1]) assert.ok(Number.isFinite(v), `${id} ${name} ${clip} at ${time}`); assert.ok(t >= 0 && t < 1.0001, `${id} ${name} ${clip} phase ${t}`); parts.push({ pack, clip, x, y, ...o }); return true; } };
    const show = named ? moveShow(id, 7, 3) : null, body = show && (action.releasedAt == null || time - action.releasedAt < 2) ? sampleShowBody(show, { action, time, angle, body: { lunge } }) : null;
    for (const e of [...effects]) { e.age += STEP; if (e.age >= e.life) effects.splice(effects.indexOf(e), 1); else e.draw(e, e.age / e.life, STEP, g); }
    for (let i = effects.length - 1; i >= 0; i--) if (effects[i].age >= effects[i].life) effects.splice(i, 1);
    frames.push({ time, parts, body, live: effects.length, released: action.releasedAt != null, shot: shots[0] && { ...shots[0] } });
    if (hitAt === time && !script.beam) { script.hit({ x: foe.x, y: foe.y - 30, groundY: foe.y, angle, final: true, caster: at(me) }); }
  }
  return { frames, foe, me, hitAt, move, start: { x: 600, y: 600 } };
}
const near = (part, x, y, reach) => Math.hypot(part.x - x, part.y - y) < reach;

test("the fourteen moves each have three shows, and no two moves share one", () => {
  assert.equal(Object.keys(MOVE_ACTS).length, 14);
  const names = every.map(([, name]) => name);
  assert.equal(names.length, 42); assert.equal(new Set(names).size, 42, "a show of one move is not a copy from another");
  for (const id of Object.keys(MOVE_ACTS)) assert.equal(MOVE_SHOWS[id], MOVE_ACTS[id]);
  assert.ok(!names.some((name) => MOVE_SHOWS["pb-138"].shows.includes(name)), "nor from the water cannon");
  for (const file of FILES) assert.doesNotMatch(fs.readFileSync(file, "utf8"), /Math\.random|Date\.now|performance\.now|setTimeout|setInterval/);
});

test("the picture is at the foe when the blow counts", () => {
  for (const [id, name] of every) for (const angle of DIRECTIONS) {
    const { frames, foe, hitAt } = play(id, name, { angle, gap: CLOSE[id] ?? 200 });
    assert.ok(hitAt != null, `${id} ${name} hits`);
    const seen = frames.filter((f) => Math.abs(f.time - hitAt) < 0.05).flatMap((f) => f.parts);
    // The hammer is drawn from its elbow, so its middle is further away than its fist.
    assert.ok(seen.some((p) => near(p, foe.x, foe.y - 30, id === "pb-126" ? 105 : 66)), `${id} ${name} ${angle.toFixed(1)} is not at the foe`);
  }
});

test("a shot that meets nobody comes down on the floor and stops there", () => {
  for (const [id, name] of every) {
    if (!["pb-007", "pb-020", "pb-080", "pb-078", "pb-137", "pb-210", "pb-245"].includes(id)) continue;
    // A shot with nobody in sight aims where a foe would stand: 240 away, less the reach of its own body.
    const { frames, start } = play(id, name, { miss: true }), aim = 240 - (MOVE_ACTS[id].near ?? 36), far = Math.max(...frames.flatMap((f) => f.parts.map((p) => p.x - start.x)));
    const landed = frames.filter((f) => f.shot && (f.shot.dead || f.shot.gone > aim * 1.22 + 10)).flatMap((f) => f.parts);
    assert.ok(landed.length > 0, `${id} ${name} leaves something where it lands`);
    assert.ok(far < aim * 1.22 + 30 + 130, `${id} ${name} flies on for ${far}`);
    assert.ok(landed.some((p) => Math.abs(p.y - start.y) < 14), `${id} ${name} touches the floor`);
  }
});

test("every show ends, draws finite numbers in eight directions and leaves room for other effects", () => {
  for (const [id, name] of every) for (const angle of DIRECTIONS) {
    const { frames } = play(id, name, { angle, gap: 170, seconds: 4.6 });
    const most = Math.max(...frames.map((f) => f.live));
    assert.ok(most < LOW_QUALITY_EFFECTS, `${id} ${name} keeps ${most} effects at once`);
    assert.equal(frames.at(-1).live, 0, `${id} ${name} never ends`);
  }
});

test("a host that does not say who casts still gets the show", () => {
  for (const [id, name] of every) assert.ok(play(id, name, { named: false }).frames.some((f) => f.released && f.parts.length), `${id} ${name}`);
});

test("the body acts with frames the partner has and is back on the floor for the blow", () => {
  for (const [id, name] of every) {
    const { frames, hitAt } = play(id, name, { gap: CLOSE[id] ?? 200 }), acted = frames.filter((f) => f.body);
    assert.ok(acted.length > 12, `${id} ${name}`);
    for (const { body, time } of acted) {
      assert.ok(["charge", "ranged", "special", "melee"].includes(body.pose) && body.phase >= 0 && body.phase < 1, `${id} ${name} ${body.pose} ${body.phase}`);
      for (const v of Object.values(body.motion)) assert.ok(Number.isFinite(v), `${id} ${name} at ${time}`);
      assert.ok(body.motion.scaleX > 0.5 && body.motion.scaleX < 2.2 && body.motion.scaleY > 0.5 && body.motion.scaleY < 2.2 && body.motion.lift >= 0 && body.motion.lift < HEIGHT * 2);
    }
    const letGo = acted.find((f) => f.released).time;
    if (id !== "pb-126") for (const f of acted) if (f.released) assert.notEqual(f.body.pose, "charge", `${id} ${name} still winds up ${(f.time - letGo).toFixed(2)} s after it let go`);
    if (id === "pb-126") assert.ok(acted.find((f) => f.time >= hitAt).body.motion.lift < 12, `${name} strikes from the floor`);
  }
  const spun = new Set(play("pb-126", "whirl").frames.filter((f) => f.body && f.released).map((f) => f.body.direction));
  assert.ok(spun.size >= 6, `the whirl turns through ${spun.size} of the eight facings`);
  assert.ok(Math.max(...play("pb-126", "leap").frames.map((f) => f.body?.motion.lift ?? 0)) > HEIGHT * 1.4, "the leap goes over the foe's head");
});

test("three shows of a move look different on their way", () => {
  const middle = (id, name) => { const { frames, hitAt, move } = play(id, name, { gap: CLOSE[id] ?? 200 }), when = move.windup + (hitAt - move.windup) * 0.55, f = frames.reduce((a, b) => Math.abs(b.time - when) < Math.abs(a.time - when) ? b : a); return new Set(f.parts.map((p) => `${p.clip}:${Math.round(p.x / 14)}:${Math.round(p.y / 14)}`)); };
  for (const [id, { shows }] of Object.entries(MOVE_ACTS)) {
    const views = shows.map((name) => middle(id, name));
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const same = [...views[i]].filter((v) => views[j].has(v)).length; assert.ok(same < Math.min(views[i].size, views[j].size) * 0.6, `${id}: ${shows[i]} and ${shows[j]} share ${same}`); }
  }
});

test("a show is designed once and is right in all eight directions (Owner 2026-12-24)", () => {
  // 「看到其中一面他就是八個方向都會是正確的，而不用重新做八個方向」. Opposite directions share height and mirror the ground, so half
  // their difference is how far the picture has gone and half their sum is how high it is; every axis has to agree with left and right.
  const middle = (frame, me) => { const n = frame.parts.length; return n ? { x: frame.parts.reduce((v, p) => v + p.x, 0) / n - me.x, y: frame.parts.reduce((v, p) => v + p.y, 0) / n - me.y } : null; };
  // The dragged hammer is drawn from the elbow; lightning and a row of gems stand about the body wherever it faces.
  const looser = { drag: [17, 5], blink: [8, 18], zigzag: [8, 18], strike: [8, 18], thunder: [8, 18], rack: [8, 9] };
  for (const [id, name] of every) {
    const axes = [0, 1, 2, 3].map((i) => {
      const angle = i * Math.PI / 4, [there, back] = [angle, angle + Math.PI].map((turn) => play(id, name, { angle: turn, gap: CLOSE[id] ?? 200 })), c = Math.cos(angle), s = Math.sin(angle);
      return there.frames.map((frame, k) => { const a = middle(frame, there.start), b = back.frames[k] && middle(back.frames[k], back.start); return a && b ? { along: ((a.x - b.x) * c + (a.y - b.y) * s) / 2, up: -(a.y + b.y) / 2, aside: Math.abs((a.x + b.x) / 2) } : null; });
    });
    const off = { along: [], up: [], aside: [] };
    axes[0].forEach((flat, k) => { if (flat) for (const axis of axes) if (axis[k]) { off.along.push(Math.abs(axis[k].along - flat.along)); off.up.push(Math.abs(axis[k].up - flat.up)); off.aside.push(axis[k].aside); } });
    const usual = (list) => list.reduce((a, b) => a + b, 0) / list.length;
    const [along, aside] = looser[name] ?? [8, 5];
    assert.ok(usual(off.along) < along, `${id} ${name} goes ${usual(off.along).toFixed(1)} further one way than another`);
    assert.ok(usual(off.up) < 4, `${id} ${name} is ${usual(off.up).toFixed(1)} higher one way than another`);
    assert.ok(usual(off.aside) < aside, `${id} ${name} hangs ${usual(off.aside).toFixed(1)} to one side`);
  }
});
