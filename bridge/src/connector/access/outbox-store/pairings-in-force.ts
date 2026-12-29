// Since when each camera's pairing has answered for it at this home (iteration 005, RW). Its start in
// the settings can lie further back: until the home runs with a new pairing, the camera's community
// events were told, and its official history must not tell those presses again.
import { createHash } from "node:crypto";
import type {
  SqlRow,
  SqlSession,
  SqlStatement,
} from "../../../utilities/query-layer/index.ts";

/** A pairing as the settings name it. */
export interface NamedPairing {
  /** What tells this camera and its account apart from any other. Only its hash is kept. */
  readonly camera: readonly string[];
  readonly activeFrom: number;
}

interface NotedPairing {
  readonly activeFrom: number;
  readonly since: number;
}

/**
 * Notes the pairings the home runs with now, and gives for each, in their order, since when it has
 * been in force. The first time ever, every pairing counts as in force since always: the release
 * before kept no note, and it told a paired camera's presses from their callbacks alone.
 */
export async function notePairings(
  session: SqlSession,
  pairings: readonly NamedPairing[],
  startedAt: number,
  signal: AbortSignal,
): Promise<readonly number[]> {
  const isFirst = !(await session.get(
    statement("SELECT 1 AS noted FROM pairings_noted"),
    signal,
  ));
  const rows = await session.all(
    statement("SELECT camera_key, active_from, since FROM pairing_in_force"),
    signal,
  );
  const known = new Map(rows.map(notedIn));
  const noted = pairings.map(({ camera, activeFrom }) => {
    const key = keyOf(camera);
    const before = known.get(key);
    const since = before
      ? sinceAfter(before, activeFrom, startedAt)
      : isFirst
        ? 0
        : startedAt;
    return { key, activeFrom, since };
  });
  await session.run(statement("DELETE FROM pairing_in_force"), signal);
  for (const pairing of noted)
    await session.run(
      statement(
        `INSERT INTO pairing_in_force (camera_key, active_from, since) VALUES (@key, @activeFrom, @since)
         ON CONFLICT (camera_key) DO UPDATE SET active_from = excluded.active_from, since = excluded.since`,
        pairing,
      ),
      signal,
    );
  await session.run(
    statement(
      "INSERT INTO pairings_noted (slot) VALUES (1) ON CONFLICT (slot) DO NOTHING",
    ),
    signal,
  );
  return noted.map(({ since }) => since);
}

// With another start, the pairing still answered from its earlier start on, if that had come.
function sinceAfter(
  before: NotedPairing,
  activeFrom: number,
  startedAt: number,
): number {
  if (before.activeFrom === activeFrom) return before.since;
  return Math.min(startedAt, Math.max(before.since, before.activeFrom));
}

function notedIn(row: SqlRow): [string, NotedPairing] {
  return [
    String(row.camera_key),
    { activeFrom: Number(row.active_from), since: Number(row.since) },
  ];
}

function keyOf(camera: readonly string[]): string {
  return createHash("sha256").update(JSON.stringify(camera)).digest("hex");
}

function statement(
  sql: string,
  params: SqlStatement["params"] = {},
): SqlStatement {
  return { sql, params };
}
