import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import fs from 'node:fs/promises';
import {syncBuiltinESMExports} from 'node:module';
import path from 'node:path';
import {test} from 'node:test';
import {promisify} from 'node:util';

import {root} from '../../app/lib/scenes.ts';

test('preflights all changed targets before writing, skipping identical files and refusing non-files', async t => {
  let dirty = true;

  let tracked = true;

  const exec = t.mock.fn((program: string, args: string[], {cwd}: {cwd: string}) => {
    assert.equal(program, 'git');
    assert.equal(cwd, path.join(root, '..', 'pi-test'));

    if (
      !tracked &&
      args[0] === 'ls-files' &&
      args.at(-1) === 'b.svg' &&
      args.includes('--error-unmatch')
    ) {
      throw new Error('untracked b.svg');
    }

    return {stdout: dirty && args[0] === 'status' && args.at(-1) === 'b.svg' ? ' M b.svg' : ''};
  });

  const replacement = t.mock.property(
    childProcess,
    'execFile',
    Object.assign(t.mock.fn(), {
      [promisify.custom]: exec,
    }) as unknown as typeof childProcess.execFile,
  );

  const mocks = [
    t.mock.method(fs, 'lstat', (file: string) =>
      Promise.resolve({isFile: (): boolean => file.endsWith('.svg')}),
    ),
    t.mock.method(fs, 'readFile', () => Promise.resolve('old')),
    t.mock.method(fs, 'writeFile', t.mock.fn()),
  ];

  syncBuiltinESMExports();

  t.after(() => {
    replacement.mock.restore();

    for (const mock of mocks) {
      mock.mock.restore();
    }

    syncBuiltinESMExports();
  });

  const {default: update} = await import('../../app/lib/update.ts');

  const changes = new Map([
    ['pi-test/a.svg', 'new'],
    ['pi-test/b.svg', 'changed'],
    ['pi-test/c.svg', 'old'],
  ]);

  await assert.rejects(update(new Map([['pi-test/folder', 'x']])), /regular file/u);
  await assert.rejects(update(changes), /Local changes/u);
  const write = mocks.at(-1);
  assert.equal(write?.mock.callCount(), 0);
  dirty = false;
  tracked = false;
  await assert.rejects(update(changes), /untracked b\.svg/u);
  assert.equal(write?.mock.callCount(), 0);
  tracked = true;
  await update(changes);

  assert.deepEqual(
    write?.mock.calls.map(call => call.arguments),
    [
      [path.join(root, '..', 'pi-test/a.svg'), 'new'],
      [path.join(root, '..', 'pi-test/b.svg'), 'changed'],
    ],
  );
});
