import {mkdir, mkdtemp, realpath, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import xterm, {type Terminal} from '@xterm/headless';
import pty, {type IPty} from 'node-pty';

import prepare from './prepare.ts';
import type {Shot} from './scenes.ts';
import {snapshot, type Frame} from './screen.ts';

const lines = (term: Terminal): string[] => {
  const {active} = term.buffer;

  return Array.from(
    {length: term.rows},
    (_, row) => active.getLine(active.viewportY + row)?.translateToString(true) ?? '',
  );
};

const select = (screen: string[], marker: string): string => {
  const start = 'npm run test:e2e';
  const first = screen.findIndex(line => line.includes(start));
  const last = screen.findIndex(line => line.includes(marker));
  const x = screen[first]?.indexOf(start);
  const end = screen[last]?.indexOf(marker);

  if (x === undefined || end === undefined || last <= first) {
    throw new Error('Expected a wrapped command');
  }

  const target = `${end + marker.length};${last + 1}`;
  return `\u001B[<0;${x + 1};${first + 1}M\u001B[<32;${target}M\u001B[<0;${target}m`;
};

const run = async (shot: Shot, proc: IPty, term: Terminal, chunks: string[]): Promise<Frame> => {
  let rang = false;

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

  if (shot.repo === 'pi-ui-clean-copy') {
    proc.write(select(screen, shot.marker));
    const editor = await wait(shot.marker, true);

    const pasted = editor
      .slice(-6)
      .filter(line => line.includes('--'))
      .join('\n');

    if (pasted.includes('│') !== (shot.name === 'before')) {
      throw new Error(`Unexpected selection: ${pasted}`);
    }
  }

  if (shot.repo === 'pi-ui-bell' && !rang) {
    throw new Error('No terminal bell');
  }

  return snapshot(shot, term);
};

export default async (shot: Shot, log?: string): Promise<Frame> => {
  const session = process.env['PI_SESSION_TEMP'];
  const base = session ? path.join(session, 'tasks/pi_screenshots') : tmpdir();
  await mkdir(base, {recursive: true});
  const home = await mkdtemp(path.join(await realpath(base), 'pi-demo.'));
  const {cols, rows} = shot;
  const term = new xterm.Terminal({cols, rows, allowProposedApi: true});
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
