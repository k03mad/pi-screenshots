import assert from 'node:assert/strict';
import {test} from 'node:test';

import scenes from '../../app/lib/scenes.ts';
import {siblings} from '../helpers.ts';

test('discovers and sorts dependencies once, defaults dimensions and rejects broken or duplicate demos', async t => {
  siblings(t, {
    'pi-b': [{marker: 'ok', activeTab: 'pi-a'}],
    'pi-a': [{marker: 'other'}],
    'pi-none': [],
    'pi-bad': [{name: '../bad'}],
    'pi-repeat': [{marker: 'a'}, {marker: 'b'}],
    'pi-small': [{rows: 0, marker: 'a'}],
  });

  const result = await scenes(['pi-b', 'pi-b']);

  assert.deepEqual(
    result.map(item => item.repo),
    ['pi-a', 'pi-b'],
  );

  assert.deepEqual(result[0], {
    repo: 'pi-a',
    marker: 'other',
    cols: 100,
    rows: 22,
    name: 'screenshot',
  });

  for (const [repo, error] of [
    ['pi-no-demo', /Unknown/u],
    ['pi-none', /non-empty/u],
    ['pi-bad', /Invalid/u],
    ['pi-repeat', /duplicate/u],
    ['pi-small', /dimensions/u],
  ] as const) {
    await assert.rejects(scenes([repo]), error);
  }
});
