import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { photoOfSize } from "../../../../test/support/index.ts";
import { jpegSize } from "./jpeg-size.ts";

const image = [255, 216];
const frame = (code: number, height: number, width: number) => {
  const size = [height >> 8, height & 255, width >> 8, width & 255];
  return [255, code, 0, 11, 8, ...size, 1, 0, 0, 0];
};

describe("the size a JPEG states", () => {
  it("is the one of a real encoder's file", async () => {
    const file = new URL(
      "../../managers/media/delivery-test.jpg",
      import.meta.url,
    );
    const size = jpegSize(await readFile(file));
    expect(size?.width).toBeGreaterThan(1);
    expect(size?.height).toBeGreaterThan(1);
  });

  it("is found behind other segments and fill bytes, and in a progressive file", () => {
    const metadata = [255, 0xe1, 0, 4, 0xff, 0xc0];
    const tables = [255, 0xc4, 0, 3, 9];
    expect(
      jpegSize(
        Uint8Array.from([
          ...image,
          ...metadata,
          ...tables,
          255,
          ...frame(0xc2, 1080, 1920),
        ]),
      ),
    ).toEqual({ width: 1920, height: 1080 });
  });

  it("does not depend on where the bytes lie in their buffer", () => {
    const shifted = Buffer.concat([Buffer.alloc(3), photoOfSize(640, 480)]);
    expect(jpegSize(shifted.subarray(3))).toEqual({ width: 640, height: 480 });
  });

  it.each([
    ["nothing", []],
    ["another format", [0x89, 0x50, 0x4e, 0x47]],
    ["an image cut before its frame", [...image, 255, 0xe0, 0, 200, 1, 2]],
    ["a frame without a height", [...image, ...frame(0xc0, 0, 100)]],
    ["a scan before any frame", [...image, 255, 0xda, 0, 8, 1, 1, 1, 1, 1, 1]],
    ["a broken segment", [...image, 255, 0xe0, 0, 0, 1, 1, 1, 1, 1, 1, 1]],
    ["bytes between segments", [...image, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7]],
  ])("is unknown for %s", (_what, bytes) => {
    expect(jpegSize(Uint8Array.from(bytes))).toBeUndefined();
  });
});
