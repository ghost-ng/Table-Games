import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseArtilleryShot, chooseArtilleryMove } from './artillery-ai';
import { createArtilleryGame, hasArtilleryWeapon, ARTILLERY_START_HEALTH, moveArtilleryTank, fireArtilleryShot } from '../engines/artillery';
test('AI returns legal reproducible shots and preserves its input', () => {
  const state = createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players: 2, humanCount: 0, rng: () => 0.5 }), before = JSON.stringify(state);
  state.tanks[0].ammo = { burst: 0, quake: 0, heavy: 0, drill: 0, emp: 0, ricochet: 0, bunker: 0, shellshock: 0, hellfire: 0, airstrike: 0 };
  const shot = chooseArtilleryShot(state, 'hard', () => 0.5);
  assert.deepEqual(shot, chooseArtilleryShot(state, 'hard', () => 0.5));
  assert.equal(shot.weapon, 'shell'); assert.ok(shot.angle >= 5 && shot.angle <= 175); assert.ok(shot.power >= 10 && shot.power <= 100);
  assert.doesNotThrow(() => fireArtilleryShot(state, shot));
  state.tanks[0].ammo = { burst: 3, quake: 2, heavy: 2, drill: 2, emp: 2, ricochet: 2, bunker: 2, shellshock: 2, hellfire: 1, airstrike: 1 }; assert.equal(JSON.stringify(state), before);
});
test('hard AI uses visible physics to damage an opponent on flat ground', () => {
  const state = createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players: 2, humanCount: 0, rng: () => 0.5 });
  state.terrain.fill(400); state.wind = 0; state.tanks.forEach(t => t.y = 391);
  const result = fireArtilleryShot(state, chooseArtilleryShot(state, 'hard', () => 0.5));
  assert.ok(result.state.tanks[1].hp < state.tanks[1].hp); assert.equal(state.tanks[0].hp, ARTILLERY_START_HEALTH);
});
test('AI rejects an ended round and nonfinite randomness', () => {
  const state = createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players: 2, humanCount: 0, rng: () => 0.5 });
  assert.throws(() => chooseArtilleryShot(state, 'normal', () => NaN));
  state.phase = 'over'; assert.throws(() => chooseArtilleryShot(state));
});

test('team AI targets an enemy across the battlefield rather than its nearby ally', () => {
  const state = createArtilleryGame({ players: 4, humanCount: 0, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.terrain.fill(400); state.tanks.forEach(t => t.y = 391);
  const shot = chooseArtilleryShot(state, 'hard', () => 0.5);
  const result = fireArtilleryShot(state, shot).state;
  assert.ok(result.tanks[1].hp < ARTILLERY_START_HEALTH || result.tanks[3].hp < ARTILLERY_START_HEALTH);
  assert.equal(result.tanks[2].hp, ARTILLERY_START_HEALTH); assert.equal(result.tanks[0].hp, ARTILLERY_START_HEALTH);
});

test('AI avoids EMP against shields and values its bonus against unshielded enemies', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.terrain.fill(400); state.tanks.forEach(t => t.y = 391); state.tanks[1].shield = 50;
  state.tanks[0].ammo = { burst: 0, quake: 0, heavy: 0, drill: 0, emp: 2, ricochet: 0, bunker: 0, shellshock: 0, hellfire: 0, airstrike: 0 };
  assert.equal(chooseArtilleryShot(state, 'hard', () => 0.5).weapon, 'shell');
  state.tanks[1].shield = 0;
  const emp = chooseArtilleryShot(state, 'hard', () => 0.5); assert.equal(emp.weapon, 'emp');
  const outcome = fireArtilleryShot(state, emp).state; assert.equal(outcome.tanks[1].shield, 0); assert.ok(outcome.tanks[1].hp < ARTILLERY_START_HEALTH);
  state.tanks[0].ammo.emp = 0; assert.equal(chooseArtilleryShot(state, 'hard', () => 0.5).weapon, 'shell');
  state.tanks[0].ammo.heavy = 2; state.tanks[1].shield = 0; assert.equal(chooseArtilleryShot(state, 'hard', () => 0.5).weapon, 'heavy');
});

test('AI spends a timely EMP bonus on another payload instead of chaining EMP', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.terrain.fill(400); state.tanks.forEach(t => t.y = 391); state.tanks[1].x = 140; state.tanks[1].shield = 0;
  const stunned = fireArtilleryShot(state, { angle: 90, power: 10, weapon: 'emp' }, undefined, { now: 1000 }).state;
  assert.ok(stunned.empWindow);
  const shot = chooseArtilleryShot(stunned, 'hard', () => 0.5); assert.notEqual(shot.weapon, 'emp');
  assert.doesNotThrow(() => fireArtilleryShot(stunned, shot, stunned.revision, { now: 2000 }));
});


test('AI movement preserves fuel on flat ground and selects only legal meaningful improvements', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  assert.equal(chooseArtilleryMove(state), null);
  state.terrain = state.terrain.map((height, i) => height - Math.min(30, Math.max(0, i * 5 - 100)));
  state.baselineTerrain = [...state.terrain];
  const before = JSON.stringify(state), direction = chooseArtilleryMove(state);
  assert.equal(direction, 1); const moved = moveArtilleryTank(state, direction!, 20, state.revision, 0);
  assert.ok(moved.tanks[0].x > state.tanks[0].x); assert.ok(moved.tanks[0].y < state.tanks[0].y);
  assert.equal(JSON.stringify(state), before); assert.doesNotThrow(() => fireArtilleryShot(moved, chooseArtilleryShot(moved, 'hard', () => 0.5)));
  moved.tanks[0].fuel = 0; assert.equal(chooseArtilleryMove(moved), null);
});


test('AI never chooses the shared airstrike while locked or after another player has used it', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, hillHeight: 0, roughness: 0, wind: 0 } });
  const locked = chooseArtilleryShot(state, 'normal', () => 0.5); assert.notEqual(locked.weapon, 'airstrike'); assert.equal(hasArtilleryWeapon(state, locked.weapon), true);
  state.airstrike.unlocked = true; state.airstrike.used = true;
  const used = chooseArtilleryShot(state, 'normal', () => 0.5); assert.notEqual(used.weapon, 'airstrike'); assert.equal(hasArtilleryWeapon(state, used.weapon), true);
  state.airstrike.used = false;
  const available = chooseArtilleryShot(state, 'normal', () => 0.5); assert.equal(hasArtilleryWeapon(state, available.weapon), true);
});

test('AI uses a legal drone strike against an enemy behind launch-blocking cover and respects empty ammo', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 600, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
  state.tanks[1].x = 700;
  state.obstacles = [{ id: 0, kind: 'building', x: 145, y: 0, width: 30, height: 365, hp: 60, maxHp: 60 }];
  const before = JSON.stringify(state), aim = chooseArtilleryShot(state, 'hard', () => 0.5);
  assert.equal(aim.weapon, 'hellfire'); assert.deepEqual(aim.target, { x: 700, y: 356 }); assert.ok(aim.droneOrigin && aim.droneOrigin.x>=-40 && aim.droneOrigin.x<=1040); assert.equal(aim.droneOrigin.y,60);
  const outcome = fireArtilleryShot(state, aim).state;
  assert.ok(outcome.tanks[1].hp < state.tanks[1].hp); assert.equal(outcome.tanks[0].ammo.hellfire, 0); assert.equal(JSON.stringify(state), before);
  state.tanks[0].ammo.hellfire = 0; assert.notEqual(chooseArtilleryShot(state, 'hard', () => 0.5).weapon, 'hellfire');
});



test('easy bots use standard shells and deal substantially less damage across aiming errors',()=>{
 const state=createArtilleryGame({players:2,humanCount:0,scene:{seed:1,hillHeight:0,roughness:0,obstacles:0,wind:0}});
 let easy=0,normal=0;
 for(let i=0;i<21;i++){
  const random=()=> (i+.5)/21;
  const shot=chooseArtilleryShot(state,'easy',random);assert.equal(shot.weapon,'shell');
  easy+=state.tanks[1].hp-fireArtilleryShot(state,shot).state.tanks[1].hp;
  normal+=state.tanks[1].hp-fireArtilleryShot(state,chooseArtilleryShot(state,'normal',random)).state.tanks[1].hp;
 }
 assert.ok(normal>0);assert.ok(easy<normal*.6,JSON.stringify({easy,normal}));
});

test('normal bots reserve special payloads for occasional turns',()=>{
 const state=createArtilleryGame({players:2,humanCount:0,scene:{seed:1,hillHeight:0,roughness:0,obstacles:0,wind:0}});
 for(const turn of [0,2,6,8]){state.turn=turn;assert.equal(chooseArtilleryShot(state,'normal',()=>.5).weapon,'shell');}
});
test('normal bots deal less damage than hard across a spread of aiming errors',()=>{
 const state=createArtilleryGame({players:2,humanCount:0,scene:{seed:1,hillHeight:0,roughness:0,obstacles:0,wind:0}});
 let normal=0,hard=0;
 for(let i=0;i<21;i++){const rng=()=>(i+.5)/21;normal+=state.tanks[1].hp-fireArtilleryShot(state,chooseArtilleryShot(state,'normal',rng)).state.tanks[1].hp;hard+=state.tanks[1].hp-fireArtilleryShot(state,chooseArtilleryShot(state,'hard',rng)).state.tanks[1].hp;}
 assert.ok(hard>0);assert.ok(normal<hard*.65,JSON.stringify({normal,hard}));
});
