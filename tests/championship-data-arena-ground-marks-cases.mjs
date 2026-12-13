// 3v3 floor marks (Owner 2026-12-13 「3v3 data arena的要確認地坑都正確」): a crack or a pit sits where the blow
// landed, under the struck body (not on the empty floor between the two partners), stays there while the body is
// knocked back, and lies on the floor layer below the bodies instead of being painted over their feet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPbMoveScripts } from '../src/championship/presentation/dataArena/dataArenaPbMoveScripts.js';

function harness(draws = [], atlas = false) {
  const decals = [], craters = [], heroes = [];
  // A drawing layer that accepts any chained call (ellipse().fill(), moveTo().lineTo().stroke(), ...).
  const layer = (name) => {
    const chain = new Proxy(function () {}, { get: (_t, key) => key === 'layerName' ? name : (...args) => { draws.push([name, key, ...args]); return chain; }, apply: () => chain });
    return chain;
  };
  const g = { top: layer('top'), add: layer('add'), under: layer('under'), part(pack, clip, phase, x, y, opts) {
    if (atlas) draws.push([opts?.layer ?? 'top', clip, x, y]);
    return atlas;
  } };
  const brush = (name) => (target, x, y) => { if (name === 'crater') craters.push({ layer: target?.layerName, x, y }); return layer('brush'); };
  const px = new Proxy({}, { get: (_t, key) => brush(key) });
  const scripts = createPbMoveScripts({ spawnP() {}, addHero: (h) => heroes.push({ age: 0, ...h }), addDecal: (d) => decals.push(d), rand: () => 0.5, px });
  const run = (seconds, onStep = () => {}, dt = 1 / 30) => {
    for (let s = 0; s < seconds; s += dt) {
      onStep(s);
      for (const h of heroes) {
        if (h.age >= h.life) continue;
        h.age += dt;
        h.draw(h, Math.min(1, h.age / h.life), dt, g);
      }
    }
  };
  return { scripts, decals, craters, run };
}

test('chops, kicks and punches crack the floor under the struck body, facing either way', () => {
  for (const key of ['doubleKick', 'dynamicPunch', 'counter', 'karateChop', 'crossChop', 'brickBreak']) {
    for (const angle of [0, Math.PI]) {
      const { scripts, decals } = harness();
      scripts[key].hit({ x: 400, y: 370, groundY: 400, angle, hitIndex: 0, follow: () => ({ x: 400, y: 370, footY: 400 }) });
      const marks = decals.filter((d) => d.kind === 'crack' || d.kind === 'scorch');
      assert.ok(marks.some((d) => d.kind === 'crack'), `${key} still cracks the floor`);
      for (const d of marks) assert.equal(d.x, 400, `${key} ${d.kind} sits under the struck body (angle ${angle})`);
    }
  }
});

test('a water pit stays where the blow landed while the body is knocked back, on the floor layer', () => {
  for (const key of ['crabhammer', 'liquidation']) {
    const { scripts, craters, run } = harness();
    let foeX = 500;
    scripts[key].hit({ x: 492, y: 370, groundY: 400, angle: 0, follow: () => ({ x: foeX, y: 370, footY: 400 }) });
    run(4, (s) => { if (s < 0.5) foeX = 500 + 180 * s; });
    assert.ok(craters.length > 0, `${key} leaves a pit`);
    for (const c of craters) {
      assert.equal(c.x, 500, `${key} pit stays where the blow landed`);
      assert.equal(c.layer, 'under', `${key} pit lies below the bodies`);
    }
    // A blow that knocks the foe out has no body to follow: the pit stays on the blow's own point.
    const ko = harness();
    ko.scripts[key].hit({ x: 492, y: 370, groundY: 400, angle: Math.PI, follow: () => null });
    ko.run(4);
    assert.ok(ko.craters.length > 0 && ko.craters.every((c) => c.x === 492 && c.layer === 'under'), `${key} knockout pit`);
  }
});

test('a stomp pit at the caster lies below the caster instead of over its feet', () => {
  const { scripts, craters, run } = harness();
  const caster = () => ({ x: 300, y: 370, footY: 400 });
  scripts.stealthRock.cast({ follow: caster, windup: 0.3 });
  scripts.stealthRock.release({ follow: caster, angle: 0 });
  scripts.stoneEdge.release({ follow: caster, angle: 0 });
  run(1);
  assert.ok(craters.length >= 2, 'both stomps leave a pit');
  for (const c of craters) assert.equal(c.layer, 'under');
});

test('water ground effects stay under the first contact through knockback, including the atlas fallback', () => {
  for (const atlas of [true, false]) {
    for (const angle of [0, Math.PI]) {
      for (const key of ['flipTurn', 'waterfall', 'waveCrash', 'scald', 'surf', 'whirlpool', 'waterGun']) {
        const draws = [], { scripts, run } = harness(draws, atlas);
        let foeX = 500;
        scripts[key].hit({ x: 500, y: 366, groundY: 400, angle, hitIndex: 0, final: true,
          follow: () => ({ x: foeX, y: 366, footY: 400 }) });
        // The defender has moved by the time the first effect frame is drawn.
        foeX = 500 + 200 * Math.cos(angle);
        run(0.38);
        const floor = draws.filter(([layer, kind]) => layer === 'under' && ['ellipse', 'poly', 'undertow'].includes(kind));
        assert.ok(floor.length, key + ' has a mark below the actors');
        for (const [, kind, x] of floor) {
          const xs = kind === 'poly' ? x.filter((_, i) => i % 2 === 0) : [x];
          assert.ok(xs.every(v => Math.abs(v - 500) < 104), key + ' stays at contact');
        }
      }
    }
  }
});

test('water spout drops finish on the torso at the bolt travel time and clear between volleys', () => {
  for (const flight of [0.05, 0.15]) {
    const draws = [], { scripts, run } = harness(draws, true);
    const follow = () => ({ x: 200, y: 270, footY: 300 });
    scripts.waterSpout.cast({ follow });
    scripts.waterSpout.release({ follow, foe: () => ({ x: 450, y: 370, footY: 400, flight }) });
    run(flight, () => {}, 1 / 60);
    const balls = draws.filter(([, kind, x]) => kind === 'globule' && x === 450);
    assert.ok(balls[0][3] < 370 && Math.abs(balls.at(-1)[3] - 370) < 0.01);
    run(0.1);
    draws.length = 0;
    run(0.5);
    assert.ok(!draws.some(([, kind]) => kind === 'globule'));
  }
});
