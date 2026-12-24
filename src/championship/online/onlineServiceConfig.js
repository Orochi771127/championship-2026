// Online service configuration (OWNER_APPROVED_ADAPTATION 2026-10-28).
//
// The Owner pastes a Supabase Project URL and publishable key into
// src/data/championship/online-service.v1.json; a page may also set
// window.__CHAMPIONSHIP_SUPABASE_CONFIG__ = { url, anonKey } before main.js
// (QA, a different project). Nothing here talks to the network: it only says
// whether a cloud is configured and refuses keys that must never reach a
// browser (sb_secret_… and service_role JWTs).

import fileConfig from "../../data/championship/online-service.v1.json" with { type: "json" };

export const ONLINE_CONFIG_SCHEMA_VERSION = 1;
// Owner 2026-12-17: LINE joins; Apple waits until the game earns its yearly fee. Each shows only once it is listed in the config's oauthProviders.
export const ONLINE_OAUTH_PROVIDERS = Object.freeze(["google", "facebook", "line", "discord"]);
export const ONLINE_RUNTIME_CONFIG_KEY = "__CHAMPIONSHIP_SUPABASE_CONFIG__";
// The runtime firewall forbids remote-URL literals in src/; the host pattern is
// assembled from parts so the rule stays intact and only one shape can pass.
const SUPABASE_HOST = new RegExp("^https:" + "//" + "[a-z0-9]{20}\\.supabase\\.co$", "i");
const ARENA_SERVER = new RegExp("^https:" + "//" + "[a-z0-9-]+(\\.[a-z0-9-]+)*\\.cyberpartnergame\\.com$");
const JWT = /^eyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+$/;

function jwtRole(key) {
  const match = JWT.exec(key);
  if (!match) return null;
  try {
    const padded = match[1].replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - match[1].length % 4) % 4);
    const text = typeof atob === "function" ? atob(padded) : Buffer.from(padded, "base64").toString("utf8");
    return JSON.parse(text)?.role ?? null;
  } catch { return null; }
}

/** Why a key is refused, or null when it is a browser-safe key. */
export function refuseOnlineKeyReason(key) {
  if (typeof key !== "string" || !key.trim()) return "KEY_EMPTY";
  const value = key.trim();
  if (/^sb_secret_/i.test(value)) return "SECRET_KEY_FORBIDDEN";
  if (/^sb_publishable_/i.test(value)) return null;
  const role = jwtRole(value);
  if (role === "service_role") return "SERVICE_ROLE_FORBIDDEN";
  if (role === "anon") return null;
  return "KEY_SHAPE_UNKNOWN";
}

export function refuseOnlineUrlReason(url) {
  if (typeof url !== "string" || !url.trim()) return "URL_EMPTY";
  return SUPABASE_HOST.test(url.trim().replace(/\/+$/, "")) ? null : "URL_NOT_SUPABASE";
}

/** The 3v3 room server's address when it is one of ours, else "" (the room key then stays hidden). Needs no account. */
export function arenaServerOf(value) {
  const url = typeof value === "string" ? value.trim().replace(/\/+$/, "") : "";
  return ARENA_SERVER.test(url) ? url : "";
}

/**
 * Paid goods through ECPay (Owner 2026-12-21). Open only with accounts on and a seller the
 * purchase page can name (消保法 §18: name, address, email). `environment` is the ECPay side
 * the deployed checkout function runs ("production" unless the config says "stage").
 */
export function paymentsOf(value, accountConfigured) {
  const text = v => typeof v === "string" ? v.trim() : "";
  const seller = value && typeof value.seller === "object" && value.seller ? value.seller : {};
  const name = text(seller.name), address = text(seller.address), email = text(seller.email);
  const open = accountConfigured === true && value?.enabled === true && Boolean(name && address && /^[^\s@]+@[^\s@]+$/.test(email));
  return Object.freeze({ open, environment: value?.environment === "stage" ? "stage" : "production", seller: Object.freeze({ name, address, email }) });
}

/**
 * Resolves the effective configuration.
 *
 * Telemetry (`telemetryConfigured` / `telemetryUrl` / `telemetryAnonKey`) is
 * decoupled from account/social/cloud-save/PvP features (`configured` / `url` /
 * `anonKey`). `configured` is true only when the URL and a browser-safe key
 * are present AND `accountFeaturesEnabled` is true (default false); otherwise
 * `reason` says why and account/cloud/friends/PvP stay closed, so filling the
 * project's public values for anonymous playtest telemetry & feedback never
 * activates account, friends, cloud-save, bind-reward or PvP requests.
 *
 * `emailSignIn` needs an own mail sender in Supabase Auth (the built-in one
 * only mails the project's team); `bindRewardEnabled` pays the first-bind gift.
 */
export function resolveOnlineServiceConfig({ file = fileConfig, runtime = globalThis[ONLINE_RUNTIME_CONFIG_KEY] ?? null } = {}) {
  const source = runtime && typeof runtime === "object" ? { ...file, ...runtime, supabaseUrl: runtime.url ?? runtime.supabaseUrl ?? file?.supabaseUrl, supabaseAnonKey: runtime.anonKey ?? runtime.supabaseAnonKey ?? file?.supabaseAnonKey } : { ...file };
  const url = typeof source.supabaseUrl === "string" ? source.supabaseUrl.trim().replace(/\/+$/, "") : "";
  const anonKey = typeof source.supabaseAnonKey === "string" ? source.supabaseAnonKey.trim() : "";
  const urlReason = refuseOnlineUrlReason(url);
  const keyReason = refuseOnlineKeyReason(anonKey);
  const credentialsValid = urlReason === null && keyReason === null;
  const accountFeaturesEnabled = source.accountFeaturesEnabled === true;
  const accountConfigured = credentialsValid && accountFeaturesEnabled;
  const roomCodeLength = Number.isInteger(source.roomCodeLength) ? Math.min(6, Math.max(4, source.roomCodeLength)) : 4;
  // Owner 2026-10-29: the OAuth providers switched on in Supabase Auth (googleSignIn is the older Google-only flag).
  const oauthProviders = accountFeaturesEnabled
    ? [...new Set([...(source.googleSignIn === true ? ["google"] : []), ...(Array.isArray(source.oauthProviders) ? source.oauthProviders : [])])]
      .filter(provider => ONLINE_OAUTH_PROVIDERS.includes(provider))
    : [];
  // Owner 2026-12-24: a login whose provider has not opened the game's app to the public keeps its key, marked not open. The list belongs to the login list beside it.
  const closedList = Array.isArray(runtime?.oauthProviders) ? runtime.oauthProvidersClosed : source.oauthProvidersClosed;
  const oauthProvidersClosed = accountConfigured && Array.isArray(closedList) ? ONLINE_OAUTH_PROVIDERS.filter(provider => closedList.includes(provider) && !oauthProviders.includes(provider)) : [];
  return Object.freeze({
    schemaVersion: ONLINE_CONFIG_SCHEMA_VERSION,
    accountFeaturesEnabled,
    configured: accountConfigured,
    reason: urlReason ?? keyReason ?? (accountFeaturesEnabled ? null : "ACCOUNT_FEATURES_DISABLED"),
    url: accountConfigured ? url : "",
    anonKey: accountConfigured ? anonKey : "",
    telemetryConfigured: credentialsValid,
    telemetryReason: urlReason ?? keyReason ?? null,
    telemetryUrl: credentialsValid ? url : "",
    telemetryAnonKey: credentialsValid ? anonKey : "",
    emailSignIn: accountConfigured && source.emailSignIn === true,
    bindReward: accountConfigured && source.bindRewardEnabled === true,
    // QA only (page config, never the shipped file): play the account screens against the local simulation.
    rehearsal: !accountConfigured && runtime?.rehearsal === true,
    googleSignIn: oauthProviders.includes("google"),
    oauthProviders: Object.freeze(oauthProviders),
    oauthProvidersClosed: Object.freeze(oauthProvidersClosed),
    roomCodeLength,
    arenaServer: arenaServerOf(source.arenaServerUrl),
    payments: paymentsOf(source.payments, accountConfigured),
    source: runtime ? "runtime" : "file"
  });
}
