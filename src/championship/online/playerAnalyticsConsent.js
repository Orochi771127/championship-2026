// Player analytics consent record (Owner 2026-12-10, plan §5.2 and §9.1).
//
// One device-level record under championshipModernSave:analytics:v1, read and
// written only through createChampionshipAnalyticsConsentPort (the save port
// file stays the single writer). It is written only when the player makes a
// choice; a refusal is remembered here so the question is not repeated, and a
// refusal is never transmitted. The pseudonymous analyticsId exists only while
// analytics is granted: revoking deletes it. Advertising consent (Meta, phase
// P5) is not asked yet, so `marketing` stays null.

import { analyticsTaipeiDay } from "./playerAnalyticsCore.js";

export const ANALYTICS_CONSENT_VERSION = 1;
// The privacy policy version the player's choice was made under; a new policy version asks again.
export const ANALYTICS_POLICY_VERSION = "2026-12";
const DECISIONS = new Set(["granted", "denied"]);
const MILESTONES = Object.freeze(["hatch", "capture", "battle", "evolve", "awaken", "qualified"]);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-f0-9]{32}$/;
const TOUCH_VALUE = /^[a-z0-9_.~-]{1,100}$/;

function emptyMilestones() { return Object.fromEntries(MILESTONES.map(key => [key, false])); }
function freezeRecord(record) {
  return Object.freeze({ ...record, firstTouch: record.firstTouch ? Object.freeze({ ...record.firstTouch }) : null,
    milestones: Object.freeze({ ...record.milestones }) });
}
export const ANALYTICS_CONSENT_DEFAULT = freezeRecord({ version: ANALYTICS_CONSENT_VERSION, policyVersion: null, analytics: null,
  marketing: null, decidedDay: null, analyticsId: null, firstPlayDay: null, playerOrigin: null, firstTouch: null,
  milestones: emptyMilestones(), internalDevice: false });

function cleanTouch(touch) {
  if (!touch || typeof touch !== "object") return null;
  const out = {};
  for (const field of ["source", "medium", "campaign", "content", "term", "id"]) {
    if (typeof touch[field] === "string" && TOUCH_VALUE.test(touch[field])) out[field] = touch[field];
  }
  for (const flag of ["hasGclid", "hasFbclid"]) if (touch[flag] === true) out[flag] = true;
  return Object.keys(out).length ? out : null;
}

/** The record stored in `text`, or the default when it is missing or malformed. */
export function parseAnalyticsConsent(text) {
  let raw;
  try { raw = typeof text === "string" && text.length <= 4096 ? JSON.parse(text) : null; } catch { raw = null; }
  if (!raw || typeof raw !== "object" || raw.version !== ANALYTICS_CONSENT_VERSION) return ANALYTICS_CONSENT_DEFAULT;
  const analytics = DECISIONS.has(raw.analytics) ? raw.analytics : null;
  const granted = analytics === "granted";
  const milestones = emptyMilestones();
  if (granted && raw.milestones && typeof raw.milestones === "object") for (const key of MILESTONES) milestones[key] = raw.milestones[key] === true;
  return freezeRecord({
    version: ANALYTICS_CONSENT_VERSION,
    policyVersion: typeof raw.policyVersion === "string" && /^\d{4}-\d{2}$/.test(raw.policyVersion) ? raw.policyVersion : null,
    analytics,
    marketing: null,
    decidedDay: typeof raw.decidedDay === "string" && DAY.test(raw.decidedDay) ? raw.decidedDay : null,
    analyticsId: granted && typeof raw.analyticsId === "string" && ID.test(raw.analyticsId) ? raw.analyticsId : null,
    firstPlayDay: granted && typeof raw.firstPlayDay === "string" && DAY.test(raw.firstPlayDay) ? raw.firstPlayDay : null,
    playerOrigin: granted && ["new_after_consent", "existing_save"].includes(raw.playerOrigin) ? raw.playerOrigin : null,
    firstTouch: granted ? cleanTouch(raw.firstTouch) : null,
    milestones,
    internalDevice: raw.internalDevice === true
  });
}

export function serializeAnalyticsConsent(record) {
  return JSON.stringify({ version: ANALYTICS_CONSENT_VERSION, policyVersion: record.policyVersion, analytics: record.analytics,
    marketing: null, decidedDay: record.decidedDay, analyticsId: record.analyticsId, firstPlayDay: record.firstPlayDay,
    playerOrigin: record.playerOrigin, firstTouch: record.firstTouch, milestones: record.milestones, internalDevice: record.internalDevice });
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

/**
 * The consent state machine over one port ({ read(): {text}, write(text): {ok}, remove(): {ok} }).
 * Without a port (storage blocked) the choice holds for this page only.
 */
export function createAnalyticsConsentStore({ port = null, now = () => Date.now(), randomBytes = defaultRandomBytes } = {}) {
  let record = (() => { try { return parseAnalyticsConsent(port?.read?.()?.text ?? null); } catch { return ANALYTICS_CONSENT_DEFAULT; } })();
  let persisted = Boolean(port);
  const listeners = new Set();
  function commit(next) {
    record = freezeRecord(next);
    try { const result = port?.write?.(serializeAnalyticsConsent(record)); persisted = Boolean(result?.ok); } catch { persisted = false; }
    for (const listener of [...listeners]) { try { listener(record); } catch {} }
    return record;
  }
  const today = () => analyticsTaipeiDay(now());
  return Object.freeze({
    read: () => record,
    persisted: () => persisted,
    /** True when a choice under the current policy is on record. */
    decided: () => record.analytics !== null && record.policyVersion === ANALYTICS_POLICY_VERSION,
    analyticsGranted: () => record.analytics === "granted" && record.policyVersion === ANALYTICS_POLICY_VERSION && record.analyticsId !== null,
    /**
     * The player's choice. Granting creates the pseudonymous id (once) and
     * remembers whether a save already existed and the first-touch utm values;
     * refusing deletes all of that and keeps only the refusal.
     */
    decide({ analytics, hasSave = false, firstTouch = null } = {}) {
      if (typeof analytics !== "boolean") throw new TypeError("ANALYTICS_DECISION_REQUIRED");
      if (!analytics) {
        return commit({ ...ANALYTICS_CONSENT_DEFAULT, policyVersion: ANALYTICS_POLICY_VERSION, analytics: "denied", decidedDay: today(),
          internalDevice: record.internalDevice });
      }
      const keep = record.analytics === "granted" && record.analyticsId;
      return commit({ ...record, policyVersion: ANALYTICS_POLICY_VERSION, analytics: "granted", decidedDay: today(),
        analyticsId: keep ? record.analyticsId : newAnalyticsId(randomBytes),
        playerOrigin: keep && record.playerOrigin ? record.playerOrigin : hasSave ? "existing_save" : "new_after_consent",
        firstTouch: keep && record.firstTouch ? record.firstTouch : cleanTouch(firstTouch),
        firstPlayDay: keep ? record.firstPlayDay : null, milestones: keep ? record.milestones : emptyMilestones() });
    },
    /** A new pseudonymous id for this device; the old one's history is no longer joined to it. */
    resetId() {
      if (record.analytics !== "granted") return record;
      return commit({ ...record, analyticsId: newAnalyticsId(randomBytes), firstPlayDay: null, playerOrigin: "existing_save",
        firstTouch: null, milestones: emptyMilestones() });
    },
    /** The first consented game_open day (Asia/Taipei); written once. */
    markFirstPlay() {
      if (record.analytics !== "granted" || record.firstPlayDay) return record;
      return commit({ ...record, firstPlayDay: today() });
    },
    markMilestone(key) {
      if (record.analytics !== "granted" || !MILESTONES.includes(key) || record.milestones[key]) return record;
      return commit({ ...record, milestones: { ...record.milestones, [key]: true } });
    },
    /** ?analytics=internal: this device's visits are tagged internal from now on. */
    markInternalDevice() {
      if (record.internalDevice) return record;
      return commit({ ...record, internalDevice: true });
    },
    subscribe(listener) {
      if (typeof listener !== "function") throw new TypeError("ANALYTICS_CONSENT_LISTENER_REQUIRED");
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  });
}
