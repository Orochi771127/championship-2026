// PL-016 (prelaunch batch 2, 2026-12-08): the Journey's talent web closes on Escape and hands focus back,
// and the save key keeps a 44x44 touch area without sitting on the ranch partner card's close key.
// The live check (390x844 Journey, 375x812 ranch) is in the batch report; these lock the rules in source.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';

const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const body = (text, head) => {
  const start = text.indexOf(head);
  assert.ok(start >= 0, `${head} is present`);
  let depth = 0;
  // The body opens after the parameter list (which may hold its own destructuring braces).
  for (let i = head.startsWith('function') ? text.indexOf(') {', start) + 2 : text.indexOf('{', start); i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  throw new Error(`${head} never closes`);
};

test('Escape closes the talent web and its listener leaves with it', () => {
  const screen = source('src/championship/app/journeyScreen.js');
  const open = body(screen, 'function openTalentSheet()');
  assert.match(open, /sheet\.setAttribute\("role", "dialog"\)/);
  // One keydown listener on the page's own document, removed by `release`.
  assert.match(open, /doc\?\.addEventListener\?\.\("keydown", onKey\)/);
  assert.match(open, /release: \(\) => doc\?\.removeEventListener\?\.\("keydown", onKey\)/);
  // Only Escape, and only when no inner control (an open reading) already used the key.
  assert.match(open, /event\.key !== "Escape" \|\| event\.defaultPrevented/);
  assert.match(open, /closeTalentSheet\(\{ returnFocus: true \}\)/);
  // Focus starts on the close key inside the web.
  assert.match(open, /shut\.focus\?\.\(/);

  const close = body(screen, 'function closeTalentSheet(');
  assert.ok(close.indexOf('talentSheet.release()') >= 0 && close.indexOf('talentSheet.release()') < close.indexOf('talentSheet.sheet.remove()'),
    'the listener is released before the web leaves the page');
  assert.match(close, /\[data-journey-action="open-talents"\]'\)\?\.focus\?\./, 'focus goes back to the key that opened the web');

  // Leaving the Journey with the web still open releases the listener too.
  assert.match(screen, /dispose\(\) \{[^}]*talentSheet\?\.release\(\)/);
  // The opener the focus returns to is the one the card paints.
  assert.match(screen, /dataset\.journeyAction = "open-talents"/);
});

// Resolve `min(a, calc(50% - 22px))` for a box of `size` px (padding box), as the browser does.
const inset = (size, floor) => Math.min(floor, size / 2 - 22);
const hit = (outer, border, floor) => { const padding = outer - 2 * border; return padding - 2 * inset(padding, floor); };

test('the save key reaches 44x44 at any size, and the ranch key fills its own 44px square', () => {
  const styles = source('src/championship/app/styles.css');
  const base = styles.match(/\.cm-status-bar__save::after \{([^}]*)\}/);
  assert.ok(base, 'base touch-area rule');
  assert.match(base[1], /inset: min\(-8px, calc\(50% - 22px\)\) min\(-4px, calc\(50% - 22px\)\)/);
  // The 30x28 mark the audit measured (1px base border, 3px arcade border) and the plain 28px mark.
  for (const border of [1, 3]) for (const [w, h] of [[30, 28], [28, 28], [80, 28], [44, 44]]) {
    assert.ok(hit(w, border, -4) >= 44, `${w}x${h} (border ${border}) is ${hit(w, border, -4)} across`);
    assert.ok(hit(h, border, -8) >= 44, `${w}x${h} (border ${border}) is ${hit(h, border, -8)} tall`);
  }
  // A wide notice keeps the old 4px side margin, not more: neighbours keep their taps.
  assert.equal(hit(120, 1, -4), 126);

  const ranch = styles.match(/\.cm-status-bar\[data-screen="RAISING_HOME"\] \.cm-status-bar__save::after \{([^}]*)\}/);
  assert.ok(ranch, 'ranch touch-area rule');
  assert.match(ranch[1], /inset: min\(0px, calc\(50% - 22px\)\)/);
  for (const border of [1, 3]) assert.equal(hit(44, border, 0), 44, 'exactly the 44px key, corners included');
});

test('ranch readouts clear the floating save key the same way they clear the title-match chip', () => {
  const ranch = source('src/championship/app/intRh2Styles.css');
  const block = body(ranch, '@media (max-width: 600px) {\n  body:has(#cm-root[data-active-screen="RAISING_HOME"]:not([hidden])):has(.cm-status-bar__matches');
  const offsets = [...block.matchAll(/\{ --cm-match-notice-offset: calc\(var\(--cm-touch\) \+ 6px\); \}/g)];
  assert.equal(offsets.length, 2, 'the chip and the save key both push readouts down by one key plus the gap');
  assert.match(block, /:has\(\.cm-status-bar\[data-screen="RAISING_HOME"\] \.cm-status-bar__save:not\(\[hidden\]\)\)/);
  // The partner card reads that offset (it never covers the key it now clears).
  assert.match(ranch, /\.int-rh2-companion\[data-placement="top"\],[\s\S]{0,200}top: calc\(var\(--cm-status-bar-height, var\(--hud-height\)\) \+ var\(--cm-match-notice-offset, 0px\) \+ 8px\)/);
  // The key floats at the same height on narrow screens.
  assert.match(source('src/championship/app/ui/screenLayout.css'), /\.cm-status-bar__save-slot \{ position: absolute; right: max\(10px, var\(--safe-right\)\); top: calc\(100% \+ 6px\); width: var\(--cm-touch\); \}/);
});
