import assert from 'node:assert/strict';
import test from 'node:test';
import { artilleryTankContact, createArtilleryGame, traceShot, fireArtilleryShot, getArtilleryDronePosition, settleArtilleryObstacle } from './artillery';
const flat = () => { const state=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,hillHeight:0,roughness:0,obstacles:0,wind:0}}); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };
test('new payload ammo is finite and consumed once',()=>{ for(const weapon of ['bunker','shellshock','hellfire'] as const){ const state=flat(); assert.equal(state.tanks[0].ammo[weapon],weapon==='hellfire'?1:2); const aim={angle:45,power:50,weapon,target:{x:700,y:350}}; const result=fireArtilleryShot(state,aim,0); assert.equal(result.state.tanks[0].ammo[weapon],state.tanks[0].ammo[weapon]-1); assert.throws(()=>fireArtilleryShot(result.state,aim,0)); }});
test('Hellfire rejects missing and nonfinite targets and invalid drone origins',()=>{const state=flat(); const aim={angle:45,power:50,weapon:'hellfire' as const}; for(const target of [undefined,{x:NaN,y:200},{x:1001,y:200},{x:500,y:-1}]) assert.throws(()=>traceShot(state,{...aim,target})); assert.throws(()=>traceShot(state,{...aim,target:{x:500,y:350},droneOrigin:{x:-51,y:60}}));});
test('drone finishes one seed-independent flyover and stays beyond the right edge',()=>{const state=flat(); assert.deepEqual(getArtilleryDronePosition(state,-1),{x:-40,y:60}); assert.deepEqual(getArtilleryDronePosition(state,4),{x:500,y:60}); for(const t of [8,9,30,1000]) assert.deepEqual(getArtilleryDronePosition(state,t),{x:1040,y:60}); state.scene.seed=999;assert.equal(getArtilleryDronePosition(state,4).x,500);});
test('Bunker burrows deeply into ground while Drill retains its depth',()=>{const state=flat(); const aim={angle:45,power:40};const bunker=traceShot(state,{...aim,weapon:'bunker'}),drill=traceShot(state,{...aim,weapon:'drill'});assert.equal(bunker.burrowStart?.y,365);assert.equal(bunker.explosions[0].y,495);assert.equal(drill.explosions[0].y,410);assert.equal(bunker.explosions[0].radius,48);});
test('Shell Shock splits above ground into five physical child paths',()=>{const state=flat(); const shot=traceShot(state,{angle:60,power:50,weapon:'shellshock'});assert.ok(shot.splitPoint && shot.splitPoint.y<365);assert.equal(shot.paths?.length,5);assert.equal(shot.explosions.length,5);for(const path of shot.paths!) assert.deepEqual(path.slice(0,shot.splitIndex!+1),shot.path.slice(0,shot.splitIndex!+1));assert.ok(shot.explosions.every(e=>e.radius===17&&e.x>=0&&e.x<=1000));});
test('tall building stays above scene top and retains grounded base',()=>{const state=flat();state.terrain.fill(190);const o=settleArtilleryObstacle({id:0,kind:'building',x:500,y:0,width:50,height:240,hp:60,maxHp:60},state.terrain); assert.ok(o.y>=0);assert.equal(o.y+o.height,190);});
test('Hellfire dives precisely from a clear release point and limits its turn',()=>{
 const state=flat(),target={x:700,y:356},origin={x:600,y:60};state.tanks[1].x=700;
 const shot=traceShot(state,{angle:90,power:50,weapon:'hellfire',target,droneOrigin:origin});
 assert.ok(shot.path[1].y>origin.y);assert.ok(artilleryTankContact(state.tanks[1],shot.explosions[0],shot.explosions[0]));
 const headings=shot.path.slice(1,-1).map((p,i)=>Math.atan2(p.y-shot.path[i].y,p.x-shot.path[i].x));
 const turns=headings.slice(1).map((h,i)=>Math.abs(h-headings[i]));assert.ok(turns.reduce((a,b)=>a+b,0)<=55*Math.PI/180+1e-7);
 target.x=0;origin.x=0;assert.equal(shot.target?.x,700);assert.equal(shot.droneOrigin?.x,600);
});
test('Hellfire release timing can hit cover, clear it, or miss after passing the target',()=>{
 const state=flat();state.tanks[1].x=700;state.obstacles=[{id:0,kind:'building',x:400,y:150,width:70,height:215,hp:60,maxHp:60}];
 const aim={angle:90,power:50,weapon:'hellfire' as const,target:{x:700,y:356}};
 const early=traceShot(state,{...aim,droneOrigin:{x:100,y:60}});assert.ok(early.explosions[0].x>=365&&early.explosions[0].x<=435);
 const timely=fireArtilleryShot(state,{...aim,droneOrigin:{x:600,y:60}});assert.ok(timely.state.tanks[1].hp<state.tanks[1].hp);
 const late=fireArtilleryShot(state,{...aim,droneOrigin:{x:950,y:60}});assert.equal(late.state.tanks[1].hp,state.tanks[1].hp);
});
test('cover intercepts Shell Shock before split and Bunker penetrates cover without splitting',()=>{
  const state=flat();state.obstacles=[{id:0,kind:'building',x:170,y:160,width:35,height:205,hp:60,maxHp:60}];
  const aim={angle:45,power:50};const shock=traceShot(state,{...aim,weapon:'shellshock'});assert.equal(shock.splitPoint,undefined);assert.equal(shock.explosions.length,1);assert.ok(shock.explosions[0].y<365);
  const bunker=traceShot(state,{...aim,weapon:'bunker'});assert.ok(bunker.burrowStart);assert.ok(bunker.explosions[0].x>bunker.burrowStart!.x);assert.equal(bunker.explosions[0].y-bunker.burrowStart!.y,130);
});
test('low Shell Shock arcs split at apex and direct Bunker tank hits detonate immediately',()=>{
  const state=flat(),aim={angle:5,power:30};const shock=traceShot(state,{...aim,weapon:'shellshock'});assert.ok(shock.splitPoint);assert.ok(shock.splitPoint!.y<365);assert.equal(shock.paths?.length,5);
  const path=traceShot(state,{angle:45,power:50,weapon:'shell'}).path;const p=path[10];state.tanks[1].x=p.x;state.tanks[1].y=p.y;
  const hit=traceShot(state,{angle:45,power:50,weapon:'bunker'});assert.equal(hit.burrowStart,undefined);assert.ok(artilleryTankContact(state.tanks[1],hit.explosions[0],hit.explosions[0]));
});

test('Bunker Buster direct hits have reduced health damage',()=>{
 const state=flat();const aim={angle:45,power:50};const point=traceShot(state,{...aim,weapon:'shell'}).path[10];
 state.tanks[1].x=point.x;state.tanks[1].y=point.y;
 const result=fireArtilleryShot(state,{...aim,weapon:'bunker'});
 assert.equal(state.tanks[1].hp-result.state.tanks[1].hp,40); // 28 blast + at most 12 collapse damage
});
