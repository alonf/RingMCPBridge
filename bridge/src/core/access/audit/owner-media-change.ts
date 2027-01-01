import { recordAudit } from "./integrity.ts";
import { randomUUID } from "node:crypto";
import type { SqlSession } from "../../../utilities/query-layer/index.ts";
import type { EventAction } from "../../../utilities/config/index.ts";

type OwnerChange =
  | {
      action: "camera_settings";
      home: string;
      camera: string;
      enabled: number;
      batteryCap: number | null;
      sound: number;
      personAction: EventAction;
    }
  | {
      action: "approval_added" | "approval_removed";
      home: string;
      camera: string;
      receiver: string;
    }
  | {
      action: "approval_removed";
      receiver: string;
      cameraKey: string;
      home?: string;
      camera?: string;
    }
  | { action: "delete_cached_media" };

export async function recordOwnerMediaChange(
  tx: SqlSession,
  change: OwnerChange,
  at: number,
  signal: AbortSignal,
) {
  const id = randomUUID();
  await recordAudit(
    tx,
    {
      kind: "configuration",
      reference: id,
      subject: "owner",
      action: change.action,
      ts: at,
      ...("home" in change && change.home && { location: change.home }),
      ...("receiver" in change && { client: change.receiver }),
    },
    signal,
  );
  await tx.run(
    {
      sql: "INSERT INTO owner_media_change(change_id,ts,action,location_id,device_id,receiver_id,enabled,sound,person_action,camera_key,battery_cap) VALUES (@id,@at,@action,@home,@camera,@receiver,@enabled,@sound,@person,@cameraKey,@batteryCap)",
      params: {
        id,
        at,
        batteryCap:
          change.action === "camera_settings" ? change.batteryCap : null,
        action: change.action,
        home: "home" in change ? change.home : null,
        camera: "camera" in change ? change.camera : null,
        cameraKey: "cameraKey" in change ? change.cameraKey : null,
        receiver: "receiver" in change ? change.receiver : null,
        enabled: change.action === "camera_settings" ? change.enabled : null,
        sound: change.action === "camera_settings" ? change.sound : null,
        person:
          change.action === "camera_settings" ? change.personAction : null,
      },
    },
    signal,
  );
}
