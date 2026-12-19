// Orientation policy A (Owner 2026-12-07): upright is the phone design base, sideways layouts that
// exist are kept, only the Data Arena relay forces landscape, and a full-screen mode with its own
// layout (the world map) is never squeezed into the 9:16 frame. These cases keep the register in
// portraitFrame.js complete, so a new screen or mode cannot fall into the frame unnoticed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ORIENTATION_POLICY, mountPortraitFrame } from '../src/championship/app/portraitFrame.js';
import { CHAMPIONSHIP_SCREENS } from '../src/championship/app/championshipScreenStack.js';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = file => fs.readFileSync(path.join(repo, file), 'utf8');
const POLICIES = ['upright', 'any', 'landscape'];

test('every screen has an orientation policy', () => {
  assert.deepEqual(Object.keys(ORIENTATION_POLICY.screens).sort(), Object.keys(CHAMPIONSHIP_SCREENS).sort());
  for (const [screen, policy] of Object.entries(ORIENTATION_POLICY.screens)) assert.ok(POLICIES.includes(policy), `${screen}: ${policy}`);
  for (const [mode, entry] of Object.entries(ORIENTATION_POLICY.modes)) {
    assert.ok(POLICIES.includes(entry.phone), `${mode}: ${entry.phone}`);
    assert.match(entry.selector, /^\.[a-z][\w-]*$/, `${mode} names its root by one class`);
  }
});

test('every mode that hides the game root is registered with its own root', () => {
  const main = source('src/championship/app/main.js').split('\n');
  const hiders = new Set();
  let current = null;
  for (const line of main) {
    const head = /^(?:async\s+)?function\s+(\w+)/.exec(line);
    if (head) current = head[1];
    if (/\broot\.hidden\s*=\s*true\b/.test(line)) hiders.add(current);
  }
  hiders.delete('returnToTitle');
  const entries = Object.values(ORIENTATION_POLICY.modes).map(mode => mode.entry);
  assert.deepEqual([...hiders].sort(), [...entries].sort(), 'a mode that hides #cm-root must be listed in ORIENTATION_POLICY.modes');
  const roots = { WORLD_MAP: 'src/championship/worldMap/worldMapSession.js', DATA_ARENA: 'src/championship/app/dataArenaScreen.js' };
  for (const [mode, entry] of Object.entries(ORIENTATION_POLICY.modes)) {
    assert.ok(roots[mode], `${mode} has a known source`);
    const className = entry.selector.slice(1);
    const mounts = new RegExp(`(?:className\\s*=\\s*|el\\(\\s*"div",\\s*)['"]${className}['"]`).test(source(roots[mode]));
    assert.ok(mounts, `${mode} mounts ${entry.selector}`);
  }
});

test('only the Data Arena relay forces landscape', () => {
  const forced = [...Object.entries(ORIENTATION_POLICY.screens).filter(([, policy]) => policy === 'landscape'),
    ...Object.entries(ORIENTATION_POLICY.modes).filter(([, mode]) => mode.phone === 'landscape' || mode.relay === 'landscape')];
  assert.deepEqual(forced.map(([name]) => name), ['DATA_ARENA']);
  assert.match(source('src/championship/app/dataArenaScreen.js'), /needsLandscape/);
});

test('a Journey zone battle is the same landscape 3v3 as the arena (Owner 2026-12-19)', () => {
  const screen = source('src/championship/app/dataArenaScreen.js');
  assert.match(screen, /const needsLandscape = \(\) => isPortrait\(\) && gameMode === "RELAY";/);
  assert.match(screen, /landscapeRelay: gameMode === "RELAY",/);
  assert.match(screen, /relayFieldControls: gameMode === "RELAY",/);
  assert.match(screen, /\n  root\.classList\.add\("da-standalone"\);/, 'one HUD and control pad for both');
  assert.doesNotMatch(screen, /usePortraitMap = \(\) => [^;]*campaign/);
});

function fixture(width, height) {
  const attributes = new Set(), properties = new Map();
  let mounted = null;
  const body = { style: { setProperty: (k, v) => properties.set(k, v), removeProperty: k => properties.delete(k) },
    toggleAttribute: (k, on) => on ? attributes.add(k) : attributes.delete(k), removeAttribute: k => attributes.delete(k) };
  const window = Object.assign(new EventTarget(), { innerWidth: width, innerHeight: height });
  const document = Object.assign(new EventTarget(), { body, activeElement: null,
    querySelector: selector => mounted && selector.split(',').includes(mounted) ? {} : null });
  const controller = mountPortraitFrame({ window, document });
  return { attributes, controller,
    mount(selector) { mounted = selector; controller.refresh(); },
    resize(w, h) { Object.assign(window, { innerWidth: w, innerHeight: h }); window.dispatchEvent(new Event('resize')); } };
}

test('the world map fills the window sideways and on desktop; leaving it restores the frame', () => {
  for (const [width, height] of [[844, 390], [667, 375], [1440, 900]]) {
    const f = fixture(width, height);
    assert.ok(f.attributes.has('data-portrait-frame'), `${width}x${height}: a page with no own layout is framed`);
    f.mount(ORIENTATION_POLICY.modes.WORLD_MAP.selector);
    assert.ok(!f.attributes.has('data-portrait-frame'), `${width}x${height}: the world map is never framed`);
    f.resize(390, 844);
    assert.ok(!f.attributes.has('data-portrait-frame'));
    f.resize(width, height);
    assert.ok(!f.attributes.has('data-portrait-frame'), 'turning back sideways keeps it unframed');
    f.mount(null);
    assert.ok(f.attributes.has('data-portrait-frame'), 'closing the map returns to the framed page');
    f.controller.dispose();
  }
});
