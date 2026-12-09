import assert from 'node:assert/strict';
import test from 'node:test';
import {createArtilleryGame,traceShot,fireArtilleryShot,terrainHeight,ARTILLERY_WEAPONS} from './artillery';
const aim={weapon:'quake' as const,angle:45,power:35};
const flat=()=>{const s=createArtilleryGame({players:4,humanCount:4,teamMode:false,scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}});s.tanks.forEach((t,i)=>{t.x=[100,850,900,950][i];t.y=356;});return s;};
const setup=()=>{const s=flat(),impact=traceShot(s,aim).explosions[0];s.tanks[1].x=impact.x+25;s.tanks[2].x=impact.x+110;s.tanks[3].x=impact.x+180;return s;};
test('Quake aim disturbance follows a proximity spectrum and excludes tanks beyond shock radius',()=>{
 const s=setup(),r=fireArtilleryShot(s,aim),effects=r.shot.aimDisruptions!;const near=effects.find(e=>e.playerId===1)!,far=effects.find(e=>e.playerId===2)!;
 assert.ok(near&&far);assert.ok(near.strength>far.strength);assert.ok(Math.abs(near.angleDelta)>Math.abs(far.angleDelta));assert.ok(Math.abs(near.powerDelta)>Math.abs(far.powerDelta));assert.equal(effects.some(e=>e.playerId===3),false);
 for(const effect of effects){assert.ok(effect.strength>0&&effect.strength<=1);assert.ok(Math.abs(effect.angleDelta)>=1&&Math.abs(effect.angleDelta)<=12);assert.ok(Math.abs(effect.powerDelta)>=1&&Math.abs(effect.powerDelta)<=8);}
});
test('Quake effects replay deterministically without changing input state',()=>{
 const s=setup(),before=JSON.stringify(s),first=fireArtilleryShot(s,aim);assert.deepEqual(fireArtilleryShot(s,aim).shot.aimDisruptions,first.shot.aimDisruptions);assert.equal(JSON.stringify(s),before);
});
test('shield absorption contributes to aim disturbance while turn shield decay does not',()=>{
 const s=setup();s.tanks[1].shield=100;s.tanks[1].shieldTurns=5;const r=fireArtilleryShot(s,aim),effect=r.shot.aimDisruptions!.find(e=>e.playerId===1)!;
 const fallDamage=Math.floor(Math.max(0,r.state.tanks[1].y-s.tanks[1].y-20)*.6);assert.equal(r.state.tanks[1].hp,s.tanks[1].hp-fallDamage);
 const blastDamage=s.tanks[1].shield-r.state.tanks[1].shield-10;assert.ok(blastDamage>0);
 const point=r.shot.explosions[0],distance=Math.hypot(s.tanks[1].x-point.x,s.tanks[1].y-terrainHeight(s.terrain,point.x));
 const expected=(1-distance/ARTILLERY_WEAPONS.quake.shockRadius)*.65+Math.min(1,blastDamage/47)*.35;
 assert.ok(Math.abs(effect.strength-expected)<1e-10);
});
test('nearby allies and the actor can be mechanically shaken without friendly-fire damage',()=>{
 const s=setup();s.teamMode=true;s.tanks[1].team=s.tanks[0].team;const r=fireArtilleryShot(s,aim);assert.equal(r.state.tanks[1].hp,s.tanks[1].hp);assert.ok(r.shot.aimDisruptions!.some(e=>e.playerId===1));
 const self=flat(),own=fireArtilleryShot(self,{weapon:'quake',angle:90,power:10});assert.ok(own.shot.aimDisruptions!.some(e=>e.playerId===0));
});
test('dead tanks, other payloads and the falling moon do not receive Quake aim effects',()=>{
 const s=setup();s.tanks[1].hp=1;assert.equal(fireArtilleryShot(s,aim).shot.aimDisruptions!.some(e=>e.playerId===1),false);
 assert.equal(fireArtilleryShot(setup(),{...aim,weapon:'shell'}).shot.aimDisruptions,undefined);
 const moon=fireArtilleryShot(flat(),{weapon:'quake',angle:90,power:100});assert.ok(moon.shot.moon);assert.equal(moon.shot.aimDisruptions,undefined);
});

test('a tiny edge shock still nudges aim by one degree and one power point',()=>{
 const s=flat(),impact=traceShot(s,aim).explosions[0];s.teamMode=true;s.tanks[1].team=s.tanks[0].team;s.tanks[1].x=impact.x+149;
 const r=fireArtilleryShot(s,aim),effect=r.shot.aimDisruptions!.find(e=>e.playerId===1)!;assert.ok(effect);assert.ok(effect.strength>0&&effect.strength<.01);assert.equal(Math.abs(effect.angleDelta),1);assert.equal(Math.abs(effect.powerDelta),1);
});
