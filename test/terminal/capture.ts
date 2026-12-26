import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';
import {test} from 'node:test';

import pty from 'node-pty';

import capture from '../../app/terminal/capture.ts';
import {temp, terminal, shot} from '../helpers.ts';

test('answers terminal queries, waits for steps and editor input, writes ANSI logs and cleans the home', async t => {
  const dir = await temp(t);
  t.mock.property(process, 'env', {...process.env, PI_SESSION_TEMP: dir});
  const log = path.join(dir, 'out.ansi');
  const chunks = ['\u001B[16t\u001B[18t\u001B[17tfirst', '\u0007\u001B]8;;url\u0007ready', '!'];
  const all = chunks.join('');
  const writes = terminal(t, chunks);

  const result = await capture(
    {
      ...shot,
      bell: true,
      steps: [['first', 'go']],
      interact: async (screen, send) => {
        assert.match(screen[0] ?? '', /ready/u);
        const next = await send('done');
        assert.match(next[0] ?? '', /ready!/u);
      },
    },
    log,
  );

  assert.equal(result.length, 3);
  assert.deepEqual(writes, ['\u001B[6;29;12t', 'go', 'done']);
  assert.equal(await readFile(log, 'utf8'), all);
  assert.deepEqual(await readdir(path.join(dir, 'tasks/pi_screenshots')), []);
});

test('rejects premature exits and missing bells', async t => {
  const dir = await temp(t);
  t.mock.property(process, 'env', {...process.env, PI_SESSION_TEMP: dir});
  terminal(t, []);
  await assert.rejects(capture({...shot, bell: true}), /No terminal bell/u);
  terminal(t, [], true);
  await assert.rejects(capture(shot), /exited \(1\)/u);
});

test('times out a silent terminal and escalates if it ignores termination', async t => {
  const dir = await temp(t);
  const env: NodeJS.ProcessEnv = {...process.env, TMPDIR: dir};
  delete env['PI_SESSION_TEMP'];
  t.mock.property(process, 'env', env);
  t.mock.timers.enable({apis: ['setTimeout']});
  const signals: string[] = [];
  const listeners = new Set<() => void>();
  const dispose = t.mock.fn();

  t.mock.method(pty, 'spawn', () => ({
    onExit: (fn: () => void): object => {
      listeners.add(fn);
      return {dispose: (): boolean => listeners.delete(fn)};
    },
    onData: (): object => {
      queueMicrotask(() => t.mock.timers.tick(10_000));
      return {dispose};
    },
    kill: (signal: string): void => {
      signals.push(signal);

      if (signal === 'SIGTERM') {
        queueMicrotask(() => t.mock.timers.tick(2000));
      } else {
        for (const fn of listeners) {
          fn();
        }
      }
    },
  }));

  await assert.rejects(capture(shot), /timeout waiting for ready/u);
  assert.deepEqual(signals, ['SIGTERM', 'SIGKILL']);
  assert.equal(dispose.mock.callCount(), 1);
});
