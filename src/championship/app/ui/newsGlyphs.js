// The title's globe (language), and the marks of 公告 (a megaphone) and 聯絡客服 (a headset), the same everywhere they appear (Owner 2026-12-24).
const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="#14141f" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
export const NEWS_GLYPHS = Object.freeze({
  language: svg('<circle cx="12" cy="12" r="9.500"/><ellipse cx="12" cy="12" rx="4" ry="9.500"/><path d="M3.500 8.500h17M3.500 15.500h17"/>'),
  newsKey: svg('<path d="M7 14l1.600 6.500h3.400L10.600 14" fill="#fff8e7"/><path d="M3 9.500h6.500L18 4v14.500L9.500 14H3z" fill="#ffd23f"/><path d="M9.500 9.500V14"/><path d="M20.500 8.500c1.200 1.500 1.200 4 0 5.500"/>'),
  supportTitle: svg('<path d="M4.500 13v-1.500a7.500 7.500 0 0 1 15 0V13" stroke-width="2.4"/><path d="M19.500 19c0 2-2.500 3-6 3"/><rect x="2" y="12" width="5" height="8" rx="2" fill="#ff4d5e"/><rect x="17" y="12" width="5" height="8" rx="2" fill="#ff4d5e"/>')
});

/** Put the mark and the words on a key; the words stay the key's name when only the mark is shown. */
export function markNewsKey(key, words, text, { glyphClass = "cm-news-glyph", labelClass = "cm-news-label" } = {}) {
  const doc = key.ownerDocument, glyph = doc.createElement("span"), label = doc.createElement("span");
  glyph.className = glyphClass; glyph.setAttribute("aria-hidden", "true"); glyph.innerHTML = NEWS_GLYPHS[words];
  label.className = labelClass; label.textContent = text;
  key.replaceChildren(glyph, label); key.setAttribute("aria-label", text);
  return key;
}
