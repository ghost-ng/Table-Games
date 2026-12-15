import assert from 'node:assert/strict';
import test from 'node:test';
import { createArtilleryGame, settleArtilleryObstacle, terrainHeight, type ArtilleryObstacle } from './artillery';

test('buildings and houses start above uneven ground and stay above crater edges', () => {
  const terrain = Array.from({ length: 201 }, (_, index) => 310 + index * 1.5);
  for (const kind of ['building', 'house'] as const) {
    const obstacle: ArtilleryObstacle = { id: 0, kind, x: 400, y: 0, width: 80, height: 100, hp: 60, maxHp: 60 };
    const placed = settleArtilleryObstacle(obstacle, terrain);
    for (let x = 360; x <= 440; x += 5) assert.ok(placed.y + placed.height <= terrainHeight(terrain, x) + 1e-8, `${kind} buried at ${x}`);
    const crater = terrain.map((height, index) => Math.abs(index * 5 - 400) < 25 ? height + 80 : height);
    const settled = settleArtilleryObstacle(placed, crater);
    for (let x = 360; x <= 440; x += 5) assert.ok(settled.y + settled.height <= terrainHeight(crater, x) + 1e-8, `${kind} buried after crater at ${x}`);
  }
});

test('generated buildings do not contain concealed lower floors', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const state = createArtilleryGame({ players: 2, humanCount: 2, scene: { seed, obstacles: 12, hillHeight: 100, roughness: 100, trees: 0 } });
    for (const obstacle of state.obstacles.filter(item => item.kind === 'building' || item.kind === 'house')) {
      for (let x = obstacle.x - obstacle.width / 2; x <= obstacle.x + obstacle.width / 2; x += 2) {
        assert.ok(obstacle.y + obstacle.height <= terrainHeight(state.terrain, x) + 1e-8, `seed ${seed}: ${obstacle.kind} buried at ${x}`);
      }
    }
  }
});
