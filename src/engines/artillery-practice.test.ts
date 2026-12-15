import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTILLERY_WEAPON_ORDER, createArtilleryGame, fireArtilleryShot, getArtilleryDronePosition, hasArtilleryWeapon, nextArtilleryRound, traceShot } from './artillery';
import { chooseArtilleryShot } from '../ai/artillery-ai';
const flat = (practice = false) => { const state=createArtilleryGame({ players: 2, humanCount: 2, rules: { practice }, scene: { seed: 1200, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } }); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };
test('practice repeatedly fires ordinary payloads with empty reserves and preserves stored ammo', () => {
  for (const weapon of ARTILLERY_WEAPON_ORDER) {
    if (weapon === 'watermelon') continue; // This Easter egg is one use even in Practice.
    let state = flat(true);
    for (const tank of state.tanks) { tank.hp = 10000; for (const key of Object.keys(tank.ammo) as (keyof typeof tank.ammo)[]) tank.ammo[key] = 0; }
    for (let attempt = 0; attempt < 4; attempt++) {
      assert.equal(hasArtilleryWeapon(state, weapon), true, weapon);
      state = fireArtilleryShot(state, { angle: 45, power: 40, weapon, target: { x: 500, y: 300 } }, state.revision, { now: 0 }).state;
      assert.equal(state.airstrike.used, false);
      assert.ok(state.tanks.every(tank => Object.values(tank.ammo).every(ammo => ammo === 0)));
    }
  }
});
test('normal ammunition and each tank’s strike charge reset each round; practice persists', () => {
  let state = flat(); assert.equal(state.rules.practice, false); assert.equal(hasArtilleryWeapon(state, 'airstrike'), false);
  state.airstrike.unlocked = true;
  state = fireArtilleryShot(state, { angle: 45, power: 50, weapon: 'airstrike' }).state;
  assert.equal(state.airstrike.used, true); assert.equal(state.tanks[0].ammo.airstrike, 0); assert.equal(state.tanks[1].ammo.airstrike, 1);
  state.phase = 'over'; state = nextArtilleryRound(state);
  assert.equal(state.airstrike.used, false); assert.equal(hasArtilleryWeapon(state, 'airstrike'), false); assert.equal(state.tanks[0].ammo.airstrike, 1);
  state.tanks[state.current].ammo.heavy = 0; assert.equal(hasArtilleryWeapon(state, 'heavy'), false);
  const practice = flat(true); practice.phase = 'over'; const next = nextArtilleryRound(practice);
  assert.equal(next.rules.practice, true); assert.equal(hasArtilleryWeapon(next, 'airstrike'), true);
});
test('practice unlimited ammunition cannot bypass EMP support disruption', () => {
  const state = flat(true); state.tanks[0].empTurns = 1;
  for (const tank of state.tanks) for (const key of Object.keys(tank.ammo) as (keyof typeof tank.ammo)[]) tank.ammo[key] = 0;
  assert.equal(hasArtilleryWeapon(state, 'emp'), true);
  for (const weapon of ['hellfire', 'airstrike'] as const) {
    assert.equal(hasArtilleryWeapon(state, weapon), false);
    assert.throws(() => fireArtilleryShot(state, { angle: 45, power: 50, weapon, target: { x: 500, y: 300 } }), /EMP/);
  }
  const aim = chooseArtilleryShot(state, 'hard', () => 0.5); assert.ok(hasArtilleryWeapon(state, aim.weapon));
  const result = fireArtilleryShot(state, aim).state; assert.equal(result.tanks[0].empTurns, 0);
});
test('drone moves right for one pass without reversing or wrapping', () => {
  const state = flat(); assert.equal(getArtilleryDronePosition(state, 0).x, -40);
  let prior = getArtilleryDronePosition(state, 0);
  for (let i = 1; i <= 2400; i++) { const next = getArtilleryDronePosition(state, i / 100); assert.ok(next.x >= -40 && next.x <= 1040); assert.ok(next.x >= prior.x); if(i>1200) assert.equal(next.x,1040); prior = next; }
  assert.deepEqual(getArtilleryDronePosition(state, 12), getArtilleryDronePosition(state, 24));
  for (const x of [-50, -40, 1040, 1050]) assert.doesNotThrow(() => traceShot(state, { angle: 90, power: 50, weapon: 'hellfire', target: { x: 500, y: 365 }, droneOrigin: { x, y: 60 } }));
  for (const x of [-51, 1051]) assert.throws(() => traceShot(state, { angle: 90, power: 50, weapon: 'hellfire', target: { x: 500, y: 365 }, droneOrigin: { x, y: 60 } }));
});
test('Bunker tilts in incoming direction, marks first contact, and Drill stays vertical', () => {
  for (const [current, angle, direction] of [[0,45,1],[1,135,-1]]) {
    const state = flat(); state.current = current; const bunker = traceShot(state, {angle,power:40,weapon:'bunker'}); const start = bunker.burrowStart!, end = bunker.explosions[0];
    assert.deepEqual(bunker.path[bunker.burrowStartIndex!], start); assert.equal(end.y-start.y,130); assert.ok(Math.abs((end.x-start.x)*direction-32.41364)<0.001);
    const drill = traceShot(state,{angle,power:40,weapon:'drill'}); assert.equal(drill.explosions[0].x,start.x); assert.equal(drill.explosions[0].y-start.y,45);
  }
});
test('Bunker stops at depth 550 and misses when angled penetration exits a world edge', () => {
  const deep = flat(); deep.terrain.fill(490); deep.tanks.forEach(t => t.y=481);
  assert.equal(traceShot(deep,{angle:45,power:40,weapon:'bunker'}).explosions[0].y,550);
  for (const [x,angle] of [[920,45],[80,135]]) {
    const state = flat(); state.tanks[0].x=x; state.tanks[1].x=500;
    const shot=traceShot(state,{angle,power:10,weapon:'bunker'}); assert.ok(shot.burrowStart); assert.equal(shot.explosions.length,0); assert.ok(shot.path.at(-1)!.x<0 || shot.path.at(-1)!.x>1000);
  }
});



test('Bunker contact index starts at the first contact sample even when flight sampled impact', () => {
  const state = flat(); state.obstacles=[{id:0,kind:'building',x:170,y:160,width:35,height:205,hp:60,maxHp:60}];
  for(let power=10;power<=70;power++) {
    const shot=traceShot(state,{angle:45,power,weapon:'bunker'}); if(!shot.burrowStart) continue;
    assert.equal(shot.burrowStartIndex, shot.path.findIndex(p=>p.x===shot.burrowStart!.x && p.y===shot.burrowStart!.y));
  }
});
