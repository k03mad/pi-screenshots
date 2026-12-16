import {mkdir, realpath, writeFile} from 'node:fs/promises';
import path from 'node:path';

import capture from './capture.ts';
import gallery from './gallery.ts';
import {root} from './prepare.ts';
import render from './render.ts';
import shots from './scenes.ts';
import type {Frame} from './screen.ts';

export default async (
  repos: string[],
  output: string,
  logs: boolean,
): Promise<Map<string, string>> => {
  const known = new Set(shots.map(shot => shot.repo));
  const selected = repos.length > 0 ? new Set(repos) : known;
  const unknown = selected.difference(known);

  if (unknown.size > 0) {
    throw new Error(`Unknown repository: ${[...unknown].join(', ')}`);
  }

  await mkdir(output, {recursive: true});

  if ((await realpath(output)) === path.dirname(root)) {
    throw new Error('Use npm run update to write to sibling repositories');
  }

  const frames = new Map<string, Frame>();
  const images = new Map<string, string>();
  const targets = new Set(selected);

  if (selected.has('pi-ui-bell')) {
    targets.add('pi-ui-timer');
  }

  if (logs) {
    await mkdir(path.join(output, 'logs'), {recursive: true});
  }

  for (const shot of shots) {
    const {repo, name = 'screenshot'} = shot;

    if (targets.has(repo)) {
      await realpath(path.join(root, '..', repo, 'index.ts'));
      console.log(`Capture ${repo}/${name}`);
      const log = logs ? path.join(output, 'logs', `${repo}-${name}.ansi`) : undefined;
      frames.set(`${repo}/${name}`, await capture(shot, log));
    }
  }

  for (const [id, frame] of frames) {
    const repo = path.dirname(id);

    if (selected.has(repo)) {
      const active = repo === 'pi-ui-bell' ? frames.get('pi-ui-timer/screenshot') : frame;

      if (!active) {
        throw new Error(`Missing active tab for ${repo}`);
      }

      images.set(`${id}.svg`, render(repo, active));
    }
  }

  for (const [file, svg] of images) {
    const target = path.join(output, file);
    await mkdir(path.dirname(target), {recursive: true});
    await writeFile(target, svg);
  }

  await writeFile(path.join(output, 'index.html'), gallery([...images.keys()]));
  return images;
};
