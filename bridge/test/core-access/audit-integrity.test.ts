import { it, expect } from "vitest";
import {
  AuditMonitor,
  readActivity,
  recordAudit,
  verifyChain,
  IntegrityFailure,
  type AuditArchive,
} from "../../src/core/access/audit/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import { describeStoreMatrix } from "../support/index.ts";

const signal = new AbortController().signal;
const day = 86400000;
describeStoreMatrix("Audit integrity and retention", (backend) => {
  async function start() {
    const clock = new FakeClock(400 * day);
    const db = await backend.emptyDatabase();
    await runMigrations(db, CORE_MIGRATIONS, { clock }, signal);
    return { db, clock };
  }
  it("keeps class-specific anchors, detects a missing tail and verifies local entries without a secondary copy", async () => {
    const { db, clock } = await start();
    try {
      await db.transaction(async (tx) => {
        for (const age of [366, 100, 35, 0]) {
          for (const kind of ["control", "security", "event_ingested"] as const)
            await recordAudit(
              tx,
              { kind, ts: clock.now() - age * day, action: "fixture" },
              signal,
            );
        }
        for (const [chain, days] of [
          ["audit-1y", 365],
          ["audit-90d", 90],
          ["events-30d", 30],
        ] as const) {
          await verifyChain(tx, chain, signal, clock.now() - day * days);
          await verifyChain(tx, chain, signal);
        }
      }, signal);
      const counts = await db.all(
        {
          sql: "SELECT chain,COUNT(*) AS n FROM audit_entry GROUP BY chain ORDER BY chain",
          params: {},
        },
        signal,
      );
      expect(counts.map((r) => r.n)).toEqual([3, 2, 1]);
      const local = new AuditMonitor(db, clock);
      await local.run();
      expect(local.sample()).toEqual({ audit_mismatch: 0, audit_lag_ms: 0 });
      expect(
        await db.all(
          {
            sql: "SELECT chain FROM audit_chain WHERE copied_seq IS NOT NULL",
            params: {},
          },
          signal,
        ),
      ).toEqual([]);
      await db.run(
        {
          sql: "DELETE FROM audit_entry WHERE chain='audit-90d' AND seq=4",
          params: {},
        },
        signal,
      );
      await clock.advance(day);
      await local.run();
      expect(local.sample().audit_mismatch).toBe(1);
      await db.run(
        {
          sql: "UPDATE audit_entry SET action='changed' WHERE chain='audit-1y' AND seq=3",
          params: {},
        },
        signal,
      );
      await expect(verifyChain(db, "audit-1y", signal)).rejects.toThrow(
        IntegrityFailure,
      );
    } finally {
      await db.close();
    }
  });
  it("resumes after an interrupted copy, excludes event entries and compares protected bytes daily", async () => {
    const { db, clock } = await start();
    try {
      const contents = new Map<string, Buffer>();
      let interrupt = true;
      const archive: AuditArchive = {
        match(chain, date, offset, bytes, verify) {
          const key = chain + "/" + date;
          const prior = contents.get(key) ?? Buffer.alloc(0);
          if (prior.length > offset) {
            if (!prior.subarray(offset, offset + bytes.length).equals(bytes))
              throw new IntegrityFailure(chain);
            return Promise.resolve();
          }
          expect(verify).toBe(false);
          expect(prior.length).toBe(offset);
          contents.set(key, Buffer.concat([prior, bytes]));
          if (interrupt) {
            interrupt = false;
            return Promise.reject(new Error("lost acknowledgement"));
          }
          return Promise.resolve();
        },
      };
      await db.transaction(async (tx) => {
        for (const kind of [
          "notice",
          "media",
          "confirmation",
          "configuration",
          "event_ingested",
        ] as const)
          await recordAudit(
            tx,
            { kind, ts: clock.now(), client: "agent", result: "accepted" },
            signal,
          );
      }, signal);
      const activity = await readActivity(
        db,
        { client: "agent", category: "audit-90d", outcome: "accepted" },
        signal,
      );
      expect(activity.rows.map((row) => row.id)).toEqual(["3", "2", "1"]);
      expect(
        (
          await readActivity(
            db,
            { category: "audit-1y", before: { at: clock.now(), id: "1" } },
            signal,
          )
        ).rows,
      ).toEqual([]);
      const monitor = new AuditMonitor(db, clock, archive);
      await monitor.run();
      await clock.advance(3600001);
      expect(monitor.sample().audit_lag_ms).toBeGreaterThan(3600000);
      const resumed = new AuditMonitor(db, clock, archive);
      await resumed.run();
      expect(resumed.sample()).toEqual({ audit_mismatch: 0, audit_lag_ms: 0 });
      expect(contents.size).toBe(2);
      expect(
        [...contents.values()].map(
          (b) => b.toString().trim().split("\n").length,
        ),
      ).toEqual([3, 1]);
      for (const bytes of contents.values()) bytes.fill(0);
      await clock.advance(day);
      await resumed.run();
      expect(resumed.sample().audit_mismatch).toBe(1);
    } finally {
      await db.close();
    }
  });
});
