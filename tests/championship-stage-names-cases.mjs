import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { generationName } from '../src/championship/text/zhHant.js';
import { GENERATIONS_EN } from '../src/championship/text/gameText.en.js';
import { GENERATIONS_JA } from '../src/championship/text/gameText.ja.js';
import { GENERATIONS_TH } from '../src/championship/text/gameText.th.js';
import { GENERATIONS_VI } from '../src/championship/text/gameText.vi.js';
import { TEXT_EN } from '../src/championship/text/uiText.en.js';
import { TEXT_JA } from '../src/championship/text/uiText.ja.js';
import { TEXT_TH } from '../src/championship/text/uiText.th.js';
import { TEXT_VI } from '../src/championship/text/uiText.vi.js';

// Owner 2026-12-18 (STAGE_NAMES_20261218): 幼年期Ⅰ → 初生體, 幼年期Ⅱ → 幼生體, 成長期 → 成長體, 成熟期 → 成熟體,
// in every language and on every screen.
const root = new URL('..', import.meta.url);
const files = (dir, out = []) => {
  for (const entry of readdirSync(new URL(`${dir}/`, root), { withFileTypes: true })) {
    if (entry.isDirectory()) files(join(dir, entry.name).replaceAll('\\', '/'), out);
    else if (/\.(js|mjs|json|html)$/.test(entry.name)) out.push(`${dir}/${entry.name}`);
  }
  return out;
};
// What a line shows: the line without its comments. The rule files' own "note" is for the maintainers.
const shown = line => /^\s*(\/\/|\*|\/\*)/.test(line) || /^\s*"notes?":/.test(line) ? '' : line.replace(/(^|[\s;,{}()])\/\/.*$/, '$1').replace(/\/\*.*?\*\//g, '');
const OLD = /幼年期|成長期|成熟期|\bBaby I\b|\bBaby II\b|\bBaby(?:-| )stage\b|ทารก|วัยเติบโต|วัยโตเต็มที่|[Ss]ơ sinh I/;

test('no shown text keeps an old stage name, in any language', () => {
  const left = [];
  for (const file of [...files('src'), 'championship.html']) {
    const text = readFileSync(new URL(file, root), 'utf8');
    if (!OLD.test(text)) continue;
    text.split(/\r?\n/).forEach((line, index) => { if (OLD.test(shown(line))) left.push(`${file}:${index + 1}`); });
  }
  assert.deepEqual(left, []);
});

test('each language names the four stages, and the dictionaries say the same as the Dex', () => {
  assert.deepEqual([1, 2, 3, 4].map(n => generationName(n)), ['初生體', '幼生體', '成長體', '成熟體']);
  assert.deepEqual(GENERATIONS_JA.slice(1, 5), ['初生体', '幼生体', '成長体', '成熟体']);
  assert.deepEqual(GENERATIONS_EN.slice(1, 5), ['Hatchling', 'Youngling', 'Junior', 'Prime']);
  assert.deepEqual(GENERATIONS_TH.slice(1, 5), ['ร่างแรกเกิด', 'ร่างเยาว์วัย', 'ร่างเติบโต', 'ร่างโตเต็มที่']);
  assert.deepEqual(GENERATIONS_VI.slice(1, 5), ['Sơ sinh', 'Ấu thể', 'Thiếu niên', 'Trưởng thành']);
  for (const [names, dictionary] of [[GENERATIONS_EN, TEXT_EN], [GENERATIONS_JA, TEXT_JA], [GENERATIONS_TH, TEXT_TH], [GENERATIONS_VI, TEXT_VI]]) {
    for (const stage of [1, 2, 3, 4]) assert.equal(dictionary[generationName(stage)], names[stage], `${generationName(stage)} → ${names[stage]}`);
  }
});
