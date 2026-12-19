// `pnpm deploy:wait`: finds the production deployment Vercel is working on, which is the newest
// commit on GitHub's `main`, and waits for it to finish. Reads the commit status the Vercel GitHub
// app sets, so it needs `gh auth login` but no Vercel token.
import { cancel, intro, log, outro, spinner } from "@clack/prompts";
import { setTimeout as sleep } from "node:timers/promises";
import { fetchBranchHead, fetchVercelStatus, type VercelStatus } from "./vercel.ts";

const BRANCH = "main";
const POLL_INTERVAL_MS = 5_000;
// Vercel usually reports within seconds of a push; a long silence means it isn't watching.
const FIRST_REPORT_TIMEOUT_MS = 120_000; // 2 minutes
const DEPLOY_TIMEOUT_MS = 900_000; // 15 minutes

function fail(message: string): never {
  cancel(message);
  process.exit(1);
}

function errorText(error: unknown): string {
  // execFileSync errors carry the command's stderr, which says why it failed.
  if (error instanceof Error && "stderr" in error && String(error.stderr).trim() !== "") {
    return String(error.stderr).trim();
  }
  return error instanceof Error ? error.message : String(error);
}

const cwd = process.cwd();

intro("Deployment");

let head: { sha: string; subject: string };
try {
  head = fetchBranchHead(cwd, BRANCH);
} catch (error) {
  fail(`Couldn't read ${BRANCH} from GitHub: ${errorText(error)}`);
}
const shortSha = head.sha.slice(0, 7);
log.info(`${BRANCH} is at ${shortSha} ${head.subject}`);

const watching = spinner({ indicator: "timer" });
watching.start("Waiting for Vercel to report");
const started = Date.now();
let status: VercelStatus | undefined;
for (;;) {
  try {
    status = fetchVercelStatus(cwd, head.sha);
  } catch (error) {
    watching.error("Couldn't read the deployment's status from GitHub");
    fail(errorText(error));
  }
  if (status !== undefined && status.state !== "pending") break;

  const waited = Date.now() - started;
  if (status === undefined && waited > FIRST_REPORT_TIMEOUT_MS) {
    watching.error(`Vercel hasn't reported on ${shortSha}`);
    fail("Check the Vercel GitHub app can see the repository");
  }
  if (waited > DEPLOY_TIMEOUT_MS) {
    watching.error(`Still deploying after 15 minutes: ${status?.url ?? ""}`);
    fail("Stopped waiting");
  }
  if (status !== undefined) watching.message(status.description);
  await sleep(POLL_INTERVAL_MS);
}

if (status.state === "success") {
  watching.stop(status.description);
  outro(`Deployed ${shortSha}: ${status.url ?? ""}`);
} else {
  watching.error(status.description);
  fail(`Deployment ${status.state}: ${status.url ?? ""}`);
}
