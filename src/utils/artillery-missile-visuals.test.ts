import assert from 'node:assert/strict';
import test from 'node:test';
import {airstrikeWarningFrame,missileHeading} from './artillery-missile-visuals';
import {createShotPlayback,shotDisplayFrame} from './artillery-animation';
import type {BoardShot} from '../components/games/artillery/ArtilleryBoard.types';

test('missiles follow the launch and return direction including vertical drops',()=>{
 assert.equal(missileHeading([{x:1,y:0},{x:1,y:10}],0),Math.PI/2);
 assert.equal(missileHeading([{x:10,y:0},{x:0,y:0}],1),Math.PI);
 assert.equal(missileHeading([{x:0,y:10},{x:0,y:0}],1),-Math.PI/2);
});
test('Airstrike warnings appear only during the final 700ms before each committed burst impact',()=>{
 const paths=Array.from({length:6},(_,i)=>Array.from({length:101},(_,j)=>({x:i*80,y:j*3})));
 const shot:BoardShot={weapon:'airstrike',path:paths[1],paths,explosions:paths.map(path=>({...path[100],radius:38}))};
 const duration=createShotPlayback(shot).durationMs;
 const firstDuration=createShotPlayback({...shot,paths:paths.slice(0,3)}).durationMs;
 for(const offset of [0,firstDuration+250]) {
  const frame=(ms:number)=>shotDisplayFrame(shot,(offset+ms)/duration);
  for(const ms of [0,728,1430,2000]) { const f=frame(ms);assert.equal(airstrikeWarningFrame(f.shot,f.progress).length,0); }
  for(const ms of [730,1000,1400,1428]) {const f=frame(ms),warnings=airstrikeWarningFrame(f.shot,f.progress);assert.equal(warnings.length,3);assert.equal(warnings[0].x,offset===0?0:240);}
 }
 assert.deepEqual(airstrikeWarningFrame(undefined,.5),[]);
 assert.deepEqual(airstrikeWarningFrame({...shot,weapon:'hellfire'},.75),[]);
});
