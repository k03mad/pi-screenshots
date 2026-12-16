import {execFile} from 'node:child_process';
import {lstat, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {promisify} from 'node:util';

import {root} from './prepare.ts';

const exec = promisify(execFile);

export default async (images: Map<string, string>): Promise<void> => {
  const changes = new Map<string, string>();

  for (const [file, svg] of images) {
    const target = path.join(root, '..', file);
    const cwd = path.dirname(target);
    const name = path.basename(target);

    const stat = await lstat(target);

    if (!stat.isFile()) {
      throw new Error(`Not a regular file: ${target}`);
    }

    if ((await readFile(target, 'utf8')) === svg) {
      continue;
    }

    await exec('git', ['ls-files', '--error-unmatch', '--', name], {cwd});
    const {stdout} = await exec('git', ['status', '--porcelain', '--', name], {cwd});

    if (stdout) {
      throw new Error(`Local changes in ${file}. No screenshots updated.`);
    }

    changes.set(target, svg);
  }

  for (const [target, svg] of changes) {
    await writeFile(target, svg);
    console.log(`Updated ${target}`);
  }
};
