import {
  mergeEventRules,
  ruleSource,
  type EventRule,
} from "../src/utilities/config/index.ts";
import { rulesRevision } from "../src/core/access/settings/index.ts";
import { randomUUID } from "node:crypto";
import type { WebDependencies } from "../src/core/clients/web/index.ts";
type MediaAdmin = NonNullable<WebDependencies["media"]>;
/** Independent state for each browser test's household settings. */
export function mediaSettingsScenario(): MediaAdmin {
  const choices = new Map<string, Awaited<ReturnType<MediaAdmin["camera"]>>>();
  const locations = [
    {
      location_id: "home",
      name: "Pilot household",
      ownership: "shared" as const,
      time_zone: "UTC",
      as_of: 0,
      state_version: 1,
    },
  ];
  const cameras = ["Front door", "Garden"].map((name, i) => ({
    device_id: String(i),
    location_id: "home",
    name,
    type: "camera" as const,
    power_mode: "wired" as const,
    online: true,
    state: {},
    as_of: 0,
    state_version: 2 + i,
  }));
  const receivers = ["receiver", "second-receiver"].map((id) => ({
    client_id: id,
    platform: "Test receiver",
    scopes: ["media" as const],
    redirect_uris: [],
  }));
  let savedRules: EventRule[] = [];
  return {
    householdFilters: () =>
      Promise.resolve({
        saved: savedRules,
        defaults: [],
        revision: rulesRevision(savedRules),
      }),
    changeRule: (rule, remove, revision) => {
      if (revision !== rulesRevision(savedRules))
        return Promise.resolve("stale");
      savedRules = remove
        ? savedRules.filter(
            (r) =>
              r.location_id !== rule.location_id ||
              ruleSource(r) !== ruleSource(rule) ||
              r.kind !== rule.kind,
          )
        : mergeEventRules(savedRules, [rule]);
      return Promise.resolve("saved");
    },
    options: () =>
      Promise.resolve({
        locations,
        cameras,
        receivers,
        agents: receivers,
        denials: [],
        sharedPersonEventsAllowed: true,
      }),
    camera: (_home, id) => {
      const current = choices.get(id);
      return Promise.resolve(
        current ?? {
          enabled: false,
          sound: true,
          generation: "preview",
          approvalRevision: "",
          approvals: new Map<string, string>(),
        },
      );
    },
    save: (_home, device, receiver, change) => {
      const current = choices.get(device);
      let approvalRevision = current?.approvalRevision ?? "";
      if (
        change.expected &&
        change.expected.approvalRevision !== approvalRevision
      )
        return Promise.resolve("stale");
      const approvals = new Map(current?.approvals);
      const desired = change.receivers && new Set(change.receivers);
      const removedIds = desired
        ? [...approvals.keys()].filter((id) => !desired.has(id))
        : (change.remove ?? []);
      for (const removed of removedIds) {
        if (approvals.delete(removed)) approvalRevision = randomUUID();
      }
      for (const id of desired ??
        (receiver && change.approved ? [receiver] : [])) {
        if (approvals.has(id)) continue;
        approvalRevision = randomUUID();
        approvals.set(id, approvalRevision);
      }
      choices.set(device, {
        ...change,
        generation: "preview",
        approvalRevision,
        approvals,
      });
      return Promise.resolve("saved");
    },
  };
}
