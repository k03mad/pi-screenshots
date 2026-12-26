import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {test} from 'node:test';

import generate from '../../app/lib/generate.ts';
import {root} from '../../app/lib/scenes.ts';
import {siblings, shot, terminal, temp} from '../helpers.ts';

test('captures dependencies and before frames, writes only requested images and keeps separate logs', async t => {
  const dir = await temp(t);
  t.mock.property(process, 'env', {...process.env, PI_SESSION_TEMP: dir});

  siblings(t, {
    'pi-tab': [shot],
    'pi-main': [
      {...shot, activeTab: 'pi-tab'},
      {...shot, name: 'compare', before: {skipExtension: true}},
    ],
  });

  terminal(t, []);
  await assert.rejects(generate([], path.dirname(root), false), /npm run update/u);
  const files = await generate(['pi-main'], dir, true);
  assert.deepEqual([...files.keys()], ['pi-main/screenshot.svg', 'pi-main/compare.svg']);
  assert.match(files.get('pi-main/compare.svg') ?? '', /width="850"/u);

  assert.equal(
    await readFile(path.join(dir, 'pi-main/screenshot.svg'), 'utf8'),
    files.get('pi-main/screenshot.svg'),
  );

  assert.match(await readFile(path.join(dir, 'index.html'), 'utf8'), /pi-main/u);
  const logs = await readdir(path.join(dir, 'logs'));
  assert.equal(logs.length, 4);
});

test('rejects dependencies that do not provide a default screenshot', async t => {
  const dir = await temp(t);
  t.mock.property(process, 'env', {...process.env, PI_SESSION_TEMP: dir});
  siblings(t, {'pi-tab': [{...shot, name: 'other'}], 'pi-main': [{...shot, activeTab: 'pi-tab'}]});
  terminal(t, []);
  await assert.rejects(generate([], dir, false), /Missing active tab/u);
});
