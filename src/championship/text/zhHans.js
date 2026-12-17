// Simplified Chinese (zh-Hans), derived from the Traditional Chinese source.
//
// zh-Hant is the only Chinese anyone writes here. This module turns it into
// Simplified when it is shown, with the Mainland's own words for things
// (zhHans.terms.js), so the two can never drift apart and a new line needs no
// second copy. It converts the game's own copy BEFORE names are filled in: what
// a player typed is shown exactly as typed.

import { HANS_CHAR_PAIRS, HANS_PHRASES } from "./zhHans.terms.js";
import { getLocale } from "./locale.js";

export const HANS_LOCALE = "zh-Hans";
const HANT_LOCALE = "zh-Hant";

const characters = new Map();
for (let at = 0; at < HANS_CHAR_PAIRS.length; at += 2) characters.set(HANS_CHAR_PAIRS[at], HANS_CHAR_PAIRS[at + 1]);

// First character -> its phrases, longest first.
const phrases = new Map();
for (const row of HANS_PHRASES) {
  for (const entry of row.split(" ")) {
    const [from, to] = entry.split(">");
    if (!phrases.has(from[0])) phrases.set(from[0], []);
    phrases.get(from[0]).push([from, to]);
  }
}
for (const list of phrases.values()) list.sort((a, b) => b[0].length - a[0].length);

// A run between these two marks is left alone and the marks are dropped. They
// are private-use characters: no copy and no keyboard produces them.
const KEEP_OPEN = "\uE0F0", KEEP_CLOSE = "\uE0F1";
/** `text`, marked so that toHans shows it as it is. */
export const keepAsTyped = (text) => `${KEEP_OPEN}${text}${KEEP_CLOSE}`;
/** The text inside keepAsTyped(), or the text itself when it carries no mark. */
export const withoutKeepMarks = (text) => text.replaceAll(KEEP_OPEN, "").replaceAll(KEEP_CLOSE, "");

const HAN = /[\u3400-\u9fff\uf900-\ufaff]/;
// Every screen asks for the same few thousand lines again and again.
const CACHE_LIMIT = 6000;
const cache = new Map();

function convert(text) {
  let out = "";
  for (let at = 0; at < text.length;) {
    const char = text[at];
    if (char === KEEP_OPEN) {
      const end = text.indexOf(KEEP_CLOSE, at);
      const stop = end < 0 ? text.length : end;
      out += text.slice(at + 1, stop);
      at = stop + 1;
      continue;
    }
    const phrase = phrases.get(char)?.find(([from]) => text.startsWith(from, at));
    if (phrase) { out += phrase[1]; at += phrase[0].length; continue; }
    out += characters.get(char) ?? char;
    at += 1;
  }
  return out;
}

/** Traditional Chinese text in Simplified. Anything without Han characters passes through. */
export function toHans(text) {
  if (typeof text !== "string" || !HAN.test(text)) return typeof text === "string" ? withoutKeepMarks(text) : text;
  const known = cache.get(text);
  if (known !== undefined) return known;
  const out = convert(text);
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(text, out);
  return out;
}

/** toHans for a whole table: strings, lists, records and copy functions. Keys stay. */
export function toHansDeep(value) {
  if (typeof value === "string") return toHans(value);
  if (typeof value === "function") return (...args) => toHansDeep(value(...args));
  if (Array.isArray(value)) return Object.freeze(value.map(toHansDeep));
  if (value && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, toHansDeep(entry)])));
  }
  return value;
}

/**
 * A `{ "zh-Hant": …, en: …, … }` table that also answers for "zh-Hans". The
 * Simplified side is worked out the first time somebody reads it, so the other
 * five languages pay nothing for it.
 */
export function withHans(table) {
  if (!Object.hasOwn(table, HANT_LOCALE)) throw new TypeError("withHans needs a zh-Hant entry to derive from");
  const out = {};
  for (const [locale, entry] of Object.entries(table)) {
    if (locale === HANS_LOCALE) continue;
    out[locale] = entry;
    if (locale !== HANT_LOCALE) continue;
    let made = false, hans;
    Object.defineProperty(out, HANS_LOCALE, {
      enumerable: true,
      get() {
        if (!made) { hans = toHansDeep(entry); made = true; }
        return hans;
      }
    });
  }
  return Object.freeze(out);
}

/**
 * One language's entry of a table that comes from data (a JSON record) and so
 * cannot be wrapped: Simplified falls back to the Traditional entry, converted.
 * Undefined when the table has neither.
 */
export function localeEntry(table, locale = getLocale()) {
  const own = table?.[locale];
  return own ?? (locale === HANS_LOCALE && table?.[HANT_LOCALE] !== undefined ? toHansDeep(table[HANT_LOCALE]) : undefined);
}

/**
 * For the names that are Chinese in every language (species, eggs, the first
 * partner): as written, or in Simplified for a Simplified reader.
 */
export const showHant = (text, locale = getLocale()) => (locale === HANS_LOCALE ? toHans(text) : text);
/** The lang attribute that goes with showHant's text. */
export const hantLang = (locale = getLocale()) => (locale === HANS_LOCALE ? HANS_LOCALE : HANT_LOCALE);

/**
 * A font list for text painted on a canvas, which CSS cannot reach. A Simplified reader gets the
 * Simplified edition of each face in it: the rounded one where the list has it, and the system's.
 */
export const canvasFonts = (stack, locale = getLocale()) => (locale === HANS_LOCALE
  ? `${stack.includes('"Cyber Partner Rounded"') ? '"Cyber Partner Rounded SC",' : ""}"PingFang SC","Noto Sans SC","Microsoft YaHei",${stack}` : stack);
