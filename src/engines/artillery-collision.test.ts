import assert from 'node:assert/strict';
import test from 'node:test';
import { artilleryTankContact, createArtilleryGame, traceShot, fireArtilleryShot, type ArtilleryAim } from './artillery';
const flat = () => { const state=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,hillHeight:0,roughness:0,wind:0,obstacles:0}}); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };

test('fast sweeps hit visible barrels and turret domes even when both endpoints miss', () => {
  const tank = flat().tanks[1];
  for (const angle of [48,132]) {
    const radians = angle*Math.PI/180, x=tank.x+Math.cos(radians)*23, y=tank.y-11-Math.sin(radians)*23;
    assert.equal(artilleryTankContact(tank,{x:x-100,y},{x:x-100,y},angle),null);
    assert.equal(artilleryTankContact(tank,{x:x+100,y},{x:x+100,y},angle),null);
    const hit=artilleryTankContact(tank,{x:x-100,y},{x:x+100,y},angle);
    assert.ok(hit); assert.ok(Math.hypot(hit.x-tank.x,hit.y-tank.y)>13);
    assert.equal(artilleryTankContact(tank,{x:x-100,y:tank.y-40},{x:x+100,y:tank.y-40},angle),null);
  }
  assert.ok(artilleryTankContact(tank,{x:tank.x,y:tank.y-100},{x:tank.x,y:tank.y-16},90));
  tank.hp=0; assert.equal(artilleryTankContact(tank,{x:tank.x-100,y:tank.y},{x:tank.x+100,y:tank.y}),null);
});

test('airstrike intercepts the outer barrel instead of passing through above the old hull circle', () => {
  const state=flat(); state.airstrike.unlocked=true;
  const aim:ArtilleryAim={angle:45,power:50,weapon:'airstrike'};
  const x=traceShot(state,aim).paths![2][0].x;
  state.tanks[1].x=x+16;
  const shot=traceShot(state,aim), impact=shot.explosions[2];
  assert.ok(impact.y<state.tanks[1].y-24); assert.ok(Math.hypot(impact.x-state.tanks[1].x,impact.y-state.tanks[1].y)>13);
  // The separate focused follow-up may also catch this tank; the first barrel hit must count.
  assert.ok(fireArtilleryShot(state,aim).state.tanks[1].hp<=114);
});

test('shell, burst, EMP, Hellfire and Shell Shock flights collide with exposed tank barrels', () => {
  for (const weapon of ['shell','burst','emp','hellfire','shellshock'] as const) {
    const state=flat(), aim:ArtilleryAim={angle:45,power:40,weapon,target:{x:650,y:365},droneOrigin:{x:300,y:60}};
    const original=traceShot(state,aim), path=original.paths?.[0] ?? original.path;
    const point=path.find((p,i)=>i>3 && p.x>180 && p.x<800 && p.y>100 && p.y<300 && (!original.splitPoint || i>(original.splitIndex ?? 0)));
    assert.ok(point,weapon);
    // Position a barrel's outer portion directly in the unimpeded flight.
    const angle=point.x<500?48:132, radians=angle*Math.PI/180;
    state.tanks[1].x=point.x-Math.cos(radians)*23; state.tanks[1].y=point.y+11+Math.sin(radians)*23;
    const result=traceShot(state,aim);
    assert.ok(result.explosions.some(hit=>artilleryTankContact(state.tanks[1],hit,hit)!==null),weapon);
  }
});

test('launching through the firing barrel does not cause immediate self-collision', () => {
  for(const angle of [5,45,90,135,175]) {
    const state=flat(), shot=traceShot(state,{angle,power:100,weapon:'shell'});
    assert.ok(shot.path.length>5, String(angle));
    assert.ok(shot.path.some(point=>Math.hypot(point.x-shot.path[0].x,point.y-shot.path[0].y)>100));
  }
});

test('low-power steep shots start beyond the muzzle and only collide with self on their return', () => {
  for(let angle=5;angle<=175;angle+=5) {
    const state=flat(),shot=traceShot(state,{angle,power:10,weapon:'shell'}),start=shot.path[0];
    assert.equal(artilleryTankContact(state.tanks[0],start,start,angle),null,String(angle));
    assert.ok(shot.path.some(point=>point.y<start.y),String(angle));
    if(angle>=60&&angle<=120) {
      const lowest=Math.min(...shot.path.map(point=>point.y));
      assert.ok(lowest<start.y-8,String(angle));
    }
  }
  const state=flat(),shot=traceShot(state,{angle:90,power:10,weapon:'shell'}),impact=shot.explosions[0];
  assert.ok(artilleryTankContact(state.tanks[0],impact,impact,90));
  assert.ok(impact.y>Math.min(...shot.path.map(point=>point.y))+10);
});
