import {execFile} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs, promisify} from 'node:util';

import generate from './lib/generate.ts';
import update from './lib/update.ts';

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {
    'preview': {type: 'boolean'},
    'update': {type: 'boolean'},
    'keep-logs': {type: 'boolean'},
    'out': {type: 'string', default: 'output'},
  },
});

const output = path.resolve(values.out);
const images = await generate(positionals, output, Boolean(values['keep-logs']));
const index = path.join(output, 'index.html');
console.log(pathToFileURL(index).href);

if (values.update) {
  await update(images);
}

if (values.preview) {
  await promisify(execFile)(process.platform === 'darwin' ? 'open' : 'xdg-open', [index]);
}
