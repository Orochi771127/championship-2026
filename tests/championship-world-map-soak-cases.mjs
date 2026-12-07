// World map survival (2026-12-01): the phone soak's own arithmetic (worldSoak.js, ?worldSoak=1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { worldSoakInterrupted, worldSoakVerdict, worldSoakFrames, installWorldGlMeter } from '../src/championship/worldMap/worldSoak.js';

test('a page iOS killed mid-run says where, from the address alone', () => {
  assert.deepEqual(worldSoakInterrupted({ hash: '#x=1&worldSoakAt=3:hm09' }), { index: 3, mapId: 'hm09' });
  assert.equal(worldSoakInterrupted({ hash: '' }), null);
  assert.equal(worldSoakInterrupted({ hash: '#worldSoakAt=junk' }), null);
});

test('memory is flat when the late zones sit near the early ones; growth is called out', () => {
  const rows = values => values.map(gpuMb => ({ gpuMb }));
  assert.equal(worldSoakVerdict(rows([110, 62, 54, 58, 54, 62, 54, 71, 63, 72])).flat, true, 'the first zone warms caches and is left out');
  const growing = worldSoakVerdict(rows([60, 50, 52, 54, 90, 120, 140]));
  assert.equal(growing.flat, false);
  assert.ok(growing.growthMb > 60);
  assert.equal(worldSoakVerdict(rows([1, 2])).flat, null, 'too short to say');
});

test('frames: median rate, the slowest frame and the hitches over 50 ms', () => {
  assert.deepEqual(worldSoakFrames([16.7, 16.7, 16.6, 80, 16.7, 0, 5000]), { fps: 60, worst: 80, hitches: 1 });
  assert.deepEqual(worldSoakFrames([]), { fps: 0, worst: 0, hitches: 0 });
});

test('the meter counts uploads minus frees on WebGL2, and the soak writes no storage', () => {
  class Fake { activeTexture() {} bindTexture() {} texStorage2D() {} texImage2D() {} deleteTexture() {} bindBuffer() {} bufferData() {} deleteBuffer() {} }
  const scope = { WebGL2RenderingContext: Fake };
  const meter = installWorldGlMeter(scope), gl = new Fake(), tex = {}, buf = {};
  gl.bindTexture(0x0de1, tex); gl.texStorage2D(0x0de1, 1, 0, 64, 32);
  gl.bindBuffer(0x8892, buf); gl.bufferData(0x8892, 1000, 0);
  assert.equal(meter.bytes, 64 * 32 * 4 + 1000);
  gl.deleteTexture(tex); gl.deleteBuffer(buf);
  assert.equal(meter.bytes, 0);
  assert.equal(installWorldGlMeter(scope), meter, 'installed once');
  const source = readFileSync(new URL('../src/championship/worldMap/worldSoak.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /setItem|localStorage|sessionStorage/);
  // The soak plays a trip with a tamer that cannot fall: it must never settle into the player's save.
  const session = readFileSync(new URL('../src/championship/worldMap/worldMapSession.js', import.meta.url), 'utf8');
  const settle = session.slice(session.indexOf('function settleTrip('), session.indexOf('function settleTrip(') + 260);
  assert.match(settle, /if \(soak\) return;/);
});
