import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTILLERY_WEAPONS, ARTILLERY_WEAPON_ORDER, createArtilleryGame, fireArtilleryShot, hasArtilleryWeapon, nextArtilleryRound, terrainHeight, traceShot } from './artillery';
import { chooseArtilleryShot } from '../ai/artillery-ai';
const flat = (practice=false) => { const state=createArtilleryGame({players:2,humanCount:2,rules:{practice},scene:{seed:1,hillHeight:0,roughness:0,wind:0,obstacles:0}}); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };
const aim={angle:45,power:40,weapon:'grenade' as const};

test('grenade has a deterministic five-second fuse and 301 uniformly timed positions',()=>{
 const state=flat(), before=JSON.stringify(state), shot=traceShot(state,aim);
 assert.equal(shot.fuseDurationMs,5000);assert.equal(shot.path.length,301);assert.deepEqual(shot.paths,[shot.path]);
 assert.deepEqual(shot,traceShot(state,aim)); assert.equal(JSON.stringify(state),before);
 assert.ok(shot.path.some(p=>p.y<shot.path[0].y));assert.equal(shot.explosions.length,1);
 assert.deepEqual(shot.explosions[0],{...shot.path[300],radius:28});
 const landing=shot.path.findIndex((p,i)=>i>0&&Math.abs(p.y-(terrainHeight(state.terrain,p.x)-3))<1e-8);
 assert.ok(landing>0&&landing<300);assert.ok(shot.path[300].x>shot.path[landing].x+20);
 assert.ok(shot.path.slice(landing).every(p=>p.y===362));
});

test('solid cover ricochets a rolling grenade without resetting or shortening its fuse',()=>{
 const state=flat(),free=traceShot(state,aim),landing=free.path.findIndex(p=>p.y===362);
 const obstacleX=free.path[landing].x+45;
 state.obstacles=[{id:0,kind:'building',x:obstacleX,y:325,width:20,height:40,hp:60,maxHp:60}];
 const shot=traceShot(state,aim);
 assert.ok(shot.bounces?.length);const bounce=shot.bounces![0];
 assert.ok(shot.path.some((p,i)=>i>landing&&p.x<shot.path[i-1].x));
 assert.ok(shot.path[300].x < bounce.x-10);
 assert.ok(shot.path.every(p=>p.x<obstacleX-9));
 assert.equal(shot.fuseDurationMs,5000);assert.equal(shot.path.length,301);
 assert.deepEqual(shot.explosions[0],{...shot.path[300],radius:28});assert.equal(state.obstacles[0].hp,60);
 state.obstacles[0].hp=0;assert.deepEqual(traceShot(state,aim).path,free.path);
});

test('airborne grenades rebound from a roof and continue toward their timed explosion',()=>{
 const state=flat(),free=traceShot(state,{...aim,angle:70,power:50});
 const descent=free.path.findIndex((p,i)=>i>1&&p.y>free.path[i-1].y&&p.y>300);
 const point=free.path[descent];
 state.obstacles=[{id:0,kind:'building',x:point.x,y:point.y+5,width:40,height:365-point.y-5,hp:60,maxHp:60}];
 const shot=traceShot(state,{...aim,angle:70,power:50});assert.ok(shot.bounces?.length);
 const bounce=shot.bounces![0];assert.ok(shot.path.some((p,i)=>i>descent-10&&p.y<bounce.y-5&&p.y<shot.path[i-1].y));
 assert.equal(shot.path.length,301);assert.equal(shot.fuseDurationMs,5000);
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
  assert.deepEqual(shot.explosions[0],{...shot.path[300],radius:28});
 }
});

 test('grenade blast is28damage with28radius and decreases sharply with distance',()=>{
 assert.equal(ARTILLERY_WEAPONS.grenade.damage,28);assert.equal(ARTILLERY_WEAPONS.grenade.radius,28);
 const amounts:number[]=[];
 for(const offset of [0,25,45]){
  const state=flat(),preview=traceShot(state,aim);state.tanks[1].x=preview.explosions[0].x+offset;
  const result=fireArtilleryShot(state,aim);const blast=result.shot.explosions[0];assert.ok(blast);
  const fall=Math.floor(Math.max(0,result.state.tanks[1].y-state.tanks[1].y-20)*.6);
  amounts.push(state.tanks[1].hp-result.state.tanks[1].hp-fall);
 }
 assert.equal(amounts[0],28);assert.ok(amounts[1]>0&&amounts[1]<28);assert.equal(amounts[2],0);
 });

 test('rolling grenades rebound from80degree and nearvertical terrain faces instead of climbing',()=>{
 for(const rise of [30,150]){
 const s=flat(),shotAim={...aim,angle:30,power:30},free=traceShot(s,shotAim),land=free.path.find(p=>p.y===362)!;
 const face=Math.ceil((land.x+25)/5)*5;s.terrain=s.terrain.map((h,i)=>i*5>face?h-rise:h);
 const shot=traceShot(s,shotAim);assert.equal(shot.fuseDurationMs,5000);assert.equal(shot.path.length,301);assert.ok(shot.bounces?.length);
 assert.ok(Math.max(...shot.path.map(p=>p.x))<face+1);assert.ok(shot.path[300].x<face-5);
 }
 });
 test('grounded grenades never gain height on even gentle uphill ramps',()=>{
 for(const slope of [.05,.5,1]){
 const s=flat(),shotAim={...aim,angle:30,power:30},free=traceShot(s,shotAim),land=free.path.find(p=>p.y===362)!;
 const start=Math.ceil((land.x+10)/5)*5;s.terrain=s.terrain.map((h,i)=>h-Math.max(0,i*5-start)*slope);
 const shot=traceShot(s,shotAim),landing=shot.path.findIndex(p=>p.y===362),grounded=shot.path.slice(landing),maxX=Math.max(...grounded.map(p=>p.x));
 assert.ok(landing>0);assert.ok(grounded.every(p=>p.y>=362-1e-6));assert.ok(maxX<=start+1);assert.ok(shot.path[300].x<maxX-5);assert.equal(shot.fuseDurationMs,5000);
 }
 });
 test('an airborne grenade can clear a steep terrain crest when its arc is above the top',()=>{
 const s=flat();s.terrain=s.terrain.map((h,i)=>i*5>200?h-60:h);
 const shot=traceShot(s,{...aim,angle:70,power:70});assert.ok(shot.path.some(p=>p.x>210&&p.y<302));assert.equal(shot.fuseDurationMs,5000);
 });
