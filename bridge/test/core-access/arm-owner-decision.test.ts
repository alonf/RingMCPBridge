import { randomBytes } from "node:crypto";
import { expect, it, vi } from "vitest";
import { Control } from "../../src/core/managers/control/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import { Secret } from "../../src/utilities/security/index.ts";
import { describeStoreMatrix } from "../support/index.ts";

describeStoreMatrix("owner approval for Arm Home", (backend) => {
  it("binds the owner, rejects decline and expiry, and permanently invalidates a changed source mode", async () => {
    const store = await backend.emptyDatabase();
    const clock = new FakeClock(1_000);
    const signal = new AbortController().signal;
    const key = new Secret(randomBytes(32).toString("base64"));
    const caller = { owner: "owner", client: "agent" };
    let mode: "disarmed" | "home" | "away" = "away";
    const send = vi.fn(() => Promise.resolve("done" as const));
    const session = {
      keyId: "fixture-key",
      supportsControl: () => true,
      sendControl: send,
    };
    const control = new Control({
      store,
      clock,
      secrets: {
        read: () => Promise.resolve({ kind: "found", value: key }),
        write: () => Promise.reject(new Error("unexpected key write")),
      },
      session: () => session,
      allowance: () => ({ allowed: true }),
      publicUrl: "https://bridge.example.test",
      household: () => Promise.resolve({ mode, zone: "UTC", name: "Cottage" }),
    });
    const prepare = async (
      execution: "interactive" | "automatic" = "interactive",
    ) => {
      const { data } = await control.prepare(
        caller,
        "loc",
        "arm_home",
        execution,
        signal,
      );
      if (!("token" in data))
        throw new Error("Expected an interactive confirmation.");
      const id =
        data.confirmation_url &&
        new URL(data.confirmation_url).pathname.split("/").pop();
      return { token: data.token, id: id ?? "" };
    };
    const confirm = (token: string) =>
      control.confirm(caller, token, () => Promise.resolve(true), signal);
    try {
      await runMigrations(store, CORE_MIGRATIONS, { clock }, signal);
      const declined = await prepare("automatic");
      expect(
        await control.decide(declined.id, "another owner", true, signal),
      ).toBe(false);
      expect(
        await control.decide(declined.id, caller.owner, false, signal),
      ).toBe(true);
      expect(
        await control.decide(declined.id, caller.owner, true, signal),
      ).toBe(false);
      await expect(confirm(declined.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });

      const expired = await prepare();
      expect(await control.decide(expired.id, caller.owner, true, signal)).toBe(
        true,
      );
      await clock.advance(120_000);
      await expect(confirm(expired.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });

      const changed = await prepare();
      expect(await control.decide(changed.id, caller.owner, true, signal)).toBe(
        true,
      );
      mode = "disarmed";
      await expect(confirm(changed.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });
      mode = "away";
      await expect(confirm(changed.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });

      mode = "disarmed";
      const ordinary = await prepare();
      mode = "away";
      await expect(confirm(ordinary.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });
      mode = "disarmed";
      await expect(confirm(ordinary.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });
      expect(send).not.toHaveBeenCalled();
      const held = Promise.withResolvers<"done">();
      const started = Promise.withResolvers<undefined>();
      send.mockImplementationOnce(() => {
        started.resolve(undefined);
        return held.promise;
      });
      const slow = await prepare();
      const result = confirm(slow.token);
      let timedOut = false;
      const timeout = expect(result)
        .rejects.toMatchObject({ code: "TIMEOUT" })
        .then(() => {
          timedOut = true;
        });
      await started.promise;
      await clock.advance(59999);
      expect(timedOut).toBe(false);
      await clock.advance(1);
      await timeout;
      held.resolve("done");
      await expect(confirm(slow.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });
      expect(send).toHaveBeenCalledTimes(1);
    } finally {
      await store.close();
    }
  });
});
