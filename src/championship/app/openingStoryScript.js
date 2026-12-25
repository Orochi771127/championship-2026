// The New Game opening's reading script. Pure data: no DOM, save, router or ticker.
//
// Owner 2026-12-25 (the new prologue): the player walks home, sees the poster of the match they forgot to
// watch, watches it on their phone until dark and wishes for a partner of their own. The lamps go out and a
// hand reaches for their heart; the Association's call interrupts it. Ai-chan answers, shows where the
// photos and wishes went, and brings a box of eggs. The box is the choice (Owner 2026-12-25): the player picks
// at once, and only then signs for the egg. The player's own names are written inside this story:
// on the licence card and on a paper note (openingPresentation.js), never on separate naming screens.
//
// The pictures are silent films in two shapes (upright, sideways), painted and moved in the art workshop.
// No word is burned into them: every sentence, the poster's title included, is live text in the player's
// language, and everything that differs from player to player (names, the egg) is placed by the game.
//
// kind   film   nobody speaks: the page turns by itself when its film has played (a tap turns it sooner)
//        dialogue | choice (Ai-chan's two looks) | answer (the page waits for the player's own key)
// film   { clip, range: [from, to] in seconds, loop }
const ART = "assets/production/opening/new-prologue-r1-20261225/";
/** The size of the films' own picture, in the units every position below uses: 1080 x 1920 upright; sideways shows more on both sides. */
export const OPENING_FILM_HEIGHT = 1920;
export const OPENING_FILM_WIDTH = Object.freeze({ portrait: 1080, landscape: 1920 * 16 / 9 });
export const OPENING_FILM_CLIPS = Object.freeze({
  river: Object.freeze({ file: "river", seconds: 52.58 }),
  call: Object.freeze({ file: "call", seconds: 21.79 }),
  // Two recordings, one for each of Ai-chan's looks.
  desk: Object.freeze({ file: "desk", seconds: 38.63, forms: true }),
  ranch: Object.freeze({ file: "ranch", seconds: 10.42 })
});
export const OPENING_FILM_STILLS = Object.freeze(["catch", "near", "sit"]);
export const openingFilmSrc = (clip, shape, form = "cat") => {
  const film = OPENING_FILM_CLIPS[clip];
  return `${ART}${film.file}${film.forms ? `-${form === "catgirl" ? "catgirl" : "cat"}` : ""}-${shape}.mp4`;
};
export const openingStillSrc = (name, shape) => `${ART}${name}-${shape}.webp`;
const art = (name, width, height) => Object.freeze({ src: `${ART}${name}.webp`, width, height });
/** The things the player holds or signs. */
export const OPENING_STORY_PICTURES = Object.freeze({
  card: art("card", 1080, 642), cardStamped: art("card-stamped", 1080, 642), stamp: art("stamp", 238, 335),
  note: art("note", 760, 377), sitFront: art("sit-front", 335, 351),
  photoCat: art("photo-cat", 480, 720), photoCatgirl: art("photo-girl", 480, 720)
});

const page = (id, section, speaker, clip, from, to, extra = {}) => Object.freeze({ id, kind: "dialogue", section, speaker,
  film: Object.freeze({ clip, range: Object.freeze([from, to]), loop: false }), ...extra });
/** still: the one moment shown when nothing may move. */
const quiet = (id, section, clip, from, to, { still, ...extra } = {}) => page(id, section, null, clip, from, to,
  { kind: "film", ...extra, film: Object.freeze({ clip, range: Object.freeze([from, to]), loop: false, still }) });

export const OPENING_STORY_BEATS = Object.freeze([
  // The poster's words are live text on the painted poster while it fills the picture.
  quiet("walk-poster", "river", "river", 0, 10.92, { still: 10.5, poster: Object.freeze([7.72, 10.9]) }),
  page("poster-forgot", "river", "player", "river", 10.92, 16.08),
  page("river-watch", "river", "player", "river", 16.08, 21.5),
  page("river-wish", "river", "player", "river", 21.5, 26.29),
  quiet("river-dark", "river", "river", 26.29, 52.58, { still: 36.6 }),
  // key: the green key painted on the phone (x, y, reach in film units) answers as well.
  page("call-ring", "call", "phone", "call", 0, 3, { kind: "answer", key: Object.freeze([638, 1294, 130]), film: Object.freeze({ clip: "call", range: Object.freeze([0, 3]), loop: true }) }),
  page("call-cat", "call", "player", "call", 3, 8.92),
  page("call-desk", "call", "ai", "call", 8.92, 12.82),
  page("call-food", "call", "ai", "call", 12.82, 18.42),
  // She changes form, then lets the player choose; both forms are the same guide.
  page("call-form", "call", "ai", "call", 18.42, 21.75, { kind: "choice" }),
  page("call-welcome", "desk", "ai", "desk", 0, 3.67),
  // Owner 2026-12-19: the photos and wishes people left online gathered into a WORLD; partners live there.
  page("world-gather", "world", "ai", "desk", 3.67, 10.37),
  page("world-home", "world", "ai", "desk", 10.37, 13.97),
  page("world-wish", "world", "ai", "desk", 13.97, 17.54),
  page("call-want", "desk", "ai", "desk", 17.54, 21.59),
  page("call-seek", "desk", "ai", "desk", 21.59, 26.42, { kind: "answer" }),
  page("call-egg", "desk", "ai", "desk", 26.46, 31.1)
]);
/** After the story, on the same film: the box with empty nests (the eight eggs in it are the game's), then she puts it aside to have the player sign. */
export const OPENING_BOX_FILM = Object.freeze({ clip: "desk", range: Object.freeze([31.13, 34.96]), loop: false });
export const OPENING_CARD_FILM = Object.freeze({ clip: "desk", range: Object.freeze([35.01, 38.58]), loop: false });
export const OPENING_RANCH_FILM = Object.freeze({ clip: "ranch", range: Object.freeze([0, 10.38]), loop: false });
/** Where each of the eight eggs stands in the box (foot x, foot y and height of its picture, in film units), for each of
    Ai-chan's looks. Every shell fills its own nest, whatever glow or wings its picture carries; the films use the same table. */
export const OPENING_EGG_NESTS = Object.freeze({
  catgirl: Object.freeze({ wide: 152, box: Object.freeze([150, 1200, 930, 1800]), eyes: 800,
    at: Object.freeze([[301, 1546, 147], [456, 1553, 178], [612, 1547, 146], [774, 1545, 175], [301, 1673, 162], [453, 1674, 144], [618, 1678, 188], [785, 1680, 194]].map(Object.freeze)) }),
  cat: Object.freeze({ wide: 190, box: Object.freeze([40, 950, 1040, 1610]), eyes: 600,
    at: Object.freeze([[239, 1335, 184], [439, 1343, 226], [637, 1335, 186], [839, 1333, 219], [244, 1490, 203], [435, 1490, 184], [643, 1496, 236], [850, 1498, 238]].map(Object.freeze)) })
});
/** The egg in the player's two hands, the shell seen close, and the egg in the lap (foot x, foot y, height, and for the near one its greatest width). */
export const OPENING_EGG_PLACES = Object.freeze({ catch: Object.freeze([540, 672, 150]), near: Object.freeze([540, 1420, 900, 840]), sit: Object.freeze([526, 888, 330]) });
export const OPENING_SIT_FRONT = Object.freeze([331, 557]);

/** How long a page's words wait for the picture they are about, in milliseconds after the page appears. */
export const OPENING_STORY_PACE = Object.freeze({
  // A quiet page has no words; the wait keeps one tap too many from turning it at once.
  "walk-poster": Object.freeze({ start: 1200 }),
  "river-dark": Object.freeze({ start: 1200 }),
  "poster-forgot": Object.freeze({ start: 950 }),
  "river-watch": Object.freeze({ start: 1500 }),
  "river-wish": Object.freeze({ start: 200 }),
  "call-cat": Object.freeze({ start: 2000 }),
  "call-desk": Object.freeze({ start: 250 }),
  "call-food": Object.freeze({ start: 200 }),
  "call-form": Object.freeze({ start: 1350 }),
  "call-welcome": Object.freeze({ start: 150, line2: 1300 }),
  "world-gather": Object.freeze({ start: 1000 }),
  "world-home": Object.freeze({ start: 200 }),
  "world-wish": Object.freeze({ start: 500 }),
  "call-want": Object.freeze({ start: 700 })
});
export const OPENING_STORY_BEAT_IDS = Object.freeze(OPENING_STORY_BEATS.map(beat => beat.id));
export const OPENING_STORY_FIRST_GUIDE_BEAT = OPENING_STORY_BEAT_IDS.indexOf("call-cat");
export const OPENING_STORY_CHOICE_BEAT = OPENING_STORY_BEAT_IDS.indexOf("call-form");
/** The beat index a stored resume id points at, or 0 for anything unknown. */
export function openingStoryResumeIndex(id) {
  const index = OPENING_STORY_BEAT_IDS.indexOf(id);
  return index < 0 ? 0 : index;
}

/**
 * Where the skip key goes. Until the player has picked Ai-chan's form, skipping
 * still meets her (a skip can never take the choice away for good): before her
 * greeting it jumps to the greeting, between the greeting and the choice it
 * jumps to the choice. Afterwards, or once a form is chosen, it ends the story.
 */
export function openingStorySkipTarget(index, chosen) {
  if (chosen) return null;
  if (index < OPENING_STORY_FIRST_GUIDE_BEAT) return OPENING_STORY_FIRST_GUIDE_BEAT;
  if (index < OPENING_STORY_CHOICE_BEAT) return OPENING_STORY_CHOICE_BEAT;
  return null;
}
