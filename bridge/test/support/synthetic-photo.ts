/** Bytes that read as a JPEG of the given size, padded to `length`. They hold no picture. */
export function photoOfSize(
  width: number,
  height: number,
  length = 64,
): Buffer {
  const frame = Buffer.from([255, 216, 255, 0xc0, 0, 11, 8, 0, 0, 0, 0, 1]);
  frame.writeUInt16BE(height, 7);
  frame.writeUInt16BE(width, 9);
  const end = Buffer.from([255, 217]);
  const padding = Buffer.alloc(length - frame.length - end.length, 1);
  return Buffer.concat([frame, padding, end]);
}
