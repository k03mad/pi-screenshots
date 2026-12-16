import {execFile} from 'node:child_process';
import {copyFile, mkdir, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {promisify} from 'node:util';

import sessions from './fixtures/sessions.ts';
import stats from './fixtures/stats.ts';
import type {Shot} from './scenes.ts';

export const root = path.dirname(import.meta.dirname);

interface Launch {
  args: string[];
  cwd: string;
  env: Record<string, string>;
}

export default async (shot: Shot, home: string): Promise<Launch> => {
  const {repo, name, model = 'openai/gpt-5', project = `git/${repo}`} = shot;
  const id = repo.replace(/^pi-/u, '');
  const session = path.join(import.meta.dirname, 'sessions', `${id}.jsonl`);
  const preview = path.join(import.meta.dirname, 'previews', `${id}.ts`);
  const agent = path.join(home, name === 'cleanup' ? 'pi-demo.stats' : '.pi/agent');
  const cwd = path.join(home, project);
  const footer = repo === 'pi-ui-footer';

  const env = {
    PATH: process.env['PATH'] ?? '',
    HOME: home,
    TMPDIR: home,
    LANG: 'en_US.UTF-8',
    COLORTERM: 'truecolor',
    FORCE_COLOR: '3',
    PI_OFFLINE: '1',
    PI_CODING_AGENT_DIR: agent,
    ...(footer && {OPENAI_API_KEY: 'demo', ANTHROPIC_API_KEY: 'demo'}),
  };

  await mkdir(cwd, {recursive: true});
  await mkdir(agent, {recursive: true});

  if (project.startsWith('git/')) {
    await promisify(execFile)(
      'git',
      ['init', '-q', '-b', footer ? 'feat/checkout-cache' : 'master'],
      {cwd, env},
    );
  }

  const config = (file: string, data: object): Promise<void> =>
    writeFile(path.join(agent, file), JSON.stringify(data));

  await config('settings.json', {
    theme: 'dark',
    quietStartup: true,
    tuiMode: 'fullscreen',
    fullscreenCopyOnSelect: false,
    fullscreenExitOutput: 'resume-hint',
  });

  if (repo === 'pi-openai-fast') {
    await config('auth.json', {
      'openai-codex': {type: 'oauth', access: 'demo', refresh: 'demo', expires: 4_102_444_800_000},
    });
  }

  if (repo === 'pi-config-backup') {
    await config('ext-config.json', {
      'config-backup': {directory: '~/Backups/pi', intervalHours: 0, excludePaths: ['*.log']},
    });

    await mkdir(path.join(agent, 'prompts'));
    await mkdir(path.join(agent, 'skills/review'), {recursive: true});
    await writeFile(path.join(agent, 'prompts/summary.md'), 'Summarize the changes.\n');
    await writeFile(path.join(agent, 'skills/review/SKILL.md'), 'Review the current diff.\n');
    await writeFile(path.join(agent, 'debug.log'), 'Excluded\n');
  }

  if (repo === 'pi-tool-background') {
    await copyFile(
      path.join(import.meta.dirname, 'fixtures/tests.txt'),
      path.join(home, 'tests.txt'),
    );
  }

  const args = [
    path.join(root, 'node_modules/.bin/pi'),
    '--offline',
    '--model',
    model,
    '--thinking',
    'medium',
    '--no-extensions',
    '--no-mcp',
    '--no-approve',
    '--no-skills',
    '--no-context-files',
    '--no-prompt-templates',
  ];

  if (repo === 'pi-session-name') {
    const directory = path.join(agent, 'sessions');
    await mkdir(directory);
    await sessions(directory, cwd);
    args.push('--session-dir', directory, '--resume');
  } else if (name === 'cleanup') {
    args.push('--session', await stats(agent, cwd));
  } else if (await stat(session, {throwIfNoEntry: false})) {
    args.push('--fork', session);
  } else {
    args.push('--no-session');
  }

  if (name !== 'before' && !shot.skipExtension) {
    args.push('-e', path.join(root, '..', repo, 'index.ts'));
  }

  if (await stat(preview, {throwIfNoEntry: false})) {
    args.push('-e', preview);
  }

  return {args, cwd, env};
};
