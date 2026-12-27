import { ownSpecialPlan } from "../src/championship/presentation/dataArena/dataArenaSignatureShow.js";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PB324_MOVES } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { ARENA_BLOWS, arenaMoveBlow } from "../src/championship/presentation/dataArena/dataArenaMoveBlows.js";
import { holdsIdle, samplePbMoveChoreography, showsShooting } from "../src/championship/presentation/dataArena/dataArenaMoveChoreography.js";
import { pbActorBody } from "../src/championship/presentation/dataArena/dataArenaPbMoveScripts.js";
import { drawnShotSocket } from "../src/championship/presentation/dataArena/dataArenaLaunchAnchors.js";
import { createReviewedArenaPlayback } from "../src/championship/presentation/reviewedCharacterAnimation.js";

const act = (move, time, releasedAt) => samplePbMoveChoreography({ time, speciesId: 34, reducedMotion: true,
  action: { id: 7, moveId: move.id, ultimate: move.ultimate, startedAt: 0, releasedAt, windup: 0.2, recovery: 0.3, angle: Math.PI },
  body: { id: "x", facing: -1 } })?.frontGesture;

test("arena blows: exactly the contact moves name a blow, in the windup and at the hit", () => {
  let named = 0;
  for (const move of PB324_MOVES) {
    const hit = act(move, 1.05, 1), blow = arenaMoveBlow(move.id);
    if (blow) {
      named += 1;
      assert.ok(ARENA_BLOWS.includes(blow));
      assert.equal(hit.pose, "melee", `${move.id} shows the melee clip`);
      assert.equal(hit.blow, blow, move.id);
      assert.equal(act(move, 0.1, null).blow, blow, `${move.id} windup`);
    } else assert.equal(hit?.blow, undefined, move.id);
  }
  assert.equal(named, 139);
});

test("arena blows: a drawn blow plays, a missing one keeps the partner's own melee clip", () => {
  const clip = (action, id) => ({ id: action, mode: "arena", action, direction: "L", loop: false, frames: [0, 1, 2].map((n) => ({ assetId: `${id}-${n}`, durationMs: 100 })) });
  const document = { frames: [], clips: [clip("melee", "own"), clip("charge", "gather"), clip("move", "walk"), clip("melee-kick", "kick"), clip("charge-kick", "coil")] };
  const show = (pose, blow) => createReviewedArenaPlayback(document).sample({ time: 0, hp: 9, frontGesture: { actionId: 1, pose, phase: 0.5, direction: "L", ...(blow ? { blow } : {}) } }).assetId;
  assert.equal(show("melee", "kick"), "kick-1");
  assert.equal(show("charge", "kick"), "coil-1");
  assert.equal(show("melee", "grab"), "own-1");
  assert.equal(show("charge", "grab"), "gather-1");
  assert.equal(show("melee"), "own-1");
  assert.equal(show("melee", "slash"), "own-1", "no kick for a slash");
  const wolf = { frames: [], clips: [...document.clips, clip("melee-slash", "paw"), clip("charge-slash", "paw-up"), clip("melee-bite", "bite")] };
  const wolfShows = (pose, blow) => createReviewedArenaPlayback(wolf).sample({ time: 0, hp: 9, frontGesture: { actionId: 1, pose, phase: 0.5, direction: "L", blow } }).assetId;
  assert.deepEqual([wolfShows("charge", "punch"), wolfShows("melee", "punch"), wolfShows("melee", "grab")], ["paw-up-1", "paw-1", "bite-1"], "a body without hands does its nearest blow");
});

test("arena shots: a shot leaves the point its own drawing declares, twin barrels take turns", () => {
  const clip = (direction, release) => ({ id: `r-${direction}`, mode: "arena", action: "ranged", direction, loop: false, release: { frameIndex: 1, alignSourceEvent: true, ...release },
    frames: [0, 1].map((n) => ({ assetId: `${direction}-${n}`, durationMs: 100, preserveAuthoredPose: true })) });
  const own = createReviewedArenaPlayback({ frames: [], clips: [clip("L", { point: [-30, -20] }), clip("U", { point: [4, -60], points: [[4, -60], [-9, -50]] }), clip("D", {})] });
  const playback = { castAttachment: (event) => { const socket = own.castAttachment(event); return socket && { ...socket, geometry: { scale: 1 } }; } };
  const at = (angle, event) => drawnShotSocket(playback, angle, event)?.release.point;
  assert.deepEqual(at(Math.PI, { moveId: "pb-061" }), [-30, -20]);
  assert.deepEqual(at(Math.PI, { moveId: "pb-061", moveType: "PBOLT" }), [-30, -20]);
  assert.deepEqual([0, 1, 2].map((burstIndex) => at(-Math.PI / 2, { moveId: "pb-061", burstIndex })), [[4, -60], [-9, -50], [4, -60]]);
  assert.equal(at(Math.PI / 2, { moveId: "pb-061" }), undefined, "no declared point: the species anchor answers");
  assert.equal(at(Math.PI, { moveId: "pb-032" }), undefined, "a punch is not a shot");
  assert.equal(at(Math.PI, { moveId: "pb-005" }), undefined, "a stance is not a shot");
});

test("arena specials: a partner gathers and then casts its own special, it does not aim a shot", () => {
  const clip = (action) => ({ id: action, mode: "arena", action, direction: "L", loop: false, release: { frameIndex: 1, alignSourceEvent: true }, frames: [0, 1, 2].map((n) => ({ assetId: `${action}-${n}`, durationMs: 100 })) });
  const own = createReviewedArenaPlayback({ frames: [], clips: ["idle", "charge", "ranged", "special"].map(clip) });
  const plan = ownSpecialPlan("special-66"), event = { actionId: 4, t: 0, angle: Math.PI, moveId: "special-66", moveType: "ZONE", pose: plan.release, windupPose: plan.windup };
  own.observe({ ...event, type: "ULT_CAST" });
  assert.equal(own.sample({ time: 0.1, hp: 9 }).action, "charge");
  own.observe({ ...event, type: "CAST_RELEASE", t: 0.3 });
  assert.equal(own.sample({ time: 0.31, hp: 9 }).action, "special");
  assert.equal(ownSpecialPlan("pb-032"), null, "the other moves keep their own plan");
});

test("arena shots: a shot plays its own shooting pose, and starts at the drawn muzzle only while that is on screen", () => {
  const shots = PB324_MOVES.filter((m) => ["BOLT", "SPREAD", "LANCE", "WAVE"].includes(m.type)), idle = [], seen = { muzzle: 0, body: 0 };
  for (const move of shots) {
    const stagedCue = pbActorBody(move.id), action = { id: 7, moveId: move.id, ultimate: move.ultimate, startedAt: 0, releasedAt: 0.3, windup: 0.3, recovery: 0.3, angle: Math.PI };
    const body = { id: "x", facing: -1, hp: 9, action };
    const drawn = samplePbMoveChoreography({ action, body, time: 0.3, speciesId: 34, stagedCue })?.frontGesture?.pose ?? stagedCue?.aimGesture?.pose ?? null;
    if (!drawn) idle.push(move.id);
    const event = { type: "CAST_RELEASE", moveId: move.id, actionId: 7 };
    assert.equal(showsShooting(event, { body, time: 0.3, speciesId: 34, stagedCue }), drawn === "ranged", move.id);
    seen[drawn === "ranged" ? "muzzle" : "body"]++;
  }
  assert.deepEqual(idle, [], "no shot leaves a body that stands idle");
  assert.ok(seen.muzzle > 40 && seen.body > 5, JSON.stringify(seen));
  assert.equal(holdsIdle("pb-140", pbActorBody("pb-140")), false);
  assert.equal(holdsIdle("pb-225", pbActorBody("pb-225")), true, "a stance still stands");
  assert.equal(showsShooting({ moveId: "special-66", type: "CAST_RELEASE", moveType: "BOLT" }, { body: {}, time: 1 }), false, "an own special bursts, it does not shoot");
  assert.equal(showsShooting({ moveId: "pb-140" }, { body: {}, time: 1, shown: "ranged" }), true, "a beam that lasts follows what is drawn");
});

// Width and height from the head of a WebP file (lossless, lossy and extended form).
const webpSize = (file) => {
  const b = Buffer.alloc(30), handle = fs.openSync(file, "r"); fs.readSync(handle, b, 0, 30, 0); fs.closeSync(handle);
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8L") { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >>> 14) & 0x3fff) + 1]; }
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  assert.equal(kind, "VP8 ", file); return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
};

test("every selected drawing lies inside its page (one that does not makes the game drop the whole partner)", () => {
  const root = path.resolve(import.meta.dirname, ".."), outside = []; let drawings = 0;
  for (const entry of JSON.parse(fs.readFileSync(path.join(root, "src/data/championship/reviewed-animation-selection.v1.json"), "utf8")).characters) {
    const sizes = new Map(), folder = path.join(root, path.dirname(entry.path));
    for (const f of JSON.parse(fs.readFileSync(path.join(root, entry.path), "utf8")).frames) {
      if (!f.image.endsWith(".webp")) continue;
      if (!sizes.has(f.image)) sizes.set(f.image, webpSize(path.join(folder, f.image)));
      const [x, y, w, h] = f.frame ?? [0, 0, ...f.sourceSize], [width, height] = sizes.get(f.image); drawings++;
      if (x < 0 || y < 0 || x + w > width || y + h > height) outside.push(`${entry.displayCode} ${f.id}`);
    }
  }
  assert.ok(drawings > 50000, `only ${drawings} drawings seen`);
  assert.deepEqual(outside, []);
});
