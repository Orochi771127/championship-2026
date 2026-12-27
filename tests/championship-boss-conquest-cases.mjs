// Owner 2026-12-20: 「大王關卡，其實也不用做得太平衡，因為玩家需要征服感」, 「玩家是有三隻…一隻就可以單幹了…王有點太弱」,
// 「難度提升的話，王的血量也要變厚攻擊力也要變強」, 「王戰你就直接使用從1秒累加開始算不要用倒數的」.
import test from 'node:test';
import assert from 'node:assert/strict';
import { campaignMechanic, campaignRivals } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { playBoss } from './support/bossPlayer.mjs';

const ZONES = [1,2,3,4,5,6].filter(zone => campaignMechanic(zone,6)?.kind === 'BOSS');
const SEEDS = [1,2,3,4,5,6];
const many = opt => SEEDS.map(seed => playBoss({ ...opt, seed }));
const wins = runs => runs.filter(run => run.won).length;
const mean = (runs, key) => runs.reduce((sum,run) => sum+run[key],0)/runs.length;
// What a practised player has learnt: behind a shield, hold back and go round it; in the dark, strike from under the
// lit lamp. The others are met head on.
const knows = zone => { const row = campaignMechanic(zone,6); return row.shield ? { patient:true, flank:true, gap:200 } : row.lamps ? { lamp:true } : {}; };
const line = (name, runs) => console.log(`${name}: ${wins(runs)}/${runs.length} wins, ${mean(runs,'seconds').toFixed(0)} s, ${mean(runs,'bars').toFixed(1)} partners of health`);

test('a first try with a loaned team mostly loses, a practised one wins, and it takes more than one partner',()=>{
  for (const zone of ZONES) {
    // Twelve first tries: with six, one lucky run more or less decided it.
    const first = [...SEEDS,7,8,9,10,11,12].map(seed => playBoss({ zone, seed, power:.85, react:.35, reads:.6 })), practised = many({ zone, reads:.95, react:.2, ...knows(zone) });
    line(zone+'-6 first try',first); line(zone+'-6 practised',practised);
    assert.ok(wins(first)<=first.length/2);
    assert.ok(wins(practised)>=5);
    assert.ok(mean(first,'bars')>2.5);
  }
});

test('AUTO alone does not take a gatekeeper down with a loaned team',()=>{
  const team = ['ember-lizard','frost-drake','corona-cub'];
  for (const zone of ZONES) {
    let won = 0;
    for (const seed of SEEDS) {
      const sim = createDataArenaSimulation({ seed, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm02_01',
        relayMechanic:campaignMechanic(zone,6), relayRivals:campaignRivals(zone,6), relayFieldControls:true, relayManualBurst:true,
        partnerId:team[0], relayReserveId:team[1], relayThirdId:team[2], relayPlayerSide:'left', controlMode:'AUTO',
        partnerPower:Object.fromEntries(team.map(id => [id,.85])) });
      for (let i=0; i<60*400 && sim.getState().mode!=='ENDED'; i++) { sim.step({}); sim.drainEvents(); }
      if (sim.getState().result?.outcome==='VICTORY') won++;
    }
    console.log(`${zone}-6 AUTO ${won}/${SEEDS.length}`);
    assert.ok(won<=2);
  }
});

test('raising the team pays: the same player is faster and loses less health',()=>{
  for (const zone of ZONES) {
    const fresh = many({ zone, reads:.9 }), raised = many({ zone, reads:.9, power:1.5 });
    line(zone+'-6 fresh',fresh); line(zone+'-6 raised',raised);
    assert.ok(mean(raised,'seconds')<mean(fresh,'seconds')*.85);
  }
});

test('each tier asks for more, and even 巔峰 falls to a raised team that reads nearly everything',()=>{
  let apexWins = 0;
  for (const zone of ZONES) {
    const raised = { zone, power:1.5, react:.2, ...knows(zone) };
    const hard = many({ ...raised, tier:'HARD', reads:.95 }), rushed = many({ zone, power:1.5, react:.2, tier:'HELL', reads:.8 });
    const hell = many({ ...raised, tier:'HELL', reads:.95, patient:true, guards:true, ...knows(zone) });
    const apex = many({ ...raised, tier:'APEX', reads:.97, patient:true, guards:true, gap:300, ...knows(zone) });
    line(zone+'-6 困難',hard); line(zone+'-6 地獄 rushed',rushed); line(zone+'-6 地獄 patient',hell); line(zone+'-6 巔峰',apex);
    // Owner 2026-12-22 「頭目也不受天氣影響」: this team's sun no longer adds half to its fire on him, so 困難 takes longer.
    assert.ok(wins(hard)>=2);
    assert.ok(wins(rushed)<=2);
    assert.ok(wins(hell)>=4);
    // Six fights of one zone swing by two or three wins; every boss can be beaten, and all six together tell how hard
    // it is (8 seeds a zone: 22 of 48 with the PB power moves, 29 of 48 with the partners' own specials).
    assert.ok(wins(apex)>=1, zone+'-6 巔峰');
    apexWins += wins(apex);
  }
  assert.ok(apexWins>=ZONES.length*SEEDS.length/3, '巔峰 '+apexWins);
});

test('surviving the whole-field attack brings it to its knees; being hit by it does not',()=>{
  const team = ['ember-lizard','frost-drake','corona-cub'];
  for (const zone of ZONES) for (const guarded of [true,false]) {
    const row = campaignMechanic(zone,6), sim = createDataArenaSimulation({ seed:3, mode:'RELAY', relayRules:'pb', moveSystem:'v2',
      relayArenaId:'field_bm02_01', relayMechanic:row, relayRivals:campaignRivals(zone,6), relayFieldControls:true, relayManualBurst:true,
      partnerId:team[0], relayReserveId:team[1], relayThirdId:team[2], relayPlayerSide:'left' });
    const s = sim.getState(), b = s.relay.boss, p = s.player;
    s.rivals[0].hp = s.rivals[0].maxHp*.3;
    let landed = false, rest = null;
    for (let i=0; i<60*60 && !rest; i++) {
      p.hp = p.maxHp;
      const big = b.warning?.shape==='ALL';
      sim.step({ guard:big && guarded && b.left<.2 });
      for (const e of sim.drainEvents()) {
        if (e.beat==='LAND' && e.shape==='ALL') landed = true;
        if (landed && (e.beat==='REST' || e.beat==='KNEEL')) rest = { beat:e.beat, left:b.left, multiplier:b.multiplier };
      }
    }
    assert.equal(rest.beat,guarded ? 'KNEEL' : 'REST');
    assert.equal(rest.multiplier,guarded ? row.kneel.vulnerability : row.vulnerability);
    if (guarded) assert.ok(Math.abs(rest.left-row.kneel.seconds)<.05);
  }
});

test('no clock: the fight counts up and never ends by time',()=>{
  const team = ['ember-lizard','frost-drake','corona-cub'];
  const sim = createDataArenaSimulation({ seed:3, mode:'RELAY', relayRules:'pb', moveSystem:'v2', relayArenaId:'field_bm02_01',
    relayMechanic:campaignMechanic(1,6), relayRivals:campaignRivals(1,6), relayFieldControls:true, partnerId:team[0],
    relayReserveId:team[1], relayThirdId:team[2], relayPlayerSide:'left' });
  const s = sim.getState();
  for (let i=0; i<60*200; i++) { s.player.hp = s.player.maxHp; sim.step({}); sim.drainEvents(); }
  const { timeLeft, elapsed } = sim.getSnapshot().objective;
  assert.equal(s.mode!=='ENDED',true);
  assert.equal(timeLeft,null); assert.ok(elapsed>190);
});
