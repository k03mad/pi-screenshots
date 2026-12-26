import assert from 'node:assert/strict';
import fs, {readFile} from 'node:fs/promises';
import {syncBuiltinESMExports} from 'node:module';
import path from 'node:path';
import {test} from 'node:test';

import {root as projectRoot} from '../../app/lib/scenes.ts';
import prepare from '../../app/terminal/prepare.ts';
import {shot, temp} from '../helpers.ts';

test('prepares an isolated offline workspace and honors demo setup, fork and preview overrides', async t => {
  const root = await temp(t);
  const demoDir = path.join(projectRoot, '..', shot.repo, 'demo');
  const session = path.join(demoDir, 'session.jsonl');
  const preview = path.join(demoDir, 'preview.ts');
  const {stat} = fs;
  let available = false;

  const info = t.mock.method(fs, 'stat', (file: string, options: {throwIfNoEntry: false}) => {
    if (file === session || file === preview) {
      return Promise.resolve(available ? {} : undefined);
    }

    return stat(file, options);
  });

  syncBuiltinESMExports();

  t.after(() => {
    info.mock.restore();
    syncBuiltinESMExports();
  });

  await assert.rejects(prepare({...shot, project: '../outside'}, root), /Invalid demo project/u);
  const git = await prepare({repo: shot.repo, marker: 'x', name: 'x', rows: 3, cols: 10}, root);
  assert.ok(git.args.includes('--no-session'));
  assert.ok(!git.args.includes('--fork'));
  assert.ok(!git.args.includes(preview));
  assert.equal(git.env['PI_OFFLINE'], '1');
  assert.equal(git.env['HOME'], root);
  assert.match(await readFile(path.join(root, '.pi/agent/settings.json'), 'utf8'), /fullscreen/u);
  available = true;

  const env = {...process.env};
  delete env['PATH'];
  t.mock.property(process, 'env', env);
  const demo = await prepare({...shot, skipExtension: true}, root);
  assert.deepEqual(demo.args.slice(-4), ['--fork', session, '-e', preview]);
  assert.equal(demo.env['PATH'], '');
  const manual = await prepare({...shot, setup: () => Promise.resolve(['--custom'])}, root);
  assert.ok(manual.args.includes('--custom'));
  assert.ok(!manual.args.includes('--fork'));
});
