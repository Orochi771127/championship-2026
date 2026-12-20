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

test('the tutorial follows the reading size; the title and the opening keep their own sizes', () => {
  for (const file of ['src/championship/app/onboarding.css', 'src/championship/app/opening.css', 'src/championship/app/interactiveTutorial.css']) {
    assert.ok(READING_SHEETS.includes(file), file);
    assert.equal(literalSizes(read(file)), 0, file);
  }
  const opening = read('src/championship/app/opening.css');
  assert.match(opening, /#cm-title \.cm-title__name \{ font-size:29px; \}/, 'title rules are not rewritten');
  assert.match(opening, /\.cm-install h2 \{ font-size:20px;/, 'the title install dialog is not rewritten');
  assert.match(opening, /\.cm-opening-story__card \{\n  position: absolute;\n  top: 50%;/, 'opening rules are not rewritten');
  assert.match(opening, /\.cm-opening-story__text \{[^}]*backdrop-filter: var\(--backdrop-glass\);/, 'not even their (already inert) glass');
  assert.match(read('src/championship/app/onboarding.css'), /#cm-opening \.cm-name-slot__count \{[^}]*font-size: 12px;/, 'nor the opening in the onboarding sheet');
  assert.match(read('src/championship/app/onboarding.css'), /\.cm-tutorial-guidance \.cm-guide-line \{ font-size: calc\(13px \* var\(--text-scale, 1\)\);/, 'the tutorial follows the reading size');
  assert.equal(scaleSheet('#cm-title .t { font-size: 13px; } .x { font-size: 0.8rem; }', '--text-scale'),
    '#cm-title .t { font-size: 13px; } .x { font-size: calc(0.8rem * var(--text-scale, 1)); }');
  assert.equal(literalSizes('#cm-title .t { font-size: 13px; } .x { font: 800 1rem/1 serif; }'), 1);
});

// Owner 2026-12-20: on a 4K TV with large text the browser leaves 1280 x 547, and the opening took that for a phone on its side.
test('the opening calls a window a sideways phone only when it is narrow, or very short and touched', () => {
  const css = read('src/championship/app/onboarding.css'), PHONE = '(orientation: landscape) and (max-height: 560px) and (max-width: 959.98px), (orientation: landscape) and (max-height: 500px) and (pointer: coarse)';
  const blocks = [...css.matchAll(/^@media ([^{]+) \{\n([\s\S]*?)^\}/gm)].map(([, query, body]) => ({ query, body }));
  const beside = blocks.filter(({ body }) => /\.cm-story-scenes \{ right: 42%; \}|\.cm-egg-answer__shell \{ grid-area: 1 \/ 1 \/ -1 \/ 2; \}/.test(body));
  assert.deepEqual(beside.map(block => block.query), [PHONE, PHONE], 'the story and the egg that answers use the same test');
  // A tiny evaluator for exactly the features these queries use, so the windows below are checked, not only the wording.
  const matches = (query, { width, height, pointer }) => query.split(',').some(part => [...part.matchAll(/\((?:(min|max)-)?(width|height|pointer|orientation|aspect-ratio): ([\w./]+?)(?:px)?\)/g)].every(([, bound, feature, value]) =>
    feature === 'orientation' ? (width >= height ? 'landscape' : 'portrait') === value : feature === 'pointer' ? pointer === value : feature === 'aspect-ratio' ? width / height >= value.split('/')[0] / value.split('/')[1]
      : bound === 'min' ? (feature === 'width' ? width : height) >= Number(value) : (feature === 'width' ? width : height) <= Number(value)));
  const wide = blocks.filter(({ body }) => /--story-side: 258px;/.test(body));
  assert.equal(wide.length, 1);
  assert.match(wide[0].body, /\.cm-story-window \{ left: 50%; right: auto; top: calc\([^;]+; bottom: auto; width: var\(--story-wide\); aspect-ratio: 3 \/ 2; translate: -50% -50%; \}/, 'the picture stands in the middle');
  assert.match(wide[0].body, /\.cm-story-replay__head \{ left: 16px;[^}]*width: calc\(\(100% - var\(--story-wide\)\) \/ 2 - 28px\);[^}]*white-space: normal; \}/, 'the title of the replay has the whole room beside the picture and may take a second line');
  assert.deepEqual(blocks.filter(({ body }) => /\.cm-egg-answer__egg \{ max-height:/.test(body)).map(block => block.query), [wide[0].query], 'the egg that answers uses the same windows');
  const letter = blocks.filter(({ body }) => /\.cm-opening__letter:has\(> \.cm-opening__gift\) \{ display: grid;/.test(body));
  assert.ok(letter.length === 1 && matches(letter[0].query, { width: 1280, height: 410, pointer: 'fine' }) && matches(letter[0].query, { width: 844, height: 390, pointer: 'coarse' }) && !matches(letter[0].query, { width: 1280, height: 547, pointer: 'fine' }), 'the letter lies on its side only in very short windows');
  const kind = view => (matches(PHONE, view) ? 'phone' : matches(wide[0].query, view) ? 'wide' : 'other');
  const view = (width, height, pointer = 'fine') => ({ width, height, pointer });
  for (const window of [view(1280, 547), view(1280, 560), view(1280, 560.5), view(1280, 561), view(1097, 444), view(960, 540, 'none'), view(1366, 650), view(1280, 700), view(1280, 547, 'coarse')]) assert.equal(kind(window), 'wide', JSON.stringify(window));
  for (const phone of [view(667, 375, 'coarse'), view(844, 390, 'coarse'), view(956, 440, 'coarse'), view(1000, 450, 'coarse')]) assert.equal(kind(phone), 'phone', JSON.stringify(phone));
  for (const window of [view(390, 844, 'coarse'), view(1366, 768), view(1920, 940), view(1024, 672, 'coarse'), view(1024, 700), view(960, 700)]) assert.equal(kind(window), 'other', JSON.stringify(window));
});
