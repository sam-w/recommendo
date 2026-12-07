#!/usr/bin/env node

import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

// Read stdin as a file
const d = JSON.parse(readFileSync(0, "utf8"));
const filePath = (d.tool_input || {}).file_path || "";

const REPO_ROOT = process.env.CLAUDE_PROJECT_DIR || process.cwd();

// Directories Claude owns: plan files, memory, todos.
const ALLOWED_DIRS = [REPO_ROOT, path.join(os.homedir(), ".claude")];

// Session scratchpads live under a per-user suffix, so match by prefix.
const ALLOWED_PREFIXES = ["/private/tmp/claude-", "/tmp/claude-"];

const allowed =
  ALLOWED_DIRS.some((dir) => filePath === dir || filePath.startsWith(dir + "/")) ||
  ALLOWED_PREFIXES.some((prefix) => filePath.startsWith(prefix));

if (filePath && !allowed) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `File access outside the repository is not allowed: ${filePath}. If you disagree with this reponse, raise it to the user.`,
      },
    }),
  );
  process.exit(2);
}
