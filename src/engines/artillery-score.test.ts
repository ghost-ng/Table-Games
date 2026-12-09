import assert from 'node:assert/strict';
import test from 'node:test';
import {createArtilleryGame,fireArtilleryShot,traceShot,nextArtilleryRound,skipArtilleryTurn,type ArtilleryObstacleKind} from './artillery';
const flat=()=>{const s=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}});s.tanks.forEach((t,i)=>{t.x=100+i*800;t.y=356;});return s;};
const aim={weapon:'heavy' as const,angle:35,power:35};
const targetState=()=>{const s=flat();s.tanks[1].x=traceShot(s,aim).explosions[0].x;return s;};

test('distance bonuses apply only to actual enemy HP damage, capped by remaining HP',()=>{
 for(const hp of [150,7]){
 const s=targetState();s.tanks[1].hp=hp;const before=JSON.stringify(s),r=fireArtilleryShot(s,aim);
 const damage=hp-r.state.tanks[1].hp;assert.ok(damage>0);assert.ok(damage<=hp);assert.equal(r.state.tanks[0].score,damage+Math.round(damage*Math.min(.5,Math.abs(s.tanks[1].x-s.tanks[0].x)/2000)));assert.equal(r.state.tanks[1].score,0);assert.equal(JSON.stringify(s),before);
 }
});
test('self, allied, and shield-only damage award no points',()=>{
 const self=flat(),selfResult=fireArtilleryShot(self,{weapon:'heavy',angle:90,power:10});assert.ok(selfResult.state.tanks[0].hp<150);assert.equal(selfResult.state.tanks[0].score,0);
 const allied=targetState();allied.teamMode=true;allied.tanks[1].team=allied.tanks[0].team;assert.equal(fireArtilleryShot(allied,aim).state.tanks[0].score,0);
 const shielded=targetState();shielded.tanks[1].shield=100;shielded.tanks[1].shieldTurns=5;const result=fireArtilleryShot(shielded,aim);assert.equal(result.state.tanks[1].hp,150);assert.ok(result.state.tanks[1].shield<90);assert.equal(result.state.tanks[0].score,0);
});
test('built structure loss subtracts actual HP including collapsed structures and permits negative scores',()=>{
 for(const kind of ['building','house','bridge','tower'] as ArtilleryObstacleKind[]){
 const s=flat(),point=traceShot(s,aim).explosions[0];s.obstacles=[{id:0,kind,x:point.x,y:325,width:40,height:40,hp:5,maxHp:60}];
 const r=fireArtilleryShot(s,aim);assert.equal(r.state.obstacles[0].kind,'rubble',kind);assert.equal(r.state.tanks[0].score,-5,kind);
 r.state.current=0;const again=fireArtilleryShot(r.state,aim);assert.equal(again.state.tanks[0].score,-5,kind);
 }
});
test('natural cover and preexisting debris never incur structure penalties',()=>{
 for(const kind of ['crystal','spire','basalt','tree','rock','boulder','mountain','rubble','wreckage'] as ArtilleryObstacleKind[]){
 const s=flat(),point=traceShot(s,aim).explosions[0];s.obstacles=[{id:0,kind,x:point.x,y:325,width:40,height:40,hp:5,maxHp:60}];
 assert.equal(fireArtilleryShot(s,aim).state.tanks[0].score,0,kind);
 }
});
test('a mixed blast combines enemy damage and structure penalty once',()=>{
 const s=targetState();s.obstacles=[{id:0,kind:'house',x:s.tanks[1].x+20,y:335,width:20,height:30,hp:5,maxHp:60}];
 const r=fireArtilleryShot(s,aim),enemyLoss=s.tanks[1].hp-r.state.tanks[1].hp;assert.ok(enemyLoss>0);assert.equal(r.state.obstacles[0].kind,'rubble');assert.equal(r.state.tanks[0].score,enemyLoss+Math.round(enemyLoss*Math.min(.5,Math.abs(s.tanks[1].x-s.tanks[0].x)/2000))-5);
});
test('scores persist across rounds but reset for new matches and unchanged on passing',()=>{
 const s=flat();s.tanks[0].score=23;s.tanks[1].score=-17;assert.deepEqual(skipArtilleryTurn(s).tanks.map(t=>t.score),[23,-17]);s.phase='over';assert.deepEqual(nextArtilleryRound(s).tanks.map(t=>t.score),[23,-17]);assert.deepEqual(flat().tanks.map(t=>t.score),[0,0]);
});

 test('multiple blasts cannot charge more than a structure remaining HP',()=>{
 const s=flat(),burst={...aim,weapon:'burst' as const},point=traceShot(s,burst).explosions[1];
 s.obstacles=[{id:0,kind:'building',x:point.x,y:325,width:70,height:40,hp:1,maxHp:60}];const r=fireArtilleryShot(s,burst);
 assert.equal(r.shot.explosions.length,3);assert.equal(r.state.obstacles[0].kind,'rubble');assert.equal(r.state.tanks[0].score,-1);
 });
 test('an intercepted guided missile with no explosion adds no score',()=>{
 const s=flat();s.tanks[1].x=700;s.tanks[1].airDefenseTurns=4;s.tanks[1].airDefenseAmmo=2;s.tanks[0].score=12;
 const r=fireArtilleryShot(s,{weapon:'guided',angle:90,power:50,target:{x:700,y:356}});
 assert.equal(r.shot.explosions.length,0);assert.equal(r.state.tanks[0].score,12);
 });

for(const weapon of ['airstrike','hellfire','guided'] as const)test(weapon+' receives no distance bonus',()=>{
 const s=flat();s.rules.practice=true;
 const airAim={weapon,angle:90,power:50,target:{x:700,y:356},droneOrigin:{x:400,y:60}};
 const impact=traceShot(s,airAim).explosions[0];assert.ok(impact);
 s.tanks[1].x=impact.x;
 const result=fireArtilleryShot(s,airAim),loss=s.tanks[1].hp-result.state.tanks[1].hp;
 assert.ok(loss>0);assert.equal(result.state.tanks[0].score,loss);
});
