// What the home does with a signed callback it cannot keep (iteration 005, R02; K7, K8): Ring's
// answer, and the reason that is counted.
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, expect, it } from "vitest";
import { pilotApp } from "./app.ts";
import type { CallbackDiscard, CallbackIntake } from "./app.ts";
import { PilotLinks } from "./links.ts";
import type { CameraPair } from "./pairings.ts";

const START = Date.UTC(2026, 11, 7, 9, 0, 0);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const KEY = "signing";
const PAIR: CameraPair = {
  accountId: "account",
  ringHouseholdId: "ring-home",
  ringDeviceId: "ring-cam",
  locationId: "home",
  deviceId: "42",
  activeFrom: new Date(START - HOUR).toISOString(),
};

let links: PilotLinks;
let now: number;
let household: string;
let discarded: CallbackDiscard[];
let kept: CallbackIntake[];
let duringCheck: () => void;

beforeEach(() => {
  links = new PilotLinks(":memory:", "app", "secret");
  now = START;
  household = PAIR.ringHouseholdId;
  discarded = [];
  kept = [];
  duringCheck = () => undefined;
});
afterEach(() => {
  links.close();
});

function link(account = PAIR.accountId): void {
  links.save({
    account,
    masked: "a***",
    access: "access",
    session: "session",
    linkedAt: START - 2 * DAY,
    tokenExpiry: START + DAY,
    sessionExpiry: START + DAY,
    expires: START + DAY,
  });
}

const unused = () => Promise.reject(new Error("Not expected."));
function open() {
  return pilotApp(
    "app",
    KEY,
    {
      exchange: () => Promise.resolve({ access_token: "a", expires_in: 3_600 }),
      identity: () =>
        Promise.resolve({
          id: PAIR.accountId,
          attributes: { email: "owner@example.com" },
        }),
      activate: unused,
      devices: unused,
      snapshot: unused,
      refresh: unused,
    },
    () => now,
    undefined,
    links,
    {
      cameras: [PAIR],
      household: () => {
        duringCheck();
        return Promise.resolve(household);
      },
      receive: (intake) => {
        intake.remember();
        kept.push(intake);
        return Promise.resolve();
      },
      discarded: (reason) => {
        discarded.push(reason);
      },
      inTime: (work) => work(new AbortController().signal),
    },
  );
}

async function post(
  { app }: ReturnType<typeof open>,
  changes: { at?: number; id?: string; version?: string; source?: string } = {},
): Promise<number> {
  const body = JSON.stringify({
    meta: {
      version: changes.version ?? "1.1",
      account_id: PAIR.accountId,
      request_id: "request",
    },
    data: {
      id: changes.id ?? "press",
      type: "button_press",
      attributes: {
        source_type: "devices",
        source: changes.source ?? PAIR.ringDeviceId,
        timestamp: changes.at ?? now,
      },
    },
  });
  const signature = createHmac("sha256", KEY).update(body).digest("hex");
  const answer = await app.request("/ring/webhook", {
    method: "POST",
    body,
    headers: { "x-signature": "sha256=" + signature },
  });
  return answer.status;
}

it("keeps a press under its account link, and one a little ahead of the clock", async () => {
  link();
  const app = open();
  expect(await post(app)).toBe(200);
  expect(await post(app, { id: "next", at: START + 60_000 })).toBe(200);
  expect(kept[0]).toMatchObject({ linkedAt: START - 2 * DAY, pair: PAIR });
  expect(kept).toHaveLength(2);
  expect(discarded).toEqual([]);
});

it("asks Ring to try again while the owner has not confirmed the link (K8)", async () => {
  const app = open();
  const issued = await app.app.request("/ring/token", {
    method: "POST",
    body: new URLSearchParams({ code: "code", client_id: "app" }),
  });
  expect(issued.status).toBe(200);
  expect(await post(app)).toBe(503);
  expect(discarded).toEqual(["link_pending"]);
});

it.each<[CallbackDiscard, number, Parameters<typeof post>[1]]>([
  ["ahead_of_clock", 503, { at: START + 60_001 }],
  ["before_link", 200, { at: START - HOUR - 1 }],
  ["too_old", 200, { at: START - 40 * DAY }],
  ["unreadable", 400, { version: "9" }],
])("counts %s and answers %i (K8)", async (reason, status, changes) => {
  link();
  expect(await post(open(), changes)).toBe(status);
  expect(discarded).toEqual([reason]);
  expect(kept).toEqual([]);
});

it("counts a callback without an account link, and one from another household (K7)", async () => {
  expect(await post(open())).toBe(200);
  link();
  household = "elsewhere";
  expect(await post(open())).toBe(200);
  expect(discarded).toEqual(["not_linked", "household_mismatch"]);
  expect(kept).toEqual([]);
});

it("keeps nothing when the account is unlinked during the household check (K7)", async () => {
  link();
  const app = open();
  duringCheck = () => {
    links.remove(PAIR.accountId);
    now += 2 * DAY;
  };
  expect(await post(app, { at: START })).toBe(200);
  expect(discarded).toEqual(["not_linked"]);
  expect(kept).toEqual([]);
});

it("does not count a camera that nobody paired", async () => {
  link();
  expect(await post(open(), { source: "other-cam" })).toBe(200);
  expect(discarded).toEqual([]);
});
