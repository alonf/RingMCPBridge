#!/usr/bin/env node
// Effort gate (iteration 006, P01): fails when a finished task of an iteration plan has no actual
// effort. Without it no velocity can be measured. Iterations 001 to 005 are closed without these
// values and are left out.
// Usage: node scripts/effort-gate.mjs [directory of the iterations]
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FIRST_CHECKED_ITERATION = 6;
/** Hours of work, for example `1.5 h`. The estimates stay in points. */
const ACTUAL_EFFORT = /^\d+(\.\d+)? h$/;

const cells = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());

/** The finished tasks of a plan whose Actual column holds no hours. */
export function tasksWithoutEffort(plan) {
  const lines = plan.split(/\r?\n/);
  const header = lines.findIndex((line) => {
    const names = line.startsWith("|") ? cells(line) : [];
    return ["Task", "Status", "Actual"].every((name) => names.includes(name));
  });
  if (header === -1) throw new Error("The plan has no task table.");
  const names = cells(lines[header]);
  const missing = [];
  for (const line of lines.slice(header + 2)) {
    if (!line.startsWith("|")) break;
    const row = cells(line);
    const value = (name) => row[names.indexOf(name)] ?? "";
    if (value("Status") === "done" && !ACTUAL_EFFORT.test(value("Actual")))
      missing.push(value("Task"));
  }
  return missing;
}

function main() {
  const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const root =
    process.argv[2] ??
    join(repoRoot, "specs", "001-ring-mcp-bridge", "iterations");
  const plans = readdirSync(root)
    .filter((name) => /^\d{3}$/.test(name))
    .filter((name) => Number(name) >= FIRST_CHECKED_ITERATION)
    .map((name) => ({ name, path: join(root, name, "plan.md") }))
    .filter(({ path }) => existsSync(path));
  // Nothing to read is a failure, or a moved folder would pass for ever.
  if (!plans.length) {
    process.stderr.write(
      `effort-gate: no plan of iteration 006 or later in ${root}\n`,
    );
    return 2;
  }
  let failed = false;
  for (const { name, path } of plans) {
    for (const task of tasksWithoutEffort(readFileSync(path, "utf8"))) {
      failed = true;
      process.stderr.write(
        `effort-gate: iteration ${name}, task ${task} is done and has no actual effort such as "1.5 h"\n`,
      );
    }
  }
  if (!failed)
    process.stdout.write(
      `effort-gate: ${String(plans.length)} plan(s) checked, every finished task has its actual effort\n`,
    );
  return failed ? 1 : 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1])
  process.exitCode = main();
