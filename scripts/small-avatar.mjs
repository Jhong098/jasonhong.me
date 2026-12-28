// Makes models/avatar-small.glb for phones: the same avatar with its picture at 1024 x 1024
// instead of 2048. A quarter of the graphics memory. Run again after changing avatar.glb.
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const SIZE = 1024;
const folder = new URL('../src/landing/models/', import.meta.url);
const source = readFileSync(new URL('avatar.glb', folder));
const jsonLength = source.readUInt32LE(12);
const json = JSON.parse(source.subarray(20, 20 + jsonLength));
const binary = source.subarray(20 + jsonLength + 8);
const pad = (buffer, fill) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)]);

const pictures = new Set(json.images.map(({ bufferView }) => bufferView));
const parts = [];
let offset = 0;
for (const [index, view] of json.bufferViews.entries()) {
  // Views without data of their own belong to Draco and stay as they are
  let data = binary.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
  if (pictures.has(index)) data = await sharp(data).resize(SIZE, SIZE).webp({ quality: 88 }).toBuffer();
  view.byteOffset = offset;
  view.byteLength = data.length;
  const padded = pad(data, 0);
  parts.push(padded);
  offset += padded.length;
}
json.buffers[0].byteLength = offset;

const text = pad(Buffer.from(JSON.stringify(json)), 0x20);
const header = (length, type) => {
  const bytes = Buffer.alloc(8);
  bytes.writeUInt32LE(length, 0);
  bytes.writeUInt32LE(type, 4);
  return bytes;
};
const start = Buffer.from(source.subarray(0, 12));
start.writeUInt32LE(12 + 8 + text.length + 8 + offset, 8);
const JSON_CHUNK = 0x4e4f534a;
const BINARY_CHUNK = 0x004e4942;
writeFileSync(
  new URL('avatar-small.glb', folder),
  Buffer.concat([start, header(text.length, JSON_CHUNK), text, header(offset, BINARY_CHUNK), ...parts])
);
