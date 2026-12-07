import assert from 'node:assert/strict';
import test from 'node:test';
import { activateShield, createArtilleryGame, fireArtilleryShot, nextArtilleryRound, resolveArtilleryDroneInterception, skipArtilleryTurn } from './artillery';
const flat=()=>createArtilleryGame({players:2,humanCount:2,scene:{seed:1,obstacles:0,wind:0,hillHeight:0,roughness:0}});
const miss={angle:45,power:100,weapon:'shell' as const};

test('shield activation preserves the turn and shield expires after five completed turns',()=>{
 const initial=flat(),before=JSON.stringify(initial);let state=activateShield(initial,0);
 assert.equal(state.turn,0);assert.equal(state.current,0);assert.equal(state.revision,1);
 assert.equal(state.tanks[0].shieldTurns,5);assert.equal(state.tanks[0].shield,50);assert.equal(JSON.stringify(initial),before);
 for(let count=4;count>=0;count--) {
  state=count%2===0?fireArtilleryShot(state,miss).state:skipArtilleryTurn(state);
  assert.equal(state.tanks[0].shieldTurns,count);assert.equal(state.tanks[0].shield,count*10);
 }
 assert.equal(state.tanks[0].hp,150);assert.throws(()=>activateShield({...state,current:0}));
 state.phase='over';const fresh=nextArtilleryRound(state);
 assert.ok(fresh.tanks.every(t=>t.shield===0&&t.shieldTurns===0&&t.shieldCharges===1));
});

test('shield still absorbs the fifth completed turn attack before its remaining points expire',()=>{
 let state=activateShield(flat());for(let i=0;i<4;i++)state=skipArtilleryTurn(state);
 assert.equal(state.tanks[0].shieldTurns,1);
 const result=fireArtilleryShot(state,{angle:90,power:10,weapon:'shell'}).state;
 assert.equal(result.tanks[0].hp,122);assert.equal(result.tanks[0].shield,0);assert.equal(result.tanks[0].shieldTurns,0);
});

test('damage breaking the shield clears its remaining turn counter immediately',()=>{
 const state=activateShield(flat());
 const result=fireArtilleryShot(state,{angle:90,power:10,weapon:'heavy'}).state;
 assert.equal(result.tanks[0].shield,0);assert.equal(result.tanks[0].shieldTurns,0);assert.equal(result.tanks[0].hp,136);
});

test('shield damage and ten-point turn decay add together without restoring energy',()=>{
 const state=activateShield(flat());
 const damaged=fireArtilleryShot(state,{angle:90,power:10,weapon:'shell'}).state;
 assert.equal(damaged.tanks[0].hp,150);assert.equal(damaged.tanks[0].shield,2);assert.equal(damaged.tanks[0].shieldTurns,4);
 const expired=skipArtilleryTurn(damaged);
 assert.equal(expired.tanks[0].shield,0);assert.equal(expired.tanks[0].shieldTurns,0);assert.equal(expired.tanks[0].hp,150);
 assert.equal(skipArtilleryTurn(expired).tanks[0].shield,0);
});

test('EMP immunity lasts through the fifth shield turn and ends when it expires',()=>{
 let state=activateShield(flat());state.tanks[1].x=140;
 for(let i=0;i<4;i++)state=skipArtilleryTurn(state);
 state.current=1;
 const emp={angle:90,power:10,weapon:'emp' as const},protectedResult=fireArtilleryShot(state,emp).state;
 assert.equal(protectedResult.tanks[0].hp,150);assert.equal(protectedResult.tanks[0].empTurns,0);assert.equal(protectedResult.tanks[0].shieldTurns,0);
 protectedResult.current=1;
 const exposed=fireArtilleryShot(protectedResult,emp).state;
 assert.ok(exposed.tanks[0].hp<150);assert.equal(exposed.tanks[0].empTurns,3);
});

test('cancelled drone turn expires shields once; post-release wreckage does not spend another turn',()=>{
 let state=activateShield(flat());state=skipArtilleryTurn(state);state=skipArtilleryTurn(state);state=skipArtilleryTurn(state);state=skipArtilleryTurn(state);
 state.tanks[1].airDefenseTurns=2;
 const cancelled=resolveArtilleryDroneInterception(state,{x:400,y:60});assert.equal(cancelled.tanks[0].shield,0);assert.equal(cancelled.tanks[0].shieldTurns,0);
 const armed=activateShield(flat()),crashed=resolveArtilleryDroneInterception(armed,{x:400,y:60},false);
 assert.equal(crashed.tanks[0].shieldTurns,5);assert.equal(crashed.tanks[0].shield,50);assert.equal(crashed.turn,armed.turn);
});
