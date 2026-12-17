import {mkdir, mkdtemp, realpath, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import xterm, {type Terminal} from '@xterm/headless';
import pty, {type IPty} from 'node-pty';

import type {Shot} from '../scenes.ts';

import {images} from './kitty.ts';
import prepare from './prepare.ts';
import {cellWidth, rowHeight, snapshot, type Frame} from './snapshot.ts';

const lines = (term: Terminal): string[] => {
  const {active} = term.buffer;

  return Array.from(
    {length: term.rows},
    (_, row) => active.getLine(active.viewportY + row)?.translateToString(true) ?? '',
  );
};

const run = async (shot: Shot, proc: IPty, term: Terminal, chunks: string[]): Promise<Frame> => {
  let rang = false;

  term.parser.registerCsiHandler({final: 't'}, ([query]) => {
    if (query !== 16) {
      return false;
    }

    proc.write(`\u001B[6;${rowHeight};${cellWidth}t`);
    return true;
  });

  term.onBell(() => {
    rang = true;
  });

  const wait = async (marker: string, editor = false): Promise<string[]> => {
    const {promise, resolve, reject} = Promise.withResolvers<string[]>();
    let idle: NodeJS.Timeout | undefined;

    const fail = (reason: string): void =>
      reject(new Error(`${shot.repo}: ${reason} waiting for ${marker}\n${lines(term).join('\n')}`));

    const timeout = setTimeout(() => fail('timeout'), 10_000);
    const exit = proc.onExit(({exitCode}) => fail(`Pi exited (${exitCode})`));

    const data = proc.onData(chunk => {
      chunks.push(chunk);
      clearTimeout(idle);

      term.write(chunk, () => {
        clearTimeout(idle);
        const screen = lines(term);

        if ((editor ? screen.slice(-6) : screen).some(line => line.includes(marker))) {
          idle = setTimeout(() => resolve(screen), 180);
        }
      });
    });

    try {
      return await promise;
    } finally {
      clearTimeout(timeout);
      clearTimeout(idle);
      data.dispose();
      exit.dispose();
    }
  };

  for (const [marker, input] of shot.steps ?? []) {
    await wait(marker);
    proc.write(input);
  }

  const screen = await wait(shot.marker);

  await shot.interact?.(screen, input => {
    proc.write(input);
    return wait(shot.marker, true);
  });

  if (shot.bell && !rang) {
    throw new Error('No terminal bell');
  }

  return snapshot(shot, term, images(chunks.join('')));
};

export default async (shot: Shot, log?: string): Promise<Frame> => {
  const session = process.env['PI_SESSION_TEMP'];
  const base = session ? path.join(session, 'tasks/pi_screenshots') : tmpdir();
  await mkdir(base, {recursive: true});
  const home = await mkdtemp(path.join(await realpath(base), 'pi-demo.'));
  const {cols, rows} = shot;

  const term = new xterm.Terminal({
    cols,
    rows,
    allowProposedApi: true,
    windowOptions: {getCellSizePixels: true},
  });

  // Ignore OSC 8 destinations so xterm does not underline local file links.
  term.parser.registerOscHandler(8, () => true);
  const chunks: string[] = [];

  try {
    const {cwd, env, args} = await prepare(shot, home);
    const proc = pty.spawn(process.execPath, args, {cwd, env, cols, rows, name: 'xterm-256color'});
    let exited = false;

    const stopped = new Promise<void>(resolve => {
      proc.onExit(() => {
        exited = true;
        resolve();
      });
    });

    try {
      return await run(shot, proc, term, chunks);
    } finally {
      if (!exited) {
        proc.kill('SIGTERM');
        const force = setTimeout(() => proc.kill('SIGKILL'), 2000);
        await stopped;
        clearTimeout(force);
      }
    }
  } finally {
    term.dispose();
    await rm(home, {recursive: true, force: true, maxRetries: 3});

    if (log) {
      await writeFile(log, chunks.join(''));
    }
  }
};
