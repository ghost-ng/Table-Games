import assert from 'node:assert/strict';
import test from 'node:test';
import {createArtilleryGame,traceShot,artilleryTankContact,type ArtilleryObstacleKind} from './artillery';
import {obstacleContains} from './artillery-obstacles';
const kinds:ArtilleryObstacleKind[]=['crystal','spire','basalt','tree','mountain','building','boulder','rock','house','bridge','tower','rubble','wreckage'];
const flat=()=>{const s=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}});s.tanks.forEach((t,i)=>{t.x=100+i*800;t.y=356;});return s;};
for(const kind of kinds)test(`Ricochet and grenade rebound from ${kind} polygon surfaces`,()=>{
 for(const weapon of ['ricochet','grenade'] as const){
 const s=flat();s.obstacles=[{id:0,kind,x:230,y:185,width:70,height:180,hp:60,maxHp:60}];
 // Several real approaches exercise sloped faces, roofs and open structural spans.
 let found=false;
 for(const angle of [5,20,35,50,65]){
 const shot=traceShot(s,{weapon,angle,power:40});const bounce=shot.bounces?.find(p=>obstacleContains(s.obstacles[0],p.x,p.y));
 if(!bounce)continue;found=true;assert.ok(shot.path.some(p=>Math.hypot(p.x-bounce.x,p.y-bounce.y)>10));
 if(weapon==='grenade')assert.equal(shot.fuseDurationMs,5000);else {assert.ok(shot.bounces!.length<=2);const index=shot.path.findIndex(p=>p.x===bounce.x&&p.y===bounce.y);assert.ok(index>=0);const departed=shot.path[index+1];assert.ok(departed);assert.equal(obstacleContains(s.obstacles[0],departed.x,departed.y),false);assert.ok(Math.hypot(departed.x-bounce.x,departed.y-bounce.y)>.2);}
 break;
 }
 assert.ok(found,weapon+' '+kind);
 }
});
test('a thin obstacle cannot be tunneled through at maximum Ricochet speed',()=>{
 const s=flat();s.obstacles=[{id:0,kind:'building',x:201.4,y:230,width:.4,height:135,hp:60,maxHp:60}];
 const shot=traceShot(s,{weapon:'ricochet',angle:5,power:100});assert.ok(shot.bounces?.some(p=>Math.abs(p.x-201.2)<1e-6));
 assert.ok(shot.path.every(p=>p.x<=201.4));
});
test('Ricochet shares its one-or-two-bounce budget across terrain and obstacles',()=>{
 for(const seed of [1,2]){
 const s=flat();s.scene.seed=seed;const expected=1+((seed+s.round+s.turn)%2);
 const shot=traceShot(s,{weapon:'ricochet',angle:15,power:20});assert.equal(shot.bounces?.length,expected);assert.equal(shot.explosions.length,1);
 s.obstacles=[{id:0,kind:'building',x:230,y:185,width:70,height:180,hp:60,maxHp:60}];
 const cover=traceShot(s,{weapon:'ricochet',angle:35,power:40});assert.ok(cover.bounces!.length<=expected);
 }
});
test('Ricochet detonates on tanks and shields without bouncing through them',()=>{
 for(const shield of [0,50]){
 const s=flat(),aim={weapon:'ricochet' as const,angle:35,power:40};const p=traceShot(s,aim).path[10];s.tanks[1].x=p.x;s.tanks[1].y=p.y+(shield?30:0);s.tanks[1].shield=shield;
 const shot=traceShot(s,aim);assert.equal(shot.bounces?.length,0);assert.equal(shot.explosions.length,1);assert.ok(artilleryTankContact(s.tanks[1],shot.explosions[0],shot.explosions[0]));
 }
});
test('destroyed cover cannot reflect a Ricochet shell',()=>{
 const s=flat(),aim={weapon:'ricochet' as const,angle:35,power:40},free=traceShot(s,aim);
 s.obstacles=[{id:0,kind:'house',x:230,y:185,width:70,height:180,hp:0,maxHp:60}];assert.deepEqual(traceShot(s,aim),free);
});
