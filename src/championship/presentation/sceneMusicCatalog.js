// Display names and scene choices are PRODUCT_AUTHORED UI metadata, not artist tags.
// Keep stable IDs independent of names and languages. Audio remains in the existing catalog.
import { ORIGINAL_MUSIC_CUES } from './originalMusicCatalog.js';
import { showHant } from '../text/zhHans.js';

const entries = [
  ['podium_geometry', '幾何舞台', 'Podium Geometry', ['raising', 'system']],
  ['core', '中央輝光核心', 'Central Radiant Core', ['system']],
  ['mystic', '東方秘境群山', 'Eastern Mystic Mountains', ['exploration']],
  ['moon', '空靈月湖畔', 'Ethereal Moon Lakefront', ['raising', 'exploration', 'system']],
  ['lofi', '林卡拉慢拍', 'Linkara Lo-fi', ['raising', 'opening']],
  ['login', '啟程之頁', 'Login Page', ['title']],
  ['plains', '北境翠綠平原', 'Northern Verdant Plains', ['exploration']],
  ['forge', '東南熔爐丘陵', 'Southeast Forge Hills', ['exploration']],
  ['harbor', '南方港灣樞紐', 'Southern Harbor Nexus', ['exploration', 'system']],
  ['tidal', '西南潮汐邊境', 'Southwest Tidal Frontier', ['exploration']],
  ['battle_normal', '石緣交鋒', 'Clash at the Concrete Edge', ['battle']],
  ['battle_final', '錦標賽決戰', 'Championship Final', ['battle']],
  ['lucky_draw_counter', '幸運抽獎櫃檯', 'Lucky Draw Counter', ['system']],
  ['sweetest_level_up', '甜蜜升級', 'Sweetest Level Up', ['system']],
  ['perimeter_breach', '突破防線', 'Perimeter Breach', ['exploration']],
  ['ascent_to_majesty', '登上巔峰', 'Ascent to Majesty', ['system']],
  ['victory', '勝利之聲', 'Victory', ['result']],
  ['defeat', '敗北之聲', 'Defeat', ['result']],
  ['draw', '平手之聲', 'Draw', ['result']],
  ['a_quiet_evening_training', '靜夜修練', 'A Quiet Evening Training', ['raising']],
  ['unison_under_fire', '烽火同心', 'Unison Under Fire', ['battle']],
  ['federation_siege', '聯邦圍城', 'Federation Siege', ['battle']],
  ['south_pole_siege', '南極圍攻', 'South Pole Siege', ['battle']],
  ['titan_s_final_strike', '泰坦終擊', "Titan's Final Strike", ['battle']],
  ['mirage_of_the_arena', '競技場蜃景', 'Mirage of the Arena', ['battle']],
  ['inferno_overdrive', '地獄超速', 'Inferno Overdrive', ['battle']],
  ['clash_at_the_emerald_edge', '翠緣交鋒', 'Clash at the Emerald Edge', ['battle']],
  ['magma_breach', '熔岩突破', 'Magma Breach', ['battle']],
  ['apex_of_the_tide', '浪潮之巔', 'Apex of the Tide', ['battle']],
  ['titan_at_the_summit', '峰頂泰坦', 'Titan at the Summit', ['battle']],
  ['crown_of_molten_iron', '熔鐵王冠', 'Crown of Molten Iron', ['battle']],
  ['the_glacial_bastion', '冰河堡壘', 'The Glacial Bastion', ['battle']],
  ['strike_of_the_spear_hawk', '矛鷹突襲', 'Strike of the Spear Hawk', ['battle']],
  ['beneath_imperial_wings', '帝翼之下', 'Beneath Imperial Wings', ['battle']],
  ['the_emperors_final_blade', '帝王終刃', "The Emperor's Final Blade", ['battle']],
  ['last_breath_of_heaven', '天穹最後一息', 'Last Breath of Heaven', ['battle']],
  // Owner 2026-11-02: New Game story and tutorial only; not a ranch or battle choice.
  ['hexagon_cradles', '六角搖籃', 'Hexagon Cradles', ['opening']]
];

export const SCENE_MUSIC_TRACKS = Object.freeze(entries.map(([id, zh, en, categories]) =>
  Object.freeze({ id, titles: Object.freeze({ zh, en }), categories: Object.freeze(categories) })));
export const SCENE_MUSIC_PREFERENCES = Object.freeze({ raising: 'raisingMusic', battle: 'battleMusic' });
export const DEFAULT_RAISING_MUSIC = 'a_quiet_evening_training';
export const DEFAULT_FIELD_SETUP_MUSIC = 'podium_geometry';

/** Result stingers stay outcome-driven, and cannot be selected as looping BGM. */
export function musicChoicesForScene(scene) {
  return SCENE_MUSIC_TRACKS.filter(track => track.categories.includes(scene) && ORIGINAL_MUSIC_CUES[track.id]?.loop);
}

/** Owner rule: Chinese locales show Chinese; every other UI language shows English only. */
export function musicTrackTitle(id, locale = 'zh-Hant') {
  const track = SCENE_MUSIC_TRACKS.find(entry => entry.id === id);
  if (!track) return '';
  return /^zh(?:-|$)/i.test(locale) ? showHant(track.titles.zh, locale) : track.titles.en;
}

/** Resolve only the authorized scene's preference. Invalid/stale IDs preserve its original cue. */
export function resolveSceneMusic(id, scene, preferences = {}) {
  if (!ORIGINAL_MUSIC_CUES[id]?.loop) return id;
  // Arena routes use these same combat IDs directly, so they share the player's choice.
  // A boss's second-form track ('arena-rage', and 'arena-rise' when it is set to the transformation) is a battle
  // track too: the player's battle choice still wins.
  const category = scene === 'arena-rage' || scene === 'arena-rise' ? 'battle' : scene ?? (musicChoicesForScene('battle').some(track => track.id === id) ? 'battle' : null);
  const preference = preferences[SCENE_MUSIC_PREFERENCES[category]];
  return musicChoicesForScene(category).some(track => track.id === preference)
    ? preference : category === 'raising'
      ? id === DEFAULT_FIELD_SETUP_MUSIC ? DEFAULT_FIELD_SETUP_MUSIC : DEFAULT_RAISING_MUSIC
      : id;
}
