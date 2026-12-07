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
  if (TAXONOMY_MARKS[id]) { drawFactionCrest(svg, { color: TAXONOMY_COLORS[id] ?? '#cbd5e1', d: TAXONOMY_MARKS[id], scale: TAXONOMY_MARK_SCALE }); return svg; }
  const [fills, strokes] = GLYPHS[id] ?? [[], []];
  for (const d of fills) { const p = svgElement('path'); p.setAttribute('d', d); p.setAttribute('class', 'cm-tax-glyph__fill'); svg.append(p); }
  for (const d of strokes) { const p = svgElement('path'); p.setAttribute('d', d); p.setAttribute('class', 'cm-tax-glyph__line'); svg.append(p); }
  return svg;
}

// Faction emblems (Owner 2026-12-01 picked round 8, option 1 each: 「照你推薦的心輝 1＋黑鐵 1＋裂隙 1」 -- anime /
// hero organisation emblems: two-tone faceted points that read as forged metal, a small gold / light accent). Drawn
// by Codex (codex-art-requests/2026-12-01-faction-logos/out/round8) and traced (vtracer) per colour on a 480-unit box
// with a quarter margin: `d` is the silhouette (base colour + ink outline), `layers` the facets drawn over it.
const FACTION_CRESTS = Object.freeze({
  // 心輝議會: an eight-pointed star, long upright points, a gold core.
  'faction.LUMEN': Object.freeze({ color: '#ff4d5e', scale: 1.6, d: 'M239,81l2,1l8,43l13,61l3,9l7-8l38-14l1,2l-17,36l-2,4l8,3l36,10l42,11l3,2l-64,16l-24,7l-2,0l9,17l10,22l1,4l-26-10l-15-6l-4-5l-2-1l-1,6l-10,46l-11,54l-1,7l-2,1l-18-90l-5-22l-2,0l-6,5l-28,11l-11,4l2-6l15-32l3-5l-5-1l-42-11L99,241l2-2l43-11l44-12l-2-5l-14-29l-3-9l28,10l12,5l6,7l2-7l14-68Z',
    layers: Object.freeze([
      { fill: '#b81e35', d: 'M255,240l97,0l25,1l-4,2l-60,15l-19,5l-31-15l-5-2l-4,1l-7,7l2,6l14,29l-4,20l-12,57l-6,32l-2,1l1-38l1-107ZM240,82l1,0l8,43l13,61l1,5l-11,23l-5,10l1,4l7,7l0,2l-4-1l-10-10l-1-84ZM126,240l99,0l12,12l-1,2l-4-2l-6-6l-6,1l-31,15l-5,1l-42-11l-39-10l0-1ZM170,176l4,2l17,16l26,24l3,3l-10-2l-23-6l-15-31ZM308,176l2,1l-16,34l-1,2l-30,8l-2-1l9-9l8-7l16-15ZM218,261l2,0l-3,11l-6,17l-3,3l-28,11l-9,3l14-14l8-7l8-8l8-7l6-6l2,0ZM260,260l7,6l12,11l8,8l8,7l13,12l-2,1l-36-14l-3-9l-7-20Z' },
      { fill: '#ff8a95', d: 'M239,82l1,0l1,144l-5,2l-12-23l-6-13l0-7l13-63ZM237,252l3,2l0,143l-1,0l-17-85l-4-18l0-6l16-33ZM182,218l6,0l38,19l0,3l-62,0l-64,1l3-2l61-16ZM291,217l7,1l48,13l34,9l-4,1l-59-1l-63,0l0-3l17-9l19-9ZM215,260l4,1l-11,11l-8,7l-8,8l-8,7l-13,12l-2-1l8-16l10-21ZM170,174l10,3l29,11l3,5l3,10l5,14l-1,3l-12-11l-13-12l-15-14l-9-8ZM308,174l2,1l-16,15l-13,12l-16,15l-4,2l1-6l9-25ZM261,259l31,8l10,19l8,17l-1,2l-12-11l-8-7l-17-16l-11-10Z' },
      { fill: '#f5c542', d: 'M239,226l4,2l12,12l-6,7l-8,8l-7-6l-8-8l2-4Z' }
    ]) }),
  // 黑鐵駭客: a forged I-beam with blade fins, a cyan cursor slot.
  'faction.IRON': Object.freeze({ color: '#aeb8c6', scale: 1.38, d: 'M157,80l166,0l14,15l10,10l-6,7l-20,20l-18,2l-23,23l-1,37l40-16l14-12l14-11l14-12l14-11l13-11l5-3l-3,9l-17,38l-14,32l-6,14l-29,13l-23,9l-10,2l-5,0l1,22l36,10l24,8l8,14l24,47l14,28l-1,2l-9-8l-13-10l-14-11l-13-10l-14-10l-5-4l-23-11l-21-10l0,31l23,23l18,1l8,7l7,8l12,12l-6,7l-19,19l-165,0l-25-25l2-4l24-24l17-1l24-24l0-30l-34,16l-13,7l-18,13l-28,22L91,363l-4,2l2-6l19-39l22-44l10-4l33-10l20-5l2,0l-1-21l-18-4l-32-13l-16-7l-3-5l-17-38L95,139l-9-21l4,2l11,9l16,13l44,36l40,16l0-37l-4-2l-17-17l0-2l-3-1l0-2l-17,0l-27-27l2-4Z',
    layers: Object.freeze([
      { fill: '#5e6878', d: 'M326,86l4,2l17,17l-6,7l-20,20l-18,2l-23,23l0,126l30,7l19,4l9,1l10,12l13,17l28,36l-1,2l-17-13l-16-13l-19-14l-12-9l-23-11l-21-10l-1,31l0,47l-7-6l-17-17l-1-87l0-14l11-1l1-11l-12,0l0-93l36-36l18-1ZM89,123l4,4l28,38l24,32l0,2l16,0l31,31l3,4l-1,2l-18-4l-32-13l-16-7l-3-5l-17-38L95,139l-6-14ZM389,124l1,3l-17,38l-14,32l-6,14l-29,13l-23,9l-10,2l-5,0l0,22l-1,0l0-24l27-27l6-7l16-1l14-18l28-38ZM200,283l1,0l0,8l-16,8l-31,15l-13,10l-14,10l-16,13L97,358l-6,5l-2-1l14-18l12-16l14-18l11-14l1-1l14-2l41-9ZM329,356l7,6l12,12l-6,7l-19,19l-37,0l6-7Z' },
      { fill: '#e6ecf3', d: 'M201,125l5,2l14,13l3,2l0,91l-8-1l0,3l-2,0l0,10l10,1l0,98l-31,31l-57,1l0-3l8-9l6-5l7-8l4-3l15,0l26-26l2,0l-1-31l-1-8l0-85l-13,1l-42,0l-16-21l-28-38l-9-12l2-2l3,1l4,4l15,12l6,5l5,4l6,5l5,4l6,5l5,4l6,5l3,3l8,3l0,2l3-1l8,4l7,2l8,4l7,2l2,0l1-36l-2,0ZM158,80l164,0l4,4l-2,4l-17,17l-173,0l23-23ZM387,124l0,3l-10,14l-9,12l-13,18l-16,21l-5,7l-38,0l-17-1l1-3l3,0l1-2l6-2l10-5l7-2l14-6l3-3l5-4l12-10l5-4l5-5l3-1l4-4l6-5l10-8l6-5l5-4ZM187,259l4,2l-10,9l-11,9l-13,12l-4,3l-13,2l-10,13l-14,18l-12,16L94,356l-2-2l9-17l2-1l0-5l9-17l8-17l9-17l1-3l3,0l1-2l2,1l1-2l2,1l1-2l3-1l2,1l1-2l2,1l0-2l8-2l2,1l0-2l5-1l2,1l0-2l5-1l2,1l0-2l4,1l0-2l9-2l2,1ZM290,259l2,0l0,2l4-1l4,1l0,2l4-1l3,1l0,2l4-1l3,1l0,2l3-1l4,1l0,2l3-1l0,2l4-1l6,2l0,2l3-1l0,2l3-1l8,4l2,4l0,4l2,0l9,17l8,17l2,6l2,1l9,17l5,11l-2,2l-8-11l-12-15l-12-16l-13-16l-1-2l-12-2l-11-9l-11-10l-16-14Z' },
      { fill: '#bff3ff', d: 'M216,235l49,0l0,10l-49,0Z' }
    ]) }),
  // 混沌裂隙: four blade arms whirling round a crack of light.
  'faction.RIFT': Object.freeze({ color: '#a259ff', scale: 1.38, d: 'M387,82l2,1L366,98l-32,21l-21,13l-23,14l-3,2l-2,5l-11,15l-3,4l46,0l18,18l8,7l11,11l7,8l4,4l7,43l11,48l14,55l3,10l-1,3l-10-14l-56-76l-5-3l-20-11l2-1l2-5l-3-1l-4,4l-6-2l-1,47l-8,8l-2,4l-11,15l-4,0l-1-2l-3,1l3,7l-7,9l-4-2l4-6l-4-1l-3,4l-2,5l1,4l3,1l-2,4l-2,3l-5,1l-39,5l-7,0l-4-1l0-2l-5-1l-2,1l-3-1l0,2l-2,2l6,1l0,1l-21,3l-7,0l1-2l-7,2l-5,0l3,2l-11,2l-7,0l-2,1l-10,2l-37,9l-2-1l18-12l20-13l22-14l19-12l24-15l10-18l6-12l-17,2l-7,0l0,1l-16,2l-8,0l-5-6l1-4l-2-2l0-7l3,0l4,4l0,2l6,0l-2-3l-5-1l2-3l-7-4l-1,4l-2,0l1-6l-5-4l-1-2l-6-1l-2-4l-7-1l-3-1l0-3l-3-1l0-2l-2-1l-1,2l-6-7l-2-1l-8-35L95,164L80,104l1-2l14,18l12,16l14,18l26,36l4,5l15,8l-1,4l3-2l4,1l5,2l0-44l18-18l8-7l11-11l8-7l5-3l69-14l53-12ZM273,205l2,1l0,5l24,12l1,2l-2,0l1,3l5,4l1,5l-3,3l-3,0l-1,3l-1-5l-4,1l-1,4l2,0l-1,3l-2,1l2,4l-3,0l-2-3l-30,7l9,12l0,4l-13,18l-10,14l-5,1l-6-9l-8-13l-3-6l-12-6l2-5l6-11l12-3l3,1l-4,6l19-12l3-2l-1-6l-2-5l0-3l18-10ZM222,182l4,5l2,2l8,0l10,5l2,4l14,7l-1,5l-3,7l-20,13l3,10l0,3l-27,5l-11,16l-4,1l-17-8l1-6l5-14l2-3l8-4l23-5l-12-15l2-6Z',
    layers: Object.freeze([
      { fill: '#5b1fa8', d: 'M155,280l5,2l2,1l0,2l5,0l2,3l6,0l0,3l-3,5l-2,0l-2,3l-2,0l0,2l4,2l1-4l3-1l6-7l5-1l6,1l3,1l10,1l1,1l13,1l7,1l-1-5l-1,0l0-9l2-2l2,6l4,4l8,12l0,2l2,1l-5,1l-3,3l-3,0l-4,4l-3,0l-4,4l-5,1l-2,2l-5,2l-3,3l-2,0l-4,4l-3,1l2-6l12-23l-17,2l-7,0l0,1l-16,2l-8,0l-5-6l1-4l-2,0l-1,2l-7-9l-1-4l2,0l0-3l4,2l2-1ZM305,234l3,4l9,18l2,2l4,12l2,1l4,8l2,5l0,3l-16-8l-7-4l2-1l2-5l-3-1l-4,4l-6-2l-1-10l-7-1l-4-1l-8-1l-4-1l3,0l-1-1l-8,1l-1-2l-4,1l-2-2l27-6l1,4l2-1l0-2l-2-1l3-3l-2-1l2-7l1,2l3-1l1,5l1-2l3,0l1-3ZM153,197l6,2l7,4l-1,4l3-2l4,1l5,2l1,10l1,2l4-1l6,1l2,1l10,1l3,1l4,1l6,1l5,0l-3,2l-18,4l-5,2l0-2l-2,0l-3,9l-5,13l-3-2l1-2l-2-1l-3-6l-1-5l-2-5l-3-3l-2-6l-2-4l4,0l-6-2l1-4l2,0l-2-2l-3,2l-1-3l0-4l-2,2l-3-3l-1-3l-2-2ZM285,147l2,1l-2,5l-11,15l-3,4l3,2l-22,1l-3,3l-4,3l2,10l-1,4l-10-5l-9,0l-4-6l1-4l4-3l3-1l10-5l3-1l4-2l2,0l3-3l9-4l8-4l3-3l2,0l3-3ZM253,356l3,0l0,6l4,2l-2,4l-2,3l-5,1l-39,5l-7,0l-4-1l0-2l-5-1l-2,1l-3-1l0,2l-2,2l6,1l0,1l-21,3l-7,0l2-2l-1-2l4-2l9-2l2-1l6-1l4-2l6,0l4-2l9-1l12-3l3-1l8-1l2-1l8-1l3-1l4,1Z' },
      { fill: '#c99bff', d: 'M381,84l4,1l-39,17l-40,16l-27,10l-34,12l-28,10l-2,0l-3,9l-17,36l-11,23l-3,1l-2-1l-1-29l0-26l17-16l8-8l8-7l11-11l3-2l69-14l57-13ZM287,173l31,0l46,46l8,46l9,40l11,44l7,25l-1,3l-15-34l-20-49l-30-75l-12-6l-32-14l-1-2l11-15l1-2l-9-1l-18-4l0-1ZM292,260l5,0l1,30l0,27l-10,9l-11,9l-15,14l-11,9l-24,5l-36,8l-37,10l-36,10l-23,6l-3-1l30-13l41-17l44-17l43-16l8-3l17-36ZM81,104l2,1l11,23l16,35l17,40l12,30l8,21l0,2l9,3l28,11l8,4l-6,8l-3,3l-14,2l-17-11l-19-12l-17-11l-12-54L87,129l-6-23Z' },
      { fill: '#ffffff', d: 'M286,190l2,1l-15,14l-6,14l-9,6l-10,5l1,5l2,5l-1,5l-17,11l-2,0l3-6l-15,4l-8,13l-3,5l-13,8l-18,14l-5,4l-2-1l7-7l4-5l5-5l10-9l5-5l8-11l5-7l9-2l19-3l-4-10l1-4l18-12l2,0l1-5l5-12l15-8Z' }
    ]) })
});
// Race and element icons (Owner 2026-12-01: 「種族的icon…也重新設計」「屬性要不要也一起重做保持一樣的畫風」): bold
// faceted silhouettes in the faction marks' language, drawn by Codex (request folders
// codex-art-requests/2026-12-01-race-icons and -element-icons) and traced to vector (vtracer) on a 480-unit box
// with a quarter margin, hence the larger scale.
const TAXONOMY_MARK_SCALE = 1.38;
const TAXONOMY_MARKS = Object.freeze({
  'race.DRAGON': 'M81,113l7,1l17,8l17,9l24,12l88,1l11,11l7,8l9,10l6,6l12,1l-1-12l7,1l29,13l12,6l10,19l6,13l39,1l13,13l6,7l0,24l-11,12l-10,11l-7-1l-20-13l-13,1l-48,7l-7,0l10,17l2,3l64,13l1,3l-13,18l-6,7l-7,0l-57-12l-8-7l-13-13l-6-5l-2,0l-11,14l-6,8l5,9l12,17l7,10l0,3l-125,0l1-5l9-20l12-25l6-10l-35-1l-1-3l9-11l12-13l14-15l1-2l-44-15l-1-1l0-5l19-10l23-10l21-8l4-1l14,4l-4-7l-6-8l-49-18l-27-10l-5-8L81,120l-1-5ZM257,204l20,7l42,16l9,4l-3,9l-4,7l-44,0l-10-19l-10-21Z',
  'race.BEAST': 'M118,90l5,1l12,8l20,14l19,13l9,6l12,21l0,2l16-10l59,0l14,9l6-9l8-13l20-14l19-13l18-13l3-2l5,1l3,9l12,53l0,7l-13,42l1,5l16,15l10,9l8,7l-1,5l-33,10l1,5l7,12l0,2l-24,10l-20,6l5,4l19,13l13,35l-1,4l-9-2l-43-16l-2-1l9,28l-1,2l-7-1l-19-7l-3,1l-14,24l-5,7l-29,11l-6,0l-28-11l-4-4l-9-16l-7-11l0-2l-25,9l-4,0l1-8l7-21l-9,3l-28,10l-13,5l-5-1l3-10l10-28l1-4l-25,3l-21,1l-1-5l12-16l10-14l12-17l-24-7l-9-3l-1-3l6-7l8-7l8-8l8-7l5-5l-1-8l-12-38l1-11l13-57ZM206,294l68,0l3,6l-2,5l-12,15l-7,9l-32,0l-11-14l-10-13l2-7ZM152,216l5,1l39,20l16,9l2,4l3,16l0,7l-17-4l-31-8l-3-2l-14-42ZM325,216l3,1l-13,40l-2,3l-48,13l-2,0l1-10l3-16l8-5l35-18ZM347,135l1,0l2,23l2,31l-3,5l-11-7l-14-6l-10-4l1-4l12-14l14-17ZM132,135l6,5l9,11l13,15l7,9l-1,2l-22,8l-12,9l-3-3l-1-6l3-43Z',
  'race.AVIAN': 'M80,96l8,0l93,31l41,14l23,8l8,16l16,35l11,24l0,2l5,2l12,9l7-6l7-7l-6-11l-12-18l3-1l68,17l5,5l8,10l16,8l4,5l3,9l0,9l-4,10l-5,5l-4-10l-5-4l-31,0l-10,9l-14,27l-9,16l-5,4l-51,27l-14,1l-5,1l-17,32l-6,9l-51,0l-2-1l1-5l14-20l-13,1l-41,6l-6,0l-1-5l9-10l11-14l11-13l18-2l31-3l14-10l18-13l3-2l-18,1l-47,5l-11,0l-14-14l-7-8l-10-11l1-4l1-1l68-7l10,0l-2-4l-8-2l-75-14l-7-2l-14-24l-9-15l0-4l4-1l85,12l14,2l-1-5l-35-16l-36-16l-24-11l-3-5L80,99Z',
  'race.SYLVAN': 'M95,80l78,0l11,8l12,11l9,7l2,6l2,17l7,8l25,25l5-2l13-10l10-7l28-10l37-13l48-17l7-1l3,3l-1,14l-8,64l-6,50l-14,39l-2,5l13,1l15,2l4,4l-2,5l-12,14l-11,13l-9,11l-6,5l-41,19l-3,1l3,9l13,31l0,6l-2,2l-11,0l-30-2l-4-4l-17-26l0-2l-48,1l-13,18l-9,12l-2,1l-29,2l-11,0l-3-3l1-6l14-30l5-12l-19-10l-18-10l-19-47l-1-4l-20,0l-2-2l0-5l14-18l14-19l12-16l11-15l36-14l8-3l3,0l-8-16l-4-7l-25-1l-20-9l-15-8l-6-16L92,88l0-6ZM144,237l5,1l23,12l29,15l13,7l3,23l1,11l-5,1l-35-10l-18-5l-2-2l-14-51ZM331,236l3,1l-15,52l-3,3l-53,15l-4,0l3-22l2-12l23-13l26-14Z',
  'race.AQUATIC': 'M175,116l20,3l46,9l34,8l6,5l9,11l13,15l4,5l35,9l8,7l30,30l7,8l13,13l-1,9l-4,15l-1,1l-35,2l-8,13l-1,2l37,1l1,4l-3,10l-14,13l-8,7l-11,9l-69,5l-8,7l-14,15l-6,7l-16,2l-29,2l-13,0l-4-4l1-5l17-28l8-14l-20-10l-9-10l-9-11l-3,0l-7,8l-12,14l-9,10l-11,4L85,334l-5-3l1-8l9-31l7-8l9-9l7-8l14-14l-1-4l-20-20l-7-8l-8-8l-4-11l-7-24l1-5l2-2l8,1l55,16l4,2l7,8l14,15l7,8l3,0l11-13l7-8l22-12l10-5l-27-1l-10-17l-14-25l-9-16l1-5ZM282,199l10,3l38,15l23,9l-2,5l-10,17l-1,1l-37,0l-7-15l-14-32Z',
  'race.MECHANOID': 'M217,100l47,0l11,11l1,2l0,24l-12,12l-4,0l0,22l58,0l8,7l7,8l23,23l2,3l0,23l24,0l8,7l10,11l0,51l-8,8l-7,8l-2,2l-25,0l0,13l-15,15l-7,8l-16,16l-4,5l-2,1l-148,0l-21-21l-7-8l-15-15l0-14l-25,0L80,304l0-51l18-18l25,0l-1-21l3-5l15-16l22-22l59,0l-1-21l-5-2l-10-10l-1-2l0-22l7-8ZM149,239l188,0l-2,5l-16,25l-10,15l-7,10l-153,0Z',
  'race.ASTRAL': 'M97,93l6,0l38,16l39,16l33,14l17,7l8,9l7,9l0,2l10,1l15,4l16,8l11,8l11,11l0,2l30,5l43,8l6,5l13,19l-1,6l-10,14l-6,8l-29,11l-43,16l-9,12l-12,12l-11,7l-6,4l-14,26l-12,22l-6,10l-2,2l-34,0l-5-5l-6-16l-13-41l-1-5l-5-2l-14-13l-64-1l-9-10l-8-10l0-5l14-22l5-6l38-18l6-2l1-5l7-11l0-3l-11-9l-14-12l-6-5l-13-26L96,137L82,108l1-5ZM177,214l10,3l22,9l8,5l3,5l8,20l2,6l0,9l-3,3l-7,0l-17-5l-17-7l-4-6l-11-31l1-6ZM300,217l4,1l4,5l-1,7l-8,24l-3,6l-4,3l-21,7l-11,1l-4-4l1-9l7-19l5-10l4-3Z',
  'race.NETHER': 'M161,80l14,0l43,2l0,4l-14,19l-3,4l-5-1l-3-3l-8,1l-30,8l-4,10l-4,16l4,2l11,7l11,4l8,0l26-5l13-2l36,0l-9-20l-4-9l0-2l13,2l21,6l28,11l24,11l6,7l12,20l10,16l14,19l13,19l2,2l1,12l-2,40l-7,7l-8,7l-15,14l-4,3l-3,36l-11,13l-8,10l-4,4l-5-2l-10-19l-9-17l-1-1l-8,2l-8,20l-6,16l-13,16l-8,10l-5,1l-4-4l-12-17l-4-5l-7-35l-1-3l-11-2l-14,19l-12,16l-7,9l-5,1l-5-8l-12-24l2-11l6-24l0-5l-21-21l-5-7l0-43l7-8l12-12l7-8l4-5l-13-1l-19-5l-17-6l-4-5L93,150l1-7l18-41l4-3l42-18ZM184,222l10,3l44,17l15,6l-3,13l-6,17l-9,1l-16,0l-25-14l-3-9l-7-29ZM348,221l3,0l-4,19l-5,21l-4,4l-21,13l-25,0l-3-8l-6-20l0-2l21-9l32-13Z',
  'element.METAL': 'M134,176l186,0l14,12l11,9l14,12l9,7l13,23l17,28l2,6l-11,14l-11,13l-3,4l-270,0L94,291L83,277l-3-3l1-6l28-49l15-26Z',
  'element.WOOD': 'M80,125l31,0l30,12l42,17l7,3l16,31l10,19l15,29l8,15l0,2l2,0l2-6l18-35l10-19l18-34l3-3l32-13l42-17l2-1l32,0l0,66l-14,26l-15,28l-9,6l-23,14l-13,8l-56,16l-5,1l0,65l-50,0l0-65l-12-3l-49-14l-20-12l-21-13l-5-5L96,220l-6-10l-6-12l-4-7Z',
  'element.EARTH': 'M282,123l3,4l14,26l15,28l18,34l12,22l16,29l13,23l13,22l10,16l4,5l0,10l-16,16L96,358L80,342l0-10l15-28l13-23l10-19l8-14l14-25l7-12l21-8l4,1l8,8l8,7l16,15l8,7l2-6l10-17l17-29l15-25l14-23l11-17Z',
  'element.WATER': 'M281,81l2,0l-6,74l32,58l15,27l13,24l9,16l2,3l0,40l-1,11l-28,38l-9,10l-16,12l-7,6l-91,0l-18-13l-12-9l-13-16l-11-14l-9-11l-2-3l0-51l11-21l13-23l24-36l12-17l9-10l9-11l10-11l9-11l9-10l9-11l9-10l9-11l9-10Z',
  'element.FIRE': 'M307,81l1,3l-23,82l-10,35l0,7l16,36l13,30l11,25l0,2l8-7l7-8l5-5l0-19l-1-29l0-13l5,4l11,14l10,12l9,11l8,10l11,14l2,34l0,16l-9,11l-12,13l-9,11l-9,10l-9,11l-8,9l-188,0l-39-54L93,327l-3-4l1-12l9-49l3-5l31-31l1-2l2,0l1-3l2,0l1-3l4-4l2,0l1-3l7-6l1-2l2,1l-10,64l0,7l10,10l8,7l7,7l8,7l10,10l2,1l-10-71l1-5l19-43l17-38l3-5l8-7l14-12l15-14l8-7l15-13l13-12Z',
  'element.SUN': 'M209,80l62,0l-2,11l-9,36l-1,2l22,0l12,11l8,7l3,0l9-10l9-11l8-8l7-8l5,2l32,32l0,2l-33,27l-6,5l-2,0l7,8l10,11l1,2l0,21l15-4l30-7l4,0l0,62l-26-5l-23-5l0,20l-9,9l-7,8l-2,4l4,2l14,12l11,9l11,10l-6,7l-28,28l-4-1l-9-11l-12-13l-7-8l-4-5l-2-1l-2,4l-16,16l-23,1l11,44l0,4l-62,0l1-8l10-40l-20-1l-8-7l-13-12l-3,1l-7,8l-13,15l-10,11l-2,3l-4-1l-33-33l6-7l11-10l8-7l13-11l-2-4l-14-14l-1-22L82,271l-2,0l0-62l8,1l41,9l0-22l17-17l1-2l-4-2l-16-13l-11-9l-10-8l2-4l31-31l4-2l12,14l12,13l7,8l4,4l12-11l8-7l1-1l21,0L209,84Z',
  'element.ICE': 'M229,80l23,0l10,9l0,39l16-9l15-9l2,1l10,27l0,4l-42,28l0,20l14,9l5-2l20-12l24-15l35-21l7,2l18,10l0,25l-26,16l-8,5l10,7l17,11l-5,5l-14,11l-5,4l-5-2l-29-17l-5-2l-19,10l-2,0l0,23l6,2l17,10l5,1l31-14l9,5l13,9l-5,5l-14,10l-2,0l3,3l27,16l0,25l-21,12l-6,1l-18-12l-38-25l-23-15l-5-1l-11,7l0,20l25,15l16,10l1,2l-11,30l-3,1l-25-14l-3-2l-1,33l-10,9l-23,0l-8-7l-3-3l0-32l-20,11l-9,5l-2,0l-11-30l0-3l40-24l2,0l-1-21l-11-7l-5,1l-30,20l-17,11l-26,17l-6,4l-5-1L95,329l0-25l29-17l0-2l-20-14l4-4l17-11l10,4l22,10l6-1l22-13l0-14l1-8l-6-2l-17-8l-23,13l-13,8l-4-2l-18-14l-4-4l19-12l8-5l-5-4L99,189l-5-3l0-25l7-4l16-8l6,2l28,17l23,14l21,13l6,4l5-2l10-6l2,0l0-22l-5-2l-15-10l-23-15l1-6l9-25l2-1l24,14l7,4l0-39l8-7Z',
  'element.WIND': 'M111,274l277,0l12,12l-6,7l-19,19l-241,1l-13,12l2,4l11,10l44,0l13-10l5-3l0,26l-9,9l-11,9l-66,0L98,358l-8-7l-9-9l0-38ZM303,110l66,0l8,7l17,17l4,3l0,40l-29,29L91,206L80,195l0-2l2,0l2-4l21-21l240-1l12-11l3-1l0-2l-4-2l-7-7l-4-3l-44,0l-16,13l-1,0l0-27l12-11Z',
  'element.THUNDER': 'M219,80l122,0l13,14l0,20l-7,8l-12,14l-10,11l-9,11l-10,11l-9,11l-10,11l-9,11l-10,11l-5,6l0,2l80,0l-2,4l-16,15l-18,18l-8,7l-23,23l-8,7l-11,11l-8,7l-17,17l-8,7l-19,19l-8,7l-16,16l-8,7l-14,13l-1-2l14-37l17-42l12-28l11-26l-86,0l2-6l27-54l10-19l28-56l10-19l13-25Z',
  'element.MOON': 'M294,80l9,1l48,20l10,4l-1,2l-61,18l-16,5l-49,49l-13,48l-4,16l14,50l4,12l16,15l33,33l68,18l9,3l-2,2l-42,17l-17,7l-19-1l-61-5l-17-12l-18-13l-17-12l-12-9l-9-16l-14-26l-15-27l0-69l11-22l10-19l11-23l6-9l14-10l18-14l16-12l15-11l28-4Z'
});
// Flat single-colour marks, no frame and no outline (Owner 2026-12-01 「不要有外框」): a logo reads as one solid
// shape. On a coloured or light capsule CSS prints the same mark in ink.
function drawFactionCrest(svg, logo) {
  svg.classList.add('cm-tax-glyph--crest');
  const mark = svgElement('path');
  mark.setAttribute('d', logo.d);
  mark.setAttribute('class', 'cm-crest__mark');
  mark.setAttribute('fill', logo.color);
  mark.setAttribute('fill-rule', 'evenodd'); // traced holes (eyes, visor, slots) stay open
  // A thin ink outline (the game's line colour) keeps a bare symbol readable on cream cards and the arena floor.
  mark.setAttribute('stroke', '#14141f'); mark.setAttribute('stroke-linejoin', 'round'); mark.setAttribute('paint-order', 'stroke');
  // 480-unit trace into the 24-unit box; a logo drawn heavier than the others is set a little smaller, centred.
  const k = logo.scale ?? 1;
  mark.setAttribute('transform', `translate(${12 * (1 - k)} ${12 * (1 - k)}) scale(${0.05 * k})`);
  mark.setAttribute('stroke-width', String(Math.round(22 / k)));
  svg.append(mark);
  // Facets over the silhouette (hidden where the emblem prints in ink on a label).
  for (const layer of logo.layers ?? []) {
    const facet = svgElement('path');
    facet.setAttribute('d', layer.d);
    facet.setAttribute('class', 'cm-crest__layer');
    facet.setAttribute('fill', layer.fill);
    facet.setAttribute('fill-rule', 'evenodd');
    facet.setAttribute('transform', mark.getAttribute('transform'));
    svg.append(facet);
  }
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
  if (FACTION_CRESTS[id] || TAXONOMY_MARKS[id]) { badge.classList.add('cm-tax-badge--mark'); label.classList.add('cm-tax-sr'); badge.title = label.textContent; }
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
