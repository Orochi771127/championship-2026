// Automatic cloud backup for a linked account (Owner 2026-12-16: "綁定然後可以雲端存檔") and, since 2026-12-25, for a
// guest: whoever has a game has a tamer ID and a copy in the cloud.
//
// Every local save asks for one; uploads are spaced out, a hidden page sends
// what is waiting at once, and a lost network is tried again later. The service
// decides whether this save may move the cloud copy (backupInBackground); this
// module only decides when to ask, and reports what needs the player.

export const CLOUD_AUTO_BACKUP_SETTLE_MS = 8_000;
// Owner 2026-12-24: players close the page instead of saving and leaving, so at most half a minute waits here.
export const CLOUD_AUTO_BACKUP_GAP_MS = 30_000;
// A guest plays on this device alone, so the copy only has to be recent. After a failure the wait doubles, up to half an hour:
// many phones can share one address, and the server gives each address only so many new guests an hour.
export const GUEST_BACKUP_GAP_MS = 120_000;
export const GUEST_BACKUP_GAP_MAX_MS = 30 * 60_000;
// The player has to act; each is reported once per page.
const NEEDS_PLAYER = new Set(["CONFLICT", "SIGNED_OUT"]);
// Asking again without the player doing something changes nothing.
const SETTLED = new Set(["NOT_LINKED", "NOT_MATCHED", "CHOICE_OPEN", "CONFLICT", "SIGNED_OUT"]);

export function createCloudAutoBackup({ service, getSaveText, onAttention = null, settleMs = CLOUD_AUTO_BACKUP_SETTLE_MS, gapMs = CLOUD_AUTO_BACKUP_GAP_MS, guestGapMs = GUEST_BACKUP_GAP_MS,
  now = () => Date.now(), setTimer = globalThis.setTimeout.bind(globalThis), clearTimer = globalThis.clearTimeout.bind(globalThis) } = {}) {
  let timer = null, running = false, waiting = false, lastTry = null, misses = 0, disposed = false;
  const reported = new Set();
  function arm(delay) { if (timer === null && !running && !disposed) timer = setTimer(() => { timer = null; void run(); }, delay); }
  const gap = () => service.backsUp() === "guest" ? Math.min(GUEST_BACKUP_GAP_MAX_MS, guestGapMs * 2 ** Math.min(misses, 8)) : gapMs;
  function request() {
    if (disposed || !service.backsUp()) return;
    waiting = true;
    arm(Math.max(settleMs, lastTry === null ? 0 : lastTry + gap() - now()));
  }
  async function run() {
    if (running || disposed || !waiting) return;
    running = true; waiting = false; lastTry = now();
    let out = null;
    try { out = await service.backupInBackground(getSaveText()); } catch (error) { out = { ok: false, reason: error?.reason ?? "NETWORK" }; }
    running = false;
    if (disposed) return;
    misses = out?.ok === true || SETTLED.has(out?.reason) || service.state.online === false ? 0 : misses + 1;
    if (NEEDS_PLAYER.has(out?.reason) && !reported.has(out.reason)) { reported.add(out.reason); onAttention?.(out.reason); }
    if (out?.ok !== true && !SETTLED.has(out?.reason)) waiting = true;
    if (waiting) arm(gap());
  }
  return Object.freeze({
    request,
    /** The page is being left: send what is waiting now. */
    flush() {
      if (!waiting || running) return;
      // A closing page is no place to become a guest: the pass could be made and never kept. The next visit does it.
      if (service.backsUp() === "guest" && !service.state.account?.userId) return;
      if (timer !== null) { clearTimer(timer); timer = null; }
      void run();
    },
    inspect: () => Object.freeze({ waiting, running, armed: timer !== null }),
    dispose() { disposed = true; if (timer !== null) clearTimer(timer); timer = null; }
  });
}
