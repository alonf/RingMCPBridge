import { randomUUID } from "node:crypto";
import { it, expect } from "vitest";
import { readActivity } from "../../src/core/access/audit/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import { describeStoreMatrix } from "../support/index.ts";

describeStoreMatrix("Owner activity pages", (backend) => {
  it("pages stable ties and filters outcome and connection without repeating commands", async () => {
    const db = await backend.emptyDatabase();
    const signal = new AbortController().signal;
    try {
      await runMigrations(
        db,
        CORE_MIGRATIONS,
        { clock: new FakeClock(1000) },
        signal,
      );
      const ids = new Set<string>();
      for (let i = 0; i < 23; i++) {
        const id = randomUUID();
        if (i < 21) ids.add(id);
        await db.run(
          {
            sql: "INSERT INTO control_command(command_id,client_id,owner_id,location_id,action,outcome,prepared_at,updated_at,advance_notice,outcome_notice,result_outcome) VALUES(@id,@client,'owner','house','arm_home',@outcome,1000,2000,'accepted','failed','done')",
            params: {
              id,
              client: i === 21 ? "other" : "client",
              outcome: i === 22 ? "done" : "unknown",
            },
          },
          signal,
        );
      }
      const filter = { client: "client", outcome: "unknown" };
      const first = await readActivity(db, filter, signal);
      expect(first.rows).toHaveLength(20);
      expect(first.rows[0]).toMatchObject({
        advance: "accepted",
        after: "failed",
        reported: "done",
        outcome: "unknown",
      });
      if (!first.next) throw new Error("Expected another page");
      const second = await readActivity(
        db,
        { ...filter, before: first.next },
        signal,
      );
      expect(second.rows).toHaveLength(1);
      expect(second.next).toBeUndefined();
      expect(new Set([...first.rows, ...second.rows].map((r) => r.id))).toEqual(
        ids,
      );
    } finally {
      await db.close();
    }
  });
});
