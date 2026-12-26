import {test} from 'node:test';

import {preview} from './helpers.ts';

test('previews the gallery on Linux without updating other repositories', async t => {
  await preview(t, 'linux', 'xdg-open', []);
});
