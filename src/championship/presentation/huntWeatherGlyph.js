// Small weather pictures for the screen before a hunt (HUNT_WEATHER_20261223). Original drawn paths, no font glyphs,
// so every platform shows the same mark. Two tones each: `f` filled shapes, `l` lines.
import { svgElement } from './taxonomyBadgeArt.js';

const CLOUD = 'M7 14.5a4 4 0 01-.5-7.9 5.6 5.6 0 0110.6-1.2A4.6 4.6 0 0117.6 14.5z';
export const HUNT_WEATHER_GLYPHS = Object.freeze({
  CLEAR: { color: '#bfe9ff', f: ['M8 19a4.2 4.2 0 01-.4-8.4 5.8 5.8 0 0111-1A4.8 4.8 0 0118.4 19z'], l: ['M4 6.5h5M3 9.5h3'] },
  RAIN: { color: '#6ec8ff', f: [CLOUD], l: ['M8 17.2l-1.4 3.6M12.4 17.2L11 20.8M16.8 17.2l-1.4 3.6'] },
  STORM: { color: '#ffd84a', f: [CLOUD, 'M13 12.5l-4.4 5.6h3l-1.2 4.4 5.2-6.2h-3l1.6-3.8z'], l: ['M6.4 17.2l-1 2.6M18.4 17.2l-1 2.6'] },
  FOG: { color: '#c9d6e4', f: ['M7 11.5a4 4 0 01-.5-7.9A5.6 5.6 0 0117 3.2a4.2 4.2 0 01.4 8.3z'], l: ['M3 14.8h13M7 18h14M4 21.2h10'] },
  SNOW: { color: '#e6f7ff', f: [CLOUD], l: ['M7 17.4v4M5.3 18.4l3.4 2M8.7 18.4l-3.4 2M16.4 17.4v4M14.7 18.4l3.4 2M18.1 18.4l-3.4 2'] },
  SUN: { color: '#ffb02e', f: ['M12 6.6a5.4 5.4 0 110 10.8 5.4 5.4 0 010-10.8z'], l: ['M12 1.4v2.8M12 19.8v2.8M1.4 12h2.8M19.8 12h2.8M4.5 4.5l2 2M17.5 17.5l2 2M4.5 19.5l2-2M17.5 6.5l2-2'] },
  SAND: { color: '#f2c46a', f: ['M5.6 19.4a1.1 1.1 0 110 2.2 1.1 1.1 0 010-2.2zM11.6 18.6a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8zM18 19.2a1.1 1.1 0 110 2.2 1.1 1.1 0 010-2.2z'], l: ['M3 7.4h11.4a2.9 2.9 0 10-2.9-2.9', 'M3 11.4h15.4a2.9 2.9 0 11-2.9 2.9', 'M3 15.4h7.4'] },
  ASH: { color: '#ff8a5c', f: ['M2.6 21.4l5.6-9.6h7.6l5.6 9.6z', 'M9.6 9.8a2.6 2.6 0 01-.6-5 3.6 3.6 0 016.7-.6 2.9 2.9 0 01-.1 5.6z'], l: ['M10 14.4l1.6 2.6M14.6 14l-1 1.8'] },
  DUST: { color: '#d8b48a', f: ['M6.4 5.2a2 2 0 110 4 2 2 0 010-4zM15.4 3.4a2.6 2.6 0 110 5.2 2.6 2.6 0 010-5.2zM10.6 11a3 3 0 110 6 3 3 0 010-6zM18.6 12.6a1.9 1.9 0 110 3.8 1.9 1.9 0 010-3.8zM5 16.8a1.7 1.7 0 110 3.4 1.7 1.7 0 010-3.4zM16.4 18.8a1.4 1.4 0 110 2.8 1.4 1.4 0 010-2.8z'], l: [] }
});

/** The picture of a weather (null: the usual sky). */
export function huntWeatherGlyph(id, size = 18) {
  const art = HUNT_WEATHER_GLYPHS[id ?? 'CLEAR'] ?? HUNT_WEATHER_GLYPHS.CLEAR, svg = svgElement('svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', String(size)); svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true'); svg.classList.add('cm-sky-glyph');
  const add = (d, own) => { const p = svgElement('path'); p.setAttribute('d', d); for (const [k, v] of Object.entries(own)) p.setAttribute(k, v); svg.append(p); };
  const edge = { 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  // An ink rim under everything keeps the mark readable on a bright map picture.
  for (const d of art.f) add(d, { fill: '#14141f', stroke: '#14141f', 'stroke-width': '3', ...edge });
  for (const d of art.l) add(d, { fill: 'none', stroke: '#14141f', 'stroke-width': '4.6', ...edge });
  art.f.forEach((d, i) => add(d, { fill: art.f.length > 1 && i === 0 && id === 'STORM' ? '#c7d3e6' : art.f.length > 1 && i === 0 && id === 'ASH' ? '#7a4a42' : id === 'RAIN' || id === 'SNOW' ? '#dbe8f5' : art.color }));
  for (const d of art.l) add(d, { fill: 'none', stroke: art.color, 'stroke-width': '2', ...edge });
  return svg;
}
