import { it, expect } from "vitest";
import { appendArchive } from "../../src/core/access/audit/blob-archive.live.ts";
import { IntegrityFailure } from "../../src/core/access/audit/index.ts";

it("reconciles a partially committed batch at its protected byte position and refuses a different prefix", async () => {
  let stored = Buffer.from("one\n");
  let writes = 0;
  const archive = appendArchive((chain, name) => {
    expect(chain).toBe("audit-90d");
    expect(name).toBe("2026-12-13.jsonl");
    return {
      createIfNotExists: () => Promise.resolve(),
      getProperties: () => Promise.resolve({ contentLength: stored.length }),
      downloadToBuffer: (start, length) =>
        Promise.resolve(stored.subarray(start, start + length)),
      appendBlock: (tail, length, options) => {
        expect(options.conditions.appendPosition).toBe(stored.length);
        expect(length).toBe(tail.length);
        stored = Buffer.concat([stored, tail]);
        writes++;
        return Promise.resolve();
      },
    };
  });
  const send = (offset: number, body: string, verify = false) =>
    archive.match(
      "audit-90d",
      "2026-12-13",
      offset,
      Buffer.from(body),
      verify,
      new AbortController().signal,
    );
  await send(0, "one\ntwo\n");
  await send(0, "one\ntwo\n");
  await send(4, "two\n", true);
  await expect(send(4, "bad\n")).rejects.toThrow(IntegrityFailure);
  await expect(send(9, "extra")).rejects.toThrow(IntegrityFailure);
  await expect(send(8, "extra", true)).rejects.toThrow(IntegrityFailure);
  expect(stored.toString()).toBe("one\ntwo\n");
  expect(writes).toBe(1);
});
