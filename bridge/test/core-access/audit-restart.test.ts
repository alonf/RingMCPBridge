// The event audit after the owner went back to the released core and upgraded again (006, R01).
import { afterEach, expect, it } from "vitest";
import {
  Audit,
  AuditMonitor,
  recordAudit,
} from "../../src/core/access/audit/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
  type QueryLayer,
} from "../../src/utilities/query-layer/index.ts";
import {
  describeStoreMatrix,
  releasedPurge,
  releasedRecord,
} from "../support/index.ts";

const signal = new AbortController().signal;
const DAY = 86_400_000;
const RETENTION_DAYS = 30;

describeStoreMatrix("Event audit after going back", (backend) => {
  const monitors: AuditMonitor[] = [];
  afterEach(async () => {
    for (const monitor of monitors.splice(0)) await monitor.stop();
  });

  async function start() {
    const clock = new FakeClock(400 * DAY);
    const db = await backend.emptyDatabase();
    await runMigrations(db, CORE_MIGRATIONS, { clock }, signal);
    return bridge(db, clock);
  }

  function bridge(db: QueryLayer, clock: FakeClock) {
    const cutoff = () => clock.now() - RETENTION_DAYS * DAY;
    return {
      db,
      clock,
      async newerRecords(count: number) {
        for (let i = 0; i < count; i++)
          await db.transaction(
            (tx) =>
              recordAudit(
                tx,
                {
                  kind: "event_ingested",
                  ts: clock.now(),
                  reference: `newer-${String(clock.now())}-${String(i)}`,
                  location: "home",
                  eventSeq: i,
                },
                signal,
              ),
            signal,
          );
      },
      async releasedRecords(count: number) {
        for (let i = 0; i < count; i++)
          await db.transaction(
            (tx) => releasedRecord(tx, clock.now(), signal),
            signal,
          );
      },
      releasedPurge: () => releasedPurge(db, cutoff(), signal),
      newerPurge: () =>
        db.transaction(
          (tx) => new Audit({ clock }).purgeEventsBefore(tx, cutoff(), signal),
          signal,
        ),
      /** One round of a newly started core's monitor. */
      async check() {
        const monitor = new AuditMonitor(db, clock);
        monitors.push(monitor);
        await monitor.run();
        return monitor.sample();
      },
    };
  }

  it.fails(
    "reports no damage after the released core added events",
    async () => {
      const test = await start();
      await test.newerRecords(3);
      await test.releasedRecords(2);
      await test.newerRecords(2);
      expect((await test.check()).audit_mismatch).toBe(0);
    },
  );

  it.fails(
    "reports no damage after the released core deleted expired entries",
    async () => {
      const test = await start();
      await test.newerRecords(3);
      await test.clock.advance(20 * DAY);
      await test.newerRecords(2);
      await test.clock.advance(11 * DAY);
      await test.releasedPurge();
      expect((await test.check()).audit_mismatch).toBe(0);
    },
  );

  it.fails("still deletes expired entries after going back", async () => {
    const test = await start();
    await test.newerRecords(3);
    await test.releasedRecords(2);
    await test.clock.advance(31 * DAY);
    await expect(test.newerPurge()).resolves.toBeUndefined();
  });
});
