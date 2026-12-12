import assert from 'node:assert/strict';
import {newSeries,recordRound,nextRound,nextSeed} from './series.mjs';
import {createPlayMatch,stepPlayMatch,exportPlayReplay,replayPlayRecord} from './play-model.mjs';
const fresh=newSeries();
assert.deepEqual(nextRound(fresh),fresh);
let scored=recordRound(fresh,1);
assert.equal(recordRound(scored,0),scored);
assert.deepEqual(fresh.wins,[0,0]);
assert.deepEqual(scored.wins,[0,1]);
scored=recordRound(nextRound(scored),null);
assert.deepEqual(scored.wins,[0,1]);
assert.equal(scored.done,false);
scored=recordRound(nextRound(scored),0);
assert.deepEqual(scored.wins,[1,1]);
scored=recordRound(nextRound(scored),0);
assert.equal(scored.round,4);
assert.equal(scored.done,true);
assert.deepEqual(nextRound(scored),fresh);
assert.ok(recordRound(newSeries(1),0).done);
assert.throws(()=>recordRound(fresh,2),RangeError);
for(const seed of [0,73,4294967295]){
 let progress=newSeries(), n=seed;
 for(let i=0;i<6&&!progress.done;i++){
   let {state}=createPlayMatch({seed:n,pairing:'cinder-vanta'});
   while(state.status!=='finished')state=stepPlayMatch(state,{throttle:1,steer:.3,fire:true,assist:true});
   assert.ok(replayPlayRecord(exportPlayReplay(state)).ok);
   progress=recordRound(progress,state.winner);
   if(!progress.done)progress=nextRound(progress);
   n=nextSeed(n);assert.ok(n>=0&&n<=4294967295);
 }
 assert.ok(progress.done);
}
console.log('PASS: series scoring, duplicate prevention, tied rounds, rematch, single round and three replay-verified series.');
