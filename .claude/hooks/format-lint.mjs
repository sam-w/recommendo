#!/usr/bin/env node

// Formats and lints the files Claude edited this turn (recorded by accumulate-edited-files.mjs),
// using the project's own `pnpm format` and `pnpm lint` scripts. Each tool skips file types it
// doesn't handle. Failures exit 2 so the output is fed back to Claude to fix.

import { existsSync, readFileSync, unlinkSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const d = JSON.parse(readFileSync(0, "utf8"));
const sessionId = d.session_id || "unknown";
const tmp = `/tmp/claude-fmt-${sessionId}.txt`;
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();

if (!existsSync(tmp)) process.exit(0);

const raw = readFileSync(tmp, "utf8");
unlinkSync(tmp);

const files = [
  ...new Set(
    raw
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
  ),
]
  .map((file) => path.relative(root, path.resolve(root, file)))
  .filter(
    (file) => !file.startsWith("..") && !path.isAbsolute(file) && existsSync(path.join(root, file)),
  );

if (!files.length) process.exit(0);

const NO_MATCH_OK = "--no-error-on-unmatched-pattern";

for (const [script, ...args] of [
  ["format", NO_MATCH_OK],
  ["lint", "--fix", NO_MATCH_OK],
]) {
  const result = spawnSync("pnpm", ["--silent", script, ...args, ...files], {
    cwd: root,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    process.stderr.write(
      `pnpm ${script} failed on edited files:\n${result.stdout}${result.stderr}${result.error?.message ?? ""}\n`,
    );
    process.exit(2);
  }
}
