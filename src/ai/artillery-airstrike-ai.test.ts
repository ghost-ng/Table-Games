import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseArtilleryShot } from './artillery-ai';
import { createArtilleryGame } from '../engines/artillery';

test('AI airstrike choice cannot reveal the hidden scatter seed on an unchanged battlefield', () => {
  const state = createArtilleryGame({ players: 4, humanCount: 0, teamMode: false, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.terrain.fill(400); state.baselineTerrain.fill(400); state.obstacles = []; state.wind = 0;
  state.airstrike.unlocked = true;
  state.tanks.forEach((tank, i) => { tank.x = [100, 720, 790, 860][i]; tank.y = 391; for (const weapon of Object.keys(tank.ammo) as (keyof typeof tank.ammo)[]) tank.ammo[weapon] = weapon === 'airstrike' ? 1 : 0; });
  const decisions = new Set<string>();
  for (let seed = 1; seed <= 24; seed++) {
    state.scene.seed = seed;
    decisions.add(JSON.stringify(chooseArtilleryShot(state, 'hard', () => .5)));
  }
  assert.equal(decisions.size, 1, `Hidden scatter changed the decision: ${[...decisions].join('; ')}`);
});

test('expected airstrike scoring still uses visible threats when direct fire is blocked', () => {
  const state = createArtilleryGame({ players: 2, humanCount: 0, scene: { seed: 1, obstacles: 0, wind: 0, hillHeight: 0, roughness: 0 } });
  state.terrain.fill(400); state.baselineTerrain.fill(400); state.wind = 0;
  state.airstrike.unlocked = true;
  state.tanks.forEach((tank, i) => { tank.x = [100, 900][i]; tank.y = 391; for (const weapon of Object.keys(tank.ammo) as (keyof typeof tank.ammo)[]) tank.ammo[weapon] = weapon === 'airstrike' ? 1 : 0; });
  state.obstacles = [{ id: 0, kind: 'building', x: 500, y: -1000, width: 100, height: 1400, hp: 10000, maxHp: 10000 }, { id: 1, kind: 'building', x: 100, y: 200, width: 120, height: 20, hp: 10000, maxHp: 10000 }];
  state.tanks[0].shield = 50; state.tanks[0].shieldTurns = 5;
  const before = JSON.stringify(state);
  assert.equal(chooseArtilleryShot(state, 'hard', () => .5).weapon, 'airstrike');
  assert.equal(JSON.stringify(state), before);
});
