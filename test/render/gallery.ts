import assert from 'node:assert/strict';
import {test} from 'node:test';

import gallery from '../../app/render/gallery.ts';

test('labels default and named screenshots and links to the original SVGs', () => {
  const html = gallery(['pi-abc/screenshot.svg', 'pi-xyz/detail.svg']);
  assert.match(html, /2 screenshots/u);
  assert.match(html, /alt="pi-abc"/u);
  assert.match(html, /href="pi-xyz\/detail.svg".*alt="pi-xyz · detail"/u);
});
