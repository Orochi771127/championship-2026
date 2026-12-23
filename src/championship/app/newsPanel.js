// 官方公告 (Owner 2026-12-24). The announcements are one data file, newest first; the page is the game's
// own dialog. A new one opens by itself once on each device, then waits behind its key.
import { showChoiceDialog } from "./uiDialog.js";
import { newsText } from "../text/newsText.js";
import { markNewsKey } from "./ui/newsGlyphs.js";
import { createPageMotion } from "./ui/pageMotion.js";
import { getLocale } from "../text/locale.js";
import { HANS_LOCALE, toHans } from "../text/zhHans.js";

export const NEWS_URL = new URL("../../data/championship/announcements.v1.json", import.meta.url).href;

/** The words of one announcement in this language; Traditional Chinese stands in for a missing one. */
export function newsWords(item, locale = getLocale()) {
  const hans = locale === HANS_LOCALE, words = item?.text?.[hans ? "zh-Hant" : locale] ?? item?.text?.["zh-Hant"];
  if (!words?.title) return null;
  const say = (text) => (hans ? toHans(String(text)) : String(text));
  return Object.freeze({ title: say(words.title), lines: Object.freeze((words.lines ?? []).map(say)) });
}

export function createNewsPanel({ notes = null, onContact = null, ask = showChoiceDialog, fetchFn = globalThis.fetch?.bind(globalThis), url = NEWS_URL, doc = globalThis.document } = {}) {
  let loading = null;
  const load = () => loading ??= (async () => {
    const response = await fetchFn(url, { cache: "no-cache" });
    if (!response.ok) throw new Error(`NEWS_${response.status}`);
    const items = (await response.json())?.items;
    return Array.isArray(items) ? items.filter((item) => typeof item?.id === "string" && newsWords(item, "zh-Hant")) : [];
  })().catch(() => { loading = null; return null; });

  function page(items) {
    const list = doc.createElement("div");
    list.className = "cm-news";
    const line = (tag, className, text) => { const node = doc.createElement(tag); node.className = className; node.textContent = text; return node; };
    if (!items?.length) list.append(line("p", "cm-news__line", newsText(items ? "newsEmpty" : "newsFailed")));
    for (const item of items ?? []) {
      const words = newsWords(item), card = doc.createElement("article");
      card.className = "cm-news__item"; card.dataset.newsId = item.id;
      card.append(line("p", "cm-news__date", String(item.date ?? "").replaceAll("-", "/")), line("h3", "cm-news__title", words.title), ...words.lines.map((text) => line("p", "cm-news__line", text)));
      list.append(card);
    }
    return list;
  }
  async function open() {
    const items = await load();
    const asked = ask({ title: newsText("newsTitle"), content: page(items), variant: "news", cancelId: "close", focusId: "close", doc,
      actions: [...(onContact ? [{ id: "contact", label: newsText("supportTitle") }] : []), { id: "close", label: newsText("close"), tone: "primary" }] });
    const motion = createPageMotion(), sheet = doc?.querySelector?.('dialog[data-variant="news"]');
    motion.title(sheet?.querySelector?.("h2")); motion.flip(sheet?.querySelectorAll?.(".cm-news__item") ?? [], { delay: 120, step: 90 });
    const contact = doc?.querySelector?.('dialog[data-variant="news"] [data-action="contact"]');
    if (contact) markNewsKey(contact, "supportTitle", newsText("supportTitle"));
    const choice = await asked;
    // null: another dialog was open, so nobody has seen it yet.
    if (choice !== null && items?.length) notes?.write(items[0].id);
    if (choice === "contact") await onContact?.();
    return choice;
  }
  return Object.freeze({
    open,
    async hasNew() { const items = await load(); return Boolean(items?.length && items[0].id !== notes?.read()); },
    /** `stillFits()` is asked after the file has come: on a slow line the player may be in the opening by then. */
    async openIfNew({ stillFits = () => true } = {}) { return (await this.hasNew()) && stillFits() ? open() : null; }
  });
}
