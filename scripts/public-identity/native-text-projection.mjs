// NATIVE_TEXT_20261217 (translation review): the game shows its own copy in every
// language (src/championship/text). The catalogs in this public repository hold
// record numbers where the cartridge had Japanese strings (Owner 2026-12-17); the
// same rule runs again at build time, so a catalog regenerated from the ROM can
// not ship a native sentence, place name or creature name either.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
const CATALOGS = 'src/data/championship/catalogs/';
const tag = (prefix, index) => `${prefix}-${String(index).padStart(3, '0')}`;
const without = (record, keys) => Object.fromEntries(Object.entries(record).filter(([key]) => !keys.includes(key)));

const PROJECTIONS = Object.freeze({
  [`${CATALOGS}help-text.r1.json`]: (record) => ({ ...without(record, ['bodyRaw']),
    title: tag('help', record.entryIndex), body: record.body == null ? null : tag('help', record.entryIndex) }),
  [`${CATALOGS}battle-title-event-strings.r1.json`]: (record) => ({ ...without(record, ['descriptionRaw']),
    name: tag('title', record.recordIndex), description: tag('title', record.recordIndex) }),
  [`${CATALOGS}cage-definitions.r1.json`]: (record) => ({ ...without(record, ['description']), name: tag('cage', record.cageIndex) }),
  [`${CATALOGS}gate-table.r1.json`]: (record) => ({ ...record, displayName: tag('gate', record.recordIndex) })
});
export const NATIVE_TEXT_CATALOGS = Object.freeze(Object.keys(PROJECTIONS));

/** The JSON text a bundle ships for `file`; unchanged unless it is one of the native text catalogs. */
export function projectNativeText(file, contents) {
  const project = PROJECTIONS[file];
  if (!project) return contents;
  const { languageNote, groupingNote, magnitudeNote, ...data } = JSON.parse(contents);
  if (!Array.isArray(data.records)) throw Error(`NATIVE_TEXT_RECORDS ${file}`);
  return JSON.stringify({ ...data, records: data.records.map(project) });
}

// The native strings themselves are not kept here, only fingerprints of them:
// whole katakana words (creature and title names) and whole runs of Japanese text (sentences).
const HASHES = new Set(JSON.parse(fs.readFileSync(new URL('./native-text-hashes.json', import.meta.url), 'utf8')).hashes);
const fingerprint = (run) => createHash('sha256').update(run).digest('hex').slice(0, 16);

/** Every stretch of `text` that could be a native name or sentence. */
export function nativeTextRuns(text) {
  const names = (text.match(/[\u30a1-\u30fa\u30fc]+/g) ?? []).filter((run) => run.length >= 4);
  const sentences = (text.match(/[\u3041-\u3096\u30a1-\u30fa\u30fc\u3005\u4e00-\u9fff]+/g) ?? [])
    .filter((run) => run.length >= 8 && /[\u3041-\u3096]/.test(run));
  return [...new Set([...names, ...sentences])];
}

/** The native creature names, title names and sentence parts found in `text`; no published file may contain one. */
export function nativeTextHits(text) {
  return nativeTextRuns(text).filter((run) => HASHES.has(fingerprint(run)));
}
