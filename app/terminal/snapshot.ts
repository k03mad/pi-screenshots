import type {IBufferCell, Terminal} from '@xterm/headless';

import type {Shot} from '../scenes.ts';

import {placeholder} from './kitty.ts';

export const cellWidth = 12;
export const rowHeight = 29;
export const background = '21252b';
const model = 'pi-3.14159 • irrational';

export interface Cell {
  text: string;
  image?: string;
  fg: string;
  bg: string;
  bold: boolean;
  dim: boolean;
  underline: boolean;
}

export type Frame = Cell[][];

const hex = (rgb: number): string => rgb.toString(16).padStart(6, '0');

const read = (cell: IBufferCell, text: string): Cell => {
  if (cell.isFgPalette() || cell.isBgPalette() || cell.getWidth() !== 1) {
    throw new Error(`Expected single-width truecolor cells, got ${cell.getChars()}`);
  }

  const fg = cell.isFgRGB() ? hex(cell.getFgColor()) : 'dee0e1';
  const bg = cell.isBgRGB() ? hex(cell.getBgColor()) : background;

  return {
    text,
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

  const usage = shot.keepUsage ? left : left.replace(/(?:[\d.]+%|\?)\/\d+k/u, '3.14%/159k');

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

export const snapshot = (shot: Shot, term: Terminal, images: Map<number, string>): Frame => {
  const {active} = term.buffer;
  const frame: Frame = [];
  const lines: string[] = [];

  for (let row = 0; row < shot.rows; row++) {
    const line = active.getLine(active.viewportY + row);

    if (!line) {
      throw new Error(`Missing row ${row}`);
    }

    const raw = line.translateToString(true).replaceAll(placeholder, ' ').trimEnd();
    const text = shot.normalize?.(raw, lines) ?? raw;

    lines.push(text);
    const cells: Cell[] = [];

    for (let column = 0; column < shot.cols; column++) {
      const cell = line.getCell(column);

      if (!cell) {
        throw new Error(`Missing cell ${column}, ${row}`);
      }

      const value = read(cell, text[column] ?? ' ');

      if (cell.getChars() === placeholder) {
        const image = images.get(cell.getFgColor());

        if (!image) {
          throw new Error(`Missing Kitty image at ${column}, ${row}`);
        }

        value.image = image;
      }

      cells.push(value);
    }

    frame.push(cells);
  }

  const text = lines.join('\n');

  if (!text.includes(shot.marker) || /\/Users\/|pi-demo\.|Failed to load|Error:/u.test(text)) {
    throw new Error(`Unexpected frame for ${shot.repo}:\n${text}`);
  }

  if (shot.hideFooter) {
    return frame.slice(0, -1);
  }

  if (shot.status) {
    const status = lines.slice(-2).join(' ');

    if (!shot.status.every(value => status.includes(value))) {
      throw new Error(`Incomplete model status: ${status}`);
    }
  } else {
    frame[frame.length - 1] = footer(shot, lines.at(-1) ?? '');
  }

  // keep one blank row above the overlay
  return shot.trimTop ? frame.slice(Math.max(0, lines.findIndex(Boolean) - 1)) : frame;
};
