import assert from 'node:assert/strict';
import test from 'node:test';
import { materialForObstacle, MATERIAL_PROFILES, createStructureSupports, damageStructureSupports, structureOutline, obstacleDamageMarks, materialDebris } from './artillery-materials';

const bridge = { kind: 'bridge', x: 200, y: 100, width: 100, height: 100 };
test('materials distinguish damage resistance and survive conversion to rubble', () => {
  assert.equal(materialForObstacle({ kind: 'house' }), 'wood');
  assert.equal(materialForObstacle({ kind: 'mountain' }), 'stone');
  assert.equal(materialForObstacle({ kind: 'tower' }), 'metal');
  assert.equal(materialForObstacle({ kind: 'rubble', material: 'wood' }), 'wood');
  assert.ok(MATERIAL_PROFILES.wood.damageMultiplier > MATERIAL_PROFILES.stone.damageMultiplier);
  assert.ok(MATERIAL_PROFILES.stone.damageMultiplier > MATERIAL_PROFILES.metal.damageMultiplier);
  assert.equal(materialDebris({ kind: 'tree' }, 4).material, 'wood');
  assert.equal(materialDebris({ kind: 'mountain' }, 4).shape, 'chunk');
});
test('a support hit collapses the span while a deck hit and remote explosion do not', () => {
  const supports = createStructureSupports(bridge);
  assert.equal(supports.length, 2);
  const before = JSON.stringify(supports);
  assert.equal(damageStructureSupports(bridge, supports, { x: 200, y: 110 }, 8, 200).collapsed, false);
  assert.equal(damageStructureSupports(bridge, supports, { x: 0, y: 0 }, 20, 200).collapsed, false);
  const hit = damageStructureSupports(bridge, supports, { x: 160, y: 185 }, 15, 200);
  assert.equal(hit.collapsed, true);
  assert.equal(hit.supports[0].hp, 0);
  assert.equal(hit.supports[1].hp, supports[1].hp);
  assert.equal(JSON.stringify(supports), before);
});
test('partial support damage accumulates and invalid hits do not damage anything', () => {
  const tower = { ...bridge, kind: 'tower' };
  const supports = createStructureSupports(tower);
  const hit = damageStructureSupports(tower, supports, { x: 165, y: 190 }, 10, 10);
  assert.equal(hit.collapsed, false);
  assert.ok(hit.supports[0].hp < supports[0].hp);
  const invalid = damageStructureSupports(tower, supports, { x: NaN, y: 190 }, 10, 10);
  assert.deepEqual(invalid.supports, supports);
  assert.deepEqual(createStructureSupports({ ...bridge, kind: 'rock' }), []);
});
test('structure outlines expose openings and return independent normalized points', () => {
  for (const kind of ['bridge', 'tower'] as const) {
    const outline = structureOutline(kind);
    assert.ok(outline.length >= 8);
    assert.ok(outline.every(p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1));
    assert.ok(outline.some(p => p.x > 0 && p.x < 1 && p.y === 1));
    outline[0].x = 99;
    assert.notEqual(structureOutline(kind)[0].x, 99);
  }
});
test('damage cues progress deterministically and identify splinters, fractures, and bends', () => {
  for (const [kind, style] of [['house', 'splinter'], ['mountain', 'fracture'], ['building', 'bend']] as const) {
    const obstacle = { kind, hp: 100, maxHp: 100 };
    assert.deepEqual(obstacleDamageMarks(obstacle), []);
    const marks = obstacleDamageMarks({ ...obstacle, hp: 20 });
    assert.ok(marks.length > obstacleDamageMarks({ ...obstacle, hp: 80 }).length);
    assert.ok(marks.every(mark => mark.style === style && mark.points.length >= 3));
    assert.deepEqual(marks, obstacleDamageMarks({ ...obstacle, hp: 20 }));
  }
});


test('generated eight-kind maps include bridges and towers with independent supports', async () => {
  const { createArtilleryGame } = await import('./artillery');
  for (let seed = 1; seed <= 25; seed++) {
    const state = createArtilleryGame({ players: 2, humanCount: 1, scene: { seed, obstacles: 8, trees: 1 } });
    for (const kind of ['bridge', 'tower']) {
      const structure = state.obstacles.find(obstacle => obstacle.kind === kind)!;
      assert.ok(structure); assert.equal(structure.material, 'metal'); assert.equal(structure.supports?.length, 2);
    }
  }
});
test('bridge and tower passages are empty while decks and feet collide', async () => {
  const { obstacleContains } = await import('./artillery-obstacles');
  for (const kind of ['bridge','tower'] as const) {
    const geometry = { ...bridge, kind };
    assert.equal(obstacleContains(geometry, 200, 185), false);
    assert.equal(obstacleContains(geometry, 160, 195), true);
    assert.equal(obstacleContains(geometry, 200, 120), true);
  }
});
test('a heavy support strike collapses an otherwise healthy structure and preserves metal', async () => {
  const { createArtilleryGame, fireArtilleryShot } = await import('./artillery');
  const state = createArtilleryGame({ players: 2, humanCount: 1, scene: { obstacles: 0, wind: 0 } });
  state.terrain.fill(400); state.baselineTerrain.fill(400);
  state.tanks.forEach((tank,index) => { tank.x=100+index*800; tank.y=391; });
  state.obstacles=[{ kind: 'bridge', material: 'metal', id: 0, x: 200, y: 300, width: 100, height: 100, hp: 300, maxHp: 300, supports: createStructureSupports({kind:'bridge'}) }];
  const before = JSON.stringify(state);
  const result=fireArtilleryShot(state,{angle:5,power:50,weapon:'heavy'});
  assert.equal(result.state.obstacles[0].kind,'rubble');
  assert.equal(result.state.obstacles[0].material,'metal');
  assert.deepEqual(result.shot.collapses,[0]);
  assert.equal(result.state.obstacles[0].supports,undefined);
  assert.equal(JSON.stringify(state),before);
});
test('damaged mountains shed stone chunks while remaining standing', async () => {
  const { createArtilleryGame, fireArtilleryShot } = await import('./artillery');
  const state = createArtilleryGame({ players: 2, humanCount: 1, scene: { obstacles: 0, wind: 0 } });
  state.terrain.fill(400); state.baselineTerrain.fill(400);
  state.tanks.forEach((tank,index) => { tank.x=100+index*800; tank.y=391; });
  state.obstacles=[{ kind: 'mountain', id: 0, x: 200, y: 230, width: 70, height: 170, hp: 140, maxHp: 140 }];
  const result=fireArtilleryShot(state,{angle:5,power:50,weapon:'heavy'});
  assert.equal(result.state.obstacles[0].kind,'mountain'); assert.ok(result.state.obstacles[0].hp > 0);
  assert.ok(result.state.obstacles.length > 1);
  assert.ok(result.state.obstacles.slice(1).every(chunk => chunk.material === 'stone' && chunk.kind === 'rubble' && chunk.width >= 7));
});
