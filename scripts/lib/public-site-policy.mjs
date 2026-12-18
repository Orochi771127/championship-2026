import fs from 'node:fs';
import path from 'node:path';

export const PUBLIC_SITE_RUNTIME_CONFIG_PATH = 'src/data/championship/public-playtest-runtime.v1.json';

export function isValidPublicOrigin(origin) {
  if (typeof origin !== 'string' || !origin) return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === 'https:'
      && parsed.origin === origin
      && !parsed.username && !parsed.password
      && parsed.pathname === '/' && !parsed.search && !parsed.hash;
  } catch { return false; }
}

export function isValidPublicBasePath(basePath) {
  return typeof basePath === 'string'
    && /^\/(?:[A-Za-z0-9._-]+\/)*$/.test(basePath);
}

function normalizeLegacyOrigins(list) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const row of list) {
    if (!row || !isValidPublicOrigin(row.origin) || !isValidPublicBasePath(row.basePath)) return null;
    out.push({ origin: row.origin, basePath: row.basePath });
  }
  return out;
}

/**
 * Validates that a playtest policy declares well-formed HTTPS public site
 * origin/basePath (plus optional assetOrigin and legacyOrigins) and, whenever
 * the central runtime config file is present in `root`, matches
 * `src/data/championship/public-playtest-runtime.v1.json`.
 */
export function isConfiguredPublicSitePolicy(root, policy) {
  if (!policy || !isValidPublicOrigin(policy.origin) || !isValidPublicBasePath(policy.basePath)) return false;
  if (policy.assetOrigin !== undefined && !isValidPublicOrigin(policy.assetOrigin)) return false;
  const policyLegacy = normalizeLegacyOrigins(policy.legacyOrigins);
  if (policyLegacy === null) return false;
  const runtimePath = path.join(root, PUBLIC_SITE_RUNTIME_CONFIG_PATH);
  if (!fs.existsSync(runtimePath)) return true;
  try {
    const runtime = JSON.parse(fs.readFileSync(runtimePath, 'utf8'));
    if (runtime?.status !== 'OWNER_AUTHORIZED_PUBLIC_PLAYTEST') return false;
    if (!isValidPublicOrigin(runtime.origin) || !isValidPublicBasePath(runtime.basePath)) return false;
    if (runtime.assetOrigin !== undefined && !isValidPublicOrigin(runtime.assetOrigin)) return false;
    const runtimeLegacy = normalizeLegacyOrigins(runtime.legacyOrigins);
    if (runtimeLegacy === null) return false;
    return policy.origin === runtime.origin
      && policy.basePath === runtime.basePath
      && (policy.assetOrigin ?? policy.origin) === (runtime.assetOrigin ?? runtime.origin)
      && JSON.stringify(policyLegacy) === JSON.stringify(runtimeLegacy);
  } catch { return false; }
}
