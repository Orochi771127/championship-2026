import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PUBLIC_PLAYTEST_POLICY = Object.freeze(
  JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/data/championship/public-playtest-runtime.v1.json'), 'utf8'))
);
export const PUBLIC_PLAYTEST_ORIGIN = PUBLIC_PLAYTEST_POLICY.origin;
export const PUBLIC_PLAYTEST_BASE_PATH = PUBLIC_PLAYTEST_POLICY.basePath;
export const PUBLIC_PLAYTEST_BASE = new URL(PUBLIC_PLAYTEST_BASE_PATH, PUBLIC_PLAYTEST_ORIGIN).href;
export const PUBLIC_PLAYTEST_HTML = new URL('championship.html', PUBLIC_PLAYTEST_BASE).href;
export const PUBLIC_PLAYTEST_HOST = new URL(PUBLIC_PLAYTEST_ORIGIN).host;
export const PUBLIC_PLAYTEST_DISPLAY = `${PUBLIC_PLAYTEST_HOST}${PUBLIC_PLAYTEST_BASE_PATH}`.replace(/\/$/, '');
export const PUBLIC_ASSET_ORIGIN = PUBLIC_PLAYTEST_POLICY.assetOrigin ?? PUBLIC_PLAYTEST_ORIGIN;
export const PUBLIC_LEGACY_ORIGINS = Object.freeze(
  (PUBLIC_PLAYTEST_POLICY.legacyOrigins ?? []).map(row => Object.freeze({
    origin: row.origin,
    basePath: row.basePath,
    base: new URL(row.basePath, row.origin).href,
    html: new URL('championship.html', new URL(row.basePath, row.origin)).href
  }))
);
