// One account, one progress (Owner 2026-12-16: 「不管從哪個裝置登錄他都會切到同一個遊戲進度」).
//
// Pure decision only: given this device's save, what it last knew about the
// account's cloud copy and the copy itself, say which one the player goes on
// with. The cloud wins by default. The player is asked only when a side would
// lose real play: a different game on this device, or a long stretch played
// here that never reached the cloud while another device went on.

export const UNSENT_PLAY_ASK_MS = 10 * 60_000;
export const ACCOUNT_SAVE_ACTIONS = Object.freeze(["NONE", "UPLOAD", "SAME", "CLOUD", "ASK", "OTHER_GAME"]);

const time = value => { const at = Date.parse(value ?? ""); return Number.isFinite(at) ? at : null; };

/** How long this device played on after its last confirmed upload, up to the moment another device took over. */
export function unsentPlayMs({ localUpdatedAt = null, baselineAt = null, supersededAt = null } = {}) {
  const saved = time(localUpdatedAt), sent = time(baselineAt), over = time(supersededAt);
  if (saved === null || sent === null) return 0;
  return Math.max(0, (over === null ? saved : Math.min(saved, over)) - sent);
}

/**
 * Did this device send the copy with this hash? `sentSha256` is its last upload, `sentHashes` every upload since the
 * last confirmed one: an answer lost on the way (a weak line, a closed page) must not make an own copy look foreign.
 */
export const UNCONFIRMED_UPLOAD_LIMIT = 300;
export function sentFromHere(note, contentSha256) {
  return Boolean(contentSha256) && (note?.sentSha256 === contentSha256 || (Array.isArray(note?.sentHashes) && note.sentHashes.includes(contentSha256)));
}
export function withSentHash(note, contentSha256) {
  const known = [...(Array.isArray(note?.sentHashes) ? note.sentHashes : []), note?.sentSha256, contentSha256].filter(Boolean);
  const hashes = [...new Set(known.reverse())].reverse(), over = hashes.length - UNCONFIRMED_UPLOAD_LIMIT;
  // Without an answer the cloud holds one of the first that got through, so a full list loses its middle, not its start.
  if (over > 0) hashes.splice(UNCONFIRMED_UPLOAD_LIMIT / 2, over);
  return { sentSha256: contentSha256, sentHashes: hashes };
}

/**
 * local: { sha256, updatedAt } or null when this device has no save.
 * baseline: the sync note that belongs to this account AND this save, or null.
 * cloud: { serverRevision, contentSha256 } or null when the account has no copy yet.
 */
export function chooseAccountSave({ local = null, baseline = null, cloud = null } = {}) {
  if (!cloud) return local ? "UPLOAD" : "NONE";
  if (!local) return "CLOUD";
  if (local.sha256 === cloud.contentSha256) return "SAME";
  if (!baseline) return "OTHER_GAME";
  // The cloud holds something this device sent: this device is simply ahead.
  if (sentFromHere(baseline, cloud.contentSha256)) return "UPLOAD";
  if (baseline.serverRevision > 0 && baseline.serverRevision === cloud.serverRevision) return "UPLOAD";
  // This save was sent but never confirmed (the first upload failed or was refused): none of it is in the
  // cloud, so the account's copy is another game as far as this device knows. Ask, never replace in silence.
  if (!(baseline.serverRevision > 0)) return "OTHER_GAME";
  return unsentPlayMs({ localUpdatedAt: local.updatedAt, baselineAt: baseline.at, supersededAt: baseline.supersededAt }) > UNSENT_PLAY_ASK_MS ? "ASK" : "CLOUD";
}
