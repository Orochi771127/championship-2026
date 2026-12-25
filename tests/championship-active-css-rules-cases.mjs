// Prelaunch batch 2, PL-012 (2026-12-08): the stylesheets the game page loads keep the UI rules
// (no backdrop filter, no blur, no bare ease-in-out, hidden guards), the first-run sheets follow
// the reading size, and the title's own rules stay exactly as they were.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { activeSheets, checkActiveSheets, cssViolations, DYNAMIC_SHEETS } from '../scripts/qa/check-active-css.mjs';
import { READING_SHEETS, literalSizes, scaleSheet } from '../scripts/qa/apply-text-scale.mjs';

const read = file => fs.readFileSync(file, 'utf8');

test('every stylesheet the game page loads keeps the UI rules', () => {
  const report = checkActiveSheets();
  assert.ok(report.length >= 20, `${report.length} active sheets`);
  for (const entry of report) {
    assert.equal(entry.missing, false, `${entry.file} is linked but missing`);
    assert.deepEqual(entry.violations.map(v => `${v.line} ${v.rule} ${v.text}`), [], entry.file);
  }
});

test('the run-time sheet list names every stylesheet the code links itself', () => {
  const loaded = new Set();
  const walk = dir => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) {
    for (const m of read(p).matchAll(/new URL\(\s*['"](\.{1,2}\/[^'"]+\.css)['"]\s*,\s*import\.meta\.url\s*\)/g)) loaded.add(path.relative('.', path.resolve(path.dirname(p), m[1])).split(path.sep).join('/'));
  } } };
  walk('src/championship');
  assert.ok(loaded.size >= 4, [...loaded].join(', '));
  for (const file of loaded) assert.ok(DYNAMIC_SHEETS.includes(file) || activeSheets().includes(file), `${file} is loaded at run time but not checked`);
  for (const file of DYNAMIC_SHEETS) assert.ok(fs.existsSync(file), file);
});

test('the checker finds each rule break and lets the allowed forms through', () => {
  const rules = source => cssViolations(source).map(v => v.rule);
  assert.deepEqual(rules('.a { backdrop-filter: blur(8px); }'), ['backdrop-filter', 'blur']);
  assert.deepEqual(rules('.a { -webkit-backdrop-filter: var(--glass); }'), ['backdrop-filter']);
  assert.deepEqual(rules('.a * { backdrop-filter: none !important; -webkit-backdrop-filter: none; }'), []);
  assert.deepEqual(rules('.a { filter: blur(2px) brightness(.4); }'), ['blur']);
  assert.deepEqual(rules('.a { animation: pulse 1s ease-in-out infinite; }'), ['ease-in-out']);
  assert.deepEqual(rules('.a { animation: pulse 1s var(--ease-loop) infinite; transition: transform 1s var(--ease-in-out); } :root { --ease-in-out: ease; }'), []);
  assert.deepEqual(rules('.cm-sheet { display: grid; }'), ['hidden-guard']);
  assert.deepEqual(rules('.cm-sheet:where(:not([hidden])) { display: grid; } .cm-sheet[hidden] { display: none; } dialog[open] .x-panel { display: flex; }'), []);
  assert.deepEqual(rules('@keyframes card { from { display: block; } }'), []);
  assert.deepEqual(rules('/* .cm-card { display: grid; backdrop-filter: blur(2px) } */ .plain { display: grid; }'), [], 'comments are not read');
  assert.deepEqual(rules('#cm-title .cm-title__panel { display: grid; animation: a 1s ease-in-out; }'), [], 'the title is protected');
  assert.deepEqual(rules('#cm-opening .cm-cutscene__panels { display: grid; } .cm-opening-story__card { backdrop-filter: blur(4px); }'), [], 'the opening is protected');
});

test('the loop curve is a token equal to the keyword, and there is no glass left in the tokens', () => {
  const tokens = read('src/championship/app/ui/tokens.css');
  assert.match(tokens, /--ease-loop: cubic-bezier\(0\.42, 0, 0\.58, 1\);/, 'the CSS ease-in-out curve, so no loop changed speed');
  assert.doesNotMatch(tokens.replace(/\/\*[\s\S]*?\*\//g, ''), /--backdrop-glass:\s*blur/);
  const vn = read('src/championship/app/ui/storyVn.css');
  assert.match(vn, /\.cm-vn__stage::before \{[^}]*var\(--vn-backdrop, none\) 50% 92% \/ 9000% auto no-repeat;[^}]*filter: brightness\(0\.32\) saturate\(1\.2\)/,
    'the portrait band keeps the scene tint by zooming the backdrop, not by blurring it');
});

test('the tutorial follows the reading size; the title keeps its own sizes', () => {
  for (const file of ['src/championship/app/onboarding.css', 'src/championship/app/opening.css', 'src/championship/app/interactiveTutorial.css']) {
    assert.ok(READING_SHEETS.includes(file), file);
    assert.equal(literalSizes(read(file)), 0, file);
  }
  const opening = read('src/championship/app/opening.css');
  assert.match(opening, /#cm-title \.cm-title__name \{ font-size:29px; \}/, 'title rules are not rewritten');
  assert.match(opening, /\.cm-install h2 \{ font-size:20px;/, 'the title install dialog is not rewritten');
  // Owner 2026-12-25: the prologue has no sizes, box or keys of its own; it wears the game's (tokens.css, storyVn.css).
  const prologue = read('src/championship/app/openingStory.css');
  assert.deepEqual([...prologue.matchAll(/font-size:\s*([^;]+);/g)].map(row => row[1]).filter(size => !/^var\(--fs-[a-z0-9-]+\)$/.test(size)), [], 'every size is one of the shared --fs steps');
  assert.match(read('src/championship/app/ui/storyVn.css'), /\.cm-vn, #cm-opening \{\s*--vn-gold:/, 'story mode and the prologue read one set of colours');
  assert.match(read('src/championship/app/onboarding.css'), /\.cm-tutorial-guidance \.cm-guide-line \{ font-size: calc\(13px \* var\(--text-scale, 1\)\);/, 'the tutorial follows the reading size');
  assert.equal(scaleSheet('#cm-title .t { font-size: 13px; } .x { font-size: 0.8rem; }', '--text-scale'),
    '#cm-title .t { font-size: 13px; } .x { font-size: calc(0.8rem * var(--text-scale, 1)); }');
  assert.equal(literalSizes('#cm-title .t { font-size: 13px; } .x { font: 800 1rem/1 serif; }'), 1);
});
