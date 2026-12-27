// WING_FLIGHT_20261223: winged partners take off, fly, use moves in the air and land in 3v3, and fly part of their way on
// the ranch and in the hunt. A way of showing them only: the fight and the field never read it.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { WINGED_PARTNERS, wingedPartner } from '../src/championship/contracts/wingedPartners.js';
import { createArenaFlight, createArenaFlightView, flightDesire, FLIGHT_RULES, stepArenaFlight, steerFlight } from '../src/championship/modes/dataArena/dataArenaFlight.js';
import { createArenaFlightArt, createFieldFlight, WING_FLIGHT_CODES } from '../src/championship/presentation/wingFlightArt.js';
import { createReviewedArenaPlayback } from '../src/championship/presentation/reviewedCharacterAnimation.js';
import { LASSO_RULES } from '../src/championship/hunt/capture/ropeLassoGesture.js';
import { attachReviewedCharacterAnimation } from '../src/championship/presentation/reviewedCharacterLoader.js';

const root = path.resolve(import.meta.dirname, '..');
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const selection = readJson('src/data/championship/reviewed-animation-selection.v1.json').characters;
const documentOf = (code) => {
  const d = readJson(selection.find((c) => c.displayCode === code).path);
  return Array.isArray(d.frames) ? { ...d, frames: Object.fromEntries(d.frames.map(({ id, ...f }) => [id, f])) } : d;
};
const HEADINGS = ['D', 'DR', 'R', 'UR', 'U', 'UL', 'L', 'DL'];
const frozen = (value) => new Proxy(value, { set(_, key) { throw Error(`the flight wrote ${String(key)}`); } });
const body = (extra = {}) => ({ id: 1, speciesId: 'species-154', x: 0, y: 0, vx: 0, vy: 0, hp: 100, hitstun: 0, ...extra });

test('every winged partner has a take-off, a wing beat and a landing among its own drawings, in all eight headings', () => {
  assert.deepEqual([...WING_FLIGHT_CODES].sort(), WINGED_PARTNERS.map((w) => w.code).sort());
  const onFoot = [];
  for (const { code, speciesIndex } of WINGED_PARTNERS) {
    const document = documentOf(code), art = createArenaFlightArt(document);
    assert.equal(wingedPartner(document.speciesId)?.speciesIndex, speciesIndex, code);
    for (const heading of HEADINGS) {
      const set = art.setOf(heading);
      assert.ok(set, `${code} ${heading}`);
      for (const frame of [...set.up, ...set.fly, ...set.down]) assert.ok(document.frames[frame.assetId], `${code} ${heading} ${frame.assetId}`);
      assert.ok(new Set(set.fly.map((f) => f.assetId)).size > 1, `${code} ${heading}: the wings have to move`);
    }
    if (!createFieldFlight(document)) onFoot.push(code);
  }
  assert.deepEqual(onFoot, ['MA17'], 'only MA17 has no ranch drawing with open wings');
  assert.equal(createArenaFlightArt(documentOf('MA21')), null, 'no wings, no flight');
});

test('a redrawn partner flies on its own flight clips, never on its new attack drawings', () => {
  const document = documentOf('UL31'), old = readJson('assets/production/characters/chibi-pixel-20261123/UL31/animation.public-v1.json');
  assert.ok(document.clips.some((c) => c.action === 'fly'), 'the redrawn set must be the selected one');
  const own = createArenaFlightArt(document), was = createArenaFlightArt(old);
  for (const heading of HEADINGS) {
    const clip = document.clips.find((c) => c.mode === 'arena' && c.action === 'fly' && c.direction === heading);
    assert.deepEqual(own.setOf(heading).fly.map((f) => f.assetId), clip.frames.map((f) => f.assetId), heading);
    const blows = new Set(document.clips.filter((c) => c.mode === 'arena' && c.action === 'melee').flatMap((c) => c.frames.map((f) => f.assetId)));
    assert.ok(own.setOf(heading).fly.every((f) => !blows.has(f.assetId)), heading);
    assert.ok(was.setOf(heading), 'the earlier set still flies by the table');
  }
});

test('a flight gathers, climbs, stays up, tires, and settles without a jump in height', () => {
  const flight = createArenaFlight('species-154'), phases = [];
  let last = 0;
  for (let time = 0; time < 12; time += 1 / 60) {
    stepArenaFlight(flight, 1 / 60, time, { wants: true });
    if (phases.at(-1) !== flight.phase) phases.push(flight.phase);
    assert.ok(Math.abs(flight.z - last) < 4.5, `${flight.phase} jumped ${flight.z - last}`);
    last = flight.z;
    if (flight.phase === 'FLY' && flight.t > 0.5) assert.ok(Math.abs(flight.z - flight.style.height) < 1);
  }
  assert.deepEqual(phases.slice(0, 5), ['GROUND', 'TAKEOFF', 'FLY', 'LAND', 'GROUND']);
});

test('it picks the air or the ground by the situation', () => {
  assert.ok(flightDesire({ gap: 380, move: 'FAR' }) > 0.62, 'far away with a shot ready: up');
  assert.ok(flightDesire({ gap: 200, move: 'WING' }) > 0.62, 'a move made with the wings: up');
  assert.ok(flightDesire({ gap: 90, move: 'NEAR' }) < 0.38, 'nose to nose with a blow ready: down');
  // The cast itself lands it (next but one test); before that a stamp is only a reason to stay down.
  assert.ok(flightDesire({ gap: 200, move: 'GROUND' }) < 0.5, 'a stamp needs its feet');
  assert.ok(flightDesire({ gap: 380, move: 'FAR', energy: 0.1 }) < flightDesire({ gap: 380, move: 'FAR' }) - 0.3, 'tired: less keen');
  const tired = Object.assign(createArenaFlight('species-154'), { energy: FLIGHT_RULES.minEnergy - 0.1, t: 5 });
  stepArenaFlight(tired, 1 / 60, 5, { wants: true });
  assert.equal(tired.phase, 'GROUND', 'too tired to take off');
});

test('by hand: walk on to take off, stand to land, a move changes nothing', () => {
  const flight = createArenaFlight('species-154'), hold = (seconds, facts) => { for (let t = 0; t < seconds; t += 1 / 60) steerFlight(flight, 1 / 60, facts); return flight.wants; };
  assert.equal(hold(0.5, { moving: true }), false);
  assert.equal(hold(0.5, { moving: true }), true);
  assert.equal(hold(3, { moving: false, casting: true }), true);
  assert.equal(hold(FLIGHT_RULES.manualStop + 0.1, { moving: false }), false);
});

test('launches, holds and knock-outs bring it down; a ground move lands it first; a new partner starts on its feet', () => {
  const view = createArenaFlightView({ moveKind: (id) => id === 'stamp' ? 'GROUND' : id ? 'FAR' : null }), foe = body({ id: 2, x: 400 });
  let time = 0, now = null;
  const run = (seconds, extra = {}, options = {}) => { for (let t = 0; t < seconds; t += 1 / 60) { time += 1 / 60; now = view.update(frozen(body(extra)), frozen(foe), { time, ...options }); } return now; };
  assert.equal(run(4).phase, 'FLY');
  assert.equal(run(0.05, { cast: { moveId: 'stamp' } }).phase, 'LAND');
  assert.equal(run(1.2, { cast: { moveId: 'stamp' } }).z, 0);
  assert.equal(run(5).phase === 'GROUND', false);
  assert.equal(run(0.02, { air: { t: 0 } }).phase, 'FALL');
  assert.equal(run(0.4, { hp: 0 }).z, 0);
  run(5);
  assert.equal(run(0.02, {}, { seat: 1 }).z, 0);
  assert.equal(createArenaFlightView({ moveKind: () => null }).update(body({ speciesId: 'species-034' }), foe, { time: 1 }), null);
});

test('a paused fight holds the height, and the same fight always gives the same flight', () => {
  const fly = (pause) => {
    const view = createArenaFlightView({ moveKind: () => 'FAR' }), out = [];
    for (let i = 0; i < 400; i++) {
      out.push(view.update(body(), body({ id: 2, x: 400 }), { time: i / 60 }).z);
      if (pause && i === 200) for (let k = 0; k < 90; k++) assert.equal(view.update(body(), body({ id: 2, x: 400 }), { time: i / 60 }).z, out.at(-1));
    }
    return out;
  };
  assert.deepEqual(fly(false), fly(true));
});

test('a form without wings that appears in the air drops to its feet; a form with wings stays up; a swap starts on the ground', () => {
  const far = { x: 400, y: 0 }, up = () => {
    const view = createArenaFlightView({ moveKind: () => 'FAR' });
    let time = 0, now = null;
    while (!(now?.phase === 'FLY' && now.z > 30) && time < 20) now = view.update(body(), far, { time: time += 1 / 30 });
    assert.ok(now.z > 30); return { view, time, z: now.z };
  };
  const bare = up(), held = bare.view.update(body(), far, { time: bare.time, speciesId: 'species-001', ready: false });
  assert.equal(held.z, bare.z, 'the film stops the clock: the height is held');
  assert.equal(held.phase, 'GROUND', 'no wing drawings on a body without wings');
  const drop = [];
  for (let i = 1, now = held; now && i < 30; i++) { now = bare.view.update(body(), far, { time: bare.time + i / 60, speciesId: 'species-001', ready: false }); drop.push(now?.z ?? 0); }
  assert.ok(drop[0] > 0 && drop[0] < bare.z && drop.at(-1) === 0 && drop.length < 12, String(drop));
  // Through a middle form without wings to a winged one, and into a form that flies lower: never a jump.
  const chain = up(), ease = (view, time, speciesId, from) => {
    let last = view.update(body(), far, { time, speciesId }).z;
    assert.equal(last, from, speciesId);
    for (let i = 1; i < 60; i++) { const z = view.update(body(), far, { time: time + i / 60, speciesId }).z; assert.ok(Math.abs(z - last) < 6, `${speciesId} ${last} ${z}`); last = z; }
    assert.ok(Math.abs(last - wingedPartner(speciesId).style.height) < 0.5, `${speciesId} ${last}`);
  };
  assert.equal(chain.view.update(body(), far, { time: chain.time, speciesId: 'species-173', ready: false }).z, chain.z);
  ease(chain.view, chain.time, 'species-195', chain.z);
  const lower = up();
  ease(lower.view, lower.time, 'species-162', lower.z);
  const swap = up();
  assert.equal(swap.view.update(body(), far, { time: swap.time, speciesId: 'species-001', ready: false, seat: 1 }), null);
});

test('in 3v3 the wing beat stands in for walking and standing only; hurt, faint and moves keep their drawings', () => {
  const document = documentOf(WINGED_PARTNERS.find((w) => w.speciesIndex === 154).code);
  const play = () => createReviewedArenaPlayback(document, { flightArt: createArenaFlightArt(document) });
  const flight = { phase: 'FLY', t: 1, z: 40 }, at = { time: 5, vx: 60, vy: 0, facing: 1 };
  const flying = play().sample({ ...at, flight });
  assert.match(flying.clipId, /^flight:/);
  assert.doesNotMatch(play().sample({ ...at }).clipId, /^flight:/);
  assert.doesNotMatch(play().sample({ ...at, flight, hurt: true, hitFlash: 1, hp: 0 }).clipId ?? '', /^flight:/);
});

// ---- ranch and hunt, through the real loader
const fileFetch = async (url) => {
  const bytes = fs.readFileSync(path.join(root, new URL(url).pathname));
  return { ok: true, json: async () => JSON.parse(bytes.toString()), text: async () => bytes.toString(), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
};
const PIXI = { Rectangle: class { constructor(x, y, width, height) { Object.assign(this, { x, y, width, height }); } },
  Texture: class { constructor(o) { Object.assign(this, o); } destroy() {} },
  Assets: { async load() { return { source: { pixelWidth: 4096, pixelHeight: 4096, resolution: 1 } }; }, async unload() {} } };
async function fieldActor(speciesIndex, presentation) {
  const entry = selection.find((c) => c.displayCode === WINGED_PARTNERS.find((w) => w.speciesIndex === speciesIndex).code);
  const animations = [0, 2, 3, 11, 20].map((id) => ({ id, playbackMode: 2, frames: [{ ticks: 10 }, { ticks: 10 }] }));
  const bundle = await attachReviewedCharacterAnimation({ PIXI, speciesId: entry.speciesId, usage: 'general', baseUrl: 'http://127.0.0.1:8773/championship.html', fetchImpl: fileFetch,
    bundle: { runtime: { sides: { main: { animations }, sub: { animations: [] } } }, getDiagnostics: () => ({}), async dispose() {},
      createActor() { return { sprite: { texture: {}, anchor: { set(x, y) { this.x = x; this.y = y; } } }, controller: { setAnimation() {}, getSnapshot: () => null }, nativeFramePresenter: { apply: () => ({ native: true }) } }; } } });
  let ms = 0, x = 0, tick = 0;
  const actor = bundle.createActor({ animation: 0, presentation, now: () => ms });
  const run = (seconds, sequenceId, { speed = 0, state = 2 } = {}) => {
    const seen = [];
    for (let i = 0; i < seconds * 60; i++) {
      ms += 1000 / 60; tick++; x += speed ? 4096 : 0;
      if (presentation === 'hunt') actor.nativeFramePresenter.setTravelSpeed(speed);
      const at = tick % 20, frame = { sequenceId, state, frameIndex: at < 10 ? 0 : 1, elapsedQ12: at % 10 * 4096, active: true,
        ...(presentation === 'raising' ? { actorAuthority: 'NORMAL_RAISING', positionQ12: [x, 0, 0], nativeFrame: tick } : {}) };
      seen.push({ ...actor.nativeFramePresenter.apply(frame) });
    }
    return seen;
  };
  return { bundle, actor, run };
}
const flew = (frames) => frames.filter((f) => /^flight:/.test(f.clipId));

test('ranch: a partner that walks on flies, comes down when it stops, and never on a cage prop', async () => {
  const { bundle, actor, run } = await fieldActor(154, 'raising');
  assert.equal(flew(run(0.8, 2, { speed: 30 })).length, 0, 'it walks first');
  const air = run(2, 2, { speed: 30 });
  assert.ok(flew(air).length > 60 && Math.max(...air.map((f) => f.flightLift)) > 12);
  const stop = run(1.5, 0);
  assert.equal(stop.at(-1).flightLift, 0);
  assert.doesNotMatch(stop.at(-1).clipId, /^flight:/);
  actor.nativeFramePresenter.setGrounded(true);
  assert.equal(flew(run(6, 2, { speed: 30 })).length, 0);
  await bundle.dispose();
});

test('ranch: a short stroke in the air brings it down all the way, and no flight drawing keeps a hurt flash', async () => {
  const { bundle, run } = await fieldActor(154, 'raising');
  run(0.8, 2, { speed: 30 });
  assert.ok(run(1.5, 2, { speed: 30 }).at(-1).flightLift > 10);
  assert.ok(run(0.05, 11).at(-1).flightLift > 0, 'the stroke ends while it is still up');
  assert.equal(run(0.4, 0).at(-1).flightLift, 0);
  await bundle.dispose();
  for (const { speciesIndex } of WINGED_PARTNERS) {
    const own = await fieldActor(speciesIndex, 'raising');
    assert.ok(flew(own.run(3, 2, { speed: 30 })).every((f) => !f.effect), String(speciesIndex));
    await own.bundle.dispose();
  }
});

test('hunt: a rope drawn round the body in the air still catches it: the height never leaves the rope margin', () => {
  for (const { code, style } of WINGED_PARTNERS) assert.ok(style.field * 1.06 <= LASSO_RULES.catchMargin, `${code} ${style.field}`);
});

test('hunt: a flying partner is drawn higher from the same spot, and a caught one is back on the ground at once', async () => {
  const { bundle, run } = await fieldActor(154, 'hunt');
  const walk = run(0.5, 2, { speed: 58 }).at(-1), air = flew(run(3, 3, { speed: 106 })), high = air.reduce((a, b) => (a.flightLift > b.flightLift ? a : b));
  assert.ok(high.flightLift > 12);
  assert.ok(high.geometry.nativeBounds[3] < -6, 'its feet are off the ground');
  assert.ok(walk.geometry.nativeBounds[3] > -4);
  const caught = run(0.4, 20);
  assert.equal(flew(caught).length, 0);
  assert.equal(caught.at(-1).flightLift, 0);
  assert.equal(flew(run(2, 2, { speed: 0 })).length, 0, 'a partner that goes nowhere stays down');
  await bundle.dispose();
});
