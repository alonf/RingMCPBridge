// What the outbox store and the recording journal write in the same way (iteration 005, R01): an
// event's row, and the recovery batch that is open while it is written. Both work on a session of
// the caller's transaction, so a failure keeps neither.
import { randomUUID } from "node:crypto";
import type {
  SqlSession,
  SqlStatement,
} from "../../../utilities/query-layer/index.ts";
import { OutboxStoreError } from "./outbox-store-error.ts";

/** A message body: JSON-ready data in the link contract's field names. */
export type OutboxBody = Readonly<Record<string, unknown>>;

/** An event to write. */
export interface EventRow {
  readonly eventId: string;
  readonly body: OutboxBody;
  readonly createdAt: number;
  /** Ring's signed callback came so late that the core must not push the event as live. */
  readonly delayed?: boolean;
}

/** An event about the batch itself. It is made from the batch's ID, so that repeating it adds none. */
export type BatchReport = (batchId: string) => {
  readonly eventId: string;
  readonly body: OutboxBody;
};

function statement(
  sql: string,
  params: SqlStatement["params"] = {},
): SqlStatement {
  return { sql, params };
}

/** Whether a message with this id waits for its ack. */
export async function isWaiting(
  session: SqlSession,
  messageId: string,
  signal: AbortSignal,
): Promise<boolean> {
  const row = await session.get(
    statement("SELECT message_id FROM outbox WHERE message_id = @messageId", {
      messageId,
    }),
    signal,
  );
  return row !== undefined;
}

/** The open recovery batch, if there is one. */
export async function currentBatch(
  session: SqlSession,
  signal: AbortSignal,
): Promise<string | undefined> {
  const row = await session.get(
    statement("SELECT batch_id FROM recovery_batch WHERE slot = 1"),
    signal,
  );
  if (row === undefined) return undefined;
  if (typeof row.batch_id !== "string") {
    throw new OutboxStoreError(
      "unavailable",
      "The outbox holds a recovery batch this store did not write.",
    );
  }
  return row.batch_id;
}

/** The open recovery batch, or a new one. */
export async function openBatch(
  session: SqlSession,
  signal: AbortSignal,
): Promise<string> {
  await session.run(
    statement(
      "INSERT INTO recovery_batch (slot, batch_id) VALUES (1, @batchId) ON CONFLICT (slot) DO NOTHING",
      { batchId: randomUUID() },
    ),
    signal,
  );
  const batchId = await currentBatch(session, signal);
  if (batchId === undefined) {
    throw new OutboxStoreError(
      "unavailable",
      "The recovery batch could not be opened.",
    );
  }
  return batchId;
}

/** Writes an event's row. While a recovery batch is open, the event carries its ID. */
export async function insertEvent(
  session: SqlSession,
  event: EventRow,
  signal: AbortSignal,
): Promise<void> {
  const batchId = await currentBatch(session, signal);
  await session.run(
    statement(
      "INSERT INTO outbox (message_id, kind, body, created_at) VALUES (@eventId, 'event', @body, @createdAt)",
      {
        eventId: event.eventId,
        body: JSON.stringify(withRecovery(event, batchId)),
        createdAt: event.createdAt,
      },
    ),
    signal,
  );
}

/** Writes a report in the open batch, or in a new one. One that still waits is not written twice. */
export async function insertReport(
  session: SqlSession,
  report: BatchReport,
  createdAt: number,
  signal: AbortSignal,
): Promise<void> {
  const event = report(await openBatch(session, signal));
  if (await isWaiting(session, event.eventId, signal)) return;
  await insertEvent(session, { ...event, createdAt }, signal);
}

function withRecovery(event: EventRow, batchId: string | undefined) {
  const { body, delayed } = event;
  if (batchId === undefined) return body;
  const data = typeof body.data === "object" ? body.data : {};
  const recovery = { batch_id: batchId, ...(delayed && { delayed }) };
  return { ...body, data: { ...data, recovery } };
}
