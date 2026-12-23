// Owner 2026-12-24: eggs in the Dex, one small result card, cloud save on closing, announcements, customer service.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import worker, { readSupportMessage, senderKey, supportMail } from "../server/support-desk/worker.mjs";
import { CLOUD_AUTO_BACKUP_GAP_MS } from "../src/championship/online/cloudAutoBackup.js";
import { KEEPALIVE_BODY_LIMIT, keepCloudSaveAlive } from "../src/championship/online/supabaseMode.js";
import { sendSupportMessage } from "../src/championship/online/supportDesk.js";
import { NEWS_COPY, newsText } from "../src/championship/text/newsText.js";
import { createNewsPanel, newsWords } from "../src/championship/app/newsPanel.js";
import { createPageMotion } from "../src/championship/app/ui/pageMotion.js";
import { resultPoseOf } from "../src/championship/app/ui/resultCard.js";
import { createChampionshipNewsPort } from "../src/championship/app/ChampionshipPersistentSavePort.js";
import { openingEggChoices } from "../src/championship/app/openingEggChoices.js";

const news = JSON.parse(readFileSync(new URL("../src/data/championship/announcements.v1.json", import.meta.url), "utf8"));
const LOCALES = ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"];
const element = (tag) => ({ tag, className: "", dataset: {}, children: [], append(...nodes) { this.children.push(...nodes); } });
const doc = { createElement: element };

test("every opening egg has a picture the Dex list can show", () => {
  const eggs = openingEggChoices();
  assert.equal(eggs.length, 8);
  for (const egg of eggs) assert.match(egg.src, /\.(png|webp)$/);
  const source = readFileSync(new URL("../src/championship/app/vs4Screens.js", import.meta.url), "utf8");
  assert.match(source, /shown = known \|\| egg/);
});

test("the result card picks the win or loss pose, and an older action when there is none", () => {
  const motion = (...ids) => ({ sequences: new Map(ids.map((id) => [id, [{}]])) });
  assert.equal(resultPoseOf(motion("sub:9", "sub:5", 0), true), "sub:9");
  assert.equal(resultPoseOf(motion("sub:9", "sub:5", 0), false), "sub:5");
  assert.equal(resultPoseOf(motion(33, 15, 0), true), 33);
  assert.equal(resultPoseOf(motion(0), false), 0);
  assert.equal(resultPoseOf(null, true), null);
});

test("only a small cloud save upload is kept alive when the page closes", () => {
  const seen = [], send = keepCloudSaveAlive((url, init) => { seen.push(init.keepalive === true); });
  send("https://x.test/rest/v1/rpc/upload_cloud_save", { body: "a".repeat(100) });
  send("https://x.test/rest/v1/rpc/upload_cloud_save", { body: "a".repeat(KEEPALIVE_BODY_LIMIT + 1) });
  send("https://x.test/rest/v1/rpc/upload_cloud_save", { body: "存".repeat(KEEPALIVE_BODY_LIMIT / 2) });
  send("https://x.test/rest/v1/rpc/download_cloud_save", { body: "{}" });
  send("https://x.test/auth/v1/token");
  assert.deepEqual(seen, [true, false, false, false, false]);
  assert.ok(KEEPALIVE_BODY_LIMIT < 64 * 1024 && CLOUD_AUTO_BACKUP_GAP_MS <= 30_000);
});

test("announcements: every language, newest first, shown once by itself", async () => {
  const dates = news.items.map((item) => item.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.equal(new Set(news.items.map((item) => item.id)).size, news.items.length);
  for (const item of news.items) for (const locale of LOCALES) {
    const words = newsWords(item, locale);
    assert.ok(words.title && words.lines.length, `${item.id} ${locale}`);
    assert.doesNotMatch(JSON.stringify(words), /@gmail/i, "players write through the form, not to an address");
  }
  const store = new Map(), notes = createChampionshipNewsPort({ storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } });
  const asked = [], panel = createNewsPanel({ notes, doc, ask: async (options) => { asked.push(options); return "close"; }, fetchFn: async () => ({ ok: true, json: async () => news }) });
  await panel.openIfNew(); await panel.openIfNew();
  assert.equal(asked.length, 1);
  assert.equal(asked[0].content.children.length, news.items.length);
  assert.equal(notes.read(), news.items[0].id);
  await panel.open();
  assert.equal(asked.length, 2);
  // Another dialog was open: it stays new.
  store.clear();
  await createNewsPanel({ notes, doc, ask: async () => null, fetchFn: async () => ({ ok: true, json: async () => news }) }).openIfNew();
  assert.equal(notes.read(), null);
});

test("announcements that cannot be read never open by themselves and never break the page", async () => {
  let asked = 0;
  const panel = createNewsPanel({ doc, ask: async () => { asked += 1; return "close"; }, fetchFn: async () => { throw new Error("offline"); } });
  assert.equal(await panel.openIfNew(), null);
  assert.equal(asked, 0);
  await panel.open();
  assert.equal(asked, 1);
});

test("customer service copy exists in all six languages and lines stay short", () => {
  const keys = Object.keys(NEWS_COPY["zh-Hant"]);
  for (const locale of LOCALES) for (const key of keys) assert.ok(NEWS_COPY[locale][key], `${locale}.${key}`);
  for (const key of keys) assert.ok([...newsText(key, "zh-Hant")].length <= 24, key);
});

const env = (over = {}) => { const sent = []; return { sent, ALLOWED_ORIGINS: "https://cyberpartnergame.com", SENDER: "support@cyberpartnergame.com", SUPPORT_INBOX: "team@example.com",
  PER_PLAYER: { limit: async () => ({ success: true }) }, EVERYONE: { limit: async () => ({ success: true }) }, MAIL: { send: async (mail) => { sent.push(mail); } }, ...over }; };
const post = (body, { origin = "https://cyberpartnergame.com", path = "/message", method = "POST" } = {}) =>
  new Request(`https://support.cyberpartnergame.com${path}`, { method, headers: { origin, "content-type": "application/json" }, ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}) });

test("the desk mails a player's message to the team, with the player as the reply address", async () => {
  const e = env(), answer = await worker.fetch(post({ kind: "bug", message: "打不開\n第二行", email: "p@example.com", tamerCode: "123-456-789", version: "abc", locale: "ja" }), e);
  assert.deepEqual([answer.status, await answer.json()], [200, { ok: true }]);
  assert.equal(e.sent.length, 1);
  const [mail] = e.sent;
  assert.equal(mail.to, "team@example.com"); assert.equal(mail.replyTo, "p@example.com");
  assert.equal(mail.subject, "[客服・遊戲出錯] 打不開");
  assert.match(mail.text, /第二行[\s\S]*馴獸師代碼：123456789/);
});

test("the desk refuses other sites, empty, long and malformed messages, and floods", async () => {
  const e = env(), status = async (request, use = e) => (await worker.fetch(request, use)).status;
  assert.equal(await status(post({ message: "x" }, { origin: "https://evil.example" })), 404);
  assert.equal(await status(post({ message: "x" }, { path: "/other" })), 404);
  assert.equal(await status(post({ message: "   " })), 400);
  assert.equal(await status(post({ message: "字".repeat(1001) })), 400);
  assert.equal(await status(post("not json")), 400);
  assert.equal(await status(post("x".repeat(9000))), 413);
  assert.equal(await status(post({ message: "x", email: "a@b.com,c@d.com" })), 400);
  assert.equal(await status(post({ message: "x" }), env({ PER_PLAYER: { limit: async () => ({ success: false }) } })), 429);
  assert.equal(await status(post({ message: "x" }), env({ SUPPORT_INBOX: "" })), 503);
  assert.equal(await status(post({ message: "x" }), env({ MAIL: { send: async () => { throw new Error("E"); } } })), 502);
  assert.equal(e.sent.length, 0);
  assert.equal(await status(post(null, { method: "OPTIONS" })), 204);
});

test("a header can never be smuggled in through the message", () => {
  const read = readSupportMessage({ message: "hi\r\nBcc: a@b.com", email: "p@example.com\r\nBcc: x@y.com", version: "1\n2" });
  assert.equal(read.ok, false);
  const mail = supportMail(readSupportMessage({ message: "hi\r\nBcc: a@b.com", version: "1\n2" }).value, { sender: "s@x.com", inbox: "t@x.com" });
  assert.doesNotMatch(mail.subject, /[\r\n]/);
  assert.equal(mail.replyTo, undefined);
});

test("the game only says sent when the desk said so", async () => {
  const reply = (status, body) => async () => new Response(JSON.stringify(body), { status });
  assert.deepEqual(await sendSupportMessage({}, { fetchFn: reply(200, { ok: true }) }), { ok: true });
  assert.deepEqual(await sendSupportMessage({}, { fetchFn: reply(429, { ok: false, reason: "TOO_FAST" }) }), { ok: false, reason: "TOO_FAST" });
  assert.equal((await sendSupportMessage({}, { fetchFn: async () => new Response("<html>", { status: 200 }) })).ok, false);
  assert.equal((await sendSupportMessage({}, { fetchFn: async () => { throw new TypeError("x"); } })).reason, "NETWORK");
});

test("one IPv6 household counts as one sender; IPv4 counts as it is", () => {
  assert.equal(senderKey("2001:db8:1:2:aaaa::1"), senderKey("2001:0db8:0001:0002:bbbb:cccc:dddd:eeee"));
  assert.notEqual(senderKey("2001:db8:1:2::1"), senderKey("2001:db8:1:3::1"));
  assert.equal(senderKey("2001:db8::1"), "2001:db8:0:0");
  assert.equal(senderKey("203.0.113.9"), "203.0.113.9"); assert.equal(senderKey("::ffff:203.0.113.9"), "203.0.113.9"); assert.equal(senderKey(null), "unknown");
});

test("a save the browser refuses to keep alive goes out once more as an ordinary request", async () => {
  const seen = [], send = keepCloudSaveAlive(async (url, init) => { seen.push(init.keepalive === true); if (init.keepalive) throw new TypeError("Failed to fetch"); return "ok"; });
  assert.equal(await send("https://x.test/rest/v1/rpc/upload_cloud_save", { body: "{}" }), "ok"); assert.deepEqual(seen, [true, false]);
});

test("a save whose connection breaks later is not sent again: by then it may be the older one", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  let calls = 0;
  const send = keepCloudSaveAlive(async () => { calls++; t.mock.timers.setTime(60_000); throw new TypeError("Failed to fetch"); });
  await assert.rejects(() => send("https://x.test/rest/v1/rpc/upload_cloud_save", { body: "{}" })); assert.equal(calls, 1);
});

test("a new announcement that arrives late does not open over the opening", async () => {
  let asked = 0;
  const panel = createNewsPanel({ notes: { read: () => null, write() {} }, doc: null, ask: async () => { asked++; return "close"; }, fetchFn: async () => ({ ok: true, json: async () => ({ items: [{ id: "x", date: "2026-12-25", text: { "zh-Hant": { title: "t", lines: [] } } }] }) }) });
  assert.equal(await panel.openIfNew({ stillFits: () => false }), null); assert.equal(asked, 0);
});

test("a figure with commas counts as one number and ends as it was written", () => {
  const frames = [], shown = [], node = { get textContent() { return this.t; }, set textContent(v) { this.t = v; shown.push(v); }, t: "+5,100 RP" };
  const motion = createPageMotion({ view: { requestAnimationFrame: (fn) => frames.push(fn), matchMedia: () => ({ matches: false }) } });
  motion.count(node, { duration: 100 });
  for (let now = 0; frames.length; now += 20) frames.shift()(now);
  const values = shown.map((text) => { assert.match(text, /^\+[\d,\u2007]+ RP$/); return Number(text.replace(/[^\d]/g, "")); });
  assert.deepEqual(values, [...values].sort((a, b) => a - b), "it only rises"); assert.equal(shown.at(-1), "+5,100 RP");
  assert.ok(shown.some((text) => /\d,\d{3}/.test(text) && text !== "+5,100 RP"), "the comma is there on the way");
});
