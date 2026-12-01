// Geometric SVG emblems for the three-axis taxonomy: 10 elements, 3 factions, 8 races.
// Drawn paths only (no font glyphs or emoji), so every platform shows the same mark.
import {taxonomyText} from '../text/taxonomyText.js';

// The SVG namespace comes from the parser, so this module carries no URL literal.
let svgNamespace;
export function svgElement(tag) {
  if (svgNamespace === undefined) { const probe = document.createElement('div'); probe.innerHTML = '<svg></svg>'; svgNamespace = probe.firstChild?.namespaceURI ?? null; }
  return svgNamespace ? document.createElementNS(svgNamespace, tag) : document.createElement(tag);
}
// viewBox 0 0 24 24; [fill paths, stroke paths].
const GLYPHS = Object.freeze({
  'element.METAL': [['M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z'], ['M8 16l8-8', 'M12 2.5v4M12 17.5v4']],
  'element.WOOD': [['M12 13C12 8 9 4.5 4 4.5 4 9.5 7 13 12 13z', 'M12 15c0-4.5 3.2-7.5 8-7.5 0 4.5-3.2 7.5-8 7.5z'], ['M12 21.5V11']],
  'element.EARTH': [['M2.5 20l6.2-10.5 4 5.2 3-4.2L21.5 20z'], ['M8.7 9.5l1.6 2.6M15.7 10.5l1.2 1.8']],
  'element.WATER': [['M12 2.5C8 7.5 6 10.6 6 14a6 6 0 0012 0c0-3.4-2-6.5-6-11.5z'], ['M9.2 14.6a3 3 0 004.8 1.9']],
  'element.FIRE': [['M12 2c1 4.2 6 6.4 6 12.2a6 6 0 01-12 0c0-3.2 1.8-5.3 3.2-7.2.1 2 1 3.2 2.2 3.4.2-3.4-.2-5.6.6-8.4z'], ['M12 20.5a2.6 2.6 0 01-2.6-2.6c0-1.7 1.4-2.6 2.6-4.3 1.2 1.7 2.6 2.6 2.6 4.3a2.6 2.6 0 01-2.6 2.6z']],
  'element.SUN': [['M12 7.2a4.8 4.8 0 110 9.6 4.8 4.8 0 010-9.6z'], ['M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1']],
  'element.ICE': [[], ['M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7', 'M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2M3.6 10.2l2.9-.6-.8-2.9M20.4 13.8l-2.9.6.8 2.9M3.6 13.8l2.9.6-.8 2.9M20.4 10.2l-2.9-.6.8-2.9']],
  'element.WIND': [[], ['M3 8.5h11a3 3 0 10-3-3', 'M3 12.5h15.5a3 3 0 11-3 3', 'M3 16.5h7']],
  'element.THUNDER': [['M13.5 1.8L4.5 13.8h6.8l-1.3 8.4 9.5-12.6h-7z'], []],
  'element.MOON': [['M12 2.5a7 7 0 008.8 9.6A9.5 9.5 0 1112 2.5z'], ['M18.5 3.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z']],
  'race.DRAGON': [['M3 19l3.5-9 3 3.2L12 4l2.5 9.2 3-3.2L21 19z'], ['M9.5 16.5h5']],
  'race.BEAST': [['M12 12.5c3 0 5.5 2.6 5.5 5 0 2-1.8 3-3 3-1 0-1.6-.6-2.5-.6s-1.5.6-2.5.6c-1.2 0-3-1-3-3 0-2.4 2.5-5 5.5-5z', 'M6.2 7.3a2 2.4 0 110 4.8 2 2.4 0 010-4.8z', 'M17.8 7.3a2 2.4 0 110 4.8 2 2.4 0 010-4.8z', 'M9.8 3.2a2 2.4 0 110 4.8 2 2.4 0 010-4.8z', 'M14.2 3.2a2 2.4 0 110 4.8 2 2.4 0 010-4.8z'], []],
  'race.AVIAN': [['M2.5 13.5C7 6 13 4 21.5 4.5c-2 2.4-4.4 3.6-7 4 2 .4 3.6 1.4 4.6 3-2.4.8-5 .8-7.6 0 1 1.8 1.2 3.6.6 5.6-3.5-.8-6.6-2.4-9.6-3.6z'], []],
  'race.SYLVAN': [['M4 20C4 10 10 4 20.5 3.5 20 14 14 20 4 20z'], ['M4.5 19.5L15 9', 'M9 15l-.5-3.5M12 12l3.2.2']],
  'race.AQUATIC': [['M3 14c2.6-5.2 7.2-8 13-8l5 3-3.6 2 3.6 2-5 3c-5.8 0-10.4-.8-13-2z'], ['M14.5 9.6v.1']],
  'race.MECHANOID': [['M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z'], ['M12 8.2a3.8 3.8 0 110 7.6 3.8 3.8 0 010-7.6zM12 2.5v5.7M12 15.8v5.7']],
  'race.ASTRAL': [['M12 1.8l2.6 7.6 7.6 2.6-7.6 2.6L12 22.2l-2.6-7.6L1.8 12l7.6-2.6z'], []],
  'race.NETHER': [['M2 12c3-5 6.4-7.4 10-7.4S19 7 22 12c-3 5-6.4 7.4-10 7.4S5 17 2 12z'], ['M12 7.6c1 1.4 1.4 2.8 1.4 4.4s-.4 3-1.4 4.4c-1-1.4-1.4-2.8-1.4-4.4s.4-3 1.4-4.4z']],
  'mark.CHART': [['M12 2a10 10 0 110 20 10 10 0 010-20z'], ['M9.2 9.2a2.9 2.9 0 115.4 1.4c-.8 1-2.6 1.6-2.6 3.3', 'M12 17.2v.3']]
});
// Owner palette (2026-10-29) for elements; faction and race tones keep the same weight.
// Factions (Owner 2026-12-01): 心輝 red, 黑鐵 metal silver, 裂隙 imperial purple (tokens.css --ax-red / --ax-purple).
export const TAXONOMY_COLORS = Object.freeze({
  'element.METAL': '#e2e8f0', 'element.WOOD': '#22c55e', 'element.EARTH': '#d97706', 'element.WATER': '#0ea5e9', 'element.FIRE': '#ef4444',
  'element.SUN': '#f59e0b', 'element.ICE': '#38bdf8', 'element.WIND': '#2dd4bf', 'element.THUNDER': '#eab308', 'element.MOON': '#a855f7',
  'faction.LUMEN': '#ff4d5e', 'faction.IRON': '#d5dce6', 'faction.RIFT': '#a259ff', 'faction.NONE': '#cbd5e1',
  'race.DRAGON': '#f97316', 'race.BEAST': '#ca8a04', 'race.AVIAN': '#7dd3fc', 'race.SYLVAN': '#84cc16', 'race.AQUATIC': '#0284c7',
  'race.MECHANOID': '#94a3b8', 'race.ASTRAL': '#fde047', 'race.NETHER': '#8b5cf6', 'race.NONE': '#cbd5e1', 'mark.CHART': '#fbbf24'
});

/** An inline SVG emblem for `axis.KEY` (e.g. 'element.FIRE'); unknown keys draw nothing. */
export function taxonomyGlyph(id, size = 18) {
  const svg = svgElement('svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('cm-tax-glyph');
  if (FACTION_CRESTS[id]) { drawFactionCrest(svg, FACTION_CRESTS[id]); return svg; }
  const [fills, strokes] = GLYPHS[id] ?? [[], []];
  for (const d of fills) { const p = svgElement('path'); p.setAttribute('d', d); p.setAttribute('class', 'cm-tax-glyph__fill'); svg.append(p); }
  for (const d of strokes) { const p = svgElement('path'); p.setAttribute('d', d); p.setAttribute('class', 'cm-tax-glyph__line'); svg.append(p); }
  return svg;
}

// Owner 2026-12-01 picked three concepts (Codex image tool, request folder codex-art-requests/2026-12-01-faction-logos):
// 心輝 from direction A, 黑鐵 from C, 裂隙 from B -- traced to vector (vtracer) on a 480-unit box.
const FACTION_CRESTS = Object.freeze({
  // 心輝議會: two council seats raised round a central column of light.
  'faction.LUMEN': Object.freeze({ color: '#ff4d5e', d: 'M163,67l2,1l0,77l-10,8l-14,11l-12,10l-3,3l0,38l4,4l14,11l12,10l11,9l13,11l9,7l13,11l2,3l0,187l-1,1L98,469L97,314L48,265l0-118l16-12l13-9l23-16l32-22l22-15ZM316,68l4,1l15,10l19,13l16,11l10,7l13,9l20,14l18,13l1,2l0,117l-49,49l-1,155l-105,0l-1-2l0-187l12-11l13-10l14-12l14-11l17-14l8-6l0-40l-16-13l-11-9l-10-8l-1-1ZM215,11l51,0l8,7l17,17l7,9l0,110l-33,33l-8,7l-15,15l-4-1l-8-7l-29-29l-8-7l-10-10l0-112l16-17l12-13Z' }),
  // 黑鐵駭客: an I-beam girder (the "I" of Iron) cut through on a slant -- the crew breaking in.
  'faction.IRON': Object.freeze({ color: '#d5dce6', scale: 0.92, d: 'M110,13l320,0l-6,9L372,94l-12,17l-2,2l-49,1l0,74l-9,6l-10,6l-11,6l-26,15l-21,12l-17,10l-24,14l-22,13l-1,0l0-157L48,113l0-37l4-16l8-15l7-9l7-7L90,19l14-5ZM307,224l2,2l0,140l123,1l-6,10l-2,0l-2,5l-39,54l-8,11l-13,18l-1,2L48,467l0-37l4-15l7-14l7-9l10-10l14-8l12-5l11-2l55,0l0-63l23-13l13-8l11-6l28-16l25-15l11-6l23-13Z' }),
  // 混沌裂隙: a swirling vortex torn by a zigzag crack.
  'faction.RIFT': Object.freeze({ color: '#a259ff', scale: 0.92, d: 'M345.22,10.7c2.33-.01,4.66-.02,6.99-.04c36.03-.26,36.03-.26,49.19,11.64c8.02,8.53,9.17,17.83,8.9,29.04C409.64,64.85,403.22,80.86,394,91c-2.25,1.77-2.25,1.77-4.56,3.25c-.38,.25-.38,.25-2.32,1.52c-7.95,4.62-17.51,1.75-25.93-.08c-8-1.67-15.98-3.24-24.06-4.44c-.77-.12-1.53-.23-2.32-.35c-2.27-.33-4.54-.62-6.81-.9c-.76-.1-1.51-.19-2.29-.29c-8.77-.96-17.58-.93-26.39-.95c-2.72-.01-5.44-.04-8.17-.07C253.54,88.46,216.22,99.93,185,121c-.65,.44-1.3,.87-1.97,1.32c-32.19,21.73-54.98,47.78-63.67,86.54c-2.2,19.25-1.36,38.43,10.42,54.49c10.83,12.91,23.99,19.25,40.72,20.9c2.21,.06,4.3-.04,6.5-.25c.8-.07,1.6-.14,2.43-.21c5.65-.76,10.66-2.51,15.85-4.82c.69-.31,1.38-.61,2.1-.93c8.2-3.67,16.16-7.82,24.12-11.98c1.48-.77,2.96-1.53,4.43-2.3c.73-.38,1.46-.76,2.21-1.15c2.18-1.13,4.36-2.25,6.54-3.37c2.93-1.51,5.83-3.05,8.73-4.62c1.42-.75,2.83-1.5,4.25-2.25c.63-.35,1.27-.71,1.93-1.07c4.52-2.36,7.49-2.55,12.41-1.3c6.64,4.79,9.93,12.8,11.53,20.59c1.98,15.3-2.53,29.87-11.67,42.11c-6.74,8.35-14.35,13.47-23.86,18.3c-1.11,.57-2.22,1.15-3.37,1.74c-17.38,8.27-37,12.74-55.63,17.26c1.5-4.87,3.47-9.36,5.66-13.95c.35-.74,.7-1.49,1.06-2.25c1.11-2.35,2.23-4.7,3.34-7.05c.76-1.59,1.51-3.19,2.26-4.78c5.32-11.26,5.32-11.26,6.68-13.97c-2.79,.55-5.58,1.12-8.37,1.69c-.76,.15-1.52,.3-2.29,.45c-6.49,1.33-12.84,3.07-19.22,4.87c-8.35,2.35-16.73,4.55-25.12,6.74c-3.32,.87-6.63,1.74-9.95,2.61c-.83,.22-1.66,.44-2.52,.66c-5.75,1.51-11.49,3.03-17.24,4.56c-.77,.2-1.54,.41-2.34,.62c-6.01,1.6-6.01,1.6-8.91,2.37c-3.25,.87-6.49,1.73-9.75,2.56c-2.01,.53-4.01,1.1-5.99,1.72c-4.18,1.23-5.88,1.37-9.81-.67c-1.08-.88-2.14-1.8-3.18-2.74c-.53-.45-1.06-.89-1.6-1.35c-1.06-.89-2.11-1.8-3.14-2.72c-1.62-1.41-3.28-2.75-4.96-4.08c-.43-.38-.43-.38-2.61-2.29c0-.66,0-1.32,0-2c-.66,0-1.32,0-2,0c-2.78-2.98-5.25-6.21-7.76-9.42c-1.17-1.49-2.36-2.97-3.55-4.45c-17.94-22.92-27.86-52.72-24.36-81.87C29.08,183.78,48.08,146.04,76,115c.23-.26,.23-.26,1.4-1.58C89.36,99.91,102.5,87.75,117,77c.65-.48,1.29-.96,1.96-1.46C129.84,67.49,141.17,60.56,153,54c.66-.37,1.31-.74,1.99-1.12C165.31,47.05,176,42.38,187,38c.35-.14,.35-.14,2.1-.84C206.64,30.24,224.57,24.97,243,21c1-.22,2-.43,3.03-.65c15.5-3.29,30.97-5.57,46.74-7.04c2.96-.28,5.92-.61,8.88-.93c14.5-1.49,29.02-1.61,43.57-1.68ZM456,224c11.16,36.93-8.46,86.55-25.29,118.62c-4.86,8.99-10.5,17.27-16.71,25.38c-.78,1.02-1.55,2.04-2.36,3.09c-3.31,4.24-6.72,8.21-10.64,11.91c-.36,.38-.36,.38-2.19,2.31C397,387,397,387,395,387c-.33,.99-.66,1.98-1,3c-2.11,1.84-4.21,3.56-6.44,5.25c-.64,.49-1.28,.98-1.94,1.49c-1.87,1.43-3.74,2.85-5.62,4.26c-.83,.64-1.66,1.27-2.52,1.93C344.44,427.17,302.35,438.79,263,448c-1.15,.27-2.3,.54-3.48,.82c-13.98,3.24-28.06,5.9-42.21,8.31c-.67,.11-1.34,.23-2.04,.35c-26.03,4.47-52.36,7.03-78.68,8.96c-2.82,.2-5.63,.42-8.44,.64c-15.39,1.23-30.72,2.13-46.16,2.19c-1.27,.01-2.55,.02-3.86,.03c-16.06-.07-30.56-4.94-42.5-16.11C25.63,442.42,22.02,430.49,22,416c1.34-17.59,9.82-37.2,23.11-48.95c6.62-4.83,15.01-6.17,22.83-8.11c2.4-.62,4.8-1.24,7.2-1.86c1.59-.41,3.19-.82,4.79-1.23c5.98-1.54,11.9-3.24,17.82-5.01c7.6-2.26,15.27-4.27,22.94-6.28c2.96-.77,5.92-1.55,8.88-2.33c.37-.1,.37-.1,2.19-.58c7.34-1.93,14.66-3.93,21.97-5.97C159.79,334,159.79,334,162,334c-1.9,6.1-4.17,11.88-6.87,17.66c-.36,.78-.73,1.57-1.1,2.38c-1.15,2.49-2.31,4.97-3.47,7.46c-1.15,2.49-2.3,4.97-3.45,7.46c-.71,1.54-1.43,3.07-2.14,4.61c-2.38,5.12-4.69,10.27-6.97,15.43c17.6-3.48,34.99-7.64,52.38-12.06c4.81-1.23,9.63-2.45,14.46-3.66c1.15-.29,2.3-.58,3.48-.88c7.26-1.82,14.53-3.52,21.84-5.1c5.97-1.3,11.85-2.83,17.72-4.55c1-.29,2-.59,3.03-.89c31.21-9.4,60.09-24.46,77.2-53.34C335.82,294.14,338.7,279.04,341,263c12.53-4.69,25.13-9.15,37.81-13.42c13-4.39,25.99-8.8,38.88-13.52c8.36-3.05,16.77-5.9,25.25-8.62c1.08-.35,2.16-.7,3.27-1.05C453.74,224,453.74,224,456,224ZM395.7,156.24c2.49,2.2,4.9,4.46,7.3,6.76c.46,.44,.46,.44,2.81,2.66c8.08,7.74,13.98,16.09,19.57,25.72c.34,.59,.69,1.19,1.04,1.8c1.66,2.92,2.86,5.55,3.58,8.82c-7.71,3.58-15.49,6.89-23.37,10.06c-2.41,.98-4.82,1.95-7.23,2.93c-.62,.25-1.23,.5-1.86,.76c-6.45,2.61-12.87,5.27-19.29,7.94c-11.23,4.65-22.47,9.29-33.71,13.9c-1.77,.73-3.54,1.46-5.3,2.18c-2.48,1.02-4.96,2.04-7.44,3.05c-.37,.16-.37,.16-2.25,.93c-2.83,1.16-5.65,2.28-8.55,3.25c-.35-.97-.7-1.93-1.07-2.93c-2.77-7.38-5.65-13.81-10.51-20.12C308,222,308,222,307,219c-.66,0-1.32,0-2,0c-.52-.54-1.03-1.07-1.56-1.62c-11.56-11.26-26.92-14.68-42.61-14.69c-16.48,.29-32.76,6.38-44.65,17.94c-7.89,8.58-12.4,18.06-15.2,29.36c-.17,.67-.33,1.33-.5,2.02c-.46,1.89-.88,3.78-1.29,5.68c-1.4,3.89-2.97,5.74-6.19,8.31c-3.99,1.32-7.68,.52-11.52-1c-11.04-5.97-17.47-16.39-21.17-28.06c-4.8-17.18-2.43-35.15,5.69-50.94c18.11-31.58,52.86-51.34,87-61c48.83-13.14,103.88-1.05,142.7,31.24Z' })
});
// Flat single-colour marks, no frame and no outline (Owner 2026-12-01 「不要有外框」): a logo reads as one solid
// shape. On a coloured or light capsule CSS prints the same mark in ink.
function drawFactionCrest(svg, logo) {
  svg.classList.add('cm-tax-glyph--crest');
  const mark = svgElement('path');
  mark.setAttribute('d', logo.d);
  mark.setAttribute('class', 'cm-crest__mark');
  mark.setAttribute('fill', logo.color);
  // A thin ink outline (the game's line colour) keeps a bare symbol readable on cream cards and the arena floor.
  mark.setAttribute('stroke', '#14141f'); mark.setAttribute('stroke-linejoin', 'round'); mark.setAttribute('paint-order', 'stroke');
  // 480-unit trace into the 24-unit box; a logo drawn heavier than the others is set a little smaller, centred.
  const k = logo.scale ?? 1;
  mark.setAttribute('transform', `translate(${12 * (1 - k)} ${12 * (1 - k)}) scale(${0.05 * k})`);
  mark.setAttribute('stroke-width', String(Math.round(22 / k)));
  svg.append(mark);
}

/** Left-emblem, right-label capsule for one taxonomy value. */
export function taxonomyBadge(axis, key, {locale} = {}) {
  const id = `${axis}.${key ?? 'NONE'}`;
  const badge = document.createElement('span');
  badge.className = 'cm-tax-badge';
  badge.dataset.axis = axis;
  badge.dataset.key = key ?? 'NONE';
  badge.style.setProperty('--tax-color', TAXONOMY_COLORS[id] ?? '#cbd5e1');
  const label = document.createElement('span');
  label.className = 'cm-tax-badge__label';
  label.textContent = taxonomyText(id, {}, locale);
  // Owner 2026-12-01 (「只要用符號來代替…心輝」): a faction shows its logo alone; the name stays for hover and
  // screen readers.
  if (FACTION_CRESTS[id]) { badge.classList.add('cm-tax-badge--mark'); label.classList.add('cm-tax-sr'); badge.title = label.textContent; }
  badge.append(taxonomyGlyph(id), label);
  return badge;
}

/** Faction · race · element badges for a taxonomy entry, in that order. */
export function taxonomyBadgeRow(taxonomy, options = {}) {
  const row = document.createElement('span');
  row.className = 'cm-tax-row';
  if (!taxonomy) return row;
  row.append(taxonomyBadge('faction', taxonomy.faction, options), taxonomyBadge('race', taxonomy.race, options), taxonomyBadge('element', taxonomy.element, options));
  return row;
}

/** Lit faction resonances as chips (LUMEN / IRON / RIFT / TRI); empty keys draw the hint line. */
export function resonanceStrip(keys, {locale, hint = true} = {}) {
  const strip = document.createElement('div');
  strip.className = 'cm-resonance-strip';
  strip.dataset.resonance = keys.join(' ');
  const title = document.createElement('span');
  title.className = 'cm-resonance-strip__title';
  title.textContent = taxonomyText('resonance.title', {}, locale);
  strip.append(title);
  for (const key of keys) {
    const chip = document.createElement('span');
    chip.className = 'cm-resonance-chip';
    chip.dataset.resonance = key;
    chip.title = taxonomyText(`resonance.${key}.desc`, {}, locale);
    for (const faction of key === 'TRI' ? ['LUMEN', 'IRON', 'RIFT'] : [key]) {
      const glyph = taxonomyGlyph(`faction.${faction}`, 16);
      glyph.style.setProperty('--tax-color', TAXONOMY_COLORS[`faction.${faction}`]);
      chip.append(glyph);
    }
    const label = document.createElement('span');
    label.textContent = taxonomyText(`resonance.${key}`, {}, locale);
    // Owner 2026-12-01 (「只要用符號來代替…心輝守護」): the resonance shows the faction logos alone; its name and
    // effect stay in the hover title and for screen readers.
    chip.classList.add('cm-resonance-chip--mark'); label.className = 'cm-tax-sr';
    chip.title = `${label.textContent} · ${chip.title}`;
    chip.append(label);
    strip.append(chip);
  }
  if (!keys.length && hint) {
    const none = document.createElement('span');
    none.className = 'cm-resonance-strip__hint';
    none.textContent = taxonomyText('resonance.none', {}, locale);
    strip.append(none);
  }
  return strip;
}
