// The Simplified Chinese part of privacy.html comes from the Traditional part, by the same converter the game uses
// (AGENTS.md: never hand-write a zh-Hans copy). The page itself stays plain HTML without scripts.
//   node scripts/build-privacy-hans.mjs           rewrite the part
//   node scripts/build-privacy-hans.mjs --check   fail when the part is out of date
// A word that reads wrong in Simplified is fixed in src/championship/text/zhHans.terms.js, not in the page.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { toHans } from "../src/championship/text/zhHans.js";

const PART = (lang) => new RegExp(`<section id="${lang}" lang="${lang}">[^]*?</section>`);

/** The page with its Simplified part made anew from its Traditional part. */
export function withDerivedHans(html) {
  const hant = html.match(PART("zh-Hant"))?.[0];
  if (!hant || !PART("zh-Hans").test(html)) throw new Error("privacy.html must hold a zh-Hant and a zh-Hans section");
  const hans = toHans(hant).replace('<section id="zh-Hant" lang="zh-Hant">', '<section id="zh-Hans" lang="zh-Hans">');
  return html.replace(PART("zh-Hans"), () => hans);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const file = new URL("../privacy.html", import.meta.url);
  const html = fs.readFileSync(file, "utf8"), next = withDerivedHans(html);
  if (process.argv.includes("--check")) {
    if (next !== html) { console.error("privacy.html: the zh-Hans part is out of date. Run node scripts/build-privacy-hans.mjs"); process.exit(1); }
  } else if (next !== html) fs.writeFileSync(file, next);
  console.log(next === html ? "privacy.html: zh-Hans is up to date" : "privacy.html: zh-Hans rewritten");
}
