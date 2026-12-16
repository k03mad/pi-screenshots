import type {IBufferCell, Terminal} from '@xterm/headless';

import type {Shot} from './scenes.ts';

export const background = '21252b';
const model = 'pi-3.14159 • irrational';

export interface Cell {
  text: string;
  fg: string;
  bg: string;
  bold: boolean;
  dim: boolean;
  underline: boolean;
}

export type Frame = Cell[][];

const hex = (rgb: number): string => rgb.toString(16).padStart(6, '0');

const read = (cell: IBufferCell): Cell => {
  if (cell.isFgPalette() || cell.isBgPalette() || cell.getWidth() !== 1) {
    throw new Error(`Expected single-width truecolor cells, got ${cell.getChars()}`);
  }

  const fg = cell.isFgRGB() ? hex(cell.getFgColor()) : 'dee0e1';
  const bg = cell.isBgRGB() ? hex(cell.getBgColor()) : background;

  return {
    text: cell.getChars() || ' ',
    fg: cell.isInverse() ? bg : fg,
    bg: cell.isInverse() ? fg : bg,
    bold: Boolean(cell.isBold()),
    dim: Boolean(cell.isDim()),
    underline: Boolean(cell.isUnderline()),
  };
};

const footer = (shot: Shot, line: string): Cell[] => {
  const end = line.indexOf('(auto)');

  if (end === -1) {
    throw new Error(`Unexpected status: ${line}`);
  }

  const left = line.slice(0, end + 6);

  const usage =
    shot.repo === 'pi-cmd-context' ? left : left.replace(/(?:[\d.]+%|\?)\/\d+k/u, '3.14%/159k');

  const text = usage.padEnd(shot.cols - model.length) + model;

  if (text.length > shot.cols) {
    throw new Error(`Status too wide: ${text}`);
  }

  return Array.from(text, char => ({
    text: char,
    fg: '7e888e',
    bg: background,
    bold: false,
    dim: false,
    underline: false,
  }));
};

export const snapshot = (shot: Shot, term: Terminal): Frame => {
  const {active} = term.buffer;
  const frame: Frame = [];
  const lines: string[] = [];

  for (let row = 0; row < shot.rows; row++) {
    const line = active.getLine(active.viewportY + row);

    if (!line) {
      throw new Error(`Missing row ${row}`);
    }

    let text = line.translateToString(true).trimEnd();

    if (shot.repo === 'pi-config-backup') {
      text = text.replace(/pi-backup-\d{8}T\d{6}/u, 'pi-backup-20260101T120000');
    } else if (shot.name === 'cleanup') {
      text = text.replace(/256\.\d+ KB/u, '256.54 KB');
    } else if (shot.repo === 'pi-session-temp') {
      const suffix = lines.at(-2)?.includes('Session 1')
        ? '5e7f-7692-b99c-07afe21c1fed'
        : '81c2-7f10-a6dd-dc91be820449';

      text = text.replace(/(?<=temp\/)[\da-f-]{36}/u, `019b76da-${suffix}`);
    }

    lines.push(text);
    const cells: Cell[] = [];

    for (let column = 0; column < shot.cols; column++) {
      const cell = line.getCell(column);

      if (!cell) {
        throw new Error(`Missing cell ${column}, ${row}`);
      }

      cells.push({...read(cell), text: text[column] ?? ' '});
    }

    frame.push(cells);
  }

  const text = lines.join('\n');

  if (!text.includes(shot.marker) || /\/Users\/|pi-demo\.|Failed to load|Error:/u.test(text)) {
    throw new Error(`Unexpected frame for ${shot.repo}:\n${text}`);
  }

  if (shot.repo === 'pi-session-name') {
    return frame.slice(0, -1);
  }

  if (shot.model) {
    const status = lines.slice(-2).join(' ');

    if (!['gpt-6.3-astra', 'medium', 'fast'].every(value => status.includes(value))) {
      throw new Error(`Incomplete model status: ${status}`);
    }
  } else {
    frame[frame.length - 1] = footer(shot, lines.at(-1) ?? '');
  }

  // Keep one blank row above the centered context overlay.
  return shot.repo === 'pi-cmd-context'
    ? frame.slice(Math.max(0, lines.findIndex(Boolean) - 1))
    : frame;
};
