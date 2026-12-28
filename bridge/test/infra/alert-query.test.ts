// H01 (iteration 005; FR-035, FR-043): what the shipped alert query says about the samples that the
// core really writes when the audit fails. Azure runs the query. This test reads the query's own
// `case` list and evaluates it, so a changed condition or order shows here.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AuditMonitor,
  recordAudit,
} from "../../src/core/access/audit/index.ts";
import type { AuditArchive } from "../../src/core/access/audit/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  openSqliteQueryLayer,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";

const QUERY_FILE = new URL(
  "../../../infra/modules/bridge-health.kql",
  import.meta.url,
);
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const NOW = Date.UTC(2026, 11, 28, 9, 0, 0);
const signal = new AbortController().signal;

type Payload = Readonly<Record<string, number | string>>;
interface Sample {
  readonly ageMs: number;
  readonly payload: Payload;
}
type Value = number | string | undefined;

/** One operand of the query. Anything it does not know is an error, never a guess. */
function operand(text: string, { ageMs, payload }: Sample): Value {
  const minus = /^sampleTime - (.+) \* 1ms$/.exec(text);
  if (minus?.[1])
    return NOW - ageMs - Number(operand(minus[1], { ageMs, payload }));
  if (text === "sampleTime") return NOW - ageMs;
  const ago = /^ago\((\d+)m\)$/.exec(text);
  if (ago) return NOW - Number(ago[1]) * MINUTE_MS;
  const field = /^to(?:long|string)\(healthPayload\.(\w+)\)$/.exec(text);
  if (field?.[1]) return payload[field[1]];
  if (/^\d+$/.test(text)) return Number(text);
  const quoted = /^'(.*)'$/.exec(text);
  if (quoted) return quoted[1];
  throw new Error(`Unknown operand in the alert query: ${text}`);
}
function holds(condition: string, sample: Sample): boolean {
  if (condition.includes(" or "))
    return condition.split(" or ").some((part) => holds(part, sample));
  if (condition.includes(" and "))
    return condition.split(" and ").every((part) => holds(part, sample));
  if (condition === "isnull(sampleTime)") return false;
  const parts = /^(.+) (==|<=|<|>) (.+)$/.exec(condition);
  if (!parts) throw new Error(`Unknown condition: ${condition}`);
  const left = operand(parts[1] ?? "", sample);
  const right = operand(parts[3] ?? "", sample);
  if (left === undefined || right === undefined) return false;
  if (parts[2] === "==") return left === right;
  if (parts[2] === "<=") return left <= right;
  return parts[2] === "<" ? left < right : left > right;
}
/** The reason of the first case that holds, as KQL's `case` gives it. */
function reasonFor(sample: Sample): string {
  const list = /case\(\r?\n([\s\S]*?)\r?\n\s*'healthy'\)/.exec(
    readFileSync(QUERY_FILE, "utf8"),
  );
  if (!list?.[1]) throw new Error("The alert query has no case list.");
  for (const line of list[1].split(/\r?\n/)) {
    const entry = /^\s*(.+), '(\w+)',$/.exec(line);
    if (!entry) throw new Error(`Unknown case: ${line}`);
    if (holds(entry[1] ?? "", sample)) return entry[2] ?? "";
  }
  return "healthy";
}
const HEALTHY: Payload = {
  home_offline_ms: 0,
  backlog_age_ms: 0,
  ring_session: "ok",
  audit_mismatch: 0,
  audit_lag_ms: 0,
};
const reason = (changes: Payload, ageMs = MINUTE_MS) =>
  reasonFor({ ageMs, payload: { ...HEALTHY, ...changes } });

async function auditedCore(archive: AuditArchive) {
  const clock = new FakeClock(NOW);
  const db = openSqliteQueryLayer(":memory:", { clock });
  await runMigrations(db, CORE_MIGRATIONS, { clock }, signal);
  const append = () =>
    db.transaction(
      (tx) =>
        recordAudit(
          tx,
          { kind: "control", ts: clock.now(), action: "outcome" },
          signal,
        ),
      signal,
    );
  const monitor = new AuditMonitor(db, clock, archive);
  const observed = async () => {
    await monitor.run();
    return reason(monitor.sample());
  };
  const stop = async () => {
    await monitor.stop();
    await db.close();
  };
  return { clock, db, append, observed, stop };
}

describe("the alert on the core's own audit samples", () => {
  it("is raised for a changed entry, stays while it is there, and ends once it is restored", async () => {
    const core = await auditedCore({ match: () => Promise.resolve() });
    const setResult = (action: string) =>
      core.db.run(
        {
          sql: "UPDATE audit_entry SET action=@action WHERE seq=1",
          params: { action },
        },
        signal,
      );
    try {
      await core.append();
      expect(await core.observed()).toBe("healthy");
      await setResult("forged");
      await core.clock.advance(24 * HOUR_MS);
      expect(await core.observed()).toBe("audit_chain_mismatch");
      await core.clock.advance(MINUTE_MS);
      expect(await core.observed()).toBe("audit_chain_mismatch");
      await setResult("outcome");
      expect(await core.observed()).toBe("healthy");
    } finally {
      await core.stop();
    }
  });

  it("is raised once a copy is more than an hour behind, not before, and ends when it catches up", async () => {
    let isOffline = true;
    const core = await auditedCore({
      match: () =>
        isOffline
          ? Promise.reject(new Error("archive offline"))
          : Promise.resolve(),
    });
    try {
      await core.append();
      await core.clock.advance(HOUR_MS);
      expect(await core.observed()).toBe("healthy");
      await core.clock.advance(1);
      expect(await core.observed()).toBe("audit_copy_lag");
      isOffline = false;
      expect(await core.observed()).toBe("healthy");
    } finally {
      await core.stop();
    }
  });
});

describe("the alert on one problem", () => {
  it.each([
    ["home_offline", { home_offline_ms: 11 * MINUTE_MS }],
    ["backlog_delayed", { backlog_age_ms: 5 * MINUTE_MS + 1 }],
    ["ring_session_lost", { ring_session: "lost" }],
    ["healthy", { home_offline_ms: 8 * MINUTE_MS }],
    ["healthy", {}],
  ])("is %s for %j", (expected, changes) => {
    expect(reason(changes)).toBe(expected);
  });

  it("is a missing heartbeat when the last sample is 10 minutes old, whatever it said", () => {
    expect(reason({}, 10 * MINUTE_MS)).toBe("core_heartbeat_missing");
  });
});

// Finding a81967df, left for the next iteration. When it is fixed, this test starts to pass and
// `fails` reports that: turn it into a plain test then.
it.fails("names a second problem while the first one is active", () => {
  const both = reason({
    home_offline_ms: 11 * MINUTE_MS,
    ring_session: "lost",
  });
  expect(both).toContain("home_offline");
  expect(both).toContain("ring_session_lost");
});
