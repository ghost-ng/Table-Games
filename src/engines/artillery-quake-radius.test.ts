import assert from 'node:assert/strict';
import test from 'node:test';
import {createArtilleryGame,traceShot,fireArtilleryShot,terrainHeight,ARTILLERY_WEAPONS} from './artillery';
test('Quake damage fades linearly to zero at its radial boundary',()=>{
 const state=createArtilleryGame({players:4,humanCount:4,teamMode:false,scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}});
 state.tanks.forEach((tank,i)=>{tank.x=[100,850,900,950][i];tank.y=356;});
 const aim={weapon:'quake' as const,angle:45,power:35},impact=traceShot(state,aim).explosions[0];
 for(let i=1;i<4;i++)state.tanks[i].x=impact.x+[0,75,135,150][i];
 const result=fireArtilleryShot(state,aim);
 for(let i=1;i<4;i++){
  const tank=state.tanks[i],distance=Math.hypot(tank.x-impact.x,tank.y-terrainHeight(state.terrain,impact.x));
  const expected=Math.round(ARTILLERY_WEAPONS.quake.damage*Math.max(0,1-distance/ARTILLERY_WEAPONS.quake.shockRadius));
  assert.equal(tank.hp-result.state.tanks[i].hp,expected,'radial distance '+distance);
 }
});
