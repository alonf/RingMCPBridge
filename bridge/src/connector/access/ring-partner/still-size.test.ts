import { describe, expect, it } from "vitest";
import { stillSizes } from "./still-size.ts";

const size = (width: number, height: number) => ({ width, height });
const ask = (
  video: unknown,
  variant: "agent" | "service",
  lens?: string,
  firstLens?: string,
) => stillSizes({ video, ...(firstLens && { firstLens }) }, lens, variant);

describe("the still sizes asked of Ring", () => {
  it.each([
    ["16:9", [size(1280, 720)], [size(1920, 1080), size(1280, 720)]],
    ["1:1", [size(1080, 1080), size(720, 720)], undefined],
    [
      "4:3",
      [size(1280, 960), size(960, 720)],
      [size(1440, 1080), size(960, 720)],
    ],
    ["19:21", [size(977, 1080), size(651, 720)], undefined],
    ["21:9", [size(1280, 549)], [size(1920, 823), size(1280, 549)]],
  ])(
    "keep the proportions %s within each limit, and shrink once",
    (ratio, agent, service) => {
      expect(ask({ ratio, max_resolution: 2160 }, "agent")).toEqual(agent);
      expect(ask({ ratio }, "service")).toEqual(service ?? agent);
    },
  );

  it("respect a lower resolution that the camera states, and ignore an unreadable one", () => {
    expect(ask({ ratio: "16:9", max_resolution: 720 }, "service")).toEqual([
      size(1280, 720),
    ]);
    expect(ask({ ratio: "1:1", max_resolution: "HD" }, "agent")[0]).toEqual(
      size(1080, 1080),
    );
  });

  it("come from the event's own lens: the one Ring names, or else the first", () => {
    const square = size(1080, 1080);
    const unknown = [size(1280, 720)];
    const named = { ratio: "1:1", component_id: "2" };
    expect(ask(named, "agent", "2", "1")[0]).toEqual(square);
    expect(ask(named, "agent", "1", "1")).toEqual(unknown);
    expect(ask({ ratio: "1:1" }, "agent", "1", "1")[0]).toEqual(square);
    expect(ask({ ratio: "1:1" }, "agent", "2", "1")).toEqual(unknown);
  });

  it.each([
    undefined,
    null,
    "16:9",
    [],
    {},
    { ratio: 1 },
    { ratio: "0:9" },
    { ratio: "wide" },
    { ratio: "9999:1" },
    { ratio: "1:9999" },
  ])("are 1280 by 720 when the camera states %j", (video) => {
    for (const variant of ["agent", "service"] as const)
      expect(ask(video, variant)).toEqual([size(1280, 720)]);
  });
});
