import assert from 'node:assert/strict';
import test from 'node:test';
import { activateShield, createArtilleryGame, fireArtilleryShot, nextArtilleryRound, resolveArtilleryDroneInterception, skipArtilleryTurn } from './artillery';
const flat=()=> { const state=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,obstacles:0,wind:0,hillHeight:0,roughness:0}}); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };
const miss={angle:45,power:100,weapon:'shell' as const};

test('shield activation preserves the turn and shield expires after five completed turns',()=>{
 const initial=flat(),before=JSON.stringify(initial);let state=activateShield(initial,0);
 assert.equal(state.turn,0);assert.equal(state.current,0);assert.equal(state.revision,1);
 assert.equal(state.tanks[0].shieldTurns,5);assert.equal(state.tanks[0].shield,50);assert.equal(JSON.stringify(initial),before);
 for(let count=4;count>=0;count--) {
  state=count%2===0?fireArtilleryShot(state,miss).state:skipArtilleryTurn(state);
  assert.equal(state.tanks[0].shieldTurns,count);assert.equal(state.tanks[0].shield,count*10);
 }
 assert.equal(state.tanks[0].hp,150);assert.throws(()=>activateShield({...state,current:0}));
 state.phase='over';const fresh=nextArtilleryRound(state);
 assert.ok(fresh.tanks.every(t=>t.shield===0&&t.shieldTurns===0&&t.shieldCharges===1));
});

test('shield still absorbs the fifth completed turn attack before its remaining points expire',()=>{
 let state=activateShield(flat());for(let i=0;i<4;i++)state=skipArtilleryTurn(state);
 assert.equal(state.tanks[0].shieldTurns,1);
 const result=fireArtilleryShot(state,{angle:90,power:10,weapon:'shell'}).state;
 assert.equal(result.tanks[0].hp,122);assert.equal(result.tanks[0].shield,0);assert.equal(result.tanks[0].shieldTurns,0);
});

test('damage breaking the shield clears its remaining turn counter immediately',()=>{
 const state=activateShield(flat());
 const result=fireArtilleryShot(state,{angle:90,power:10,weapon:'heavy'}).state;
 assert.equal(result.tanks[0].shield,0);assert.equal(result.tanks[0].shieldTurns,0);assert.equal(result.tanks[0].hp,136);
});

test('shield damage and ten-point turn decay add together without restoring energy',()=>{
 const state=activateShield(flat());
 const damaged=fireArtilleryShot(state,{angle:90,power:10,weapon:'shell'}).state;
 assert.equal(damaged.tanks[0].hp,150);assert.equal(damaged.tanks[0].shield,2);assert.equal(damaged.tanks[0].shieldTurns,4);
 const expired=skipArtilleryTurn(damaged);
 assert.equal(expired.tanks[0].shield,0);assert.equal(expired.tanks[0].shieldTurns,0);assert.equal(expired.tanks[0].hp,150);
 assert.equal(skipArtilleryTurn(expired).tanks[0].shield,0);
});

test('EMP immunity lasts through the fifth shield turn and ends when it expires',()=>{
 let state=activateShield(flat());state.tanks[1].x=140;
 for(let i=0;i<4;i++)state=skipArtilleryTurn(state);
 state.current=1;
 const emp={angle:90,power:10,weapon:'emp' as const},protectedResult=fireArtilleryShot(state,emp).state;
 assert.equal(protectedResult.tanks[0].hp,150);assert.equal(protectedResult.tanks[0].empTurns,0);assert.equal(protectedResult.tanks[0].shieldTurns,0);
 protectedResult.current=1;
 const exposed=fireArtilleryShot(protectedResult,emp).state;
 assert.ok(exposed.tanks[0].hp<150);assert.equal(exposed.tanks[0].empTurns,2);
});

test('cancelled drone turn expires shields once; post-release wreckage does not spend another turn',()=>{
 let state=activateShield(flat());state=skipArtilleryTurn(state);state=skipArtilleryTurn(state);state=skipArtilleryTurn(state);state=skipArtilleryTurn(state);
 state.tanks[1].airDefenseTurns=2;state.tanks[1].airDefenseAmmo=2;
 const cancelled=resolveArtilleryDroneInterception(state,{x:900,y:60});assert.equal(cancelled.tanks[0].shield,0);assert.equal(cancelled.tanks[0].shieldTurns,0);
 const armed=activateShield(flat()),crashed=resolveArtilleryDroneInterception(armed,{x:900,y:60},false);
 assert.equal(crashed.tanks[0].shieldTurns,5);assert.equal(crashed.tanks[0].shield,50);assert.equal(crashed.turn,armed.turn);
});


test('active shields intercept swept projectiles at the visible dome', async()=>{
 const {artilleryTankContact}=await import('./artillery');const tank=flat().tanks[1];tank.shield=50;
 const hit=artilleryTankContact(tank,{x:tank.x,y:tank.y-100},{x:tank.x,y:tank.y});
 assert.ok(hit);assert.equal(hit.y,tank.y-40);
 tank.shield=0;const bare=artilleryTankContact(tank,{x:tank.x,y:tank.y-100},{x:tank.x,y:tank.y});assert.ok(bare&&bare.y>hit.y);
});

test('spawn positions vary between seeds and rounds while keeping allies on their side',()=>{
 const make=(seed:number)=>createArtilleryGame({players:4,humanCount:2,scene:{seed,obstacles:6}});
 const a=make(1),b=make(2);assert.notDeepEqual(a.tanks.map(t=>t.x),b.tanks.map(t=>t.x));
 a.phase='over';assert.notDeepEqual(nextArtilleryRound(a).tanks.map(t=>t.x),a.tanks.map(t=>t.x));
 for(const players of [2,3,4]) {const first=createArtilleryGame({players,humanCount:1,teamMode:false,scene:{seed:1}}),second=createArtilleryGame({players,humanCount:1,teamMode:false,scene:{seed:2}});assert.notDeepEqual(first.tanks.map(t=>t.x),second.tanks.map(t=>t.x));}
 for(let seed=1;seed<=30;seed++) {const state=make(seed);for(const t of state.tanks){assert.ok(t.x>35&&t.x<965);assert.equal(t.x<500,t.team===0);for(const other of state.tanks)if(t.id!==other.id)assert.ok(Math.abs(t.x-other.x)>=60);}}
});


test('payload families detonate on shields instead of penetrating or drilling through them', async()=>{
 const {traceShot}=await import('./artillery');
 for(const weapon of ['shell','burst','heavy','drill','bunker','ricochet','emp','hellfire','grenade','shellshock'] as const){
  const state=flat(),aim={angle:45,power:40,weapon,target:{x:650,y:365},droneOrigin:{x:300,y:60}};
  const original=traceShot(state,aim),path=original.paths?.[0]??original.path;
  const point=path.find((p,i)=>i>4&&p.x>180&&p.x<750&&p.y<300&&p.y>80&&(!original.splitPoint||i>(original.splitIndex??0)));
  assert.ok(point,weapon);const tank=state.tanks[1];tank.x=point.x;tank.y=point.y+40;tank.shield=50;tank.shieldTurns=5;
  const shot=traceShot(state,aim);
  assert.ok(shot.explosions.some(p=>Math.abs(Math.hypot(p.x-tank.x,p.y-(tank.y-8))-32)<1e-5&&p.y<=tank.y-8),weapon);
  if(weapon==='bunker')assert.equal(shot.burrowStart,undefined);
  if(weapon==='grenade')assert.ok(shot.fuseDurationMs!<5000);
 }
});

test('airstrike shield contact drains shield energy without passing through it',async()=>{
 const {traceShot}=await import('./artillery');const state=flat();state.airstrike.unlocked=true;
 const aim={angle:90,power:50,weapon:'airstrike' as const},preview=traceShot(state,aim);
 state.tanks[1].x=preview.explosions[0].x;state.tanks[1].shield=50;state.tanks[1].shieldTurns=5;
 const result=fireArtilleryShot(state,aim);assert.ok(result.shot.explosions.some(p=>p.y===state.tanks[1].y-40));
 assert.ok(result.state.tanks[1].shield<40);
});

test('every tank receives randomized slots rather than a fixed player order',()=>{
 for(const players of [2,3,4]){
  const ranks=Array.from({length:players},()=>new Set<number>());
  for(let seed=1;seed<=80;seed++){
   const s=createArtilleryGame({players,humanCount:1,teamMode:false,scene:{seed}}),sorted=[...s.tanks].sort((a,b)=>a.x-b.x);
   s.tanks.forEach(t=>ranks[t.id].add(sorted.findIndex(other=>other.id===t.id)));
   for(let i=1;i<sorted.length;i++)assert.ok(sorted[i].x-sorted[i-1].x>=80);
  }
  assert.ok(ranks.every(r=>r.size===players));
 }
 const ordering=new Set<number>();for(let seed=1;seed<=80;seed++){const s=createArtilleryGame({players:4,humanCount:1,teamMode:true,scene:{seed}});ordering.add(s.tanks[0].x<s.tanks[2].x?0:2);}
 assert.equal(ordering.size,2);
});

test('asymmetric teams retain safe starting separation',()=>{
 for(const teams of [[0,0,0,1],[0,1,1,1]])for(let seed=1;seed<=80;seed++){
  const state=createArtilleryGame({players:4,humanCount:1,teamMode:true,teams,scene:{seed}});
  const sorted=[...state.tanks].sort((a,b)=>a.x-b.x);
  for(let i=1;i<sorted.length;i++)assert.ok(sorted[i].x-sorted[i-1].x>=60);
 }
});

 test('direct guided and Hellfire shield impacts spend nominal energy and overflow into HP',async()=>{
 const {traceShot,ARTILLERY_WEAPONS}=await import('./artillery');
 for(const weapon of ['guided','hellfire'] as const)for(const shield of [50,20]){
  const state=flat(),aim={angle:90,power:50,weapon,target:{x:650,y:365},droneOrigin:{x:300,y:60}};
  const preview=traceShot(state,aim),point=preview.path.find((p,i)=>i>4&&p.x>180&&p.x<750&&p.y>80&&p.y<280);assert.ok(point,weapon);
  const defender=state.tanks[1];defender.x=point.x;defender.y=point.y+40;defender.shield=shield;defender.shieldTurns=5;
  const result=fireArtilleryShot(state,aim),hit=result.shot.explosions[0];assert.ok(hit);
  assert.ok(Math.abs(Math.hypot(hit.x-defender.x,hit.y-(defender.y-8))-32)<1e-5);
  assert.equal(result.state.tanks[1].shield,Math.max(0,shield-ARTILLERY_WEAPONS[weapon].damage-10),weapon);
  assert.equal(result.state.tanks[1].hp,150-Math.max(0,ARTILLERY_WEAPONS[weapon].damage-shield)-Math.floor(Math.max(0,result.state.tanks[1].y-defender.y-20)*.6),weapon);
 }
 });

 test('successive airstrike shield contacts retain nominal impact energy after shield depletion',async()=>{
 const {traceShot,ARTILLERY_WEAPONS}=await import('./artillery');const state=flat();state.airstrike.unlocked=true;
 const aim={angle:90,power:50,weapon:'airstrike' as const};let preview=traceShot(state,aim);while(Math.abs(preview.explosions[0].x-preview.explosions[3].x)>40){state.scene.seed++;preview=traceShot(state,aim);}const tank=state.tanks[1];tank.x=(preview.explosions[0].x+preview.explosions[3].x)/2;tank.shield=20;tank.shieldTurns=5;tank.hp=1000;
 const result=fireArtilleryShot(state,aim);
 const nominal=result.shot.explosions.reduce((sum,p)=>{const direct=p.y<=tank.y-8+1e-6&&Math.abs(Math.hypot(p.x-tank.x,p.y-(tank.y-8))-32)<1e-5;const distance=direct?0:Math.hypot(p.x-tank.x,p.y-tank.y);return sum+Math.round(ARTILLERY_WEAPONS.airstrike.damage*Math.max(0,Math.min(1,1-Math.max(0,distance-13)/p.radius)));},0);
 assert.ok(result.shot.explosions.filter(p=>p.y<tank.y-8).length>=2);
 const fall=Math.floor(Math.max(0,result.state.tanks[1].y-tank.y-20)*.6);
 assert.equal(result.state.tanks[1].hp,1000-Math.max(0,nominal-20)-fall);assert.equal(result.state.tanks[1].shield,0);
 });
