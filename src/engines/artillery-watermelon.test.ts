import assert from 'node:assert/strict';
import test from 'node:test';
import {createArtilleryGame,fireArtilleryShot,traceShot,hasArtilleryWeapon,nextArtilleryRound} from './artillery';
import {obstacleContains} from './artillery-obstacles';
const scene={seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0};
test('a grenade rebounding from a living tree reveals one Watermelon shell',()=>{
 const state=createArtilleryGame({players:2,humanCount:2,scene,rules:{practice:true}});state.tanks.forEach((t,i)=>{t.x=100+i*800;t.y=356;});
 state.obstacles=[{id:0,kind:'tree',x:230,y:185,width:70,height:180,hp:60,maxHp:60}];
 assert.equal(hasArtilleryWeapon(state,'watermelon'),false);
 const angle=[5,20,35,50,65].find(angle=>traceShot(state,{weapon:'grenade',angle,power:40}).bounces?.some(p=>obstacleContains(state.obstacles[0],p.x,p.y)));
 assert.ok(angle!==undefined);
 const result=fireArtilleryShot(state,{weapon:'grenade',angle,power:40});assert.equal(result.state.tanks[0].ammo.watermelon,1);assert.equal(result.state.tanks[0].watermelonClaimed,true);assert.match(result.shot.message,/WATERMELON UNLOCKED/);
 result.state.current=0;const watermelon=fireArtilleryShot(result.state,{weapon:'watermelon',angle:45,power:35});assert.equal(watermelon.shot.weapon,'watermelon');assert.equal(watermelon.state.tanks[0].ammo.watermelon,0);
 watermelon.state.current=0;assert.equal(hasArtilleryWeapon(watermelon.state,'watermelon'),false);
 const again=fireArtilleryShot(watermelon.state,{weapon:'grenade',angle,power:40});assert.equal(again.state.tanks[0].ammo.watermelon,0);
 again.state.phase='over';const next=nextArtilleryRound(again.state);assert.equal(next.tanks[0].watermelonClaimed,true);assert.equal(next.tanks[0].ammo.watermelon,0);
});
