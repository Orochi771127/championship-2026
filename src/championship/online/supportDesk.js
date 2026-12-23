// Sends one customer service message (server/support-desk). It answers what happened and never claims
// a message arrived when the desk did not say so.
export const SUPPORT_DESK_URL = "https://support.cyberpartnergame.com/message";
export const SUPPORT_MESSAGE_LIMIT = 1000;

export async function sendSupportMessage(message, { url = SUPPORT_DESK_URL, fetchFn = globalThis.fetch?.bind(globalThis), timeoutMs = 15_000 } = {}) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(message), signal: stop.signal, credentials: "omit", referrerPolicy: "no-referrer" });
    const answer = await response.json().catch(() => null);
    return response.ok && answer?.ok === true ? Object.freeze({ ok: true }) : Object.freeze({ ok: false, reason: answer?.reason ?? "REFUSED" });
  } catch { return Object.freeze({ ok: false, reason: "NETWORK" }); }
  finally { clearTimeout(timer); }
}
