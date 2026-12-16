// One online 3v3 match: the fight on this device (dataArenaSimulation.js, `sim.remote`) and the line to the other one
// (arenaRoomLink.js). The screen calls `tick` every drawn frame and `before`/`after` around every fight step.
import { createArenaTimeline } from "../modes/dataArena/dataArenaRemote.js";

export const ARENA_SYNC = Object.freeze({ quietMs: 700, pulseMs: 200 });

export function createArenaMatchSync({ link, sim, now = () => Date.now() }) {
  const line = createArenaTimeline();
  let over = false, spokeAt = 0;
  const filming = () => Boolean(sim.getState().relay?.performance);
  /** Why the fight stands still, or null: the other player is loading, gone for a moment, or the line is quiet. */
  function waitingFor() {
    if (over) return null;
    const { phase, peer, peerHeardAt } = link.state;
    if (phase === "LOST") return "LINE";
    if (phase !== "PLAY") return "LOADING";
    if (!peer?.online || peer.away) return "PEER";
    return now() - peerHeardAt > ARENA_SYNC.quietMs ? "QUIET" : null;
  }
  const offFrame = link.onFrame(frame => { if (!over) line.receive(frame, sim.getState().time, { still: filming() || waitingFor() !== null }); });
  return Object.freeze({
    waitingFor,
    get over() { return over; },
    get lag() { return line.offset; },
    tick() { if (!over && now() - spokeAt > ARENA_SYNC.pulseMs) { spokeAt = now(); link.pulse(); } },
    before() { if (!over && !filming()) sim.remote.apply(line.due(sim.getState().time)); },
    after() {
      const told = sim.remote.drain();
      if (over) return;
      if (told.length) { spokeAt = now(); link.sendFrame(sim.getState().time, told); }
      const claim = sim.remote.takeClaim();
      if (claim) link.claim(claim);
    },
    /** The room called the match. `winner`: "me", "peer" or "draw". */
    end({ winner, reason }) {
      if (over) return;
      // What was heard but not played yet still counts: the last blow shows on both screens.
      if (!filming()) sim.remote.apply(line.due(Infinity));
      over = true;
      sim.remote.end(winner === "me" ? "player" : winner === "peer" ? "rival" : "draw", reason === "TIME" ? "TIME" : "KO");
    },
    dispose() { over = true; offFrame(); }
  });
}
