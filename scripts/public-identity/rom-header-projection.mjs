// PL-002 (pre-launch audit batch 2, 2026-12-08): the research catalogs keep the
// ROM header they were read from (`rom.title`, `rom.code`) as provenance. The
// shipped bundle keeps only the image's SHA-256, so neither header string is
// ever published. Nothing at runtime reads the header fields.
export const ROM_HEADER_FIELDS = Object.freeze(['title', 'code']);

/** The JSON text a bundle ships for `contents`; unchanged unless it names a ROM header. */
export function projectRomHeader(contents) {
  const text = String(contents);
  if (!/"rom"\s*:/.test(text)) return text;
  const data = JSON.parse(text);
  const rom = data && typeof data === 'object' && !Array.isArray(data) ? data.rom : null;
  if (!rom || typeof rom !== 'object' || !ROM_HEADER_FIELDS.some((key) => Object.hasOwn(rom, key))) return text;
  const kept = Object.fromEntries(Object.entries(rom).filter(([key]) => !ROM_HEADER_FIELDS.includes(key)));
  return JSON.stringify({ ...data, rom: kept });
}
