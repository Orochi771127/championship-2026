// PL-001 (pre-launch audit batch 2, 2026-12-08): the formal-release gate.
//
// The owner playtest keeps shipping the hash-selected local references until the
// art replacement batch lands. A commercial release may not: this audit lists
// every published file that still comes from ROM reference material or from an
// art bundle that is not approved for shipping, grouped by folder, so the art
// batch can be checked off folder by folder. It never changes a build.
import path from 'node:path';

export const RELEASE_BLOCKER_REASONS = Object.freeze({
  INTERNAL_FAITHFUL_BASELINE: 'path under assets/production/internal-faithful-baseline/',
  ROM_COPYRIGHTED_REFERENCE: 'art index rightsStatus ROM_COPYRIGHTED_REFERENCE',
  LOOPBACK_RESEARCH_ONLY: 'art index runtimeScope LOOPBACK_RESEARCH_ONLY',
  LICENSED_RUNTIME_NOT_APPROVED: 'licensed-runtime-v1 bundle without shippingReady: true'
});
const AUDIO = /\.(?:wav|mp3|ogg|m4a|aac|flac)$/i;
const posix = (p) => String(p).replaceAll('\\', '/').replace(/^\.\//, '');

/** Art index entries keyed by the folder their manifest lives in, longest first. */
function bundleFolders(index) {
  const rows = Array.isArray(index?.entries) ? index.entries : [];
  return rows.filter((row) => typeof row?.manifestPath === 'string')
    .map((row) => ({ folder: path.posix.dirname(posix(row.manifestPath)) + '/', row }))
    .sort((a, b) => b.folder.length - a.folder.length);
}

/** The first reason `file` may not ship in a formal release, or null. */
export function releaseBlockerReason(file, folders) {
  const p = posix(file);
  if (p.includes('/internal-faithful-baseline/') || p.startsWith('internal-faithful-baseline/')) return 'INTERNAL_FAITHFUL_BASELINE';
  const owner = folders.find(({ folder }) => p.startsWith(folder))?.row ?? null;
  if (owner?.rightsStatus === 'ROM_COPYRIGHTED_REFERENCE') return 'ROM_COPYRIGHTED_REFERENCE';
  if (owner && /LOOPBACK_RESEARCH_ONLY/.test(JSON.stringify(owner))) return 'LOOPBACK_RESEARCH_ONLY';
  if (/(?:^|\/)licensed-runtime-v1\//.test(p) && owner?.shippingReady !== true) return 'LICENSED_RUNTIME_NOT_APPROVED';
  return null;
}

/**
 * @param {{files: Array<{path: string, bytes?: number}>, index: object}} input
 *   files: the published file list (a build receipt's `files`); index: ART_PRODUCTION_INDEX.json
 */
export function auditReleasePayload({ files, index }) {
  const folders = bundleFolders(index);
  const blocked = [];
  for (const row of files ?? []) {
    const file = posix(row.path ?? row);
    const reason = releaseBlockerReason(file, folders);
    if (reason) blocked.push({ path: file, bytes: Number(row.bytes) || 0, reason, kind: AUDIO.test(file) ? 'audio' : 'visual' });
  }
  blocked.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  const byReason = {}, byDirectory = new Map();
  for (const item of blocked) {
    byReason[item.reason] = (byReason[item.reason] ?? 0) + 1;
    // Group by the bundle folder (…/internal-faithful-baseline/<name>/, …/<area>/licensed-runtime-v1/).
    const match = /^(.*?(?:internal-faithful-baseline\/[^/]+|licensed-runtime-v1))\//.exec(item.path);
    const directory = match ? match[1] : path.posix.dirname(item.path);
    const group = byDirectory.get(directory) ?? { directory, reason: item.reason, kind: item.kind, count: 0, bytes: 0 };
    group.count += 1; group.bytes += item.bytes;
    if (group.kind !== item.kind) group.kind = 'mixed';
    byDirectory.set(directory, group);
  }
  const count = (kind) => blocked.filter((item) => item.kind === kind).length;
  return Object.freeze({
    ok: blocked.length === 0,
    total: blocked.length,
    bytes: blocked.reduce((sum, item) => sum + item.bytes, 0),
    visual: count('visual'),
    audio: count('audio'),
    byReason,
    byDirectory: [...byDirectory.values()].sort((a, b) => a.directory.localeCompare(b.directory, 'en')),
    files: blocked
  });
}
