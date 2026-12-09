import assert from 'node:assert/strict';
import test from 'node:test';
import {createArtilleryGame,traceShot,fireArtilleryShot} from './artillery';
import {obstacleContains} from './artillery-obstacles';

test('Hellfire hits a thin tree trunk crossed between flight samples',()=>{
 const state=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}});
 state.tanks.forEach((t,i)=>{t.x=100+i*800;t.y=356;});
 const aim={weapon:'hellfire' as const,angle:45,power:50,target:{x:700,y:350},droneOrigin:{x:200,y:60}};
 // Initial flight is straight for twelve frames. Put a thin trunk halfway through the first step.
 const x=200+Math.cos(65*Math.PI/180)*1.25,y=60+Math.sin(65*Math.PI/180)*1.25;
 state.obstacles=[{id:0,kind:'tree',x,y:y-85,width:.4,height:100,hp:1,maxHp:60}];
 const shot=traceShot(state,aim),impact=shot.explosions[0];
 assert.ok(impact && obstacleContains(state.obstacles[0],impact.x,impact.y));
 assert.ok(Math.hypot(impact.x-200,impact.y-60)<2.5);
 const result=fireArtilleryShot(state,aim);
 assert.equal(result.state.obstacles[0].kind,'rubble');
 assert.ok(result.state.obstacles[0].hp>0);
});
