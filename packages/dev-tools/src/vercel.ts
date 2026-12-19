import { execFileSync } from "node:child_process";

/** A deployment's progress, from the commit status the Vercel GitHub app sets. */
export interface VercelStatus {
  state: "pending" | "success" | "failure" | "error";
  description: string;
  url: string | undefined;
}

/** The fields used from GitHub's combined status for a commit. */
interface CombinedStatus {
  statuses: {
    context: string;
    state: VercelStatus["state"];
    description: string | null;
    target_url: string | null;
  }[];
}

/** Vercel's entry in a commit's combined status; undefined until Vercel reports on the commit. */
export function vercelStatus(combined: CombinedStatus): VercelStatus | undefined {
  // The context is "Vercel", or "Vercel – <project>" when several projects deploy the repository.
  const status = combined.statuses.find((s) => s.context.startsWith("Vercel"));
  if (status === undefined) return undefined;
  return {
    state: status.state,
    description: status.description ?? status.state,
    url: status.target_url ?? undefined,
  };
}

/** Runs the GitHub CLI in a checkout, which fills in `{owner}` and `{repo}` from its remote. */
export function gh(cwd: string, ...args: string[]): string {
  return execFileSync("gh", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** The newest commit on `branch` on GitHub, as its full hash and subject line. */
export function fetchBranchHead(cwd: string, branch: string): { sha: string; subject: string } {
  const head = gh(
    cwd,
    "api",
    `repos/{owner}/{repo}/commits/${branch}`,
    "--jq",
    '.sha + " " + (.commit.message | split("\\n")[0])',
  );
  const space = head.indexOf(" ");
  return { sha: head.slice(0, space), subject: head.slice(space + 1) };
}

/** Vercel's status for `sha`, read from GitHub. */
export function fetchVercelStatus(cwd: string, sha: string): VercelStatus | undefined {
  const json = gh(cwd, "api", `repos/{owner}/{repo}/commits/${sha}/status`);
  const combined: unknown = JSON.parse(json);
  if (!isCombinedStatus(combined)) throw new Error(`Unexpected response from GitHub: ${json}`);
  return vercelStatus(combined);
}

function isCombinedStatus(value: unknown): value is CombinedStatus {
  return (
    typeof value === "object" &&
    value !== null &&
    "statuses" in value &&
    Array.isArray(value.statuses)
  );
}
