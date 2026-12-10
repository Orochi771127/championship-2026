// Player analytics consent surfaces (Owner 2026-12-10, plan §9.1).
//
// One question, asked once through the existing choice dialog, and one switch
// on the Settings → Data page. Both appear only while analytics can run (a
// measurement id is configured, or the local debug mode is on); otherwise the
// game shows nothing new. Granting and refusing weigh the same; refusing is
// kept on this device only and is never sent.

import { uiText, setText } from "../text/uiText.js";
import { getLocale } from "../text/locale.js";

const POLICY_SECTIONS = Object.freeze(["zh-Hant", "en", "ja", "th", "vi"]);
/** The static privacy page (privacy.html, five languages), opened at the reader's language. */
export function analyticsPolicyHref(locale = getLocale()) {
  return `./privacy.html#${POLICY_SECTIONS.includes(locale) ? locale : "zh-Hant"}`;
}
function policyLink(doc) {
  const link = doc.createElement("a");
  link.className = "cm-settings__text";
  link.href = analyticsPolicyHref();
  link.target = "_blank";
  link.rel = "noopener";
  link.dataset.analyticsPolicy = "";
  setText(link, "ANALYTICS_POLICY");
  return link;
}

/** Asks once; resolves true (granted), false (refused) or null (dismissed, asked again next visit). */
export async function promptAnalyticsConsent({ showDialog, doc = globalThis.document }) {
  const choice = await showDialog({
    title: uiText("ANALYTICS_PROMPT_TITLE"),
    message: uiText("ANALYTICS_PROMPT_BODY"),
    actions: [
      { id: "deny", label: uiText("ANALYTICS_DENY"), tone: "secondary" },
      { id: "allow", label: uiText("ANALYTICS_ALLOW"), tone: "secondary" }
    ],
    focusId: "deny",
    content: policyLink(doc),
    variant: "analytics-consent"
  });
  return choice === "allow" ? true : choice === "deny" ? false : null;
}

/**
 * The Settings → Data block: the switch, the first 8 characters of the
 * analytics id (what a deletion request quotes) and a reset button.
 * `decide(granted)` applies the choice; `resetId()` issues a new id.
 */
export function renderAnalyticsSettings(container, { consent, decide, resetId, doc = globalThis.document }) {
  const node = (tag, className, key, params) => {
    const element = doc.createElement(tag);
    if (className) element.className = className;
    if (key) setText(element, key, params);
    return element;
  };
  const status = node("p", "cm-settings__text");
  status.setAttribute("role", "status");
  status.hidden = true;
  const idLine = node("p", "cm-settings__text");
  idLine.dataset.analyticsId = "";
  const reset = node("button", "cm-settings__action", "ANALYTICS_RESET_ID");
  reset.type = "button";
  reset.dataset.action = "reset-analytics-id";
  const label = node("label", "cm-switch");
  const input = doc.createElement("input");
  input.type = "checkbox";
  input.setAttribute("role", "switch");
  input.className = "cm-switch__input";
  input.dataset.analyticsConsent = "";
  const track = node("span", "cm-switch__track");
  track.setAttribute("aria-hidden", "true");
  label.append(input, track, node("span", "cm-switch__text", "ANALYTICS_SWITCH"));
  function paint() {
    const record = consent.read();
    const granted = consent.analyticsGranted();
    input.checked = granted;
    idLine.hidden = !granted;
    reset.hidden = !granted;
    if (granted) setText(idLine, "ANALYTICS_ID", { id: record.analyticsId.slice(0, 8) });
  }
  const say = key => { setText(status, key); status.hidden = false; };
  input.addEventListener("change", () => {
    decide(input.checked);
    paint();
    say(!consent.persisted() ? "ANALYTICS_NOT_SAVED" : input.checked ? "ANALYTICS_ON_DONE" : "ANALYTICS_OFF_DONE");
  });
  reset.addEventListener("click", () => { resetId(); paint(); say("ANALYTICS_RESET_DONE"); });
  container.append(node("p", "cm-settings__text", "ANALYTICS_HINT"), label, idLine, reset, status, policyLink(doc));
  paint();
  return container;
}
