#!/usr/bin/env node

import { readFileSync } from "node:fs";

// Git write operations are performed by humans. Read-only git commands are allowed.

const d = JSON.parse(readFileSync(0, "utf8"));
const cmd = (d.tool_input || {}).command || "";

const WRITE_OPS = new Set([
  "commit",
  "push",
  "add",
  "reset",
  "restore",
  "rebase",
  "merge",
  "cherry-pick",
  "revert",
  "clean",
  "rm",
  "mv",
  "am",
  "apply",
  "init",
  "clone",
  "pull",
  "fetch",
  "checkout",
  "switch",
]);

// Global options that take a separate value, e.g. `git -C <dir> commit`.
const GLOBAL_OPTS_WITH_VALUE = new Set([
  "-C",
  "-c",
  "--git-dir",
  "--work-tree",
  "--namespace",
  "--exec-path",
  "--config-env",
]);

const positionals = (args) => args.filter((arg) => !arg.startsWith("-"));
const hasAny = (args, flags) => args.some((arg) => flags.includes(arg));

// Subcommands that are read-only in some forms and write in others.
const MIXED_OPS = {
  stash: (args) => !["list", "show"].includes(positionals(args)[0] ?? "push"),
  worktree: (args) => positionals(args)[0] !== "list",
  // `git branch` alone or with listing flags is read-only; a name creates one.
  branch: (args) =>
    positionals(args).length > 0 ||
    hasAny(args, [
      "-d",
      "-D",
      "--delete",
      "-m",
      "-M",
      "--move",
      "-c",
      "-C",
      "--copy",
      "-u",
      "--set-upstream-to",
      "--unset-upstream",
      "--edit-description",
    ]) ||
    args.some((arg) => arg.startsWith("--set-upstream-to=")),
  // `git tag` / `git tag -l <pattern>` lists; anything else creates or deletes.
  tag: (args) =>
    hasAny(args, ["-d", "--delete", "-a", "-s", "-f", "--force"]) ||
    (positionals(args).length > 0 && !hasAny(args, ["-l", "--list"])),
};

const tokenize = (segment) =>
  segment
    .trim()
    .split(/\s+/)
    .map((token) => token.replace(/^['"]|['"]$/g, ""));

// Returns the subcommand and its arguments, skipping git's global options.
const parseGit = (tokens) => {
  let i = 1;
  while (i < tokens.length && tokens[i].startsWith("-")) {
    i += GLOBAL_OPTS_WITH_VALUE.has(tokens[i]) ? 2 : 1;
  }
  return { sub: tokens[i], args: tokens.slice(i + 1) };
};

const isWrite = ({ sub, args }) =>
  sub !== undefined && (WRITE_OPS.has(sub) || (MIXED_OPS[sub]?.(args) ?? false));

// Split on shell separators so each chained git invocation is checked on its own.
const gitCalls = cmd
  .split(/[;&|\n`()]/)
  .map((segment) => segment.match(/(?:^|\s|\/)git\s.*/))
  .filter(Boolean)
  .map((match) => parseGit(tokenize(match[0].replace(/^[\s/]/, ""))));

const blocked = gitCalls.find(isWrite);

if (blocked) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `git ${blocked.sub} is a write operation. Git write operations are performed by humans only. If you disagree with this reponse, raise it to the user.`,
      },
    }),
  );
  process.exit(2);
}
