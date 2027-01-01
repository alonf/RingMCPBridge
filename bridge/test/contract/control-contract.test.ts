import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  confirmActionTool,
  prepareActionTool,
} from "../../src/contract/index.ts";

it("models the legacy interactive request, owner page and separate automatic notice outcomes", () => {
  const plan = {
    action: "arm_home",
    location_id: "test",
    source_mode: "away",
    summary: "Arm the test home",
    consequence: "Ring applies the exit delay.",
  };
  expect(
    prepareActionTool.input.parse({ action: "arm_home", location_id: "test" }),
  ).toEqual({ action: "arm_home", location_id: "test" });
  const automatic = {
    action: "arm_away",
    location_id: "test",
    execution: "automatic",
  };
  expect(prepareActionTool.input.parse(automatic)).toEqual(automatic);
  expect(
    prepareActionTool.input.safeParse({ ...automatic, execution: "auto" })
      .success,
  ).toBe(false);
  expect(confirmActionTool.input.parse({ token: "synthetic" })).toEqual({
    token: "synthetic",
  });
  const at = "2026-01-01T00:00:00.000Z";
  const envelope = { as_of: at, as_of_local: at, freshness: "live" };
  const validate = (data: unknown) =>
    prepareActionTool.reply.safeParse({ ...envelope, data }).success;
  expect(
    validate({
      status: "awaiting_confirmation",
      token: "synthetic",
      expires_at: at,
      confirmation_url: "https://bridge.example.test/admin/confirm/request",
      plan,
    }),
  ).toBe(true);
  expect(validate({ status: "no_change", plan, token: "unused" })).toBe(false);
  const execution = {
    status: "executed",
    plan: { ...plan, source_mode: "disarmed" },
    command_id: randomUUID(),
    outcome: "unknown",
    advance_notice: "failed",
    outcome_notice: "accepted",
  };
  expect(validate(execution)).toBe(true);
  expect(validate({ ...execution, outcome_notice: undefined })).toBe(false);
  expect(
    confirmActionTool.reply.safeParse({
      ...envelope,
      data: {
        action: "arm_home",
        command_id: execution.command_id,
        outcome: "done",
      },
    }).success,
  ).toBe(true);
});
