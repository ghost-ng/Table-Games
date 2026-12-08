import assert from 'node:assert/strict';
import test from 'node:test';
import { activateArtilleryCrabWalk, artilleryTankContact, createArtilleryGame, fireArtilleryShot, nextArtilleryRound, traceShot, type ArtilleryAim } from './artillery';
const flat=(practice=false)=> { const state=createArtilleryGame({players:2,humanCount:2,rules:{practice},scene:{seed:1,hillHeight:0,roughness:0,obstacles:0,wind:0}}); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };
function targetState(weapon:ArtilleryAim['weapon']='shell') {
 const state=flat(),aim:ArtilleryAim={angle:45,power:40,weapon,target:{x:600,y:356},droneOrigin:{x:500,y:60}};
 const impact=traceShot(state,aim).explosions[0];state.tanks[1].x=impact.x;state.current=1;
 const armed=activateArtilleryCrabWalk(state);armed.current=0;return {state:armed,aim};
}

test('Crab Walk arms one dodge once per round, including practice, without ending the turn',()=>{
 for(const practice of [false,true]) {
  const state=flat(practice),before=JSON.stringify(state),armed=activateArtilleryCrabWalk(state,0);
  assert.equal(armed.turn,0);assert.equal(armed.current,0);assert.equal(armed.revision,1);assert.equal(armed.tanks[0].crabWalkArmed,true);assert.equal(armed.tanks[0].crabWalkCharges,0);
  assert.equal(JSON.stringify(state),before);assert.throws(()=>activateArtilleryCrabWalk(armed));
  armed.tanks[0].crabWalkArmed=false;assert.throws(()=>activateArtilleryCrabWalk(armed));
  armed.phase='over';assert.ok(nextArtilleryRound(armed).tanks.every(t=>!t.crabWalkArmed&&t.crabWalkCharges===1));
 }
});

test('incoming fire triggers a fuel-limited dodge before impact and damage uses the retraced flight',()=>{
 const {state,aim}=targetState(),before=JSON.stringify(state),original=traceShot(state,aim);
 const result=fireArtilleryShot(state,aim),event=result.shot.evasions?.[0];assert.ok(event);
 assert.equal(event.tankId,1);assert.equal(event.from.x,state.tanks[1].x);assert.equal(Math.abs(event.to.x-event.from.x),40);
 assert.equal(result.state.tanks[1].x,event.to.x);assert.equal(result.state.tanks[1].fuel,60);assert.equal(result.state.tanks[1].crabWalkArmed,false);
 assert.ok(event.triggerProgress>0&&event.triggerProgress<1);assert.equal(result.state.turn,1);assert.equal(result.state.revision,state.revision+1);assert.equal(JSON.stringify(state),before);
 const manuallyMoved=flat();manuallyMoved.tanks=state.tanks.map(t=>({...t,ammo:{...t.ammo},crabWalkArmed:false}));manuallyMoved.tanks[1].x=event.to.x;manuallyMoved.tanks[1].y=event.to.y;manuallyMoved.tanks[1].fuel=60;
 const expected=fireArtilleryShot(manuallyMoved,aim);assert.deepEqual(result.shot.explosions,expected.shot.explosions);assert.deepEqual(result.shot.damage,expected.shot.damage);
 const candidate={...state.tanks[1],...event.to},prefix=original.paths![event.pathIndex];
 for(let i=1;i<Math.floor(event.triggerIndex);i++)assert.equal(artilleryTankContact(candidate,prefix[i-1],prefix[i]),null);
 result.state.current=0;assert.equal(fireArtilleryShot(result.state,aim).shot.evasions,undefined);
});

test('dodge cannot exceed available fuel and cannot pass cover or a steep crater wall',()=>{
 const limited=targetState();limited.state.tanks[1].fuel=7;
 const dodge=fireArtilleryShot(limited.state,limited.aim);assert.ok(dodge.shot.evasions);assert.equal(Math.abs(dodge.state.tanks[1].x-limited.state.tanks[1].x),7);assert.equal(dodge.state.tanks[1].fuel,0);
 for(const blocked of ['fuel','cover','crater']) {
  const {state,aim}=targetState();const x=state.tanks[1].x;
  if(blocked==='fuel')state.tanks[1].fuel=0;
  if(blocked==='cover')state.obstacles=[-1,1].map((direction,id)=>({id,kind:'building' as const,x:x+direction*19,y:330,width:10,height:35,hp:60,maxHp:60}));
  if(blocked==='crater') {state.baselineTerrain.fill(300);state.terrain=state.terrain.map((height,i)=>Math.abs(i*5-x)<7?height:300);}
  const result=fireArtilleryShot(state,aim);
  if(blocked==='crater') assert.ok(Math.abs(result.state.tanks[1].x-x)<7);
  else {assert.equal(result.shot.evasions,undefined,blocked);assert.equal(result.state.tanks[1].x,x,blocked);assert.equal(result.state.tanks[1].crabWalkArmed,true,blocked);}
 }
});

test('Crab Walk never reacts to its own shot or friendly projectiles',()=>{
 const state=activateArtilleryCrabWalk(flat());assert.equal(fireArtilleryShot(state,{angle:90,power:10,weapon:'shell'}).shot.evasions,undefined);
 const team=createArtilleryGame({players:4,humanCount:4,scene:{seed:1,obstacles:0,hillHeight:0,roughness:0,wind:0}});
 team.tanks[2].x=team.tanks[0].x+50;team.tanks[2].crabWalkArmed=true;
 assert.equal(fireArtilleryShot(team,{angle:90,power:10,weapon:'shell'}).shot.evasions,undefined);
});

test('airstrike, Hellfire and rolling grenades can trigger the same pre-impact dodge',()=>{
 for(const weapon of ['airstrike','hellfire','grenade'] as const) {
  const state=flat();state.airstrike.unlocked=true;
  const aim:ArtilleryAim={angle:45,power:40,weapon,target:{x:600,y:356},droneOrigin:{x:500,y:60}};
  const preview=traceShot(state,aim);const point=weapon==='grenade'?preview.path[200]:preview.explosions[weapon==='airstrike'?2:0];
  state.tanks[1].x=point.x;state.tanks[1].crabWalkArmed=true;
  const result=fireArtilleryShot(state,aim),event=result.shot.evasions?.[0];assert.ok(event,weapon);assert.ok(event.triggerProgress<1,weapon);
  if(weapon==='grenade')assert.equal(result.shot.path.length,301);
 }
});
