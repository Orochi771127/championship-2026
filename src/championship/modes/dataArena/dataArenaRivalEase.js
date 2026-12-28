// How far a 3v3 rival holds back for a person playing by hand (Owner 2026-12-28: 「AI太強」, 「主線任務的3V3也是超強」).
//
// The rival and the player's auto fighter follow the same rules, but the rival thinks sixty times a second: it answers a
// close blow in one frame, never forgets a full meter and always finds the partner that counters yours. A person cannot.
// Each row takes that edge off. It changes how the rival plays, never what a move does. Gatekeepers have their own rules
// and an online rival is a person, so neither reads this.
//
//   wait     times the pause between two attacks
//   reflex   seconds before it answers a blow thrown at close range
//   counter  the shortest pause of a counter-puncher once the player is committed to a move
//   noise    added to how loosely it picks its moves
//   sense    how much of the element match-up it sees when it picks a move (1 all, 0 none)
//   swaps    how often in one match it may call a standing partner back for another one (a fallen one is always replaced)
//   hold     seconds it sits on a full team meter before it spends it
//   aim      its aim in place of the difficulty's own (error in field units, share of the lead)

import { deepFreeze } from "../../contracts/championshipContracts.js";

const NONE = { wait: 1, reflex: 0.015, counter: 0.12, noise: 0, sense: 1, swaps: Infinity, hold: 0, aim: null };
export const RIVAL_EASE = deepFreeze({
  none: NONE,
  easy: { ...NONE, reflex: 0.16, counter: 0.5, hold: 2 },
  normal: { wait: 1.5, reflex: 0.16, counter: 0.5, noise: 0.3, sense: 0.35, swaps: 1, hold: 3, aim: { aimError: 46, lead: 0.38 } },
  hard: { wait: 1.35, reflex: 0.12, counter: 0.4, noise: 0.18, sense: 0.55, swaps: 1, hold: 2.3, aim: { aimError: 36, lead: 0.44 } },
  // The main line's first round: the game teaches here, the challenge comes with the harder tiers after 6-6.
  story: { ...NONE, wait: 1.25, reflex: 0.2, counter: 0.6, noise: 0.3, sense: 0.3, swaps: 0, hold: 4 }
});

/** The row a match plays with: a named one, or the difficulty's own. */
export const rivalEase = (name, difficulty) => RIVAL_EASE[name] ?? RIVAL_EASE[difficulty] ?? RIVAL_EASE.normal;
