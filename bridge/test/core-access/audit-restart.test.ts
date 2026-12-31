// The event audit after the owner went back to the released core and upgraded again (006, R01).
import { afterEach, expect, it } from "vitest";
import {
  Audit,
  AuditMonitor,
  recordAudit,
  restartEventChain,
  type AuditArchive,
} from "../../src/core/access/audit/index.ts";
import { Logger } from "../../src/utilities/logging/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
  type QueryLayer,
  type SqlSession,
} from "../../src/utilities/query-layer/index.ts";
import {
  describeStoreMatrix,
  releasedPurge,
  releasedRecord,
} from "../support/index.ts";

const signal = new AbortController().signal;
const DAY = 86_400_000;
const RETENTION_DAYS = 30;
const OFFLINE: AuditArchive = {
  match: () => Promise.reject(new Error("archive offline")),
};

/** The store of a core that stops after its work and before the commit. */
function stoppedBeforeCommit(db: QueryLayer): QueryLayer {
  return {
    dialect: db.dialect,
    get: db.get.bind(db),
    all: db.all.bind(db),
    run: db.run.bind(db),
    transaction: (work: (tx: SqlSession) => Promise<unknown>) =>
      db.transaction(async (tx) => {
        await work(tx);
        throw new Error("stopped");
      }, signal),
  } as unknown as QueryLayer;
}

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
      /** What a newer core does before the first event of a lease term. */
      upgrade: (store = db) => restartEventChain(store, clock, signal),
      sections: () =>
        db.all(
          {
            sql: "SELECT base_seq,head_seq,last_seq,state FROM audit_section ORDER BY last_seq",
            params: {},
          },
          signal,
        ),
      notes: async () =>
        (
          await db.all(
            {
              sql: "SELECT action,result,event_id FROM audit_entry WHERE chain='audit-1y' ORDER BY seq",
              params: {},
            },
            signal,
          )
        ).map((row) =>
          [row.action, row.result, row.event_id].filter(Boolean).join(" "),
        ),
      left: async () =>
        (
          await db.all(
            {
              sql: "SELECT seq FROM audit_entry WHERE chain='events-30d' ORDER BY seq",
              params: {},
            },
            signal,
          )
        ).map((row) => row.seq),
      change: (sql: string) => db.run({ sql, params: {} }, signal),
      /** One round of a newly started core's monitor. */
      async check(archive?: AuditArchive, retentionDays = RETENTION_DAYS) {
        const monitor = new AuditMonitor(db, clock, archive, retentionDays);
        monitors.push(monitor);
        await monitor.run();
        return monitor.sample();
      },
    };
  }

  it("reports no damage after the released core added events", async () => {
    const test = await start();
    await test.newerRecords(3);
    await test.releasedRecords(2);
    expect(await test.upgrade()).toBe(true);
    await test.newerRecords(2);
    expect((await test.check()).audit_mismatch).toBe(0);
    expect(await test.sections()).toEqual([
      { base_seq: 0, head_seq: 3, last_seq: 5, state: "checked" },
    ]);
    expect(await test.notes()).toEqual([
      "event_audit_restarted 1-5",
      "event_audit_checked checked 5 of 1-5",
    ]);
  });

  it("reports no damage after the released core deleted expired entries", async () => {
    const test = await start();
    await test.newerRecords(3);
    await test.clock.advance(20 * DAY);
    await test.newerRecords(2);
    await test.clock.advance(11 * DAY);
    await test.releasedPurge();
    expect(await test.upgrade()).toBe(true);
    expect((await test.check()).audit_mismatch).toBe(0);
    expect(await test.notes()).toContain(
      "event_audit_checked checked 2 of 1-5",
    );
  });

  it("still deletes expired entries after going back", async () => {
    const test = await start();
    await test.newerRecords(3);
    await test.releasedRecords(2);
    await test.upgrade();
    await test.newerRecords(1);
    await test.clock.advance(31 * DAY);
    await test.newerRecords(1);
    await test.newerPurge();
    expect(await test.left()).toEqual([1, 2, 3, 4, 5, 7]);
    await test.check();
    await test.newerPurge();
    expect(await test.left()).toEqual([7]);
    expect((await test.check()).audit_mismatch).toBe(0);
  });

  it("finds no sign in a chain that only the newer core used, also after its own deletion", async () => {
    const test = await start();
    expect(await test.upgrade()).toBe(false);
    await test.newerRecords(2);
    expect(await test.upgrade()).toBe(false);
    await test.clock.advance(31 * DAY);
    await test.newerPurge();
    expect(await test.upgrade()).toBe(false);
    await test.newerRecords(1);
    expect(await test.upgrade()).toBe(false);
    expect(await test.sections()).toEqual([]);
  });

  it("restarts once, also when the core starts again before the next event", async () => {
    const test = await start();
    await test.newerRecords(1);
    await test.releasedRecords(1);
    expect(await test.upgrade()).toBe(true);
    expect(await test.upgrade()).toBe(false);
    expect(await test.sections()).toHaveLength(1);
  });

  it("leaves nothing half done when the core stops during the restart or the check", async () => {
    const test = await start();
    await test.newerRecords(2);
    await test.releasedRecords(1);
    const stopping = stoppedBeforeCommit(test.db);
    await expect(test.upgrade(stopping)).rejects.toThrow("stopped");
    expect(await test.sections()).toEqual([]);
    expect(await test.notes()).toEqual([]);

    await test.upgrade();
    const monitor = new AuditMonitor(stopping, test.clock);
    await monitor.run();
    await monitor.stop();
    expect(await test.sections()).toMatchObject([{ state: "unchecked" }]);

    await test.check();
    await test.check();
    expect(await test.notes()).toEqual([
      "event_audit_restarted 1-3",
      "event_audit_checked checked 3 of 1-3",
    ]);
  });

  it("keeps a section for each time back, also before the first one is checked", async () => {
    const test = await start();
    await test.newerRecords(2);
    await test.releasedRecords(1);
    await test.upgrade();
    await test.newerRecords(2);
    await test.releasedRecords(2);
    await test.clock.advance(31 * DAY);
    await test.releasedPurge();
    await test.releasedRecords(1);
    await test.upgrade();
    expect((await test.check()).audit_mismatch).toBe(0);
    expect(await test.sections()).toEqual([
      { base_seq: 0, head_seq: 2, last_seq: 3, state: "checked" },
      { base_seq: 3, head_seq: 5, last_seq: 8, state: "checked" },
    ]);
  });

  it("accepts a time back right after a restart, without any protected entry", async () => {
    const test = await start();
    await test.newerRecords(1);
    await test.releasedRecords(1);
    await test.upgrade();
    await test.releasedRecords(2);
    await test.upgrade();
    expect((await test.check()).audit_mismatch).toBe(0);
    expect(await test.sections()).toMatchObject([{}, { head_seq: null }]);
  });

  it("ignores the entries from before the first upgrade", async () => {
    const test = await start();
    await test.releasedRecords(3);
    expect(await test.upgrade()).toBe(false);
    await test.newerRecords(2);
    await test.releasedRecords(1);
    await test.upgrade();
    expect((await test.check()).audit_mismatch).toBe(0);
    expect(await test.sections()).toMatchObject([
      { base_seq: 3, head_seq: 5, last_seq: 6 },
    ]);
  });

  it("uses the configured retention time for deleted entries", async () => {
    const test = await start();
    await test.newerRecords(2);
    await test.clock.advance(9 * DAY);
    await releasedPurge(test.db, test.clock.now() - 7 * DAY, signal);
    await test.releasedRecords(1);
    await test.upgrade();
    expect((await test.check(undefined, 7)).audit_mismatch).toBe(0);
  });

  it.each([
    ["a changed", "UPDATE audit_entry SET location_id='x' WHERE seq=2"],
    [
      "an emptied",
      "UPDATE audit_entry SET prev_hash=NULL,entry_hash=NULL,archive_day=NULL,archive_byte=NULL WHERE seq=2",
    ],
    ["a removed middle", "DELETE FROM audit_entry WHERE seq=2"],
    ["a removed last protected", "DELETE FROM audit_entry WHERE seq=3"],
    ["every protected and removed", "DELETE FROM audit_entry WHERE seq<=3"],
    ["every removed", "DELETE FROM audit_entry"],
    ["a removed last", "DELETE FROM audit_entry WHERE seq=5"],
    ["a filled-in older", "UPDATE audit_entry SET sub='x' WHERE seq=4"],
    ["a wrong kind of older", "UPDATE audit_entry SET kind='x' WHERE seq=5"],
  ])("still reports %s entry", async (_name, sql) => {
    const test = await start();
    await test.newerRecords(3);
    await test.releasedRecords(2);
    await test.change(sql);
    expect(await test.upgrade()).toBe(true);
    await test.newerRecords(1);
    // An unreachable archive and a restart of the core must not hide it.
    expect((await test.check(OFFLINE)).audit_mismatch).toBe(1);
    expect((await test.check(OFFLINE)).audit_mismatch).toBe(1);
    expect(await test.sections()).toMatchObject([{ state: "mismatch" }]);
    const before = await test.left();
    await test.clock.advance(31 * DAY);
    await expect(test.newerPurge()).rejects.toThrow("events-30d");
    expect(await test.left()).toEqual(before);
  });

  it.each([
    ["the first", "UPDATE audit_entry SET entry_hash=prev_hash WHERE seq=1"],
    ["the anchor of the", "UPDATE audit_section SET base_hash='x'"],
  ])("reports a changed link of %s entry", async (_name, sql) => {
    const test = await start();
    await test.newerRecords(2);
    await test.releasedRecords(1);
    await test.upgrade();
    await test.change(sql);
    expect((await test.check()).audit_mismatch).toBe(1);
  });

  it("does not take a removed last entry of the newer core for an older core", async () => {
    const test = await start();
    await test.newerRecords(3);
    await test.change("DELETE FROM audit_entry WHERE seq=3");
    expect(await test.upgrade()).toBe(false);
    expect((await test.check()).audit_mismatch).toBe(1);
  });

  it("reports a change in the part after the restart", async () => {
    const test = await start();
    await test.newerRecords(1);
    await test.releasedRecords(1);
    await test.upgrade();
    await test.newerRecords(2);
    await test.change("UPDATE audit_entry SET event_seq=9 WHERE seq=3");
    expect((await test.check()).audit_mismatch).toBe(1);
  });

  it("reports an entry that the released core still wrote after the restart", async () => {
    const test = await start();
    await test.newerRecords(1);
    await test.releasedRecords(1);
    await test.upgrade();
    await test.releasedRecords(1);
    await test.newerRecords(1);
    expect((await test.check()).audit_mismatch).toBe(1);
  });

  it.runIf(backend.dialect === "tsql")(
    "waits for a write that the released core has not finished",
    async () => {
      const test = await start();
      await test.newerRecords(1);
      await test.releasedRecords(1);
      let finish: () => void = () => undefined;
      const held = new Promise<void>((resolve) => {
        finish = resolve;
      });
      let written: () => void = () => undefined;
      const wrote = new Promise<void>((resolve) => {
        written = resolve;
      });
      const older = test.db.transaction(async (tx) => {
        await releasedRecord(tx, test.clock.now(), signal);
        written();
        await held;
      }, signal);
      await wrote;
      let restarted = false;
      const upgrade = test.upgrade().then((result) => {
        restarted = result;
      });
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(restarted).toBe(false);
      finish();
      await Promise.all([older, upgrade]);
      expect(restarted).toBe(true);
      expect(await test.sections()).toMatchObject([{ last_seq: 3 }]);
      expect((await test.check()).audit_mismatch).toBe(0);
    },
  );

  it("names every restart of the last 24 hours in the health log line", async () => {
    const test = await start();
    const lines: string[] = [];
    const logger = new Logger({
      sink: (line) => {
        lines.push(line);
      },
      now: () => test.clock.now(),
      minLevel: "info",
    });
    const named = async () => {
      logger.heartbeat(await test.check());
      return (JSON.parse(lines.at(-1) ?? "{}") as Record<string, unknown>)
        .audit_restarts;
    };
    await test.newerRecords(1);
    expect(await named()).toBeUndefined();
    await test.releasedRecords(1);
    await test.upgrade();
    expect(await named()).toBe("seq_1");
    await test.clock.advance(DAY / 2);
    for (let i = 0; i < 6; i++) {
      await test.releasedRecords(1);
      await test.upgrade();
    }
    expect(await named()).toBe("seq_4_5_6_7_8");
    await test.clock.advance(DAY);
    expect(await named()).toBeUndefined();
  });
});
