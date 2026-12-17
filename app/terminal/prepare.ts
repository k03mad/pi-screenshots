import {execFile} from 'node:child_process';
import {mkdir, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {promisify} from 'node:util';

import {root, type Shot} from '../scenes.ts';

interface Launch {
  args: string[];
  cwd: string;
  env: Record<string, string>;
}

export default async (shot: Shot, home: string): Promise<Launch> => {
  const {repo, model = 'openai/gpt-5', project = `git/${repo}`, branch = 'master'} = shot;
  const plugin = path.join(root, '..', repo);
  const session = path.join(plugin, 'demo/session.jsonl');
  const preview = path.join(plugin, 'demo/preview.ts');
  const agent = path.join(home, '.pi/agent');
  const cwd = path.join(home, project);

  if (!cwd.startsWith(home + path.sep)) {
    throw new Error(`Invalid demo project: ${project}`);
  }

  const env = {
    ...shot.env,
    PATH: process.env['PATH'] ?? '',
    HOME: home,
    TMPDIR: home,
    LANG: 'en_US.UTF-8',
    COLORTERM: 'truecolor',
    FORCE_COLOR: '3',
    PI_OFFLINE: '1',
    PI_CODING_AGENT_DIR: agent,
  };

  await mkdir(cwd, {recursive: true});
  await mkdir(agent, {recursive: true});

  if (project.startsWith('git/')) {
    await promisify(execFile)('git', ['init', '-q', '-b', branch], {cwd, env});
  }

  const settings = {
    theme: 'dark',
    quietStartup: true,
    tuiMode: 'fullscreen',
    fullscreenCopyOnSelect: false,
    fullscreenExitOutput: 'resume-hint',
  };

  await writeFile(path.join(agent, 'settings.json'), JSON.stringify(settings));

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

  const sessionArgs = await shot.setup?.({home, agent, cwd});

  if (sessionArgs) {
    args.push(...sessionArgs);
  } else if (await stat(session, {throwIfNoEntry: false})) {
    args.push('--fork', session);
  } else {
    args.push('--no-session');
  }

  if (!shot.skipExtension) {
    args.push('-e', path.join(plugin, 'index.ts'));
  }

  if (await stat(preview, {throwIfNoEntry: false})) {
    args.push('-e', preview);
  }

  return {args, cwd, env};
};
