// Player analytics consent surfaces (Owner 2026-12-10 & Phase 01 2026-12-15).
//
// One question, asked once through the existing choice dialog, and one switch
// on Settings → Data & Account. Both appear only while analytics can run.
// Granting and refusing weigh the same; refusing stays local and is never sent.

import { uiText, setText } from "../text/uiText.js";
import { getLocale } from "../text/locale.js";

const POLICY_SECTIONS = Object.freeze(["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]);
export function analyticsPolicyHref(locale = getLocale()) {
  const section = POLICY_SECTIONS.includes(locale) ? locale : "zh-Hant";
  return `./privacy.html#${section}`;
}

function policyLink(doc, className) {
  const link = doc.createElement("a");
  link.className = className;
  link.href = analyticsPolicyHref();
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.dataset.action = "analytics-policy";
  setText(link, "ANALYTICS_POLICY");
  return link;
}

export async function promptAnalyticsConsent({ ask, doc = globalThis.document } = {}) {
  let content = null;
  if (doc?.createElement) {
    content = doc.createElement("p");
    content.className = "cm-dialog__policy";
    content.append(policyLink(doc, "cm-dialog__policy-link"));
  }
  const choice = await ask({
    title: uiText("ANALYTICS_PROMPT_TITLE"),
    message: uiText("ANALYTICS_PROMPT_BODY"),
    ...(content ? { content } : {}),
    variant: "analytics-consent",
    actions: [
      { id: "deny", label: uiText("ANALYTICS_DENY"), tone: "secondary" },
      { id: "allow", label: uiText("ANALYTICS_ALLOW"), tone: "primary" }
    ],
    cancelId: "deny"
  });
  if (choice === "allow") return true;
  if (choice === "deny") return false;
  return null;
}

export function renderAnalyticsSettings(container, {
  doc = container.ownerDocument, consent, hasSave = () => false, firstTouch = null,
  onGranted = null, onRevoked = null
} = {}) {
  const el = (tag, className, key, params) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (key) setText(node, key, params);
    return node;
  };
  const label = el("label", "cm-switch");
  const toggle = doc.createElement("input");
  toggle.type = "checkbox";
  toggle.setAttribute("role", "switch");
  toggle.className = "cm-switch__input";
  toggle.dataset.action = "analytics-toggle";
  const track = el("span", "cm-switch__track");
  track.setAttribute("aria-hidden", "true");
  label.append(toggle, track, el("span", "cm-switch__text", "ANALYTICS_SWITCH"));
  const hint = el("p", "cm-settings__note", "ANALYTICS_HINT");

  const policy = el("p", "cm-settings__text");
  policy.append(policyLink(doc, "cm-settings__link"));
  const idLine = el("p", "cm-settings__text");
  const reset = el("button", "cm-settings__action", "ANALYTICS_RESET_ID");
  reset.type = "button";
  reset.dataset.action = "analytics-reset";
  const status = el("p", "cm-settings__text");
  status.setAttribute("role", "status");
  status.hidden = true;

  const paint = () => {
    const granted = consent.analyticsGranted();
    const record = consent.read();
    toggle.checked = granted;
    idLine.hidden = !granted || !record.analyticsId;
    if (!idLine.hidden) setText(idLine, "ANALYTICS_ID", { id: record.analyticsId.slice(0, 8) });
    reset.hidden = !granted;
  };
  const announce = (key, saved) => { setText(status, saved ? key : "ANALYTICS_NOT_SAVED"); status.hidden = false; };

  toggle.addEventListener("change", () => {
    if (toggle.checked) {
      const outcome = consent.grantAnalytics({ hasExistingSave: hasSave() === true, firstTouch });
      paint();
      announce("ANALYTICS_ON_DONE", outcome.saved);
      onGranted?.();
    } else {
      const outcome = consent.denyAnalytics();
      paint();
      announce("ANALYTICS_OFF_DONE", outcome.saved);
      onRevoked?.();
    }
  });
  reset.addEventListener("click", () => {
    const outcome = consent.resetAnalyticsId();
    paint();
    announce("ANALYTICS_RESET_DONE", outcome.saved);
  });

  paint();
  container.append(label, hint, policy, idLine, reset, status);
}
