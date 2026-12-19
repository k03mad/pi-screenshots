import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';

import type {Font, parse as parseFont} from 'opentype.js';

const {parse}: {parse: typeof parseFont} = createRequire(import.meta.url)('opentype.js');

const load = async (weight: string): Promise<Font> => {
  const data = await readFile(new URL(`../../fonts/${weight}.ttf`, import.meta.url));
  return parse(Uint8Array.from(data).buffer);
};

const fonts = {
  Retina: await load('Retina'),
  Bold: await load('Bold'),
  Medium: await load('Medium'),
};

const round = (n: number): number => Math.round(n * 100) / 100;

export default class Svg {
  private readonly paths = new Map<string, string>();
  private readonly body: string[] = [];

  public translate(x: number, draw: () => void): void {
    this.body.push(`<g transform="translate(${x} 0)">`);
    draw();
    this.body.push('</g>');
  }

  public box(
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
    radius = 0,
    stroke = 0,
  ): void {
    const paint = stroke
      ? `fill="none" stroke="#${color}" stroke-width="${stroke}"`
      : `fill="#${color}"`;

    const corners = radius ? ` rx="${radius}"` : '';

    this.body.push(
      `<rect x="${round(x)}" y="${round(y)}" width="${width}" height="${height}"${corners} ${paint}/>`,
    );
  }

  public image(x: number, y: number, width: number, height: number, png: string): void {
    this.body.push(
      `<image x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${png}"/>`,
    );
  }

  public line(d: string, color: string, width = 1.5): void {
    this.body.push(`<path d="${d}" stroke="#${color}" stroke-width="${width}" fill="none"/>`);
  }

  public text(
    x: number,
    y: number,
    text: string,
    color: string,
    size: number,
    weight: keyof typeof fonts = 'Retina',
    dim = false,
  ): void {
    const font = fonts[weight];
    const uses: string[] = [];

    for (const [index, char] of [...text].entries()) {
      if (char === ' ') {
        continue;
      }

      const glyph = font.charToGlyph(char);

      if (!glyph.index) {
        throw new Error(`Missing ${weight} glyph for ${char}`);
      }

      const id = `${weight[0]}${size * 10}-${glyph.index}`;

      if (!this.paths.has(id)) {
        const d = glyph.getPath(0, 0, size).toPathData(2);
        this.paths.set(id, `<path id="${id}" d="${d}"/>`);
      }

      uses.push(`<use x="${round(x + (index * size) / 1.625)}" xlink:href="#${id}"/>`);
    }

    if (uses.length > 0) {
      const opacity = dim ? ' opacity="0.64"' : '';

      this.body.push(
        `<g fill="#${color}" transform="translate(0 ${y})"${opacity}>${uses.join('')}</g>`,
      );
    }
  }

  public render(width: number, height: number, displayWidth: number): string {
    const displayHeight = round((height * displayWidth) / width);

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${displayWidth}" height="${displayHeight}" viewBox="0 0 ${width} ${height}">`,
      '<defs>',
      ...this.paths.values(),
      '</defs>',
      '<g stroke-linecap="round" stroke-linejoin="round">',
      ...this.body,
      '</g>',
      '</svg>',
      '',
    ].join('\n');
  }
}
