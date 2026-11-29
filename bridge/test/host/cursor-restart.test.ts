import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { getEventsTool } from "../../src/contract/index.ts";
import { STANDARD_LOCATION_ID } from "../scenarios/index.ts";
import {
  connectOverHttp,
  type ConnectedClient,
} from "../support/mcp-client.ts";
import { freePort } from "./core-fixture.ts";
import { linkAgent } from "./link-agent.ts";

async function boot(file: string, port: number) {
  const child = fork(
    new URL("./restart-core-fixture.ts", import.meta.url),
    [file, String(port)],
    {
      execArgv: [],
      stdio: ["ignore", "ignore", "inherit", "ipc"],
    },
  );
  const exited = once(child, "exit");
  async function kill() {
    child.kill("SIGKILL");
    await exited;
  }
  try {
    const notification: unknown[] = await Promise.race([
      once(child, "message", { signal: AbortSignal.timeout(15000) }),
      exited,
    ]);
    expect(notification[0]).toBe("ready");
  } catch (error) {
    await kill();
    throw error;
  }
  return {
    kill,
    append: async (id: string) => {
      const committed = once(child, "message", {
        signal: AbortSignal.timeout(5000),
      });
      child.send(id);
      expect((await committed)[0]).toBe(id);
    },
  };
}

async function page(reader: ConnectedClient, limit: number, cursor?: string) {
  const result = await reader.client.callTool({
    name: "get_events",
    arguments: { location_id: STANDARD_LOCATION_ID, limit, cursor },
  });
  expect(result.isError).not.toBe(true);
  return getEventsTool.reply.parse(result.structuredContent).data;
}

it("two readers pull every missed event once from different saved cursors after an abrupt core restart", async () => {
  const folder = await mkdtemp(join(tmpdir(), "ring-cursor-restart-"));
  const file = join(folder, "core.sqlite");
  const port = await freePort();
  const endpoint = new URL(`http://127.0.0.1:${String(port)}/mcp`);
  const readers: ConnectedClient[] = [];
  let core: Awaited<ReturnType<typeof boot>> | undefined;
  const connect = async (accessToken: string) => {
    const reader = await connectOverHttp(endpoint, { accessToken });
    readers.push(reader);
    return reader;
  };
  try {
    core = await boot(file, port);
    const tokens = [];
    for (const id of ["reader-a", "reader-b"]) {
      tokens.push(
        await linkAgent(endpoint, `https://${id}.example.test/callback`),
      );
    }
    await core.append("one");
    await core.append("two");
    await core.append("three");
    const checkpoints = [];
    for (const [i, token] of tokens.entries()) {
      checkpoints.push(await page(await connect(token), i + 1));
    }
    expect(checkpoints.map((p) => p.events.map((e) => e.event_id))).toEqual([
      ["one"],
      ["one", "two"],
    ]);
    await core.append("before-crash");
    // Both server-side marks advance on read. Simulate replies lost before the
    // clients process them, so ignoring the clients' saved cursors would lose events.
    for (const reader of readers) {
      const lostReply = await page(reader, 10);
      expect(lostReply.events.at(-1)?.event_id).toBe("before-crash");
    }
    await core.kill();
    core = undefined;
    await Promise.all(readers.splice(0).map((reader) => reader.close()));
    core = await boot(file, port);
    await core.append("after-restart");
    const expected = ["one", "two", "three", "before-crash", "after-restart"];
    for (const [i, token] of tokens.entries()) {
      const saved = checkpoints[i];
      if (!saved) throw new Error("Missing reader checkpoint");
      const seen = saved.events.map((event) => event.event_id);
      const reader = await connect(token);
      let cursor = saved.next_cursor;
      // Read one per page to exercise every resume point, including the empty tail.
      for (let n = seen.length; n < expected.length; n++) {
        const next = await page(reader, 1, cursor);
        expect(next.events).toHaveLength(1);
        seen.push(...next.events.map((event) => event.event_id));
        cursor = next.next_cursor;
      }
      expect((await page(reader, 1, cursor)).events).toEqual([]);
      expect(seen.length - new Set(seen).size).toBe(0);
      expect(seen).toEqual(expected);
    }
  } finally {
    try {
      await Promise.allSettled(readers.map((reader) => reader.close()));
      await core?.kill();
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  }
}, 60000);
