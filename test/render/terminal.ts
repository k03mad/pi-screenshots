import assert from 'node:assert/strict';
import {test} from 'node:test';

import render from '../../app/render/terminal.ts';
import {background, type Cell} from '../../app/terminal/snapshot.ts';

test('renders borders, arrows, styled text, image cells and tab chrome without changing the source frame', () => {
  const base: Cell = {
    text: ' ',
    fg: 'ffffff',
    bg: background,
    bold: false,
    dim: false,
    underline: false,
  };

  const cells = [...'─━│┌┐└┘┼▸▾↻abc'].map(text => ({...base, text}));

  cells.push(
    {...base, image: 'data'},
    {...base, bg: '111111', text: 'B', underline: true, bold: true, dim: true},
    base,
  );

  const input = structuredClone(cells);
  const svg = render('pi-test', [cells], 'pi-tab');
  assert.deepEqual(input, cells);
  assert.match(svg, /data:image\/png;base64,data/u);
  assert.match(svg, /width="600"/u);
  assert.match(svg, /fill="#111111"/u);
  assert.match(svg, /height="3.1"/u);
  assert.match(svg, /opacity="0.64"/u);
  const pair = render('pi-test', [cells], undefined, [[], []]);
  assert.match(pair, /width="850"/u);
  assert.match(pair, /viewBox="0 0 520 136"/u);
  assert.match(render('pi-test', []), /viewBox="0 0 44 78"/u);
});
