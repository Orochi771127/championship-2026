// An ordinary attack in the normal battle (Owner 2026-12-25: "太複雜了 … 沒有那種很簡單易懂的撞擊"): one mark on the struck body,
// a short stop by its weight and one number over the head. Specials and skills keep their own show.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CLEAR_HIT, clearHitShape } from "../src/championship/presentation/battleFx/clearHits.js";
import { createBattleFxLayer } from "../src/championship/presentation/battleFx/battleFxLayer.js";
import { moveVfxSignature } from "../src/championship/presentation/vfx/moveVfxSignatures.js";
import { realAtlas } from "./helpers/auto-atlas.mjs";
import { fakePixi, withFakeCanvas } from "./helpers/fake-pixi.mjs";

const body = (slot, x, more = {}) => ({ slot, x, y: 100, groundY: 100, top: 20, width: 80, height: 80, facing: x < 100 ? 1 : -1, team: slot, ...more });
const MOVES = Array.from({ length: 700 }, (_, id) => id).filter((id) => moveVfxSignature(id));
const basicOf = (shape) => MOVES.find((id) => clearHitShape(id) === shape);
const BUMP = basicOf("bump"), SLASH = basicOf("slash"), CLAW = basicOf("claw"), SPECIAL = 580;
const contact = (id, moveId) => ({ type: "MOVE_CONTACT", contact: { actionId: 7, id, moveId, actorId: null, slot: 0, targetSlot: 1, casterPoint: [40 * 4096, 60 * 4096, 0], targetPoint: [160 * 4096, 60 * 4096, 0], sourcePoint: [160 * 4096, 60 * 4096, 0] } });
const strikeOf = (moveId) => ({ moveId, slot: 1, attackerSlot: 0 });

test("only ordinary attacks take the plain mark", () => {
  assert.ok(BUMP && SLASH && CLAW, "each of the three shapes is in use");
  for (const moveId of MOVES) assert.equal(clearHitShape(moveId) !== null, moveVfxSignature(moveId).tier === "basic", `move ${moveId}`);
  assert.equal(clearHitShape(999999), null);
});

test("every shape, weight and direction has its frames", () => {
  const { clips } = JSON.parse(fs.readFileSync("assets/production/data-arena/pb-pixel-parts/clear-hit.json", "utf8"));
  const want = ["l", "m", "h"].flatMap((w) => [`bump-${w}0`, `bump-${w}1`, `bump-${w}2`, `slash-${w}`, `claw-${w}`]).flatMap((clip) => [`${clip}-rim`, `${clip}-core`]);
  for (const clip of want) assert.ok(clips[clip]?.length > 0, clip);
});

test("one mark on the struck side of the body, gone in a quarter of a second, still while the picture is held", async (t) => {
  const { player, step, shown } = await realAtlas(t);
  const bodies = new Map([[0, body(0, 40)], [1, body(1, 160)]]);
  for (const [moveId, shape] of [[BUMP, "bump"], [SLASH, "slash"], [CLAW, "claw"]]) {
    step({ bodies, events: [contact(moveId, moveId)] });
    assert.ok(player.ownsContact(moveId), "none of the old sheets");
    assert.ok(player.strike(strikeOf(moveId), bodies.get(1), bodies.get(0), "heavy"));
    const marks = shown("front");
    assert.equal(marks.length, 2, "its coloured rim and its white core");
    assert.ok(marks.every((m) => m.clip.startsWith(`clear-hit/${shape}-h`) && m.x > 120 && m.x < 160), JSON.stringify(marks));
    for (let i = 0; i < 6; i++) step({ bodies, held: true, dt: 16 });
    assert.deepEqual(shown("front").map((m) => m.clip), marks.map((m) => m.clip), "held with the bodies");
    for (let ms = 0; ms <= CLEAR_HIT.ms.heavy; ms += 16) step({ bodies, dt: 16 });
    assert.equal(shown("front").length, 0);
  }
  step({ bodies, events: [contact(900, SPECIAL)] });
  assert.equal(player.takesHit(SPECIAL), false); assert.equal(player.strike(strikeOf(SPECIAL), bodies.get(1), bodies.get(0), "heavy"), false);
});

test("the mark goes with a body that slides back and stays where a falling body was struck", async (t) => {
  const { player, step, shown } = await realAtlas(t);
  const bodies = new Map([[0, body(0, 40)], [1, body(1, 160)]]);
  player.strike(strikeOf(BUMP), bodies.get(1), bodies.get(0), "medium");
  step({ bodies, dt: 16 }); const at = shown("front")[0].x;
  bodies.set(1, body(1, 160, { drawnX: 175 })); step({ bodies, dt: 16 });
  assert.equal(Math.round(shown("front")[0].x - at), 15, "with the body as drawn");
  bodies.set(1, body(1, 220, { down: true })); step({ bodies, dt: 16 });
  assert.equal(Math.round(shown("front")[0].x - at), 15, "not with the fall");
});

/** Blows of one ordinary attack on slot 1 at the given times; what the layer shows for them. */
function fight(blows, { atlasReady = true, ms = 900 } = {}) {
  return withFakeCanvas(() => {
    const PIXI = fakePixi(), struck = [], screen = new PIXI.Container(), front = new PIXI.Container(), back = new PIXI.Container(), info = [body(0, 40), body(1, 160)], seen = [];
    const ctx = { artRect: { x: 0, y: 0, width: 300, height: 200 }, nativeScale: 1, localTeam: 0, viewport: { width: 300, height: 200 }, opponentsOf: (slot) => [1 - slot], slotInfo: (slot) => info[slot],
      camera: { zoom: 1, x: 0, y: 0, director: { shake() {}, sequence() {}, slowMo() {} } },
      autoMoveAtlas: { ownsActor: () => false, ownsContact: () => atlasReady, body: () => null, settle: () => true, takesHit: () => atlasReady, strike: (event) => struck.push(event) } };
    const layer = createBattleFxLayer({ PIXI, worldBack: back, worldFront: front, screen, juicy: true, describeMove: () => null, moveNameOf: () => "", nameOfSlot: () => "" });
    const texts = (node) => [node.visible && node.text ? node.text : null, ...(node.visible ? node.children.flatMap(texts) : [])].filter(Boolean);
    for (let now = 0; now <= ms; now += 16) {
      const events = blows.filter(([at]) => at >= now && at < now + 16).map(([, damage], i) => ({ type: "HIT", contactId: now + i, moveId: BUMP, slot: 1, attackerSlot: 0, damage, critical: false }));
      const view = { clock: { frames: now / 16 }, combatants: [], impactEffects: [], nativeLifecycle: { effectActors: [], active: [], timing: { pause: 0 } } };
      layer.update(view, ctx, 16, events); layer.updateScreen({ viewport: ctx.viewport, view, ctx, dtMs: 16 });
      seen.push([now, texts(screen).filter((s) => /^\d+$/.test(s)), layer.getDiagnostics().particles]);
    }
    layer.dispose();
    return { struck, seen };
  });
}

test("a blow that does nothing keeps the battle's own burst; the plain presentation keeps everything", async (t) => {
  const { player, step } = await realAtlas(t), bodies = new Map([[0, body(0, 40)], [1, body(1, 160)]]);
  const actor = (id, selector) => ({ id, point: [160 * 4096, 60 * 4096, 0], origin: { actionId: 7, slot: 0, moveId: BUMP, selector } });
  const view = { nativeLifecycle: { effectActors: [actor(1, 0x12e), actor(2, 0x5101)] } };
  step({ bodies, view });
  assert.equal(player.ownsActor(1), false, "blocked: the battle says so itself"); assert.equal(player.ownsActor(2), true);
  const plain = await realAtlas(t, { plainHits: false });
  plain.step({ bodies, view, events: [contact(5, BUMP)] });
  assert.equal(plain.player.ownsActor(2), false); assert.equal(plain.player.takesHit(BUMP), false);
});

test("two blows in one picture: never two marks on one body", async (t) => {
  const { player, step, shown } = await realAtlas(t), bodies = new Map([[0, body(0, 40)], [1, body(1, 160)]]);
  step({ bodies });
  for (const tier of ["light", "heavy"]) player.strike(strikeOf(BUMP), bodies.get(1), bodies.get(0), tier);
  assert.equal(shown("front").length, 2, "one rim and one core");
  step({ bodies, dt: 16 });
  assert.ok(shown("front").length === 2 && shown("front").every((m) => m.clip.includes("bump-h")), "then the later one");
});

test("quick blows count up in one number over the head, which then leaves", () => {
  const { struck, seen } = fight([[0, 12], [200, 9], [400, 20]]);
  assert.equal(struck.length, 3, "each blow has its mark");
  assert.ok(seen.every(([, numbers]) => numbers.length <= 1), "never two numbers");
  assert.deepEqual([...new Set(seen.flatMap(([, n]) => n))], ["12", "21", "41"]);
  const later = fight([[0, 12], [800, 9]], { ms: 1600 });
  assert.deepEqual([...new Set(later.seen.flatMap(([, n]) => n))], ["12", "9"], "a new exchange has a new number");
  assert.equal(later.seen.at(-1)[1].length, 0);
  const pair = fight([[0, 12], [560, 10], [561, 10]], { ms: 1300 }); // two at once just as the last number would leave
  assert.ok(pair.seen.every(([, n]) => n.length <= 1) && pair.seen.some(([, n]) => n[0] === "20"), "both count in one number");
});

test("without its art the old presentation stays", () => {
  const { struck, seen } = fight([[0, 12]], { atlasReady: false });
  assert.equal(struck.length, 0); assert.ok(seen.some(([, numbers]) => numbers.includes("12")));
});
