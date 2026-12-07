import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";

// Variables that override which repository git acts on (`git rev-parse --local-env-vars`). Git
// exports some of them to hooks, so they are dropped to make `cwd` decide the repository.
const REPO_ENV_VARS = new Set([
  "GIT_ALTERNATE_OBJECT_DIRECTORIES",
  "GIT_CONFIG",
  "GIT_CONFIG_PARAMETERS",
  "GIT_CONFIG_COUNT",
  "GIT_OBJECT_DIRECTORY",
  "GIT_DIR",
  "GIT_WORK_TREE",
  "GIT_IMPLICIT_WORK_TREE",
  "GIT_GRAFT_FILE",
  "GIT_INDEX_FILE",
  "GIT_NO_REPLACE_OBJECTS",
  "GIT_REPLACE_REF_BASE",
  "GIT_PREFIX",
  "GIT_SHALLOW_FILE",
  "GIT_COMMON_DIR",
]);

export function git(cwd: string, ...args: string[]): string {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !REPO_ENV_VARS.has(key)),
  );
  return execFileSync("git", args, {
    cwd,
    env,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function gitSucceeds(cwd: string, ...args: string[]): boolean {
  try {
    git(cwd, ...args);
    return true;
  } catch {
    return false;
  }
}

export interface Worktree {
  path: string;
  /** Short branch name; undefined when HEAD is detached. */
  branch: string | undefined;
  isMain: boolean;
}

/** Parses `git worktree list --porcelain`. The first entry is always the main worktree. */
export function parseWorktreeList(porcelain: string): Worktree[] {
  return porcelain
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0)
    .map((block, index) => {
      const lines = block.split("\n");
      const path = lines.find((l) => l.startsWith("worktree "))?.slice("worktree ".length);
      if (path === undefined) throw new Error(`Unexpected worktree entry:\n${block}`);
      const ref = lines.find((l) => l.startsWith("branch "))?.slice("branch ".length);
      return { path, branch: ref?.replace(/^refs\/heads\//, ""), isMain: index === 0 };
    });
}

export function listWorktrees(cwd: string): Worktree[] {
  return parseWorktreeList(git(cwd, "worktree", "list", "--porcelain"));
}

export function mainWorktreePath(cwd: string): string {
  return dirname(git(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir"));
}

/** Worktrees live beside the main checkout: `<parent>/<repo>-worktrees/<branch>`. */
export function worktreeDir(mainPath: string, branch: string): string {
  return join(dirname(mainPath), `${basename(mainPath)}-worktrees`, branch.replaceAll("/", "-"));
}

export type RemoteStatus = { kind: "no-remote" } | { kind: "pushed"; unpushedCommits: number };

export interface WorktreeStatus {
  /** Undefined when HEAD is detached. */
  remote: RemoteStatus | undefined;
  uncommittedChanges: boolean;
  missing: boolean;
}

/** The branch's upstream, or `origin/<branch>` when no upstream is configured. */
function remoteRef(cwd: string, branch: string): string | undefined {
  try {
    return git(cwd, "rev-parse", "--abbrev-ref", "--symbolic-full-name", `${branch}@{upstream}`);
  } catch {
    const fallback = `refs/remotes/origin/${branch}`;
    return gitSucceeds(cwd, "show-ref", "--verify", "--quiet", fallback) ? fallback : undefined;
  }
}

/** `repoPath` is any checkout of the repository, used for ref lookups. */
export function worktreeStatus(worktree: Worktree, repoPath: string): WorktreeStatus {
  const missing = !existsSync(worktree.path);
  const uncommittedChanges = !missing && git(worktree.path, "status", "--porcelain") !== "";
  if (worktree.branch === undefined) return { remote: undefined, uncommittedChanges, missing };

  const remote = remoteRef(repoPath, worktree.branch);
  if (remote === undefined) return { remote: { kind: "no-remote" }, uncommittedChanges, missing };

  const unpushedCommits = Number(
    git(repoPath, "rev-list", "--count", `${remote}..refs/heads/${worktree.branch}`),
  );
  return { remote: { kind: "pushed", unpushedCommits }, uncommittedChanges, missing };
}

/** Reasons deleting this worktree and its branch could lose work; empty when it is safe. */
export function deletionWarnings(status: WorktreeStatus): string[] {
  const warnings: string[] = [];
  if (status.uncommittedChanges) warnings.push("uncommitted changes");
  if (status.remote?.kind === "no-remote") warnings.push("no remote branch");
  if (status.remote?.kind === "pushed" && status.remote.unpushedCommits > 0) {
    const n = status.remote.unpushedCommits;
    warnings.push(`${n} unpushed commit${n === 1 ? "" : "s"}`);
  }
  return warnings;
}
