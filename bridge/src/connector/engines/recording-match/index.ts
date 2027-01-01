// Recording Match engine (iteration 005, R01; K1): which signed callbacks belong to which
// recordings in Ring's official history. Its only entry point (CD4). Pure; the Outbox Store calls
// it inside the transaction that records the result.

export {
  isPressMissing,
  judgeRecording,
  recordingsFor,
} from "./recording-match.ts";
export type {
  Evidence,
  KnownCallback,
  KnownRecording,
  RecordingVerdict,
  Trigger,
} from "./recording-match.ts";
