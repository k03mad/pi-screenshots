import {mkdir, realpath, writeFile} from 'node:fs/promises';
import path from 'node:path';

import gallery from '../render/gallery.ts';
import render from '../render/terminal.ts';
import capture from '../terminal/capture.ts';
import type {Frame} from '../terminal/snapshot.ts';

import scenes, {root} from './scenes.ts';

export default async (
  repos: string[],
  output: string,
  logs: boolean,
): Promise<Map<string, string>> => {
  const shots = await scenes(repos);
  await mkdir(output, {recursive: true});

  if ((await realpath(output)) === path.dirname(root)) {
    throw new Error('Use npm run update to write to sibling repositories');
  }

  const frames = new Map<string, {frame: Frame; before: Frame | undefined}>();
  const images = new Map<string, string>();

  if (logs) {
    await mkdir(path.join(output, 'logs'), {recursive: true});
  }

  for (const shot of shots) {
    const {repo, name} = shot;
    await realpath(path.join(root, '..', repo, 'app/index.ts'));
    console.log(`Capture ${repo}/${name}`);

    const log = (suffix = ''): string | undefined =>
      logs ? path.join(output, 'logs', `${repo}-${name}${suffix}.ansi`) : undefined;

    const before = shot.before && (await capture({...shot, ...shot.before}, log('-before')));
    const frame = await capture(shot, log());

    frames.set(`${repo}/${name}`, {frame, before});
  }

  for (const {repo, name, activeTab} of shots) {
    if (repos.length > 0 && !repos.includes(repo)) {
      continue;
    }

    const id = `${repo}/${name}`;
    const captured = frames.get(activeTab ? `${activeTab}/screenshot` : id);

    if (!captured) {
      throw new Error(`Missing active tab for ${id}`);
    }

    images.set(`${id}.svg`, render(repo, captured.frame, activeTab, captured.before));
  }

  for (const [file, svg] of images) {
    const target = path.join(output, file);
    await mkdir(path.dirname(target), {recursive: true});
    await writeFile(target, svg);
  }

  await writeFile(path.join(output, 'index.html'), gallery([...images.keys()]));
  return images;
};
