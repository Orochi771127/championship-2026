// 3v3 floor marks (Owner 2026-12-13 「3v3 data arena的要確認地坑都正確」): a crack or a pit sits where the blow
// landed, under the struck body (not on the empty floor between the two partners), stays there while the body is
// knocked back, and lies on the floor layer below the bodies instead of being painted over their feet.
import { resetMoveShows } from '../src/championship/presentation/dataArena/dataArenaMoveVariants.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createPbMoveScripts, pbMoveBody } from '../src/championship/presentation/dataArena/dataArenaPbMoveScripts.js';

import { createPbTemplateEngine, PB_DECLARATIVE_MOVES } from '../src/championship/presentation/dataArena/dataArenaPbMoveTemplates.js';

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
  const brush = (name) => (target, x, y) => { if (name === 'ring') draws.push([target.layerName, name, x, y]); if (name === 'crater') craters.push({ layer: target?.layerName, x, y }); return layer('brush'); };
  const px = new Proxy({}, { get: (_t, key) => brush(key) });
  const api = { spawnP() {}, addHero: (h) => heroes.push({ age: 0, ...h }), addDecal: (d) => decals.push(d), rand: () => 0.5, px };
  const scripts = createPbMoveScripts(api);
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
  return { scripts, decals, craters, run, get electric() { return createPbTemplateEngine(api, px).compileAll(PB_DECLARATIVE_MOVES); } };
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

test('flying landings keep the impact on the torso and ground rings underneath, with and without the atlas', () => {
  for (const atlas of [false, true]) {
    for (const key of ['drillPeck', 'bounce', 'braveBird', 'fly', 'skyAttack']) {
      const draws = [], { scripts, decals, run } = harness(draws, atlas);
      scripts[key].hit({ x: 512, y: 328, groundY: 380, angle: Math.PI, final: true });
      run(0.7);
      const marks = draws.filter(([, clip]) => ['ring', 'ellipse', 'takeoff-dust'].includes(clip));
      assert.ok(marks.length, key);
      for (const [layer, , x, y] of marks) {
        assert.equal(layer, 'under', key);
        assert.equal(x, 512);
        assert.ok(y >= 380 && y <= 386);
      }
      if (key === 'fly' || key === 'skyAttack') {
        assert.ok(decals.some(d => d.kind === 'crack' && d.x === 512 && d.y === 386));
      }
      if (atlas && ['fly', 'braveBird', 'skyAttack'].includes(key)) {
        assert.ok(draws.some(([layer, clip, x, y]) => layer === 'top' &&
          (clip === 'cross-hit' || clip === 'plume-burst') && x === 512 && y === 328), key);
      }
    }
  }
});

test('each hidden diver keeps a ground cue that ends with the lunge', () => {
  for (const key of ['bounce', 'fly', 'skyAttack']) {
    const draws = [], { scripts, run } = harness(draws, true);
    let active = true;
    scripts[key].release({ angle: Math.PI, follow: () => active ? { x: 460, y: 112, footY: 360, alpha: 0 } : null });
    run(0.34);
    assert.ok(draws.some(([layer, clip, x, y]) => layer === 'under' && x === 460 &&
      Math.abs(y - 360) <= 3 && ['clear-ring', 'bird-shadow'].includes(clip)), key);
    active = false;
    draws.length = 0;
    run(0.8);
    assert.equal(draws.length, 0, key);
  }
});

test('wind support poses last until their own final sweep without borrowing a hit', () => {
  for (const [key, id] of [['tailwind', 'pb-290'], ['defog', 'pb-052']]) {
    const draws = [], { scripts, run } = harness(draws, true);
    scripts[key].release({ follow: () => ({ x: 520, y: 304, footY: 340 }) });
    const hold = pbMoveBody(id).pose.holdKey;
    run(hold - 0.15);
    assert.ok(draws.length);
    draws.length = 0;
    run(0.05);
    assert.ok(draws.length, key + ' still has a visible tail');
    run(0.15);
    draws.length = 0;
    run(0.1);
    assert.equal(draws.length, 0, key);
  }
});

test('martial shockwaves stay under the original impact even as the target recoils', () => {
  for (const key of ['auraSphere', 'forcePalm', 'dynamicPunch', 'hammerArm']) {
    for (const angle of [0, Math.PI]) {
      for (const atlas of [true, false]) {
        const draws = [], { scripts, run } = harness(draws, atlas);
        scripts[key].hit({ x: 410, y: 320, groundY: 378, angle, follow: () => ({ x: 505, y: 311 }) });
        run(0.35);
        const floor = draws.filter(([, kind, , y]) => kind === 'ellipse' && y >= 378);
        assert.ok(floor.length, key);
        for (const [layer, , x] of floor) {
          assert.equal(layer, 'under', key);
          assert.equal(x, 410, key);
        }
      }
    }
  }
});

test('martial slams read at the torso before dust, rubble and pillars settle behind the actors', () => {
  for (const [key, mark] of [['bodyPress', 'dust-shear'], ['flyingPress', 'dust-shear'],
    ['superpower', 'crystal'], ['seismicToss', 'stone'], ['rockSmash', 'stone'], ['lowKick', null]]) {
    const draws = [], { scripts, run, decals } = harness(draws, true);
    scripts[key].hit({ x: 412, y: 322, groundY: 380, angle: Math.PI, hitIndex: 1, final: true });
    run(1 / 60);
    if (key !== 'rockSmash') {
      assert.ok(draws.some(([l, k, x, y]) => l === 'top' && k === 'hit-petals' && x === 412 && y === 322), key);
    }
    run(0.6);
    if (mark) {
      const parts = draws.filter(([, k]) => k === mark);
      assert.ok(parts.length && parts.every(([l]) => l === 'under'), key);
      assert.ok(decals.some(d => d.x === 412 && d.y === 388 && d.kind === 'crack'), key);
    }
    run(1.05);
    draws.length = 0;
    run(0.2);
    assert.ok(!draws.some(([, k]) => k === 'crystal' || k === 'hit-petals'), key);
  }
});

test('bulk up holds the release through the final flex without waiting for a victim', () => {
  const draws = [], { scripts, run } = harness(draws, true);
  scripts.bulkUp.release({ follow: () => ({ x: 500, y: 310, footY: 350 }) });
  const hold = pbMoveBody('pb-031').pose.holdKey;
  run(hold - 0.1);
  draws.length = 0;
  run(0.04);
  assert.ok(draws.length > 0);
  run(0.15);
  draws.length = 0;
  run(0.1);
  assert.equal(draws.length, 0);
});

test('granite impacts use the torso while the ground stays under the hit in either direction', () => {
  for (const angle of [0, Math.PI]) {
    for (const key of ['accelerock', 'ancientPower', 'headSmash', 'powerGem', 'rockTomb', 'rockWrecker', 'rollout']) {
      const draws = [], { scripts, decals, run } = harness(draws, true);
      scripts[key].hit({ x: 440, y: 290, groundY: 354, angle, hitIndex: 3, final: true });
      run(0.1);
      const clip = key === 'powerGem' ? 'prism-flash' : 'shale-spray';
      assert.ok(draws.some(([l, k, x, y]) => l === 'top' && k === clip && x === 440 && y === 290), key);
      run(0.8);
      for (const d of decals) {
        assert.equal(d.x, 440);
        assert.ok(d.y >= 354 && d.y <= 362);
      }
      if (key === 'rockTomb' || key === 'headSmash') {
        const part = key === 'rockTomb' ? 'strata-pillar' : 'salt-dust';
        const ground = draws.filter(([, k]) => k === part);
        assert.ok(ground.length && ground.every(([l]) => l === 'under'), key);
      }
      if (key === 'rollout') {
        assert.ok(draws.some(([l, k, x, y]) => l === 'under' && k === 'ring' && x === 440 && y === 358));
      }
    }
  }
});

test('granite floor marks stay on the lower layer with or without loaded art', () => {
  for (const atlas of [false, true]) {
    const draws = [], { scripts, run } = harness(draws, atlas);
    const follow = () => ({ x: 350, y: 300, footY: 348 });
    scripts.ancientPower.cast({ follow, windup: 0.72 });
    scripts.rockTomb.hit({ x: 400, y: 310, groundY: 350 });
    scripts.rockWrecker.projectile({ follow });
    scripts.stealthRock.release({ follow });
    run(1.5);
    const floor = draws.filter(([, k, , y]) => k === 'ellipse' && y >= 347);
    assert.ok(floor.length);
    assert.ok(floor.every(([l]) => l === 'under'));
    if (!atlas) {
      const pillars = draws.filter(([, k, pts]) => k === 'poly' && pts.length === 6 && pts[1] === 360);
      assert.ok(pillars.length && pillars.every(([l]) => l === 'under'));
    }
  }
});

test('sand recovery stays near the caster without a rectangular veil and ends with the pose', () => {
  for (const angle of [0, Math.PI]) {
    const draws = [], { scripts, run } = harness(draws, true);
    scripts.sandstorm.release({ follow: () => ({ x: 450, y: 295, footY: 354 }), angle });
    const hold = pbMoveBody('pb-240').pose.holdKey;
    run(hold - 0.1);
    const sand = draws.filter(([, k]) => k === 'sand-column');
    assert.ok(sand.length && sand.every(([l, , x]) => l === 'under' && Math.abs(x - 450) <= 44));
    assert.ok(!draws.some(([, k]) => k === 'rect'));
    draws.length = 0;
    run(0.05);
    assert.ok(draws.some(([, k]) => k === 'sand-column'));
    run(0.1);
    draws.length = 0;
    run(0.1);
    assert.equal(draws.length, 0);
  }
});

test('floating stones finish their flight before the release pose ends and leave no sprites after expiry', () => {
  const draws = [], { scripts, run } = harness(draws, true);
  scripts.stealthRock.release({ follow: () => ({ x: 440, y: 290, footY: 350 }), angle: Math.PI });
  run(pbMoveBody('pb-275').pose.holdKey);
  draws.length = 0;
  run(1 / 60);
  assert.equal(draws.filter(([l, k]) => l === 'top' && k === 'trap-flint').length, 9);
  assert.equal(draws.filter(([l, k]) => l === 'under' && k === 'ellipse').length, 9);
  run(4.5);
  draws.length = 0;
  run(0.2);
  assert.equal(draws.length, 0);
});

test('rock wrecker bridges the release frame once, then yields to the projectile', () => {
  for (const angle of [0, Math.PI]) {
    const draws = [], { scripts, run } = harness(draws, true);
    scripts.rockWrecker.release({ follow: () => ({ x: 400, y: 315, footY: 360 }), angle });
    run(1 / 60, undefined, 1 / 60);
    const rocks = draws.filter(([, k]) => k === 'basalt-core');
    assert.equal(rocks.length, 1);
    assert.equal(rocks[0][2], 400 + Math.cos(angle) * 48);
    draws.length = 0;
    run(0.25);
    assert.ok(!draws.some(([, k]) => k === 'basalt-core'));
  }
});

test('electric shots arrive at chest height and keep the floor ring at contact through recoil', () => {
  for (const angle of [0, Math.PI]) {
    const draws = [], { electric, run } = harness(draws, true);
    const follow = () => ({ x: 405, y: 286, footY: 336, angle, gold: true });
    for (const [key, clip] of [['electroBall','charge-flecks']]) {
      electric[key].projectile({ follow, life: 0.1 });
      run(0.15);
      assert.ok(draws.some(([l, k, x, y]) => l === 'top' && k === clip && x === 405 && y === 286));
    }
    // The bolt falls from the sky: nothing flies across to the target (Owner 2026-12-23).
    draws.length = 0;
    electric.thunderbolt.projectile({ follow, life: 0.1 });
    run(0.15);
    assert.ok(!draws.some(([, k]) => k === 'lance-head'));
    draws.length = 0;
    electric.electroBall.hit({ x: 410, y: 298, groundY: 348, follow });
    run(0.4);
    const rings = draws.filter(([l,k,,,rx]) => l === 'under' && k === 'ellipse' && rx > 20);
    assert.ok(rings.length && rings.every(([, , x, y]) => x === 410 && y === 348));
  }
});

test('electric attacks keep their own contacts on the target with the atlas loaded', () => {
  for (const [key, clip] of Object.entries({
    discharge: 'contact-splinters', spark: 'contact-splinters', thunder: 'contact-splinters',
    thunderPunch: 'knuckle-cuff', shockWave: 'split-core', thunderbolt: 'contact-splinters',
    voltTackle: 'contact-splinters', wildCharge: 'contact-splinters'
  })) {
    const draws = [], { electric, run } = harness(draws, true);
    electric[key].hit({ x: 406, y: 282, groundY: 354, angle: Math.PI, hitIndex: 1, final: true,
      caster: () => ({x: 600, y: 290}) });
    run(0.1);
    assert.ok(draws.some(([l,k,x,y]) => l === 'top' && k === clip && x === 406 && y === 282), key);
    run(6);
    draws.length = 0;
    run(0.1);
    assert.equal(draws.length, 0, key);
  }
});

test('placed electric net stays on its original floor and magnet poles finish with the pose', () => {
  for (const atlas of [true, false]) {
    const draws = [], { electric, run } = harness(draws, atlas);
    const spot = {x: 402, y: 330, radius: 90, delay: 0.6};
    electric.thunderWave.release({ foe: () => spot });
    run(0.6);
    assert.ok(draws.length && draws.every(([l]) => l === 'under'));
    electric.thunderWave.area(spot);
    run(0.52);
    if (atlas) assert.ok(draws.some(([l,k,x,y]) => l === 'under' && k === 'contact-splinters' && x === 402 && y === 330));
    draws.length = 0;
    electric.magnetRise.release({ follow: () => ({x: 380, y: 302, footY: 344}) });
    const hold = pbMoveBody('pb-172').pose.holdKey;
    run(hold - 0.08);
    draws.length = 0;
    run(0.04);
    assert.ok(draws.length);
    run(0.15);
    draws.length = 0;
    run(0.1);
    assert.equal(draws.length, 0);
  }
});

test('electric shots and impact crowns still draw when the atlas is cold', () => {
  for (const key of ['thunderbolt','wildCharge','thunder','spark']) {
    const draws = [], { electric, run } = harness(draws);
    if (key === 'thunderbolt') {
      electric[key].projectile({follow: () => ({x: 350, y: 244, angle: 0}), life: 0.1});
      run(0.15);
      assert.ok(draws.length > 0);
      draws.length = 0;
    }
    electric[key].hit({ x: 350, y: 244, groundY: 300, angle: 0, final: true });
    run(0.08);
    assert.ok(draws.some(([l]) => l === 'top'), key);
  }
});

test('Solar Beam reaches a moving torso on the actual hit frame in either direction', () => {
  for (const side of [1, -1]) {
    const draws = [], { scripts, run } = harness(draws, true);
    const follow = () => ({ x: 500, y: 320, waistX: 502, waistY: 326, footY: 352 });
    let target = { x: 500 + side * 215, y: 360, footY: 395, flight: 0.16 };
    const angle = side === 1 ? 0 : Math.PI;
    scripts.solarBeam.release({ follow, foe: () => target, angle });
    const tip = () => draws.filter(d => d[1] === 'sap').at(-1);
    run(0.06, undefined, 1/60);
    assert.ok(Math.abs(tip()[2] - 500) < 200, 'beam has a visible flight');
    target = { x: 500 + side * 220, y: 346, groundY: 381 };
    run(0.001);
    assert.ok(Math.abs(tip()[2] - target.x) < 0.01);
    assert.ok(Math.abs(tip()[3] - target.y) < 0.01);
    target = null;
    run(0.28);
    assert.ok(tip()[3] < 346, 'ray continues upward after contact');
    draws.length = 0;
    run(0.10);
    assert.ok(tip(), 'ray is still visible late in the sweep');
    run(0.52);
    draws.length = 0;
    run(0.20);
    // Its last light hangs on the line for a moment (dataArenaBeamDress.js); the ray itself is gone.
    assert.ok(draws.every(d => d[0] === 'under' || d[1] === 'mote' || d[1] === 'twinkle'), 'only the floor burns and the embers outlast the held pose');
    assert.ok(pbMoveBody('pb-266').pose.holdKey >= 0.68);
  }
});

test('Solar Beam is poured straight into the foe every second time, and stays on a foe it pushes back', () => {
  resetMoveShows();
  const draws = [], { scripts, run } = harness(draws, true);
  const follow = (actionId) => () => ({ x: 500, y: 320, waistX: 502, waistY: 326, footY: 352, casterId: 'a1', actionId });
  const tips = () => draws.filter(d => d[1] === 'sap');
  const cast = (actionId) => {
    let foe = { x: 700, y: 326, footY: 360, groundY: 360 };
    draws.length = 0;
    scripts.solarBeam.release({ follow: follow(actionId), foe: () => foe, angle: 0 });
    run(0.3, undefined, 1 / 60);
    foe = { x: 740, y: 326, footY: 360, groundY: 360 };
    draws.length = 0;
    run(0.25, undefined, 1 / 60);
    const end = tips().at(actionId === 2 ? -4 : -1); // the poured ray's tip comes before its three flying leaves
    run(2.6);
    return end;
  };
  const sweep = cast(1), pour = cast(2);
  assert.ok(sweep[3] < 316, `the first cast sweeps up past the foe: ${sweep[3]}`);
  assert.ok(Math.abs(pour[3] - 326) < 8 && pour[2] > 725, `the second stays in the foe: ${pour[2]}, ${pour[3]}`);
  assert.ok(cast(3)[3] < 316, 'and the third sweeps again');
  resetMoveShows();
});

test('Solar Beam plants one fixed mark below the real hit and releases every part', () => {
  const draws = [], { scripts, run } = harness(draws, true);
  scripts.solarBeam.hit({ x: 411, y: 320, groundY: 385, follow: () => ({ x: 490, y: 285 }) });
  run(0.13);
  const leaves = draws.filter(d => d[1] === 'leaf-crown');
  assert.ok(leaves.length > 0);
  for (const d of leaves) assert.deepEqual(d, ['under', 'leaf-crown', 411, 385]);
  const flash = draws.find(d => d[0] === 'top' && d[1] === 'poly')[2];
  assert.equal(flash[1], 320);
  assert.equal(flash[4], 411);
  run(2.6);
  draws.length = 0;
  run(0.20);
  assert.deepEqual(draws, []);
});

test('Solar Beam keeps the original charge, ray, and hit when the grove pack is unavailable', () => {
  const draws = [], { scripts, run } = harness(draws);
  const follow = () => ({ x: 100, y: 300, footY: 325 });
  scripts.solarBeam.cast({ follow, windup: 0.9 });
  run(0.99);
  assert.ok(draws.some(d => d[0] === 'top' && d[1] === 'poly'));
  draws.length = 0;
  scripts.solarBeam.release({ follow, angle: 0 });
  run(0.35);
  assert.ok(draws.some(d => d[0] === 'top' && d[1] === 'poly' && Math.max(...d[2]) > 330));
  run(2.6);
  draws.length = 0;
  scripts.solarBeam.hit({ x: 360, y: 300, groundY: 340 });
  run(0.13);
  for (const layer of ['top', 'under']) assert.ok(draws.some(d => d[0] === layer && d[1] === 'poly'));
});

test('gem glints hold the actual contact past the volley and then clear', () => {
  const draws = [], { scripts, run } = harness(draws, true);
  scripts.powerGem.hit({ x: 407, y: 276 });
  run(0.23);
  draws.length = 0;
  run(0.04);
  assert.ok(draws.some(([layer, clip, x, y]) =>
    layer === 'top' && clip === 'prism-flash' && x === 407 && y === 276));
  run(0.1);
  draws.length = 0;
  run(0.1);
  assert.equal(draws.length, 0);
});
