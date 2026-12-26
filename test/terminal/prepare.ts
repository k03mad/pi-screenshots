import assert from 'node:assert/strict';
import fs, {readFile} from 'node:fs/promises';
import {syncBuiltinESMExports} from 'node:module';
import path from 'node:path';
import {test} from 'node:test';

import prepare from '../../app/terminal/prepare.ts';
import {shot, temp} from '../helpers.ts';

test('prepares an isolated offline workspace and honors demo setup, fork and preview overrides', async t => {
  const root = await temp(t);
  await assert.rejects(prepare({...shot, project: '../outside'}, root), /Invalid demo project/u);
  const git = await prepare({repo: shot.repo, marker: 'x', name: 'x', rows: 3, cols: 10}, root);
  assert.ok(git.args.includes('--no-session'));
  assert.equal(git.env['PI_OFFLINE'], '1');
  assert.equal(git.env['HOME'], root);
  assert.match(await readFile(path.join(root, '.pi/agent/settings.json'), 'utf8'), /fullscreen/u);
  const info = t.mock.method(fs, 'stat', () => Promise.resolve({}));
  syncBuiltinESMExports();

  t.after(() => {
    info.mock.restore();
    syncBuiltinESMExports();
  });

  const env = {...process.env};
  delete env['PATH'];
  t.mock.property(process, 'env', env);
  const demo = await prepare({...shot, skipExtension: true}, root);
  assert.ok(demo.args.includes('--fork'));
  assert.equal(demo.env['PATH'], '');
  assert.match(demo.args.at(-1) ?? '', /preview.ts$/u);
  const manual = await prepare({...shot, setup: () => Promise.resolve(['--custom'])}, root);
  assert.ok(manual.args.includes('--custom'));
  assert.ok(!manual.args.includes('--fork'));
});
