'use strict';
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '../..');
const PUBLIC_PLAYTEST_POLICY = Object.freeze(
  JSON.parse(fs.readFileSync(path.join(repoRoot, 'src/data/championship/public-playtest-runtime.v1.json'), 'utf8'))
);
const PUBLIC_PLAYTEST_ORIGIN = PUBLIC_PLAYTEST_POLICY.origin;
const PUBLIC_PLAYTEST_BASE_PATH = PUBLIC_PLAYTEST_POLICY.basePath;
const PUBLIC_PLAYTEST_BASE = new URL(PUBLIC_PLAYTEST_BASE_PATH, PUBLIC_PLAYTEST_ORIGIN).href;
const PUBLIC_PLAYTEST_HTML = new URL('championship.html', PUBLIC_PLAYTEST_BASE).href;
const PUBLIC_PLAYTEST_HOST = new URL(PUBLIC_PLAYTEST_ORIGIN).host;
const PUBLIC_PLAYTEST_DISPLAY = `${PUBLIC_PLAYTEST_HOST}${PUBLIC_PLAYTEST_BASE_PATH}`.replace(/\/$/, '');
const PUBLIC_ASSET_ORIGIN = PUBLIC_PLAYTEST_POLICY.assetOrigin ?? PUBLIC_PLAYTEST_ORIGIN;
const PUBLIC_LEGACY_ORIGINS = Object.freeze(
  (PUBLIC_PLAYTEST_POLICY.legacyOrigins ?? []).map(row => Object.freeze({
    origin: row.origin,
    basePath: row.basePath,
    base: new URL(row.basePath, row.origin).href,
    html: new URL('championship.html', new URL(row.basePath, row.origin)).href
  }))
);

module.exports = {
  PUBLIC_PLAYTEST_POLICY,
  PUBLIC_PLAYTEST_ORIGIN,
  PUBLIC_PLAYTEST_BASE_PATH,
  PUBLIC_PLAYTEST_BASE,
  PUBLIC_PLAYTEST_HTML,
  PUBLIC_PLAYTEST_HOST,
  PUBLIC_PLAYTEST_DISPLAY,
  PUBLIC_ASSET_ORIGIN,
  PUBLIC_LEGACY_ORIGINS
};
