// `pnpm worktree:delete`: pick a worktree, then remove it and delete its branch, warning first
// if that would lose uncommitted or unpushed work.
import { cancel, confirm, intro, isCancel, log, outro, select } from "@clack/prompts";
import { styleText } from "node:util";
import { deletionWarnings, git, listWorktrees, mainWorktreePath, worktreeStatus } from "./git.ts";

const current = git(process.cwd(), "rev-parse", "--show-toplevel");
const mainPath = mainWorktreePath(current);

function exitCancelled(message = "Cancelled"): never {
  cancel(message);
  process.exit(1);
}

intro("Delete worktree");

const candidates = listWorktrees(mainPath)
  .filter((w) => !w.isMain && w.path !== current)
  .map((worktree) => {
    const status = worktreeStatus(worktree, mainPath);
    return { worktree, status, warnings: deletionWarnings(status) };
  });

if (candidates.length === 0) {
  outro("No other worktrees to delete");
  process.exit(0);
}

const choice = await select({
  message: "Which worktree?",
  options: candidates.map((c) => {
    const notes = [...(c.status.missing ? ["directory missing"] : []), ...c.warnings];
    const state =
      notes.length > 0
        ? styleText("yellow", notes.join(", "))
        : styleText("green", c.status.remote ? "pushed" : "clean");
    return {
      value: c,
      label: `${c.worktree.branch ?? "(detached HEAD)"}  ${state}`,
      hint: c.worktree.path,
    };
  }),
});
if (isCancel(choice)) exitCancelled();

for (const warning of choice.warnings) log.warn(`${choice.worktree.branch ?? "HEAD"}: ${warning}`);
const what =
  choice.worktree.branch === undefined ? "this worktree" : "this worktree and its branch";
const proceed = await confirm({
  message: choice.warnings.length > 0 ? `Delete ${what} anyway?` : `Delete ${what}?`,
  initialValue: choice.warnings.length === 0,
});
if (isCancel(proceed) || !proceed) exitCancelled("Nothing deleted");

const { worktree, status } = choice;
if (status.missing) {
  git(mainPath, "worktree", "prune");
} else {
  // --force: the user has already confirmed losing any uncommitted changes.
  git(mainPath, "worktree", "remove", "--force", worktree.path);
}
log.success(`Removed ${worktree.path}`);
if (worktree.branch !== undefined) {
  git(mainPath, "branch", "-D", worktree.branch);
  log.success(`Deleted branch ${worktree.branch}`);
}
outro("Done");
