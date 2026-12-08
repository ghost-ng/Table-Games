import assert from 'node:assert/strict';
import test from 'node:test';
import { shieldFailureFrame, SHIELD_POWER_OFF_MS } from '../components/games/artillery/ArtilleryBoard.types';

test('shield failure visibly flickers before collapsing and switching off', () => {
  assert.equal(SHIELD_POWER_OFF_MS, 1400);
  assert.ok(shieldFailureFrame(.08).opacity > shieldFailureFrame(.22).opacity);
  assert.ok(shieldFailureFrame(.38).opacity > shieldFailureFrame(.52).opacity);
  assert.equal(shieldFailureFrame(.55).height, 1);
  assert.ok(shieldFailureFrame(.8).height < 1);
  assert.ok(shieldFailureFrame(.95).height < shieldFailureFrame(.8).height);
  assert.deepEqual(shieldFailureFrame(1), { opacity: 0, height: 0 });
});
test('reduced motion fades without flicker or collapse', () => {
  let opacity = 1;
  for (let step = 0; step <= 10; step++) {
    const frame = shieldFailureFrame(step / 10, true);
    assert.equal(frame.height, 1); assert.ok(frame.opacity <= opacity); opacity = frame.opacity;
  }
  assert.equal(opacity, 0);
});
