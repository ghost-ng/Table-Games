import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseArtilleryShot, chooseArtilleryMove, shouldActivateArtilleryAirDefense, artilleryDroneReleaseTime, chooseArtilleryDefenses } from './artillery-ai';
import { createArtilleryGame, traceShot, getArtilleryDronePosition, activateArtilleryAirDefense, activateArtilleryCrabWalk, activateShield, hasArtilleryWeapon, ARTILLERY_START_HEALTH, moveArtilleryTank, fireArtilleryShot } from '../engines/artillery';
test('AI returns legal reproducible shots and preserves its input', () => {
  const state = createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players: 2, humanCount: 0, rng: () => 0.5 }), before = JSON.stringify(state);
  state.tanks[0].ammo = { guided: 0, grenade: 0, watermelon: 0, burst: 0, quake: 0, heavy: 0, drill: 0, emp: 0, ricochet: 0, bunker: 0, shellshock: 0, hellfire: 0, airstrike: 0 };
  const shot = chooseArtilleryShot(state, 'hard', () => 0.5);
  assert.deepEqual(shot, chooseArtilleryShot(state, 'hard', () => 0.5));
  assert.equal(shot.weapon, 'shell'); assert.ok(shot.angle >= 5 && shot.angle <= 175); assert.ok(shot.power >= 10 && shot.power <= 100);
  assert.doesNotThrow(() => fireArtilleryShot(state, shot));
  state.tanks[0].ammo = { guided: 2, grenade: 3, watermelon: 0, burst: 3, quake: 2, heavy: 2, drill: 2, emp: 2, ricochet: 2, bunker: 2, shellshock: 2, hellfire: 1, airstrike: 1 }; assert.equal(JSON.stringify(state), before);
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

test('AI avoids EMP against shields and values support disruption against unshielded enemies', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.terrain.fill(400); state.tanks.forEach(t => t.y = 391); state.tanks[1].shield = 50; state.tanks[1].shieldTurns = 5;
  state.tanks[0].ammo = { guided: 0, grenade: 0, watermelon: 0, burst: 0, quake: 0, heavy: 0, drill: 0, emp: 2, ricochet: 0, bunker: 0, shellshock: 0, hellfire: 0, airstrike: 0 };
  assert.equal(chooseArtilleryShot(state, 'hard', () => 0.5).weapon, 'shell');
  state.tanks[1].shield = 0; state.airstrike.unlocked = true;
  const emp = chooseArtilleryShot(state, 'hard', () => 0.5); assert.equal(emp.weapon, 'emp');
  const outcome = fireArtilleryShot(state, emp).state; assert.equal(outcome.tanks[1].shield, 0); assert.ok(outcome.tanks[1].hp < ARTILLERY_START_HEALTH);
  state.tanks[0].ammo.emp = 0; assert.equal(chooseArtilleryShot(state, 'hard', () => 0.5).weapon, 'shell');
  state.tanks[0].ammo.heavy = 2; state.tanks[1].shield = 0; assert.equal(chooseArtilleryShot(state, 'hard', () => 0.5).weapon, 'heavy');
});

test('AI respects EMP support locks and fires a legal ordinary turn', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.tanks[0].empTurns = 1; state.airstrike.unlocked = true;
  const shot = chooseArtilleryShot(state, 'hard', () => 0.5);
  assert.notEqual(shot.weapon, 'hellfire'); assert.notEqual(shot.weapon, 'airstrike');
  assert.equal(fireArtilleryShot(state, shot).state.tanks[0].empTurns, 0);
});


test('AI movement preserves fuel on flat ground and selects only legal meaningful improvements', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.tanks[0].x=100; state.tanks[1].x=900;
  assert.equal(chooseArtilleryMove(state), null);
  state.terrain = state.terrain.map((height, i) => height - Math.min(30, Math.max(0, i * 5 - 100)));
  state.baselineTerrain = [...state.terrain];
  const before = JSON.stringify(state), direction = chooseArtilleryMove(state);
  assert.equal(direction, 1); const moved = moveArtilleryTank(state, direction!, 20, state.revision, 0);
  assert.ok(moved.tanks[0].x > state.tanks[0].x); assert.ok(moved.tanks[0].y < state.tanks[0].y);
  assert.equal(JSON.stringify(state), before); assert.doesNotThrow(() => fireArtilleryShot(moved, chooseArtilleryShot(moved, 'hard', () => 0.5)));
  moved.tanks[0].fuel = 0; assert.equal(chooseArtilleryMove(moved), null);
});


test('AI keeps its own airstrike after another player uses theirs', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, hillHeight: 0, roughness: 0, wind: 0 } });
  const locked = chooseArtilleryShot(state, 'normal', () => 0.5); assert.notEqual(locked.weapon, 'airstrike'); assert.equal(hasArtilleryWeapon(state, locked.weapon), true);
  state.airstrike.unlocked = true; state.airstrike.used = true;
  assert.equal(hasArtilleryWeapon(state, 'airstrike'), true);
  state.tanks[0].ammo.airstrike = 0;
  const used = chooseArtilleryShot(state, 'normal', () => 0.5); assert.notEqual(used.weapon, 'airstrike'); assert.equal(hasArtilleryWeapon(state, used.weapon), true);
  state.tanks[0].ammo.airstrike = 1;
  const available = chooseArtilleryShot(state, 'normal', () => 0.5); assert.equal(hasArtilleryWeapon(state, available.weapon), true);
});

test('AI uses a legal drone strike against an enemy behind launch-blocking cover and respects empty ammo', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 600, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
  state.tanks[0].x = 100; state.tanks[1].x = 700;
  state.obstacles = [{ id: 0, kind: 'building', x: 145, y: -100, width: 30, height: 465, hp: 60, maxHp: 60 }];
  const before = JSON.stringify(state), aim = chooseArtilleryShot(state, 'hard', () => 0.5);
  assert.equal(aim.weapon, 'hellfire'); assert.deepEqual(aim.target, { x: 700, y: 356 }); assert.ok(aim.droneOrigin && aim.droneOrigin.x>=-40 && aim.droneOrigin.x<=1040); assert.equal(aim.droneOrigin.y,60);
  const outcome = fireArtilleryShot(state, aim).state;
  assert.ok(outcome.tanks[1].hp < state.tanks[1].hp); assert.equal(outcome.tanks[0].ammo.hellfire, 0); assert.equal(JSON.stringify(state), before);
  state.tanks[0].ammo.hellfire = 0; assert.notEqual(chooseArtilleryShot(state, 'hard', () => 0.5).weapon, 'hellfire');
});



test('easy bots use standard shells and deal substantially less damage across aiming errors',()=>{
 const state=createArtilleryGame({players:2,humanCount:0,scene:{seed:1,hillHeight:0,roughness:0,obstacles:0,wind:0}});
 state.tanks[0].x=100;state.tanks[1].x=900;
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


test('bots arm air defense against available enemy Hellfire, preserve shot, and conserve spent protection', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0 } });
  assert.equal(shouldActivateArtilleryAirDefense(state), true);
  const defended = activateArtilleryAirDefense(state);
  assert.equal(defended.current, state.current); assert.equal(defended.turn, state.turn);
  assert.equal(shouldActivateArtilleryAirDefense(defended), false);
  defended.tanks[0].airDefenseTurns = 0; assert.equal(shouldActivateArtilleryAirDefense(defended), false);
  state.tanks[1].empTurns = 2; assert.equal(shouldActivateArtilleryAirDefense(state), false);
  state.tanks[1].empTurns = 0; state.tanks[1].ammo.hellfire = 0; assert.equal(shouldActivateArtilleryAirDefense(state), true);
  state.tanks[1].ammo.guided = 0; assert.equal(shouldActivateArtilleryAirDefense(state), false);
  state.rules.practice = true; assert.equal(shouldActivateArtilleryAirDefense(state), true);
  state.tanks[1].hp = 0; assert.equal(shouldActivateArtilleryAirDefense(state), false);
});

test('air defense ignores allies and AI does not read hidden enemy defenses when choosing shots', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0 } });
  const shot = chooseArtilleryShot(state, 'normal', () => .5);
  state.tanks[1].airDefenseTurns = 4; state.tanks[1].airDefenseAmmo = 2;
  assert.deepEqual(chooseArtilleryShot(state, 'normal', () => .5), shot);
  state.teamMode = true; state.tanks[1].team = state.tanks[0].team;
  assert.equal(shouldActivateArtilleryAirDefense(state), false);
});

test('normal AI can use Hellfire to get past blocking cover with imperfect targeting', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 600, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
  state.tanks[0].x = 100; state.tanks[1].x = 700;
  state.obstacles = [{ id: 0, kind: 'building', x: 145, y: -100, width: 30, height: 465, hp: 60, maxHp: 60 }];
  const aim = chooseArtilleryShot(state, 'normal', () => .75);
  assert.equal(aim.weapon, 'hellfire'); assert.notEqual(aim.target!.x, state.tanks[1].x);
  assert.doesNotThrow(() => fireArtilleryShot(state, aim));
  for (const current of [0, 1]) {
    state.current = current;
    const droneOrigin = getArtilleryDronePosition(state, 3);
    assert.equal(artilleryDroneReleaseTime(state, { ...aim, droneOrigin }), 3);
  }
});

test('available airstrike is useful to sheltered bots and its two bursts deal stronger damage', () => {
  for (const difficulty of ['easy', 'normal', 'hard'] as const) {
    const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
    state.turn = difficulty === 'easy' ? 7 : 4; state.airstrike.unlocked = true;
    const actor = state.tanks[0]; for (const weapon of Object.keys(actor.ammo) as (keyof typeof actor.ammo)[]) actor.ammo[weapon] = weapon === 'airstrike' ? 1 : 0;
    const air = { angle: 90, power: 50, weapon: 'airstrike' as const };
    const strike = traceShot(state, air); assert.equal(strike.explosions.length, 6);
    state.tanks[1].x = strike.explosions[2].x;
    // Shelter is visible protection; the bot cannot know the actual random impacts.
    actor.x = 100;
    state.obstacles = [-1, 1].map((side, id) => ({ id, kind: 'building' as const, x: actor.x + side * 45, y: -100, width: 20, height: 465, hp: 60, maxHp: 60 }));
    state.obstacles.push({ id: 2, kind: 'building', x: actor.x, y: 200, width: 120, height: 10, hp: 10000, maxHp: 10000 });
    const chosen = chooseArtilleryShot(state, difficulty, () => .5);
    assert.equal(chosen.weapon, 'airstrike', difficulty);
    const result = fireArtilleryShot(state, air).state;
    assert.ok(state.tanks[1].hp - result.tanks[1].hp > 24);
    assert.equal(result.airstrike.used, true);
  }
});


test('ground payload choices reflect tactical value and conserve weaker grenades on open ground', () => {
  const cases = [ ['grenade', 180, false], ['burst', 180, false], ['quake', 260, false], ['heavy', 180, false], ['emp', 180, false], ['ricochet', 180, false], ['bunker', 260, true], ['shellshock', 180, false] ] as const;
  for (const [weapon, x, cover] of cases) {
    const state = createArtilleryGame({ players: 2, humanCount: 0, teamMode: false, scene: { seed: 1, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
    state.tanks[0].x = 100; state.tanks[1].x = x;
    for (const w of Object.keys(state.tanks[0].ammo) as (keyof typeof state.tanks[0]['ammo'])[]) state.tanks[0].ammo[w] = w === weapon ? 2 : 0;
    if (cover) state.obstacles = [{ id: 0, kind: 'building', x: (100+x)/2, y: 220, width: 35, height: 145, hp: 60, maxHp: 60 }];
    const before = JSON.stringify(state), aim = chooseArtilleryShot(state, 'hard', () => .5);
    // The smaller 28-damage grenade should not displace a stronger direct Standard hit.
    assert.equal(aim.weapon, weapon === 'grenade' ? 'shell' : weapon); const result = fireArtilleryShot(state, aim).state;
    assert.ok(result.tanks[1].hp < state.tanks[1].hp || result.obstacles.some((o,i) => o.hp < state.obstacles[i].hp || o.kind === 'rubble'), weapon);
    assert.equal(JSON.stringify(state), before);
    state.tanks[0].ammo[weapon] = 0; assert.equal(chooseArtilleryShot(state, 'hard', () => .5).weapon, 'shell');
  }
});

test('defense planner uses shields for danger, reserves Crab Walk, and does not spend a firing turn', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
  state.tanks[0].hp = 80;
  assert.deepEqual(chooseArtilleryDefenses(state), ['air', 'shield']);
  let prepared = state;
  for (const defense of chooseArtilleryDefenses(state)) prepared = defense === 'air' ? activateArtilleryAirDefense(prepared) : activateShield(prepared);
  assert.equal(prepared.current, state.current); assert.equal(prepared.turn, state.turn);
  assert.deepEqual(chooseArtilleryDefenses(prepared), []);
  prepared.tanks[0].shield = 0; prepared.tanks[0].shieldTurns = 0;
  assert.deepEqual(chooseArtilleryDefenses(prepared), ['crab']);
  const armed = activateArtilleryCrabWalk(prepared); assert.deepEqual(chooseArtilleryDefenses(armed), []);
  assert.equal(armed.tanks[0].crabWalkCharges, 0); assert.equal(armed.turn, state.turn);
});

test('AI conserves Crab Walk without fuel, space, or a living enemy', () => {
  for (const blocked of ['fuel','cover','crater','dead']) {
    const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
    const actor = state.tanks[0]; actor.hp = 70; actor.shieldCharges = 0; actor.airDefenseCharges = 0;
    if (blocked === 'fuel') actor.fuel = 0;
    if (blocked === 'cover') state.obstacles = [-1,1].map((direction,id) => ({id,kind:'building',x:actor.x+direction*19,y:330,width:10,height:35,hp:60,maxHp:60}));
    if (blocked === 'crater') { state.baselineTerrain.fill(300); state.terrain = state.terrain.map((h,i) => Math.abs(i*5-actor.x)<7?h:300); }
    if (blocked === 'dead') state.tanks[1].hp = 0;
    assert.deepEqual(chooseArtilleryDefenses(state), [], blocked);
  }
});

test('last special ammunition is conserved when a standard shell can finish the target', () => {
  const state = createArtilleryGame({players:2,humanCount:0,scene:{seed:1,hillHeight:0,roughness:0,obstacles:0,wind:0}});
  state.tanks[1].x = 180; state.tanks[1].hp = 1;
  for (const w of Object.keys(state.tanks[0].ammo) as (keyof typeof state.tanks[0]['ammo'])[]) state.tanks[0].ammo[w] = 1;
  const aim = chooseArtilleryShot(state, 'hard', () => .5);
  assert.equal(aim.weapon, 'shell'); assert.equal(fireArtilleryShot(state, aim).state.tanks[1].hp, 0);
});

test('AI uses a grenade rebound through natural cover when its standard shot cannot hurt the enemy', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, teamMode: false, scene: { seed: 6, obstacles: 8, wind: 0 } });
  state.turn = 4; state.moonFallen = true;
  for (const weapon of Object.keys(state.tanks[0].ammo) as (keyof (typeof state.tanks)[number]['ammo'])[]) state.tanks[0].ammo[weapon] = weapon === 'grenade' ? 2 : 0;
  const before = JSON.stringify(state), aim = chooseArtilleryShot(state, 'normal', () => .5);
  assert.equal(aim.weapon, 'grenade');
  const result = fireArtilleryShot(state, aim);
  assert.ok(result.shot.bounces?.length, 'The grenade rebounds from the intervening cover.');
  assert.equal(state.tanks[1].hp - result.state.tanks[1].hp, 28);
  assert.equal(JSON.stringify(state), before);
  state.tanks[0].ammo.grenade = 0;
  const standard = chooseArtilleryShot(state, 'normal', () => .5);
  assert.equal(standard.weapon, 'shell');
  assert.equal(fireArtilleryShot(state, standard).state.tanks[1].hp, state.tanks[1].hp);
});
