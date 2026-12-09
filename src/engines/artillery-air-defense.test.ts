import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTILLERY_AIR_DEFENSE_INTERCEPT_MS, activateArtilleryAirDefense, consumeArtilleryAirDefenseShot, createArtilleryGame, fireArtilleryShot, getArtilleryAirDefense, nextArtilleryRound, resolveArtilleryDroneInterception, skipArtilleryTurn, terrainHeight, type ArtilleryAim } from './artillery';
const flat=(practice=false)=> { const state=createArtilleryGame({players:2,humanCount:2,rules:{practice},scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}}); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };
const miss:ArtilleryAim={angle:45,power:100,weapon:'shell'};

test('arming defense allows a shot and expires after four completed turns including activation turn',()=>{
 const state=flat(),before=JSON.stringify(state);let armed=activateArtilleryAirDefense(state,0);
 assert.equal(ARTILLERY_AIR_DEFENSE_INTERCEPT_MS,2400);assert.equal(armed.turn,0);assert.equal(armed.current,0);assert.equal(armed.revision,1);
 assert.equal(armed.tanks[0].airDefenseCharges,0);assert.equal(armed.tanks[0].airDefenseTurns,4);assert.equal(JSON.stringify(state),before);
 assert.throws(()=>activateArtilleryAirDefense(armed));assert.throws(()=>activateArtilleryAirDefense(armed,0));
 armed=fireArtilleryShot(armed,miss).state;assert.equal(armed.tanks[0].airDefenseTurns,3);assert.equal(getArtilleryAirDefense(armed)?.id,0);
 armed=skipArtilleryTurn(armed);assert.equal(armed.tanks[0].airDefenseTurns,2);
 armed=skipArtilleryTurn(armed);assert.equal(armed.tanks[0].airDefenseTurns,1);
 armed=skipArtilleryTurn(armed);assert.equal(armed.tanks[0].airDefenseTurns,0);assert.equal(getArtilleryAirDefense(armed),undefined);
 armed.phase='over';const fresh=nextArtilleryRound(armed);assert.ok(fresh.tanks.every(t=>t.airDefenseTurns===0&&t.airDefenseCharges===1));
});

test('only active living enemy defense intercepts a drone, never self or allies',()=>{
 const state=createArtilleryGame({players:4,humanCount:4,teamMode:true,scene:{seed:1,obstacles:0}});
 state.tanks[0].airDefenseTurns=4;state.tanks[0].airDefenseAmmo=2;state.tanks[2].airDefenseTurns=4;state.tanks[2].airDefenseAmmo=2;assert.equal(getArtilleryAirDefense(state),undefined);
 state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;assert.equal(getArtilleryAirDefense(state)?.id,1);
 state.tanks[1].hp=0;assert.equal(getArtilleryAirDefense(state),undefined);
 state.tanks[3].airDefenseTurns=1;state.tanks[3].airDefenseAmmo=2;assert.equal(getArtilleryAirDefense(state)?.id,3);
});

test('interception before release spends Hellfire and the turn, creates grounded wreckage, and preserves HP',()=>{
 const state=flat();state.tanks[1].airDefenseTurns=3;state.tanks[1].airDefenseAmmo=2;
 const before=JSON.stringify(state),result=resolveArtilleryDroneInterception(state,{x:900,y:60},true,state.revision);
 assert.equal(result.tanks[0].ammo.hellfire,0);assert.equal(result.current,1);assert.equal(result.turn,1);assert.equal(result.revision,1);
 assert.equal(result.tanks[1].airDefenseTurns,2);assert.deepEqual(result.tanks.map(t=>t.hp),state.tanks.map(t=>t.hp));
 const wreckage=result.obstacles[0];assert.equal(wreckage.kind,'wreckage');assert.equal(wreckage.hp,25);assert.equal(wreckage.width,30);assert.equal(wreckage.height,14);
 assert.equal(wreckage.y+14,terrainHeight(result.terrain,900));assert.equal(JSON.stringify(state),before);
 assert.match(result.lastTurnMessage!,/before missile release/);
 assert.throws(()=>resolveArtilleryDroneInterception(flat(),{x:900,y:60}));
 assert.throws(()=>resolveArtilleryDroneInterception(state,{x:NaN,y:60}));
});

test('a released missile keeps its resolved turn and damage when later wreckage is applied',()=>{
 const state=flat();state.tanks[1].airDefenseTurns=3;state.tanks[1].airDefenseAmmo=2;
 const fired=fireArtilleryShot(state,{angle:90,power:50,weapon:'hellfire',target:{x:900,y:356},droneOrigin:{x:800,y:60}}).state;
 const crashed=resolveArtilleryDroneInterception(fired,{x:1100,y:60},false);
 assert.equal(crashed.turn,fired.turn);assert.equal(crashed.current,fired.current);assert.deepEqual(crashed.tanks,fired.tanks);assert.equal(crashed.revision,fired.revision+1);
 assert.equal(crashed.obstacles[0].x,985);assert.deepEqual(crashed.terrain,fired.terrain);
 fired.phase='over';assert.doesNotThrow(()=>resolveArtilleryDroneInterception(fired,{x:-40,y:60},false));
});

test('practice permits repeated defense activation and interception keeps unlimited Hellfire',()=>{
 let state=flat(true);state=activateArtilleryAirDefense(state);state=activateArtilleryAirDefense(state);
 assert.equal(state.tanks[0].airDefenseCharges,1);state.tanks[1].airDefenseTurns=2;state.tanks[1].airDefenseAmmo=2;state.tanks[0].ammo.hellfire=0;
 assert.equal(resolveArtilleryDroneInterception(state,{x:900,y:60}).tanks[0].ammo.hellfire,0);
});

test('drone wreckage persists across turns and can be reduced to rubble then cleared',()=>{
 const state=flat();state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;
 state.tanks[1].x=300;let crashed=resolveArtilleryDroneInterception(state,{x:220,y:60});crashed=skipArtilleryTurn(crashed);
 assert.equal(crashed.obstacles[0].kind,'wreckage');assert.equal(crashed.obstacles[0].hp,25);
 for(const kind of ['wreckage','rubble']) {
  crashed.current=0;crashed.tanks[0].hp=10000;crashed.tanks[1].hp=10000;crashed.rules.practice=true;
  let hit:ReturnType<typeof fireArtilleryShot> | undefined;
  for(let angle=5;angle<=85&&!hit;angle+=5)for(let power=10;power<=100&&!hit;power+=5){
   const result=fireArtilleryShot(crashed,{angle,power,weapon:'heavy'});
   if(kind==='wreckage'?result.state.obstacles[0].kind==='rubble':result.state.obstacles[0].hp===0)hit=result;
  }
  assert.ok(hit,kind);crashed=hit.state;
 }
 assert.equal(crashed.obstacles[0].hp,0);
});

 test('two launched interceptors deplete an activation without changing its four-turn lifetime',()=>{
 let state=activateArtilleryAirDefense(flat());state.current=1;
 assert.equal(state.tanks[0].airDefenseAmmo,2);state=consumeArtilleryAirDefenseShot(state,0);assert.equal(state.tanks[0].airDefenseAmmo,1);
 state=consumeArtilleryAirDefenseShot(state,0);assert.equal(state.tanks[0].airDefenseAmmo,0);assert.equal(state.tanks[0].airDefenseTurns,4);assert.equal(getArtilleryAirDefense(state),undefined);assert.throws(()=>consumeArtilleryAirDefenseShot(state,0));
 });
 test('local defense protects nearby teammates but never an unrelated FFA tank',()=>{
 const s=createArtilleryGame({players:4,humanCount:4,teamMode:true,scene:{seed:1,obstacles:0}});
 s.tanks.forEach((t,i)=>{t.x=[100,600,300,800][i];t.y=391;});s.tanks[1].airDefenseTurns=4;s.tanks[1].airDefenseAmmo=2;
 assert.equal(getArtilleryAirDefense(s,{x:800,y:60},'drone')?.id,1);
 assert.equal(getArtilleryAirDefense(s,{x:100,y:60},'drone'),undefined);
 s.teamMode=false;assert.equal(getArtilleryAirDefense(s,{x:800,y:60},'drone'),undefined);
 assert.equal(getArtilleryAirDefense(s,{x:600,y:60},'drone')?.id,1);
 s.teamMode=true;s.tanks[3].x=850;assert.equal(getArtilleryAirDefense(s,{x:850,y:60},'drone'),undefined);
 });

 test('reserved last interceptor resolves a drone without consuming another shot',()=>{
 const initial=flat();initial.tanks[1].airDefenseTurns=4;initial.tanks[1].airDefenseAmmo=1;
 const reserved=consumeArtilleryAirDefenseShot(initial,1);
 const result=resolveArtilleryDroneInterception(reserved,{x:900,y:60},true,reserved.revision,true);
 assert.equal(result.tanks[1].airDefenseAmmo,0);assert.equal(result.tanks[0].ammo.hellfire,0);assert.equal(result.turn,1);
 });
