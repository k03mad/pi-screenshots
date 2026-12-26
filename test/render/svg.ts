import assert from 'node:assert/strict';
import {test} from 'node:test';

import Svg from '../../app/render/svg.ts';

test('reuses glyph paths, skips blank runs and scales the display height', () => {
  const svg = new Svg();
  svg.text(1, 2, 'A A', 'ffffff', 16, 'Retina', true);
  svg.text(0, 0, ' ', '000000', 16);
  const image = svg.render(300, 100, 200);
  assert.equal(image.match(/<path id=/gu)?.length, 1);
  assert.equal(image.match(/<use /gu)?.length, 2);
  assert.match(image, /height="66.67"/u);
  assert.match(image, /opacity="0.64"/u);
  assert.throws(() => svg.text(0, 0, '\u{10FFFF}', '000000', 12), /Missing Retina glyph/u);
});
