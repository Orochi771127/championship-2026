import { withUiIcon } from "../presentation/uiIconArt.js";
// 🪪 數碼通行證: account & cloud sync (OWNER_APPROVED_ADAPTATION 2026-10-28,
// passport and provider binding 2026-10-29).
//
// A DOM block mounted in the settings "資料與帳號" page and on Tamer Info, plus
// a compact strip for the ranch System menu. It only talks to
// championshipCloudService and to injected callbacks: getSaveText() (the
// serialized local save), restoreSave(payload) (validated and written through
// the save port by the app), onProviderBound(provider, result) (the first-bind
// gift), chooseSaveSide(...) (the side-by-side chooser) and downloadBackup().
// The sync pill follows the service state and never claims "已同步" on its own;
// no copy is ever overwritten without the player picking a side.

import { formatTamerCode } from "../contracts/tamerCode.js";
import { menuExtraGlyph } from "./ui/menuEntryGlyphs.js";
import { onlineText, onlineReasonText, ONLINE_PROVIDER_NAMES } from "../text/onlineText.js";
import { formatDateTime } from "../text/locale.js";
import { summarizeSaveText, sha256Hex } from "../online/cloudSaveEnvelope.js";
import { saveIdOfText } from "../online/championshipCloudService.js";
import { chooseSaveSide as chooseSaveSideDialog } from "./saveConflictArbiter.js";

const SYNC_KEY = Object.freeze({ LOCAL_ONLY: "syncLocalOnly", SYNCING: "syncSyncing", SYNCED: "syncSynced", OFFLINE: "syncOffline", FAILED: "syncFailed", CHOICE: "syncChoice" });
// The provider keys, Owner 2026-12-17 with LINE. Letters are plain text; LINE's speech bubble is drawn in ui/social.css.
export const PASSPORT_PROVIDERS = Object.freeze([
  Object.freeze({ id: "google", glyph: "G" }),
  Object.freeze({ id: "facebook", glyph: "f" }),
  Object.freeze({ id: "line", glyph: "" }),
  Object.freeze({ id: "discord", glyph: "" })
]);
function providerGlyph(doc, provider) {
  const glyph = doc.createElement("span"); glyph.className = "cm-passport__provider-glyph"; glyph.textContent = provider.glyph; glyph.setAttribute("aria-hidden", "true");
  if (provider.id === "discord") glyph.append(menuExtraGlyph(doc, "gamepad"));
  return glyph;
}
const providerName = provider => ONLINE_PROVIDER_NAMES[provider] ?? provider;

/**
 * Link the guest pass to a provider. In the cloud the page leaves for the
 * provider and returns (main.js finishes the gift); in the local simulation the
 * player confirms a clearly labelled rehearsal and the gift preview follows.
 */
export async function bindProviderFlow({ service, provider, confirm = null, oauthProviders = [], say = () => {}, onProviderBound = null }) {
  const name = providerName(provider);
  const notOpen = () => { say(onlineText("providerNotEnabled", { provider: name }), "error"); return Object.freeze({ ok: false, reason: "PROVIDER_NOT_ENABLED" }); };
  // A login that is not open is answered here: asking the cloud who this is would issue a guest pass for nothing.
  const known = service.state, linkedHere = [...(known?.identity?.providers ?? []), ...(known?.account?.providers ?? [])];
  if (known?.configured === true && !oauthProviders.includes(provider) && !linkedHere.includes(provider)) return notOpen();
  const identity = await service.getIdentitySummary();
  if (identity.providers?.includes(provider)) { say(onlineText("providerLinkedKey", { provider: name }), "ok"); return Object.freeze({ ok: true, already: true }); }
  if (!identity.simulated) {
    if (!oauthProviders.includes(provider)) return notOpen();
    say(onlineText("providerRedirect", { provider: name }));
    // A linked account whose session ended signs in again; there is no guest pass to link.
    const out = identity.error === "SIGNED_OUT" ? await service.signInWithProvider(provider) : await service.bindProvider(provider);
    if (!out?.ok) say(onlineText("providerFailed", { reason: onlineReasonText(out?.reason ?? out?.message) }), "error");
    return out;
  }
  if (confirm) {
    const choice = await confirm({ title: onlineText("providerSimTitle", { provider: name }), message: onlineText("providerSimBody", { provider: name }),
      actions: [{ id: "cancel", label: onlineText("cancel"), tone: "secondary" }, { id: "allow", label: onlineText("providerSimAllow"), tone: "primary" }], cancelId: "cancel", variant: "provider-sim" });
    if (choice !== "allow") return Object.freeze({ ok: false, reason: "CANCELLED" });
  }
  const out = await service.bindProvider(provider);
  if (!out?.ok) { say(onlineText("providerFailed", { reason: onlineReasonText(out?.reason) }), "error"); return out; }
  say(onlineText("providerSimBound", { provider: name }), "ok");
  await onProviderBound?.(provider, out);
  return out;
}

function makeHelpers(doc) {
  const el = (tag, className, text) => { const node = doc.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (key, extra = "", text = onlineText(key)) => { const b = el("button", `cm-online__button ${extra}`.trim(), text); b.type = "button"; b.dataset.onlineAction = key; return b; };
  const providerKey = (provider, extra = "") => {
    const key = el("button", `cm-passport__provider cm-arcade-key ${extra}`.trim()); key.type = "button"; key.dataset.provider = provider.id; key.dataset.onlineAction = `bind-${provider.id}`;
    key.append(providerGlyph(doc, provider), el("span", "cm-passport__provider-label"));
    return key;
  };
  return { el, button, providerKey };
}

/** The logins of the account this device waits for, when its session ended; empty when any login may be pressed. */
const awaitedProviders = (identity, account) => (identity == null || identity.error === "SIGNED_OUT") && account?.linked === true && Array.isArray(account.providers) ? account.providers : [];
/** A login the game names but that is not open to players yet: "Facebook 未開放". */
const closedProviderLabel = provider => `${providerName(provider)} ${onlineText("providerClosed")}`;
function paintProviderKeys(keys, identity, { simulated, oauthProviders, closedProviders = [], compact = false, awaited = [] }) {
  for (const key of keys) {
    const provider = key.dataset.provider, linked = Boolean(identity?.providers?.includes(provider));
    const closed = !simulated && !linked && closedProviders.includes(provider);
    const full = closed ? closedProviderLabel(provider) : onlineText(linked ? "providerLinkedKey" : "bindProviderKey", { provider: providerName(provider) });
    // With a cloud, a login that is not switched on has no key at all, unless the game says that it is not open yet.
    // A device whose session ended shows the logins of its own account only: another one would be another account.
    key.hidden = (!simulated && !linked && !closed && !oauthProviders.includes(provider)) || (awaited.length > 0 && !awaited.includes(provider));
    key.dataset.linked = String(linked); key.setAttribute("aria-pressed", String(linked));
    key.dataset.state = linked ? "linked" : simulated || oauthProviders.includes(provider) ? "ready" : "off";
    // The menu strip is narrow: the provider's name on the key, the full sentence for assistive tech.
    key.querySelector(".cm-passport__provider-label").textContent = compact ? (closed ? onlineText("providerClosed") : providerName(provider)) : full;
    key.setAttribute("aria-label", full);
  }
}

export function createOnlineAccountPanel({ service, doc = globalThis.document, getSaveText = () => null, getTransferText = getSaveText, restoreSave = async () => ({ ok: false, reason: "RESTORE_UNAVAILABLE" }),
  confirm = null, googleSignIn = false, oauthProviders = [], closedProviders = [], standalone = false, onProviderBound = null, chooseSaveSide = null, downloadBackup = null,
  fallbackCode = null, emailSignIn = true, available = true, clipboard = globalThis.navigator?.clipboard ?? null } = {}) {
  if (!service) throw new TypeError("ONLINE_SERVICE_REQUIRED");
  const providersOn = [...new Set([...(googleSignIn ? ["google"] : []), ...oauthProviders])];
  const { el, button, providerKey } = makeHelpers(doc);
  const root = el("section", "cm-online cm-online--account cm-passport"); root.dataset.onlinePanel = "account"; root.dataset.standalone = String(Boolean(standalone));
  // The licence card: pass kind, linked providers, tamer code, mode and sync.
  const head = el("header", "cm-online__head cm-passport__card");
  const title = el("p", "cm-passport__title", onlineText("passportTitle"));
  withUiIcon(title, "license", doc);
  const badge = el("p", "cm-online__badge"); const linkedLine = el("p", "cm-passport__linked"); linkedLine.hidden = true;
  const idLine = el("p", "cm-online__id");
  const idValue = el("strong", "cm-online__code"); const copy = button("copy", "cm-online__button--ghost");
  idLine.append(el("span", "", onlineText("tamerId") + " "), idValue, copy);
  const mode = el("p", "cm-online__mode"); const sync = el("p", "cm-online__sync");
  head.append(title, badge, linkedLine, idLine, mode, sync);
  const localNote = el("p", "cm-online__note", onlineText("localNote")); localNote.hidden = true;
  // One key per provider that is switched on.
  const providerRow = el("div", "cm-passport__providers");
  const providerKeys = PASSPORT_PROVIDERS.map(provider => { const key = providerKey(provider); providerRow.append(key); return key; });
  // iPhone Home Screen app: OAuth leaves for Safari, so the in-app routes come first.
  const standaloneNote = el("section", "cm-passport__standalone"); standaloneNote.hidden = !standalone;
  standaloneNote.append(el("strong", "cm-passport__standalone-title", onlineText("standaloneTitle")), el("p", "cm-online__hint", onlineText("standaloneBody")));
  const transferBox = el("section", "cm-passport__transfer");
  const transfer = button("transferCode", "cm-online__button--primary"), redeem = button("redeemCode"), signIn = button("signInEmail"), bindEmail = button("bindEmail", "cm-online__button--ghost");
  const codeBox = el("p", "cm-passport__codebox"); codeBox.hidden = true;
  const transferActions = el("div", "cm-online__actions"); transferActions.append(transfer, redeem, signIn, bindEmail);
  transferBox.append(el("h3", "cm-online__title", onlineText("transferTitle")), el("p", "cm-online__hint", onlineText("transferHint")), transferActions, codeBox);
  const cloudBox = el("section", "cm-passport__cloud");
  const backup = button("backupNow", "cm-online__button--primary"), restore = button("restoreCloud"), signOut = button("signOut", "cm-online__button--ghost");
  const cloudActions = el("div", "cm-online__actions"); cloudActions.append(backup, restore, signOut);
  const cloudHint = el("p", "cm-online__hint", onlineText("accountHint"));
  cloudBox.append(el("h3", "cm-online__title", onlineText("cloudTitle")), cloudHint, cloudActions);
  const form = el("form", "cm-online__form"); form.hidden = true;
  const status = el("p", "cm-online__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite"); status.hidden = true;
  root.append(head, localNote, ...(standalone ? [standaloneNote, transferBox, providerRow] : [providerRow, standaloneNote, transferBox]), cloudBox, form, status);

  // Accounts not open yet: the card and one plain sentence, and no key that could look like a real backup.
  if (!available) for (const part of [providerRow, standaloneNote, transferBox, cloudBox]) part.hidden = true;

  let unsubscribe = null, busy = false, lastState = null;
  const say = (text, tone = "info") => { status.hidden = !text; status.textContent = text ?? ""; status.dataset.tone = tone; };
  const localSummary = () => { const s = summarizeSaveText(getSaveText() ?? ""); return s.valid ? s : null; };
  const choose = args => (chooseSaveSide ?? (options => chooseSaveSideDialog({ showChoiceDialog: confirm, doc, onBackup: downloadBackup, ...options })))(args);

  function paint(state) {
    lastState = state;
    // Before the cloud answered, the card shows the account this device last used.
    const identity = state.identity, guest = identity ? identity.isAnonymous !== false : state.account?.linked !== true, simulated = !state.configured;
    badge.textContent = guest ? onlineText("guestPass") : onlineText("linkedAccount"); badge.dataset.kind = guest ? "guest" : "linked";
    root.dataset.passport = guest ? "guest" : "linked";
    const providers = (identity?.providers ?? []).map(providerName);
    linkedLine.hidden = providers.length === 0; linkedLine.textContent = providers.length ? onlineText("providersLinked", { list: providers.join(" · ") }) : "";
    // Before any online action the card shows the device's own tamer code (futureSystemsPort), the code a cloud profile adopts.
    const code = identity?.tamerCode ?? state.account?.tamerCode ?? fallbackCode?.() ?? null;
    idValue.textContent = formatTamerCode(code) ?? onlineText("unknown"); root.dataset.tamerCode = code ?? "";
    mode.textContent = !state.configured ? onlineText("modeLocal") : !state.online ? onlineText("modeOffline") : state.mode === "SUPABASE" && identity ? onlineText("modeCloud") : onlineText("modeLoading");
    mode.dataset.mode = state.mode; root.dataset.mode = state.mode; root.dataset.configured = String(state.configured);
    mode.hidden = !available || (state.configured && state.online && !identity && !state.account);
    sync.hidden = !available; localNote.hidden = state.configured;
    // Nothing sent since the page opened, but the cloud holds a copy: say when it was made, not "on this device only".
    sync.textContent = state.syncState === "LOCAL_ONLY" && state.lastSync ? onlineText("saveWhereCloud", { at: formatDateTime(state.lastSync.at) }) : onlineText(SYNC_KEY[state.syncState] ?? "syncLocalOnly");
    sync.dataset.state = state.syncState;
    // After a sign-out or a deletion nothing is sent until the player asks for it: say so.
    cloudHint.textContent = onlineText(state.configured && service.backsUp?.() === null ? "accountHintOff" : "accountHint");
    sync.title = state.lastSync ? onlineText("lastBackup", { at: formatDateTime(state.lastSync.at), rev: state.lastSync.serverRevision }) : onlineText("neverBackedUp");
    paintProviderKeys(providerKeys, identity, { simulated, oauthProviders: providersOn, closedProviders, awaited: awaitedProviders(identity, service.state.account) });
    bindEmail.hidden = !guest || !(simulated || emailSignIn); signIn.hidden = !(simulated || emailSignIn); signOut.hidden = guest || simulated;
    for (const b of root.querySelectorAll("button")) if (b !== copy) b.disabled = busy;
  }
  async function run(label, task) {
    if (busy) return;
    busy = true; paint(lastState ?? service.state); say(label ?? "", "info");
    try { await task(); } catch (error) { say(onlineReasonText(error?.reason ?? error?.message ?? error), "error"); }
    finally { busy = false; paint(service.state); }
  }
  function askForm({ fields, submitKey, onSubmit }) {
    form.replaceChildren(); form.hidden = false;
    const inputs = fields.map(field => { const input = el("input", "cm-online__input"); input.type = field.type ?? "text"; input.placeholder = onlineText(field.placeholder); input.autocomplete = field.autocomplete ?? "off"; input.required = true; input.setAttribute("aria-label", onlineText(field.placeholder)); if (field.inputMode) input.inputMode = field.inputMode; if (field.maxLength) input.maxLength = field.maxLength; if (field.autocapitalize) input.autocapitalize = field.autocapitalize; form.append(input); return input; });
    const submit = el("button", "cm-online__button cm-online__button--primary", onlineText(submitKey)); submit.type = "submit";
    const cancel = el("button", "cm-online__button cm-online__button--ghost", onlineText("cancel")); cancel.type = "button"; cancel.addEventListener("click", () => { form.hidden = true; form.replaceChildren(); });
    form.append(submit, cancel);
    form.onsubmit = event => { event.preventDefault(); const values = inputs.map(i => i.value.trim()); form.hidden = true; form.replaceChildren(); void onSubmit(...values); };
    inputs[0]?.focus?.({ preventScroll: true });
  }
  /** Put the cloud copy on this device (the app reloads after a good write). */
  async function useRemote(payload, cloudResult = null) {
    const written = await restoreSave(payload);
    if (written?.ok && cloudResult) service.adoptCloudBaseline(cloudResult);
    say(written?.ok ? onlineText("restoreDone") : onlineText("restoreFailed", { reason: onlineReasonText(written?.reason) }), written?.ok ? "ok" : "error");
  }
  async function keepLocal() {
    const text = getSaveText();
    if (!text) { say(onlineReasonText("NO_LOCAL_SAVE"), "error"); return; }
    const forced = await service.backupNow(text, { force: true });
    say(forced?.ok ? onlineText("arbiterKeptLocal", { rev: forced.serverRevision }) : onlineText("backupFailed", { reason: onlineReasonText(forced?.reason) }), forced?.ok ? "ok" : "error");
  }
  /**
   * The cloud copy against this device: identical copies just become the sync
   * baseline; different ones go to the side-by-side chooser.
   */
  async function reconcileWithCloud({ allowEmpty = true } = {}) {
    const cloud = await service.peekCloudSave();
    if (!cloud?.ok) { if (!allowEmpty) say(cloud?.reason === "NO_CLOUD_SAVE" ? onlineText("noCloudSave") : onlineReasonText(cloud?.reason ?? "NETWORK"), "error"); return; }
    const text = getSaveText();
    if (text && cloud.contentSha256 === await sha256Hex(text)) { service.adoptCloudBaseline(cloud); say(onlineText("arbiterSame"), "ok"); return; }
    const choice = await choose({ local: localSummary(), remote: summarizeSaveText(cloud.payload ?? "").valid ? summarizeSaveText(cloud.payload) : cloud.summary ?? null,
      remoteMeta: { updatedAt: cloud.updatedAt, deviceLabel: cloud.deviceLabel }, remoteKind: "cloud" });
    if (choice === "remote") await useRemote(cloud.payload, cloud);
    else if (choice === "local") await keepLocal();
    else say(onlineText("arbiterKeptLater"));
  }

  copy.addEventListener("click", async () => { try { await clipboard?.writeText?.(idValue.textContent); say(onlineText("copied")); } catch { say(onlineText("unknown")); } });
  for (const key of providerKeys) key.addEventListener("click", () => run(null, () => bindProviderFlow({ service, provider: key.dataset.provider, confirm, oauthProviders: providersOn, say, onProviderBound })));
  bindEmail.addEventListener("click", () => askForm({ fields: [{ placeholder: "emailPlaceholder", type: "email", autocomplete: "email" }], submitKey: "sendCode", onSubmit: email => run(null, async () => {
    const sent = await service.bindEmail(email);
    if (!sent?.ok) { say(onlineReasonText(sent?.reason), "error"); return; }
    say(onlineText("otpSent", { email }));
    askForm({ fields: [{ placeholder: "codePlaceholder", inputMode: "numeric", autocomplete: "one-time-code", maxLength: 10 }], submitKey: "verifyCode", onSubmit: token => run(null, async () => {
      const done = await service.verifyEmailOtp(email, token);
      say(done?.ok ? onlineText("bound", { email }) : onlineReasonText(done?.reason), done?.ok ? "ok" : "error");
      if (done?.ok) { await onProviderBound?.("email", done); if (service.state.configured) await syncAfterSignIn(); }
    }) });
  }) }));
  signIn.addEventListener("click", () => askForm({ fields: [{ placeholder: "emailPlaceholder", type: "email", autocomplete: "email" }], submitKey: "sendCode", onSubmit: email => run(null, async () => {
    const sent = await service.signInWithEmailOtp(email);
    if (!sent?.ok) { say(onlineReasonText(sent?.reason), "error"); return; }
    say(onlineText("otpSent", { email }));
    askForm({ fields: [{ placeholder: "codePlaceholder", inputMode: "numeric", autocomplete: "one-time-code", maxLength: 10 }], submitKey: "verifyCode", onSubmit: token => run(null, async () => {
      const done = await service.verifyLoginOtp(email, token);
      if (!done?.ok) { say(onlineReasonText(done?.reason), "error"); return; }
      say(onlineText("bound", { email }), "ok");
      await syncAfterSignIn();
    }) });
  }) }));
  /** Signed in: the first backup (or the next one) is made at once; a different cloud copy goes to the chooser. */
  async function syncAfterSignIn() {
    if (getSaveText()) await backupNow(); else await reconcileWithCloud({ allowEmpty: true });
  }
  async function backupNow() {
    const text = getSaveText();
    if (!text) { say(onlineReasonText("NO_LOCAL_SAVE"), "error"); return; }
    const result = await service.backupNow(text);
    if (result?.ok) { say(onlineText("backupDone", { rev: result.serverRevision }), "ok"); return; }
    if (result?.reason === "CONFLICT") { await reconcileWithCloud({ allowEmpty: false }); return; }
    say(onlineText("backupFailed", { reason: onlineReasonText(result?.reason) }), "error");
  }
  backup.addEventListener("click", () => run(onlineText("syncSyncing"), backupNow));
  restore.addEventListener("click", () => run(null, () => reconcileWithCloud({ allowEmpty: false })));
  transfer.addEventListener("click", () => run(null, async () => {
    codeBox.hidden = true; codeBox.replaceChildren(); delete codeBox.dataset.transferCode;
    // The code points at the cloud copy: no code before the newest save is up there.
    const out = await service.createTransferCode(getTransferText());
    if (!out?.ok && out?.stage === "BACKUP") {
      if (out.reason === "CONFLICT" || out.reason === "CHOICE_OPEN") await reconcileWithCloud({ allowEmpty: false });
      else say(onlineText("backupFailed", { reason: onlineReasonText(out.reason) }), "error");
      return;
    }
    if (!out?.ok) { say(onlineReasonText(out?.reason), "error"); return; }
    codeBox.hidden = false; codeBox.replaceChildren(el("span", "cm-passport__codebox-label", onlineText("transferYourCode")), el("strong", "cm-passport__codebox-value", out.transferCode));
    codeBox.dataset.transferCode = out.transferCode;
    say(onlineText("transferMade", { code: out.transferCode }), "ok");
  }));
  redeem.addEventListener("click", () => askForm({ fields: [{ placeholder: "transferPlaceholder", autocomplete: "off", maxLength: 9, autocapitalize: "characters" }], submitKey: "redeemCode", onSubmit: code => run(null, async () => {
    // The transferred save replaces the account's cloud copy. When that is a game this device does not have, the
    // player sees it first; the code is not spent, and works again once that game is here.
    const cloud = await service.peekCloudSave();
    if (!cloud?.ok && cloud?.reason !== "NO_CLOUD_SAVE") { say(onlineReasonText(cloud?.reason ?? "NETWORK"), "error"); return; }
    const text = getSaveText(), here = saveIdOfText(text ?? "");
    const known = here ? here === saveIdOfText(cloud.payload ?? "") : Boolean(text) && cloud.contentSha256 === await sha256Hex(text);
    if (cloud.ok && !known) { await reconcileWithCloud(); return; }
    const out = await service.redeemTransferCode(code);
    if (!out?.ok) { say(onlineText("restoreFailed", { reason: onlineReasonText(out?.reason) }), "error"); return; }
    const remote = summarizeSaveText(out.payload ?? "");
    const choice = await choose({ local: localSummary(), remote: remote.valid ? remote : out.summary ?? null, remoteMeta: { updatedAt: out.updatedAt }, remoteKind: "incoming" });
    if (choice !== "remote") { say(onlineText("arbiterKeptLater")); return; }
    // The server only hands the save over (004): this account's cloud copy changes now, because the player chose it.
    const sent = await service.backupNow(out.payload, { force: true });
    if (!sent?.ok) { say(onlineText("backupFailed", { reason: onlineReasonText(sent?.reason) }), "error"); return; }
    await useRemote(out.payload, null);
  }) }));
  signOut.addEventListener("click", () => run(null, async () => { await service.signOut(); }));

  return Object.freeze({
    element: root,
    /**
     * `eager: false` paints from what the service already knows, so merely
     * showing the panel (Tamer Info) never signs in to a configured cloud; any
     * button the player presses does.
     */
    mount(container, { eager = true } = {}) {
      container.append(root);
      unsubscribe?.(); unsubscribe = service.subscribe(paint);
      // A configured cloud is only asked about an account this device already uses: looking at the page issues no guest pass.
      if (eager && available && (!service.state.configured || service.state.account)) void service.getIdentitySummary().then(identity => {
        paint(service.state); if (identity.error === "SIGNED_OUT") say(onlineReasonText("SIGNED_OUT"), "error"); });
      return root;
    },
    refresh() { paint(service.state); },
    /** After a sign-in elsewhere (an OAuth return), or when another device moved the cloud copy on. */
    reconcile: () => run(null, syncAfterSignIn),
    say,
    dispose() { unsubscribe?.(); unsubscribe = null; root.remove(); }
  });
}

/**
 * The title's sign-in keys: one row under the game keys, every login the same size (Owner 2026-12-17).
 * The word Google wears its own colours, letter by letter, so every key also has one plain name.
 * A login that is not open yet (`closed`) keeps its place, says so and cannot be pressed (Owner 2026-12-24).
 */
export function createTitleSignInKeys({ providers = [], closed = [], onProvider, onTransfer = null, doc = globalThis.document } = {}) {
  if (!PASSPORT_PROVIDERS.some(provider => providers.includes(provider.id))) return null;
  const notOpen = id => closed.includes(id) && !providers.includes(id);
  const shown = PASSPORT_PROVIDERS.filter(provider => providers.includes(provider.id) || notOpen(provider.id));
  const element = doc.createElement("div"); element.id = "cm-title-account"; element.className = "cm-title__accounts";
  const keys = shown.map(provider => {
    const key = doc.createElement("button"); key.type = "button"; key.className = "cm-title__account"; key.dataset.provider = provider.id;
    if (notOpen(provider.id)) key.disabled = true; else key.addEventListener("click", () => onProvider?.(provider.id));
    element.append(key); return key;
  });
  // A device without a game: the other way to bring one here (a transfer code, a backup file) stands beside the login.
  const transfer = onTransfer ? doc.createElement("button") : null;
  if (transfer) { transfer.type = "button"; transfer.className = "cm-title__account cm-title__transfer"; transfer.hidden = true; transfer.addEventListener("click", () => onTransfer(transfer)); element.append(transfer); }
  function paint() {
    if (transfer) transfer.textContent = onlineText("redeemCode");
    shown.forEach((provider, index) => {
      const name = providerName(provider.id), key = keys[index], label = doc.createElement("span");
      key.setAttribute("aria-label", notOpen(provider.id) ? closedProviderLabel(provider.id) : onlineText("titleSignIn", { provider: name }));
      if (notOpen(provider.id)) label.textContent = onlineText("providerClosed");
      else if (provider.id === "google") { label.className = "cm-title__google"; for (const letter of name) { const part = doc.createElement("span"); part.textContent = letter; label.append(part); } }
      else label.textContent = name;
      key.replaceChildren(providerGlyph(doc, provider), label);
    });
  }
  paint();
  return Object.freeze({ element, paint, setDisabled(value) { for (const key of keys) key.disabled = value || notOpen(key.dataset.provider); }, setHidden(value) { element.hidden = value; }, offerTransfer(value) { if (transfer) transfer.hidden = !value; }, showProviders(value) { for (const key of keys) key.hidden = !value; } });
}

/**
 * The ranch System menu's compact passport: pass kind, code and the three
 * provider keys; "more" opens the full panel.
 */
export function createPassportStrip({ service, doc = globalThis.document, onProvider = null, onMore = null, oauthProviders = [], closedProviders = [], role = null, fallbackCode = null, available = true } = {}) {
  const { el, providerKey } = makeHelpers(doc);
  const root = el("section", "cm-passport-strip"); root.dataset.passportStrip = "true";
  const top = el("div", "cm-passport-strip__top");
  const badge = el("span", "cm-online__badge"); const code = el("strong", "cm-online__code");
  const more = el("button", "cm-passport-strip__more cm-arcade-key"); more.type = "button"; more.dataset.onlineAction = "open-passport"; more.setAttribute("aria-label", onlineText("passportTitle"));
  more.append(menuExtraGlyph(doc, "card"), el("span", "", "▸"));
  if (role) more.setAttribute("role", role);
  const id = el("div", "cm-passport-strip__id"); id.append(badge, code);
  top.append(id, more);
  const row = el("div", "cm-passport__providers cm-passport__providers--compact");
  const keys = PASSPORT_PROVIDERS.map(provider => { const key = providerKey(provider, "cm-passport__provider--compact"); if (role) key.setAttribute("role", role); row.append(key); return key; });
  root.append(top, row); row.hidden = !available;
  const paint = state => {
    const identity = state.identity, guest = identity ? identity.isAnonymous !== false : state.account?.linked !== true;
    badge.textContent = guest ? onlineText("guestPass") : onlineText("linkedAccount"); badge.dataset.kind = guest ? "guest" : "linked";
    code.textContent = formatTamerCode(identity?.tamerCode ?? state.account?.tamerCode ?? fallbackCode?.() ?? null) ?? onlineText("unknown"); root.dataset.passport = guest ? "guest" : "linked";
    paintProviderKeys(keys, identity, { simulated: !state.configured, oauthProviders, closedProviders, compact: true, awaited: awaitedProviders(identity, state.account) });
  };
  for (const key of keys) key.addEventListener("click", () => { onProvider?.(key.dataset.provider, key); });
  more.addEventListener("click", () => { onMore?.(more); });
  // Painted from what the service already knows: opening the menu never signs in to a configured cloud.
  const unsubscribe = service.subscribe(paint);
  return Object.freeze({ element: root, dispose() { unsubscribe?.(); root.remove(); } });
}
