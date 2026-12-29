// Two devices, one 3v3 match, no browser (ONLINE_ARENA_3V3_20261217): each side runs the real simulation, the real link
// and the real sync; the room server's rules answer in between. Everything runs on one made-up clock.
import { createDataArenaSimulation } from "../../src/championship/modes/dataArena/dataArenaSimulation.js";
import { arenaLoadout, readArenaLoadout } from "../../src/championship/modes/dataArena/dataArenaRemote.js";
import { createArenaRandom } from "../../src/championship/modes/dataArena/dataArenaUpgrades.js";
import { createArenaRoomLink } from "../../src/championship/online/arenaRoomLink.js";
import { createArenaMatchSync } from "../../src/championship/online/arenaMatchSync.js";
import { arenaRoomSocket, createArenaRoomServer } from "./arenaRoomServer.mjs";

export const DUEL_TEAMS = [["frost-drake", "corona-cub", "ember-lizard"], ["relay-species-072", "relay-species-076", "relay-species-081"]];
const MAP = seed => `field_bm${String(seed % 11 + 1).padStart(2, "0")}_01`;

/** Both devices were told the same end: one won and the other lost, or both drew. */
export const sameEnd = (a, b) => ["me peer", "peer me", "draw draw"].includes(`${a.result?.winner} ${b.result?.winner}`);

export async function arenaDuel({ seed = 5, teams = DUEL_TEAMS, lagMs = 60, control = "AUTO", cfg = [{}, {}] } = {}) {
  let clock = 1_000_000, order = 0; const queue = [];
  const schedule = (ms, run) => { const entry = { at: clock + ms, order: order++, run }; queue.push(entry); queue.sort((a, b) => a.at - b.at || a.order - b.order); return entry; };
  const cancel = entry => { const i = queue.indexOf(entry); if (i >= 0) queue.splice(i, 1); };
  // Promises settle between two scheduled jobs.
  const advance = async ms => { const until = clock + ms; while (queue.length && queue[0].at <= until) { const job = queue.shift(); clock = Math.max(clock, job.at); job.run(); await null; } clock = until; };
  const now = () => clock, server = createArenaRoomServer({ now, random: createArenaRandom(seed + 901) });
  const sides = [0, 1].map(i => {
    const Socket = arenaRoomSocket(server, { schedule, delay: () => lagMs / 2 });
    const link = createArenaRoomLink({ server: "https://live.cyberpartnergame.com", WebSocketImpl: Socket, now, setTimer: (run, ms) => schedule(ms, run), clearTimer: cancel,
      fetchImpl: async () => ({ ok: true, json: async () => ({ code: server.open() }) }) });
    const me = { i, link, Socket, sim: null, sync: null, events: [], result: null, away: false, waits: {} };
    const base = { mode: "RELAY", moveSystem: "v2", relayRules: "pb", relayFilms: true, relayFieldControls: true, relayManualBurst: true, controlMode: control,
      partnerId: teams[i][0], relayReserveId: teams[i][1], relayThirdId: teams[i][2], ...cfg[i] };
    me.hello = { name: `p${i}`, team: arenaLoadout({ teamIds: teams[i], ...base }) };
    link.subscribe(({ type, result }) => {
      if (type === "start") {
        const seat = link.state.seat, team = readArenaLoadout(link.state.peer.hello.team);
        me.sim = createDataArenaSimulation({ ...base, seed: link.state.seed + seat, relayArenaId: MAP(seed), relayPlayerSide: seat ? "right" : "left", relayRemote: { team, host: seat === 0 } });
        me.sync?.dispose();
        // The stall watch runs on the made-up clock too.
        me.sync = createArenaMatchSync({ link, sim: me.sim, now, stop: handle => cancel(handle.entry),
          every: (run, ms) => { const handle = {}; const again = () => { handle.entry = schedule(ms, () => { run(); again(); }); }; again(); return handle; } });
        me.result = null;
        link.loaded();
      }
      if (type === "result") { me.result = result; me.sync.end(result); }
    });
    return me;
  });
  const random = createArenaRandom(seed + 17);
  /** One drawn frame on both devices. */
  async function frame(inputs = [{}, {}]) {
    await advance(1000 / 60); server.tick();
    for (const me of sides) {
      if (!me.sync || me.away) continue;
      me.sync.tick();
      const wait = me.sync.waitingFor();
      if (wait) { me.waits[wait] = (me.waits[wait] ?? 0) + 1; continue; }
      me.sync.before(); me.sim.step(inputs[me.i]); me.sync.after();
      for (const event of me.sim.drainEvents()) me.events.push({ ...event, wall: clock / 1000 }); // `t` is each device's own fight clock; `wall` is common to both
    }
  }
  /** Lets the made-up clock run until a promise of the link is answered. */
  async function settle(promise) {
    let answer; void promise.then(value => { answer = value; });
    for (let i = 0; i < 400 && answer === undefined; i++) { await new Promise(resolve => setImmediate(resolve)); await advance(50); }
    return answer ?? { ok: false, reason: "NO_ANSWER" };
  }
  async function meet() {
    for (const answer of [await settle(sides[0].link.open()), await settle(sides[1].link.join(sides[0].link.state.code))]) if (!answer.ok) throw new Error(answer.reason);
    for (const me of sides) me.link.hello(me.hello);
    await advance(500);
  }
  async function ready() { for (const me of sides) me.link.ready(true); await advance(500); }
  async function play(limit = 60 * 320, each = null) {
    for (let i = 0; i < limit; i++) { await frame(each ? each(i, sides, random) : undefined); if (sides.every(me => me.result)) return i; }
    return limit;
  }
  const hp = me => { const st = me.sim.getState(); return st.relay.team.map((entry, i) => Math.round(i === st.relay.active ? st.player.hp : entry.hp)); };
  const seen = me => me.sim.getState().relay.rivals.map(rival => Math.round(rival.hp));
  return { sides, server, frame, settle, meet, ready, play, advance, hp, seen, now };
}
