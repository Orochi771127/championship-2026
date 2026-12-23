#!/usr/bin/env node
// Active stylesheet rules (prelaunch batch 2, PL-012, 2026-12-08).
//
// The sheets the game page really loads (linked from championship.html, or loaded at run time by
// the code) keep the UI rules of .agents/skills/game-ui-cyber-pop:
//   - no backdrop filter other than `none` (a filter over the live canvas costs frames on phones);
//   - no blur( anywhere (solid or translucent grounds instead);
//   - no bare `ease-in-out` keyword: idle loops use the --ease-loop token, moves the --ease-* tokens;
//   - a rule that shows a dialog, sheet, panel, card, menu... with display: flex|grid|block carries a
//     :not([hidden]) guard (written :where(:not([hidden])) so the cascade is unchanged), so the hidden
//     attribute always wins.
// Rules on the title (#cm-title, its install dialog) and the opening (#cm-opening, .cm-opening*) are the
// protected zero-diff surfaces and are not read (the arcade theme already turns every backdrop filter off there).
// Font sizes are checked by scripts/qa/apply-text-scale.mjs --check.
//
//   node scripts/qa/check-active-css.mjs [--json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROTECTED_SELECTOR } from './apply-text-scale.mjs';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Sheets the code links at run time (Data Arena, Journey, world map, gacha machine). */
export const DYNAMIC_SHEETS = Object.freeze([
  'src/championship/app/ui/news.css', 'src/championship/app/ui/resultCard.css',
  'src/championship/app/dataArena.css', 'src/championship/app/ui/journey.css',
  'src/championship/worldMap/worldMap.css', 'src/championship/app/cyberGacha.css'
]);
export { PROTECTED_SELECTOR } from './apply-text-scale.mjs';
const RISKY_SELECTOR = /(?:modal|dialog|overlay|panel|drawer|sheet|popup|toast|curtain|backdrop|notice|menu|card)/i;
const SHOWN = /\bdisplay\s*:\s*(?:flex|grid|block|inline-flex|inline-grid)\b/;
const KEYFRAME = /^\s*(?:from|to|[\d.]+%)(?:\s*,\s*(?:from|to|[\d.]+%))*\s*$/;

/** Repository-relative paths of every stylesheet the game page loads. */
export function activeSheets(root = repo) {
  const html = fs.readFileSync(path.join(root, 'championship.html'), 'utf8');
  const linked = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="\.\/([^"?]+\.css)/g)].map(m => m[1]);
  return [...new Set([...linked, ...DYNAMIC_SHEETS])];
}

/** Every rule break in one sheet: [{ rule, line, text }]. */
export function cssViolations(source) {
  const masked = String(source).replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  const lineAt = index => masked.slice(0, index).split('\n').length;
  const found = [];
  for (const block of masked.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const selector = block[1].slice(block[1].lastIndexOf(';') + 1).trim();
    if (PROTECTED_SELECTOR.test(selector)) continue;
    const body = block[2], bodyAt = block.index + block[1].length + 1;
    for (const m of body.matchAll(/(?:-webkit-)?backdrop-filter\s*:\s*([^;}]+)/gi)) {
      const value = m[1].replace(/!important/i, '').trim().toLowerCase();
      if (!['none', 'initial', 'unset'].includes(value)) found.push({ rule: 'backdrop-filter', line: lineAt(bodyAt + m.index), text: m[0].trim() });
    }
    for (const m of body.matchAll(/\bblur\(/gi)) found.push({ rule: 'blur', line: lineAt(bodyAt + m.index), text: body.slice(m.index, m.index + 40).trim() });
    for (const m of body.matchAll(/(?<![-\w])ease-in-out\b/g)) found.push({ rule: 'ease-in-out', line: lineAt(bodyAt + m.index), text: selector.slice(0, 80) });
    if (!KEYFRAME.test(selector) && SHOWN.test(body) && RISKY_SELECTOR.test(selector)
      && !selector.includes(':not([hidden])') && !selector.includes('[hidden]') && !selector.includes('[open]'))
      found.push({ rule: 'hidden-guard', line: lineAt(block.index + block[1].length - block[1].trimStart().length), text: selector.slice(0, 120) });
  }
  return found;
}

export function checkActiveSheets(root = repo) {
  return activeSheets(root).map(file => {
    const full = path.join(root, file);
    return { file, missing: !fs.existsSync(full), violations: fs.existsSync(full) ? cssViolations(fs.readFileSync(full, 'utf8')) : [] };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = checkActiveSheets();
  const broken = report.filter(entry => entry.missing || entry.violations.length);
  if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 1));
  else for (const entry of broken) {
    if (entry.missing) console.log(`${entry.file}: missing`);
    for (const v of entry.violations) console.log(`${entry.file}:${v.line} ${v.rule} ${v.text}`);
  }
  const total = broken.reduce((sum, entry) => sum + entry.violations.length + (entry.missing ? 1 : 0), 0);
  console.log(total ? `FAIL: ${total} rule breaks in ${broken.length} of ${report.length} active sheets` : `PASS: ${report.length} active sheets keep the UI rules`);
  process.exit(total ? 1 : 0);
}
