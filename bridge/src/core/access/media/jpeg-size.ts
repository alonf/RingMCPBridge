export interface ImageSize {
  readonly width: number;
  readonly height: number;
}

const MARKER = 0xff;
const START_OF_IMAGE = 0xd8;
const START_OF_SCAN = 0xda;
/** Codes in the frame range that hold tables or are reserved, not a frame. */
const NOT_A_FRAME: ReadonlySet<number> = new Set([0xc4, 0xc8, 0xcc]);
/** A segment's length and precision come before the height and the width. */
const FRAME_HEADER_BYTES = 7;

function startsFrame(code: number): boolean {
  return code >= 0xc0 && code <= 0xcf && !NOT_A_FRAME.has(code);
}

/**
 * The size that a JPEG's own frame header states. It is `undefined` when the bytes hold no such
 * header, so that a caller never takes an unread size for a small one.
 */
export function jpegSize(bytes: Uint8Array): ImageSize | undefined {
  if (bytes[0] !== MARKER || bytes[1] !== START_OF_IMAGE) return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = 2;
  while (at + 2 + FRAME_HEADER_BYTES <= bytes.length) {
    if (view.getUint8(at) !== MARKER) return undefined;
    const code = view.getUint8(at + 1);
    if (code === MARKER) {
      at += 1; // A fill byte.
      continue;
    }
    if (code === START_OF_SCAN) return undefined;
    const segment = at + 2;
    if (startsFrame(code)) {
      const height = view.getUint16(segment + 3);
      const width = view.getUint16(segment + 5);
      return width && height ? { width, height } : undefined;
    }
    const length = view.getUint16(segment);
    if (length < 2) return undefined;
    at = segment + length;
  }
  return undefined;
}
