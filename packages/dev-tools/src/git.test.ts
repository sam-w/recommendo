import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deletionWarnings,
  git,
  listWorktrees,
  mainWorktreePath,
  parseWorktreeList,
  worktreeDir,
  worktreeStatus,
} from "./git.ts";

describe("parseWorktreeList", () => {
  it("reads paths and branches, marking the first entry as main", () => {
    const porcelain = [
      "worktree /code/app",
      "HEAD 1111111111111111111111111111111111111111",
      "branch refs/heads/main",
      "",
      "worktree /code/app-worktrees/feature-x",
      "HEAD 2222222222222222222222222222222222222222",
      "branch refs/heads/feature/x",
      "",
      "worktree /code/app-worktrees/detached",
      "HEAD 3333333333333333333333333333333333333333",
      "detached",
      "prunable gitdir file points to non-existent location",
      "",
    ].join("\n");

    expect(parseWorktreeList(porcelain)).toEqual([
      { path: "/code/app", branch: "main", isMain: true },
      { path: "/code/app-worktrees/feature-x", branch: "feature/x", isMain: false },
      { path: "/code/app-worktrees/detached", branch: undefined, isMain: false },
    ]);
  });
});

describe("worktreeDir", () => {
  it("puts worktrees in a sibling folder, flattening slashes in the branch name", () => {
    expect(worktreeDir("/code/app", "feature/x")).toBe("/code/app-worktrees/feature-x");
  });
});

describe("deletionWarnings", () => {
  it("is empty for a clean, fully pushed branch", () => {
    const status = {
      remote: { kind: "pushed", unpushedCommits: 0 },
      uncommittedChanges: false,
      missing: false,
    } as const;
    expect(deletionWarnings(status)).toEqual([]);
  });

  it("lists every way work could be lost", () => {
    const status = {
      remote: { kind: "pushed", unpushedCommits: 2 },
      uncommittedChanges: true,
      missing: false,
    } as const;
    expect(deletionWarnings(status)).toEqual(["uncommitted changes", "2 unpushed commits"]);
  });

  it("warns when the branch has no remote", () => {
    const status = {
      remote: { kind: "no-remote" },
      uncommittedChanges: false,
      missing: false,
    } as const;
    expect(deletionWarnings(status)).toEqual(["no remote branch"]);
  });
});

function commit(cwd: string, file: string) {
  writeFileSync(join(cwd, file), file);
  git(cwd, "add", file);
  git(cwd, "commit", "-m", file);
}

describe("worktreeStatus against real repositories", () => {
  let root: string;
  let repo: string;

  function featureWorktree() {
    const path = join(root, "feature");
    git(repo, "worktree", "add", "-b", "feature", path);
    const worktree = listWorktrees(repo).find((w) => w.branch === "feature");
    if (worktree === undefined) throw new Error("feature worktree not listed");
    return worktree;
  }

  beforeEach(() => {
    // realpath: macOS tmpdir is a symlink, and git reports resolved paths.
    root = realpathSync(mkdtempSync(join(tmpdir(), "worktree-test-")));
    repo = join(root, "repo");
    git(root, "init", "--bare", "remote.git");
    git(root, "init", "-b", "main", "repo");
    for (const [key, value] of [
      ["user.name", "Test"],
      ["user.email", "test@example.com"],
      ["commit.gpgsign", "false"],
      ["core.hooksPath", "/dev/null"],
    ] as const) {
      git(repo, "config", key, value);
    }
    git(repo, "remote", "add", "origin", join(root, "remote.git"));
    commit(repo, "readme");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(root, { recursive: true, force: true });
  });

  it("acts on the repo at cwd even when run from a git hook", () => {
    // Git exports these to hooks, so tests run by a pre-commit hook inherit them.
    git(root, "init", "-b", "main", "decoy");
    vi.stubEnv("GIT_DIR", join(root, "decoy", ".git"));
    vi.stubEnv("GIT_INDEX_FILE", join(root, "decoy", ".git", "index"));

    commit(repo, "hooked");

    vi.unstubAllEnvs();
    expect(git(repo, "log", "-1", "--format=%s")).toBe("hooked");
    expect(git(join(root, "decoy"), "status", "--porcelain")).toBe("");
  });

  it("finds the main checkout from inside a worktree", () => {
    const worktree = featureWorktree();
    expect(mainWorktreePath(worktree.path)).toBe(repo);
  });

  it("reports no remote for a branch that was never pushed", () => {
    const worktree = featureWorktree();
    expect(worktreeStatus(worktree, repo)).toEqual({
      remote: { kind: "no-remote" },
      uncommittedChanges: false,
      missing: false,
    });
  });

  it("counts commits not yet pushed to the upstream", () => {
    const worktree = featureWorktree();
    git(worktree.path, "push", "-u", "origin", "feature");
    commit(worktree.path, "one");
    commit(worktree.path, "two");
    expect(worktreeStatus(worktree, repo).remote).toEqual({ kind: "pushed", unpushedCommits: 2 });
  });

  it("compares against origin/<branch> when no upstream is set", () => {
    const worktree = featureWorktree();
    git(worktree.path, "push", "origin", "feature");
    commit(worktree.path, "one");
    expect(worktreeStatus(worktree, repo).remote).toEqual({ kind: "pushed", unpushedCommits: 1 });
  });

  it("detects uncommitted and untracked files", () => {
    const worktree = featureWorktree();
    writeFileSync(join(worktree.path, "scratch"), "");
    expect(worktreeStatus(worktree, repo).uncommittedChanges).toBe(true);
  });

  it("flags a worktree whose directory was deleted", () => {
    const worktree = featureWorktree();
    rmSync(worktree.path, { recursive: true });
    expect(worktreeStatus(worktree, repo)).toEqual({
      remote: { kind: "no-remote" },
      uncommittedChanges: false,
      missing: true,
    });
  });
});
