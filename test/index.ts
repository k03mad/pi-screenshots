import {test} from 'node:test';

import {preview} from './helpers.ts';

test('prints the gallery URL and opens the updated index on macOS', async t => {
  await preview(t, 'darwin', 'open', ['--update']);
});
