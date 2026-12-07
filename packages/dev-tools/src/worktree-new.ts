// `pnpm worktree:new [branch]`: branches from the current commit into a new worktree beside the
// main checkout, copies untracked local files into it, installs dependencies and opens VSCode.
import { cancel, intro, isCancel, log, outro, text } from "@clack/prompts";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { git, mainWorktreePath, worktreeDir } from "./git.ts";

/** Gitignored files to copy from the current checkout, relative to the repo root. */
const COPIED_FILES = ["packages/web/.env"];

const source = git(process.cwd(), "rev-parse", "--show-toplevel");
const mainPath = mainWorktreePath(source);

function branchProblem(name: string): string | undefined {
  if (name.trim() === "") return "Enter a branch name";
  try {
    git(source, "check-ref-format", "--branch", name);
  } catch {
    return `"${name}" is not a valid branch name`;
  }
  try {
    git(source, "show-ref", "--verify", "--quiet", `refs/heads/${name}`);
    return `Branch "${name}" already exists`;
  } catch {
    // Not found: the name is free.
  }
  const dir = worktreeDir(mainPath, name);
  if (existsSync(dir)) return `${dir} already exists`;
  return undefined;
}

intro("New worktree");

let branch = process.argv[2];
if (branch === undefined) {
  const answer = await text({ message: "Branch name", validate: (v) => branchProblem(v ?? "") });
  if (isCancel(answer)) {
    cancel("Cancelled");
    process.exit(1);
  }
  branch = answer;
} else {
  const problem = branchProblem(branch);
  if (problem !== undefined) {
    cancel(problem);
    process.exit(1);
  }
}

const dir = worktreeDir(mainPath, branch);
const commit = git(source, "rev-parse", "--short", "HEAD");
git(source, "worktree", "add", "-b", branch, dir, "HEAD");
log.success(`Created ${dir} on branch ${branch} from ${commit}`);

for (const file of COPIED_FILES) {
  const from = join(source, file);
  if (!existsSync(from)) {
    log.warn(`Skipped ${file}: not found in ${source}`);
    continue;
  }
  mkdirSync(dirname(join(dir, file)), { recursive: true });
  copyFileSync(from, join(dir, file));
  log.info(`Copied ${file}`);
}

// pnpm hard-links packages from its global store, so this is fast when the lockfile is unchanged.
log.step("pnpm install --prefer-offline");
const install = spawnSync("pnpm", ["install", "--prefer-offline"], { cwd: dir, stdio: "inherit" });
if (install.status !== 0) log.error("pnpm install failed; run it again inside the worktree");

const opened = spawnSync("code", ["-n", dir], { stdio: "ignore" });
if (opened.error !== undefined && process.platform === "darwin") {
  // The `code` shell command is optional; fall back to the app bundle.
  spawnSync("open", ["-a", "Visual Studio Code", dir], { stdio: "ignore" });
}

outro(`Ready: ${dir}`);
