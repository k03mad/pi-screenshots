import {background, cellWidth, rowHeight, type Cell, type Frame} from '../terminal/snapshot.ts';

import Svg from './svg.ts';

const titleHeight = 48;

const chrome = (
  svg: Svg,
  width: number,
  height: number,
  repo: string,
  activeTab?: string,
  label?: 'Before' | 'After',
): void => {
  svg.box(0, 0, width, height, '1b1f25', 16);
  svg.box(0, titleHeight, width, height - titleHeight, background, 16);
  svg.box(0, titleHeight, width, 16, background);
  svg.box(0, 47, width, 1, '353a42');
  svg.line('M24 18l6 6-6 6M32 30h7', '86919d', 2);

  for (const offset of [-6, 0, 6]) {
    svg.box(width - 34 + offset, 23, 2.6, 2.6, '838995', 1.3);
  }

  if (activeTab) {
    svg.text(124, 31, '\uF0F3', 'edba59', 18);
    svg.text(152, 30, `π - ${repo}`, 'c0c6d0', 15.3, 'Medium');
    svg.box(width / 2, 9, 1, 30, '373e48');
    svg.box(width / 2 + 25, 46, width / 2 - 106, 2, '6185cc');
  }

  const center = activeTab ? width * 0.75 - 23 : width / 2;
  const title = label ?? `π - ${activeTab ?? repo}`;
  const size = label ? 26 : 15.3;
  const x = center - (title.length * size) / 3.25;
  svg.text(x, label ? 33 : 30, title, label ? 'd4dae3' : 'c0c6d0', size, 'Medium');
  svg.box(0.65, 0.65, width - 1.3, height - 1.3, '3b3f45', 16, 1.3);
};

const draw = (svg: Svg, start: number, y: number, run: Cell): void => {
  let x = start;
  const {text, fg, bg, underline, bold, dim} = run;
  const width = text.length * cellWidth;

  if (bg !== background) {
    svg.box(x, y, width, rowHeight, bg);
  }

  if (run.image) {
    svg.image(x, y, cellWidth, rowHeight, run.image);
    return;
  }

  if (underline) {
    svg.box(x, y + 24, width, 1, fg);
  }

  for (const [part] of text.matchAll(/─+|━+|[^─━│┌┐└┘├┤┬┴┼╭╮╯╰▸▾↻]+|./gu)) {
    if (part.startsWith('─') || part.startsWith('━')) {
      const thickness = part.startsWith('━') ? 3.1 : 1.55;
      svg.box(x, y + 15 - thickness / 2, part.length * cellWidth, thickness, fg);
    } else if (part === '↻') {
      svg.line(`M${x + 10} ${y + 17}a4.5 4.5 0 1 1 0-4h-3.5m3.5 0v-3.5`, fg);
    } else if (part === '▸' || part === '▾') {
      svg.text(x, y + 19, part === '▸' ? '▶' : '▼', fg, 15);
    } else if ('│┌┐└┘├┤┬┴┼╭╮╯╰'.includes(part)) {
      const center = `M${x + 6} ${y + 15}`;
      const up = '│└┘├┤┴┼╰╯'.includes(part) ? `${center}v-15` : '';
      const down = '│┌┐├┤┬┼╭╮'.includes(part) ? `${center}v14` : '';
      const left = '┐┘┤┬┴┼╮╯'.includes(part) ? `${center}h-6` : '';
      const right = '┌└├┬┴┼╭╰'.includes(part) ? `${center}h6` : '';
      svg.line(up + down + left + right, fg);
    } else if (part.trim()) {
      svg.text(x, y + 21.5, part, fg, 19.5, bold ? 'Bold' : 'Retina', dim);
    }

    x += part.length * cellWidth;
  }
};

const runs = (cells: Cell[]): Cell[] => {
  const result: Cell[] = [];

  for (const cell of cells) {
    const last = result.at(-1);

    if (
      last &&
      !last.image &&
      !cell.image &&
      last.fg === cell.fg &&
      last.bg === cell.bg &&
      last.bold === cell.bold &&
      last.dim === cell.dim &&
      last.underline === cell.underline
    ) {
      last.text += cell.text;
    } else {
      result.push({...cell});
    }
  }

  return result;
};

const drawFrame = (svg: Svg, frame: Frame): void => {
  for (const [index, cells] of frame.entries()) {
    let x = 22;

    for (const run of runs(cells)) {
      draw(svg, x, titleHeight + 15 + rowHeight * index, run);
      x += run.text.length * cellWidth;
    }
  }
};

export default (repo: string, frame: Frame, activeTab?: string, before?: Frame): string => {
  const svg = new Svg();
  const width = (frame[0]?.length ?? 0) * cellWidth + 44;
  const rows = Math.max(frame.length, before?.length ?? 0);
  const height = rows * rowHeight + titleHeight + 30;

  if (!before) {
    chrome(svg, width, height, repo, activeTab);
    drawFrame(svg, frame);
    return svg.render(width, height, 500);
  }

  const offset = width + 24;

  svg.translate(0, () => {
    chrome(svg, width, height, repo, undefined, 'Before');
    drawFrame(svg, before);
  });

  svg.translate(offset, () => {
    chrome(svg, width, height, repo, undefined, 'After');
    drawFrame(svg, frame);
  });

  return svg.render(offset + width, height, 800);
};
