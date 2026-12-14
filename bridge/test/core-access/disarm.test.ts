import { randomBytes, randomInt } from "node:crypto";
import { expect, it, vi } from "vitest";
import {
  Control,
  DisarmPolicy,
} from "../../src/core/managers/control/index.ts";
import { FakeClock } from "../../src/utilities/clock/index.ts";
import {
  CORE_MIGRATIONS,
  runMigrations,
} from "../../src/utilities/query-layer/index.ts";
import { Secret } from "../../src/utilities/security/index.ts";
import { describeStoreMatrix } from "../support/index.ts";

describeStoreMatrix("Disarm owner authorization", (backend) => {
  it("persists lockout, cancels across boot and consumes only one approved command", async () => {
    const store = await backend.emptyDatabase();
    const signal = new AbortController().signal;
    const clock = new FakeClock(Date.UTC(2026, 11, 1));
    const caller = { owner: "owner", client: "agent" };
    const pin = String(randomInt(100000, 1000000));
    const key = new Secret(randomBytes(32).toString("base64"));
    let hash: Secret<string> | undefined;
    const secrets = {
      read: (name: string) =>
        Promise.resolve(
          name === "plan-token-key"
            ? { kind: "found" as const, value: key }
            : hash
              ? { kind: "found" as const, value: hash }
              : { kind: "missing" as const },
        ),
      write: (name: string, value: Secret<string>) => {
        expect(name).toBe("pin-hash");
        hash = value;
        return Promise.resolve();
      },
    };
    const sent = vi.fn();
    const locked = vi
      .fn<(notice: { id: string; home: string; at: number }) => Promise<void>>()
      .mockResolvedValue(undefined);
    const reportFailure = vi.fn();
    const session = {
      keyId: "test",
      supportsControl: () => true,
      sendControl: async (command: unknown, check: () => Promise<boolean>) => {
        if (!(await check())) return "not_done" as const;
        sent(command);
        return "done" as const;
      },
    };
    const options = {
      store,
      clock,
      secrets,
      session: () => session,
      allowance: () => ({ allowed: true as const }),
      publicUrl: "https://example.test",
      household: () =>
        Promise.resolve({
          mode: "away" as const,
          zone: "UTC",
          name: "Home",
        }),
    };
    const boot = () => {
      const disarm = new DisarmPolicy(
        store,
        secrets,
        clock,
        locked,
        reportFailure,
      );
      return { disarm, control: new Control({ ...options, disarm }) };
    };
    let instance = boot();
    let allowed = true;
    const check = (needsControl?: boolean) =>
      Promise.resolve(needsControl === true && allowed);
    const prepare = async (control = instance.control) => {
      const { data } = await control.prepare(
        caller,
        "loc",
        "disarm",
        "interactive",
        signal,
        check,
      );
      if (!("token" in data) || !data.confirmation_url)
        throw new Error("No owner prompt");
      return {
        id: new URL(data.confirmation_url).pathname.split("/").at(-1) ?? "",
        token: data.token,
      };
    };
    const confirm = (token: string) =>
      instance.control.prepare(
        caller,
        "loc",
        "disarm",
        "interactive",
        signal,
        check,
        { token, action: "accept" },
      );
    const submit = (id: string, value: string) =>
      instance.control.decide(id, caller.owner, true, signal, value);
    try {
      await runMigrations(store, CORE_MIGRATIONS, { clock }, signal);
      const disabled = { code: "ACTION_DISABLED" };
      await expect(prepare(new Control(options))).rejects.toMatchObject(
        disabled,
      );
      await expect(prepare()).rejects.toMatchObject(disabled);
      await instance.disarm.setPin(caller.owner, pin, signal);
      const parsed = JSON.parse(hash?.reveal() ?? "{}") as Record<
        string,
        unknown
      >;
      expect(parsed).toMatchObject({
        algorithm: "scrypt",
        cost: 131072,
      });
      expect(parsed.salt).toEqual(expect.any(String));
      expect(parsed.digest).toEqual(expect.any(String));
      expect(Object.keys(parsed).sort()).toEqual([
        "algorithm",
        "cost",
        "digest",
        "parallelism",
        "revision",
        "salt",
        "width",
      ]);
      await expect(prepare()).rejects.toMatchObject(disabled);
      await instance.disarm.setEnabled(caller.owner, "loc", true, signal);
      await expect(
        instance.control.prepare(
          caller,
          "loc",
          "disarm",
          "automatic",
          signal,
          check,
        ),
      ).rejects.toMatchObject(disabled);
      const first = await prepare();
      expect(
        await instance.control.decide(first.id, "other", true, signal, pin),
      ).toBe(false);
      await expect(
        instance.control.confirm(caller, first.token, check, signal),
      ).rejects.toMatchObject({ code: "CONFIRMATION_INVALID" });
      expect(await submit(first.id, "")).toBe("invalid_pin");
      expect(await submit(first.id, "1".repeat(65))).toBe("invalid_pin");
      const approve = (value: string) =>
        instance.disarm.approve(first.id, caller.owner, "loc", value, signal);
      // Start both calls before the first verifier read can finish.
      expect(await Promise.all([approve("000000"), approve(pin)])).toEqual([
        { remaining: 4 },
        "busy",
      ]);
      expect(
        await instance.control.ownerRequest(first.id, caller.owner, signal),
      ).toMatchObject({ disarm: true });
      expect(await submit(first.id, pin)).toBe(true);
      instance = boot();
      expect(
        await instance.control.ownerRequest(first.id, caller.owner, signal),
      ).toBeUndefined();
      await expect(
        instance.control.confirm(caller, first.token, check, signal),
      ).rejects.toMatchObject({ code: "CONFIRMATION_INVALID" });
      const next = await prepare();
      for (const remaining of [4, 3, 2, 1])
        expect(await submit(next.id, "000000")).toMatchObject({ remaining });
      instance = boot();
      const fifth = await prepare();
      locked.mockRejectedValueOnce(new Error("Lease changed"));
      expect(await submit(fifth.id, "000000")).toMatchObject({ remaining: 0 });
      expect(locked).toHaveBeenCalledTimes(1);
      const notice = locked.mock.calls[0]?.[0];
      expect(notice).toMatchObject({ home: "loc", at: clock.now() });
      instance = boot();
      await expect(prepare()).rejects.toMatchObject(disabled);
      expect(reportFailure).toHaveBeenCalledTimes(1);
      await instance.disarm.retryLockouts(signal);
      await instance.disarm.retryLockouts(signal);
      expect(locked).toHaveBeenCalledTimes(2);
      expect(locked.mock.calls[1]?.[0]).toEqual(notice);
      await clock.advance(899999);
      await expect(prepare()).rejects.toMatchObject(disabled);
      await clock.advance(1);
      const expired = await prepare();
      expect(await submit(expired.id, "000000")).toMatchObject({
        remaining: 4,
      });
      await clock.advance(120000);
      expect(await submit(expired.id, pin)).toBe(false);
      expect(
        await store.get(
          {
            sql: "SELECT decision FROM arm_owner_decision WHERE command_id=@id",
            params: { id: expired.id },
          },
          signal,
        ),
      ).toBeUndefined();
      const revoked = await prepare();
      expect(await submit(revoked.id, pin)).toBe(true);
      allowed = false;
      await expect(confirm(revoked.token)).rejects.toMatchObject(disabled);
      allowed = true;
      await instance.disarm.setEnabled(caller.owner, "loc", false, signal);
      await instance.disarm.setEnabled(caller.owner, "loc", true, signal);
      await expect(confirm(revoked.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });
      expect(sent).not.toHaveBeenCalled();
      const changed = await prepare();
      expect(await submit(changed.id, pin)).toBe(true);
      await instance.disarm.setPin(caller.owner, pin, signal);
      expect(JSON.parse(hash?.reveal() ?? "{}") as unknown).not.toMatchObject({
        salt: parsed.salt,
      });
      await expect(prepare()).rejects.toMatchObject(disabled);
      await instance.disarm.setEnabled(caller.owner, "loc", true, signal);
      await expect(confirm(changed.token)).rejects.toMatchObject({
        code: "CONFIRMATION_INVALID",
      });
      const valid = await prepare();
      expect(
        await Promise.all([submit(valid.id, pin), submit(valid.id, pin)]),
      ).toContain(true);
      const calls = await Promise.allSettled([
        confirm(valid.token),
        confirm(valid.token),
      ]);
      expect(calls.filter((c) => c.status === "fulfilled")).toHaveLength(1);
      expect(sent).toHaveBeenCalledTimes(1);
      expect(sent.mock.calls[0]?.[0]).toMatchObject({
        action: "disarm",
        location_id: "loc",
      });
    } finally {
      await store.close();
    }
  }, 30000);
});
