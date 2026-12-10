// Player analytics transport (Owner 2026-12-10, plan §7.3, §9.1 and decision D4).
//
// The one file allowed to name an analytics network address (the migration
// firewall lists it as an exact exception). It sends events the bridge has
// already sanitized to GA4 through gtag.js, and nothing else:
//
// - gtag.js loads only after the player granted analytics, and only when the
//   first event arrives, at an idle moment after the page has loaded;
// - Google signals, advertising personalisation and ad storage stay off;
// - the page address GA sees is the sanitized one (origin, path, utm_* only),
//   never the real query, and the referrer is cut to its origin;
// - revoking stops every send, sets GA's own opt-out flag, denies analytics
//   storage and deletes this site's _ga* cookies.
//
// Every call is guarded: a failure here never reaches the game.

const GTAG_SCRIPT = "https://www.googletagmanager.com/gtag/js";
const MEASUREMENT_ID = /^G-[A-Z0-9]{6,12}$/;
const GA_COOKIE = /^(?:_ga|_ga_[A-Z0-9]+|_gid|_gat(?:_[A-Za-z0-9_-]+)?)$/;

function sameJson(a, b) { try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; } }

/** Deletes this site's Google Analytics cookies on every domain and path they can have been written for. */
export function deleteGoogleAnalyticsCookies({ doc = globalThis.document, hostname = "", paths = ["/"] } = {}) {
  let names = [];
  try { names = String(doc?.cookie ?? "").split(";").map(part => part.split("=")[0].trim()).filter(name => GA_COOKIE.test(name)); } catch { return 0; }
  const labels = String(hostname).split(".").filter(Boolean);
  const domains = [null];
  for (let i = 0; i < labels.length - 1; i += 1) { const domain = labels.slice(i).join("."); domains.push(domain, `.${domain}`); }
  for (const name of names) for (const domain of domains) for (const path of paths) {
    try { doc.cookie = `${name}=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${path}${domain ? `; domain=${domain}` : ""}`; } catch {}
  }
  return names.length;
}

/**
 * GA4 sink for the bridge. `pageLocation` is the sanitized address of this
 * visit (origin + path + allowed utm_* query); `pageReferrer` is the referring
 * origin or "". `debug` adds debug_mode so the visit shows in DebugView.
 */
export function createGa4Transport({ measurementId, pageLocation, pageReferrer = "", debug = false, cookiePath = "/",
  win = globalThis.window, doc = globalThis.document } = {}) {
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
    // Load after the page and at an idle moment, so gtag.js never competes with the first screen.
    const idle = () => { try { if (typeof win.requestIdleCallback === "function") win.requestIdleCallback(inject, { timeout: 4000 }); else win.setTimeout(inject, 1); } catch { inject(); } };
    try { if (doc.readyState === "complete") idle(); else win.addEventListener("load", idle, { once: true }); } catch { idle(); }
  }
  function boot(user) {
    win.dataLayer = Array.isArray(win.dataLayer) ? win.dataLayer : [];
    // gtag.js reads the arguments object itself, so this must stay a plain function.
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
    /** The bridge's sink: one sanitized event. */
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
    /** Analytics was switched off: nothing more is sent and GA's cookies are deleted. */
    revoke() {
      revoked = true;
      try { win[disableKey] = true; } catch {}
      if (booted) gtag("consent", "update", { analytics_storage: "denied" });
      deleteGoogleAnalyticsCookies({ doc, hostname: win?.location?.hostname ?? "", paths: [...new Set(["/", cookiePath])] });
    },
    /** Analytics was switched on again on this page. */
    resume() {
      if (!revoked) return;
      revoked = false;
      try { win[disableKey] = false; } catch {}
      if (booted) gtag("consent", "update", { analytics_storage: "granted" });
    },
    /** A new analytics id: GA's own client cookies go too, so the old visits are not joined to it. */
    resetClient() {
      deleteGoogleAnalyticsCookies({ doc, hostname: win?.location?.hostname ?? "", paths: [...new Set(["/", cookiePath])] });
    },
    inspect: () => Object.freeze({ booted, scriptRequested, revoked, sent, debug })
  });
}
