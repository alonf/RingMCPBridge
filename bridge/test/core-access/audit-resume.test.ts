import { randomUUID } from "node:crypto";
import { BlobServiceClient } from "@azure/storage-blob";
import { expect, it } from "vitest";
import {
  Audit,
  AuditMonitor,
  recordAudit,
} from "../../src/core/access/audit/index.ts";
import { appendArchive } from "../../src/core/access/audit/blob-archive.live.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import { describeStoreMatrix } from "../support/index.ts";

const signal = new AbortController().signal;
const hour = 3600000;
const date = Date.UTC(2025, 0, 1);
const file = "2025-01-01.jsonl";

async function storage(url?: string) {
  if (url) {
    const dev = BlobServiceClient.fromConnectionString(
      "UseDevelopmentStorage=true",
    );
    const container = new BlobServiceClient(
      url,
      dev.credential,
    ).getContainerClient("audit-" + randomUUID());
    await container.create();
    return {
      archive: appendArchive((_, name) => container.getAppendBlobClient(name)),
      read: (name: string) =>
        container.getAppendBlobClient(name).downloadToBuffer(),
      remove: () => container.getAppendBlobClient(file).delete(),
      close: () => container.deleteIfExists(),
    };
  }
  const blobs = new Map<string, Buffer>();
  function read(name: string) {
    const data = blobs.get(name);
    if (!data) throw Object.assign(new Error("missing"), { statusCode: 404 });
    return data;
  }
  return {
    archive: appendArchive((_, name) => ({
      createIfNotExists() {
        if (!blobs.has(name)) blobs.set(name, Buffer.alloc(0));
        return Promise.resolve();
      },
      getProperties() {
        return Promise.resolve({ contentLength: read(name).length });
      },
      downloadToBuffer(start, n) {
        return Promise.resolve(read(name).subarray(start, start + n));
      },
      appendBlock(bytes, _, options) {
        const prior = read(name);
        if (prior.length !== options.conditions.appendPosition)
          throw new Error("position");
        blobs.set(name, Buffer.concat([prior, bytes]));
        return Promise.resolve();
      },
    })),
    read,
    remove: () => blobs.delete(file),
    close: () => {
      blobs.clear();
    },
  };
}

describeStoreMatrix("Audit archive resumption", (backend) => {
  it.each([
    ["control", 90, "missing"],
    ["control", 90, "short"],
    ["security", 365, "missing"],
    ["security", 365, "short"],
    ["control", 90, "unconfirmed"],
    ["security", 365, "truncated"],
  ] as const)(
    "resumes %s after %i days with a %s archive",
    async (kind, days, scenario) => {
      const prefix = scenario === "short" || scenario === "truncated";
      const clock = new FakeClock(date + days * 24 * hour + 14 * hour);
      const db = await backend.emptyDatabase();
      const blobs = await storage(
        backend.dialect === "tsql"
          ? process.env.TEST_AZURITE_BLOB_URL
          : undefined,
      );
      const audit = new Audit({ clock, archiveEnabled: true });
      const append = (at: number) =>
        db.transaction(
          (tx) =>
            recordAudit(
              tx,
              { kind, ts: date + at * hour, action: "fixture" },
              signal,
            ),
          signal,
        );
      const run = async (archive = blobs.archive) => {
        const monitor = new AuditMonitor(db, clock, archive);
        await monitor.run();
        await monitor.stop();
        return monitor.sample();
      };
      try {
        await runMigrations(db, CORE_MIGRATIONS, { clock }, signal);
        if (prefix) {
          await append(2);
          await run();
        }
        const before = prefix ? await blobs.read(file) : Buffer.alloc(0);
        await append(8);
        const retained = await append(20);
        await append(21);
        await append(25);
        if (scenario === "unconfirmed") {
          await run({
            ...blobs.archive,
            async match(...args) {
              await blobs.archive.match(...args);
              throw new Error("receipt lost before purge");
            },
          });
          expect((await blobs.read(file)).length).toBeGreaterThan(0);
        }
        await db.transaction(
          (tx) =>
            audit.purgeEventsBefore(tx, clock.now() - 30 * 24 * hour, signal),
          signal,
        );
        if (scenario === "truncated") {
          await blobs.remove();
          expect(await run()).toMatchObject({
            audit_mismatch: 1,
            audit_copy_gap: 1,
          });
          return;
        }
        // Lose the receipt immediately after writing the first surviving batch.
        let lost = false;
        await run({
          ...blobs.archive,
          async match(...args) {
            await blobs.archive.match(...args);
            lost = true;
            throw new Error("lost receipt");
          },
        });
        expect(lost).toBe(true);
        expect(await run()).toEqual({
          audit_copy_gap: 1,
          audit_lag_ms: 0,
          audit_mismatch: 0,
        });
        const data = await blobs.read(file);
        expect(data.subarray(0, before.length)).toEqual(before);
        const sequences = (bytes: Buffer) =>
          bytes
            .toString()
            .trim()
            .split("\n")
            .map((line) => (JSON.parse(line) as { seq: number }).seq);
        expect(sequences(data.subarray(before.length))).toEqual([
          ...(scenario === "unconfirmed" ? [retained - 1] : []),
          retained,
          retained + 1,
        ]);
        expect(sequences(await blobs.read("2025-01-02.jsonl"))).toEqual([
          retained + 2,
        ]);
        await db.run(
          { sql: "UPDATE audit_chain SET copy_gap_seq=NULL", params: {} },
          signal,
        );
        expect(await run()).toEqual({ audit_mismatch: 0, audit_lag_ms: 0 });
        await blobs.remove();
        expect((await run()).audit_mismatch).toBe(1);
      } finally {
        await blobs.close();
        await db.close();
      }
    },
  );
});
