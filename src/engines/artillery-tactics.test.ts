import assert from 'node:assert/strict';
import test from 'node:test';
import { createArtilleryGame, hasArtilleryWeapon, fireArtilleryShot, traceShot, skipArtilleryTurn, expireArtilleryEMPWindow, advanceArtilleryWind, nextArtilleryRound, type ArtilleryState, type ArtilleryAim } from './artillery';
import { obstacleContains } from './artillery-obstacles';
const flat = (seed = 1): ArtilleryState => { const state=createArtilleryGame({ players: 2, humanCount: 2, scene: { seed, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } }); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };

test('Quake damages tanks and cover across a 150-unit ground area beyond its smaller crater', () => {
  const state = flat(), aim = { angle: 80, power: 10, weapon: 'quake' as const };
  const preview = traceShot(state, aim), impact = preview.explosions[0];
  state.tanks[1].x = impact.x + 80;
  state.obstacles = [{ id: 0, kind: 'rock', x: impact.x + 85, y: 325, width: 20, height: 40, hp: 60, maxHp: 60 }];
  const result = fireArtilleryShot(state, aim);
  assert.equal(impact.radius, 45); assert.deepEqual(preview.shockwaves, [{ x: impact.x, y: 365, radius: 150 }]);
  assert.ok(result.state.tanks[1].hp <= 130); assert.ok(result.state.obstacles[0].hp < 60);
  assert.equal(result.state.terrain[Math.round(state.tanks[1].x / 5)], 365);
  assert.ok(result.state.terrain.some(y => y > 365));
  const far = flat(); far.tanks[1].x = impact.x + 155; assert.equal(fireArtilleryShot(far, aim).state.tanks[1].hp, 150);
  const team = createArtilleryGame({ players: 4, humanCount: 1, scene: { seed: 1, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } });
  const hit = traceShot(team, aim).explosions[0]; team.tanks[2].x = hit.x + 80;
  assert.equal(fireArtilleryShot(team, aim).state.tanks[2].hp, 150);
});

for (const kind of ['building', 'tree', 'mountain', 'boulder', 'rock', 'house'] as const) test(`destroyed ${kind} leaves live rubble until a later shot clears it`, () => {
  const state = flat(); state.obstacles = [{ id: 7, kind, x: 200, y: 195, width: 40, height: 170, hp: 10, maxHp: 60 }];
  const after = fireArtilleryShot(state, { angle: 5, power: 50, weapon: 'burst' }).state;
  const rubble = after.obstacles[0];
  assert.equal(rubble.id, 7); assert.equal(rubble.kind, 'rubble'); assert.equal(rubble.width, 40); assert.equal(rubble.height, 60);
  assert.equal(rubble.hp, 30); assert.equal(rubble.maxHp, 30); assert.equal(state.obstacles[0].kind, kind);
  assert.equal(obstacleContains(rubble, rubble.x, rubble.y + rubble.height * 0.6), true);
  after.current = 0;
  let hit: ArtilleryAim | undefined;
  for (let angle = 5; angle <= 175 && !hit; angle += 5) for (let power = 10; power <= 100 && !hit; power += 5) {
    const aim: ArtilleryAim = { angle, power, weapon: 'heavy' };
    if (fireArtilleryShot(after, aim).state.obstacles[0].hp === 0) hit = aim;
  }
  assert.ok(hit); const cleared = fireArtilleryShot(after, hit!).state;
  assert.equal(cleared.obstacles[0].kind, 'rubble'); assert.equal(cleared.obstacles[0].hp, 0);
  const again = fireArtilleryShot(cleared, { angle: 45, power: 100, weapon: 'shell' }).state;
  assert.equal(again.obstacles[0].hp, 0); assert.equal(again.obstacles[0].kind, 'rubble');
});

test('wind holds for deterministic two-to-four completed normal turns and timeout advances count', () => {
  for (const maxWind of [0,0.5,30]) for (let seed = 1; seed <= 12; seed++) {
    let state = createArtilleryGame({ players: 2, humanCount: 2, scene: { seed, obstacles: 0, wind: maxWind } });
    for (let cycle = 0; cycle < 5; cycle++) {
      const wind = state.wind, hold = state.windHoldTurns, tick = state.windTick;
      assert.ok(hold >= 2 && hold <= 4);
      for (let turn = 1; turn <= hold; turn++) {
        const next = skipArtilleryTurn(state, state.revision);
        assert.deepEqual(next, skipArtilleryTurn(state, state.revision));
        if (turn < hold) { assert.equal(next.wind, wind); assert.equal(next.windTick, tick); assert.equal(next.windTurns, turn); }
        else { assert.equal(next.windTurns, 0); assert.equal(next.windTick, tick + 1); if (maxWind > 0) assert.notEqual(next.wind, wind); }
        assert.ok(Math.abs(next.wind) <= maxWind); state = next;
      }
    }
  }
});

test('EMP completes a normal weather turn and the victim timeout completes another', () => {
  const state = flat(); state.scene.wind = 30; state.wind = 0; state.windTurns = state.windHoldTurns - 1; state.tanks[1].x = 120;
  const stunned = fireArtilleryShot(state, { angle: 90, power: 10, weapon: 'emp' }).state;
  assert.equal(stunned.windTick, 1); assert.equal(stunned.windTurns, 0); assert.equal(stunned.tanks[1].empTurns, 2);
  assert.equal(advanceArtilleryWind(stunned), stunned);
  assert.equal(expireArtilleryEMPWindow(stunned, 999999), stunned);
  const expired = skipArtilleryTurn(stunned); assert.equal(expired.windTurns, 1); assert.equal(expired.tanks[1].empTurns, 1);
  expired.phase = 'over'; const round = nextArtilleryRound(expired); assert.equal(round.windTurns, 0); assert.equal(round.windTick, 0);
});

test('rubble itself intercepts low projectiles and stops colliding once cleared', () => {
  const state = flat(); state.obstacles = [{ id: 0, kind: 'rubble', x: 200, y: 345, width: 40, height: 20, hp: 30, maxHp: 30 }];
  const aim = { angle: 5, power: 30, weapon: 'shell' as const };
  const impact = traceShot(state, aim).explosions[0]; assert.ok(obstacleContains(state.obstacles[0], impact.x, impact.y));
  state.obstacles[0].hp = 0; const clearedImpact = traceShot(state, aim).explosions[0]; assert.ok(clearedImpact.x > impact.x + 10);
});


test('shared airstrike stays locked early and unlocks at a reproducible late-turn or health threshold', () => {
  let state = flat(13); const initial = flat(13);
  assert.deepEqual(state.airstrike, initial.airstrike); assert.ok(state.airstrike.healthThreshold >= 0.35 && state.airstrike.healthThreshold <= 0.5);
  assert.ok(state.airstrike.turnThreshold >= 18 && state.airstrike.turnThreshold <= 26); assert.equal(hasArtilleryWeapon(state, 'airstrike'), false);
  assert.throws(() => fireArtilleryShot(state, { angle: 45, power: 50, weapon: 'airstrike' }));
  for (let turn = 1; turn <= state.airstrike.turnThreshold; turn++) { state = skipArtilleryTurn(state); assert.equal(state.airstrike.unlocked, turn === state.airstrike.turnThreshold); }
  assert.equal(hasArtilleryWeapon(state, 'airstrike'), true);
  const low = flat(13); low.tanks.forEach(tank => tank.hp = Math.floor(150 * low.airstrike.healthThreshold));
  assert.equal(low.airstrike.unlocked, false); assert.equal(skipArtilleryTurn(low).airstrike.unlocked, true);
  const doomed = flat(); doomed.tanks[1].hp = 0; const ended = skipArtilleryTurn(doomed); assert.equal(ended.phase, 'over'); assert.equal(ended.airstrike.unlocked, false);
});

test('airstrike has a wide sweep followed by a focused second burst and respects cover', () => {
  const state = flat(); state.airstrike.unlocked = true;
  const aim = { angle: 45, power: 50, weapon: 'airstrike' as const }, preview = traceShot(state, aim);
  assert.equal(preview.paths!.length, 6); assert.equal(preview.explosions.length, 6);
  preview.paths!.forEach((path, i) => {
    assert.equal(path[0].y, -30);
    if (i < 3) assert.ok(path[0].x > i * 1000 / 3 && path[0].x < (i + 1) * 1000 / 3);
    assert.ok(path.every((point, j) => point.x === path[0].x && (j === 0 || point.y >= path[j - 1].y)));
  });
  const second = preview.paths!.slice(3).map(path => path[0].x);
  assert.ok(second[0] < second[1] && second[1] < second[2]);
  assert.ok(second[2] - second[0] >= 190 && second[2] - second[0] <= 290);
  assert.deepEqual(preview, traceShot(state, { angle: 175, power: 10, weapon: 'airstrike' }));
  state.obstacles = [{ id: 0, kind: 'building', x: preview.paths![0][0].x, y: 285, width: 40, height: 80, hp: 60, maxHp: 60 }];
  state.tanks[1].x = preview.paths![1][0].x;
  const blocked = traceShot(state, aim);
  assert.ok(blocked.explosions[0].y < 300); assert.ok(blocked.explosions[1].y < 356); assert.equal(blocked.explosions[2].y, 365);
  const result = fireArtilleryShot(state, aim); assert.deepEqual(result.shot.paths, blocked.paths);
  assert.ok(result.shot.explosions.every(explosion => explosion.radius === 24));
  assert.ok(result.shot.damage.every(damage => damage.amount <= 74));
});

test('each tank owns one airstrike after the shared unlock', () => {
  const state = flat(); state.airstrike.unlocked = true;
  const used = fireArtilleryShot(state, { angle: 45, power: 50, weapon: 'airstrike' }).state;
  assert.equal(used.airstrike.used, true); assert.equal(used.tanks[0].ammo.airstrike, 0); assert.equal(used.tanks[1].ammo.airstrike, 1);
  assert.equal(state.airstrike.used, false); assert.ok(state.tanks.every(tank => tank.ammo.airstrike === 1));
  assert.equal(hasArtilleryWeapon(used, 'airstrike'), true);
  const second = fireArtilleryShot(used, { angle: 45, power: 50, weapon: 'airstrike' }).state;
  assert.equal(second.tanks[1].ammo.airstrike, 0);
  second.current = 0;
  assert.equal(hasArtilleryWeapon(second, 'airstrike'), false); assert.throws(() => fireArtilleryShot(second, { angle: 45, power: 50, weapon: 'airstrike' }));
  second.phase = 'over'; const next = nextArtilleryRound(second);
  assert.equal(next.airstrike.used, false); assert.equal(next.airstrike.unlocked, false); assert.ok(next.tanks.every(tank => tank.ammo.airstrike === 1));
});

test('Quake reaches newly widened shock zone without enlarging the crater', () => {
  const aim = { angle: 80, power: 10, weapon: 'quake' as const };
  for (const [distance, expectedHP] of [[125,142],[151,150]]) {
    const state=flat(), impact=traceShot(state,aim).explosions[0];
    state.tanks[1].x=impact.x+distance;
    const result=fireArtilleryShot(state,aim);
    assert.equal(result.state.tanks[1].hp,expectedHP);
    assert.equal(result.shot.shockwaves![0].radius,150);
    assert.equal(result.shot.explosions[0].radius,45);
    assert.equal(result.state.terrain[Math.round(state.tanks[1].x/5)],365);
  }
});
