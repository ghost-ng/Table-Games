import assert from 'node:assert/strict';
import test from 'node:test';
import { createArtilleryGame, moveArtilleryTank, fireArtilleryShot, settleArtilleryObstacle, type ArtilleryState } from './artillery';
import { createStructureSupports } from './artillery-materials';
function bridgeMap():ArtilleryState {
 const state=createArtilleryGame({players:2,humanCount:1,scene:{obstacles:0,wind:0}});
 state.terrain.fill(400);state.baselineTerrain.fill(400);state.tanks[0].x=145;state.tanks[0].y=301;state.tanks[1].x=900;state.tanks[1].y=391;
 state.obstacles=[{id:0,kind:'bridge',material:'metal',x:200,y:300,width:100,height:100,hp:300,maxHp:300,supports:createStructureSupports({kind:'bridge'})}];
 return state;
}
test('a tank enters a reachable bridge deck and crosses above the valley using normal fuel',()=>{
 const state=bridgeMap();
 for(let i=0;i<=30;i++){state.terrain[i]=310;state.baselineTerrain[i]=310;}
 const moved=moveArtilleryTank(state,1,40);
 assert.equal(moved.tanks[0].x,185);assert.equal(moved.tanks[0].y,301);assert.equal(moved.tanks[0].fuel,60);assert.equal(moved.movementUsed,40);
 assert.equal(moveArtilleryTank(moved,1,20),moved);
});
test('ground-level tanks cannot teleport onto a raised bridge and its supports still block',()=>{
 const state=bridgeMap();state.tanks[0].y=391;state.tanks[0].x=130;
 const moved=moveArtilleryTank(state,1,40);
 assert.ok(moved.tanks[0].x<150);assert.equal(moved.tanks[0].y,391);
 state.tanks[0].x=200;
 const beneath=moveArtilleryTank(state,1,5);assert.equal(beneath.tanks[0].y,391);
});
test('bridge settling samples feet and leaves an eroded opening spanned',()=>{
 const state=bridgeMap();state.terrain.fill(500);
 for(let i=30;i<=34;i++)state.terrain[i]=400;
 for(let i=46;i<=50;i++)state.terrain[i]=400;
 assert.equal(settleArtilleryObstacle(state.obstacles[0],state.terrain).y,300);
});
test('surviving bridges keep tanks on their deck after a remote shot',()=>{
 const state=bridgeMap();state.tanks[0].x=200;
 const result=fireArtilleryShot(state,{angle:45,power:100,weapon:'shell'});
 assert.equal(result.state.obstacles[0].kind,'bridge');assert.equal(result.state.tanks[0].y,301);
});
test('a collapsed supporting bridge drops a tank to terrain with fall damage',()=>{
 const state=bridgeMap();state.tanks[0].x=100;state.tanks[0].y=391;
 state.tanks[1].x=225;state.tanks[1].y=301;
 const result=fireArtilleryShot(state,{angle:5,power:50,weapon:'heavy'});
 assert.equal(result.state.obstacles[0].kind,'rubble');
 assert.equal(result.state.tanks[1].y,391);assert.equal(result.state.tanks[1].hp,108);
});
