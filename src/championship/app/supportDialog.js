// 聯絡客服 (Owner 2026-12-24): the player writes the problem here and it is mailed to the team.
// What was typed stays until it is really sent, also when the form is closed in between.
import { choiceDialogFree, showChoiceDialog } from "./uiDialog.js";
import { newsText } from "../text/newsText.js";
import { createPageMotion } from "./ui/pageMotion.js";
import { SUPPORT_MESSAGE_LIMIT, sendSupportMessage } from "../online/supportDesk.js";

const KINDS = Object.freeze(["bug", "account", "idea", "other"]);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
let draft = { kind: "bug", message: "", email: "" };
let sending = false;

/** `facts()` gives { tamerCode, version, locale, device }: what helps to find the problem. */
export async function openSupportDialog({ facts = () => ({}), send = sendSupportMessage, ask = showChoiceDialog, doc = globalThis.document } = {}) {
  if (sending) return Object.freeze({ ok: false, reason: "BUSY" });
  let problem = null;
  for (;;) {
    const form = createForm(doc, problem);
    const asked = ask({ title: newsText("supportTitle"), content: form, variant: "support", cancelId: "cancel", focusId: "cancel", doc,
      actions: [{ id: "cancel", label: newsText("cancel") }, { id: "send", label: newsText("send"), tone: "primary" }] });
    // The four subjects are dealt when the form opens; a form that comes back with a problem points at that line instead.
    const motion = createPageMotion();
    if (problem) motion.hop(form.firstElementChild); else motion.deal(form.querySelectorAll?.(".cm-feedback-form__cat") ?? [], { delay: 60 });
    const choice = await asked;
    if (choice !== "send") return Object.freeze({ ok: false, reason: "CANCELLED" });
    const message = draft.message.trim(), email = draft.email.trim();
    if (!message) { problem = "empty"; continue; }
    if (email && !EMAIL.test(email)) { problem = "badEmail"; continue; }
    sending = true;
    const waiting = new AbortController();
    void ask({ title: newsText("sending"), variant: "support", actions: [{ id: "wait", label: newsText("sending"), disabled: true }], signal: waiting.signal, doc });
    let result;
    try { result = await send({ kind: draft.kind, message, email, ...facts() }); } catch { result = { ok: false, reason: "NETWORK" }; }
    finally { sending = false; waiting.abort(); }
    await choiceDialogFree();
    if (!result?.ok) { problem = result?.reason === "TOO_FAST" ? "tooFast" : result?.reason === "BAD_EMAIL" ? "badEmail" : "failed"; continue; }
    draft = { kind: "bug", message: "", email };
    const thanks = ask({ title: newsText("sent"), message: newsText(email ? "sentReply" : "sentBody"), variant: "support", cancelId: "close", actions: [{ id: "close", label: newsText("close"), tone: "primary" }], doc });
    createPageMotion().hop(doc?.querySelector?.('dialog[data-variant="support"] .cm-dialog__title'), { delay: 120, height: 18 });
    await thanks;
    return Object.freeze({ ok: true });
  }
}

function createForm(doc, problem) {
  const el = (tag, className, text) => { const node = doc.createElement(tag); node.className = className; if (text) node.textContent = text; return node; };
  const form = el("div", "cm-feedback-form cm-support-form");
  if (problem) { const line = el("p", "cm-feedback-form__privacy", newsText(problem)); line.setAttribute("role", "alert"); form.append(line); }
  const kinds = el("div", "cm-feedback-form__cats"), keys = [];
  const paint = () => { for (const key of keys) key.setAttribute("aria-pressed", String(key.dataset.kind === draft.kind)); };
  for (const kind of KINDS) {
    const key = el("button", "cm-feedback-form__cat", newsText(`kind_${kind}`));
    key.type = "button"; key.dataset.kind = kind;
    key.addEventListener("click", () => { draft.kind = kind; paint(); });
    keys.push(key); kinds.append(key);
  }
  paint();
  const field = (tag, name, label, hint) => {
    const wrap = el("label", "cm-feedback-form__label", newsText(label)), input = el(tag, "cm-feedback-form__note");
    input.value = draft[name]; input.placeholder = newsText(hint); input.dataset.field = name;
    input.addEventListener("input", () => { draft[name] = input.value; });
    wrap.append(input); form.append(wrap);
    return input;
  };
  form.append(kinds);
  const message = field("textarea", "message", "messageLabel", "messageHint"); message.maxLength = SUPPORT_MESSAGE_LIMIT; message.rows = 4;
  const email = field("input", "email", "emailLabel", "emailHint"); email.type = "email"; email.maxLength = 254; email.autocomplete = "email"; email.classList.add("cm-support-form__email");
  form.append(el("p", "cm-support-form__facts", newsText("attached")));
  return form;
}
