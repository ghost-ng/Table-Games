import assert from 'node:assert/strict';
import test from 'node:test';
import { terrainRubbleFragments } from './artillery-terrain-rubble';

test('terrain collapse leaves stable rubble around the excavated ground', () => {
  const baseline = Array(201).fill(365);
  assert.deepEqual(terrainRubbleFragments(baseline, baseline), []);
  const crater = baseline.map((height, i) => height + Math.max(0, 42 - Math.abs(i - 100) * 5));
  const rubble = terrainRubbleFragments(crater, baseline);
  assert.ok(rubble.length >= 5);
  assert.deepEqual(rubble, terrainRubbleFragments(crater, baseline));
  assert.ok(rubble.every(fragment => fragment.x > 440 && fragment.x < 560 && fragment.y < 407 && fragment.height > 0));
});
