// Player analytics consent record (Owner 2026-12-10 & Phase 01 2026-12-15).
//
// Device-level opt-in record under championshipModernSave:analytics:v1, read and
// written only through createChampionshipAnalyticsConsentPort (single writer).
// Written only when the player makes a choice; refusal is remembered locally and
// never sent. Pseudonymous analyticsId exists only while granted; revoking wipes
// it and clears milestone state.

import { analyticsTaipeiDay } from "./playerAnalyticsCore.js";

export const ANALYTICS_CONSENT_VERSION = 1;
// Privacy policy version whose analytics part the choice was made under; bumping asks again. Later policy versions that leave that part alone do not.
export const ANALYTICS_POLICY_VERSION = "2026-12-p03";
const POLICY_RE = /^\d{4}-\d{2}(?:-[a-z0-9]{1,12})?$/;
const DECISIONS = new Set(["granted", "denied"]);
export const ANALYTICS_MILESTONE_KEYS = Object.freeze([
  "hatch", "tutorial", "hunt", "capture", "evolve",
  "battle_start", "battle_complete", "core_loop", "second_battle",
  "awaken", "qualified"
]);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-f0-9]{32}$/;
const TOUCH_VALUE = /^[a-z0-9_.~-]{1,100}$/;

function emptyMilestones() { return Object.fromEntries(ANALYTICS_MILESTONE_KEYS.map(key => [key, false])); }
function freezeRecord(record) {
  return Object.freeze({
    ...record,
    firstTouch: record.firstTouch ? Object.freeze({ ...record.firstTouch }) : null,
    milestones: Object.freeze({ ...record.milestones })
  });
}

export const ANALYTICS_CONSENT_DEFAULT = freezeRecord({
  version: ANALYTICS_CONSENT_VERSION,
  policyVersion: null,
  analytics: null,
  marketing: null,
  decidedDay: null,
  analyticsId: null,
  firstPlayDay: null,
  playerOrigin: null,
  firstTouch: null,
  milestones: emptyMilestones(),
  battleStartCount: 0,
  internalDevice: false
});

function cleanTouch(touch) {
  if (!touch || typeof touch !== "object") return null;
  const out = {};
  for (const field of ["source", "medium", "campaign", "content", "term", "id"]) {
    if (typeof touch[field] === "string" && TOUCH_VALUE.test(touch[field])) out[field] = touch[field];
  }
  for (const flag of ["hasGclid", "hasFbclid"]) if (touch[flag] === true) out[flag] = true;
  return Object.keys(out).length ? out : null;
}

export function parseAnalyticsConsent(text) {
  let raw;
  try { raw = typeof text === "string" && text.length <= 4096 ? JSON.parse(text) : null; } catch { raw = null; }
  if (!raw || typeof raw !== "object" || raw.version !== ANALYTICS_CONSENT_VERSION) return ANALYTICS_CONSENT_DEFAULT;
  const analytics = DECISIONS.has(raw.analytics) ? raw.analytics : null;
  const granted = analytics === "granted";
  const milestones = emptyMilestones();
  if (granted && raw.milestones && typeof raw.milestones === "object") {
    for (const key of ANALYTICS_MILESTONE_KEYS) milestones[key] = raw.milestones[key] === true;
  }
  const battleStartCount = granted && Number.isInteger(raw.battleStartCount) && raw.battleStartCount >= 0
    ? Math.min(raw.battleStartCount, 9999) : (milestones.second_battle ? 2 : milestones.battle_start ? 1 : 0);
  return freezeRecord({
    version: ANALYTICS_CONSENT_VERSION,
    policyVersion: typeof raw.policyVersion === "string" && POLICY_RE.test(raw.policyVersion) ? raw.policyVersion : null,
    analytics,
    marketing: null,
    decidedDay: typeof raw.decidedDay === "string" && DAY.test(raw.decidedDay) ? raw.decidedDay : null,
    analyticsId: granted && typeof raw.analyticsId === "string" && ID.test(raw.analyticsId) ? raw.analyticsId : null,
    firstPlayDay: granted && typeof raw.firstPlayDay === "string" && DAY.test(raw.firstPlayDay) ? raw.firstPlayDay : null,
    playerOrigin: granted && ["new_after_consent", "existing_save"].includes(raw.playerOrigin) ? raw.playerOrigin : null,
    firstTouch: granted ? cleanTouch(raw.firstTouch) : null,
    milestones,
    battleStartCount,
    internalDevice: raw.internalDevice === true
  });
}

export function serializeAnalyticsConsent(record) {
  return JSON.stringify({
    version: ANALYTICS_CONSENT_VERSION,
    policyVersion: record.policyVersion,
    analytics: record.analytics,
    marketing: null,
    decidedDay: record.decidedDay,
    analyticsId: record.analyticsId,
    firstPlayDay: record.firstPlayDay,
    playerOrigin: record.playerOrigin,
    firstTouch: record.firstTouch,
    milestones: record.milestones,
    battleStartCount: record.battleStartCount,
    internalDevice: record.internalDevice
  });
}

function defaultRandomBytes(length) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}
function newAnalyticsId(randomBytes) {
  const bytes = randomBytes(16);
  if (!bytes || bytes.length !== 16) throw new Error("ANALYTICS_ID_RANDOM_UNAVAILABLE");
  return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export function createAnalyticsConsentStore({ port = null, now = () => Date.now(), randomBytes = defaultRandomBytes } = {}) {
  let record = (() => { try { return parseAnalyticsConsent(port?.read?.().text ?? null); } catch { return ANALYTICS_CONSENT_DEFAULT; } })();
  const listeners = new Set();
  const persist = next => {
    record = freezeRecord(next);
    let saved = false;
    try { saved = port ? port.write(serializeAnalyticsConsent(record)).ok === true : false; } catch { saved = false; }
    for (const listener of [...listeners]) { try { listener(record); } catch {} }
    return Object.freeze({ record, saved });
  };
  const today = () => analyticsTaipeiDay(now()) ?? "2026-12-15";

  return Object.freeze({
    read: () => record,
    decided: () => record.analytics !== null && record.policyVersion === ANALYTICS_POLICY_VERSION,
    analyticsGranted: () => record.analytics === "granted" && record.policyVersion === ANALYTICS_POLICY_VERSION && Boolean(record.analyticsId),
    subscribe(listener) {
      if (typeof listener !== "function") return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    grantAnalytics({ hasExistingSave = false, firstTouch = null } = {}) {
      const keepId = record.analytics === "granted" && record.analyticsId ? record.analyticsId : newAnalyticsId(randomBytes);
      return persist({
        ...record,
        policyVersion: ANALYTICS_POLICY_VERSION,
        analytics: "granted",
        decidedDay: today(),
        analyticsId: keepId,
        firstPlayDay: record.firstPlayDay ?? today(),
        playerOrigin: record.playerOrigin ?? (hasExistingSave ? "existing_save" : "new_after_consent"),
        firstTouch: record.firstTouch ?? cleanTouch(firstTouch)
      });
    },
    denyAnalytics() {
      return persist({
        ...ANALYTICS_CONSENT_DEFAULT,
        policyVersion: ANALYTICS_POLICY_VERSION,
        analytics: "denied",
        decidedDay: today(),
        internalDevice: record.internalDevice
      });
    },
    resetAnalyticsId() {
      if (record.analytics !== "granted") return Object.freeze({ record, saved: false });
      return persist({
        ...record,
        analyticsId: newAnalyticsId(randomBytes),
        firstPlayDay: today(),
        milestones: emptyMilestones(),
        battleStartCount: 0
      });
    },
    markFirstPlay() {
      if (record.analytics !== "granted" || record.firstPlayDay) return record;
      return persist({ ...record, firstPlayDay: today() }).record;
    },
    /** Latch a milestone once per analyticsId; returns true only the very first time. */
    claimMilestone(key) {
      if (record.analytics !== "granted" || !ANALYTICS_MILESTONE_KEYS.includes(key)) return false;
      if (record.milestones[key] === true) return false;
      persist({ ...record, milestones: { ...record.milestones, [key]: true } });
      return true;
    },
    /** Increment battle start counter (capped); returns the new ordinal (1 = first, 2 = second, ...). */
    recordBattleStartOrdinal() {
      if (record.analytics !== "granted") return 0;
      const nextCount = Math.min(9999, (record.battleStartCount ?? 0) + 1);
      const nextMilestones = {
        ...record.milestones,
        ...(nextCount === 1 ? { battle_start: true } : {}),
        ...(nextCount === 2 ? { second_battle: true } : {})
      };
      persist({ ...record, battleStartCount: nextCount, milestones: nextMilestones });
      return nextCount;
    },
    markInternalDevice() {
      if (record.internalDevice) return Object.freeze({ record, saved: true });
      return persist({ ...record, internalDevice: true });
    }
  });
}
