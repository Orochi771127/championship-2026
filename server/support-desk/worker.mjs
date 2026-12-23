// One job: take a player's message from the game and mail it to the team's inbox.
// Nothing is stored here and nothing is logged. The mail's reply address is the player's own, when given,
// so a person (or later an AI helper reading that inbox) answers by replying.
export const SUPPORT_KINDS = Object.freeze(["bug", "account", "idea", "other"]);
export const MESSAGE_LIMIT = 1000;
const BODY_LIMIT = 8_000;
const EMAIL = /^[^\s@<>,;:"]{1,64}@[^\s@<>,;:"]{1,185}\.[^\s@<>,;:".]{2,24}$/;
const oneLine = (value, limit) => (typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, limit) : "");

/** One household holds a whole IPv6 /64, so its first four groups count as one sender; IPv4 counts as it is. */
export function senderKey(address) {
  const ip = String(address ?? "").trim().toLowerCase();
  if (!ip.includes(":")) return ip || "unknown";
  if (ip.includes(".")) return ip.slice(ip.lastIndexOf(":") + 1); // IPv4 written as IPv6
  const [head, tail = ""] = ip.split("::"), left = head ? head.split(":") : [], right = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":");
}

/** The checked message, or the reason it is refused. */
export function readSupportMessage(raw) {
  if (!raw || typeof raw !== "object") return { ok: false, reason: "BAD_REQUEST" };
  const message = typeof raw.message === "string" ? raw.message.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : "";
  if (!message) return { ok: false, reason: "EMPTY" };
  if ([...message].length > MESSAGE_LIMIT) return { ok: false, reason: "TOO_LONG" };
  const email = oneLine(raw.email, 254);
  if (email && !EMAIL.test(email)) return { ok: false, reason: "BAD_EMAIL" };
  return { ok: true, value: { message, email, kind: SUPPORT_KINDS.includes(raw.kind) ? raw.kind : "other",
    tamerCode: /^\d{9}$/.test(oneLine(raw.tamerCode, 20).replace(/\D/g, "")) ? raw.tamerCode.replace(/\D/g, "") : "", version: oneLine(raw.version, 60), locale: oneLine(raw.locale, 12), device: oneLine(raw.device, 200) } };
}

export function supportMail(value, { sender, inbox }) {
  const words = { bug: "遊戲出錯", account: "帳號存檔", idea: "建議", other: "其他" };
  const first = [...value.message.split("\n")[0]].slice(0, 40).join("");
  return {
    from: { email: sender, name: "網線拍檔 客服" }, to: inbox, ...(value.email ? { replyTo: value.email } : {}),
    subject: `[客服・${words[value.kind]}] ${first}`,
    text: [value.message, "", "----", `類別：${words[value.kind]}`, `馴獸師代碼：${value.tamerCode || "沒有（訪客）"}`, `回覆信箱：${value.email || "沒有留"}`,
      `版本：${value.version || "-"}`, `語言：${value.locale || "-"}`, `裝置：${value.device || "-"}`].join("\n")
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin") ?? "", allowed = String(env.ALLOWED_ORIGINS ?? "").split(",").map((item) => item.trim()).filter(Boolean);
    if (!allowed.includes(origin)) return new Response("Not found", { status: 404 });
    const headers = { "access-control-allow-origin": origin, vary: "origin", "cache-control": "no-store" };
    const answer = (status, body) => Response.json(body, { status, headers });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...headers, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
    if (request.method !== "POST" || new URL(request.url).pathname !== "/message") return answer(404, { ok: false, reason: "NOT_FOUND" });
    const player = await env.PER_PLAYER.limit({ key: senderKey(request.headers.get("cf-connecting-ip")) });
    if (!player.success || !(await env.EVERYONE.limit({ key: "all" })).success) return answer(429, { ok: false, reason: "TOO_FAST" });
    if (Number(request.headers.get("content-length") ?? 0) > BODY_LIMIT) return answer(413, { ok: false, reason: "TOO_LONG" });
    let raw = null;
    try { const text = await request.text(); if (text.length > BODY_LIMIT) return answer(413, { ok: false, reason: "TOO_LONG" }); raw = JSON.parse(text); } catch { /* refused below */ }
    const read = readSupportMessage(raw);
    if (!read.ok) return answer(400, read);
    if (!env.SUPPORT_INBOX) return answer(503, { ok: false, reason: "NOT_READY" });
    try { await env.MAIL.send(supportMail(read.value, { sender: env.SENDER, inbox: env.SUPPORT_INBOX })); }
    catch { return answer(502, { ok: false, reason: "MAIL_FAILED" }); }
    return answer(200, { ok: true });
  }
};
