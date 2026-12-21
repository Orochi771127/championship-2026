// Owner-approved original audio presentation; provisional mapping and gain, listening acceptance pending.
export const ORIGINAL_MUSIC_CUES = Object.freeze({
  // Keep the map intro once. Hand over just before the next bass attack, ahead of the long tail.
  "perimeter_breach": {
    "path": "./assets/production/scene-music-r1/exploration/perimeter_breach.mp3",
    "loop": true, "gainDb": -6.2, "trimStart": 0, "trimEnd": 1.735, "crossfade": 0.24, "loopStart": 9.29
  },
  "ascent_to_majesty": {
    "path": "./assets/production/scene-music-r1/system/ascent_to_majesty.mp3",
    "loop": true, "gainDb": -5.6, "trimStart": 0, "trimEnd": 1.24, "crossfade": 0.8
  },
  // 2026-11-02 web audit: loopStart cues hand off on a measured musical repeat; other trims skip silent tails.
  "podium_geometry": {
    "path": "./assets/production/scene-music-r1/system/podium_geometry.mp3",
    "loop": true, "gainDb": -11.9, "trimStart": 0, "trimEnd": 7.596, "crossfade": 0.1, "loopStart": 13.126
  },
  "core": {
    "path": "./assets/production/original-music-r1/bgm_central_radiant_core.mp3",
    "loop": true,
    "gainDb": -5.1,
    "trimStart": 0,
    "trimEnd": 1.728,
    "crossfade": 0.8
  },
  "mystic": {
    "path": "./assets/production/original-music-r1/bgm_eastern_mystic_mountains.mp3",
    "loop": true,
    "gainDb": 9.3,
    "trimStart": 1.9463,
    "trimEnd": 0.6961,
    "crossfade": 0.8
  },
  "moon": {
    "path": "./assets/production/original-music-r1/bgm_ethereal_moon_lakefront.mp3",
    "loop": true,
    "gainDb": 3.7,
    "trimStart": 0,
    "trimEnd": 1.2319,
    "crossfade": 0.8
  },
  "lofi": {
    "path": "./assets/production/original-music-r1/bgm_linkara_lofi.mp3",
    "loop": true,
    "gainDb": 12,
    "trimStart": 0.5888,
    "trimEnd": 2.0086,
    "crossfade": 0.8
  },
  "login": {
    "path": "./assets/production/original-music-r1/bgm_login_page.mp3",
    "loop": true,
    "gainDb": 1.1,
    "trimStart": 0,
    "trimEnd": 1.4464,
    "crossfade": 0.8
  },
  "plains": {
    "path": "./assets/production/original-music-r1/bgm_northern_verdant_plains.mp3",
    "loop": true,
    "gainDb": -5.4,
    "trimStart": 1.7717,
    "trimEnd": 1.0123,
    "crossfade": 0.8
  },
  "forge": {
    "path": "./assets/production/original-music-r1/bgm_southeast_forge_hills.mp3",
    "loop": true,
    "gainDb": 7.6,
    "trimStart": 0,
    "trimEnd": 0.6285,
    "crossfade": 0.8
  },
  "harbor": {
    "path": "./assets/production/original-music-r1/bgm_southern_harbor_nexus.mp3",
    "loop": true,
    "gainDb": 1.7,
    "trimStart": 0,
    "trimEnd": 0.4872,
    "crossfade": 0.8
  },
  "tidal": {
    "path": "./assets/production/original-music-r1/bgm_southwest_tidal_frontier.mp3",
    "loop": true,
    "gainDb": 9.4,
    "trimStart": 0,
    "trimEnd": 1.9305,
    "crossfade": 0.8
  },
  // Owner 2026-11-02: Clash at the Concrete Edge replaces the retired 32-second normal-field cue.
  "battle_normal": {
    "path": "./assets/production/scene-music-r1/battle/clash_at_the_concrete_edge.mp3",
    "loop": true, "gainDb": -11.2, "trimStart": 0, "trimEnd": 5.09, "crossfade": 0.1, "loopStart": 66.821
  },
  // Owner 2026-11-02: shop BGM, 120 BPM. The 0-8 s intro plays once; loops cut 56.0 -> 8.0 (exactly 24 bars).
  "lucky_draw_counter": {
    "path": "./assets/production/original-music-r1/bgm_lucky_draw_counter.mp3",
    "loop": true, "gainDb": -9, "trimStart": 0, "trimEnd": 0.95, "crossfade": 0.05, "loopStart": 8
  },
  // Owner 2026-11-02: hunt gate select, hunt loadout and battle select. 150 BPM; the ending never plays, loops cut 120.0 -> 68.8 (32 bars).
  "sweetest_level_up": {
    "path": "./assets/production/original-music-r1/bgm_sweetest_level_up.mp3",
    "loop": true, "gainDb": -8.9, "trimStart": 0, "trimEnd": 0.7, "crossfade": 0.1, "loopStart": 68.8
  },
  // Owner 2026-11-02: the New Game story and the whole interactive tutorial. Web copy
  // 128 kb/s, 127.45 s, -18.50 LUFS with 0.5 s fade-in and 2 s fade-out (archive
  // onboarding-ai-chan-owner-approved-20261103). Gain brings it to the scene-music
  // level (about -24 LUFS). The loop restarts inside the fade-out on the standard
  // 0.8 s crossfade; it is not a seamless musical loop.
  "hexagon_cradles": {
    "path": "./assets/production/scene-music-r1/opening/hexagon_cradles.mp3",
    "loop": true, "gainDb": -5.5, "trimStart": 0, "trimEnd": 1.2, "crossfade": 0.8
  },
  "battle_final": {
    "path": "./assets/production/original-music-r1/championship_battle_final_r1.ogg",
    "loop": true,
    "gainDb": -8.6,
    "trimStart": 0,
    "trimEnd": 0,
    "crossfade": 0,
    "fallbackPath": "./assets/production/original-music-r1/championship_battle_final_r1.m4a"
  },
  "victory": {
    "path": "./assets/production/original-music-r1/championship_victory_r1.ogg",
    "loop": false,
    "gainDb": -9.6,
    "trimStart": 0,
    "trimEnd": 0,
    "crossfade": 0,
    "fallbackPath": "./assets/production/original-music-r1/championship_victory_r1.m4a"
  },
  "defeat": {
    "path": "./assets/production/original-music-r1/championship_defeat_r1.ogg",
    "loop": false,
    "gainDb": -8.4,
    "trimStart": 0,
    "trimEnd": 0,
    "crossfade": 0,
    "fallbackPath": "./assets/production/original-music-r1/championship_defeat_r1.m4a"
  },
  "draw": {
    "path": "./assets/production/original-music-r1/championship_draw_r1.ogg",
    "loop": false,
    "gainDb": -9.1,
    "trimStart": 0,
    "trimEnd": 0,
    "crossfade": 0,
    "fallbackPath": "./assets/production/original-music-r1/championship_draw_r1.m4a"
  },
  "a_quiet_evening_training": {
    "path": "./assets/production/scene-music-r1/raising/a_quiet_evening_training.mp3",
    "loop": true,
    "gainDb": -11.7,
    "trimStart": 0,
    "trimEnd": 0.47,
    "crossfade": 0.8
  },
  "unison_under_fire": {
    "path": "./assets/production/scene-music-r1/battle/unison_under_fire.mp3",
    "loop": true,
    "gainDb": -11.7,
    "trimStart": 0,
    "trimEnd": 2.6,
    "crossfade": 0.8
  },
  "clash_at_the_emerald_edge": {
    "path": "./assets/production/scene-music-r1/battle/clash_at_the_emerald_edge.mp3",
    "loop": true,
    "gainDb": -12.5,
    "trimStart": 0,
    "trimEnd": 2.75,
    "crossfade": 0.8
},
  "magma_breach": {
    "path": "./assets/production/scene-music-r1/battle/magma_breach.mp3",
    "loop": true,
    "gainDb": -12.4,
    "trimStart": 0,
    "trimEnd": 9.46,
    "crossfade": 0.05, "loopStart": 72.55
},
  "south_pole_siege": {
    "path": "./assets/production/scene-music-r1/battle/south_pole_siege.mp3",
    "loop": true, "gainDb": -11.7, "trimStart": 0.17, "trimEnd": 2.66, "crossfade": 0.8
  },
  "titan_s_final_strike": {
    "path": "./assets/production/scene-music-r1/battle/titan_s_final_strike.mp3",
    "loop": true, "gainDb": -11.7, "trimStart": 0.46, "trimEnd": 2.65, "crossfade": 0.8
  },
  // Owner 2026-12-21: each zone gatekeeper 1-6 to 6-6 has a track of its own (120, 126, 127, 128, 150, 120 BPM). The
  // intro plays once; the loop runs whole 8-bar phrases on the song's beat grid and crosses on the beat.
  "apex_of_the_tide": {
    "path": "./assets/production/scene-music-r1/battle/apex_of_the_tide.mp3",
    "loop": true, "gainDb": -10.0, "trimStart": 0, "trimEnd": 14.3471, "crossfade": 0.15, "loopStart": 14.8819
  },
  "titan_at_the_summit": {
    "path": "./assets/production/scene-music-r1/battle/titan_at_the_summit.mp3",
    "loop": true, "gainDb": -9.6, "trimStart": 0, "trimEnd": 5.2586, "crossfade": 0.15, "loopStart": 15.62
  },
  "crown_of_molten_iron": {
    "path": "./assets/production/scene-music-r1/battle/crown_of_molten_iron.mp3",
    "loop": true, "gainDb": -9.9, "trimStart": 0, "trimEnd": 5.7408, "crossfade": 0.15, "loopStart": 22.7812
  },
  "the_glacial_bastion": {
    "path": "./assets/production/scene-music-r1/battle/the_glacial_bastion.mp3",
    "loop": true, "gainDb": -9.4, "trimStart": 0, "trimEnd": 5.7308, "crossfade": 0.15, "loopStart": 21.2058
  },
  "strike_of_the_spear_hawk": {
    "path": "./assets/production/scene-music-r1/battle/strike_of_the_spear_hawk.mp3",
    "loop": true, "gainDb": -9.9, "trimStart": 0, "trimEnd": 3.8618, "crossfade": 0.15, "loopStart": 12.158
  },
  "beneath_imperial_wings": {
    "path": "./assets/production/scene-music-r1/battle/beneath_imperial_wings.mp3",
    "loop": true, "gainDb": -9.4, "trimStart": 0, "trimEnd": 6.0482, "crossfade": 0.15, "loopStart": 31.614
  },
  // Owner 2026-12-21: 6-6 on Hard and above fights to its own track, and its upright second form to another.
  // The upright form's track plays 5 dB over the -24 LUFS battle level: the last fight is the loudest (Owner: too quiet,
  // no grandeur). A film still had it 11 dB under the effects in phase two at +3 dB.
  "the_emperors_final_blade": {
    "path": "./assets/production/scene-music-r1/battle/the_emperors_final_blade.mp3",
    "loop": true, "gainDb": -10.0, "trimStart": 0, "trimEnd": 14.1431, "crossfade": 0.15, "loopStart": 14.52
  },
  "last_breath_of_heaven": {
    "path": "./assets/production/scene-music-r1/battle/last_breath_of_heaven.mp3",
    "loop": true, "gainDb": -4.2, "trimStart": 0, "trimEnd": 18.7646, "crossfade": 0.15, "loopStart": 34.114
  },
  "mirage_of_the_arena": {
    "path": "./assets/production/scene-music-r1/battle/mirage_of_the_arena.mp3",
    "loop": true, "gainDb": -11.6, "trimStart": 0, "trimEnd": 2.16, "crossfade": 0.8
  },
  "inferno_overdrive": {
    "path": "./assets/production/scene-music-r1/battle/inferno_overdrive.mp3",
    "loop": true, "gainDb": -10.7, "trimStart": 0, "trimEnd": 11.04, "crossfade": 0.1, "loopStart": 21.672
  },
  "federation_siege": {
    "path": "./assets/production/scene-music-r1/battle/federation_siege.mp3",
    "loop": true,
    "gainDb": -11.5,
    "trimStart": 0,
    "trimEnd": 0.94,
    "crossfade": 0.8
  }
});

const BIOMES = Object.freeze({grass:'plains',savanna:'plains',forest:'plains',jungle:'plains',
  factory:'forge',mine:'forge',sewer:'forge',volcano:'forge',seaside:'harbor',ice:'moon',
  damp:'tidal',oasis:'tidal',canyon:'mystic',crag:'mystic',desert:'mystic',ruins:'mystic'});
const SCREENS = Object.freeze({RAISING_HOME:'moon',CAGE_EDIT:'podium_geometry',DATABASE:'moon',PARTNER_LIST:'moon',
  HELP:'moon',TAMER_INFO:'moon',SHOP:'lucky_draw_counter',GATE_SELECT:'sweetest_level_up',HUNT_LOADOUT:'sweetest_level_up',
  MEDALS:'core',SCHEDULE:'core',BATTLE_SELECT:'sweetest_level_up',CHAMPIONSHIP:'ascent_to_majesty',
  WORLD_MAP:'perimeter_breach'});

// The world map mounts beside the battle menu. Its session hides #cm-root only after
// a successful mount and restores it on exit. Keep the underlying menu request intact.
export function selectMountedMusic(id, root) {
  if (id === SCREENS.BATTLE_SELECT && root?.hidden && root.dataset.activeScreen === 'BATTLE_SELECT'
    && root.ownerDocument.querySelector('.wm-root')) return SCREENS.WORLD_MAP;
  return id;
}
// Owner-specified field assignments; unassigned fields retain the prior normal/final cues.
export const BATTLE_FIELD_MUSIC = Object.freeze({
  1: 'clash_at_the_emerald_edge', 2: 'magma_breach',
  3: 'titan_s_final_strike', 4: 'south_pole_siege', 5: 'mirage_of_the_arena', 7: 'inferno_overdrive'
});
// Owner delegated these two reversible product assignments on 2026-10-18.
// Paired survival -> Unison; successive tournament opponents -> Federation.
// This is a gameplay/title-informed choice, not a listening acceptance claim.
export const DATA_ARENA_MUSIC = Object.freeze({HARBOR:'unison_under_fire',TOURNAMENT:'federation_siege'});
// Each Journey gatekeeper fights to its own track (Owner 2026-12-20): the one the Owner chose for that kind of field.
export function selectDataArenaMusic(mode, boss = null) {
  if (ORIGINAL_MUSIC_CUES[boss?.music]?.loop) return boss.music;
  return DATA_ARENA_MUSIC[mode === 'SURVIVAL' ? 'HARBOR' : mode] ?? 'battle_normal';
}
/** The New Game story and every tutorial screen share one cue, so the hand-over never restarts it. */
export const ONBOARDING_MUSIC = 'hexagon_cradles';
export function selectOriginalMusic({titleVisible=false,openingVisible=false,screen=null,tutorial=false,
  biome=null,chosen=null,outcome=null,attemptId=null}={}) {
  if (titleVisible) return {id:openingVisible?ONBOARDING_MUSIC:'login'};
  // Owner 2026-11-02: the tutorial uses the story's music on every screen. A
  // tutorial battle's result keeps its one-shot outcome sting.
  if (tutorial && screen && screen!=='BATTLE_RESULT') return {id:ONBOARDING_MUSIC};
  if (screen==='BATTLE_FIELD') {
    // Championship presentation uses arena 10 regardless of the match record.
    const arenaIndex = chosen?.championship ? 10 : chosen?.arenaIndex;
    return {id:BATTLE_FIELD_MUSIC[arenaIndex] ?? (chosen?.championship===true && chosen.cursor===chosen.totalRounds-1?'battle_final':'battle_normal')};
  }
  if (screen==='BATTLE_RESULT') return outcome?.ended && attemptId!=null
    ? {id:outcome.winningTeam===0?'victory':outcome.winningTeam===1?'defeat':'draw',attemptId}: {id:null};
  if (screen==='HUNT_FIELD'||screen==='HUNT_RESULT') return {id:BIOMES[String(biome).toLowerCase()]??'plains'};
  return {id:SCREENS[screen]??null};
}
