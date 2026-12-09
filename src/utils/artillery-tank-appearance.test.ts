import assert from 'node:assert/strict';
import test from 'node:test';
import { TANK_APPEARANCES, TANK_APPEARANCE_IDS, normalizeTankAppearance, tankAppearanceProfile, tankAppearancePalette } from './artillery-tank-appearance';
import { createArtilleryGame, nextArtilleryRound, traceShot, artilleryTankContact } from '../engines/artillery';

test('six distinct cosmetic silhouettes fit the same tank footprint in every style', () => {
  assert.equal(TANK_APPEARANCES.length, 6);
  assert.equal(new Set(TANK_APPEARANCES.map(p => p.id)).size, 6);
  assert.equal(new Set(TANK_APPEARANCES.map(p => JSON.stringify(p.parts))).size, 6);
  for (const profile of TANK_APPEARANCES) {
    assert.equal(tankAppearanceProfile(profile.id), profile);
    for (const part of profile.parts) {
      assert.ok(part.width > 0 && part.height > 0);
      assert.ok(part.x >= -24 && part.x + part.width <= 24);
      assert.ok(part.y >= -30 && part.y + part.height <= 7);
    }
    for (const style of ['cosmic','neon','retro','realistic','digital'] as const) {
      const colors = tankAppearancePalette('#6cf6d0', style);
      assert.equal(colors.accent, '#6cf6d0');
      assert.ok(profile.parts.every(part => colors[part.tone]));
    }
  }
  assert.equal(normalizeTankAppearance(undefined), 'vanguard');
  assert.equal(normalizeTankAppearance('invalid'), 'vanguard');
});

test('appearances persist per player across rounds without affecting gameplay or new game defaults', () => {
  const game = createArtilleryGame({ players: 2, humanCount: 1, scene: { seed: 123 } });
  const baseline = traceShot(game, { angle: 45, power: 50, weapon: 'shell' });
  const baselineContact = artilleryTankContact(game.tanks[0], { x: game.tanks[0].x - 50, y: game.tanks[0].y }, { x: game.tanks[0].x + 50, y: game.tanks[0].y });
  for (const appearance of TANK_APPEARANCE_IDS) {
    game.tanks[0].appearance = appearance;
    assert.deepEqual(traceShot(game, { angle: 45, power: 50, weapon: 'shell' }), baseline);
    assert.deepEqual(artilleryTankContact(game.tanks[0], { x: game.tanks[0].x - 50, y: game.tanks[0].y }, { x: game.tanks[0].x + 50, y: game.tanks[0].y }), baselineContact);
    game.tanks[1].appearance = 'ghost';
    game.phase = 'over';
    const next = nextArtilleryRound(game);
    assert.deepEqual(next.tanks.map(t => t.appearance), [appearance, 'ghost']);
    game.phase = 'aim';
  }
  const fresh = createArtilleryGame({ players: 2, humanCount: 1 });
  assert.ok(fresh.tanks.every(t => normalizeTankAppearance(t.appearance) === 'vanguard'));
});
