import assert from 'node:assert/strict';
import test from 'node:test';
import { createArtilleryGame, ARTILLERY_START_HEALTH, fireArtilleryShot, traceShot, nextArtilleryRound, skipArtilleryTurn, moveArtilleryTank, expireArtilleryEMPWindow, normalizeArtilleryRules, ARTILLERY_MAX_MOVEMENT, type ArtilleryState } from './artillery';
const flat = (seed = 1): ArtilleryState => { const state=createArtilleryGame({ players: 2, humanCount: 1, scene: { seed, hillHeight: 0, roughness: 0, obstacles: 0, wind: 0 } }); state.tanks.forEach((tank,i)=>tank.x=100+i*800/(state.tanks.length-1)); return state; };
const shot = { angle: 30, power: 30, weapon: 'ricochet' as const };

test('best-of matches end on the required wins, preserve rules between rounds and reject another round', () => {
  for (const bestOf of [3,5,7] as const) {
    let state = createArtilleryGame({ players: 2, humanCount: 1, rules: { bestOf, turnSeconds: 30 }, scene: { seed: 1, obstacles: 0 } });
    const needed = Math.ceil(bestOf / 2);
    for (let win = 1; win <= needed; win++) {
      state.current = 0; state.tanks[1].hp = 0; state.tanks[0].fuel = 17;
      state = skipArtilleryTurn(state, state.revision);
      assert.equal(state.tanks[0].wins, win); assert.equal(state.matchOver, win === needed);
      if (win < needed) { state = nextArtilleryRound(state); assert.deepEqual(state.rules, { bestOf, turnSeconds: 30, practice: false }); assert.equal(state.tanks[0].fuel, 100); }
    }
    assert.equal(state.matchWinner, 0); assert.throws(() => nextArtilleryRound(state), /match is complete/);
  }
  assert.deepEqual(normalizeArtilleryRules(), { bestOf: 0, turnSeconds: 0, practice: false });
  assert.throws(() => normalizeArtilleryRules({ bestOf: 2 as 3 })); assert.throws(() => normalizeArtilleryRules({ turnSeconds: NaN as 15 }));
});

test('team match victory credits eliminated allies; draws do not award a match', () => {
  const team = createArtilleryGame({ players: 4, humanCount: 1, rules: { bestOf: 3 }, scene: { seed: 1, obstacles: 0 } });
  team.tanks.forEach(tank => { tank.wins = tank.team === 0 ? 1 : 0; if (tank.id !== 0) tank.hp = 0; });
  const won = skipArtilleryTurn(team); assert.equal(won.matchOver, true); assert.equal(won.matchWinner, 0); assert.equal(won.tanks[2].wins, 2);
  const draw = flat(); draw.rules.bestOf = 3; draw.turn = 79;
  const result = skipArtilleryTurn(draw); assert.equal(result.phase, 'over'); assert.equal(result.winner, null); assert.equal(result.matchWinner, null); assert.equal(result.matchOver, false);
  assert.ok(result.tanks.every(tank => tank.wins === 0)); assert.doesNotThrow(() => nextArtilleryRound(result));
  const endless = flat(); endless.tanks[0].wins = 10; endless.tanks[1].hp = 0; assert.equal(skipArtilleryTurn(endless).matchOver, false);
});

test('timeouts consume turns without ammunition or passive damage even late in a round', () => {
  for (const turn of [0,40,43,60,79]) {
    const state = flat(); state.turn = turn; state.tanks[0].hp = 5; state.tanks[1].hp = 1;
    const before = JSON.stringify(state), skipped = skipArtilleryTurn(state);
    assert.equal(skipped.turn, turn+1); assert.deepEqual(skipped.tanks.map(t=>t.hp), state.tanks.map(t=>t.hp)); assert.deepEqual(skipped.tanks.map(t=>t.ammo), state.tanks.map(t=>t.ammo)); assert.equal(JSON.stringify(state), before);
    assert.doesNotMatch(skipped.lastTurnMessage!, /storm/i); if (turn<79) assert.equal(skipped.phase, 'aim');
  }
});

test('movement spends actual fuel, caps at forty per turn, and preserves battlefield and timer token', () => {
  const state = flat(), before = JSON.stringify(state);
  assert.equal(ARTILLERY_MAX_MOVEMENT, 40);
  const first = moveArtilleryTank(state, 1, 20, 0, 0), second = moveArtilleryTank(first, 1, 50, first.revision, 0);
  assert.equal(first.tanks[0].x, 120); assert.equal(second.tanks[0].x, 140); assert.equal(second.tanks[0].fuel, 60); assert.equal(second.movementUsed, 40);
  assert.equal(moveArtilleryTank(second, -1, 20, second.revision, 0), second);
  assert.equal(second.turn, 0); assert.equal(second.current, 0); assert.equal(second.round, 1); assert.equal(second.revision, 2);
  assert.deepEqual(second.terrain, state.terrain); assert.deepEqual(second.baselineTerrain, state.baselineTerrain); assert.equal(JSON.stringify(state), before);
  const passed = skipArtilleryTurn(second); assert.equal(passed.movementUsed, 0); assert.equal(passed.tanks[0].fuel, 60);
  const lowFuel = flat(); lowFuel.tanks[0].fuel = 5; const short = moveArtilleryTank(lowFuel, 1, 20, 0, 0); assert.equal(short.tanks[0].x, 105); assert.equal(short.tanks[0].fuel, 0);
});

test('movement stops at world bounds, tanks, polygon cover, and steep terrain without teleporting', () => {
  const edge = flat(); edge.tanks[0].x = 14; assert.equal(moveArtilleryTank(edge, -1), edge);
  const crowded = flat(); crowded.tanks[1].x = 150; assert.equal(moveArtilleryTank(crowded, 1, 40).tanks[0].x, 110);
  const covered = flat(); covered.obstacles = [{ id: 0, kind: 'tree', x: 150, y: 265, width: 20, height: 100, hp: 60, maxHp: 60 }];
  const blocked = moveArtilleryTank(covered, 1, 40); assert.ok(blocked.tanks[0].x < 136); assert.ok(blocked.tanks[0].x > 120);
  for (const delta of [-10,20]) { const steep = flat(); steep.terrain[21] = 365 + delta; assert.equal(moveArtilleryTank(steep, 1), steep); }
  assert.throws(() => moveArtilleryTank(flat(), 0 as 1)); assert.throws(() => moveArtilleryTank(flat(), 1, NaN)); assert.throws(() => moveArtilleryTank(flat(), 1, -1));
  assert.throws(() => moveArtilleryTank(flat(), 1, 20, 5));
});

test('a tank may drive within its crater but cannot climb out even on a gentle ramp', () => {
  const state = flat();
  state.terrain = state.terrain.map((height, i) => {
    const x = i * 5; return height + (x < 40 || x > 160 ? 0 : x < 80 ? x - 40 : x <= 120 ? 40 : 160 - x);
  });
  state.tanks[0].x = 120; state.tanks[0].y = 396;
  const within = moveArtilleryTank(state, -1, 20); assert.equal(within.tanks[0].x, 100); assert.equal(within.tanks[0].y, 396);
  const blocked = moveArtilleryTank(state, 1, 40); assert.equal(blocked.tanks[0].x, 141); assert.equal(blocked.tanks[0].fuel, 79);
  assert.equal(blocked.tanks[0].y, 375); assert.deepEqual(blocked.terrain, state.terrain); assert.deepEqual(blocked.baselineTerrain, state.baselineTerrain);
});

test('EMP passes the movement allowance to its victim and movement does not consume disruption', () => {
  const state = flat(); state.tanks[1].x = 140;
  const moved = moveArtilleryTank(state, -1, 10);
  const stunned = fireArtilleryShot(moved, { angle: 90, power: 10, weapon: 'emp' }).state;
  assert.equal(stunned.movementUsed, 0); assert.equal(stunned.current, 1); assert.equal(stunned.tanks[1].empTurns, 2);
  const again = moveArtilleryTank(stunned, 1, 30); assert.equal(again.movementUsed, 30); assert.equal(again.tanks[1].empTurns, 2);
  assert.equal(expireArtilleryEMPWindow(again, 999999), again);
  const expired = skipArtilleryTurn(again); assert.equal(expired.movementUsed, 0); assert.equal(expired.tanks[1].empTurns, 1);
});

test('ricochets physically bounce once or twice with decreasing range and only the final impact excavates', () => {
  for (const seed of [1,2]) {
    const state = flat(seed), preview = traceShot(state, shot);
    assert.equal(preview.bounces!.length, seed); assert.equal(preview.explosions.length, 1);
    assert.ok(preview.bounces!.every(point => point.y === 365 && preview.path.some(path => path.x === point.x && path.y === point.y)));
    const end = preview.explosions[0]; assert.ok(end.x > preview.bounces!.at(-1)!.x);
    assert.ok(end.x - preview.bounces!.at(-1)!.x < preview.bounces![0].x - state.tanks[0].x);
    assert.deepEqual(preview, traceShot(state, shot));
    const fired = fireArtilleryShot(state, shot).state; assert.equal(fired.tanks[0].ammo.ricochet, 1); assert.equal(fired.terrain[76], 365);
  }
});

test('ricochet direct hits detonate without bouncing and viewport edges never reflect it', () => {
  const state = flat(); const direct = traceShot(state, { angle: 90, power: 10, weapon: 'ricochet' }); assert.equal(direct.bounces!.length, 0); assert.equal(direct.explosions.length, 1);
  state.obstacles = [{ id: 0, kind: 'building', x: 200, y: 200, width: 40, height: 165, hp: 60, maxHp: 60 }];
  assert.equal(traceShot(state, { angle: 5, power: 50, weapon: 'ricochet' }).bounces!.length, 0);
  state.obstacles = [];
  const miss = traceShot(state, { angle: 135, power: 100, weapon: 'ricochet' }); assert.equal(miss.bounces!.length, 0); assert.equal(miss.explosions.length, 0);
  assert.ok(miss.path.every((point, i, path) => i === 0 || point.x <= path[i - 1].x));
});

test('missed shots cause no passive late-round damage or unexpected elimination', () => {
  for (const turn of [40,43,60,79]) {
    const state = flat(); state.turn = turn; state.tanks[0].hp = 20; state.tanks[1].hp = 1;
    const result = fireArtilleryShot(state, { angle:45,power:100,weapon:'shell' });
    assert.deepEqual(result.state.tanks.map(t=>t.hp), [20,1]); assert.deepEqual(result.shot.damage, []);
    assert.doesNotMatch(result.shot.message, /storm/i); if (turn<79) assert.equal(result.state.phase,'aim');
  }
});

test('turn-limit explanations report remaining HP and distinguish wins from tied draws', () => {
  for (const tied of [false, true]) {
    const state = flat(); state.turn = 79; state.tanks[0].hp = 100; state.tanks[1].hp = tied ? 100 : 50;
    const result = skipArtilleryTurn(state);
    assert.match(result.roundEndReason!, /Turn limit reached \(80 turns\)/); assert.match(result.roundEndReason!, /100 HP/);
    if (tied) { assert.equal(result.winner, null); assert.match(result.roundEndReason!, /Equal remaining HP.*draw/); }
    else { assert.equal(result.winner, 0); assert.match(result.roundEndReason!, /50 HP/); assert.match(result.roundEndReason!, /wins on remaining HP/); }
  }
});

test('combat eliminations name the weapon and damage', () => {
  const state = flat(); state.turn = 43; state.tanks[1].x = 140; state.tanks[1].hp = 1;
  const result = fireArtilleryShot(state, { angle: 90, power: 10, weapon: 'emp' }).state;
  assert.equal(result.winner, 0); assert.match(result.roundEndReason!, /eliminated by EMP impact \(1 HP lost\)/);
  assert.doesNotMatch(result.roundEndReason!, /eliminated by the storm/);
});

test('fall elimination has an explicit round explanation', () => {
  const falling = flat(); falling.tanks[1].hp = 1; falling.tanks[1].y -= 100;
  const fallen = fireArtilleryShot(falling, { angle: 45, power: 100, weapon: 'shell' }).state;
  assert.match(fallen.roundEndReason!, /eliminated by fall damage \(1 HP lost\)/);
});
