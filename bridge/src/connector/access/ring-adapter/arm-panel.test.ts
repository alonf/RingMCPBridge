import { expect, it, vi } from "vitest";
import { FakeRingStream } from "../../../../test/support/fake-ring-client.ts";
import { armPanel } from "./arm-panel.ts";
import type { RingClientDeviceData } from "./ring-client.ts";

it("ignores the cached mode and releases the listener on a lost reply without resending", async () => {
  const data = {
    zid: "panel",
    name: "Panel",
    deviceType: "security-panel",
    mode: "all",
  };
  const onData = new FakeRingStream<RingClientDeviceData>({ value: data });
  const setInfo = vi.fn(() => Promise.resolve());
  const controller = new AbortController();
  const result = armPanel(
    { data, onData, assetId: "hub", setInfo },
    "all",
    controller.signal,
  );
  onData.emit({ ...data, mode: "some" });
  await Promise.resolve();
  expect(onData.listeners).toBe(1);
  controller.abort();
  await expect(result).rejects.toThrow("did not confirm");
  expect(onData.listeners).toBe(0);
  expect(setInfo).toHaveBeenCalledTimes(1);
});
