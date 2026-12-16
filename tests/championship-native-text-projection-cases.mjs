// NATIVE_TEXT_20261217: the cartridge's own Japanese strings stay in the research catalogs and never ship.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NATIVE_TEXT_CATALOGS, nativeTextHits, nativeTextTokens, projectNativeText } from '../scripts/public-identity/native-text-projection.mjs';
import { HELP_JA, TITLE_EVENTS_JA } from '../src/championship/text/catalogs.ja.js';
import { getLocale, setLocale } from '../src/championship/text/locale.js';
import { speciesName, titleEventText } from '../src/championship/text/zhHant.js';

const read = (path) => fs.readFileSync(path, 'utf8');
const tokens = nativeTextTokens((path) => JSON.parse(read(path)));

test('the bundle ships record numbers, not native sentences or place names', () => {
  assert.ok(tokens.length > 300);
  for (const file of NATIVE_TEXT_CATALOGS) {
    const source = JSON.parse(read(file)), shipped = projectNativeText(file, read(file));
    assert.equal(JSON.parse(shipped).records.length, source.records.length, file);
    assert.deepEqual(nativeTextHits(shipped, tokens), [], file);
    for (const record of source.records) if (record.displayName) assert.ok(!shipped.includes(record.displayName), record.displayName);
  }
  assert.equal(projectNativeText('src/other.json', '{"a":1}'), '{"a":1}');
  for (const worker of ['scripts/lib/browser-bundle-worker.mjs', 'scripts/public-identity/browser-worker.mjs'])
    assert.match(read(worker), /if\(loader==='json'\)contents=projectNativeText\(file,contents\)/, worker);
  assert.deepEqual(nativeTextHits(read('scripts/public-identity/publish-profile.json'), tokens), []);
});

test('no game copy in any language repeats a native sentence or creature name', () => {
  for (const name of fs.readdirSync('src/championship/text').filter((file) => file.endsWith('.js')))
    assert.deepEqual(nativeTextHits(read(`src/championship/text/${name}`), tokens), [], name);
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
