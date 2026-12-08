// Other companies' game and brand names that must never reach a published file.
//
// Only display forms are refused. Code hooks keep their joined or lower-case
// forms (`data-entry-id="digimon"`, `.cm-digimon-root`, `DIGIMON_LIST`): players
// never read them, and the browser acceptance tests select them, so renaming
// them is out of bounds. The gamepad mapper's `Nintendo` controller-id check is
// allowed on purpose: it names the hardware a player plugs in, not a game.
export const TRADEMARK_PATTERN = new RegExp([
  '(?<![A-Za-z0-9_\\-])(?:Digimon|DIGIMON|Digital Monsters?|DIGITAL MONSTERS?|Pok[eé]mon|POK[EÉ]MON|pok[eé]mon|Bandai|BANDAI|bandai)(?![A-Za-z0-9_\\-])',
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
