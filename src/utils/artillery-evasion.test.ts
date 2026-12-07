import assert from 'node:assert/strict';
import test from 'node:test';
import { createArtilleryGame } from '../engines/artillery';
import { boardEvasionFrame, type BoardShot } from '../components/games/artillery/ArtilleryBoard.types';
const state=()=>createArtilleryGame({players:2,humanCount:2,scene:{hillHeight:0,roughness:0,obstacles:0}});
const shot=(weapon:BoardShot['weapon']='shell'):BoardShot=>({weapon,path:Array.from({length:101},(_,x)=>({x,y:100})),explosions:[],evasions:[{tankId:0,from:{x:100,y:356},to:{x:140,y:356},pathIndex:0,triggerIndex:50,triggerProgress:.5}]});
test('dodge visuals wait for detection and use recorded endpoints without applying movement twice',()=>{
 const game=state(),trace=shot();game.tanks[0].x=140;
 assert.equal(boardEvasionFrame(game,trace,.2).state.tanks[0].x,100);
 const moving=boardEvasionFrame(game,trace,.42);assert.ok(moving.state.tanks[0].x>100&&moving.state.tanks[0].x<140);assert.match(moving.description,/Dodge:/);
 assert.equal(boardEvasionFrame(game,trace,1).state.tanks[0].x,140);
});
test('burrowing bunker detection waits until its underground animation reaches the trigger',()=>{
 const trace=shot('bunker');trace.burrowStart={x:40,y:100};trace.burrowStartIndex=40;trace.evasions![0].triggerIndex=70;trace.evasions![0].triggerProgress=.7;
 assert.equal(boardEvasionFrame(state(),trace,.5).state.tanks[0].x,100);
 assert.ok(boardEvasionFrame(state(),trace,.6).state.tanks[0].x>100);
 assert.equal(boardEvasionFrame(state(),trace,.73).state.tanks[0].x,140);
});
test('reduced motion jumps at detection rather than before the projectile arrives',()=>{
 const trace=shot('emp');assert.equal(boardEvasionFrame(state(),trace,.2,true).state.tanks[0].x,100);assert.equal(boardEvasionFrame(state(),trace,.3,true).state.tanks[0].x,140);
});
