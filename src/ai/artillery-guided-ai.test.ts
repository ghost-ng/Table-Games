import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseArtilleryShot, shouldActivateArtilleryAirDefense } from './artillery-ai';
import { createArtilleryGame, fireArtilleryShot, ARTILLERY_WEAPON_ORDER } from '../engines/artillery';
function battlefield(){
 const state=createArtilleryGame({players:2,humanCount:0,scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}});
 state.moonFallen=true;state.obstacles=[];state.terrain.fill(400);state.baselineTerrain.fill(400);
 state.tanks.forEach((tank,i)=>{tank.x=100+i*500;tank.y=391;for(const weapon of ARTILLERY_WEAPON_ORDER)if(weapon!=='shell')tank.ammo[weapon]=0;});
 state.tanks[0].ammo.guided=2;return state;
}
test('AI considers guided missiles as targeted support and chooses a damaging legal shot',()=>{
 const state=battlefield(),before=JSON.stringify(state),aim=chooseArtilleryShot(state,'hard',()=>.5);
 assert.equal(aim.weapon,'guided');assert.deepEqual(aim.target,{x:600,y:391});
 assert.ok(fireArtilleryShot(state,aim).state.tanks[1].hp<state.tanks[1].hp);
 assert.equal(JSON.stringify(state),before);
});
test('AI excludes guided missiles when EMP locked or ammunition is exhausted',()=>{
 for(const disabled of ['emp','ammo']){
  const state=battlefield();if(disabled==='emp')state.tanks[0].empTurns=2;else state.tanks[0].ammo.guided=0;
  assert.notEqual(chooseArtilleryShot(state,'hard',()=>.5).weapon,'guided');
 }
});

test('AI arms air defense against guided-only threats without reading concealed enemy defenses',()=>{
 const state=battlefield();state.current=1;assert.equal(shouldActivateArtilleryAirDefense(state),true);
 state.tanks[0].empTurns=2;assert.equal(shouldActivateArtilleryAirDefense(state),false);state.tanks[0].empTurns=0;
 state.current=0;const aim=chooseArtilleryShot(state,'hard',()=>.5);state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;
 assert.deepEqual(chooseArtilleryShot(state,'hard',()=>.5),aim);
});

test('AI replenishes exhausted interceptors in practice but preserves remaining rounds',()=>{
 const state=battlefield();state.current=1;state.rules.practice=true;
 const actor=state.tanks[1];actor.airDefenseTurns=3;actor.airDefenseAmmo=2;
 assert.equal(shouldActivateArtilleryAirDefense(state),false);
 actor.airDefenseAmmo=1;assert.equal(shouldActivateArtilleryAirDefense(state),false);
 actor.airDefenseAmmo=0;assert.equal(shouldActivateArtilleryAirDefense(state),true);
 state.rules.practice=false;actor.airDefenseCharges=0;
 assert.equal(shouldActivateArtilleryAirDefense(state),false);
});
