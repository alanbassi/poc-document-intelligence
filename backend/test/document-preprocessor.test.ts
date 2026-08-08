import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { requiresRightAngleCorrection } from '../src/document-preprocessor.js';

function syntheticTextImage(sideways: boolean) {
  const canvas = createCanvas(320, 220);
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#111111';
  for (let line = 0; line < 7; line += 1) {
    if (sideways) context.fillRect(55 + (line * 28), 38, 8, 145);
    else context.fillRect(42, 35 + (line * 22), 225, 8);
  }
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

test('detects lateral text without rotating an already upright page', () => {
  assert.equal(requiresRightAngleCorrection(syntheticTextImage(false)), false);
  assert.equal(requiresRightAngleCorrection(syntheticTextImage(true)), true);
});

test('does not mistake colourful card artwork for sideways text', () => {
  const canvas = createCanvas(420, 280);
  const context = canvas.getContext('2d');
  context.fillStyle = '#1e88e5';
  context.fillRect(0, 0, 420, 280);
  context.fillStyle = '#fdd835';
  context.fillRect(170, 0, 95, 280);
  context.fillStyle = '#111111';
  for (let line = 0; line < 4; line += 1) context.fillRect(55, 65 + (line * 35), 250, 9);

  assert.equal(requiresRightAngleCorrection(context.getImageData(0, 0, canvas.width, canvas.height)), false);
});
