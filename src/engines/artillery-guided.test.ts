import assert from 'node:assert/strict';
import test from 'node:test';
import { createGuidedFlight, stepGuidedFlight, GUIDED_STEP, GUIDED_SPEED, GUIDED_TURN_RATE, GUIDED_MAX_STEPS, advanceGuidedInterceptor, GUIDED_INTERCEPTOR_SPEED, GUIDED_INTERCEPTOR_TURN_RATE } from './artillery-guided';
import { createArtilleryGame, launchArtilleryGuidedFlight, advanceArtilleryGuidedFlight, reactToArtilleryGuidedFlight, traceShot, fireArtilleryShot, hasArtilleryWeapon, skipArtilleryTurn, type ArtilleryAim } from './artillery';
const flat=(practice=false)=>{
 const state=createArtilleryGame({players:2,humanCount:2,rules:{practice},scene:{seed:1,hillHeight:0,roughness:0,obstacles:0,wind:0}});
 state.terrain.fill(400);state.baselineTerrain.fill(400);state.obstacles=[];
 state.tanks.forEach((tank,i)=>{tank.x=100+800*i;tank.y=391;});return state;
};
const aim:ArtilleryAim={weapon:'guided',angle:90,power:50,target:{x:800,y:400}};
const noContact=()=>null;
const near=(actual:number,expected:number)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);

test('guided launch clears the tank and rises vertically for its initial launch phase',()=>{
 const state=flat();let flight=launchArtilleryGuidedFlight(state);
 near(flight.x,100);near(flight.y,348);near(flight.heading,-Math.PI/2);
 for(let i=0;i<36;i++)flight=advanceArtilleryGuidedFlight(state,flight,{x:900,y:400});
 near(flight.x,100);near(flight.y,348-36*GUIDED_SPEED*GUIDED_STEP);assert.equal(flight.done,false);
});
test('guided steering has constant speed and bounded turns even when the pointer reverses',()=>{
 let flight=createGuidedFlight({x:500,y:280});
 for(let i=0;i<180;i++){
  const before=flight;flight=stepGuidedFlight(flight,{x:i%2?0:1000,y:280},noContact);
  near(Math.hypot(flight.x-before.x,flight.y-before.y),GUIDED_SPEED*GUIDED_STEP);
  assert.ok(Math.abs(flight.heading-before.heading)<=GUIDED_TURN_RATE*GUIDED_STEP+1e-12);
 }
});
test('retargeting changes the path and a completed flight stays completed',()=>{
 const seed={...createGuidedFlight({x:500,y:200}),steps:36};let left=seed,right=seed;
 for(let i=0;i<90;i++){left=stepGuidedFlight(left,{x:0,y:300},noContact);right=stepGuidedFlight(right,{x:1000,y:300},noContact);}
 assert.ok(left.x<500&&right.x>500);assert.notDeepEqual(left.path,right.path);
 const done=stepGuidedFlight({...seed,steps:GUIDED_MAX_STEPS-1},{x:500,y:0},noContact);
 assert.equal(done.done,true);assert.equal(stepGuidedFlight(done,{x:500,y:0},noContact),done);
});
test('guided missile collides with tank hull, shield dome and terrain',()=>{
 for(const shield of [0,50]){
  const state=flat();state.tanks[1].shield=shield;
  const expected=state.tanks[1].y-(shield?40:11);
  let flight={...createGuidedFlight({x:900,y:expected-10}),heading:Math.PI/2,steps:100};
  for(let i=0;i<20&&!flight.done;i++)flight=advanceArtilleryGuidedFlight(state,flight,{x:900,y:500});
  assert.ok(flight.impact,`shield ${shield}`);assert.ok(flight.impact.y<400);if(shield)near(flight.impact.y,expected);
 }
 const state=flat();let ground={...createGuidedFlight({x:500,y:399}),heading:Math.PI/2,steps:100};
 ground=advanceArtilleryGuidedFlight(state,ground,{x:500,y:500});assert.equal(ground.done,true);near(ground.impact!.y,400);
});
test('guided missile collides with solid cover and ignores destroyed cover',()=>{
 const state=flat();state.obstacles=[{id:0,kind:'building',x:500,y:300,width:60,height:80,hp:60,maxHp:60}];
 const flight={...createGuidedFlight({x:500,y:299}),heading:Math.PI/2,steps:100};
 assert.ok(advanceArtilleryGuidedFlight(state,flight,{x:500,y:400}).impact);
 state.obstacles[0].hp=0;assert.equal(advanceArtilleryGuidedFlight(state,flight,{x:500,y:400}).impact,undefined);
});
test('guidance history replays the exact live trajectory without mutating input',()=>{
 const state=flat(),before=JSON.stringify(state);let flight=launchArtilleryGuidedFlight(state);
 while(!flight.done)flight=advanceArtilleryGuidedFlight(state,flight,flight.steps<100?{x:700,y:100}:{x:800,y:400});
 const replay=traceShot(state,{...aim,guidedTargets:flight.targets});
 assert.deepEqual(replay.path,flight.path);assert.deepEqual(traceShot(state,{...aim,guidedTargets:flight.targets}),replay);
 assert.equal(JSON.stringify(state),before);
});
test('guidance validates targets and history length, coordinates and weapon',()=>{
 const state=flat();
 for(const target of [undefined,{x:NaN,y:0},{x:500,y:Infinity},{x:1001,y:300}])assert.throws(()=>traceShot(state,{...aim,target}));
 for(const guidedTargets of [[{x:NaN,y:0}],[{x:1601,y:0}],[{x:0,y:-1401}],Array.from({length:GUIDED_MAX_STEPS+1},()=>({x:500,y:100}))])assert.throws(()=>traceShot(state,{...aim,guidedTargets}));
 assert.throws(()=>traceShot(state,{...aim,weapon:'shell',guidedTargets:[{x:1,y:1}]}));
 assert.throws(()=>stepGuidedFlight(createGuidedFlight({x:1,y:1}),{x:Infinity,y:0},noContact));
});
test('guided ammo starts at two, spends one per shot, and practice keeps its supply',()=>{
 for(const practice of [false,true]){
  const state=flat(practice);assert.equal(state.tanks[0].ammo.guided,2);
  const result=fireArtilleryShot(state,aim);assert.equal(result.state.tanks[0].ammo.guided,practice?2:1);
  assert.equal(state.tanks[0].ammo.guided,2);
  state.tanks[0].ammo.guided=0;assert.equal(hasArtilleryWeapon(state,'guided'),practice);
  if(!practice)assert.throws(()=>fireArtilleryShot(state,aim));
 }
});
test('EMP disables guided missiles through two affected turns, including practice',()=>{
 for(const practice of [false,true]){
  let state=flat(practice);state.tanks[0].empTurns=2;
  assert.equal(hasArtilleryWeapon(state,'guided'),false);assert.throws(()=>traceShot(state,aim),/EMP/);assert.throws(()=>fireArtilleryShot(state,aim),/EMP/);
  state=skipArtilleryTurn(state);assert.equal(state.tanks[0].empTurns,1);
  state.current=0;assert.equal(hasArtilleryWeapon(state,'guided'),false);
  state=skipArtilleryTurn(state);state.current=0;assert.equal(state.tanks[0].empTurns,0);assert.equal(hasArtilleryWeapon(state,'guided'),true);
 }
});
test('live guided Crab Walk moves once, stays fuel limited and preserves actor turn',()=>{
 const state=flat();state.tanks[1].crabWalkArmed=true;state.tanks[1].fuel=7;
 const flight=createGuidedFlight({x:880,y:360}),before=JSON.stringify(state);
 const moved=reactToArtilleryGuidedFlight(state,flight);
 assert.equal(Math.abs(moved.tanks[1].x-state.tanks[1].x),7);assert.equal(moved.tanks[1].fuel,0);assert.equal(moved.tanks[1].crabWalkArmed,false);
 assert.equal(moved.current,state.current);assert.equal(moved.turn,state.turn);assert.equal(JSON.stringify(state),before);
 assert.equal(reactToArtilleryGuidedFlight(moved,flight),moved);
});
test('live guided Crab Walk cannot move without fuel and does not dodge friendly fire',()=>{
 const state=flat();state.tanks[1].crabWalkArmed=true;state.tanks[1].fuel=0;
 const flight=createGuidedFlight({x:880,y:360});assert.equal(reactToArtilleryGuidedFlight(state,flight),state);
 state.tanks[1].fuel=100;state.teamMode=true;state.tanks[1].team=state.tanks[0].team;
 assert.equal(reactToArtilleryGuidedFlight(state,flight),state);
});



test('swept obstacle checks catch a narrow mountain tip between samples',async()=>{
 const {obstacleSegmentContact}=await import('./artillery-obstacles');
 const tip={kind:'mountain' as const,x:500,y:200,width:100,height:100};
 const hit=obstacleSegmentContact(tip,{x:497,y:200.01},{x:499.1,y:200.01});assert.ok(hit);assert.ok(hit.x>497&&hit.x<499);
});

test('local guided defense warns, launches once, and preserves replay ammunition accounting',()=>{
 const state=flat();state.tanks[1].x=700;state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;
 const before=JSON.stringify(state);let flight=launchArtilleryGuidedFlight(state),sawWarning=false,sawInterceptor=false;
 while(!flight.done){flight=advanceArtilleryGuidedFlight(state,flight,{x:700,y:391});sawWarning ||= (flight.defenseWarningMs??0)>0;sawInterceptor ||= !!flight.interceptor;}
 assert.ok(sawWarning);assert.ok(sawInterceptor);
 const result=fireArtilleryShot(state,{...aim,target:{x:700,y:391},guidedTargets:flight.targets});
 assert.deepEqual(result.shot.path,flight.path);assert.equal(result.state.tanks[1].airDefenseAmmo,1);assert.equal(JSON.stringify(state),before);
});

test('guided defense warns before launching and has no guaranteed interception timer',()=>{
 const state=flat();state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;
 let flight={...createGuidedFlight({x:900,y:200}),heading:-Math.PI/2};
 flight=advanceArtilleryGuidedFlight(state,flight,{x:900,y:-1400});assert.ok(flight.defenseWarningMs);assert.equal(flight.interceptor,undefined);
 while(flight.steps<191)flight=advanceArtilleryGuidedFlight(state,flight,{x:900,y:-1400});assert.equal(flight.interceptor,undefined);
 flight=advanceArtilleryGuidedFlight(state,flight,{x:900,y:-1400});assert.ok(flight.interceptor);
 while(flight.steps<384)flight=advanceArtilleryGuidedFlight(state,flight,{x:900,y:-1400});
 assert.equal(flight.done,false);assert.equal(flight.intercepted,undefined);
});

test('guided defense ignores expired, dead, own and allied protection',()=>{
 for(const kind of ['expired','dead','own','ally']){
  const state=flat();state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;
  if(kind==='expired')state.tanks[1].airDefenseTurns=0;
  if(kind==='dead')state.tanks[1].hp=0;
  if(kind==='own'){state.tanks[1].airDefenseTurns=0;state.tanks[0].airDefenseTurns=4;state.tanks[0].airDefenseAmmo=2;}
  if(kind==='ally'){state.teamMode=true;state.tanks[1].team=state.tanks[0].team;}
  let flight=launchArtilleryGuidedFlight(state);for(let i=0;i<300;i++)flight=advanceArtilleryGuidedFlight(state,flight,{x:100,y:-1400});
  assert.equal(flight.done,false,kind);assert.equal(flight.interceptor,undefined,kind);
 }
});
test('guided impacts before air defense arrives still resolve normally',()=>{
 const state=flat();state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;state.obstacles=[{id:0,kind:'building',x:100,y:300,width:50,height:20,hp:60,maxHp:60}];
 let flight=launchArtilleryGuidedFlight(state);while(!flight.done)flight=advanceArtilleryGuidedFlight(state,flight,{x:100,y:-1400});
 assert.ok(flight.impact);assert.ok(flight.steps<288);assert.equal(flight.intercepted,undefined);
});

 test('close guided attacks land while distant attacks allow local interception',()=>{
 for(const distance of [250,300,600,800]){
  const state=flat();state.tanks[1].x=100+distance;state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;
  let flight=launchArtilleryGuidedFlight(state);
  while(!flight.done)flight=advanceArtilleryGuidedFlight(state,flight,flight.steps<100?{x:state.tanks[1].x,y:200}:state.tanks[1]);
  assert.equal(!!flight.intercepted,distance>=300,String(distance));assert.equal(!!flight.impact,distance<300,String(distance));
  const result=fireArtilleryShot(state,{...aim,target:state.tanks[1],guidedTargets:flight.targets});assert.deepEqual(result.shot.path,flight.path);assert.equal(result.state.tanks[1].airDefenseAmmo,flight.interceptorLaunched?1:2);
 }
 });

 test('warning-time evasive guidance defeats pursuit while the same predictable approach is intercepted',()=>{
 for(const evade of [false,true]){
  const state=flat();state.tanks[1].x=700;state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;const before=JSON.stringify(state);
  let flight=launchArtilleryGuidedFlight(state),expiredWhileFlying=false;
  while(!flight.done){
   const target=evade&&flight.defenseTankId!==undefined?{x:1000,y:0}:flight.steps<100?{x:700,y:200}:{x:700,y:391};
   flight=advanceArtilleryGuidedFlight(state,flight,target);
   expiredWhileFlying ||= !!flight.interceptorExpired&&!flight.done;
  }
  assert.equal(!!flight.intercepted,!evade);assert.equal(expiredWhileFlying,evade);
  if(evade){assert.equal(flight.interceptor,undefined);assert.equal(flight.steps,GUIDED_MAX_STEPS);}
  const replay=fireArtilleryShot(state,{...aim,target:{x:700,y:391},guidedTargets:flight.targets});
  assert.deepEqual(replay.shot.path,flight.path);assert.equal(replay.state.tanks[1].airDefenseAmmo,1);assert.equal(JSON.stringify(state),before);
 }
 });
 test('interceptor travels continuously with bounded steering and swept proximity collision',()=>{
 const previous={...createGuidedFlight({x:500,y:200}),interceptor:{x:400,y:200},interceptorHeading:0,interceptorLaunched:true};
 const next={...previous,x:500,y:198};const stepped=advanceGuidedInterceptor(previous,next,{x:0,y:0});
 near(Math.hypot(stepped.interceptor!.x-400,stepped.interceptor!.y-200),GUIDED_INTERCEPTOR_SPEED*GUIDED_STEP);
 assert.ok(Math.abs(stepped.interceptorHeading!)<=GUIDED_INTERCEPTOR_TURN_RATE*GUIDED_STEP+1e-12);assert.equal(stepped.done,false);
 const crossing={...createGuidedFlight({x:500,y:200}),interceptor:{x:490,y:200},interceptorHeading:0};
 const contact=advanceGuidedInterceptor(crossing,{...crossing,x:497.9,y:200},{x:0,y:0});assert.equal(contact.intercepted,true);
 });

 test('a human reaction of100to300ms can evade by pulling the guided missile upward',()=>{
 for(const reactionMs of [100,200,300]){
  const state=flat();state.tanks[1].x=700;state.tanks[1].airDefenseTurns=4;state.tanks[1].airDefenseAmmo=2;
  let flight=launchArtilleryGuidedFlight(state),expiredWhileFlying=false;
  while(!flight.done){
   const reacting=flight.defenseDetectionStep!==undefined && (flight.steps-flight.defenseDetectionStep)*GUIDED_STEP*1000>=reactionMs;
   const target=reacting?{x:700,y:0}:flight.steps<100?{x:700,y:200}:{x:700,y:391};
   flight=advanceArtilleryGuidedFlight(state,flight,target);expiredWhileFlying ||= !!flight.interceptorExpired&&!flight.done;
  }
  assert.equal(flight.intercepted,undefined,`${reactionMs}ms reaction`);assert.ok(expiredWhileFlying,`${reactionMs}ms reaction`);assert.equal(flight.interceptor,undefined);
  const result=fireArtilleryShot(state,{...aim,target:{x:700,y:0},guidedTargets:flight.targets});assert.deepEqual(result.shot.path,flight.path);assert.equal(result.state.tanks[1].airDefenseAmmo,1);
 }
 });

 test('interceptor uses broad turns that a guided missile can out-turn',()=>{
  assert.ok(GUIDED_INTERCEPTOR_TURN_RATE<=1);
  assert.ok(GUIDED_INTERCEPTOR_SPEED/GUIDED_INTERCEPTOR_TURN_RATE>=330);
 });
