#!/usr/bin/env node

import { readFileSync } from "node:fs";

// Read-only gh commands are allowed. Anything that could change state on
// GitHub is blocked and must be run by a human.

// Read stdin as a file
const d = JSON.parse(readFileSync(0, "utf8"));
const cmd = (d.tool_input || {}).command || "";

const GH_READ_SUBCOMMANDS = {
  pr: ["view", "list", "diff", "checks", "status"],
  issue: ["view", "list", "status"],
  run: ["view", "list", "watch"],
  repo: ["view", "list"],
  release: ["view", "list"],
  workflow: ["view", "list"],
  label: ["list"],
  cache: ["list"],
  gist: ["view", "list"],
  auth: ["status"],
  search: ["repos", "issues", "prs", "commits", "code"],
};

const GH_API_FIELD_FLAGS = ["-f", "-F", "--field", "--raw-field", "--input"];

const tokenize = (segment) =>
  segment
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/^['"]|['"]$/g, ""));

const hasFlag = (tokens, flags) =>
  tokens.some((token) =>
    flags.some(
      (flag) =>
        token === flag ||
        token.startsWith(`${flag}=`) ||
        (!flag.startsWith("--") && token.startsWith(flag)),
    ),
  );

const apiMethod = (tokens) => {
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token === "-X" || token === "--method") return tokens[i + 1];
    if (token.startsWith("--method=")) return token.slice("--method=".length);
    if (token.startsWith("-X")) return token.slice(2);
  }
  return hasFlag(tokens, GH_API_FIELD_FLAGS) ? "POST" : "GET";
};

// GraphQL requests are always POSTs, so a query is told apart from a mutation
// by its text. Field values read from files (`=@path`) cannot be inspected.
const isReadOnlyGhApi = (tokens, endpoint) => {
  if (endpoint === "graphql") {
    return !/\bmutation\b/.test(cmd) && !/=@/.test(cmd) && !hasFlag(tokens, ["--input"]);
  }
  return ["GET", "HEAD"].includes((apiMethod(tokens) || "").toUpperCase());
};

const isReadOnlyGh = (tokens) => {
  const args = tokens.slice(1).filter((token) => !token.startsWith("-"));
  const [group, action] = args;
  if (!group || group === "help" || hasFlag(tokens, ["--help", "--version"])) {
    return true;
  }
  if (group === "status") return true;
  if (group === "api") return isReadOnlyGhApi(tokens, action);
  return (GH_READ_SUBCOMMANDS[group] || []).includes(action);
};

// Split on shell separators so each chained gh invocation is checked on its own.
const ghSegments = cmd
  .split(/[;&|\n`()]/)
  .map((segment) => segment.match(/\bgh\s.*/))
  .filter(Boolean)
  .map((match) => tokenize(match[0]));

const blocked = ghSegments.find((tokens) => !isReadOnlyGh(tokens));

if (blocked) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `\`${blocked.slice(0, 3).join(" ")}\` may change state on GitHub. Only read-only gh commands are allowed — ask the user to run this command on your behalf. If you disagree with this reponse, raise it to the user.`,
      },
    }),
  );
  process.exit(2);
}
