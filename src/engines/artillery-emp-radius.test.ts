import assert from 'node:assert/strict';
import test from 'node:test';
import {createArtilleryGame,traceShot,fireArtilleryShot,ARTILLERY_WEAPONS} from './artillery';
const aim={weapon:'emp' as const,angle:45,power:35};
const flat=()=>{const s=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}});s.tanks.forEach((t,i)=>{t.x=100+i*800;t.y=356;});return s;};
test('EMP radius is45 with unchanged24damage and two-turn disruption',()=>{
 assert.equal(ARTILLERY_WEAPONS.emp.radius,45);assert.equal(ARTILLERY_WEAPONS.emp.damage,24);
 const s=flat(),point=traceShot(s,aim).explosions[0];s.tanks[1].x=point.x+40;
 const r=fireArtilleryShot(s,aim);assert.equal(r.shot.explosions[0].radius,45);assert.ok(r.state.tanks[1].hp<150);assert.equal(r.state.tanks[1].empTurns,2);
});
test('EMP no longer reaches a tank outside45units plus its hull allowance',()=>{
 const s=flat(),point=traceShot(s,aim).explosions[0];s.tanks[1].x=point.x+60;
 const r=fireArtilleryShot(s,aim);assert.equal(r.state.tanks[1].hp,150);assert.equal(r.state.tanks[1].empTurns,0);
});
test('the smaller EMP pulse still cannot bypass shields',()=>{
 const s=flat(),point=traceShot(s,aim).explosions[0];s.tanks[1].x=point.x+30;s.tanks[1].shield=50;s.tanks[1].shieldTurns=5;
 const r=fireArtilleryShot(s,aim);assert.equal(r.state.tanks[1].hp,150);assert.equal(r.state.tanks[1].shield,40);assert.equal(r.state.tanks[1].empTurns,0);
});
