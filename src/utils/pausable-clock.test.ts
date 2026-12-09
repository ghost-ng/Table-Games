import assert from 'node:assert/strict';
import test from 'node:test';
import {createPausableClock} from './pausable-clock';
test('pause freezes all game deadlines and resume excludes paused wall time',()=>{
 let time=1000;const clock=createPausableClock(()=>time);const deadline=clock.now()+3000;
 time+=1000;clock.pause();time+=20000;assert.equal(clock.now(),2000);assert.equal(deadline-clock.now(),2000);clock.pause();clock.resume();assert.equal(clock.now(),2000);
 time+=500;assert.equal(clock.now(),2500);clock.pause();time+=5000;clock.resume();clock.resume();time+=1500;assert.equal(clock.now(),deadline);assert.equal(clock.paused,false);
});
