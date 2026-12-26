import assert from 'node:assert/strict';
import {test} from 'node:test';

import xterm from '@xterm/headless';

import {placeholder} from '../../app/terminal/kitty.ts';
import {snapshot, type Cell} from '../../app/terminal/snapshot.ts';
import {shot} from '../helpers.ts';

const text = (cells: Cell[] = []): string =>
  cells
    .map(c => c.text)
    .join('')
    .trimEnd();

test('reads truecolor, inverse and invisible cells and masks usage without touching neighboring columns', async t => {
  const term = new xterm.Terminal({rows: 4, cols: 60, allowProposedApi: true});
  t.after(() => term.dispose());

  const write = (chunk: string): Promise<void> =>
    new Promise(resolve => term.write(`\u001B[2J\u001B[H${chunk}`, resolve));

  await write(
    '\r\n\r\n\u001B[1;2;4;7;38;2;0;16;255;48;2;20;21;22mready\u001B[8msecret\u001B[0m\r\n7%/32k (auto)                        test  side',
  );

  const source = {...shot, hideFooter: false};
  const frame = snapshot({...source, trimTop: true}, term, new Map());
  assert.equal(frame.length, 3);
  assert.equal(text(frame[1]), 'ready');

  assert.deepEqual(frame[1]?.[0], {
    text: 'r',
    fg: '141516',
    bg: '0010ff',
    dim: true,
    bold: true,
    underline: true,
  });

  assert.match(text(frame.at(-1)), /3.14%\/159k.*irrational {2}side/u);
  assert.match(text(snapshot({...source, keepUsage: true}, term, new Map()).at(-1)), /^7%/u);
  assert.equal(snapshot({...source, status: ['test']}, term, new Map()).length, 4);
  assert.throws(() => snapshot({...source, status: ['missing']}, term, new Map()), /Incomplete/u);

  assert.equal(
    text(
      snapshot({...shot, normalize: raw => (raw === 'ready' ? 'ready!' : raw)}, term, new Map())[2],
    ),
    'ready!',
  );

  await write(`ready\u001B[38;2;0;0;7m${placeholder}\u001B[0m`);
  assert.throws(() => snapshot(shot, term, new Map()), /Missing Kitty/u);
  assert.equal(snapshot(shot, term, new Map([[7, 'png']]))[0]?.[5]?.image, 'png');

  for (const [chunk, error] of [
    ['ready\r\n\r\n\r\ninvalid', /Unexpected status/u],
    ['ready\r\n\r\n\r\n(auto) x', /too wide/u],
    ['ready /Users/person', /Unexpected frame/u],
    ['\u001B[31mred\u001B[0m', /truecolor/u],
  ] as const) {
    await write(chunk);
    assert.throws(() => snapshot(source, term, new Map()), error);
  }

  await write('ready');
  assert.throws(() => snapshot({...shot, rows: 5}, term, new Map()), /Missing row/u);
  assert.throws(() => snapshot({...shot, cols: 61}, term, new Map()), /Missing cell/u);
});
