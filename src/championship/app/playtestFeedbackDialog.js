// Phase 01 Playtest Anonymous Feedback Dialog (2026-12-15).
//
// Reuses the canonical modal choice dialog (uiDialog.js) so keyboard focus,
// Escape handling, 44px touch targets and active CSS rules work out of the box.
// Collects ZERO PII: rating (1-5), category enum, and an optional <=300-char
// anonymous note with explicit privacy notice and 60s client cooldown.

import { showChoiceDialog } from "./uiDialog.js";
import { setText, uiText } from "../text/uiText.js";
import { ANALYTICS_FEEDBACK_CATEGORIES, generateAnalyticsUuid } from "../online/playerAnalyticsCore.js";

const FEEDBACK_COOLDOWN_MS = 60_000;
const NOTE_MAX_LEN = 300;
let lastSubmittedAt = -Infinity;

const CATEGORY_KEYS = Object.freeze({
  fun: "PLAYTEST_FEEDBACK_CAT_FUN",
  ui: "PLAYTEST_FEEDBACK_CAT_UI",
  bug: "PLAYTEST_FEEDBACK_CAT_BUG",
  difficulty: "PLAYTEST_FEEDBACK_CAT_DIFFICULTY",
  other: "PLAYTEST_FEEDBACK_CAT_OTHER"
});

export function resetPlaytestFeedbackCooldown() {
  lastSubmittedAt = -Infinity;
}

export async function openPlaytestFeedbackDialog({
  ask = showChoiceDialog,
  doc = globalThis.document,
  stageContext = "settings",
  onSubmit = null,
  now = () => Date.now()
} = {}) {
  if (now() - lastSubmittedAt < FEEDBACK_COOLDOWN_MS) {
    await ask({
      title: uiText("PLAYTEST_FEEDBACK_TITLE"),
      message: uiText("PLAYTEST_FEEDBACK_COOLDOWN"),
      variant: "playtest-feedback",
      actions: [{ id: "close", label: uiText("EXPANSION_CLOSE"), tone: "primary" }],
      cancelId: "close",
      focusId: "close",
      doc
    });
    return Object.freeze({ ok: false, reason: "COOLDOWN" });
  }

  let selectedRating = 5;
  let selectedCategory = "fun";

  const body = doc.createElement("div");
  body.className = "cm-feedback-form";

  // Privacy reminder (zero PII)
  const privacy = doc.createElement("p");
  privacy.className = "cm-feedback-form__privacy";
  setText(privacy, "PLAYTEST_FEEDBACK_PRIVACY");
  body.append(privacy);

  // Rating 1..5 (44x44 touch buttons)
  const ratingLabel = doc.createElement("p");
  ratingLabel.className = "cm-feedback-form__label";
  setText(ratingLabel, "PLAYTEST_FEEDBACK_RATING_LABEL");
  const ratingRow = doc.createElement("div");
  ratingRow.className = "cm-feedback-form__stars";
  ratingRow.setAttribute("role", "radiogroup");
  ratingRow.setAttribute("aria-label", uiText("PLAYTEST_FEEDBACK_RATING_LABEL"));
  const starButtons = [];
  const paintStars = () => {
    for (const { value, button } of starButtons) {
      const on = value <= selectedRating;
      button.setAttribute("aria-checked", value === selectedRating ? "true" : "false");
      button.dataset.active = on ? "true" : "false";
    }
  };
  for (let value = 1; value <= 5; value += 1) {
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "cm-feedback-form__star";
    button.setAttribute("role", "radio");
    button.dataset.rating = String(value);
    button.textContent = `${value}★`;
    button.addEventListener("click", () => { selectedRating = value; paintStars(); });
    starButtons.push({ value, button });
    ratingRow.append(button);
  }
  paintStars();
  body.append(ratingLabel, ratingRow);

  // Category chips
  const catLabel = doc.createElement("p");
  catLabel.className = "cm-feedback-form__label";
  setText(catLabel, "PLAYTEST_FEEDBACK_CAT_LABEL");
  const catRow = doc.createElement("div");
  catRow.className = "cm-feedback-form__cats";
  const catButtons = [];
  const paintCats = () => {
    for (const { id, button } of catButtons) {
      button.setAttribute("aria-pressed", id === selectedCategory ? "true" : "false");
    }
  };
  for (const id of ANALYTICS_FEEDBACK_CATEGORIES) {
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "cm-feedback-form__cat";
    button.dataset.category = id;
    setText(button, CATEGORY_KEYS[id]);
    button.addEventListener("click", () => { selectedCategory = id; paintCats(); });
    catButtons.push({ id, button });
    catRow.append(button);
  }
  paintCats();
  body.append(catLabel, catRow);

  // Optional anonymous note (<= 300 chars)
  const noteLabel = doc.createElement("label");
  noteLabel.className = "cm-feedback-form__label";
  setText(noteLabel, "PLAYTEST_FEEDBACK_NOTE_LABEL");
  const textarea = doc.createElement("textarea");
  textarea.className = "cm-feedback-form__note";
  textarea.rows = 3;
  textarea.maxLength = NOTE_MAX_LEN;
  textarea.placeholder = uiText("PLAYTEST_FEEDBACK_NOTE_PLACEHOLDER");
  textarea.dataset.field = "feedback-note";
  noteLabel.append(textarea);
  body.append(noteLabel);

  const choice = await ask({
    title: uiText("PLAYTEST_FEEDBACK_TITLE"),
    message: uiText("PLAYTEST_FEEDBACK_LEAD"),
    content: body,
    variant: "playtest-feedback",
    actions: [
      { id: "cancel", label: uiText("CANCEL"), tone: "secondary" },
      { id: "submit", label: uiText("PLAYTEST_FEEDBACK_SUBMIT"), tone: "primary" }
    ],
    cancelId: "cancel",
    focusId: "submit",
    doc
  });

  if (choice !== "submit") return Object.freeze({ ok: false, reason: "CANCELLED" });

  const note = String(textarea.value ?? "").trim().slice(0, NOTE_MAX_LEN);
  const payload = Object.freeze({
    event_id: generateAnalyticsUuid(),
    rating: selectedRating,
    category: selectedCategory,
    stage_context: String(stageContext || "settings").slice(0, 40),
    note,
    has_note: note.length > 0
  });
  lastSubmittedAt = now();

  let delivery = { ok: true, localOnly: true };
  if (typeof onSubmit === "function") {
    try { delivery = (await onSubmit(payload)) ?? delivery; } catch { delivery = { ok: false }; }
  }
  await ask({
    title: uiText("PLAYTEST_FEEDBACK_TITLE"),
    message: uiText(delivery.ok ? "PLAYTEST_FEEDBACK_THANKS" : "PLAYTEST_FEEDBACK_FAILED"),
    variant: "playtest-feedback",
    actions: [{ id: "close", label: uiText("EXPANSION_CLOSE"), tone: "primary" }],
    cancelId: "close",
    focusId: "close",
    doc
  });
  return Object.freeze({ ok: Boolean(delivery.ok), payload });
}
