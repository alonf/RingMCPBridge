// D01. Run with node --test bridge/dev/protected-input-check.ts.
// Negative controls only. No account, client, microphone or alarm is contacted.
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { test } from "node:test";
import { confirmActionTool, prepareActionTool } from "../src/contract/index.ts";
import { Logger } from "../src/utilities/logging/index.ts";

const words = "zero one two three four five six seven eight nine".split(" ");
const digits = Array.from({ length: 6 }, () => randomInt(words.length));
const typed = digits.join("");
const spoken = digits.map((digit) => words[digit]).join(" ");

function containsSample(text: string): boolean {
  return text.includes(typed) || text.includes(spoken);
}

for (const [channel, sample] of [
  ["typed", typed],
  ["transcribed", spoken],
] as const) {
  await test(`${channel} ordinary conversation exposes the sample before validation`, () => {
    const transcript = `My PIN is ${sample}`;
    const modelInput = JSON.stringify({ role: "user", content: transcript });
    assert.ok(containsSample(transcript));
    assert.ok(containsSample(modelInput));
  });

  await test(`${channel} extra PIN reaches the wire even when the schema refuses it`, () => {
    for (const [tool, args] of [
      [prepareActionTool, { action: "arm_home", location_id: "fixture" }],
      [confirmActionTool, { token: "fixture" }],
    ] as const) {
      assert.ok(tool.input.safeParse(args).success);
      const wire = JSON.stringify({ ...args, pin: sample });
      assert.ok(containsSample(wire));
      assert.equal(tool.input.safeParse(JSON.parse(wire)).success, false);
      const lines: string[] = [];
      const logger = new Logger({
        now: () => 0,
        minLevel: "debug",
        sink: (line) => {
          lines.push(line);
        },
      });
      // Simulate an unexpected field reaching the structured logger at runtime.
      const fields = { request_id: "fixture", pin: sample };
      logger.warn("invalid_input", fields);
      assert.equal(lines.length, 1);
      assert.ok(lines.join("").includes("fixture"));
      assert.equal(containsSample(lines.join("")), false);
    }
  });
}
