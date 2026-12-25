// How much of the battle's own time went by between two pictures, in milliseconds at normal speed. The picture is drawn
// on while the battle stands still: an effect that has to meet something in the battle counts with this, not with the
// time on the wall. The battle has two counters:
//   clock   the fight itself; stands still in a hit freeze and for as long as a special gathers and flies
//   ticks   every step of the battle; stands still only when nothing moves at all (a room battle waiting for a friend)
export const BATTLE_TICK_MS = 1000 / 60;
const COUNTERS = {clock: view => view?.clock?.frames, ticks: view => view?.animationFrame};

export function createBattleTime(counter = 'clock') {
  const read = COUNTERS[counter]; let last = null;
  return (view, dtMs) => {
    const now = read(view);
    if (!Number.isFinite(now) || view.outcome?.ended) { last = null; return dtMs; } // over: only the picture goes on
    const steps = last === null ? 0 : Math.max(0, now - last);
    last = now;
    return steps * BATTLE_TICK_MS;
  };
}
