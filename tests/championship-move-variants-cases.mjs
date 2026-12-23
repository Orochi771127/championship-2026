// Owner 2026-12-23: 「就是不會每一次放同一招，都是同樣的一個動作而已，然後那個光速就是這樣子直的射出去」.
// 水砲巨轟 has three shows. These cases hold what a show may do: another one with every cast, the same one on both devices,
// water that bends and lands on the floor, the partner's own frames, and nothing of the rules.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { MOVE_SHOWS, createMoveShowEffects, jetPath, moveShow, openMoveShows, resetMoveShows, sampleShowBody, setNextMoveShow, showAt } from "../src/championship/presentation/dataArena/dataArenaMoveVariants.js";
import { samplePbMoveChoreography } from "../src/championship/presentation/dataArena/dataArenaMoveChoreography.js";

const FILE = "src/championship/presentation/dataArena/dataArenaMoveVariants.js", DIRECTIONS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i * Math.PI / 4);
const body = { x: 500, y: 500, height: 74 };
const cast = (name, actionId = 1, speciesId = "species-090") => {
  resetMoveShows(); setNextMoveShow(name);
  const show = moveShow("pb-138", 7, actionId); show.speciesId = speciesId; show.windup = 0.48; return show;
};
const path = (show, u, more = {}) => jetPath({ show, u, body, angle: 0, speed: 1500, reachMax: 473, struck: u > 0, ...more });
// How far the stream strays from the straight line between its two ends, seen on the screen.
const bend = (points) => {
  const at = (p) => [p.x, p.y - p.z], [ax, ay] = at(points[0]), [bx, by] = at(points.at(-1)), length = Math.hypot(bx - ax, by - ay) || 1;
  return Math.max(...points.map((p) => { const [x, y] = at(p); return Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / length; }));
};

test("no cast repeats the show before it, and every show comes round", () => {
  for (const [id, { shows }] of Object.entries(MOVE_SHOWS)) {
    const row = Array.from({ length: 40 }, (_, i) => showAt(id, i));
    row.forEach((name, i) => { assert.ok(shows.includes(name)); if (i) assert.notEqual(name, row[i - 1], `${id} cast ${i}`); });
    assert.deepEqual(new Set(row), new Set(shows));
  }
});

test("both devices pick the same shows, and the body and the water of a cast share one", () => {
  const play = () => { resetMoveShows(); return [3, 9, 14, 20].map((action) => { const mine = moveShow("pb-138", 1, action); assert.equal(moveShow("pb-138", 1, action), mine); moveShow("pb-138", 2, action); return `${mine.name}${mine.side}`; }); };
  assert.deepEqual(play(), play());
  assert.equal(moveShow("pb-001", 1, 3), null);
  assert.doesNotMatch(fs.readFileSync(FILE, "utf8"), /Math\.random|Date\.now|performance\.now|setTimeout|setInterval/);
});

test("the water starts at the body, never runs under the floor and turns with the aim", () => {
  for (const name of MOVE_SHOWS["pb-138"].shows) for (const angle of DIRECTIONS) for (let u = -0.5; u < 1.1; u += 0.05) {
    const { points } = path(cast(name), u, { angle });
    for (const p of points) assert.ok(p.z >= 0 && Number.isFinite(p.x + p.y + p.z), `${name} ${u}`);
    // Once the head stops, the last of the water flies on alone.
    if (points[0]?.d === 0) assert.ok(Math.hypot(points[0].x - body.x, points[0].y - body.y) < body.height, `${name} starts at the body`);
  }
  const ends = DIRECTIONS.map((angle) => { const p = path(cast("raise"), 0.16, { angle }).points.at(-1); return Math.atan2(p.y - body.y, p.x - body.x); });
  ends.forEach((end, i) => assert.ok(Math.abs(Math.atan2(Math.sin(end - DIRECTIONS[i]), Math.cos(end - DIRECTIONS[i]))) < 0.12, `direction ${i}`));
});

test("the jet is not one straight line: it bends in the swing and lands on the floor before the head comes up", () => {
  const most = (name, from, to) => { let best = 0; for (let u = from; u < to; u += 0.02) { const { points } = path(cast(name), u); if (points.length > 4) best = Math.max(best, bend(points)); } return best; };
  assert.ok(most("swing", 0, 1) > 40, `swing bends ${most("swing", 0, 1)}`);
  assert.ok(most("raise", 0.5, 1) > 20, `raise bends ${most("raise", 0.5, 1)}`);
  const low = path(cast("raise"), -0.2);
  assert.equal(low.end, "floor");
  assert.ok(Math.hypot(low.points.at(-1).x - body.x, low.points.at(-1).y - body.y) < body.height * 2, "the first water hits the floor at the feet");
});

test("water that meets nobody comes down on the floor, water that meets the foe stops there", () => {
  const foe = { x: 740, y: 500, height: 74 };
  const seen = (more) => { const ends = new Set(); for (let u = 0.1; u < 0.9; u += 0.02) ends.add(path(cast("raise"), u, more).end); return ends; };
  assert.ok(seen({ foe }).has("foe"));
  assert.ok(!seen({}).has("foe") && seen({}).has("floor"));
});

test("the water is at the foe when each of the two shots counts", () => {
  // Measured in the game: 0.24 and 1.0 seconds of the water's own clock after the release, the foe 250 away and the water as fast as the shot.
  const foe = { x: 750, y: 500, height: 74 };
  for (const name of MOVE_SHOWS["pb-138"].shows) for (const hit of [0.24, 1.0]) {
    const near = [-0.03, 0, 0.03].some((slip) => path(cast(name), hit + slip, { foe, speed: 1140 }).end === "foe");
    assert.ok(near, `${name} at ${hit}`);
  }
});

test("a show is cut from frames the partner has, and holds back exactly the rush drawn into them", () => {
  const roster = JSON.parse(fs.readFileSync("src/data/championship/reviewed-animation-selection.v1.json", "utf8")).characters;
  for (const speciesId of ["species-084", "species-090"]) {
    const sheet = JSON.parse(fs.readFileSync(roster.find((one) => one.speciesId === speciesId).path, "utf8")), images = new Map(sheet.frames.map((frame) => [frame.id, frame]));
    for (const name of MOVE_SHOWS["pb-138"].shows) for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const show = cast(name, 1, speciesId); show.tall = 73;
      const poses = new Set();
      for (let time = 0; time < 1.8; time += 0.03) {
        const action = { windup: 0.48, startedAt: 0, releasedAt: time > 0.48 ? 0.48 : null };
        const now = sampleShowBody(show, { action, time, speciesId, angle }); if (!now) continue;
        const clip = sheet.clips.find((one) => one.mode === "arena" && one.action === now.pose && one.direction === now.direction);
        assert.ok(clip, `${speciesId} ${now.pose} ${now.direction}`);
        const at = now.phase * (clip.frames.length - 1), frame = clip.frames[Math.round(at)];
        assert.ok(at >= 0 && Math.round(at) < clip.frames.length);
        poses.add(`${now.pose}:${Math.round(at)}`);
        // What is left between the drawn feet and the partner's own spot, in body heights.
        const left = Math.abs((frame.offset?.[0] ?? 0) / images.get(frame.assetId).sourceSize[1]) - Math.abs(show.shiftX) / 73;
        if (/^[LR]$/.test(now.direction)) assert.ok(Math.abs(left) < 0.2, `${speciesId} ${now.pose}:${Math.round(at)} stands ${left.toFixed(2)} off`);
      }
      assert.ok(poses.size >= 6, `${speciesId} ${name} uses ${poses.size} frames`);
    }
  }
});

test("a host that does not say who casts still gets the water", () => {
  resetMoveShows();
  const layers = [], drawn = [], script = createMoveShowEffects((seconds, draw) => layers.push({ seconds, draw, age: 0 }))["pb-138"];
  const g = { part: (pack, clip) => drawn.push(`${pack}/${clip}`), under: { ellipse: () => ({ fill() {} }) } };
  const run = (frames) => { for (let i = 0; i < frames; i++) for (const layer of layers) if ((layer.age += 1 / 60) < layer.seconds) layer.draw({ age: layer.age }, layer.age / layer.seconds, 1 / 60, g); };
  const follow = () => ({ x: 100, y: 100, footY: 110 }), foe = () => ({ x: 190, y: 106, footY: 116 });
  script.cast({ follow, foe, angle: 0, windup: 0.3 }); run(20);
  script.release({ follow, foe, angle: 0 }); run(60);
  assert.ok(drawn.includes("estuary/pressure-stream") && drawn.includes("estuary/impact-spray"));
});

test("the show is a picture only: the rules layer is not read, and reduced motion keeps the plain cast", () => {
  assert.doesNotMatch(fs.readFileSync(FILE, "utf8"), /from "[^"]*modes\//);
  const ask = (reducedMotion) => samplePbMoveChoreography({ action: { id: 5, moveId: "pb-138", windup: 0.48, startedAt: 0, releasedAt: null, angle: 0 }, body: { id: 1 }, time: 0.2, speciesId: "species-090", reducedMotion });
  resetMoveShows();
  assert.ok(ask(false).show);
  assert.equal(ask(true)?.show, undefined);
});

test("both devices of an online match pick the same shows, whatever ids they give the fighters and whatever they played before", () => {
  // Two partners of one team know the same move. On its own device they share one id, on the other each has its own.
  const casts = ["ox", "mole", "ox", "ox", "mole", "ox", "mole", "mole"], device = (idOf, side, earlier) => {
    openMoveShows(null); for (let i = 0; i < earlier; i++) moveShow("pb-054", 1, i + 1);
    let now = null; openMoveShows((id) => id === "map" ? null : `${side}:${now}`);
    return casts.map((who, i) => { now = who; return moveShow("pb-054", idOf(who), 20 + i).name; });
  };
  const here = device(() => 1, "own", 0), there = device((who) => who === "ox" ? 31 : 32, "foe", 5);
  assert.deepEqual(there, here); assert.ok(new Set(here).size > 1); resetMoveShows();
});
