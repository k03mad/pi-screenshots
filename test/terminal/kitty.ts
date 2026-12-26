import assert from 'node:assert/strict';
import {test} from 'node:test';
import {promisify} from 'node:util';
import {deflate, inflate} from 'node:zlib';

import {images} from '../../app/terminal/kitty.ts';

const apc = (text: string): string => `\u001B_G${text}\u001B\\`;

test('decodes a complete single-cell RGBA transmission, keeps filtered rows and honors delete controls', async () => {
  const pixels = Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]);
  const compressed = await promisify(deflate)(pixels);
  const payload = compressed.toString('base64');
  const packet = `a=T,U=1,c=1,r=1,f=32,o=z,i=7,s=1,v=2;${payload}`;
  const source = apc(packet);
  const png = Buffer.from(images(source).get(7) ?? '', 'base64');
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.equal(png.readUInt32BE(20), 2);

  assert.deepEqual(
    await promisify(inflate)(png.subarray(41, 41 + png.readUInt32BE(33))),
    Buffer.from([0, 1, 2, 3, 4, 0, 5, 6, 7, 8]),
  );

  for (const command of ['a=d,d=A', 'a=d,d=I,i=7']) {
    assert.equal(images(source + apc(command)).size, 0);
  }

  assert.equal(images(apc(`m=1,${packet}`)).size, 0);
  assert.throws(() => images(apc(packet.replace('s=1', 's=0'))), /Invalid Kitty/u);
  assert.throws(() => images(apc(packet.replace('v=2', 'v=3'))), /Expected 12/u);
});
