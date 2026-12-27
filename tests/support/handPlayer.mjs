// A slow person playing a 3v3 by hand: sees everything `react` seconds late, dodges one attack in five, picks moves more or
// less at random, forgets a full power key for a second. For measuring how hard a rival is to somebody new.
import { createDataArenaSimulation } from '../../src/championship/modes/dataArena/dataArenaSimulation.js';

const DT = 1/60;
export function playByHand({ seed, team, react = .38, dodge = .2, guard = .1, mash = .35, best = .2, late = .9, ...config }) {
  let roll = (seed*7919+13)%2147483647;
  const random = () => (roll = (roll*48271)%2147483647)/2147483647;
  const sim = createDataArenaSimulation({ seed, mode:'RELAY', moveSystem:'v2', relayRules:'pb', controlMode:'MANUAL', partnerId:team[0], relayReserveId:team[1],
    relayThirdId:team[2], relayFieldControls:true, relayManualBurst:true, ...config });
  const seen = [];
  let plan = null, answered = 0, side = 1, press = 0, ready = null, since = 0, winner = null, seconds = 0;
  for (let f=0; f<60*220 && winner===null; f++) {
    const s = sim.getState(), p = s.player, r = s.rivals.find(x => x.active && x.hp>0), t = seconds = f*DT, input = { autoAim:true };
    if (s.mode==='LEVEL_UP' && s.offer) sim.choose(s.offer[0]);
    if (f%6===0) { const kit = sim.getSnapshot().kit; if ((kit.powerReady || kit.burstReady) && !(ready?.powerReady || ready?.burstReady)) since = t; ready = kit; }
    if (s.tournament?.status==='FIGHT' && p.hp>0 && r) {
      seen.push({ x:r.x, y:r.y, cast:r.cast?.actionId ?? r.lunge?.actionId ?? 0 });
      if (seen.length>react*60) seen.shift();
      const v = seen[0], dx = v.x-p.x, dy = v.y-p.y, d = Math.hypot(dx,dy)||1;
      const open = p.kit.moves.map((id,i) => ({ i, id, move:sim.moveInfo(id,false) })).filter(m => !(p.cooldowns[m.id]>0) && p.energy>=(m.move?.energy ?? 0));
      if (!plan || t>plan.until || !open.some(m => m.i===plan.i)) {
        const next = random()<best ? [...open].sort((a,b) => (b.move?.damage ?? 0)-(a.move?.damage ?? 0))[0] : open[Math.floor(random()*open.length)];
        plan = next ? { ...next, until:t+3 } : null;
      }
      const reach = Math.min(plan?.move?.range ?? plan?.move?.distance ?? plan?.move?.radius ?? 200,420)*.75;
      if (random()<.01) side = -side;
      const go = d>reach ? [dx/d,dy/d] : d<90 ? [-dx/d,-dy/d] : [-dy/d*side*.7,dx/d*side*.7];
      [input.moveX,input.moveY] = go;
      if (v.cast && v.cast!==answered) {
        answered = v.cast;
        const q = random();
        if (q<dodge) Object.assign(input,{ dash:true, moveX:-dy/d*side, moveY:dx/d*side }); else if (q<dodge+guard) input.guard = true;
      }
      if (ready?.burstReady && t-since>late && f%15===0) input.burst = true;
      else if (ready?.powerReady && t-since>late && f%10===0) input.ult = true;
      else if (plan && t>=press && d<=reach*1.25) { input.cast = plan.i; press = t+mash*(.7+.6*random()); }
    }
    sim.step(input);
    for (const e of sim.drainEvents()) if (e.type==='RELAY_END') winner = String(e.winner).toLowerCase();
  }
  return { won:winner==='player', winner, seconds };
}
