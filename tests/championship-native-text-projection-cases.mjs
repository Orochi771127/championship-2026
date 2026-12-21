// NATIVE_TEXT_20261217: the cartridge's own Japanese strings stay in the research catalogs and never ship.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NATIVE_TEXT_CATALOGS, nativeTextHits, projectNativeText } from '../scripts/public-identity/native-text-projection.mjs';
import { HELP_JA, TITLE_EVENTS_JA } from '../src/championship/text/catalogs.ja.js';
import { getLocale, setLocale } from '../src/championship/text/locale.js';
import { speciesName, titleEventText } from '../src/championship/text/zhHant.js';

const read = (path) => fs.readFileSync(path, 'utf8');
const CATALOGS = 'src/data/championship/catalogs/';
const tracked = (dir) => fs.readdirSync(dir, { recursive: true }).map((file) => `${dir}/${file}`.replaceAll('\\', '/'));

test('the catalogs hold record numbers, not native sentences or place names', () => {
  // Owner 2026-12-17: the cartridge's own Japanese text is not kept in this public repository.
  for (const file of NATIVE_TEXT_CATALOGS) {
    const { records } = JSON.parse(read(file));
    assert.deepEqual(JSON.parse(projectNativeText(file, read(file))).records, records, file);
    for (const { title, body, name, description, displayName } of records)
      for (const text of [title, body, name, description, displayName]) if (text != null) assert.match(text, /^[a-z]+-\d{3}$/, file);
  }
  for (const { baseName } of JSON.parse(read(`${CATALOGS}hunt-entry.r1.json`)).species) assert.doesNotMatch(baseName, /[\u3041-\u30fa]/);
  for (const gone of [`${CATALOGS}species-names.r1.json`, 'docs/reports/parity-audit/2026-09-05/original-help-excerpts.json',
    'docs/reports/parity-audit/2026-09-05/original-feeding-tutorial.json']) assert.equal(fs.existsSync(gone), false, gone);
});

test('the build refuses a native name or sentence, by fingerprint', () => {
  const { hashes } = JSON.parse(read('scripts/public-identity/native-text-hashes.json'));
  assert.ok(hashes.length > 600);
  assert.deepEqual(nativeTextHits('x="コロ' + 'モン"'), ['コロ' + 'モン']);
  assert.deepEqual(nativeTextHits('炎甲竜とカザキリ狼'), []);
  assert.equal(projectNativeText('src/other.json', '{"a":1}'), '{"a":1}');
  for (const worker of ['scripts/lib/browser-bundle-worker.mjs', 'scripts/public-identity/browser-worker.mjs'])
    assert.match(read(worker), /if\(loader==='json'\)contents=projectNativeText\(file,contents\)/, worker);
  assert.deepEqual(nativeTextHits(read('scripts/public-identity/publish-profile.json')), []);
});

test('no game copy or game data repeats a native sentence or creature name', () => {
  for (const file of [...tracked('src/championship/text'), ...tracked('src/data/championship')].filter((name) => /\.(js|json)$/.test(name)))
    assert.deepEqual(nativeTextHits(read(file)), [], file);
});

test('Japanese help and title events are complete and name partners as the Dex does', () => {
  assert.equal(HELP_JA.length, 84);
  assert.equal(TITLE_EVENTS_JA.length, 62);
  const previous = getLocale();
  try {
    setLocale('ja');
    for (let index = 0; index < 62; index++) assert.doesNotMatch(titleEventText(index, 'description', ''), /[{}]/, `event ${index}`);
    assert.ok(titleEventText(0, 'description', '').includes(speciesName(50)));
  } finally { setLocale(previous); }
});
