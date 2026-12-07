import assert from 'node:assert/strict';
import test from 'node:test';
import { createShotPlayback } from './artillery-animation';
const path=(n:number)=>Array.from({length:n},(_,i)=>({x:i*10,y:100}));
test('near and far shots advance the same number of trajectory samples per second',()=>{
 const near=createShotPlayback({weapon:'shell',path:path(11),explosions:[]});
 const far=createShotPlayback({weapon:'shell',path:path(101),explosions:[]});
 for(const ms of [14,42,98]) assert.ok(Math.abs(near.progressAt(ms)/.78*10-far.progressAt(ms)/.78*100)<1e-8);
 assert.ok(near.flightMs<far.flightMs/5);
 assert.equal(near.durationMs-near.flightMs,far.durationMs-far.flightMs);
 assert.equal(near.progressAt(near.durationMs),1);
});
test('Bunker flight scales with range while drilling and explosion durations stay unchanged',()=>{
 const near=createShotPlayback({weapon:'bunker',path:path(31),burrowStart:{x:100,y:100},burrowStartIndex:10,explosions:[]});
 const far=createShotPlayback({weapon:'bunker',path:path(121),burrowStart:{x:1000,y:100},burrowStartIndex:100,explosions:[]});
 assert.equal(near.progressAt(near.flightMs),.42);assert.equal(far.progressAt(far.flightMs),.42);
 assert.equal(near.durationMs-near.flightMs,far.durationMs-far.flightMs);
 assert.equal(near.progressAt(near.flightMs+868),.73);
});
test('all trajectories share one playback clock and empty paths finish safely',()=>{
 const shot=createShotPlayback({weapon:'burst',path:path(5),paths:[path(5),path(51)],explosions:[]});
 assert.equal(shot.flightMs,700);
 const empty=createShotPlayback({weapon:'shell',path:[],explosions:[]});assert.ok(Number.isFinite(empty.progressAt(0)));assert.equal(empty.progressAt(1e6),1);
});
test('grenade flight and rolling share a five-second fuse before the blast',()=>{
 const grenade=createShotPlayback({weapon:'grenade',fuseDurationMs:5000,path:path(301),explosions:[{x:3000,y:100,radius:38}]});
 assert.equal(grenade.flightMs,5000);
 assert.ok(grenade.progressAt(4999)<.78);
 assert.equal(grenade.progressAt(5000),.8);
 assert.equal(grenade.progressAt(grenade.durationMs),1);
});
