import { expect, it } from "vitest";
import type { EventRule } from "../../../utilities/config/index.ts";
import { RuleHistory } from "./rule-history.ts";

const signal = new AbortController().signal;
const rulesFor = (camera: string): readonly EventRule[] => [
  { location_id: "home", camera_id: camera, action: "drop" },
];

it("gives the rules of a time, also of one that several held in", async () => {
  const saved = [{ until: 100, rules: rulesFor("a") }];
  const history = new RuleHistory(() => Promise.resolve(saved));
  await history.load(signal);
  history.note({ until: 200, rules: rulesFor("b") });
  history.note({ until: 300, rules: rulesFor("c") });

  const camerasIn = (from: number, to: number) =>
    history
      .between(from, to)
      .flatMap((rules) =>
        rules.map((rule) => ("camera_id" in rule ? rule.camera_id : "")),
      );
  expect(camerasIn(50, 60)).toEqual(["a"]);
  expect(camerasIn(90, 100)).toEqual(["a", "b"]);
  expect(camerasIn(100, 150)).toEqual(["b"]);
  expect(camerasIn(50, 250)).toEqual(["a", "b", "c"]);
  expect(camerasIn(300, 400)).toEqual([]);
});

it("reads what was saved once, and again after a failure", async () => {
  let reads = 0;
  const history = new RuleHistory(() => {
    reads += 1;
    return reads === 1
      ? Promise.reject(new Error("The file is locked."))
      : Promise.resolve([{ until: 100, rules: rulesFor("a") }]);
  });
  await expect(history.load(signal)).rejects.toThrow("locked");
  await history.load(signal);
  await history.load(signal);
  expect(reads).toBe(2);
  expect(history.between(0, 50)).toHaveLength(1);
});
