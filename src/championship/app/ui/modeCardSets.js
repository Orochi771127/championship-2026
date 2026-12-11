// MODE_CARDS_20261212 (plan 「新手引導重整規劃」, batch 3): what each mode's three first-visit cards say.
// 「7 個玩法是：征途、大地圖、轉蛋、故事、天賦與技能卡、頭銜賽、設施配置。」
//
// A card is a picture of the game's own screen (assets/production/ui/mode-cards-r1, taken by
// scripts/qa/capture-mode-cards.cjs), a line of at most 12 characters, and the frames drawn round the
// controls the line is about. The lines state rules the game already has:
//   JOURNEY      three stars = cleared, inside 90 s, nobody down (productCampaign.js); the pod pays by the hour
//   GACHA        one press turns the machine; prizes are used from the chip bag; five chips smelt one metal
//   CAGE_LAYOUT  pick a facility, then an empty cell; neighbours named on the card connect; land grows by ten
//   STORY        a star opens a chapter; Auto and Skip sit under the scene; first-read prizes wait in the gift box
//   TITLE_MATCH  title matches open by the calendar; the schedule lists them; a win is a title and a medal
//   TALENTS      a tamer level is a point; four lines; three points in a line give its first skill card
//   WORLD_MAP    the player walks, the partner fights; cards and the dodge are the player's; loot is kept only
//                from an extraction point, after three seconds stood still in it (worldExtraction.js)
import { MODE_CARD_IDS } from "../../contracts/productFirstSteps.js";
import { MODE_CARD_MARKS } from "./modeCardMarks.js";

export const MODE_CARD_ART_BASE = "assets/production/ui/mode-cards-r1/";
export const MODE_CARDS_PER_SET = 3;

const ART = Object.freeze({ JOURNEY: "journey", GACHA: "gacha", CAGE_LAYOUT: "cage", STORY: "story", TITLE_MATCH: "title", TALENTS: "talents", WORLD_MAP: "world" });

export const MODE_CARD_SETS = Object.freeze(Object.fromEntries(MODE_CARD_IDS.map((id) => [id, Object.freeze({
  id,
  title: `MODE_CARDS_TITLE_${id}`,
  cards: Object.freeze(Array.from({ length: MODE_CARDS_PER_SET }, (_, index) => {
    const art = `${ART[id]}-${index + 1}`;
    return Object.freeze({ art, text: `MODE_CARDS_${id}_${index + 1}`, marks: Object.freeze((MODE_CARD_MARKS[art] ?? []).map((mark) => Object.freeze({ ...mark }))) });
  }))
})])));

/** Where a card's picture is served from; null for a name the pack does not hold. */
export function modeCardArt(art) {
  return /^[a-z]+-[1-3]$/.test(String(art)) ? `${MODE_CARD_ART_BASE}${art}.webp` : null;
}
