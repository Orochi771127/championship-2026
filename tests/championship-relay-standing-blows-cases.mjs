// Owner 2026-12-28: blows and throws that strike from where the body stands are acted out with the new drawings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PB324_MOVES } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';
import { ACTED_STANDING_MOVES, holdsIdle, samplePbMoveChoreography } from '../src/championship/presentation/dataArena/dataArenaMoveChoreography.js';
import { pbActorBody } from '../src/championship/presentation/dataArena/dataArenaPbMoveScripts.js';
import { arenaMoveBlow } from '../src/championship/presentation/dataArena/dataArenaMoveBlows.js';

const BODIES = ['species-121','species-010','species-215'];
const sample = (moveId, releasedAt, time, speciesId, angle = 0) => samplePbMoveChoreography({ speciesId, time, stagedCue:pbActorBody(moveId),
  action:{ id:7, moveId, startedAt:1, windup:.3, recovery:.4, releasedAt, angle }, body:{ id:1, facing:Math.cos(angle)>=0 ? 1 : -1, hp:100 } });

test('the twelve wind up and strike in their own drawing, to both sides',()=>{
  assert.equal(Object.keys(ACTED_STANDING_MOVES).length,12);
  for (const [moveId, instead] of Object.entries(ACTED_STANDING_MOVES)) {
    const cue = pbActorBody(moveId), release = instead ?? cue.pose.release;
    assert.ok(["melee","ranged","special"].includes(release),moveId);
    assert.equal(cue.stationaryPose,true,moveId+' still strikes from where it stands');
    assert.equal(holdsIdle(moveId,cue),false,moveId);
    for (const speciesId of BODIES) for (const angle of [0,Math.PI]) {
      assert.equal(sample(moveId,null,1.2,speciesId,angle)?.frontGesture?.pose,'charge',moveId+' winds up');
      const strike = sample(moveId,1.3,1.45,speciesId,angle)?.frontGesture;
      assert.equal(strike?.pose,release,moveId+' strikes');
      assert.equal(strike.blow ?? null,release==='melee' ? arenaMoveBlow(moveId) : null,moveId);
    }
  }
});

test('auras, buffs and vortices still stand calmly',()=>{
  const calm = PB324_MOVES.filter((m) => holdsIdle(m.id,pbActorBody(m.id))).map((m) => m.id);
  assert.ok(calm.length>=35,String(calm.length));
  assert.ok(calm.every((id) => !(id in ACTED_STANDING_MOVES)));
});
