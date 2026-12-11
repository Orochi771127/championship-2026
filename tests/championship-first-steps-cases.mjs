// FIRST_STEPS_20261211: the new player's goal line (contracts/productFirstSteps.js) and how the application
// keeps it: only a game a player started carries it, it survives the guided session and a reload, a catch
// counts whichever goal is showing, and an older save shows nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createFirstSteps,normalizeFirstSteps,recordFirstStep,advanceFirstSteps,firstStepFrame,FIRST_STEP_GOALS} from '../src/championship/contracts/productFirstSteps.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';

const KEY='championshipModernSave:v1';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
function fixture(t,storage=null){
  const data=new Map();storage??={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const app=createChampionshipStandaloneApp({storage,locks:null,catalog:read('src/data/championship/catalogs/creature-species.r1.json'),
    cages:read('docs/contracts/championship/raising-home-presentation.v1.json').cages,rngClock:()=>({hour:1,minute:2,second:3})});
  t.after(()=>app.dispose());return {app,storage};
}
const saved=storage=>JSON.parse(storage.getItem(KEY));

test('a new line starts on the first battle and moves on by itself when a goal is met',()=>{
  const fresh=createFirstSteps();
  assert.deepEqual(fresh,{version:1,index:0,counts:{catch:0}});
  assert.deepEqual(firstStepFrame(fresh,null),{index:0,total:FIRST_STEP_GOALS.length,id:'FIRST_BATTLE',go:'JOURNEY',count:0,target:1});
  assert.equal(advanceFirstSteps(fresh,{campaignStars:{}}),fresh,'nothing met: the same object');
  const won={campaignStars:{'1-1':2}};
  assert.equal(advanceFirstSteps(fresh,won).index,1);
  assert.deepEqual(firstStepFrame(fresh,won),{index:1,total:FIRST_STEP_GOALS.length,id:'CATCH_TWO',go:'HUNT',count:0,target:2});
  // A lost first battle (no star) is not a win.
  assert.equal(firstStepFrame(fresh,{campaignStars:{'1-1':0}}).id,'FIRST_BATTLE');
});

test('catches count whichever goal is showing, so hunting first is never asked for twice',()=>{
  let state=createFirstSteps();
  state=recordFirstStep(state,'catch',1);
  assert.equal(firstStepFrame(state,null).id,'FIRST_BATTLE','still on the first battle');
  assert.equal(firstStepFrame(state,{campaignStars:{'1-1':3}}).count,1,'the earlier catch is already counted');
  state=recordFirstStep(state,'catch',3);
  assert.equal(firstStepFrame(state,{campaignStars:{'1-1':3}}),null,'both goals met: the line is gone');
  assert.equal(firstStepFrame(state,null).id,'FIRST_BATTLE','a goal never met is still asked for');
  assert.equal(advanceFirstSteps(state,{campaignStars:{'1-1':1}}).index,FIRST_STEP_GOALS.length);
});

test('an absent slice is an older game: nothing is shown, counted or invented',()=>{
  assert.equal(firstStepFrame(null,{campaignStars:{'1-1':3}}),null);
  assert.equal(recordFirstStep(null,'catch',1),null);
  assert.equal(advanceFirstSteps(null,null),null);
  for(const bad of [undefined,null,[],'x',{},{version:2,index:0},{version:1,index:-1},{version:1,index:1.5},{version:1}])
    assert.equal(normalizeFirstSteps(bad),null,JSON.stringify(bad));
  assert.deepEqual(normalizeFirstSteps({version:1,index:99,counts:{catch:-3,other:7}}),{version:1,index:FIRST_STEP_GOALS.length,counts:{catch:0}});
  assert.deepEqual(normalizeFirstSteps({version:1,index:1,counts:{catch:1e12}}).counts,{catch:9999});
  const state=createFirstSteps();
  assert.equal(recordFirstStep(state,'train',1),state,'an unknown kind changes nothing');
  assert.equal(recordFirstStep(state,'catch',0),state);
});

test('only a game a player started carries the line; it waits out the guided session and survives a reload',async t=>{
  const {app,storage}=fixture(t);
  await app.newGame({trainerName:'Test',eggName:'Egg'});app.save();
  assert.deepEqual(saved(storage).progression.firstSteps,{version:1,index:0,counts:{catch:0}});
  assert.equal(app.getFirstSteps().id,'FIRST_BATTLE','before the guide is offered the ranch may show it');
  app.offerInteractiveTutorial();
  assert.equal(app.getFirstSteps(),null,'the invitation is up');
  await app.chooseInteractiveTutorial(true);
  assert.equal(app.getFirstSteps(),null,'the guided session is on');
  assert.deepEqual(saved(storage).progression.firstSteps,{version:1,index:0,counts:{catch:0}},'the session keeps the slice');
  await app.exitInteractiveTutorial(app.getInteractiveTutorial().checkpoint);
  assert.deepEqual(app.getFirstSteps(),{index:0,total:FIRST_STEP_GOALS.length,id:'FIRST_BATTLE',go:'JOURNEY',count:0,target:1});
  assert.deepEqual(saved(storage).progression.firstSteps,{version:1,index:0,counts:{catch:0}});
  await app.dispose();
  const again=fixture(t,storage).app;await again.continueGame();
  assert.equal(again.getFirstSteps().id,'FIRST_BATTLE');
});

test('declining the guide still shows the line; a bare harness game and an older save show none',async t=>{
  const declined=fixture(t);
  await declined.app.newGame({trainerName:'Test',eggName:'Egg'});declined.app.offerInteractiveTutorial();
  await declined.app.chooseInteractiveTutorial(false);
  assert.equal(declined.app.getFirstSteps().id,'FIRST_BATTLE');
  const bare=fixture(t);await bare.app.newGame();bare.app.save();
  assert.equal(bare.app.getFirstSteps(),null);assert.equal('firstSteps' in saved(bare.storage).progression,false);
  // An older save: the same game with the slice taken out.
  const older=saved(declined.storage);delete older.progression.firstSteps;
  await declined.app.dispose();declined.storage.setItem(KEY,JSON.stringify(older));
  const next=fixture(t,declined.storage).app;await next.continueGame();
  assert.equal(next.getFirstSteps(),null);next.save();
  assert.equal('firstSteps' in saved(declined.storage).progression,false,'an older game never grows a line');
});

test('the guided session hands over what was done exactly once',async t=>{
  const {app}=fixture(t);
  await app.newGame({trainerName:'Test',eggName:'Egg'});app.offerInteractiveTutorial();await app.chooseInteractiveTutorial(true);
  assert.equal(app.consumeTutorialGraduation(),null);
  for(let i=0;i<2;i++)app.acknowledgeInteractiveTutorial(app.getInteractiveTutorial().checkpoint);
  for(let i=0;i<10&&app.getInteractiveTutorial().checkpoint.stage==='raising-hatch';i++)app.advanceRaisingPresentation({frames:60});
  assert.equal(app.getInteractiveTutorial().checkpoint.stage,'raising-hatched');
  await app.exitInteractiveTutorial(app.getInteractiveTutorial().checkpoint);
  const notice=app.consumeTutorialGraduation();
  assert.deepEqual({hatched:notice.hatched,fed:notice.fed,trained:notice.trained,caught:notice.caught,completed:notice.completed,caughtSpeciesId:notice.caughtSpeciesId},
    {hatched:true,fed:false,trained:false,caught:false,completed:false,caughtSpeciesId:null});
  assert.equal(notice.ownSpeciesId,app.getCreature().speciesId);
  assert.equal(app.consumeTutorialGraduation(),null,'read once');
});
