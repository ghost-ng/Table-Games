import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTILLERY_WEAPON_ORDER, createArtilleryGame, fireArtilleryShot, hasArtilleryWeapon, nextArtilleryRound, terrainHeight, traceShot } from './artillery';
import { chooseArtilleryShot } from '../ai/artillery-ai';
const flat = (practice=false) => createArtilleryGame({players:2,humanCount:2,rules:{practice},scene:{seed:1,hillHeight:0,roughness:0,wind:0,obstacles:0}});
const aim={angle:45,power:40,weapon:'grenade' as const};

test('grenade has a deterministic five-second fuse and 301 uniformly timed positions',()=>{
 const state=flat(), before=JSON.stringify(state), shot=traceShot(state,aim);
 assert.equal(shot.fuseDurationMs,5000);assert.equal(shot.path.length,301);assert.deepEqual(shot.paths,[shot.path]);
 assert.deepEqual(shot,traceShot(state,aim)); assert.equal(JSON.stringify(state),before);
 assert.ok(shot.path.some(p=>p.y<shot.path[0].y));assert.equal(shot.explosions.length,1);
 assert.deepEqual(shot.explosions[0],{...shot.path[300],radius:38});
 const landing=shot.path.findIndex((p,i)=>i>0&&Math.abs(p.y-(terrainHeight(state.terrain,p.x)-3))<1e-8);
 assert.ok(landing>0&&landing<300);assert.ok(shot.path[300].x>shot.path[landing].x+20);
 assert.ok(shot.path.slice(landing).every(p=>p.y===362));
});

test('solid cover stops a rolling grenade while the rest of its fuse continues',()=>{
 const state=flat(), free=traceShot(state,aim), landing=free.path.findIndex(p=>p.y===362);
 const obstacleX=free.path[landing].x+45;
 state.obstacles=[{id:0,kind:'building',x:obstacleX,y:325,width:20,height:40,hp:60,maxHp:60}];
 const shot=traceShot(state,aim), end=shot.path[300];
 assert.ok(end.x<=obstacleX);assert.ok(end.x>free.path[landing].x);
 const stopped=shot.path.findIndex((p,i)=>i>landing&&p.x===end.x&&p.y===end.y);
 assert.ok(stopped>landing&&stopped<299);assert.ok(shot.path.slice(stopped).every(p=>p.x===end.x&&p.y===end.y));
 assert.equal(shot.fuseDurationMs,5000);assert.equal(shot.path.length,301);
 assert.equal(state.obstacles[0].hp,60);assert.ok(fireArtilleryShot(state,aim).state.obstacles[0].hp<60);
 state.obstacles[0].hp=0;assert.deepEqual(traceShot(state,aim).path,free.path);
});

test('terrain slope changes grenade rolling motion and an offworld fuse misses',()=>{
 const state=flat(), level=traceShot(state,aim);
 state.terrain=state.terrain.map((height,i)=>height+Math.max(0,i*5-200)*0.1);
 const downhill=traceShot(state,aim);assert.ok(downhill.path[300].x>level.path[300].x);
 const edge=flat();edge.tanks[0].x=980;edge.tanks[1].x=500;
 const miss=traceShot(edge,{...aim,angle:10,power:100});assert.equal(miss.path.length,301);assert.equal(miss.explosions.length,0);
});

test('grenade reserves are finite, replenish next round, and stay unlimited in practice',()=>{
 const state=flat();assert.equal(ARTILLERY_WEAPON_ORDER.includes('grenade'),true);assert.equal(state.tanks[0].ammo.grenade,3);
 const result=fireArtilleryShot(state,aim).state;assert.equal(result.tanks[0].ammo.grenade,2);assert.equal(result.current,1);
 state.tanks[0].ammo.grenade=0;assert.equal(hasArtilleryWeapon(state,'grenade'),false);assert.throws(()=>fireArtilleryShot(state,aim));
 result.phase='over';assert.equal(nextArtilleryRound(result).tanks[0].ammo.grenade,3);
 const practice=flat(true);practice.tanks[0].ammo.grenade=0;assert.equal(hasArtilleryWeapon(practice,'grenade'),true);
 assert.equal(fireArtilleryShot(practice,aim).state.tanks[0].ammo.grenade,0);
});

test('AI can evaluate grenades and respects their availability',()=>{
 const state=flat(),ammo=state.tanks[0].ammo;for(const key of Object.keys(ammo) as (keyof typeof ammo)[])ammo[key]=0;
 state.tanks[0].ammo.grenade=3;const chosen=chooseArtilleryShot(state,'hard',()=>0.5);
 assert.ok(hasArtilleryWeapon(state,chosen.weapon));assert.doesNotThrow(()=>fireArtilleryShot(state,chosen));
 state.tanks[0].ammo.grenade=0;assert.notEqual(chooseArtilleryShot(state,'hard',()=>0.5).weapon,'grenade');
});

test('unobstructed low-power grenades keep rolling until the five-second fuse expires',()=>{
 for(const power of [10,20,30]) {
  const state=flat(),shot=traceShot(state,{...aim,angle:30,power});
  assert.equal(shot.path.length,301);assert.equal(shot.path[300].y,362);
  for(let i=240;i<300;i++)assert.ok(shot.path[i+1].x>shot.path[i].x,`${power}, sample ${i}`);
  assert.deepEqual(shot.explosions[0],{...shot.path[300],radius:38});
 }
});
