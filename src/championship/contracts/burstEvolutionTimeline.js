// The evolution show's clock, in 60ths of a second (Owner 2026-12-24: 「進化I大概3-4秒」「進化二也是」,
// then 「或5秒也可以」: I is 4.0 s, II with its halo chain 5.0 s; 「不要改原本的演出，而是從原本的演出出去做強化」).
//
// The approved shell keeps every one of its frames at its own speed: the plates close and pulse (0..62), the flash
// (63..71), the tier-2 halo chain, the scatter. Two beats are added around it:
//   CRACK    between the closed shell and the flash: the ranch cocoon's two fractures, light leaking out;
//   PRESENT  after the scatter: the new form shows itself while the fight is still held.
// A burst that is not held (no film) has no room for either and plays the old length.
// Pure numbers: the rules (how long the fight is held) and the picture (what is drawn) read the same table.
import {BURST_BATTLE_RULES} from './productBurstEvolution.js';

const CLOSED = 63, FLASH = 9, SCATTER = 30;
const TIMES = Object.freeze({
  single: Object.freeze({firstCrack: 34, secondCrack: 50, chain: 0, present: 54}),
  chained: Object.freeze({firstCrack: 26, secondCrack: 40, chain: BURST_BATTLE_RULES.chainFrames, present: 54}),
  plain: Object.freeze({firstCrack: 0, secondCrack: 0, chain: 0, present: 0}),
  plainChained: Object.freeze({firstCrack: 0, secondCrack: 0, chain: BURST_BATTLE_RULES.chainFrames, present: 0})
});

/** The marks of one show. `chained`: a tier-2 form that comes through its tier-1 form. `held`: the fight waits. */
export function burstShowMarks({chained = false, held = true} = {}) {
  const t = held ? (chained ? TIMES.chained : TIMES.single) : chained ? TIMES.plainChained : TIMES.plain;
  const crack = CLOSED, split = crack + t.firstCrack, flash = split + t.secondCrack, opened = flash + FLASH;
  const reveal = opened + t.chain, scattered = reveal + SCATTER;
  return {crack, split, flash, opened, reveal, scattered, total: scattered + t.present, chained};
}
export const burstShowFrames = options => burstShowMarks(options).total;

/** What the shell drawing is asked for on this frame, and which body stands inside it. */
export function burstShowBeat(frame, options) {
  const m = burstShowMarks(options), f = Math.max(0, frame);
  const form = f >= m.reveal ? 'FORM' : m.chained && f >= m.opened ? 'VIA' : 'BASE';
  const wrapFrames = 72 + (m.reveal - m.opened);
  if (f < m.crack) return {beat: 'WRAP', form, shell: {phase: 'WRAP', wrapFrame: f, wrapFrames}};
  if (f < m.split) return {beat: 'CRACK', form, shell: {phase: 'COCOON', crack: 1, crackFrame: f - m.crack}};
  if (f < m.flash) return {beat: 'SPLIT', form, shell: {phase: 'COCOON', crack: 2, crackFrame: f - m.split}};
  if (f < m.opened) return {beat: 'FLASH', form, shell: {phase: 'WRAP', wrapFrame: CLOSED + f - m.flash, wrapFrames}};
  if (f < m.reveal) return {beat: 'CHAIN', form, shell: {phase: 'WRAP', wrapFrame: 72 + f - m.opened, wrapFrames}};
  if (f < m.scattered) return {beat: 'SCATTER', form, shell: {phase: 'BURST', phaseFrame: f - m.reveal}};
  if (f < m.total) return {beat: 'PRESENT', form, shell: null};
  return {beat: 'END', form, shell: null};
}
