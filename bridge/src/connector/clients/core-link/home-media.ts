import type { DirectResult } from "../../../core/clients/connector-link/messages/index.ts";
import type {
  LinkConnection,
  LinkFrame,
} from "../../../utilities/link-transport/index.ts";
import {
  MEDIA_CHUNK_BYTES,
  MAX_MEDIA_TRANSFER_BYTES,
  fitsDirectMediaReply,
  capturedFromCamera,
} from "../../../core/clients/connector-link/messages/index.ts";
import {
  directRequest,
  type DirectRead,
  mediaCancel,
  mediaRequest,
  type MediaRequest,
} from "./messages/index.ts";

export type DirectHomeRead = (
  read: DirectRead,
  signal: AbortSignal,
) => Promise<DirectResult>;

export type HomeMediaSource = (
  request: MediaRequest,
  signal: AbortSignal,
) => Promise<
  | { status: "pending" | "missing" }
  | {
      status: "available";
      capturedAt: number;
      bytes: Uint8Array;
      stillAuthorized: () => boolean;
    }
>;

/** One bounded transfer on this authenticated connection. Upstream work never owns the event lane. */
export class HomeMedia {
  private active: { id: string; controller: AbortController } | undefined;
  private readonly link: LinkConnection;
  private readonly source: HomeMediaSource | undefined;
  private readonly direct: DirectHomeRead | undefined;
  constructor(
    link: LinkConnection,
    source: HomeMediaSource | undefined,
    direct?: DirectHomeRead,
  ) {
    this.direct = direct;
    this.link = link;
    this.source = source;
  }
  close() {
    this.active?.controller.abort();
  }
  receive(frame: LinkFrame): boolean {
    if (frame.kind !== "message") return false;
    if (frame.type === "media_cancel") {
      const cancel = mediaCancel.safeParse(frame.body);
      if (cancel.success && cancel.data.requestId === this.active?.id)
        this.close();
      return true;
    }
    if (frame.type === "direct_read") {
      const command = directRequest.safeParse(frame.body);
      if (!command.success || !this.direct) return true;
      const { requestId, read } = command.data;
      const direct = this.direct;
      this.start(requestId, async (signal) => {
        const result = await direct(read, signal);
        const reply: DirectResult =
          result.status === "media" && !fitsDirectMediaReply(result)
            ? {
                status: "unavailable",
                code: "MEDIA_TOO_LARGE",
                captureStarted: capturedFromCamera(result),
              }
            : result;
        const bytes = Buffer.from(JSON.stringify(reply));
        if (bytes.length > MAX_MEDIA_TRANSFER_BYTES)
          throw new Error("Direct response too large.");
        return this.sendBytes(
          requestId,
          {
            bytes,
            capturedAt: Date.now(),
            stillAuthorized: () => !signal.aborted,
          },
          signal,
        );
      });
      return true;
    }
    if (frame.type !== "media_request") return false;
    const parsed = mediaRequest.safeParse(frame.body);
    if (!parsed.success) return true;
    const request = parsed.data;
    this.start(request.requestId, (signal) => this.transfer(request, signal));
    return true;
  }
  private start(
    requestId: string,
    work: (signal: AbortSignal) => Promise<void>,
  ) {
    if (this.active) {
      void this.reply(requestId, "busy");
      return true;
    }
    const controller = new AbortController();
    this.active = { id: requestId, controller };
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(55_000),
    ]);
    void work(signal)
      .catch(() => this.reply(requestId, "failed"))
      .finally(() => {
        this.active = undefined;
      });
    return true;
  }
  private reply(
    requestId: string,
    status: "busy" | "pending" | "missing" | "failed" | "complete",
  ) {
    return this.link.send({ type: "media_reply", body: { requestId, status } });
  }
  private async transfer(request: MediaRequest, signal: AbortSignal) {
    const { requestId } = request;
    const item = (await this.source?.(request, signal)) ?? {
      status: "missing" as const,
    };
    signal.throwIfAborted();
    if (item.status !== "available") {
      await this.reply(requestId, item.status);
      return;
    }
    return this.sendBytes(requestId, item, signal);
  }
  private async sendBytes(
    requestId: string,
    item: {
      bytes: Uint8Array;
      capturedAt: number;
      stillAuthorized: () => boolean;
    },
    signal: AbortSignal,
  ) {
    const { bytes, capturedAt } = item;
    if (!item.stillAuthorized()) {
      await this.reply(requestId, "missing");
      return;
    }
    if (
      (await this.link.send({
        type: "media_reply",
        body: { requestId, status: "start", capturedAt, length: bytes.length },
      })) !== "sent"
    )
      return;
    for (let offset = 0; offset < bytes.length; offset += MEDIA_CHUNK_BYTES) {
      signal.throwIfAborted();
      if (
        (await this.link.sendChunk({
          type: "media_chunk",
          header: { requestId, offset },
          bytes: bytes.subarray(offset, offset + MEDIA_CHUNK_BYTES),
        })) !== "sent"
      )
        return;
    }
    signal.throwIfAborted();
    await this.reply(
      requestId,
      item.stillAuthorized() ? "complete" : "missing",
    );
  }
}
