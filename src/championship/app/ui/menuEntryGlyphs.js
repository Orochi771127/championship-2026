// Menu entry glyphs (Owner 2026-10-28): one drawn icon per System menu card so
// the bag, the journal and the story chapters carry a picture like the medal
// board does, and the session keys get a small leading mark. Original vector
// drawings plus the local title sticker. None reads game state.
//
// The markup is parsed as HTML so no namespace URL literal is needed (the
// runtime firewall forbids remote-looking URLs in src/).

const INK = 'stroke="#14141f" stroke-linejoin="round" stroke-linecap="round"';

// Cards: full-colour 32 px pictures in the same corner as the medal board.
const BADGES = Object.freeze({
  titles: '<img width="32" height="32" alt="" src="assets/production/ui/ui-icons-r1/titles.webp">',
  // Display case and red field guide are distinct from the leather exploration journal.
  medals: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.7">
    <rect x="2" y="5" width="28" height="22" rx="3" fill="#bf8044"/><rect x="5" y="8" width="22" height="16" rx="1.5" fill="#36465e"/>
    <path d="m7 9 2 6 3-2 2 2 1-6" fill="#f58780"/><path d="m18 9 1 6 2-2 3 2 2-6" fill="#58bcdf"/>
    <circle cx="11" cy="17.7" r="4.1" fill="#ffd23f"/><circle cx="22" cy="17.7" r="3.8" fill="#bbd0e0"/>
    <path d="m9.4 16.7 1.4-1.4m9.6 1.4 1.2-1.2" stroke="#fff4d3" stroke-width="1.2"/>
  </svg>`,
  database: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.7">
    <path d="m5 6 18-3 4 2v23L9 30l-4-3z" fill="#a8373f"/>
    <path d="m7 6 17-2 2 1-16 2.8z" fill="#fff2ce"/><path d="m9 8 17-2v21l-17 2z" fill="#df5556"/>
    <path d="M7 8v18" stroke="#f48d67"/><path d="m21 4.5 2-.3v4.7L22 8l-1 1z" fill="#49a9ca"/>
    <path d="M12 13q2.6-1.3 5.2.8 2.4-2.8 5.3-2v7.1q-2.8-.6-5.3 1.9-2.5-1.7-5.2-.9z" fill="#ffd769"/>
    <path d="M17.2 14v6" stroke="#9b591e" stroke-width="1"/>
  </svg>`,
  // A tactical explorer pack: flap, buckle, front pocket and side straps.
  backpack: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M11.2 9V7.4a4.8 4.8 0 0 1 9.6 0V9h-2.5V7.5a2.3 2.3 0 0 0-4.6 0V9z" fill="#8a4b1f" ${INK} stroke-width="1.5"/>
    <rect x="5.5" y="8.6" width="21" height="19.6" rx="5.2" fill="#e88a3a" ${INK} stroke-width="2"/>
    <path d="M7.4 21.6v4.2M24.6 21.6v4.2" stroke="#9c5420" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M6.4 13.6c3.6 2.6 15.6 2.6 19.2 0v-1.4a3.4 3.4 0 0 0-3.4-3.4H9.8a3.4 3.4 0 0 0-3.4 3.4z" fill="#b65e24" ${INK} stroke-width="1.5"/>
    <rect x="9.8" y="17.6" width="12.4" height="8" rx="2.4" fill="#f6b860" ${INK} stroke-width="1.5"/>
    <path d="M12.4 20.6h7.2" stroke="#9c5420" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="14" y="13.6" width="4" height="5" rx="1.1" fill="#ffd23f" ${INK} stroke-width="1.3"/>
    <path d="M9 10.6c.6-.6 1.4-.9 2.2-.9" stroke="#fff3d6" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
  </svg>`,
  // A leather field notebook with a compass on the cover and a ribbon bookmark.
  journal: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <rect x="8.2" y="5.6" width="18.6" height="22.6" rx="2.6" fill="#fff3d6" ${INK} stroke-width="1.8"/>
    <path d="M26.8 9.4H28M26.8 13.4H28M26.8 17.4H28M26.8 21.4H28" stroke="#c9b48a" stroke-width="1.2"/>
    <rect x="5" y="4.4" width="19.2" height="23" rx="2.6" fill="#9a5b2c" ${INK} stroke-width="2"/>
    <path d="M8.4 4.8v22.2" stroke="#6b3a17" stroke-width="1.6"/>
    <circle cx="16.4" cy="15.6" r="5.4" fill="#ffd23f" ${INK} stroke-width="1.5"/>
    <circle cx="16.4" cy="15.6" r="3.8" fill="#2a8fd8" stroke="#14141f" stroke-width=".9"/>
    <path d="M16.4 11.9l1.3 3.7-1.3 3.7-1.3-3.7z" fill="#ff4d5e" stroke="#14141f" stroke-width=".7" stroke-linejoin="round"/>
    <path d="M16.4 15.6l1.3 3.7-1.3-.4" fill="#fff8e7"/>
    <path d="M20 4.4v8.8l1.9-1.7 1.9 1.7V4.4" fill="#ff4d5e" ${INK} stroke-width="1.3"/>
  </svg>`,
  // A dimension-rift crystal glowing violet and cyan over an observation scroll.
  story: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="10.4" r="9.4" fill="#56e3c2" opacity=".2"/>
    <circle cx="16" cy="10.4" r="6.4" fill="#a259ff" opacity=".22"/>
    <path d="M4.6 23.2a2.6 2.6 0 0 1 2.6-2.6h16.4v6.6H7.2a2.6 2.6 0 0 1-2.6-2.6z" fill="#fff3d6" ${INK} stroke-width="1.7"/>
    <circle cx="24.2" cy="23.9" r="3.3" fill="#e6cf9e" ${INK} stroke-width="1.7"/>
    <circle cx="24.2" cy="23.9" r="1.1" fill="#b8955a"/>
    <path d="M8.4 23.9h11.2" stroke="#7b4dff" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2.2 1.6"/>
    <path d="M16 2.2l6.2 7.6L16 19.6 9.8 9.8z" fill="#7b4dff" ${INK} stroke-width="1.7"/>
    <path d="M16 2.2l6.2 7.6L16 19.6z" fill="#39cfe0"/>
    <path d="M9.8 9.8h12.4L16 2.2z" fill="#c9b8ff"/>
    <path d="M16 2.2l6.2 7.6L16 19.6 9.8 9.8z" fill="none" ${INK} stroke-width="1.7"/>
    <path d="M13.4 7.2l1.4-2" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M26.6 4.6v2.4M25.4 5.8h2.4M5.4 12.2v1.8M4.5 13.1h1.8" stroke="#ff6fa6" stroke-width="1.1" stroke-linecap="round"/>
  </svg>`
});

// The menu and the ranch's four quick keys use the same destination pictures.
const DESTINATIONS = Object.freeze({
  hunt: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} fill="none">
    <path d="M12 20C4 22 2 16 5 11 9 4 23 1 27 6c5 7-6 17-15 14-4 1-6 5-2 7 5 3 10-5 16 0" stroke-width="4.8"/>
    <path d="M12 20C4 22 2 16 5 11 9 4 23 1 27 6c5 7-6 17-15 14-4 1-6 5-2 7 5 3 10-5 16 0" stroke="#e9b66c" stroke-width="2.4"/>
    <path d="m10 18 4-1 2 4-4 2z" fill="#c68b4b" stroke-width="1.45"/>
    <path d="m6.5 10 1 1m8-6 .8 1.2m9.7 3 1.1.7m-7.6 7.6.7 1.1m-8 .4 1 2" stroke="#fff0bf" stroke-width="1.2"/>
  </svg>`,
  battle: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.65">
    <path d="m3 3 6 2 15 16-3 3L5 8z" fill="#9cc4df"/><path d="m18 23 5-5 2 2-5 5zm4 2 3-3 5 5-3 3z" fill="#eca751"/>
    <path d="m29 2-2 7-16 16-4-4L23 5z" fill="#a6dfed"/><path d="M10 21 25 6" stroke="#efffff" stroke-width="1.2"/>
    <path d="m6 18 8 8-2 2-8-8z" fill="#ffd23f"/><path d="m8 23 3 3-5 5-3-3z" fill="#ce6d57"/>
  </svg>`,
  shop: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.65">
    <path d="M5 12h22v16H5z" fill="#f1ba71"/><path d="M9 16h7v7H9z" fill="#a3dfed"/><path d="M19 16h5v12h-5z" fill="#98643e"/>
    <path d="M6 5h20l4 7q0 4-4 4-2 0-3-2-3 4-6 0-3 4-6 0-3 3-5 1-4 0-4-3z" fill="#ef7271"/>
    <path d="m11 6 3-.1-.5 6q0 2-2.5 2-2 0-2-2zm8 0h3l1.7 6q0 2-2 2.3-2.8-.3-2.7-2.3z" fill="#fff3d6" stroke="none"/>
    <path d="M3 28h26v2H3z" fill="#a77843"/>
  </svg>`
});

// System controls use the same coloured faces, ink edges and small highlights as the field notebook.
const PREFIXES = Object.freeze({
  friends: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.8">
    <path fill="#fac663" d="M16 26v-3a7 7 0 0 1 14 0v3z"/><circle fill="#f6ba89" cx="23" cy="11" r="5"/>
    <path fill="#58b5e7" d="M2 28v-3a10 10 0 0 1 20 0v3z"/><circle fill="#ffe0ac" cx="12" cy="10" r="6.4"/>
    <path fill="#fff3d6" d="m8 18 4 4 4-4"/><path stroke="#c4efff" d="M5.5 25q.5-3 2-4"/>
  </svg>`,
  account: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.8">
    <path fill="#79ccea" d="M7 24c-7 0-7-10-.4-11C8 4 20 3 23.5 12c8-.5 9 12 .4 12z"/>
    <path fill="none" stroke="#d9faff" d="M10 12q2-5 7-4.2"/><path fill="#ffcf54" d="m16 12 6.2 6.5H19v8h-6v-8H9.8z"/>
  </svg>`,
  help: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.8">
    <path fill="#ffe6ac" d="M5 5h19q3 0 3 3v20H7q-3 0-3-3V7z"/><path fill="#a685ed" d="M5 4h19v20H8q-3 0-4 3V6z"/>
    <path stroke="#7053aa" d="M8 5v16"/><path fill="none" stroke="#fff3d6" stroke-width="2.6" d="M12 10q0-3 3.6-3 4 0 3.6 3.5c-.2 2.1-3.5 2.5-3.5 5M15.7 19h.1"/>
  </svg>`,
  settings: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.8">
    <path fill="#9b83d8" d="m13 2 6 .1 1 3.7 3 .9 3-2 3.4 4.6-2.5 3 1 3.4 3 1-.9 5.5-4 .3-2.4 2.5.2 3.6-5.2 2-2.1-3-3.6-.1-2.4 2.8-5-2.6.7-3.8-2.1-2.7-3.5-.6-.4-5.5 3.6-1.1 1.1-3-2.1-3 3.6-4.2 3.5 1.8 2.5-1z"/>
    <circle fill="#f4d783" cx="16" cy="16" r="7.7"/><circle fill="#554472" cx="16" cy="16" r="3.5"/>
    <path fill="none" stroke="#fff3d6" d="M11.2 12q1.5-2 4-2.3"/>
  </svg>`,
  saveQuit: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.8">
    <path fill="#ec816e" d="M4 4h17l5 5v17H4z"/><path fill="#fff1cd" d="M8 4h11v8H8zM8 18h10v8H8z"/>
    <path fill="#7195b6" d="M15 5h2v5h-2z"/><path fill="#ffcf54" d="M17 18h6v-4l7 7-7 7v-4h-6z"/>
  </svg>`
});

const MENU_EXTRA_ART = Object.freeze({
  facebook: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.7">
    <path d="M6 4h20v24H8q-4 0-4-4V7z" fill="#69b4ed"/><path d="M8 24h18v4H8q-4-2 0-4z" fill="#ffedcd"/>
    <path d="M9 5v16" stroke="#2979b4"/><path d="M13 9h9m-9 4h6" stroke="#d7f4ff"/>
  </svg>`,
  x: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.7">
    <path d="M3 6h26v16H14l-7 6v-6H3z" fill="#95d6ea"/><path d="M8 11h16m-16 5h10" stroke="#336589"/>
  </svg>`,
  bahamut: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.7">
    <path d="M17 2q2 9 7 12l1-5q10 20-8 21Q1 30 4 17q1-4 6-9l1 7q5-6 6-13z" fill="#ed7b3a"/>
    <path d="M16 13q0 5 5 9 2 6-5 7-8-1-5-7z" fill="#ffcf56"/>
  </svg>`,
  waiting: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.7">
    <path d="M7 4h18q0 7-7 11v2q7 5 7 11H7q0-6 7-11v-2Q7 11 7 4z" fill="#c1ebef"/>
    <path d="M11 8h10l-5 5zm-1 18 6-7 6 7z" fill="#ffd23f"/><path d="M5 3h22M5 29h22" stroke-width="3"/>
  </svg>`,
  card: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.7">
    <rect x="2" y="6" width="28" height="21" rx="3" fill="#ffe4a2"/><path d="M3 11h26" stroke="#a57736"/>
    <circle cx="11" cy="16" r="2.6" fill="#e9aa75"/><path d="M6.8 23q0-7 4.2-7t4.2 7z" fill="#62afde"/>
    <path d="M18 16h8m-8 4h5" stroke="#936d43"/>
  </svg>`,
  gamepad: `<svg viewBox="0 0 32 32" aria-hidden="true" ${INK} stroke-width="1.8">
    <path d="M4 11q1-5 6-5l4 2h4l4-2q5 0 6 5l2 10q1 7-4 5l-6-6h-8l-6 6q-5 1-4-5z" fill="#a996e4"/>
    <path d="M6 13q0-3 3-4" stroke="#ede6ff"/><path d="M8 14h7m-3.5-3.5v7" stroke-width="2.4"/>
    <circle cx="23" cy="12" r="1.7" fill="#ffd23f"/><circle cx="26" cy="16" r="1.7" fill="#ff8992"/>
  </svg>`
});
export function menuExtraGlyph(doc, kind) {
  const glyph = doc.createElement('span');
  glyph.className = 'cm-menu-extra-art';
  glyph.setAttribute('aria-hidden', 'true');
  glyph.innerHTML = MENU_EXTRA_ART[kind];
  return glyph;
}

export const MENU_BADGE_GLYPH_IDS = Object.freeze(Object.keys(BADGES));
export const MENU_PREFIX_GLYPH_IDS = Object.freeze(Object.keys(PREFIXES));

/** Where an entry's glyph sits: "badge" (card corner), "prefix" (before the label) or null. */
export function menuEntryGlyphPlacement(entryId) {
  return Object.hasOwn(DESTINATIONS, entryId) ? "destination" : Object.hasOwn(BADGES, entryId) ? "badge" : Object.hasOwn(PREFIXES, entryId) ? "prefix" : null;
}

/** The drawn icon for a menu entry, or null. */
export function menuEntryGlyph(doc, entryId) {
  const markup = DESTINATIONS[entryId] ?? BADGES[entryId] ?? PREFIXES[entryId];
  if (!markup || !doc?.createElement) return null;
  const holder = doc.createElement("span");
  holder.className = "cm-toolbar__entry-glyph";
  holder.setAttribute("data-placement", menuEntryGlyphPlacement(entryId));
  holder.setAttribute("data-glyph", entryId);
  holder.setAttribute("aria-hidden", "true");
  holder.innerHTML = markup;
  return holder;
}
