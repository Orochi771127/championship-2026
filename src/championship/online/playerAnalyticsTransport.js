// Player analytics transport (Owner 2026-12-10 & Phase 01 2026-12-15).
//
// Dual-sink delivery:
// 1. GA4 transport (gtag.js): the ONE file allowed by the migration firewall to
//    carry the gtag.js URL literal; loaded lazily only after consent and the
//    first event, with ads/signals off and cookie deletion on revoke/reset.
// 2. Supabase first-party anonymous telemetry transport: posts sanitized batches
//    to `${supabaseUrl}/rest/v1/rpc/ingest_playtest_events` and anonymous
//    feedback to `${supabaseUrl}/rest/v1/rpc/submit_playtest_feedback` using the
//    public publishable/anon key already configured in online-service.v1.json.
//    Provides a bounded persistent retry outbox (event_id deduplicated, 72h TTL,
//    exponential backoff, keepalive flush on pagehide/hidden, immediate wipe on
//    revoke/reset).

import { ANALYTICS_LIMITS } from "./playerAnalyticsCore.js";

const GTAG_SCRIPT = "https://www.googletagmanager.com/gtag/js";
const MEASUREMENT_ID = /^G-[A-Z0-9]{6,12}$/;
const GA_COOKIE = /^(?:_ga(?:_.*)?|_gid)$/;
const SUPABASE_ORIGIN = /^https:\/\/[a-z0-9-]{3,63}\.supabase\.co$/i;
const BATCH_SIZE = 25;
const BACKOFF_MS = Object.freeze([5000, 15000, 45000, 120000]);

function sameJson(a, b) {
  try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
}

/** Delete GA's client cookies across plausible domain/path combinations. */
export function deleteGoogleAnalyticsCookies({ doc = globalThis.document, hostname = "", paths = ["/"] } = {}) {
  if (!doc || typeof doc.cookie !== "string") return 0;
  const names = doc.cookie.split(";").map(pair => pair.trim().split("=")[0]).filter(name => GA_COOKIE.test(name));
  if (!names.length) return 0;
  const labels = String(hostname || "").split(".").filter(Boolean);
  const domains = [null];
  for (let i = 0; i < labels.length - 1; i += 1) {
    const domain = labels.slice(i).join(".");
    domains.push(domain, `.${domain}`);
  }
  for (const name of names) for (const domain of domains) for (const path of paths) {
    try { doc.cookie = `${name}=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${path}${domain ? `; domain=${domain}` : ""}`; } catch {}
  }
  return names.length;
}

/** GA4 gtag.js transport (Phase P2). */
export function createGa4Transport({
  measurementId, pageLocation, pageReferrer = "", debug = false, cookiePath = "/",
  win = globalThis.window, doc = globalThis.document
} = {}) {
  if (!MEASUREMENT_ID.test(measurementId ?? "")) throw new TypeError("ANALYTICS_MEASUREMENT_ID_REQUIRED");
  if (typeof pageLocation !== "string" || !/^https?:\/\/[^\s#]+$/.test(pageLocation)) throw new TypeError("ANALYTICS_PAGE_LOCATION_REQUIRED");
  const disableKey = `ga-disable-${measurementId}`;
  let booted = false, scriptRequested = false, revoked = false, userId = null, userProperties = null, sent = 0;

  const gtag = (...args) => { try { win.gtag(...args); } catch {} };
  function requestScript() {
    if (scriptRequested) return;
    scriptRequested = true;
    const inject = () => {
      if (revoked) { scriptRequested = false; return; }
      try {
        const script = doc.createElement("script");
        script.async = true;
        script.src = `${GTAG_SCRIPT}?id=${encodeURIComponent(measurementId)}`;
        script.dataset.championshipAnalytics = "ga4";
        doc.head.append(script);
      } catch {}
    };
    const idle = () => {
      try {
        if (typeof win.requestIdleCallback === "function") win.requestIdleCallback(inject, { timeout: 4000 });
        else win.setTimeout(inject, 1);
      } catch { inject(); }
    };
    try { if (doc.readyState === "complete") idle(); else win.addEventListener("load", idle, { once: true }); } catch { idle(); }
  }
  function boot(user) {
    win.dataLayer = Array.isArray(win.dataLayer) ? win.dataLayer : [];
    if (typeof win.gtag !== "function") win.gtag = function gtag() { win.dataLayer.push(arguments); };
    win[disableKey] = false;
    gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    gtag("set", "ads_data_redaction", true);
    gtag("js", new Date());
    gtag("config", measurementId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: pageLocation,
      page_referrer: pageReferrer,
      transport_type: "beacon",
      cookie_path: cookiePath,
      ...(user?.userId ? { user_id: user.userId } : {}),
      ...(debug ? { debug_mode: true } : {})
    });
    userId = user?.userId ?? null;
    booted = true;
    requestScript();
  }
  function syncUser(user) {
    const nextId = user?.userId ?? null;
    if (nextId !== userId) { gtag("set", { user_id: nextId }); userId = nextId; }
    const props = user?.properties ?? null;
    if (props && !sameJson(props, userProperties)) { gtag("set", "user_properties", props); userProperties = props; }
  }

  return Object.freeze({
    send(event) {
      try {
        if (revoked || !event || typeof event.name !== "string") return false;
        if (!booted) boot(event.user);
        syncUser(event.user);
        gtag("event", event.name, { ...event.params, ...(debug ? { debug_mode: true } : {}) });
        sent += 1;
        return true;
      } catch { return false; }
    },
    flush() { return Promise.resolve({ ok: true, sent: 0 }); },
    revoke() {
      revoked = true;
      try { win[disableKey] = true; } catch {}
      if (booted) gtag("consent", "update", { analytics_storage: "denied" });
      deleteGoogleAnalyticsCookies({ doc, hostname: win?.location?.hostname ?? "", paths: [...new Set(["/", cookiePath])] });
    },
    resume() {
      if (!revoked) return;
      revoked = false;
      try { win[disableKey] = false; } catch {}
      if (booted) gtag("consent", "update", { analytics_storage: "granted" });
    },
    resetClient() {
      deleteGoogleAnalyticsCookies({ doc, hostname: win?.location?.hostname ?? "", paths: [...new Set(["/", cookiePath])] });
    },
    inspect: () => Object.freeze({ booted, scriptRequested, revoked, sent, debug })
  });
}

function toSupabaseRow(event) {
  return {
    event_id: event.event_id,
    anon_player_id: event.anon_player_id ?? event.user?.userId ?? null,
    session_id: event.session_id,
    app_version: event.app_version,
    event_name: event.name,
    event_ts: event.event_ts,
    taipei_day: event.taipei_day,
    traffic_class: event.traffic_class,
    player_origin: event.player_origin ?? null,
    locale: event.locale,
    display_mode: event.display_mode,
    device_class: event.device_class,
    params: event.params ?? {}
  };
}

function parseOutbox(text, nowMs) {
  if (typeof text !== "string" || !text.length) return [];
  try {
    const parsed = JSON.parse(text);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.items)) return [];
    const minTs = nowMs - ANALYTICS_LIMITS.outboxTtlMs;
    const seen = new Set();
    const out = [];
    for (const item of parsed.items) {
      if (!item || typeof item.event_id !== "string" || seen.has(item.event_id)) continue;
      const ts = Date.parse(item.event_ts ?? "");
      if (Number.isFinite(ts) && ts < minTs) continue;
      seen.add(item.event_id);
      out.push(item);
      if (out.length >= ANALYTICS_LIMITS.outboxMaxEvents) break;
    }
    return out;
  } catch { return []; }
}

/**
 * First-party Supabase anonymous telemetry transport with bounded persistent
 * retry outbox, event_id deduplication, exponential backoff and keepalive flush.
 */
export function createSupabaseTelemetryTransport({
  supabaseUrl,
  supabaseAnonKey,
  outboxPort = null,
  fetchFn = globalThis.fetch,
  now = () => Date.now(),
  setTimer = (fn, ms) => globalThis.setTimeout?.(fn, ms),
  clearTimer = (id) => globalThis.clearTimeout?.(id)
} = {}) {
  const cleanUrl = typeof supabaseUrl === "string" ? supabaseUrl.trim().replace(/\/+$/, "") : "";
  const cleanKey = typeof supabaseAnonKey === "string" ? supabaseAnonKey.trim() : "";
  if (!SUPABASE_ORIGIN.test(cleanUrl)) throw new TypeError("TELEMETRY_SUPABASE_URL_INVALID");
  if (!cleanKey || /^sb_secret_/i.test(cleanKey)) throw new TypeError("TELEMETRY_SUPABASE_KEY_INVALID");
  if (typeof fetchFn !== "function") throw new TypeError("TELEMETRY_FETCH_REQUIRED");

  const eventsEndpoint = `${cleanUrl}/rest/v1/rpc/ingest_playtest_events`;
  const feedbackEndpoint = `${cleanUrl}/rest/v1/rpc/submit_playtest_feedback`;
  const headers = Object.freeze({
    "Content-Type": "application/json",
    apikey: cleanKey,
    Authorization: `Bearer ${cleanKey}`
  });

  let revoked = false, flushing = false, failures = 0, retryTimer = null, sentCount = 0, droppedCount = 0;
  let queue = parseOutbox(outboxPort?.read?.().text ?? null, now());

  function persistQueue() {
    if (!outboxPort) return;
    if (!queue.length) { try { outboxPort.remove(); } catch {} return; }
    // Trim oldest entries if approaching the 16 KiB storage ceiling.
    while (queue.length > 0) {
      const payload = JSON.stringify({ version: 1, items: queue });
      if (new TextEncoder().encode(payload).length <= 16000) {
        try { outboxPort.write(payload); } catch {}
        return;
      }
      queue.shift();
      droppedCount += 1;
    }
    try { outboxPort.remove(); } catch {}
  }

  function scheduleRetry() {
    if (revoked || retryTimer !== null || !queue.length) return;
    const delay = BACKOFF_MS[Math.min(failures, BACKOFF_MS.length - 1)];
    retryTimer = setTimer(() => { retryTimer = null; void flush(); }, delay);
  }

  function cancelRetry() {
    if (retryTimer !== null) { clearTimer(retryTimer); retryTimer = null; }
  }

  async function flush({ keepalive = false } = {}) {
    if (revoked || !queue.length) return Object.freeze({ ok: true, sent: 0, remaining: queue.length });
    if (flushing && !keepalive) return Object.freeze({ ok: true, sent: 0, remaining: queue.length });
    cancelRetry();
    flushing = true;
    let totalSent = 0;
    try {
      while (!revoked && queue.length > 0) {
        const batch = queue.slice(0, BATCH_SIZE);
        const response = await fetchFn(eventsEndpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({ p_events: batch }),
          ...(keepalive ? { keepalive: true } : {})
        });
        if (!response?.ok) {
          failures += 1;
          persistQueue();
          scheduleRetry();
          return Object.freeze({ ok: false, sent: totalSent, remaining: queue.length, status: response?.status ?? 0 });
        }
        // Remove only the delivered event_ids (order-safe against concurrent enqueue).
        const delivered = new Set(batch.map(item => item.event_id));
        queue = queue.filter(item => !delivered.has(item.event_id));
        sentCount += batch.length;
        totalSent += batch.length;
        failures = 0;
        persistQueue();
        if (keepalive) break;
      }
      return Object.freeze({ ok: true, sent: totalSent, remaining: queue.length });
    } catch {
      failures += 1;
      persistQueue();
      scheduleRetry();
      return Object.freeze({ ok: false, sent: totalSent, remaining: queue.length });
    } finally {
      flushing = false;
    }
  }

  // Trigger an immediate best-effort flush for any queued offline events from a previous visit.
  if (queue.length > 0) scheduleRetry();

  return Object.freeze({
    send(event) {
      if (revoked || !event || typeof event.event_id !== "string" || typeof event.name !== "string") return false;
      if (queue.some(item => item.event_id === event.event_id)) return true;
      const row = toSupabaseRow(event);
      if (!row.anon_player_id || !row.session_id) return false;
      if (queue.length >= ANALYTICS_LIMITS.outboxMaxEvents) { queue.shift(); droppedCount += 1; }
      queue.push(row);
      persistQueue();
      if (event.name === "session_end" || queue.length >= 10) void flush({ keepalive: event.name === "session_end" });
      else scheduleRetry();
      return true;
    },
    flush,
    async submitFeedback(payload) {
      if (revoked || !payload || typeof payload !== "object") return Object.freeze({ ok: false, reason: "REVOKED" });
      try {
        const response = await fetchFn(feedbackEndpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({ p_feedback: payload })
        });
        return Object.freeze({ ok: Boolean(response?.ok), status: response?.status ?? 0 });
      } catch {
        return Object.freeze({ ok: false, status: 0 });
      }
    },
    revoke() {
      revoked = true;
      cancelRetry();
      queue = [];
      try { outboxPort?.remove?.(); } catch {}
    },
    resume() { revoked = false; },
    resetClient() {
      cancelRetry();
      queue = [];
      try { outboxPort?.remove?.(); } catch {}
    },
    inspect: () => Object.freeze({ revoked, pending: queue.length, sent: sentCount, dropped: droppedCount, failures })
  });
}

/** Combine multiple transports (e.g. Supabase + GA4) under one clean facade. */
export function createCompositeAnalyticsTransport(transports = []) {
  const list = transports.filter(Boolean);
  return Object.freeze({
    send(event) {
      let ok = false;
      for (const t of list) { try { if (t.send?.(event)) ok = true; } catch {} }
      return ok;
    },
    async flush(options) {
      const results = await Promise.all(list.map(t => Promise.resolve().then(() => t.flush?.(options)).catch(() => null)));
      return Object.freeze({ ok: results.every(r => !r || r.ok !== false), results });
    },
    async submitFeedback(payload) {
      const target = list.find(t => typeof t.submitFeedback === "function");
      if (!target) return Object.freeze({ ok: false, reason: "NO_FEEDBACK_BACKEND" });
      return target.submitFeedback(payload);
    },
    revoke() { for (const t of list) { try { t.revoke?.(); } catch {} } },
    resume() { for (const t of list) { try { t.resume?.(); } catch {} } },
    resetClient() { for (const t of list) { try { t.resetClient?.(); } catch {} } },
    inspect: () => Object.freeze({ count: list.length, transports: list.map(t => t.inspect?.() ?? null) })
  });
}
