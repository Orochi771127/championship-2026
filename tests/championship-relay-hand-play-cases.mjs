// Owner 2026-12-28: 「AI太強」, 「主線任務的3V3也是超強」, 「主線第一次是簡單難度，之後過完六至六才會有困難，所以第一輪應該都不用太難」,
// 「但王關不會難」 (the gatekeepers stay as they are).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CAMPAIGN_ZONES, CAMPAIGN_STAGES, campaignMechanic, campaignRivals, campaignRivalRules } from '../src/championship/contracts/productCampaign.js';
import { createDataArenaSimulation } from '../src/championship/modes/dataArena/dataArenaSimulation.js';
import { RIVAL_EASE, rivalEase } from '../src/championship/modes/dataArena/dataArenaRivalEase.js';
import { arenaRivalCompletion } from '../src/championship/contracts/productArenaProfile.js';
import { TRAINING_BUDGET } from '../src/championship/contracts/productPartnerStats.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';
import { playByHand } from './support/handPlayer.mjs';

const read = (path) => fs.readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const TEAM = ['ember-lizard','frost-drake','corona-cub'];
const stage = (zone, step) => ({ relayRivals:campaignRivals(zone,step), relayMechanic:campaignMechanic(zone,step), relayArenaId:CAMPAIGN_ZONES[zone-1].field, relayBuffPicks:true, ...campaignRivalRules(zone,step) });
const match = (config) => createDataArenaSimulation({ seed:3, mode:'RELAY', moveSystem:'v2', relayRules:'pb', partnerId:TEAM[0], relayReserveId:TEAM[1], relayThirdId:TEAM[2], ...config });

test('a rival leaves something out on every difficulty, and the hard one leaves out the least',()=>{
  const { none, easy, normal, hard, story } = RIVAL_EASE;
  for (const row of [easy,normal,hard,story]) {
    assert.ok(row.reflex>none.reflex && row.counter>none.counter && row.hold>none.hold);
    assert.ok(row.wait>=1 && row.noise>=0 && row.sense<=1);
  }
  assert.ok(hard.reflex<normal.reflex && hard.wait<=normal.wait && hard.sense>=normal.sense && hard.aim.aimError<normal.aim.aimError);
  assert.equal(rivalEase(null,'normal'),normal);
  assert.equal(rivalEase('story','hard'),story);
  assert.equal(rivalEase('none','hard'),none);
});

test('the first round of the main line is the easy one from 1-1 to 6-5, whatever the player has reached',()=>{
  let last = 0;
  for (const { zone } of CAMPAIGN_ZONES) for (let step=1; step<CAMPAIGN_STAGES; step++) {
    const rules = campaignRivalRules(zone,step);
    assert.equal(rules.aiDifficulty,'easy');
    assert.equal(rules.relayRivalEase,'story');
    assert.ok(rules.relayRivalStrength>last,'every stage a little stronger'); last = rules.relayRivalStrength;
  }
  assert.ok(campaignRivalRules(1,1).relayRivalStrength<.8 && last<1.2);
  for (const { zone } of CAMPAIGN_ZONES) assert.equal(campaignRivalRules(zone,CAMPAIGN_STAGES),null,'a gatekeeper keeps its own rules');
  assert.match(read('src/championship/app/main.js'),/rivals: begun\.rivals, rivalRules: campaignRivalRules\(zone, stage\),/);
  const screen = read('src/championship/app/dataArenaScreen.js');
  assert.ok(screen.indexOf('{ ...campaign.rivalRules, relayAutoDifficulty: aiDifficultyPref }')>screen.indexOf('relayAiSkill: typeof relayTrial'),'the stage has the last word over the rank');
});

test('a fight with a stake and a gatekeeper still meet the full rival; an open match meets one a player can reach',()=>{
  const trainedToTheEnd = TRAINING_BUDGET.total/(TRAINING_BUDGET.perStat*6);
  let last = 0;
  for (let rank=0; rank<=20; rank++) {
    const open = arenaRivalCompletion(rank), full = arenaRivalCompletion(rank,true);
    assert.equal(full,Math.round(Math.min(.5,.1+.045*rank)*10000)/10000,'the full curve is the one of 2026-12-01');
    assert.ok(open<full && open>=last && open<=trainedToTheEnd*.55,`rank ${rank}: ${open}`); last = open;
  }
  const screen = read('src/championship/app/dataArenaScreen.js');
  assert.match(screen,/rivalRaisingOf\(fullRival \|\| Boolean\(campaign && !campaign\.rivalRules\)\)/);
  assert.match(screen,/\.\.\.\(fullRival \? \{ relayRivalEase: "none" \}\s+: campaign\?\.rivalRules && /);
  assert.match(screen,/const makeConfig = \(rivalBoostPercent, fullRival = rivalBoostPercent > 0\) =>/);
  assert.match(screen,/if \(staked\?\.ok && \(staked\.foeBoostPercent > 0 \|\| gameMode === "RELAY"\)\) \{\s+sim = makeSim\(staked\.foeBoostPercent \?\? 0, true\);/,'every contract, not only the one on stronger rivals');
  assert.match(screen,/makeConfig\(staked\.foeBoostPercent \?\? 0, true\)/,'and its replay');
  assert.match(read('src/championship/app/main.js'),/rivalRaisingOf: \(full = false\) => arenaRivalCompletion\(app\.getTamerRank\?\.\(\) \?\? 0, full\)/);
});

test("the easy rival of a stage does not slow the player's own auto fighter",()=>{
  const casts = (relayAutoDifficulty) => { const sim = match({ controlMode:'AUTO', ...stage(2,2), relayAutoDifficulty }), out = [];
    for (let i=0; i<60*40 && sim.getState().mode!=='ENDED'; i++) { if (sim.getState().offer) sim.choose(sim.getState().offer[0]); sim.step({}); for (const e of sim.drainEvents()) if (e.type==='CAST' && e.team!=='rival') out.push(+e.t.toFixed(3)); }
    return out; };
  assert.deepEqual(casts(null),casts('easy'),'left out, it is the difficulty of the match');
  assert.notDeepEqual(casts('hard'),casts('easy'));
});

test('raising the team pays on the main line; an open match still finds an equal',()=>{
  const power = (p) => Object.fromEntries(TEAM.map((id) => [id,p]));
  const hp = (config) => match(config).getState().relay.rivals.map((r) => r.maxHp);
  assert.deepEqual(hp({ ...stage(1,2), partnerPower:power(1) }),hp({ ...stage(1,2), partnerPower:power(1.5) }));
  assert.ok(hp({ partnerPower:power(1.5) })[0]>hp({ partnerPower:power(1) })[0]*1.4);
});

test('the rival calls a standing partner back at most once in a match, and never on the main line',()=>{
  const swaps = (config) => { const sim = match({ controlMode:'AUTO', ...config }); let n = 0;
    for (let i=0; i<60*200 && sim.getState().mode!=='ENDED'; i++) { if (sim.getState().mode==='LEVEL_UP') sim.choose(sim.getState().offer[0]); sim.step({}); for (const e of sim.drainEvents()) if (e.type==='RELAY_TAG_BURST' && e.side==='rival') n++; }
    return n; };
  for (const seed of [1,2,3]) assert.ok(swaps({ seed, aiDifficulty:'normal' })<=1);
  assert.equal(swaps({ seed:2, ...stage(3,3) }),0);
});

test('somebody new wins more than half of the first chapter by hand',()=>{
  const young = RELAY_ROSTER.filter((p) => p.generationIndex===3).map((p) => p.id), N = 12;
  let won = 0;
  for (let i=0; i<N; i++) {
    const run = playByHand({ seed:i*37+5, team:[0,1,2].map((k) => young[(i*7+k*11)%young.length]), ...stage(1,i%5+1) });
    assert.notEqual(run.winner,null,'every match ends');
    if (run.won) won++;
  }
  console.log(`first chapter by hand: ${won}/${N}`);
  assert.ok(won>N/2,`${won}/${N}`);
});
