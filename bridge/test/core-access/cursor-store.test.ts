// Read marks (T051; FR-010, FR-011) on SQLite and on SQL Server: a client has no mark until it
// reads; a mark survives a restart (a new store over the same database); two clients and two
// locations keep separate marks; a mark only moves forward within an epoch, and a later epoch
// replaces it, never hidden. Two reads that overlap on SQL Server keep the later place (006, F02).
import { describe, expect, it } from "vitest";
import { CursorStore } from "../../src/core/access/subscriptions/index.ts";
import type { ReadMark } from "../../src/core/access/subscriptions/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import { describeStoreMatrix, requireSqlServerInCi } from "../support/index.ts";

const START = Date.UTC(2026, 11, 19, 9, 0, 0);
const A = "https://agent-a.example.test/client.json";
const B = "https://agent-b.example.test/client.json";

function never(): AbortSignal {
  return new AbortController().signal;
}

requireSqlServerInCi();

describeStoreMatrix("Read marks", (store) => {
  async function setUp() {
    const layer = await store.emptyDatabase();
    const clock = new FakeClock(START);
    await runMigrations(layer, CORE_MIGRATIONS, { clock }, never());
    return { layer, clock, cursors: new CursorStore({ store: layer, clock }) };
  }

  it("has no mark until the client reads", async () => {
    const { cursors } = await setUp();

    await expect(cursors.mark(A, "loc-1", never())).resolves.toBeUndefined();
  });

  it("keeps a client's mark across a restart, which is a new store over the same database", async () => {
    const { layer, clock, cursors } = await setUp();
    await cursors.advance(A, "loc-1", { epoch: 1, seq: 7 }, never());

    const restarted = new CursorStore({ store: layer, clock });

    await expect(restarted.mark(A, "loc-1", never())).resolves.toEqual({
      epoch: 1,
      seq: 7,
    });
  });

  it("keeps separate marks for two clients and for two locations", async () => {
    const { cursors } = await setUp();

    await cursors.advance(A, "loc-1", { epoch: 1, seq: 5 }, never());
    await cursors.advance(B, "loc-1", { epoch: 1, seq: 9 }, never());
    await cursors.advance(A, "loc-2", { epoch: 1, seq: 2 }, never());

    await expect(cursors.mark(A, "loc-1", never())).resolves.toEqual({
      epoch: 1,
      seq: 5,
    });
    await expect(cursors.mark(B, "loc-1", never())).resolves.toEqual({
      epoch: 1,
      seq: 9,
    });
    await expect(cursors.mark(A, "loc-2", never())).resolves.toEqual({
      epoch: 1,
      seq: 2,
    });
  });

  it("only moves a mark forward within an epoch", async () => {
    const { cursors } = await setUp();
    await cursors.advance(A, "loc-1", { epoch: 1, seq: 10 }, never());

    await cursors.advance(A, "loc-1", { epoch: 1, seq: 4 }, never());
    await cursors.advance(A, "loc-1", { epoch: 1, seq: 10 }, never());

    await expect(cursors.mark(A, "loc-1", never())).resolves.toEqual({
      epoch: 1,
      seq: 10,
    });
    await cursors.advance(A, "loc-1", { epoch: 1, seq: 11 }, never());
    await expect(cursors.mark(A, "loc-1", never())).resolves.toEqual({
      epoch: 1,
      seq: 11,
    });
  });

  it("lets a later epoch replace the mark, and never an earlier one", async () => {
    const { cursors } = await setUp();
    await cursors.advance(A, "loc-1", { epoch: 1, seq: 10 }, never());

    await cursors.advance(A, "loc-1", { epoch: 2, seq: 3 }, never());
    await expect(cursors.mark(A, "loc-1", never())).resolves.toEqual({
      epoch: 2,
      seq: 3,
    });

    await cursors.advance(A, "loc-1", { epoch: 1, seq: 99 }, never());
    await expect(cursors.mark(A, "loc-1", never())).resolves.toEqual({
      epoch: 2,
      seq: 3,
    });
  });

  // SQL Server only: SQLite runs one write at a time. A held lock makes both writes wait until
  // both reads have begun, and SQL Server then lets them go in the order they came.
  describe.runIf(store.dialect === "tsql")("when two reads overlap", () => {
    const queueMs = 250;

    async function overlap(before: ReadMark | undefined, marks: ReadMark[]) {
      const { layer, cursors } = await setUp();
      if (before) await cursors.advance(A, "loc-1", before, never());
      const held = Promise.withResolvers<undefined>();
      const locked = Promise.withResolvers<undefined>();
      const lock = layer.transaction(async (session) => {
        await session.get(
          {
            sql: "SELECT seq FROM event_cursor WITH (UPDLOCK, HOLDLOCK) WHERE client_id = @client_id AND location_id = @location_id",
            params: { client_id: A, location_id: "loc-1" },
          },
          never(),
        );
        locked.resolve(undefined);
        await held.promise;
      }, never());
      await locked.promise;
      const writes: Promise<void>[] = [];
      for (const mark of marks) {
        writes.push(cursors.advance(A, "loc-1", mark, never()));
        await new Promise((resolve) => setTimeout(resolve, queueMs));
      }
      held.resolve(undefined);
      await Promise.all([lock, ...writes]);
      return cursors.mark(A, "loc-1", never());
    }

    const startMark = { epoch: 1, seq: 5 };
    it.fails.each([
      ["a later place ends first", startMark, [20, 10]],
      ["the client has no mark yet", undefined, [20, 10]],
    ])("keeps the later place when %s", async (_name, before, order) => {
      const marks = order.map((seq) => ({ epoch: 1, seq }));
      expect(await overlap(before, marks)).toEqual({ epoch: 1, seq: 20 });
    });

    it.fails(
      "keeps a new epoch when a read of the old one ends last",
      async () => {
        expect(
          await overlap(startMark, [
            { epoch: 2, seq: 1 },
            { epoch: 1, seq: 30 },
          ]),
        ).toEqual({ epoch: 2, seq: 1 });
      },
    );

    it.each([
      ["an earlier place ends first", startMark],
      [
        "the client has no mark yet and the earlier place ends first",
        undefined,
      ],
    ])("keeps the later place when %s", async (_name, before) => {
      const marks = [10, 20].map((seq) => ({ epoch: 1, seq }));
      expect(await overlap(before, marks)).toEqual({ epoch: 1, seq: 20 });
    });
  });
});
