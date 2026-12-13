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
      notice: () => Promise.resolve("failed"),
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
      const prompt = await prepare("automatic");
      const retry = (token: string, home = "loc", automatic = true) =>
        control.prepare(
          caller,
          home,
          "arm_home",
          automatic ? "automatic" : "interactive",
          signal,
          () => Promise.resolve(true),
          { token, action: "accept" },
        );
      const rejected = { code: "CONFIRMATION_INVALID" };
      await expect(retry(prompt.token, "other")).rejects.toMatchObject(
        rejected,
      );
      await expect(retry(prompt.token, "loc", false)).rejects.toMatchObject(
        rejected,
      );
      await expect(retry(prompt.token + "x")).rejects.toMatchObject(rejected);
      await expect(retry(prompt.token)).resolves.toMatchObject({
        data: { status: "awaiting_confirmation", token: prompt.token },
      });
      mode = "disarmed";
      await expect(retry(prompt.token)).rejects.toMatchObject(rejected);
      mode = "away";
      await expect(retry(prompt.token)).rejects.toMatchObject(rejected);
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
      await expect(retry(declined.token)).rejects.toMatchObject({
        code: "HUMAN_DECLINED",
      });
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
      mode = "away";
      const approved = await prepare();
      expect(
        await control.decide(approved.id, caller.owner, true, signal),
      ).toBe(true);
      await expect(retry(approved.token, "loc", false)).resolves.toMatchObject({
        data: { status: "executed", outcome: "done" },
      });
      await expect(retry(approved.token, "loc", false)).rejects.toMatchObject(
        rejected,
      );
      expect(send).toHaveBeenCalledTimes(2);
    } finally {
      await store.close();
    }
  });
});

describeStoreMatrix("automatic arm notices", (backend) => {
  it.each([
    ["failed", "accepted"],
    ["accepted", "failed"],
    ["failed", "failed"],
  ] as const)(
    "keeps the command independent of advance %s and outcome %s",
    async (advance, after) => {
      const store = await backend.emptyDatabase();
      const clock = new FakeClock(1_000);
      const signal = new AbortController().signal;
      const key = new Secret(randomBytes(32).toString("base64"));
      const order: string[] = [];
      const reports: { summary: string; data: object }[] = [];
      const send = vi.fn(() => {
        order.push("send");
        return Promise.resolve("done" as const);
      });
      const session = {
        keyId: "fixture-key",
        supportsControl: () => true,
        sendControl: send,
      };
      const control = new Control({
        store,
        clock,
        publicUrl: "https://bridge.example.test",
        secrets: {
          read: () => Promise.resolve({ kind: "found", value: key }),
          write: () => Promise.reject(new Error("unexpected key write")),
        },
        session: () => session,
        allowance: () => ({ allowed: true }),
        household: () =>
          Promise.resolve({ mode: "disarmed", zone: "UTC", name: "Cottage" }),
        notice: (notice) => {
          order.push(notice.kind);
          if (notice.kind === "control.arm_advance")
            return advance === "failed"
              ? Promise.reject(new Error("offline"))
              : Promise.resolve(advance);
          reports.push(notice);
          return Promise.resolve(after);
        },
      });
      try {
        await runMigrations(store, CORE_MIGRATIONS, { clock }, signal);
        const { data } = await control.prepare(
          { owner: "owner", client: "agent" },
          "loc",
          "arm_away",
          "automatic",
          signal,
          () => Promise.resolve(true),
        );
        expect(order).toEqual([
          "control.arm_advance",
          "send",
          "control.arm_outcome",
        ]);
        expect(data).toMatchObject({
          status: "executed",
          outcome: "done",
          advance_notice: advance,
          outcome_notice: after,
        });
        if (!("command_id" in data)) throw new Error("missing command id");
        expect(reports[0]?.data).toMatchObject({
          command_id: data.command_id,
          advance_notice: advance,
          outcome: "done",
        });
        if (advance === "failed")
          expect(reports[0]?.summary).toContain("failed");
        expect(
          await store.get(
            {
              sql: "SELECT execution_mode,advance_notice_at,outcome_notice_at,advance_notice,outcome_notice,outcome FROM control_command WHERE command_id=@id",
              params: { id: data.command_id },
            },
            signal,
          ),
        ).toMatchObject({
          advance_notice: advance,
          outcome_notice: after,
          execution_mode: "automatic",
          advance_notice_at: clock.now(),
          outcome_notice_at: clock.now(),
          outcome: "done",
        });
      } finally {
        await store.close();
      }
    },
  );
});

describeStoreMatrix("automatic arm dispatch guards", (backend) => {
  it("preserves a fast acknowledgement, rechecks authority and mode, and charges only execution", async () => {
    const store = await backend.emptyDatabase();
    const clock = new FakeClock(1000);
    const signal = new AbortController().signal;
    const key = new Secret(randomBytes(32).toString("base64"));
    let mode: "away" | "disarmed" = "disarmed";
    let authorized = true;
    let limited = false;
    const allow = vi.fn(() =>
      limited
        ? { allowed: false as const, retryAfterS: 20 }
        : { allowed: true as const },
    );
    const physical = vi.fn();
    const noReply = Promise.withResolvers<undefined>();
    let loseReply = false;
    const notices: object[] = [];
    const session = {
      keyId: "fixture-key",
      supportsControl: () => true,
      sendControl: async (
        _command: unknown,
        check: () => Promise<boolean>,
        current: () => boolean,
      ) => {
        if (!(await check()) || !current()) return "not_done" as const;
        physical();
        if (loseReply) {
          noReply.resolve(undefined);
          return new Promise<"done">(() => undefined);
        }
        return "done" as const;
      },
    };
    const began = Promise.withResolvers<undefined>();
    let attempts = 0;
    const control = new Control({
      store,
      clock,
      publicUrl: "https://bridge.example.test",
      secrets: {
        read: () => Promise.resolve({ kind: "found", value: key }),
        write: () => Promise.reject(new Error("unexpected key write")),
      },
      session: () => session,
      allowance: allow,
      household: () => Promise.resolve({ mode, zone: "UTC", name: "Cottage" }),
      notice: (notice, _signal, accepted) => {
        notices.push(notice.data);
        if (notice.kind === "control.arm_outcome")
          return Promise.resolve("unconfirmed");
        attempts++;
        if (attempts === 1) {
          accepted();
          began.resolve(undefined);
          return new Promise<never>(() => undefined);
        }
        if (attempts === 2) mode = "away";
        if (attempts === 3) authorized = false;
        return Promise.resolve("accepted");
      },
    });
    const request = (execution: "interactive" | "automatic") =>
      control.prepare(
        { owner: "owner", client: "agent" },
        "loc",
        "arm_home",
        execution,
        signal,
        () => Promise.resolve(authorized),
      );
    try {
      await runMigrations(store, CORE_MIGRATIONS, { clock }, signal);
      await request("interactive");
      expect(allow).not.toHaveBeenCalled();
      limited = true;
      await expect(request("automatic")).rejects.toMatchObject({
        code: "RATE_LIMITED",
      });
      expect(attempts).toBe(0);
      limited = false;
      const first = request("automatic");
      await began.promise;
      await clock.advance(2000);
      await expect(first).resolves.toMatchObject({
        data: {
          advance_notice: "accepted",
          outcome: "done",
          outcome_notice: "unconfirmed",
        },
      });
      await expect(request("automatic")).resolves.toMatchObject({
        data: { outcome: "not_done" },
      });
      mode = "disarmed";
      await expect(request("automatic")).resolves.toMatchObject({
        data: { outcome: "not_done" },
      });
      expect(physical).toHaveBeenCalledTimes(1);
      authorized = true;
      loseReply = true;
      const slow = request("automatic");
      await noReply.promise;
      await clock.advance(60000);
      await expect(slow).resolves.toMatchObject({
        data: {
          outcome: "unknown",
          advance_notice: "accepted",
          outcome_notice: "unconfirmed",
        },
      });
      expect(notices.at(-1)).toMatchObject({ outcome: "unknown" });
      const acknowledgements = await store.all(
        {
          sql: "SELECT action,result FROM audit_entry WHERE kind='notice' ORDER BY seq",
          params: {},
        },
        signal,
      );
      expect(acknowledgements.slice(-2)).toEqual([
        { action: "advance_notice", result: "accepted" },
        { action: "outcome_notice", result: "unconfirmed" },
      ]);
      expect(physical).toHaveBeenCalledTimes(2);
    } finally {
      await store.close();
    }
  });
});
