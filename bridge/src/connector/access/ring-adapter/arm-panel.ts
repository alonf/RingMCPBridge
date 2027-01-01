import type { RingClientLocation } from "./ring-client.ts";

/** Submit the same mode command as ring-client-api, then wait for the observed panel mode.
 * The high-level helper leaves its subscription pending indefinitely when a reply is lost. */
export async function armPanel(
  panel: NonNullable<RingClientLocation["securityPanel"]>,
  mode: "some" | "all" | "none",
  signal: AbortSignal,
): Promise<void> {
  signal.throwIfAborted();
  const update = Promise.withResolvers<undefined>();
  const interrupted = Promise.withResolvers<never>();
  const abort = () => {
    interrupted.reject(new Error("The panel did not confirm the command."));
  };
  let sent = false;
  const subscription = panel.onData.subscribe((data) => {
    if (sent && data.mode === mode) update.resolve(undefined);
  });
  signal.addEventListener("abort", abort, { once: true });
  try {
    sent = true;
    const written = panel.setInfo({
      command: {
        v1: [{ commandType: "security-panel.switch-mode", data: { mode } }],
      },
    });
    await Promise.race([
      Promise.all([written, update.promise]),
      interrupted.promise,
    ]);
  } finally {
    subscription.unsubscribe();
    signal.removeEventListener("abort", abort);
  }
}
