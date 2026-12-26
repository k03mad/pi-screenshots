import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import fs, {mkdtemp, rm} from 'node:fs/promises';
import {registerHooks, syncBuiltinESMExports} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import type {TestContext} from 'node:test';
import {pathToFileURL} from 'node:url';

import pty from 'node-pty';

import {root, type Shot} from '../app/lib/scenes.ts';

export const shot: Shot = {
  repo: 'pi-demo-test',
  name: 'screenshot',
  marker: 'ready',
  cols: 60,
  rows: 4,
  project: 'work',
  hideFooter: true,
};

export const temp = async (t: TestContext): Promise<string> => {
  const dir = await mkdtemp(path.join(tmpdir(), 'screens-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  return dir;
};

// present a virtual set of siblings without importing or modifying real demos
export const siblings = (t: TestContext, entries: Record<string, object[]>): void => {
  const parent = path.dirname(root);

  const files = new Map(
    Object.entries(entries).map(([name, value]) => [
      path.join(parent, name, 'demo/scene.ts'),
      value,
    ]),
  );

  const {readdir} = fs;

  const list = t.mock.method(fs, 'readdir', (dir: string) => {
    if (dir !== parent) {
      return readdir(dir);
    }

    return Promise.resolve(
      [...Object.keys(entries), 'other', 'pi-no-demo'].map(name => ({
        name,
        isDirectory: (): boolean => true,
      })),
    );
  });

  const info = t.mock.method(fs, 'stat', (file: string) =>
    Promise.resolve(files.has(file) ? {isFile: (): boolean => true} : undefined),
  );

  const real = t.mock.method(fs, 'realpath', (file: string) => Promise.resolve(file));
  syncBuiltinESMExports();

  const modules = new Map(
    [...files].map(([file, data]) => [
      pathToFileURL(file).href,
      `data:text/javascript,${encodeURIComponent(`export default ${JSON.stringify(data)}`)}`,
    ]),
  );

  const hooks = registerHooks({
    resolve(specifier, context, next) {
      const url = modules.get(specifier);
      return url ? {shortCircuit: true, url} : next(specifier, context);
    },
  });

  t.after(() => {
    hooks.deregister();
    list.mock.restore();
    info.mock.restore();
    real.mock.restore();
    syncBuiltinESMExports();
  });
};

// run each platform in its own test file because the CLI executes on import
export const preview = async (
  t: TestContext,
  platform: 'darwin' | 'linux',
  command: string,
  flags: string[],
): Promise<void> => {
  const dir = await temp(t);
  siblings(t, {});
  t.mock.property(process, 'argv', ['node', 'app/index.ts', '--preview', ...flags, '--out', dir]);
  const log = t.mock.method(console, 'log', t.mock.fn());
  const open = t.mock.fn((_cmd: string, _args: string[], done: () => void) => done());

  const replacement = t.mock.property(
    childProcess,
    'execFile',
    open as unknown as typeof childProcess.execFile,
  );

  syncBuiltinESMExports();

  t.after(() => {
    replacement.mock.restore();
    syncBuiltinESMExports();
  });

  const host = t.mock.property(process, 'platform', platform);
  await import('../app/index.ts');
  host.mock.restore();
  const index = path.join(dir, 'index.html');
  assert.deepEqual(log.mock.calls[0]?.arguments, [pathToFileURL(index).href]);
  assert.equal(open.mock.callCount(), 1);
  assert.deepEqual(open.mock.calls[0]?.arguments.slice(0, 2), [command, [index]]);
};

export const terminal = (t: TestContext, chunks: string[], exitEarly = false): string[] => {
  const writes: string[] = [];
  const exits = new Set<(e: {exitCode: number}) => void>();

  const exit = (): void => {
    for (const handler of exits) {
      handler({exitCode: 1});
    }
  };

  t.mock.method(pty, 'spawn', () => ({
    onExit: (listener: (e: {exitCode: number}) => void): {dispose: () => void} => {
      exits.add(listener);
      return {dispose: (): boolean => exits.delete(listener)};
    },
    onData: (listener: (chunk: string) => void): {dispose: () => void} => {
      if (exitEarly) {
        exit();
      } else {
        listener(chunks.shift() ?? 'ready');
      }

      return {dispose: t.mock.fn()};
    },
    write: (text: string): number => writes.push(text),
    kill: exit,
  }));

  return writes;
};
