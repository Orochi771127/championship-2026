// NATIVE_TEXT_20261217 (translation review): the research catalogs keep the
// cartridge's own Japanese strings as evidence. The game shows its own copy in
// every language (src/championship/text), so the bundle ships record numbers
// instead: no native sentence, place name or creature name is ever published.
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

const letters = (text) => text.replace(/[\s\u3000\\!！?？。、，,.・『』「」\u001b\u0002]/g, '');

/** Native creature names, title names and sentences that no published file may contain. */
export function nativeTextTokens(readJson) {
  const tokens = new Set();
  for (const { baseName } of readJson(`${CATALOGS}hunt-entry.r1.json`).species)
    if (/モン$/.test(baseName) && baseName.length >= 4) tokens.add(baseName);
  for (const { name, description } of readJson(`${CATALOGS}battle-title-event-strings.r1.json`).records) {
    if (name.length >= 6) tokens.add(name);
    for (const line of description.split('\n')) if (letters(line).length >= 10) tokens.add(line.trim());
  }
  for (const { body } of readJson(`${CATALOGS}help-text.r1.json`).records)
    for (const line of (body ?? '').split('\n')) if (letters(line).length >= 10) tokens.add(line.trim());
  return [...tokens];
}

export function nativeTextHits(text, tokens) {
  return tokens.filter((token) => text.includes(token));
}
