import {Buffer} from 'node:buffer';
import {crc32, deflateSync, inflateSync} from 'node:zlib';

// the two combining marks select row 0 and column 0 of a virtual placement
export const placeholder = '\u{10EEEE}\u0305\u0305';

const chunk = (type: string, data: Buffer): Buffer => {
  const result = Buffer.alloc(12 + data.length);
  result.writeUInt32BE(data.length);
  result.write(type, 4);
  data.copy(result, 8);
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4);
  return result;
};

const png = (width: number, height: number, payload: string): string => {
  const stride = width * 4;
  const size = stride * height;

  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    size > 1_048_576
  ) {
    throw new Error(`Invalid Kitty cell size: ${width}x${height}`);
  }

  // oxlint-disable-next-line node/no-sync -- only single-cell images are decoded
  const pixels = inflateSync(Buffer.from(payload, 'base64'), {maxOutputLength: size});

  if (pixels.length !== size) {
    throw new Error(`Expected ${size} RGBA bytes, got ${pixels.length}`);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;

  // PNG needs a filter byte before each row, even without filtering
  const rows = Buffer.alloc(size + height);

  for (let y = 0; y < height; y++) {
    pixels.copy(rows, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    // oxlint-disable-next-line node/no-sync -- only single-cell images are encoded
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]).toString('base64');
};

export const images = (output: string): Map<number, string> => {
  const result = new Map<number, string>();

  // parse complete APCs from the joined PTY stream: a write can split anywhere
  // oxlint-disable-next-line no-control-regex
  for (const match of output.matchAll(/\u001B_G([^;\u001B]+)(?:;([^\u001B]*))?\u001B\\/gu)) {
    const [, controls = '', payload] = match;
    const params = new URLSearchParams(controls.replaceAll(',', '&'));
    const id = Number(params.get('i'));

    if (params.get('a') === 'd') {
      if (params.get('d') === 'A') {
        result.clear();
      } else if (params.get('d') === 'I') {
        result.delete(id);
      }

      continue;
    }

    if (
      payload &&
      id &&
      params.get('a') === 'T' &&
      params.get('U') === '1' &&
      params.get('c') === '1' &&
      params.get('r') === '1' &&
      params.get('f') === '32' &&
      params.get('o') === 'z' &&
      params.get('m') !== '1'
    ) {
      result.set(id, png(Number(params.get('s')), Number(params.get('v')), payload));
    }
  }

  return result;
};
