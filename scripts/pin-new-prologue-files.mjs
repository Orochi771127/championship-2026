// Lists the new prologue in the two publication lists and the art index, takes out the opening it replaced, and
// refreshes the hash of every listed file this change touched.
//
//   node scripts/build-new-prologue-manifest.mjs && node scripts/pin-new-prologue-files.mjs [--check]
//
// The replaced pictures stay in the repository; the game no longer asks for them. Writes LF.
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const WEB = 'docs/contracts/championship/WEB_BUILD_INPUTS.v1.json', ALLOW = 'docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json';
const INDEX = 'assets/production/ART_PRODUCTION_INDEX.json', MANIFEST = 'assets/production/opening/new-prologue-r1-20261225/manifest.json';
const REPLACED = /^(?:assets\/production\/opening\/(?:match-replay-r1-20261219\/|ai-chan-layered-v3-20261103\/background\.mp4$)|src\/championship\/(?:app\/openingStory(?:Fx|Scenes)|text\/openingStoryText)\.js$)/;
const MODULES = ['src/championship/app/openingStoryFilm.js'], SHEETS = ['src/championship/app/openingStory.css'];
// The player signs the licence and writes on the note: two new sounds of the game's own sound set, three takes each.
const SOUNDS = ['sign', 'pencil'].flatMap(name => ['a', 'b', 'c'].map(take => `assets/production/original-game-sfx-r3/opening/${name}_${take}.mp3`));

const read = file => JSON.parse(readFileSync(file, 'utf8')), sha = file => createHash('sha256').update(readFileSync(file)).digest('hex');
const check = process.argv.includes('--check'), changed = new Set();
const web = read(WEB), allow = read(ALLOW), index = read(INDEX), manifest = read(MANIFEST);
const keep = path => !REPLACED.test(path) || (changed.add(`out ${path}`), false);
web.files = web.files.filter(keep); web.moduleEntries = web.moduleEntries.filter(keep);
web.publicPlaytest.files = web.publicPlaytest.files.filter(row => keep(row.path)); allow.files = allow.files.filter(row => keep(row.path));
const list = (rows, path) => { if (!rows.includes(path)) { changed.add(`in ${path}`); rows.push(path); } };
const hash = (rows, path) => {
  const value = sha(path), row = rows.find(item => item.path === path);
  if (!row) { changed.add(`in ${path}`); rows.push({path, sha256: value}); } else if (row.sha256 !== value) { changed.add(`hash ${path}`); row.sha256 = value; }
};
for (const path of MODULES) list(web.moduleEntries, path);
for (const path of [...manifest.files.map(file => file.src), ...MODULES, ...SHEETS, ...SOUNDS]) { list(web.files, path); hash(web.publicPlaytest.files, path); hash(allow.files, path); }
for (const rows of [web.publicPlaytest.files, allow.files]) for (const {path} of rows) if (/^(?:src\/|championship\.html$)/.test(path ?? '') && existsSync(path)) hash(rows, path);

const row = {
  assetId: manifest.assetId, manifestPath: MANIFEST, manifestSha256: sha(MANIFEST), rightsStatus: manifest.rightsStatus, productionStatus: manifest.productionStatus,
  shippingStatus: manifest.shippingStatus, humanApproved: true, assistantReviewed: true, runtimeEligible: true, shippingReady: false,
  scope: 'New Game prologue films, scenes, licence card, note and stamp; Owner 2026-12-25 approved the prologue and its release', count: manifest.files.length
};
const entries = Object.values(index).find(value => Array.isArray(value) && value.some(item => item.assetId === 'art:opening:match-replay-r1:20261219'));
const at = entries.findIndex(item => item.assetId === row.assetId);
if (JSON.stringify(entries[at]) !== JSON.stringify(row)) { changed.add('art index'); if (at < 0) entries.push(row); else entries[at] = row; }
if (index.summary.registeredRuntimeBundles !== entries.length) { changed.add('art count'); index.summary.registeredRuntimeBundles = entries.length; }
// One test holds the art index to a known hash: it follows the index this script has just written.
const HELD = 'tests/championship-public-map-projection-cases.mjs', held = readFileSync(HELD, 'utf8'), indexText = `${JSON.stringify(index, null, 2)}\n`;
const heldNow = held.replace(/(ART_PRODUCTION_INDEX\.json'\)\),')[0-9a-f]{64}/, `$1${createHash('sha256').update(indexText).digest('hex')}`);
if (heldNow !== held) { changed.add(`hash in ${HELD}`); if (!check) writeFileSync(HELD, heldNow); }
// The page that checks alternate forms is a second copy of the entry page; its own list holds it to a hash.
const FORMS = 'scripts/alternate-form-qa-recipe.json', forms = readFileSync(FORMS, 'utf8'), formsNow = forms.replace(/("alternate-form-qa\.html": ")[0-9a-f]{64}/, `$1${sha('alternate-form-qa.html')}`);
if (formsNow !== forms) { changed.add('hash alternate-form-qa.html'); if (!check) writeFileSync(FORMS, formsNow); }
if (!check) for (const [file, value] of [[WEB, web], [ALLOW, allow], [INDEX, index]]) writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
console.log([...changed].join('\n') || 'nothing to change'); process.exit(check && changed.size ? 1 : 0);
