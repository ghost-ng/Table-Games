import assert from 'node:assert/strict';
import test from 'node:test';
import { initialTankAim, nudgeTankAim, setTankAim } from './aimMemory';

test('each tank starts aimed toward the battlefield and edits preserve its other control', () => {
  assert.equal(initialTankAim(100).angle, 55);
  assert.equal(initialTankAim(900).angle, 125);
  const original = initialTankAim(100);
  const changed = setTankAim(original, { angle: 73 });
  assert.deepEqual(changed, { angle: 73, power: 55, adjustments: 0 });
  assert.equal(original.angle, 55);
});
test('settling is deterministic, small, and does not mutate saved aim', () => {
  const original = { angle: 80, power: 60, adjustments: 0 };
  for (let salt = 0; salt < 100; salt++) {
    const next = nudgeTankAim(original, salt);
    assert.deepEqual(next, nudgeTankAim(original, salt));
    assert(Math.abs(next.angle - original.angle) >= 1 && Math.abs(next.angle - original.angle) <= 3);
    assert(Math.abs(next.power - original.power) >= 1 && Math.abs(next.power - original.power) <= 2);
    assert.equal(next.adjustments, 1);
  }
  assert.deepEqual(original, { angle: 80, power: 60, adjustments: 0 });
});
test('repeated settling and direct edits stay within legal angle and power limits', () => {
  assert.deepEqual(setTankAim(initialTankAim(100), { angle: -100, power: 300 }), { angle: 5, power: 100, adjustments: 0 });
  let memory = { angle: 5, power: 10, adjustments: 0 };
  for (let i = 0; i < 1000; i++) {
    memory = nudgeTankAim(memory, i);
    assert(memory.angle >= 5 && memory.angle <= 175);
    assert(memory.power >= 10 && memory.power <= 100);
  }
});
