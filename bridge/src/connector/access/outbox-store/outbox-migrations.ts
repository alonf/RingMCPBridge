// The schema of the connector's own SQLite file (DS3, CD map v3 Outbox Store). It lives on SQLite
// only. A new migration goes at the end; a released one is never edited or removed (DS5).
//
// - `outbox`: one row per message not yet acked. `seq` is SQLite's row id, so rows come back in the
//   order they were written. `kind` has no CHECK, so a later release can add kinds (events and
//   `catchup_done` in iteration 002) without rebuilding the table. Times are UTC milliseconds.
// - `state_counter`: one row, the last `state_version` handed out (PT-30).
// - `catchup_mark` (migration 3): the newest Ring event written, where the catch-up resumes.
import type { Migration } from "../../../utilities/query-layer/index.ts";

export const OUTBOX_MIGRATIONS: readonly Migration<"sqlite">[] = [
  {
    version: 1,
    name: "outbox-and-state-counter",
    statements: {
      sqlite: [
        `CREATE TABLE outbox (
          seq INTEGER NOT NULL,
          message_id TEXT NOT NULL,
          kind TEXT NOT NULL,
          body TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          sent_at INTEGER,
          CONSTRAINT outbox_pk PRIMARY KEY (seq),
          CONSTRAINT outbox_message_id_uq UNIQUE (message_id)
        ) STRICT`,
        `CREATE TABLE state_counter (
          counter_id INTEGER NOT NULL,
          last_version INTEGER NOT NULL,
          CONSTRAINT state_counter_pk PRIMARY KEY (counter_id),
          CONSTRAINT state_counter_single_row CHECK (counter_id = 1)
        ) STRICT`,
        "INSERT INTO state_counter (counter_id, last_version) VALUES (1, 0)",
      ],
    },
  },
  // Migration 2 (T043): what an event's resend needs. `attempts` counts how often a message was
  // sent in this session, and `due_at` is when it is sent again without an ack. Only events use
  // them; the state messages keep their fixed resend time. Additive: a column with a default and
  // a nullable column, so the release before still runs on this file (DS5).
  {
    version: 2,
    name: "event-resend",
    statements: {
      sqlite: [
        "ALTER TABLE outbox ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE outbox ADD COLUMN due_at INTEGER",
      ],
    },
  },
  // Migration 3 (T053): the catch-up mark, one row: the time of the newest Ring event the home has
  // written to the outbox, in UTC milliseconds. After a gap, Ring's history is read from it. It
  // only moves forward. Additive: one new table, so the release before still runs on this file.
  {
    version: 3,
    name: "catchup-mark",
    statements: {
      sqlite: [
        `CREATE TABLE catchup_mark (
          mark_id INTEGER NOT NULL,
          last_event_at INTEGER NOT NULL,
          CONSTRAINT catchup_mark_pk PRIMARY KEY (mark_id),
          CONSTRAINT catchup_mark_single_row CHECK (mark_id = 1)
        ) STRICT`,
      ],
    },
  },
  {
    version: 4,
    name: "camera-history-checkpoints",
    statements: {
      sqlite: [
        `CREATE TABLE camera_history_checkpoint (
          camera_id TEXT PRIMARY KEY NOT NULL,
          scanned_at INTEGER NOT NULL
        ) STRICT`,
        // A legacy push may have advanced past unseen events. Replay the bounded window on upgrade.
        "UPDATE catchup_mark SET last_event_at = 0",
      ],
    },
  },
  {
    version: 5,
    name: "last-household-event-rules",
    statements: {
      sqlite: [
        "CREATE TABLE home_event_rules (id INTEGER PRIMARY KEY CHECK(id=1), rules TEXT NOT NULL) STRICT",
      ],
    },
  },
  {
    version: 6,
    name: "executed-arm-commands",
    statements: {
      sqlite: [
        "CREATE TABLE executed_arm (command_id TEXT PRIMARY KEY NOT NULL, outcome TEXT NOT NULL) STRICT",
      ],
    },
  },
  {
    version: 7,
    name: "camera-light-deadlines",
    statements: {
      sqlite: [
        "CREATE TABLE light_auto_off (location_id TEXT NOT NULL, device_id TEXT NOT NULL, due_at INTEGER NOT NULL, command_id TEXT NOT NULL, PRIMARY KEY(location_id,device_id)) STRICT",
        "CREATE INDEX light_auto_off_due ON light_auto_off(due_at)",
      ],
    },
  },
  {
    version: 8,
    name: "light-off-cancellation",
    statements: {
      sqlite: ["ALTER TABLE light_auto_off ADD cancelling_id TEXT NULL"],
    },
  },
  // Migration 9 (iteration 005, R01): what recovery from Ring's histories must remember after the
  // outbox row is gone. Additive: new tables only, so the release before still runs on this file.
  // - `source_observation`: each callback and each official recording the home has used, and the
  //   bridge event it belongs to. The keys are hashes; Ring's own ids stay in the sealed link file.
  //   A recording that is held keeps its subtype too, because Ring may not list it again.
  // - `official_history_progress`: how far each paired camera's official history was read.
  // - `recovery_batch`: the open batch, at most one. Its ID becomes the marker's `message_id`.
  // - `camera_event_seen`: camera events already queued, and the camera, kind and Ring's own ID of
  //   every event listed or queued, so that a reread of the community history does not queue them
  //   again.
  // - `camera_reread`: how far back a camera's community history may be read again, and the hash of
  //   the household, pairing and rules for which that holds.
  // - `pairing_in_force`: since when each pairing has answered for its camera. `pairings_noted` says
  //   that this was noted at least once.
  // - `earlier_event_rules`: the household rules that held until a time, for two days.
  {
    version: 9,
    name: "recording-observations-and-recovery-batch",
    statements: {
      sqlite: [
        `CREATE TABLE source_observation (
          source_key TEXT NOT NULL,
          source TEXT NOT NULL,
          route_key TEXT NOT NULL,
          kind TEXT NOT NULL,
          lens TEXT,
          started_at INTEGER NOT NULL,
          ended_at INTEGER NOT NULL,
          outcome TEXT NOT NULL,
          event_id TEXT,
          sub_type TEXT,
          expires_at INTEGER NOT NULL,
          CONSTRAINT source_observation_pk PRIMARY KEY (source_key)
        ) STRICT`,
        "CREATE INDEX source_observation_route ON source_observation(route_key, kind, started_at)",
        "CREATE INDEX source_observation_expiry ON source_observation(expires_at)",
        `CREATE TABLE official_history_progress (
          route_key TEXT NOT NULL,
          kind TEXT NOT NULL,
          scanned_to INTEGER NOT NULL,
          CONSTRAINT official_history_progress_pk PRIMARY KEY (route_key, kind)
        ) STRICT`,
        `CREATE TABLE recovery_batch (
          slot INTEGER NOT NULL,
          batch_id TEXT NOT NULL,
          CONSTRAINT recovery_batch_pk PRIMARY KEY (slot),
          CONSTRAINT recovery_batch_single_row CHECK (slot = 1)
        ) STRICT`,
        `CREATE TABLE camera_event_seen (
          event_id TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          CONSTRAINT camera_event_seen_pk PRIMARY KEY (event_id)
        ) STRICT`,
        "CREATE INDEX camera_event_seen_expiry ON camera_event_seen(expires_at)",
        `CREATE TABLE camera_reread (
          camera_id TEXT NOT NULL,
          settings TEXT NOT NULL,
          since INTEGER NOT NULL,
          read_to INTEGER NOT NULL,
          CONSTRAINT camera_reread_pk PRIMARY KEY (camera_id)
        ) STRICT`,
        `CREATE TABLE pairing_in_force (
          camera_key TEXT NOT NULL,
          active_from INTEGER NOT NULL,
          since INTEGER NOT NULL,
          CONSTRAINT pairing_in_force_pk PRIMARY KEY (camera_key)
        ) STRICT`,
        `CREATE TABLE pairings_noted (
          slot INTEGER NOT NULL,
          CONSTRAINT pairings_noted_pk PRIMARY KEY (slot),
          CONSTRAINT pairings_noted_single_row CHECK (slot = 1)
        ) STRICT`,
        `CREATE TABLE earlier_event_rules (
          until INTEGER NOT NULL,
          rules TEXT NOT NULL,
          CONSTRAINT earlier_event_rules_pk PRIMARY KEY (until)
        ) STRICT`,
      ],
    },
  },
];
