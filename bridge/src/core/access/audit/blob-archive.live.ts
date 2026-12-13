import { ManagedIdentityCredential } from "@azure/identity";
import { BlobServiceClient } from "@azure/storage-blob";
import type { AuditArchive } from "./archive.ts";
import { IntegrityFailure } from "./integrity.ts";

export function blobArchive(account: string, clientId: string): AuditArchive {
  const service = new BlobServiceClient(
    "https://" + account + ".blob.core.windows.net",
    new ManagedIdentityCredential({ clientId }),
  );
  return appendArchive((chain, name) =>
    service.getContainerClient(chain).getAppendBlobClient(name),
  );
}
interface AppendTarget {
  createIfNotExists(options: { abortSignal: AbortSignal }): Promise<unknown>;
  getProperties(options: {
    abortSignal: AbortSignal;
  }): Promise<{ contentLength?: number }>;
  downloadToBuffer(
    offset: number,
    length: number,
    options: { abortSignal: AbortSignal },
  ): Promise<Buffer>;
  appendBlock(
    bytes: Buffer,
    length: number,
    options: {
      abortSignal: AbortSignal;
      conditions: { appendPosition: number };
    },
  ): Promise<unknown>;
}
export function appendArchive(
  target: (chain: string, name: string) => AppendTarget,
): AuditArchive {
  return {
    async match(chain, day, offset, bytes, verifyOnly, signal) {
      const blob = target(chain, day + ".jsonl");
      const options = { abortSignal: signal };
      if (!verifyOnly && offset === 0) await blob.createIfNotExists(options);
      let length;
      try {
        length = (await blob.getProperties(options)).contentLength ?? 0;
      } catch (error) {
        if (
          error instanceof Error &&
          "statusCode" in error &&
          error.statusCode === 404
        )
          throw new IntegrityFailure(chain);
        throw error;
      }
      if (length < offset) throw new IntegrityFailure(chain);
      const existing = Math.min(bytes.length, length - offset);
      if (existing > 0) {
        const prefix = await blob.downloadToBuffer(offset, existing, options);
        if (!prefix.equals(bytes.subarray(0, existing)))
          throw new IntegrityFailure(chain);
      }
      if (existing === bytes.length) return;
      if (verifyOnly) throw new IntegrityFailure(chain);
      const tail = bytes.subarray(existing);
      await blob.appendBlock(tail, tail.length, {
        ...options,
        conditions: { appendPosition: length },
      });
    },
  };
}
