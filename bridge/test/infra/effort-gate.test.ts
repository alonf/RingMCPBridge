import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const GATE = resolve(import.meta.dirname, "../../../scripts/effort-gate.mjs");

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "effort-gate-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function plan(iteration: string, ...rows: readonly string[]): void {
  mkdirSync(join(root, iteration), { recursive: true });
  writeFileSync(
    join(root, iteration, "plan.md"),
    [
      "# Plan",
      "",
      "| Task | Title | Status | Agent | Actual | Verdict |",
      "| --- | --- | --- | --- | --- | --- |",
      ...rows,
      "",
      "Text after the table.",
    ].join("\n"),
  );
}

function run() {
  const result = spawnSync(process.execPath, [GATE, root], {
    encoding: "utf8",
  });
  return { status: result.status, text: result.stdout + result.stderr };
}

describe("the effort gate", () => {
  it("fails for each finished task without actual hours", () => {
    plan(
      "006",
      "| P01 | Rules | done | Claude | 0.5 h | — |",
      "| D01 | Updates | done | Claude | — | — |",
      "| R01 | Audit | done | Claude | later | — |",
    );
    const { status, text } = run();
    expect(status).toBe(1);
    expect(text).toContain("task D01");
    expect(text).toContain("task R01");
    expect(text).not.toContain("task P01");
  });

  it("passes when only unfinished tasks have none", () => {
    plan(
      "006",
      "| P01 | Rules | done | Claude | 2 h | — |",
      "| D01 | Updates | planned | Claude | — | — |",
      "| R01 | Audit | in-progress | Claude | — | — |",
    );
    expect(run().status).toBe(0);
  });

  it("leaves out the closed iterations before 006", () => {
    plan("005", "| P01 | Rules | done | Claude | — | — |");
    plan("006", "| P01 | Rules | planned | Claude | — | — |");
    expect(run().status).toBe(0);
  });

  it("fails when it finds no plan to check", () => {
    plan("005", "| P01 | Rules | done | Claude | 1 h | — |");
    expect(run().status).toBe(2);
  });
});
