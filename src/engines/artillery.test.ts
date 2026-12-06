import assert from 'node:assert/strict';
import test from 'node:test';
import { createArtilleryGame, ARTILLERY_START_HEALTH, generateArtilleryBotNames, expireArtilleryEMPWindow, advanceArtilleryWind, ARTILLERY_WEAPON_ORDER, fireArtilleryShot, activateShield, nextArtilleryRound, traceShot, type ArtilleryState } from './artillery';
const game = () => createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players: 2, humanCount: 1, rng: () => 0.5 });
function flat(): ArtilleryState { const s = game(); s.terrain.fill(400); s.wind = 0; s.tanks.forEach(t => t.y = 391); return s; }
const aim = { angle: 45, power: 50, weapon: 'shell' as const };
test('seeded battlefield is reproducible and setup rejects invalid counts and random sources', () => {
  assert.deepEqual(game(), game());
  for (const players of [1, 5, NaN, 2.5]) assert.throws(() => createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players, humanCount: 1 }));
  assert.throws(() => createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players: 2, humanCount: 3 }));
  assert.throws(() => createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players: 2, humanCount: 1, rng: () => NaN }));
});
test('firing is immutable and deterministic and rejects stale revisions', () => {
  const state = flat(), before = JSON.stringify(state);
  assert.deepEqual(fireArtilleryShot(state, aim), fireArtilleryShot(state, aim));
  const result = fireArtilleryShot(state, aim, 0);
  assert.equal(JSON.stringify(state), before); assert.equal(result.state.revision, 1); assert.equal(result.state.current, 1);
  assert.throws(() => fireArtilleryShot(result.state, aim, 0));
});
test('all nonfinite and out of range aiming is rejected without mutation', () => {
  const state = game(), before = JSON.stringify(state);
  for (const angle of [NaN, Infinity, -Infinity, 0, 180]) assert.throws(() => fireArtilleryShot(state, { ...aim, angle }));
  for (const power of [NaN, Infinity, 0, 101]) assert.throws(() => fireArtilleryShot(state, { ...aim, power }));
  assert.equal(JSON.stringify(state), before);
});
test('impacts excavate terrain and apply fall damage to nearby tanks', () => {
  const state = flat();
  const preview = traceShot(state, { angle: 80, power: 10, weapon: 'quake' });
  assert.equal(preview.explosions.length, 1);
  const result = fireArtilleryShot(state, { angle: 80, power: 10, weapon: 'quake' });
  assert.ok(result.state.terrain.some((v, i) => v > state.terrain[i]));
  assert.ok(result.state.tanks[0].y > state.tanks[0].y);
  assert.ok(result.state.tanks[0].hp < state.tanks[0].hp);
  assert.equal(result.state.tanks[0].ammo.quake, 1);
});
test('shield absorbs blast damage, is usable once and does not end a turn', () => {
  const state = flat(), protectedState = activateShield(state);
  assert.equal(protectedState.current, 0); assert.equal(protectedState.revision, 1); assert.equal(protectedState.tanks[0].shield, 50);
  assert.equal(state.tanks[0].shieldCharges, 1); assert.throws(() => activateShield(protectedState));
  const shot = { angle: 90, power: 10, weapon: 'shell' as const };
  assert.ok(fireArtilleryShot(protectedState, shot).state.tanks[0].hp > fireArtilleryShot(state, shot).state.tanks[0].hp);
});
test('burst launches three projectiles and empty special weapons cannot fire', () => {
  const state = flat(), burst = { angle: 80, power: 20, weapon: 'burst' as const };
  assert.equal(traceShot(state, burst).explosions.length, 3);
  assert.equal(fireArtilleryShot(state, burst).state.tanks[0].ammo.burst, 2);
  state.tanks[0].ammo.burst = 0; assert.throws(() => fireArtilleryShot(state, burst));
});
test('wind changes trajectory and a shot can miss beyond the world', () => {
  const state = flat(), calm = traceShot(state, aim); state.wind = 15;
  assert.notDeepEqual(traceShot(state, aim).path, calm.path);
  assert.equal(traceShot(state, { angle: 45, power: 100, weapon: 'shell' }).explosions.length, 0);
});
test('storm finishes stalled games and next round restores tanks and retains wins', () => {
  let state = flat(); state.turn = 79; state.tanks[0].hp = 60; state.tanks[1].hp = 20;
  const result = fireArtilleryShot(state, { angle: 5, power: 100, weapon: 'shell' }); state = result.state;
  assert.equal(state.phase, 'over'); assert.equal(state.winner, 0); assert.equal(state.tanks[0].wins, 1);
  assert.match(result.shot.message, /Storm/); assert.match(result.shot.message, /Turn limit/);
  assert.throws(() => fireArtilleryShot(state, aim));
  const next = nextArtilleryRound(state, () => 0.5);
  assert.equal(next.round, 2); assert.equal(next.current, 1); assert.equal(next.tanks[0].wins, 1);
  assert.equal(next.tanks[0].hp, ARTILLERY_START_HEALTH); assert.equal(next.tanks[0].ammo.quake, 2); assert.equal(next.tanks[0].shieldCharges, 1);
});
test('dead tanks are skipped when advancing the turn', () => {
  const state = createArtilleryGame({ teamMode: false, scene: { obstacles: 0 }, players: 3, humanCount: 1, rng: () => 0.5 }); state.tanks[1].hp = 0;
  assert.equal(fireArtilleryShot(state, { angle: 5, power: 100, weapon: 'shell' }).state.current, 2);
});


test('team setup groups default allies on opposite sides with clear launch pads', () => {
  const state = createArtilleryGame({ players: 4, humanCount: 1, scene: { seed: 42, obstacles: 6 } });
  assert.equal(state.teamMode, true);
  assert.deepEqual(state.tanks.map(t => t.team), [0, 1, 0, 1]);
  assert.deepEqual(state.tanks.map(t => t.x), [90, 770, 230, 910]);
  assert.equal(state.obstacles.length, 6);
  state.obstacles.forEach(o => {
    assert.equal(o.hp, 60); assert.equal(o.maxHp, 60);
    state.tanks.forEach(t => assert.ok(Math.abs(t.x - o.x) >= o.width / 2 + 45));
  });
  const custom = createArtilleryGame({ players: 4, humanCount: 2, teams: [1, 0, 0, 1], scene: { seed: 42 } });
  assert.deepEqual(custom.tanks.map(t => t.team), [1, 0, 0, 1]);
  for (const teams of [[0, 0, 0, 0], [0, 1], [0, 1, 2, 0], [NaN, 1, 0, 1]]) assert.throws(() => createArtilleryGame({ players: 4, humanCount: 1, teams }));
});

test('scene settings reproduce maps independently of random source and clamp numeric bounds', () => {
  const options = { players: 4, humanCount: 1, scene: { seed: 3456, hillHeight: 80, roughness: 90, obstacles: 6, wind: 30 } };
  assert.deepEqual(createArtilleryGame({ ...options, rng: () => 0.1 }), createArtilleryGame({ ...options, rng: () => 0.9 }));
  const bounded = createArtilleryGame({ players: 2, humanCount: 1, scene: { seed: 1e8, hillHeight: -5, roughness: 150, obstacles: 99, wind: -2 } });
  assert.deepEqual(bounded.scene, { seed: 999999, hillHeight: 0, roughness: 100, obstacles: 16, wind: 0 });
  for (const key of ['seed', 'hillHeight', 'roughness', 'obstacles', 'wind']) for (const value of [NaN, Infinity, -Infinity]) assert.throws(() => createArtilleryGame({ players: 2, humanCount: 1, scene: { [key]: value } }));
  const flatScene = createArtilleryGame({ players: 2, humanCount: 1, scene: { seed: 1, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
  assert.ok(flatScene.terrain.every(y => y === 365)); assert.equal(flatScene.obstacles.length, 0); assert.equal(flatScene.wind, 0);
  assert.notDeepEqual(createArtilleryGame({ ...options, scene: { ...options.scene, seed: 3457 } }).terrain, createArtilleryGame(options).terrain);
});

function teamsFlat(): ArtilleryState {
  const state = createArtilleryGame({ players: 4, humanCount: 1, scene: { seed: 42, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.terrain.fill(400); state.tanks.forEach(t => t.y = 391); return state;
}

test('friendly blast and falling damage are disabled but self damage remains', () => {
  const state = teamsFlat(); state.tanks[2].x = state.tanks[0].x + 20; state.tanks[2].shield = 50;
  const before = JSON.stringify(state);
  const result = fireArtilleryShot(state, { angle: 80, power: 10, weapon: 'quake' }).state;
  assert.equal(result.tanks[2].hp, ARTILLERY_START_HEALTH); assert.equal(result.tanks[2].shield, 50);
  assert.ok(result.tanks[2].y > state.tanks[2].y); assert.ok(result.tanks[0].hp < ARTILLERY_START_HEALTH);
  assert.equal(JSON.stringify(state), before);
});

test('team victory credits eliminated allies and reports both compatibility winner and side', () => {
  const state = teamsFlat(); state.tanks[1].hp = 0; state.tanks[2].hp = 0; state.tanks[3].hp = 0;
  const result = fireArtilleryShot(state, { angle: 45, power: 100, weapon: 'shell' }).state;
  assert.equal(result.phase, 'over'); assert.equal(result.winningTeam, 0); assert.equal(result.winner, 0);
  assert.deepEqual(result.tanks.map(t => t.wins), [1, 0, 1, 0]);
});

test('turn limit ranks team total HP and environmental storm damages allies', () => {
  const state = teamsFlat(); state.turn = 79;
  state.tanks.forEach((tank, i) => tank.hp = [40, 60, 40, 0][i]);
  const result = fireArtilleryShot(state, { angle: 45, power: 100, weapon: 'shell' }).state;
  assert.equal(result.winningTeam, 0); assert.equal(result.tanks[2].hp, 27); assert.equal(result.tanks[1].hp, 47);
  const drawState = teamsFlat(); drawState.turn = 79;
  const draw = fireArtilleryShot(drawState, { angle: 45, power: 100, weapon: 'shell' }).state;
  assert.equal(draw.winner, null); assert.equal(draw.winningTeam, null);
});

test('solid cover intercepts shots, absorbs blast damage and disappears from collision when destroyed', () => {
  const state = flat(); state.obstacles = [{ kind: 'rock', id: 0, x: 200, y: 230, width: 30, height: 170, hp: 60, maxHp: 60 }];
  const shot = { angle: 5, power: 50, weapon: 'shell' as const };
  const impact = traceShot(state, shot).explosions[0];
  assert.ok(impact.x >= 185 && impact.x <= 215);
  const after = fireArtilleryShot(state, shot).state;
  assert.equal(after.obstacles[0].hp, 22); assert.equal(state.obstacles[0].hp, 60);
  after.current = 0;
  const destroyed = fireArtilleryShot(after, shot).state; assert.equal(destroyed.obstacles[0].hp, 0);
  destroyed.current = 0; const beyond = traceShot(destroyed, shot).explosions[0];
  assert.ok(beyond.x > 215);
});

test('new rounds preserve team assignment and scene dials while advancing seed reproducibly', () => {
  const state = createArtilleryGame({ players: 4, humanCount: 2, teams: [1, 0, 0, 1], scene: { seed: 57, hillHeight: 73, roughness: 91, obstacles: 5, wind: 8 } });
  state.phase = 'over'; state.tanks[2].wins = 3;
  const next = nextArtilleryRound(state);
  assert.deepEqual(next, nextArtilleryRound(state)); assert.equal(next.teamMode, true);
  assert.deepEqual(next.tanks.map(t => t.team), state.tanks.map(t => t.team));
  assert.deepEqual({ ...next.scene, seed: 57 }, state.scene); assert.notEqual(next.scene.seed, 57);
  assert.equal(next.tanks[2].wins, 3); assert.equal(next.winningTeam, null); assert.equal(next.winner, null);
  assert.ok(next.obstacles.every(o => o.hp === 60));
});

test('one human can play either a solo duel or team match with an AI ally', () => {
  const duel = createArtilleryGame({ players: 2, humanCount: 1, scene: { seed: 1 } });
  assert.equal(duel.teamMode, false); assert.deepEqual(duel.tanks.map(t => t.human), [true, false]);
  const teams = createArtilleryGame({ players: 4, humanCount: 1, scene: { seed: 1 } });
  assert.equal(teams.teamMode, true); assert.deepEqual(teams.tanks.map(t => t.human), [true, false, false, false]);
  assert.equal(teams.tanks[0].team, teams.tanks[2].team); assert.equal(teams.tanks[2].name, generateArtilleryBotNames(1, 3)[1]);
});

test('custom teams interleave their turns, skip eliminated tanks, and rotate round starters', () => {
  let state = createArtilleryGame({ players: 4, humanCount: 2, teams: [0, 0, 1, 1], scene: { seed: 1, hillHeight: 0, roughness: 0, wind: 0, obstacles: 0 } });
  const order = [state.current];
  for (let i = 0; i < 4; i++) {
    state = fireArtilleryShot(state, { angle: state.tanks[state.current].x < 500 ? 45 : 135, power: 100, weapon: 'shell' }).state;
    order.push(state.current);
  }
  assert.deepEqual(order, [0, 2, 1, 3, 0]);
  state.tanks[2].hp = 0;
  state = fireArtilleryShot(state, { angle: 45, power: 100, weapon: 'shell' }).state;
  assert.equal(state.current, 1);
  state.phase = 'over'; const next = nextArtilleryRound(state); assert.equal(next.current, 2);
});


test('every special payload consumes finite ammunition, rejects empty stores and restores next round', () => {
  const initial = { burst: 3, quake: 2, heavy: 2, drill: 2, emp: 2, ricochet: 2, bunker: 2, shellshock: 2, hellfire: 1, airstrike: 1 };
  const state = flat(); assert.deepEqual(state.tanks[0].ammo, initial);
  for (const weapon of ARTILLERY_WEAPON_ORDER) {
    if (weapon === 'airstrike') state.airstrike.unlocked = true;
    const fired = fireArtilleryShot(state, { angle: 45, power: 100, weapon, target: {x:700,y:350} }).state;
    if (weapon === 'shell') assert.deepEqual(fired.tanks[0].ammo, initial);
    else {
      assert.equal(fired.tanks[0].ammo[weapon], initial[weapon] - 1);
      const empty = flat(); empty.tanks[0].ammo[weapon] = 0;
      const before = JSON.stringify(empty); assert.throws(() => fireArtilleryShot(empty, { ...aim, weapon })); assert.equal(JSON.stringify(empty), before);
    }
  }
  state.tanks.forEach(tank => { for (const key of Object.keys(tank.ammo) as (keyof typeof tank.ammo)[]) tank.ammo[key] = 0; });
  state.phase = 'over'; assert.ok(nextArtilleryRound(state).tanks.every(tank => JSON.stringify(tank.ammo) === JSON.stringify(initial)));
});

test('heavy payload deals stronger direct damage than standard', () => {
  const state = flat();
  const shell = fireArtilleryShot(state, { angle: 90, power: 10, weapon: 'shell' });
  const heavy = fireArtilleryShot(state, { angle: 90, power: 10, weapon: 'heavy' });
  assert.equal(shell.state.tanks[0].hp, ARTILLERY_START_HEALTH - 38); assert.equal(heavy.state.tanks[0].hp, ARTILLERY_START_HEALTH - 64);
  assert.equal(heavy.shot.weapon, 'heavy'); assert.equal(heavy.shot.explosions[0].radius, 32);
});

test('drill follows its impact into soil but detonates at contact with solid cover', () => {
  const state = flat(), shot = { angle: 80, power: 10, weapon: 'drill' as const };
  const shell = traceShot(state, { ...shot, weapon: 'shell' }); const drill = traceShot(state, shot);
  assert.equal(drill.explosions[0].y, shell.explosions[0].y + 45);
  assert.deepEqual(drill.path.slice(0, shell.path.length), shell.path);
  assert.ok(drill.path.slice(shell.path.length).every((point, i, path) => point.x === drill.explosions[0].x && (i === 0 || point.y > path[i - 1].y)));
  assert.deepEqual(drill.path.at(-1), { x: drill.explosions[0].x, y: drill.explosions[0].y });
  assert.ok(Math.max(...fireArtilleryShot(state, shot).state.terrain) > Math.max(...fireArtilleryShot(state, { ...shot, weapon: 'shell' }).state.terrain));
  state.obstacles = [{ id: 0, kind: 'building', x: 200, y: 230, width: 40, height: 170, hp: 60, maxHp: 60 }];
  const low = { angle: 5, power: 50, weapon: 'drill' as const };
  assert.deepEqual(traceShot(state, low).path, traceShot(state, { ...low, weapon: 'shell' }).path);
});

test('EMP is fully blocked by shields without deforming ground or cover', () => {
  const state = flat(); state.tanks[0].shield = 50;
  state.obstacles = [{ id: 0, kind: 'rock', x: 160, y: 340, width: 40, height: 60, hp: 60, maxHp: 60 }];
  const result = fireArtilleryShot(state, { angle: 90, power: 10, weapon: 'emp' });
  assert.equal(result.state.tanks[0].shield, 50); assert.equal(result.state.tanks[0].hp, ARTILLERY_START_HEALTH);
  assert.deepEqual(result.state.terrain, state.terrain); assert.deepEqual(result.state.obstacles, state.obstacles);
  const team = teamsFlat(); team.tanks[2].x = team.tanks[0].x + 30; team.tanks[2].shield = 50;
  const teamResult = fireArtilleryShot(team, { angle: 90, power: 10, weapon: 'emp' }).state;
  assert.equal(teamResult.tanks[2].shield, 50); assert.equal(teamResult.tanks[2].hp, ARTILLERY_START_HEALTH);
});

test('clock-based wind requests cannot change weather or revision', () => {
  const state = flat(); state.scene.wind = 17; const before = JSON.stringify(state);
  for (let i = 0; i < 100; i++) assert.equal(advanceArtilleryWind(state, state.revision), state);
  assert.equal(JSON.stringify(state), before); assert.throws(() => advanceArtilleryWind(state, 1));
  state.phase = 'over'; assert.throws(() => advanceArtilleryWind(state));
});

function empTarget(): ArtilleryState { const state = flat(); state.tanks[1].x = 140; state.tanks[1].shield = 0; return state; }
const empAim = { angle: 90, power: 10, weapon: 'emp' as const };

test('effective EMP grants exactly one timed bonus shot and rejects EMP chaining', () => {
  const initial = empTarget(), before = JSON.stringify(initial);
  const result = fireArtilleryShot(initial, empAim, 0, { now: 1000, empWindowStartsAt: 2450 });
  const stunned = result.state;
  assert.deepEqual(stunned.empWindow, { actor: 0, disabledIds: [1], deadline: 27450 });
  assert.equal(stunned.current, 0); assert.equal(stunned.turn, 1); assert.equal(stunned.revision, 1);
  assert.match(result.shot.message, /bonus shot/); assert.equal(JSON.stringify(initial), before);
  assert.throws(() => fireArtilleryShot(stunned, empAim, stunned.revision, { now: 3000 }), /EMP bonus shot/);
  const bonus = fireArtilleryShot(stunned, { ...empAim, weapon: 'shell' }, stunned.revision, { now: 27449 }).state;
  assert.equal(bonus.empWindow, undefined); assert.equal(bonus.current, 1); assert.equal(bonus.turn, 2);
  assert.ok(bonus.tanks[1].hp < stunned.tanks[1].hp); assert.equal(bonus.tanks[0].ammo.emp, 1);
});

test('EMP expiry at the exact deadline advances only the turn owner and revision', () => {
  const state = fireArtilleryShot(empTarget(), empAim, 0, { now: 1000 }).state;
  assert.equal(expireArtilleryEMPWindow(state, 25999), state);
  assert.throws(() => fireArtilleryShot(state, { ...empAim, weapon: 'shell' }, state.revision, { now: 26000 }), /expired/);
  const expired = expireArtilleryEMPWindow(state, 26000);
  assert.equal(expired.current, 1); assert.equal(expired.turn, state.turn); assert.equal(expired.revision, state.revision + 1);
  assert.equal(expired.empWindow, undefined); assert.deepEqual(expired.tanks, state.tanks); assert.deepEqual(expired.terrain, state.terrain);
  assert.equal(expireArtilleryEMPWindow(expired, 10000), expired); assert.ok(state.empWindow);
});

test('EMP misses, self-only pulses, friendly hits and environmental damage grant no bonus', () => {
  const state = flat(); state.turn = 40;
  const miss = fireArtilleryShot(state, { angle: 45, power: 100, weapon: 'emp' }, undefined, { now: 1000 }).state;
  assert.equal(miss.empWindow, undefined); assert.equal(miss.current, 1);
  assert.equal(fireArtilleryShot(flat(), empAim, undefined, { now: 1000 }).state.empWindow, undefined);
  const team = teamsFlat(); team.tanks[2].x = team.tanks[0].x + 30; team.tanks[2].shield = 50;
  const friendly = fireArtilleryShot(team, empAim, undefined, { now: 1000 }).state;
  assert.equal(friendly.empWindow, undefined); assert.equal(friendly.tanks[2].shield, 50);
});

test('EMP victory does not open a bonus window and new rounds clear stale windows', () => {
  const team = teamsFlat(); team.tanks[1].x = team.tanks[0].x + 40; team.tanks[1].hp = 1; team.tanks[2].hp = 0; team.tanks[3].hp = 0;
  const won = fireArtilleryShot(team, empAim, undefined, { now: 1000 }).state;
  assert.equal(won.phase, 'over'); assert.equal(won.winningTeam, 0); assert.equal(won.empWindow, undefined);
  assert.equal(won.tanks[2].wins, 1);
  const stale = fireArtilleryShot(empTarget(), empAim, undefined, { now: 1000 }).state; stale.phase = 'over';
  assert.equal(expireArtilleryEMPWindow(stale, 1001).empWindow, undefined);
  const fresh = nextArtilleryRound(stale); assert.equal(fresh.empWindow, undefined); assert.equal(fresh.tanks[0].ammo.emp, 2);
});

test('EMP timing rejects invalid clocks and actor state while wind preserves the active window', () => {
  for (const now of [NaN, Infinity, -Infinity]) {
    assert.throws(() => fireArtilleryShot(empTarget(), empAim, undefined, { now }));
    assert.throws(() => fireArtilleryShot(empTarget(), empAim, undefined, { now: 0, empWindowStartsAt: now }));
    assert.throws(() => expireArtilleryEMPWindow(flat(), now));
  }
  const state = fireArtilleryShot(empTarget(), empAim, undefined, { now: 1000 }).state;
  const wind = advanceArtilleryWind(state); assert.equal(wind, state); assert.deepEqual(state.empWindow!.disabledIds, [1]);
  const invalid = { ...state, empWindow: { ...state.empWindow!, actor: 1 } };
  assert.throws(() => fireArtilleryShot(invalid, { ...empAim, weapon: 'shell' }, undefined, { now: 1001 }), /Invalid EMP/);
});

test('bot callsigns are unique, seeded, varied and preserved across rounds', () => {
  const names = generateArtilleryBotNames(42, 30);
  assert.equal(names.length, 30); assert.equal(new Set(names).size, 30);
  assert.deepEqual(names, generateArtilleryBotNames(42, 30)); assert.notDeepEqual(names, generateArtilleryBotNames(43, 30));
  assert.ok(names.every(name => !/^(AI|Bot|Player)\s*\d/i.test(name)));
  assert.deepEqual(generateArtilleryBotNames(42, 0), []);
  for (const count of [-1, 31, NaN, 1.5]) assert.throws(() => generateArtilleryBotNames(42, count));
  assert.throws(() => generateArtilleryBotNames(Infinity, 3));
  const state = createArtilleryGame({ players: 4, humanCount: 1, scene: { seed: 42 } });
  assert.deepEqual(state.tanks.slice(1).map(tank => tank.name), generateArtilleryBotNames(42, 3));
  state.phase = 'over'; assert.deepEqual(nextArtilleryRound(state).tanks.map(tank => tank.name), state.tanks.map(tank => tank.name));
  const custom = createArtilleryGame({ players: 4, humanCount: 1, names: ['  Miguel  ', names[0]], scene: { seed: 42 } });
  assert.equal(custom.tanks[0].name, 'Miguel'); assert.equal(custom.tanks[1].name, names[0]);
  assert.equal(new Set(custom.tanks.map(tank => tank.name)).size, 4);
  assert.deepEqual(custom.terrain, state.terrain); assert.deepEqual(custom.obstacles, state.obstacles); assert.equal(custom.wind, state.wind);
});

test('a high arc passes above the viewport and returns under gravity without bouncing', () => {
  const state = flat(), aim = { angle: 90, power: 100, weapon: 'shell' as const };
  const shot = traceShot(state, aim), ys = shot.path.map(point => point.y);
  assert.ok(Math.min(...ys) < -1000); assert.equal(shot.explosions.length, 1);
  const apex = ys.indexOf(Math.min(...ys));
  assert.ok(shot.path.every(point => Math.abs(point.x - state.tanks[0].x) < 0.00001));
  assert.ok(ys.slice(0, apex + 1).every((y, i, points) => i === 0 || y <= points[i - 1]));
  assert.ok(ys.slice(apex).every((y, i, points) => i === 0 || y >= points[i - 1]));
  assert.ok(ys.at(-1)! > 0); assert.deepEqual(shot, traceShot(state, aim));
});

test('offscreen side travel has no wall or edge terrain and a permanent miss causes no damage', () => {
  const state = flat(), aim = { angle: 135, power: 100, weapon: 'shell' as const };
  const shot = traceShot(state, aim);
  assert.equal(shot.explosions.length, 0); assert.ok(shot.path.some(point => point.x < -1000));
  assert.ok(shot.path.some(point => point.x < 0 && point.y > 400));
  assert.ok(shot.path.every((point, i, points) => i === 0 || point.x <= points[i - 1].x));
  assert.ok(shot.path.at(-1)!.y > 560);
  const fired = fireArtilleryShot(state, aim).state;
  assert.deepEqual(fired.terrain, state.terrain); assert.deepEqual(fired.tanks, state.tanks);
});

test('steady wind can return a shot after it leaves the side of the viewport', () => {
  const state = flat(); state.wind = 30;
  const aim = { angle: 110, power: 60, weapon: 'shell' as const }, shot = traceShot(state, aim);
  const firstOutside = shot.path.findIndex(point => point.x < 0);
  assert.ok(firstOutside > 0); assert.ok(shot.path.slice(firstOutside + 1).some(point => point.x >= 0));
  assert.ok(Math.min(...shot.path.map(point => point.x)) < -50);
  assert.equal(shot.explosions.length, 1); assert.ok(shot.explosions[0].x > 100 && shot.explosions[0].x < 300);
  assert.deepEqual(shot, traceShot(state, aim));
});




test('any remaining shield blocks enemy EMP damage and disables without consuming shield points', () => {
  for (const shield of [1, 50]) {
    const state = empTarget(); state.tanks[1].shield = shield;
    const before = JSON.stringify(state), result = fireArtilleryShot(state, empAim, state.revision, { now: 1000 });
    assert.equal(result.state.tanks[1].hp, ARTILLERY_START_HEALTH); assert.equal(result.state.tanks[1].shield, shield);
    assert.equal(result.state.empWindow, undefined); assert.equal(result.state.current, 1);
    assert.equal(result.state.tanks[0].ammo.emp, 1); assert.equal(JSON.stringify(state), before);
    assert.ok(result.shot.damage.every(damage => damage.playerId !== 1));
  }
});

test('a mixed EMP blast disables only unshielded surviving enemies for twenty-five seconds', () => {
  const state = createArtilleryGame({ players: 3, humanCount: 1, teamMode: false, scene: { seed: 1, obstacles: 0, hillHeight: 0, roughness: 0, wind: 0 } });
  state.tanks[0].x = 100; state.tanks[1].x = 140; state.tanks[2].x = 160; state.tanks[1].shield = 50;
  const result = fireArtilleryShot(state, empAim, state.revision, { now: 2000 }).state;
  assert.equal(result.tanks[1].hp, ARTILLERY_START_HEALTH); assert.equal(result.tanks[1].shield, 50);
  assert.ok(result.tanks[2].hp < ARTILLERY_START_HEALTH); assert.deepEqual(result.empWindow, { actor: 0, disabledIds: [2], deadline: 27000 });
  assert.equal(expireArtilleryEMPWindow(result, 26999), result); assert.equal(expireArtilleryEMPWindow(result, 27000).empWindow, undefined);
  const direct = fireArtilleryShot(flat(), empAim, undefined, { now: 1000 }).state; assert.equal(direct.tanks[0].hp, ARTILLERY_START_HEALTH - 17);
});

test('new games and every new round start all tanks at one hundred fifty health', () => {
  assert.equal(ARTILLERY_START_HEALTH, 150);
  const state = createArtilleryGame({ players: 4, humanCount: 1, scene: { seed: 1 } });
  assert.ok(state.tanks.every(tank => tank.hp === 150));
  state.tanks.forEach((tank, index) => tank.hp = index); state.phase = 'over';
  const next = nextArtilleryRound(state); assert.ok(next.tanks.every(tank => tank.hp === 150));
});

test('high hill settings create tall terrain while zero settings remain flat',()=>{
 const high=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,hillHeight:100,roughness:100,obstacles:6}});
 assert.ok(Math.min(...high.terrain)<160);assert.ok(high.terrain.every(y=>y>=130&&y<=490));
 const flat=createArtilleryGame({players:2,humanCount:2,scene:{seed:1,hillHeight:0,roughness:0,obstacles:6}});
 assert.ok(flat.terrain.every(y=>y===365));
});
