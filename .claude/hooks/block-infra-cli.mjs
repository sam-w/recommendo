#!/usr/bin/env node

import { readFileSync } from "node:fs";

// Claude should never run infrastructure commands, for two reasons:
// 1. Claude may get a command wrong
// 2. We never want to expose Claude to the credentials required to run infra commands

// Read stdin as a file
const d = JSON.parse(readFileSync(0, "utf8"));
const cmd = (d.tool_input || {}).command || "";

const INFRA_TOOLS = [
  "aws",
  "gcloud",
  "terraform",
  "tofu",
  "terragrunt",
  "kubectl",
  "helm",
  "flux",
  "eksctl",
  "psql",
  "glab",
  "vercel",
  "pulumi",
  "turso",
];
const blocked = INFRA_TOOLS.find((tool) => new RegExp(`\\b${tool}\\s`).test(cmd));

if (blocked) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `${blocked} is an infrastructure tool — ask the user to run this command on your behalf. If you disagree with this reponse, raise it to the user.`,
      },
    }),
  );
  process.exit(2);
}
