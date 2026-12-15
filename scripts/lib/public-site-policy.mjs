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

/**
 * Validates that a playtest policy declares a well-formed HTTPS public site
 * origin/basePath and, whenever the central runtime config file is present in
 * `root`, matches `src/data/championship/public-playtest-runtime.v1.json`.
 */
export function isConfiguredPublicSitePolicy(root, policy) {
  if (!policy || !isValidPublicOrigin(policy.origin) || !isValidPublicBasePath(policy.basePath)) return false;
  const runtimePath = path.join(root, PUBLIC_SITE_RUNTIME_CONFIG_PATH);
  if (!fs.existsSync(runtimePath)) return true;
  try {
    const runtime = JSON.parse(fs.readFileSync(runtimePath, 'utf8'));
    return runtime?.status === 'OWNER_AUTHORIZED_PUBLIC_PLAYTEST'
      && isValidPublicOrigin(runtime.origin)
      && isValidPublicBasePath(runtime.basePath)
      && policy.origin === runtime.origin
      && policy.basePath === runtime.basePath;
  } catch { return false; }
}
