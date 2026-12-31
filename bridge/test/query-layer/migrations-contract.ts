// The migrations' contract (T008, DS5): the same tests run on SQLite and on SQL Server, each on an
// empty database of its own.
import { describe, expect, it } from "vitest";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  QueryLayerError,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import type {
  Migration,
  QueryLayer,
  SqlDialect,
  SqlParams,
  SqlRow,
  SqlStatement,
} from "../../src/utilities/query-layer/index.ts";

/** The newest migration version in the pilot's first release (T033). */
const FIRST_RELEASE_SCHEMA_VERSION = 5;
/**
 * The newest migration version in the last release. Raise this at each release, and seed a row in
 * each of its tables before the upgrade (`DEPLOYED_ROWS`).
 */
export const PREVIOUS_RELEASE_SCHEMA_VERSION = 18;

const APPLIED_AT = Date.UTC(2026, 10, 5, 9, 0, 0);
const AS_OF = Date.UTC(2026, 10, 5, 8, 30, 0, 250);
const LATER = AS_OF + 60_000;

/** Each table's columns in order, and whether each is required (NOT NULL). */
const EXPECTED_TABLES: Readonly<
  Record<string, readonly (readonly [string, boolean])[]>
> = {
  arm_owner_decision: [
    "command_id",
    "owner_id",
    "client_id",
    "location_id",
    "source_mode",
    "action",
    "expires_at",
    "decision",
  ].map((name) => [name, true] as const),
  control_command: [
    ...[
      "command_id",
      "client_id",
      "owner_id",
      "location_id",
      "action",
      "outcome",
      "prepared_at",
      "updated_at",
    ].map((name) => [name, true] as const),
    ...[
      "connector_key_id",
      "result_outcome",
      "result_at",
      "result_received_at",
      "execution_mode",
      "advance_notice",
      "outcome_notice",
      "advance_notice_at",
      "outcome_notice_at",
    ].map((name) => [name, false] as const),
  ],
  owner_media_change: [
    ["change_id", true],
    ["ts", true],
    ["action", true],
    ["location_id", false],
    ["device_id", false],
    ["receiver_id", false],
    ["enabled", false],
    ["sound", false],
    ["person_action", false],
    ["camera_key", false],
    ["battery_cap", false],
  ],
  camera_media_policy: [
    ["camera_key", true],
    ["enabled", true],
    ["sound", true],
    ["generation", true],
    ["person_action", false],
    ["approval_revision", false],
  ],
  camera_media_approval: [
    ["approval_key", true],
    ["camera_key", true],
    ["receiver_id", true],
    ["generation", true],
    ["location_id", false],
    ["device_id", false],
  ],
  media_ticket: [
    ["token_hash", true],
    ["media_id", true],
    ["receiver_id", true],
    ["policy_generation", true],
    ["approval_generation", true],
    ["expires_at", true],
  ],
  media_access_log: [
    ["access_id", true],
    ["media_id", true],
    ["receiver_id", true],
    ["operation", true],
    ["ts", true],
    ["location_id", false],
    ["device_id", false],
    ["event_id", false],
    ["requester_id", false],
    ["outcome", false],
    ["denial_reason", false],
  ],
  media: [
    ["media_id", true],
    ["cache_key", true],
    ["location_id", true],
    ["device_id", true],
    ["event_id", true],
    ["kind", true],
    ["has_sound", true],
    ["source", true],
    ["captured_at", true],
    ["expires_at", true],
    ["status", true],
    ["byte_length", true],
    ["write_until", true],
  ],
  recovery_marker: [
    ["marker_id", true],
    ["completed_at", true],
  ],
  health_incident: [
    ["part", true],
    ["since_ms", true],
    ["kind", true],
    ["location_id", true],
  ],
  schema_migration: [
    ["version", true],
    ["name", true],
    ["applied_at", true],
  ],
  location: [
    ["location_id", true],
    ["name", true],
    ["ownership", true],
    ["time_zone", true],
    ["alarm_mode", false],
    ["as_of", true],
    ["state_version", true],
  ],
  device: [
    ["device_id", true],
    ["location_id", true],
    ["name", true],
    ["kind", true],
    ["room", false],
    ["battery_pct", false],
    ["battery_low", false],
    ["power_mode", true],
    ["online", true],
    ["state", true],
    ["as_of", true],
    ["state_version", true],
    ["motion_since", false],
  ],
  health_snapshot: [
    ["snapshot_id", true],
    ["home_link_status", false],
    ["home_link_since", false],
    ["ring_session_status", false],
    ["ring_session_since", false],
    ["push_status", false],
    ["push_since", false],
    ["last_event_at", false],
    ["stale_since", false],
    ["outbox_depth", false],
    ["connector_version", false],
    ["as_of", true],
    ["refresh_owed_since", false],
    ["event_backlog_count", false],
    ["event_backlog_oldest_age_ms", false],
  ],
  setting: [
    ["name", true],
    ["value", true],
    ["updated_at", true],
  ],
  agent: [
    ["client_id", true],
    ["platform", false],
    ["scopes", true],
    ["redirect_uris", true],
    ["revoked_at", false],
    ["last_seen_at", false],
    ["control_disabled_at", false],
    ["external_service_at", false],
  ],
  connector: [
    ["key_id", true],
    ["public_key", true],
    ["status", true],
    ["requested_at", true],
    ["expires_at", false],
    ["enrolled_at", false],
    ["revoked_at", false],
    ["connector_version", false],
    ["enrollment_code", false],
  ],
  oidc_item: [
    ["model", true],
    ["id", true],
    ["grant_id", false],
    ["uid", false],
    ["data", true],
    ["expires_at", false],
  ],
  lease: [
    ["name", true],
    ["holder", true],
    ["expires_at", true],
  ],
  state_source: [
    ["source_id", true],
    ["key_id", true],
    ["claimed_at", true],
  ],
  state_snapshot: [
    ["snapshot_id", true],
    ["snapshot_version", true],
  ],
  log_meta: [
    ["location_id", true],
    ["epoch", true],
    ["next_seq", true],
  ],
  event: [
    ["location_id", true],
    ["seq", true],
    ["event_id", true],
    ["kind", true],
    ["priority", true],
    ["occurred_at", true],
    ["received_at", true],
    ["stored_at", true],
    ["device_id", false],
    ["summary", true],
    ["media_id", false],
    ["late", true],
    ["data", false],
    ["recovery_pending", false],
    ["recovery_batch", false],
    ["recovery_unplaced", false],
  ],
  pending_push: [
    ["event_id", true],
    ["created_at", true],
    ["ownership", false],
  ],
  audit_chain: [
    ["chain", true],
    ["next_seq", true],
    ["head_hash", false],
    ["base_hash", false],
    ["base_seq", false],
    ["copied_seq", false],
    ["last_day", false],
    ["next_byte", false],
    ["copy_gap_seq", false],
    ["resume_day", false],
    ["resume_shift", false],
    ["resume_seq", false],
    ["copied_day", false],
    ["copied_bytes", false],
    ["head_seq", false],
  ],
  audit_section: [
    ["chain", true],
    ["last_seq", true],
    ["base_seq", true],
    ["base_hash", false],
    ["head_seq", false],
    ["head_hash", false],
    ["head_day", false],
    ["state", true],
    ["restarted_at", true],
    ["notice_seq", true],
  ],
  audit_entry: [
    ["chain", true],
    ["seq", true],
    ["kind", true],
    ["event_id", false],
    ["location_id", false],
    ["event_seq", false],
    ["client_id", false],
    ["sub", false],
    ["action", false],
    ["result", false],
    ["ts", true],
    ["prev_hash", false],
    ["entry_hash", false],
    ["archive_day", false],
    ["archive_byte", false],
  ],
  webhook_subscription: [
    ["sub_id", true],
    ["client_id", true],
    ["event_name", true],
    ["delivery", true],
    ["created_at", true],
    ["expires_at", true],
  ],
  event_cursor: [
    ["client_id", true],
    ["location_id", true],
    ["epoch", true],
    ["seq", true],
    ["updated_at", true],
  ],
};

const LOCATION = {
  location_id: "location-1",
  name: "בית",
  ownership: "owned",
  time_zone: "Asia/Tokyo",
  alarm_mode: "home",
  as_of: AS_OF,
  state_version: 7,
};

const DEVICE = {
  device_id: "device-1",
  location_id: LOCATION.location_id,
  name: "דלת כניסה",
  kind: "contact",
  room: "מסדרון",
  battery_pct: 87,
  battery_low: 0,
  power_mode: "battery",
  online: 1,
  state: '{"open":false}',
  as_of: AS_OF,
  state_version: 12,
};

/** A motion sensor in motion, as the release at schema 5 stored it: no `motion_since` yet. */
const MOVING_SENSOR = {
  ...DEVICE,
  device_id: "device-2",
  name: "Hall",
  kind: "motion",
  state: '{"motion":true}',
  state_version: 14,
};

/** Rows the first release stored, in table order, seeded before the upgrade. */
const RELEASED_ROWS: readonly (readonly [string, SqlParams])[] = [
  ["location", LOCATION],
  ["device", DEVICE],
  ["device", MOVING_SENSOR],
];

const HOUSEHOLD_CAMERA = { location_id: "loc-1", device_id: "camera-1" };
/** Text that a wrong column type or a wrong collation would change. */
const TEXT = "Café “door” 门";

/** A row in each table of the last release, with every column that release had. */
const DEPLOYED_ROWS: Readonly<Record<string, SqlParams>> = {
  location: LOCATION,
  device: { ...MOVING_SENSOR, motion_since: AS_OF },
  log_meta: { location_id: "loc-1", epoch: 2, next_seq: 8 },
  event: {
    ...HOUSEHOLD_CAMERA,
    seq: 7,
    event_id: "event-1",
    kind: "doorbell.ding",
    priority: "HIGH",
    occurred_at: AS_OF,
    received_at: AS_OF + 1,
    stored_at: LATER,
    summary: TEXT,
    media_id: "media-1",
    late: 1,
    data: '{"ring_kind":"ding"}',
    recovery_pending: "owned",
  },
  audit_chain: { chain: "events", next_seq: 4 },
  audit_entry: {
    chain: "events",
    seq: 3,
    kind: "event",
    event_id: "event-1",
    location_id: "loc-1",
    event_seq: 7,
    client_id: "client-1",
    sub: "owner",
    action: "store",
    result: "ok",
    ts: AS_OF,
  },
  webhook_subscription: {
    sub_id: "sub-1",
    client_id: "client-1",
    event_name: "doorbell.ding",
    delivery: Buffer.from([0, 1, 254, 255]),
    created_at: AS_OF,
    expires_at: LATER,
  },
  event_cursor: {
    client_id: "client-1",
    location_id: "loc-1",
    epoch: 2,
    seq: 6,
    updated_at: AS_OF,
  },
  recovery_marker: { marker_id: "marker-1", completed_at: AS_OF },
  health_incident: {
    part: "ring",
    since_ms: AS_OF,
    kind: "health.degraded",
    location_id: "loc-1",
  },
  media: {
    ...HOUSEHOLD_CAMERA,
    media_id: "media-1",
    cache_key: "cache-1",
    event_id: "event-1",
    kind: "frame",
    has_sound: 0,
    source: "event",
    captured_at: AS_OF,
    expires_at: LATER,
    status: "ready",
    byte_length: 4_096,
    write_until: LATER,
  },
  camera_media_policy: {
    camera_key: "camera-key-1",
    enabled: 1,
    sound: 0,
    generation: "generation-1",
    person_action: "push",
    approval_revision: "revision-1",
  },
  camera_media_approval: {
    ...HOUSEHOLD_CAMERA,
    approval_key: "approval-1",
    camera_key: "camera-key-1",
    receiver_id: "client-1",
    generation: "generation-1",
  },
  media_ticket: {
    token_hash: "hash-1",
    media_id: "media-1",
    receiver_id: "client-1",
    policy_generation: "generation-1",
    approval_generation: "generation-1",
    expires_at: LATER,
  },
  media_access_log: {
    ...HOUSEHOLD_CAMERA,
    access_id: "access-1",
    media_id: "media-1",
    receiver_id: "client-1",
    operation: "read",
    ts: AS_OF,
    event_id: "event-1",
    requester_id: "client-1",
    outcome: "denied",
    denial_reason: "expired",
  },
  owner_media_change: {
    ...HOUSEHOLD_CAMERA,
    change_id: "change-1",
    ts: AS_OF,
    action: "save",
    receiver_id: "client-1",
    enabled: 1,
    sound: 0,
    person_action: "push",
    camera_key: "camera-key-1",
  },
};

/** Per table: a row with every column set, then the same key with every nullable column NULL. */
const ROWS: Readonly<Record<string, readonly [SqlParams, SqlParams]>> = {
  location: [LOCATION, { ...LOCATION, alarm_mode: null }],
  device: [
    { ...DEVICE, motion_since: LATER },
    {
      device_id: "device-1",
      location_id: LOCATION.location_id,
      name: "Light",
      kind: "light",
      room: null,
      battery_pct: null,
      battery_low: null,
      power_mode: "wired",
      online: 0,
      state: "{}",
      as_of: AS_OF,
      state_version: 13,
      motion_since: null,
    },
  ],
  health_snapshot: [
    {
      snapshot_id: 1,
      home_link_status: "up",
      home_link_since: AS_OF,
      ring_session_status: "ok",
      ring_session_since: AS_OF,
      push_status: "ok",
      push_since: AS_OF,
      last_event_at: AS_OF,
      stale_since: AS_OF,
      outbox_depth: 3,
      connector_version: "0.1.0",
      as_of: AS_OF,
      refresh_owed_since: AS_OF,
    },
    {
      snapshot_id: 1,
      home_link_status: null,
      home_link_since: null,
      ring_session_status: null,
      ring_session_since: null,
      push_status: null,
      push_since: null,
      last_event_at: null,
      stale_since: null,
      outbox_depth: null,
      connector_version: null,
      as_of: AS_OF,
      refresh_owed_since: null,
    },
  ],
  setting: [
    { name: "battery_threshold_pct", value: "20", updated_at: AS_OF },
    { name: "battery_threshold_pct", value: "25", updated_at: LATER },
  ],
  agent: [
    {
      client_id: "https://agent.example/client.json",
      platform: "chat",
      scopes: '["read"]',
      redirect_uris: '["https://agent.example/callback"]',
      revoked_at: LATER,
      last_seen_at: AS_OF,
      control_disabled_at: LATER,
    },
    {
      client_id: "https://agent.example/client.json",
      platform: null,
      scopes: "[]",
      redirect_uris: "[]",
      revoked_at: null,
      last_seen_at: null,
      control_disabled_at: null,
    },
  ],
  connector: [
    {
      key_id: "key-1",
      public_key: "public-key-text",
      status: "active",
      requested_at: AS_OF,
      expires_at: LATER,
      enrolled_at: AS_OF,
      revoked_at: LATER,
      connector_version: "0.1.0",
      enrollment_code: "7Q4K-29XM",
    },
    {
      key_id: "key-1",
      public_key: "public-key-text",
      status: "pending",
      requested_at: AS_OF,
      expires_at: null,
      enrolled_at: null,
      revoked_at: null,
      connector_version: null,
      enrollment_code: null,
    },
  ],
  oidc_item: [
    {
      model: "Grant",
      id: "grant-Aa",
      grant_id: "grant-Aa",
      uid: "uid-1",
      data: '{"kind":"Grant"}',
      expires_at: LATER,
    },
    {
      model: "Grant",
      id: "grant-Aa",
      grant_id: null,
      uid: null,
      data: "{}",
      expires_at: null,
    },
  ],
  lease: [
    { name: "core", holder: "replica-a", expires_at: LATER },
    { name: "core", holder: "replica-b", expires_at: LATER + 1 },
  ],
  state_source: [
    { source_id: 1, key_id: "key-1", claimed_at: AS_OF },
    { source_id: 1, key_id: "key-2", claimed_at: LATER },
  ],
  state_snapshot: [
    { snapshot_id: 1, snapshot_version: 12 },
    { snapshot_id: 1, snapshot_version: 9_007_199_254_740_991 },
  ],
};

const DESCRIBE_COLUMNS: Readonly<Record<SqlDialect, string>> = {
  sqlite:
    'SELECT name, "notnull" AS required FROM pragma_table_info(@table) ORDER BY cid',
  tsql: "SELECT COLUMN_NAME AS name, CASE IS_NULLABLE WHEN 'NO' THEN 1 ELSE 0 END AS required FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = @table ORDER BY ORDINAL_POSITION",
};

const LIST_TABLES: Readonly<Record<SqlDialect, string>> = {
  sqlite:
    "SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
  tsql: "SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_TYPE = 'BASE TABLE'",
};

function never(): AbortSignal {
  return new AbortController().signal;
}

function sql(text: string, params: SqlParams = {}): SqlStatement {
  return { sql: text, params };
}

function migrate(
  layer: QueryLayer,
  migrations: readonly Migration[] = CORE_MIGRATIONS,
): ReturnType<typeof runMigrations> {
  return runMigrations(
    layer,
    migrations,
    { clock: new FakeClock(APPLIED_AT) },
    never(),
  );
}

function insert(table: string, row: SqlParams): SqlStatement {
  const columns = Object.keys(row);
  return sql(
    `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map((column) => `@${column}`).join(", ")})`,
    row,
  );
}

function probe(version: number, name: string, table: string): Migration {
  return {
    version,
    name,
    statements: {
      sqlite: [`CREATE TABLE ${table} (x INTEGER) STRICT`],
      tsql: [`CREATE TABLE ${table} (x INT)`],
    },
  };
}

async function tableNames(layer: QueryLayer): Promise<string[]> {
  const rows = await layer.all(sql(LIST_TABLES[layer.dialect]), never());
  return rows.map((row) => String(row.name)).sort();
}

async function versions(layer: QueryLayer): Promise<readonly SqlRow[]> {
  return layer.all(
    sql(
      "SELECT version, name, applied_at FROM schema_migration ORDER BY version",
    ),
    never(),
  );
}

export function describeMigrationsContract(
  dialect: SqlDialect,
  emptyDatabase: () => Promise<QueryLayer>,
): void {
  describe(`the migrations on ${dialect}`, () => {
    it("upgrade the first release's schema to this one", async () => {
      const layer = await emptyDatabase();
      const previous = CORE_MIGRATIONS.filter(
        (migration) => migration.version <= FIRST_RELEASE_SCHEMA_VERSION,
      );
      await migrate(layer, previous);
      for (const [table, row] of RELEASED_ROWS) {
        await layer.run(insert(table, row), never());
      }

      const report = await migrate(layer);

      expect(report).toEqual({
        applied: CORE_MIGRATIONS.filter(
          (migration) => migration.version > FIRST_RELEASE_SCHEMA_VERSION,
        ).map((migration) => migration.version),
        unknown: [],
      });
      expect(await versions(layer)).toEqual(
        CORE_MIGRATIONS.map((migration) => ({
          version: migration.version,
          name: migration.name,
          applied_at: APPLIED_AT,
        })),
      );
      // The released rows are kept as they were; a sensor already in motion has no time yet, and
      // its next report starts it (migration 6, DRIFT-001-86).
      await expect(
        layer.all(
          sql(
            "SELECT device_id, kind, state, as_of, state_version, motion_since FROM device ORDER BY device_id",
          ),
          never(),
        ),
      ).resolves.toEqual(
        [DEVICE, MOVING_SENSOR].map((row) => ({
          device_id: row.device_id,
          kind: row.kind,
          state: row.state,
          as_of: row.as_of,
          state_version: row.state_version,
          motion_since: null,
        })),
      );
    });

    it("upgrade the last release's schema, and keep a row in every table as it was", async () => {
      const layer = await emptyDatabase();
      await migrate(
        layer,
        CORE_MIGRATIONS.filter(
          ({ version }) => version <= PREVIOUS_RELEASE_SCHEMA_VERSION,
        ),
      );
      const released = new Set(await tableNames(layer));
      const seeded: Record<string, SqlParams> = {};
      for (const [table, [full]] of Object.entries(ROWS)) {
        if (!released.has(table)) continue;
        const columns = await layer.all(
          sql(DESCRIBE_COLUMNS[dialect], { table }),
          never(),
        );
        const names = new Set(columns.map(({ name }) => String(name)));
        seeded[table] = Object.fromEntries(
          Object.entries(full).filter(([name]) => names.has(name)),
        );
      }
      Object.assign(seeded, DEPLOYED_ROWS);
      expect(Object.keys(seeded).sort()).toEqual(
        [...released].filter((table) => table !== "schema_migration").sort(),
      );
      for (const [table, row] of Object.entries(seeded))
        await layer.run(insert(table, row), never());

      await migrate(layer);

      for (const [table, row] of Object.entries(seeded)) {
        const kept = await layer.all(
          sql(`SELECT ${Object.keys(row).join(", ")} FROM ${table}`),
          never(),
        );
        // SQL Server gives a flag as true or false, and bytes come back as a plain array of them.
        const plain = kept.map((found) =>
          Object.fromEntries(
            Object.entries(found).map(([name, value]) => [
              name,
              typeof value === "boolean"
                ? Number(value)
                : value instanceof Uint8Array
                  ? Buffer.from(value)
                  : value,
            ]),
          ),
        );
        expect(plain, table).toEqual([row]);
      }
    });

    it("create every table with the expected columns, in order", async () => {
      const layer = await emptyDatabase();
      await migrate(layer);

      expect(await tableNames(layer)).toEqual(
        Object.keys(EXPECTED_TABLES).sort(),
      );
      for (const [table, columns] of Object.entries(EXPECTED_TABLES)) {
        const described = await layer.all(
          sql(DESCRIBE_COLUMNS[dialect], { table }),
          never(),
        );
        expect(
          described.map((row) => [row.name, row.required === 1]),
          table,
        ).toEqual(columns);
      }
    });

    it("apply nothing on a second run", async () => {
      const layer = await emptyDatabase();
      await migrate(layer);

      await expect(migrate(layer)).resolves.toEqual({
        applied: [],
        unknown: [],
      });
    });

    it("report the versions the code does not know, in order, and carry on", async () => {
      const layer = await emptyDatabase();
      await migrate(layer);
      for (const version of [99, 98]) {
        await layer.run(
          insert("schema_migration", {
            version,
            name: "from-a-newer-release",
            applied_at: APPLIED_AT,
          }),
          never(),
        );
      }

      await expect(migrate(layer)).resolves.toEqual({
        applied: [],
        unknown: [98, 99],
      });
    });

    it("refuse a schema_migration table of another shape", async () => {
      const layer = await emptyDatabase();
      await layer.run(
        sql("CREATE TABLE schema_migration (version TEXT, name TEXT)"),
        never(),
      );
      await layer.run(
        sql("INSERT INTO schema_migration (version, name) VALUES ('one', 'x')"),
        never(),
      );

      await expect(migrate(layer)).rejects.toThrow(
        "The table schema_migration holds a row of the wrong shape.",
      );
    });

    it("roll back a migration that fails part-way, then apply it once fixed", async () => {
      const layer = await emptyDatabase();
      const broken: Migration = {
        version: 2,
        name: "probe-two",
        statements: {
          sqlite: [
            "CREATE TABLE probe_two (x INTEGER) STRICT",
            "INSERT INTO no_such_table (x) VALUES (1)",
          ],
          tsql: [
            "CREATE TABLE probe_two (x INT)",
            "INSERT INTO no_such_table (x) VALUES (1)",
          ],
        },
      };
      const first = probe(1, "probe-one", "probe_one");

      await expect(migrate(layer, [first, broken])).rejects.toMatchObject({
        kind: "statement_failed",
      });
      expect(await tableNames(layer)).toEqual([
        "probe_one",
        "schema_migration",
      ]);

      await expect(
        migrate(layer, [first, probe(2, "probe-two", "probe_two")]),
      ).resolves.toEqual({ applied: [2], unknown: [] });
    });

    it("skip a migration that another start applied after this one looked", async () => {
      const layer = await emptyDatabase();
      let looked = false;
      // Lets another start migrate the moment this start has read the applied versions.
      const racing = new Proxy(layer, {
        get(target, property) {
          if (property === "all") {
            return async (...args: Parameters<QueryLayer["all"]>) => {
              const rows = await target.all(...args);
              if (!looked) {
                looked = true;
                await migrate(target);
              }
              return rows;
            };
          }
          const value: unknown = Reflect.get(target, property, target);
          return typeof value === "function"
            ? (value as (this: QueryLayer, ...args: unknown[]) => unknown).bind(
                target,
              )
            : value;
        },
      });

      await expect(migrate(racing)).resolves.toEqual({
        applied: [],
        unknown: [],
      });
      expect(looked).toBe(true);
      expect(await versions(layer)).toHaveLength(CORE_MIGRATIONS.length);
    });

    it("refuse a list with a gap before touching the database", async () => {
      const layer = await emptyDatabase();

      await expect(
        migrate(layer, [probe(2, "probe-two", "probe_two")]),
      ).rejects.toMatchObject({ kind: "statement_failed" });
      expect(await tableNames(layer)).toEqual([]);
    });

    it("refuse a recorded version that the code names differently", async () => {
      const layer = await emptyDatabase();
      await migrate(layer, [probe(1, "probe-one", "probe_one")]);

      await expect(
        migrate(layer, [probe(1, "probe-renamed", "probe_one")]),
      ).rejects.toThrow(
        "The database records migration 1 as probe-one, but this code names it probe-renamed.",
      );
    });

    it("store and return a full row, and a row of NULLs, in every table", async () => {
      const layer = await emptyDatabase();
      await migrate(layer);

      // Location comes first, so the device rows find their location.
      for (const [table, rows] of Object.entries(ROWS)) {
        for (const row of rows) {
          await layer.run(sql(`DELETE FROM ${table}`), never());
          await layer.run(insert(table, row), never());
          const columns = Object.keys(row).join(", ");
          await expect(
            layer.all(sql(`SELECT ${columns} FROM ${table}`), never()),
            table,
          ).resolves.toEqual([row]);
        }
      }
    });

    it("keep ids that differ only in case apart", async () => {
      const layer = await emptyDatabase();
      await migrate(layer);
      for (const id of ["grant-aa", "GRANT-AA"]) {
        await layer.run(
          insert("oidc_item", { model: "Grant", id, data: "{}" }),
          never(),
        );
      }

      await expect(
        layer.all(
          sql("SELECT id FROM oidc_item WHERE model = @model AND id = @id", {
            model: "Grant",
            id: "GRANT-AA",
          }),
          never(),
        ),
      ).resolves.toEqual([{ id: "GRANT-AA" }]);
    });

    it("refuse a device whose location does not exist", async () => {
      const layer = await emptyDatabase();
      await migrate(layer);

      await expect(
        layer.run(insert("device", DEVICE), never()),
      ).rejects.toMatchObject({ kind: "constraint_violated" });
    });

    it("keep one health snapshot row", async () => {
      const layer = await emptyDatabase();
      await migrate(layer);

      await expect(
        layer.run(
          insert("health_snapshot", { snapshot_id: 2, as_of: AS_OF }),
          never(),
        ),
      ).rejects.toMatchObject({ kind: "constraint_violated" });
    });

    it("refuse text in an integer column, so versions always compare as numbers", async () => {
      const layer = await emptyDatabase();
      await migrate(layer);

      await expect(
        layer.run(
          insert("location", { ...LOCATION, state_version: "seven" }),
          never(),
        ),
      ).rejects.toBeInstanceOf(QueryLayerError);
    });
  });
}
