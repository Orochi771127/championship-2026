import { svgElement } from '../../presentation/taxonomyBadgeArt.js';
import { talentIconSrc } from '../../presentation/talentIconArt.js';
import { battleGlyphSrc } from '../battleGlyphs.js';

// Original partner-card pictograms. The fixed ink and highlights match the in-game
// star stickers across themes. All silhouettes use the same 24-unit drawing grid.
const ink = '#14141f', light = '#fff3d6', gold = '#ffd23f', sky = '#65c9f1';
const coral = '#ff7187', mint = '#56d5ac', lilac = '#b29ae8';
const heart = 'M12 21C10 19 2 14 2 8.5C2 3 9 2 12 7C15 2 22 3 22 8.5C22 14 14 19 12 21Z';
const house = [[light, 'M4 10L12 3L20 10V21H4Z'], [sky, 'M1.8 10.5L12 1.8L22.2 10.5L20 13L12 6.3L4 13Z']];
const drawings = {
  cozy: [...house, [coral, 'M12 19C10 17.7 7.5 16 7.5 14C7.5 11.5 10.6 11 12 13C13.4 11 16.5 11.5 16.5 14C16.5 16 14 17.7 12 19Z']],
  neutral: [...house, [sky, 'M10 21V14H14V21Z']],
  poor: [...house, [coral, 'M10.5 11H13.5L13 16H11Z'], [ink, 'M12 18h.1v.1H12Z']],
  unwell: [[light, 'M4 11L3 4L9 7Q12 5 15 7L20 4L20 12C24 22 3 25 3 15Z'], ['none', 'M6.5 11L9 12M13 12L15 11M9 17Q11 14.5 13 17'], [sky, 'M20 9Q15 15 20 16Q24 16 20 9Z']],
  hungry: [[light, 'M4 13C2 10 4 8 6 8C6 5 10 4 12 6C15 3 18 6 18 8C21 8 23 11 20 14Z'], [coral, 'M2 12H22Q20 21 12 21Q4 21 2 12Z']],
  sleepy: [[lilac, 'M13 3A9.4 9.4 0 1 0 21 16Q9 18 13 3Z'], ['none', 'M16 4H22L16.5 10H22']],
  happy: [[sky, 'M9 4L20 2V15C20 19 13 20 13 16C13 14 15 13 17 13V7L10 9V19C10 23 3 24 3 20C3 18 6 17 8 17V5Z']],
  love: [[light, 'M4 15L3 8L8 10Q11 8 13 10L17 8V15Q19 22 10 22Q3 22 4 15Z'], ['none', 'M6.5 15.5L8.5 16M12 16L14 15.5'], [coral, 'M17 11C15 9.5 11.5 7.5 11.5 4.5C11.5 2 15 1 17 4C19 1 22.5 2 22.5 4.5C22.5 7.5 19 10 17 11Z']],
  energetic: [[gold, 'M14 1L3 14H10L8.5 23L21 9H14Z']],
  calm: [[mint, 'M3 18C1 8 11 5 21 3C20 14 15 22 5 19Z'], ['none', 'M3 22L15 10']],
  gloomy: [[sky, 'M6 15C0 15 1 7.5 6 8C7 2 16 1 18 8C23 7 24 15 18 15Z'], ['none', 'M8 18L6 21M16 18L14 21']],
  'heart-full': [[coral, heart]], 'heart-empty': [['#e1d9cf', heart]],
  trophy: [[gold, 'M6 4H18V9C18 14 15 16 13 16V19H17V22H7V19H11V16Q6 15 6 9Z'], ['none', 'M6 6H2Q2 12 7 12M18 6H22Q22 12 17 12'], [light, 'M9 6H11V11H9Z']],
  rebirth: [[light, 'M12 2C8 2 3 11 3 15C3 24 21 24 21 15C21 10 16 2 12 2Z'], [mint, 'M3 14L7 12L10 15L14 11L17 14L21 12Q23 21 13 22Q4 22 3 16Z'], ['none','M7 11Q8 6 11 5']],
  goal: [[coral, 'M21 12A9 9 0 1 1 12 3A9 9 0 0 1 21 12Z'], [light, 'M17 12A5 5 0 1 1 12 7A5 5 0 0 1 17 12Z'], ['none', 'M12 12L21 3M17 3H21V7']]
};
const expressions = {
  superb: [gold, 'M6.5 9L8 7.5L9.5 9M14.5 9L16 7.5L17.5 9', 'M6.5 13H17.5Q16 21 12 19Q8 19 6.5 13Z'],
  good: [gold, 'M8 8.5V10M16 8.5V10', 'M7 14Q12 20 17 14'],
  normal: [gold, 'M8 8.5V10M16 8.5V10', 'M8 15H16'],
  low: ['#badaed', 'M7.5 9.5L9 8.5M15 8.5L16.5 9.5', 'M8 16Q12 12 16 16'],
  awful: [sky, 'M6.5 8L10 10L7 11M17.5 8L14 10L17 11', 'M7.5 17Q12 10 16.5 17Z']
};

const roofLight = ['#cbf3ff', 'M3.7 10.4L11.8 3.4L12.9 4.4L4.6 11.2Z'];
const heartLight = ['#ffdae1', 'M4.1 9Q3.9 5.9 7.3 5.6L7.5 7Q5.8 7.2 5.7 9Z'];
const highlights = {
  cozy: [roofLight], neutral: [roofLight], poor: [roofLight],
  hungry: [['#ffc6b3','M4 13.3H19L17.7 14.9H5.3Z']],
  sleepy: [['#e4d3ff','M5 10Q6 6.4 10.5 5.2Q7.5 7.6 6.8 11Z']],
  calm: [['#ceffe2','M5.7 15Q7 9.1 15.4 6.8Q9.6 9.5 7.4 14Z']],
  energetic: [['#fff3bc','M6.4 12.6L12 5.7L10.7 10L8.5 12.6Z']],
  'heart-full': [heartLight], 'heart-empty': [['#fff8ed', heartLight[1]]]
};

const existingArt = {
  sleepy: battleGlyphSrc('status_sleep'), energetic: battleGlyphSrc('skill_haste'),
  love: talentIconSrc('breeder.soothe'), rebirth: talentIconSrc('breeder.inherit')
};

export function partnerCardIcon(kind, size = 21) {
  if (!existingArt[kind]) return drawnIcon(kind, size);
  const image = document.createElement('img');
  image.width = image.height = size;
  image.alt = '';
  image.setAttribute('aria-hidden', 'true');
  image.addEventListener('error', () => image.replaceWith(drawnIcon(kind, size)), {once: true});
  image.src = existingArt[kind];
  return image;
}

function drawnIcon(kind, size) {
  const expression = expressions[kind];
  const layers = expression ? [
    [expression[0], 'M22 12A10 10 0 1 1 12 2A10 10 0 0 1 22 12Z'],
    ['none', expression[1]], [kind === 'superb' || kind === 'awful' ? ink : 'none', expression[2]]
  ] : drawings[kind];
  const svg = svgElement('svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('stroke', ink);
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('stroke-linecap', 'round');
  for (const [fill, d] of layers) {
    const path = svgElement('path');
    path.setAttribute('fill', fill);
    path.setAttribute('d', d);
    svg.append(path);
  }
  // The journal and backpack art use coloured facets and a top-left glint.
  // Keep those marks inside the large silhouette, with the features on top.
  const accents = expression ? [['#fff1ad', 'M4.5 9Q5.5 5.2 10 4.6L9 6.1Q6.8 6.6 5.9 9.1Z']] : highlights[kind];
  for (const [fill, d] of accents ?? []) {
    const facet = svgElement('path');
    facet.setAttribute('d', d);
    facet.setAttribute('fill', fill);
    facet.setAttribute('stroke', 'none');
    svg.append(facet);
  }
  return svg;
}
