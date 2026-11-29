// Which artwork the contact-footprint table was measured from.
//
// The table (src/data/championship/raising-contact-footprints.v1.json) places the ground
// shadow under each partner's feet in the ranch, the hunt and the battle. It is measured
// from the drawings, so it goes stale the moment a set is replaced: the chibi-pixel sets
// of 2026-11-27/29 left 975 of 1,178 rows pointing at the old artwork's feet.
// This digest names every set the measurement read. The table stores it, and
// tests/championship-contact-footprint-table-cases.mjs fails when the two differ.
import crypto from 'node:crypto';

/** One line per species: its reviewed set (hash and facing) or its native runtime. */
export function footprintSourceLines(selection, catalog) {
  const reviewed = new Map(selection.characters.map(c => [c.speciesId, c]));
  const lines = selection.characters.map(c =>
    `R:${c.speciesId}:${c.sha256}:${c.generalMirror === true ? 1 : 0}:${[...(c.generalMirrorFrames ?? [])].sort().join(',')}`);
  for (const e of catalog.characters) {
    if (reviewed.has(e.speciesId) || !e.runtimePath) continue;
    lines.push(`N:${e.speciesId}:${e.runtimeSha256}`);
  }
  return lines.sort();
}

export function footprintSourceDigest(selection, catalog) {
  const lines = footprintSourceLines(selection, catalog);
  return { sets: lines.length, sha256: crypto.createHash('sha256').update(lines.join('\n')).digest('hex') };
}
