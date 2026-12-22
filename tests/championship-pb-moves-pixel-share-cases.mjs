// Owner 2026-12-22: 「我發現3v3 Data arena，包含主線，都還有那種程式畫的招式」. A move used to pass its check when it drew one
// part, whatever else it drew in code. These cases hold the change that put drawn parts behind the painters many moves
// share: every move loads the shared pack, each painter draws from it, and the old shapes stay only as a fallback.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createPbSharedInk, SHARED_INK_PACK } from "../src/championship/presentation/dataArena/dataArenaPbSharedInk.js";
import { createPbPixelBrush } from "../src/championship/presentation/dataArena/dataArenaPbPixelBrush.js";
import { createPbPartLibrary } from "../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js";
import { createNormalEffects } from "../src/championship/presentation/dataArena/dataArenaPbCombatInk.js";
import { pbActorBody, pbStandingAim } from "../src/championship/presentation/dataArena/dataArenaPbMoveScripts.js";
import { reviewedDirection } from "../src/championship/presentation/reviewedCharacterAnimation.js";
import { briar, rootRing } from "../src/championship/presentation/dataArena/dataArenaPbOrganicParts.js";
import { PB324_MOVES } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";

const ART = "assets/production/data-arena/pb-pixel-parts/";
const pack = (name) => JSON.parse(fs.readFileSync(`${ART}${name}.json`, "utf8"));
const pngSize = (name) => { const b = fs.readFileSync(`${ART}${name}.png`); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

function inkOf(isReady = true) {
  const drawn = [], floor = {}, front = {};
  const ink = createPbSharedInk({ draw: (...call) => { drawn.push(call); return true; }, ready: () => isReady, under: [floor], top: [front] });
  return { ink, drawn, floor, front };
}
// One call of every painter, at the sizes the moves use.
const PAINTERS = {
  puff: (ink, g) => [5, 14, 34].every((r) => ink.puff(g, 0, 0, r, 0xb0a090, 0.9)),
  ring: (ink, g) => [16, 60, 140].every((r) => ink.ring(g, 0, 0, r, 0x60c0ff, 0.9)),
  burst: (ink, g) => [4, 12, 40].every((r) => ink.burst(g, 0, 0, r, 0xffc040, 0.9)),
  rays: (ink, g) => ink.rays(g, 0, 0, 30, 0xffc040, 0.9),
  orb: (ink, g) => [6, 20, 40].every((r) => ink.orb(g, 0, 0, r, 0x4090ff, 0.9)),
  pool: (ink, g) => [20, 46, 80].every((r) => ink.pool(g, 0, 0, r, 0x4090ff, 0.9)),
  crater: (ink, g) => ink.crater(g, 0, 0, 40, 0x604830, 0.9),
  star: (ink, g) => ink.star(g, 0, 0, 12, 0xffffff, 0.9),
  spire: (ink, g) => ink.spire(g, 0, 0, 14, 40, 0, 0.9),
  shard: (ink, g) => ink.shard(g, 0, 0, 12, 20, 4, 0.9),
  crown: (ink, g) => ink.crown(g, 0, 0, 70, 60, 0.9),
  crescent: (ink, g) => ink.crescent(g, 0, 0, 50, 1, 0xffffff, 0.9),
  flame: (ink, g) => ink.flame(g, 0, 0, 40, 0xff7030, 0.9, 0),
  limb: (ink, g) => ink.limb(g, [[0, 0], [40, -10], [80, 0]], 0.8, {}),
};

test("each shared painter draws from the pack, with clips that exist, on the side of the fighters it was asked for", () => {
  const art = pack(SHARED_INK_PACK);
  for (const [name, paint] of Object.entries(PAINTERS)) {
    for (const side of ["floor", "front"]) {
      const kit = inkOf();
      assert.ok(paint(kit.ink, kit[side]), `${name} takes the drawing over`);
      assert.ok(kit.drawn.length > 0, `${name} draws a part`);
      for (const [from, clip, phase, x, y, options] of kit.drawn) {
        assert.equal(from, SHARED_INK_PACK);
        assert.ok(art.clips[clip]?.length, `${name}: ${clip} is in the pack`);
        assert.ok(phase >= 0 && phase <= 1 && Number.isFinite(x) && Number.isFinite(y), `${name}: ${clip} has a frame and a place`);
        assert.equal(options.layer, side === "floor" ? "under" : "top", `${name} stays on its side`);
      }
    }
  }
});

test("a page whose pack is missing keeps the old shapes: no painter claims a drawing it cannot make", () => {
  for (const [name, paint] of Object.entries(PAINTERS)) {
    const kit = inkOf(false);
    assert.ok(!paint(kit.ink, kit.front), `${name} leaves the drawing to the old geometry`);
    assert.equal(kit.drawn.length, 0);
  }
});

test("every frame of the two new packs lies inside its picture", () => {
  for (const name of [SHARED_INK_PACK, "undergrowth"]) {
    const art = pack(name), [width, height] = pngSize(name);
    for (const [clip, ids] of Object.entries(art.clips)) for (const id of ids) {
      const [x, y, w, h] = art.frames[id];
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height, `${name}/${clip} frame ${id}`);
    }
  }
});

test("every one of the 326 moves loads the shared pack beside its own art", () => {
  const library = createPbPartLibrary({}, null, null);
  const missing = PB324_MOVES.filter((move) => !library.packsOf(move.id).includes(SHARED_INK_PACK)).map((move) => move.id);
  assert.deepEqual(missing, []);
});

test("the pixel brush hands circles to the parts and keeps lines, boxes and what the parts leave", () => {
  const boxes = [], asked = [];
  const target = { rect(...box) { boxes.push(box); return this; }, fill() { return this; } };
  let takes = true;
  const brush = createPbPixelBrush(target, { oval: (...call) => { asked.push(call.slice(1)); return takes; } });
  brush.circle(0, 0, 20).fill({ color: 0xff0000, alpha: 1 });
  assert.equal(asked.length, 1); assert.equal(boxes.length, 0, "a circle the parts drew leaves no code shape behind");
  brush.rect(0, 0, 12, 12).fill(0xffffff);
  brush.moveTo(0, 0).lineTo(30, 0).stroke({ color: 0xffffff, width: 3 });
  assert.equal(asked.length, 1); assert.ok(boxes.length >= 2);
  takes = false; const before = boxes.length;
  brush.circle(0, 0, 20).fill({ color: 0xff0000, alpha: 1 });
  assert.ok(boxes.length > before, "a circle the parts leave is still drawn");
});

// Owner 2026-12-22: 「扎根回覆，我覺得他不能用狂藤亂射的藤蔓，因為一個是扎根應該是像原本的那樣子的」.
test("Ingrain grows its own roots out from the feet and never borrows Frenzy Plant's thorns", () => {
  const library = createPbPartLibrary({}, null, null);
  assert.ok(library.packsOf("pb-115").includes("undergrowth"));
  assert.ok(!library.packsOf("pb-150").includes("undergrowth"));
  const drawn = [], g = { part: (...call) => { drawn.push(call); return true; } };
  assert.ok(rootRing(g, 100, 100, 1, 0));
  assert.ok(drawn.length >= 6 && drawn.every(([from, clip]) => from === "seeds" && clip === "creeping-root"));
  const sides = drawn.map((call) => [Math.sign(Math.round((call[3] - 100) / 4)), Math.sign(Math.round((call[4] - 100) / 4))].join());
  assert.ok(new Set(sides).size >= 5, "the roots leave the feet in many directions");
  drawn.length = 0; briar(g, "briar-l", 1, 0, 0, 0, {});
  assert.ok(drawn.length && drawn.every(([from]) => from === "undergrowth"));
});

// The public build refuses internal notes in a shipped file, and only says so when the whole site is built.
test("every drawn pack ships its frames and clips, and nothing about how it was made", () => {
  const origins = JSON.parse(fs.readFileSync("tests/fixtures/pb-pixel-parts-sources.v1.json", "utf8"));
  for (const name of ["shared-ink", "undergrowth", "stage-field"]) {
    assert.deepEqual(Object.keys(pack(name)).sort(), ["clips", "frames"], name);
    assert.ok(origins[name]?.sources, `${name}: where its frames came from is on record`);
  }
});

test("Sing still goes out ahead of the singer when nobody is left standing opposite", () => {
  const slots = [], fx = createNormalEffects((life, paint) => slots.push({ life, paint }));
  for (const angle of [0, Math.PI]) {
    const drawn = [];
    slots.length = 0;
    fx["pb-254"].bloom({ x: 400, y: 300, angle, caster: () => ({ x: 400, y: 270 }), foe: () => null });
    for (const { life, paint } of slots) paint({ age: life * 0.5 }, 0.5, 1 / 60, { part: (...call) => { drawn.push(call); return true; } });
    assert.ok(drawn.length >= 3, "the notes are drawn");
    assert.ok(drawn.every((call) => angle ? call[3] < 400 : call[3] > 400), "and fly the way the singer faces");
  }
});

// A move that plays no attack clip gave its fighter no heading: walking left and casting right showed the back.
test("a move acted out on the spot turns its fighter to where it is aimed", () => {
  const onTheSpot = PB324_MOVES.filter((move) => pbActorBody(move.id)?.stationaryPose);
  assert.ok(onTheSpot.length >= 25, `${onTheSpot.length} moves`);
  for (const { id } of onTheSpot) for (const [angle, side] of [[0, "R"], [Math.PI, "L"], [Math.PI / 2, "D"], [-Math.PI / 4, "UR"]]) {
    const turn = pbStandingAim({ moveId: id, angle });
    assert.equal(reviewedDirection(turn.x, turn.y, "L"), side, id);
  }
  assert.equal(pbStandingAim({ moveId: "pb-304", angle: 0 }, 180, 0), null, "a body in motion keeps the way it moves");
  assert.equal(pbStandingAim({ moveId: "pb-284", angle: 0 }), null, "an attack clip brings its own heading");
  assert.equal(pbStandingAim(null), null);
  // The scene needs a browser: hold the two places where it uses this and hands stage reactions to the field art.
  const scene = fs.readFileSync("src/championship/presentation/dataArena/dataArenaPixiScene.js", "utf8");
  assert.match(scene, /const turn = boss \|\| aim!=null \? null : pbStandingAim\(gestureAction,vx,vy\);/);
  assert.match(scene, /vx:turn\?\.x\?\?vx,vy:turn\?\.y\?\?vy,facing/);
  assert.match(scene, /case "SURFACE_REACT":\s+if \(field\?\.observe\(event, state\)\)/);
});
