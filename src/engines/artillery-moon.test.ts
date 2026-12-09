import assert from 'node:assert/strict';
import test from 'node:test';
import {createArtilleryGame,fireArtilleryShot,traceShot,nextArtilleryRound} from './artillery';
import {createShotPlayback,moonVisualFrame,shotDisplayFrame} from '../utils/artillery-animation';
const flat=()=>createArtilleryGame({players:2,humanCount:2,rules:{practice:true},scene:{seed:1,hillHeight:0,roughness:0,wind:0,obstacles:0}});
const moonAim={angle:90,power:100,weapon:'shell' as const};
test('exceptionally high shots knock down the moon once per game, damage tanks and leave rubble',()=>{
 const state=flat(),before=JSON.stringify(state),result=fireArtilleryShot(state,moonAim);
 assert.ok(result.shot.moon);assert.match(result.shot.message,/SHOOTING THE MOON/);assert.ok(result.state.moonFallen);
 assert.ok(result.state.tanks[0].hp<state.tanks[0].hp);assert.ok(result.state.obstacles.some(o=>o.kind==='rubble'&&o.hp>0&&o.width===105));
 assert.equal(JSON.stringify(state),before);assert.equal(traceShot(result.state,moonAim).moon,undefined);
 result.state.phase='over';const next=nextArtilleryRound(result.state);assert.equal(next.moonFallen,true);
 next.obstacles=[];next.wind=0;assert.equal(traceShot(next,moonAim).moon,undefined);
 next.phase='over';const third=nextArtilleryRound(next);assert.equal(third.moonFallen,true);
 const fresh=flat();assert.ok(!fresh.moonFallen);assert.ok(traceShot(fresh,moonAim).moon);
 assert.equal(traceShot(state,{...moonAim,power:60}).moon,undefined);
 state.tanks[0].human=false;assert.equal(traceShot(state,moonAim).moon,undefined);
});
test('moon announcement precedes accelerated descent and impact',()=>{
 const shot=traceShot(flat(),moonAim),playback=createShotPlayback(shot);
 assert.equal(moonVisualFrame(shot,.29),null);assert.equal(moonVisualFrame(shot,.4)?.y,-55);
 assert.ok(moonVisualFrame(shot,.7)!.y>moonVisualFrame(shot,.5)!.y);
 assert.equal(shotDisplayFrame({...shot,weapon:'bunker'},.5).shot?.weapon,'shell');
 assert.equal(moonVisualFrame(shot,.8)?.falling,false);assert.equal(playback.progressAt(playback.durationMs),1);
});
test('large mountains get more health and withstand repeated Hellfire impacts',()=>{
 const mountains=Array.from({length:30},(_,i)=>createArtilleryGame({players:2,humanCount:2,scene:{seed:i+1,obstacles:8,trees:1}}).obstacles.find(o=>o.kind==='mountain')!);
 assert.ok(mountains.every(o=>o.hp>=120));const sorted=mountains.sort((a,b)=>a.width*a.height-b.width*b.height);assert.ok(sorted.at(-1)!.hp>sorted[0].hp);
 const state=flat();state.obstacles=[{id:0,kind:'mountain',x:500,y:225,width:110,height:140,hp:350,maxHp:350}];
 const aim=Array.from({length:9},(_,i)=>({angle:90,power:50,weapon:'hellfire' as const,droneOrigin:{x:100+i*80,y:60},target:{x:500,y:280}})).find(a=>traceShot(state,a).explosions.some(p=>p.x>445&&p.x<555&&p.y<365));
 assert.ok(aim);let next=state;for(let i=0;i<3;i++){next.current=0;next=fireArtilleryShot(next,aim).state;}
 assert.equal(next.obstacles[0].kind,'mountain');assert.ok(next.obstacles[0].hp>0&&next.obstacles[0].hp<350);
});
test('large destroyed obstacles leave taller piles than small obstacles',()=>{
 const debris=(height:number)=>{const state=flat();state.tanks[0].x=100;state.obstacles=[{id:0,kind:'building',x:200,y:365-height,width:40,height,hp:1,maxHp:60}];return fireArtilleryShot(state,{angle:5,power:50,weapon:'burst'}).state.obstacles[0];};
 const small=debris(40),large=debris(200);assert.equal(small.kind,'rubble');assert.equal(large.kind,'rubble');assert.ok(large.height>small.height*2);
});
