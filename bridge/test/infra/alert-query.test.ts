// H01 (iteration 005; FR-035, FR-043) and A01 (iteration 006): what the shipped alert query says
// about the samples that the core really writes when the audit fails. Azure runs the query. This
// test reads the query's own conditions and evaluates them, so a changed condition shows here.
// With TEST_KUSTO_URL set to a local Kusto emulator, that engine must give the same answers.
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
  const parts = /^(.+) (==|<=|<|>) (.+)$/.exec(condition);
  if (!parts) throw new Error(`Unknown condition: ${condition}`);
  const left = operand(parts[1] ?? "", sample);
  const right = operand(parts[3] ?? "", sample);
  if (left === undefined || right === undefined) return false;
  if (parts[2] === "==") return left === right;
  if (parts[2] === "<=") return left <= right;
  return parts[2] === "<" ? left < right : left > right;
}
const CONDITION = /^\s*(?:iff\()?(.+), dynamic\(\['(\w+)'\]\)/;

/** Every reason the query gives for a sample. No sample at all is a silent core. */
function reasonsFor(sample: Sample | undefined): string[] {
  const query = readFileSync(QUERY_FILE, "utf8");
  const list =
    /iff\(\r?\n(.+)\r?\n\s*array_concat\(\r?\n([\s\S]*?)\r?\n\s*coalesce\(extract_all\(@'\(\\d\+\)', tostring\(healthPayload\.audit_restarts\)\)/.exec(
      query,
    );
  if (!list?.[1] || !list[2]) throw new Error("The alert query has no list.");
  const conditions = [list[1], ...list[2].split(/\r?\n/)].map((line) => {
    const entry = CONDITION.exec(line);
    if (!entry?.[1] || !entry[2]) throw new Error(`Unknown line: ${line}`);
    return { condition: entry[1], reason: entry[2] };
  });
  const [silent, ...problems] = conditions;
  if (!silent) throw new Error("The alert query has no conditions.");
  const isSilent =
    sample === undefined
      ? silent.condition.startsWith("isnull(sampleTime) or ")
      : holds(silent.condition.replace("isnull(sampleTime) or ", ""), sample);
  if (isSilent) return [silent.reason];
  if (!sample) return [];
  const restarts = String(sample.payload.audit_restarts ?? "").match(/\d+/g);
  return [
    ...problems
      .filter(({ condition }) => holds(condition, sample))
      .map(({ reason }) => reason),
    ...(restarts ?? []).map((seq) => `event_audit_restarted_${seq}`),
  ];
}
const HEALTHY: Payload = {
  home_offline_ms: 0,
  backlog_age_ms: 0,
  ring_session: "ok",
  audit_mismatch: 0,
  audit_lag_ms: 0,
};
/** What the released version `77cf043` writes when all is well. */
const RELEASED: Sample = {
  ageMs: MINUTE_MS,
  payload: { home_offline_ms: 0, backlog_age_ms: 0, ring_session: "ok" },
};
const sampleOf = (changes: Payload, ageMs = MINUTE_MS): Sample => ({
  ageMs,
  payload: { ...HEALTHY, ...changes },
});
const reasons = (changes: Payload, ageMs?: number) =>
  reasonsFor(sampleOf(changes, ageMs));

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
    return reasons(monitor.sample());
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
      expect(await core.observed()).toEqual([]);
      await setResult("forged");
      await core.clock.advance(24 * HOUR_MS);
      expect(await core.observed()).toEqual(["audit_chain_mismatch"]);
      await core.clock.advance(MINUTE_MS);
      expect(await core.observed()).toEqual(["audit_chain_mismatch"]);
      await setResult("outcome");
      expect(await core.observed()).toEqual([]);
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
      expect(await core.observed()).toEqual([]);
      await core.clock.advance(1);
      expect(await core.observed()).toEqual(["audit_copy_lag"]);
      isOffline = false;
      expect(await core.observed()).toEqual([]);
    } finally {
      await core.stop();
    }
  });
});

const RING_OR_HOME: readonly (readonly [string, Payload])[] = [
  ["home_offline", { home_offline_ms: 11 * MINUTE_MS }],
  ["backlog_delayed", { backlog_age_ms: 5 * MINUTE_MS + 1 }],
  ["ring_session_lost", { ring_session: "lost" }],
];
const AUDIT: readonly (readonly [string, Payload])[] = [
  ["audit_chain_mismatch", { audit_mismatch: 1 }],
  ["audit_copy_gap", { audit_copy_gap: 1 }],
  ["audit_copy_lag", { audit_lag_ms: HOUR_MS + 1 }],
  ["event_audit_restarted_12", { audit_restarts: "seq_12" }],
];
const PROBLEMS = [...RING_OR_HOME, ...AUDIT];

describe("the alert on one problem", () => {
  it.each(PROBLEMS)("is %s alone", (expected, changes) => {
    expect(reasons(changes)).toEqual([expected]);
  });

  it("is silent for a healthy core of the released version, which sends no audit values", () => {
    expect(reasonsFor(RELEASED)).toEqual([]);
  });

  it("is silent for a healthy core and for a short time offline", () => {
    expect(reasons({})).toEqual([]);
    expect(reasons({ home_offline_ms: 8 * MINUTE_MS })).toEqual([]);
  });

  it("is only a missing heartbeat when the last sample is 10 minutes old, whatever it said", () => {
    const everything = Object.assign(
      {},
      ...PROBLEMS.map(([, c]) => c),
    ) as Payload;
    expect(reasons(everything, 10 * MINUTE_MS)).toEqual([
      "core_heartbeat_missing",
    ]);
  });

  it("is a missing heartbeat when there is no sample at all", () => {
    expect(reasonsFor(undefined)).toEqual(["core_heartbeat_missing"]);
  });
});

describe("the alert on several problems (a81967df)", () => {
  const pairs = PROBLEMS.flatMap((first, i) =>
    PROBLEMS.slice(i + 1).map((second) => [first, second] as const),
  );
  it.each(pairs)("names both %j and %j", (first, second) => {
    expect(reasons({ ...first[1], ...second[1] })).toEqual([
      first[0],
      second[0],
    ]);
  });

  it("ends one while the other stays", () => {
    const lost = { ring_session: "lost" };
    expect(reasons({ ...lost, audit_mismatch: 1 })).toHaveLength(2);
    expect(reasons(lost)).toEqual(["ring_session_lost"]);
  });

  it("names every restart of the event audit", () => {
    expect(reasons({ audit_restarts: "seq_12_15" })).toEqual([
      "event_audit_restarted_12",
      "event_audit_restarted_15",
    ]);
  });
});

const KUSTO_URL = process.env.TEST_KUSTO_URL;
const RESOURCE = "/subscriptions/test/sites/core";
describe.skipIf(KUSTO_URL === undefined)("the query on a real engine", () => {
  /** Runs the shipped query over log lines like those App Service stores. */
  async function run(samples: readonly Sample[]): Promise<string[]> {
    const rows = samples.map(({ ageMs, payload }) => {
      const at = new Date(NOW - ageMs).toISOString();
      const line = `${at} ${JSON.stringify({ ts: at, event: "bridge_health_sample", ...payload })}`;
      return `datetime(${at}), '${RESOURCE}', '${line}'`;
    });
    const table = `let AppServiceConsoleLogs = datatable(TimeGenerated:datetime, _ResourceId:string, ResultDescription:string)[${rows.join(",\n")}];\n`;
    const query = readFileSync(QUERY_FILE, "utf8")
      .replace("__APP_RESOURCE_ID__", RESOURCE)
      .replaceAll(
        "ago(10m)",
        `(datetime(${new Date(NOW).toISOString()}) - 10m)`,
      );
    const response = await fetch(`${KUSTO_URL ?? ""}/v1/rest/query`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ db: "NetDefaultDB", csl: table + query }),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(text);
    const { Tables: tables } = JSON.parse(text) as Record<
      string,
      readonly Record<string, readonly (readonly string[])[]>[]
    >;
    return (tables?.[0]?.Rows ?? []).map(([reason]) => String(reason));
  }

  it("gives the same reasons as this test's own reading", async () => {
    const changes = PROBLEMS.flatMap(([, first]) =>
      PROBLEMS.map(([, second]) => ({ ...first, ...second })),
    );
    const samples = [
      ...changes.map((change) => sampleOf(change)),
      RELEASED,
      sampleOf({}),
      sampleOf({ home_offline_ms: 8 * MINUTE_MS }),
      sampleOf({ audit_restarts: "seq_12_15" }),
      sampleOf({ ring_session: "lost" }, 10 * MINUTE_MS),
    ];
    for (const sample of samples)
      expect((await run([sample])).sort()).toEqual(reasonsFor(sample).sort());
    expect(await run([])).toEqual(reasonsFor(undefined));
  });

  it("reads only the newest sample", async () => {
    expect(
      await run([
        sampleOf({ ring_session: "lost" }, 3 * MINUTE_MS),
        sampleOf({}),
      ]),
    ).toEqual([]);
  });
});
