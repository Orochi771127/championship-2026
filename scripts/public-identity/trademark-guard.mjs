// Other companies' game and brand names that must never reach a published file.
//
// Batch 2 of the pre-launch audit (2026-12-08) renamed the last code hooks
// (`.cm-partner-*`, `PARTNER_LIST`, `partnerListScreen`, toolbar id `partner`)
// and keeps the ROM header out of the bundle (rom-header-projection.mjs), so the
// franchise word is now refused in any form: display text, joined identifiers
// (`DIGIMONCHAMP`, `cm-digimon-root`) and lower case alike. The research records
// under docs/research are not published and keep their original names. The
// gamepad mapper's `Nintendo` controller-id check is allowed on purpose: it names
// the hardware a player plugs in, not a game.
export const TRADEMARK_PATTERN = new RegExp([
  '[Dd][Ii][Gg][Ii][Mm][Oo][Nn]',
  '(?<![A-Za-z0-9_\\-])(?:Digital Monsters?|DIGITAL MONSTERS?|Pok[eé]mon|POK[EÉ]MON|pok[eé]mon|Bandai|BANDAI|bandai)(?![A-Za-z0-9_\\-])',
  'デジモン', 'デジタルモンスター', 'ポケモン', 'ポケットモンスター', 'バンダイ',
  '數碼寶貝', '数码宝贝', '數碼獸', '数码兽', '數碼暴龍', '寶可夢', '宝可梦', '神奇寶貝', '精靈寶可夢',
  'ดิจิมอน', 'โปเกมอน'
].join('|'));

export function trademarkHit(text) {
  const match = TRADEMARK_PATTERN.exec(String(text));
  if (!match) return null;
  const at = match.index;
  return { term: match[0], at, context: String(text).slice(Math.max(0, at - 40), at + match[0].length + 40) };
}

export function assertNoTrademark(label, text) {
  const hit = trademarkHit(text);
  if (hit) throw new Error(`TRADEMARK_IN_PUBLIC_${label}: ${hit.term} @${hit.at} ${JSON.stringify(hit.context)}`);
}
