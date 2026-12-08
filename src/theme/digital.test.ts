import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isThemeName } from './types';
import { digitalTheme } from './themes/digital';
import { GAME_VISUAL_PATHS } from '../game-visuals/catalog';

test('saved Digital preference is accepted and invalid stored values are rejected', () => {
  for (const value of ['modern', 'retro', 'arcade', 'digital']) assert.equal(isThemeName(value), true);
  for (const value of [null, undefined, '', 'Digital', 'scorch', 'toString', '__proto__']) assert.equal(isThemeName(value), false);
});

test('Digital supplies existing offline artwork for every game family', () => {
  assert.deepEqual(GAME_VISUAL_PATHS.digital, GAME_VISUAL_PATHS.modern);
  assert.equal(digitalTheme.name, 'digital');
});

function luminance(hex: string) {
  const rgb = hex.slice(1).match(/../g)!.map((part) => parseInt(part, 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('Digital text and primary controls retain readable contrast', () => {
  const colors = digitalTheme.colors;
  for (const surface of [colors.background, colors.surface, colors.surfaceRaised, colors.surfaceSunken]) {
    for (const ink of [colors.text, colors.textMuted, colors.primary, colors.secondary]) {
      assert.ok(contrast(ink, surface) >= 4.5, `${ink} on ${surface}`);
    }
  }
  assert.ok(contrast(colors.onPrimary, colors.primary) >= 4.5);
});
