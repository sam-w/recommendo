import { describe, expect, it } from "vitest";
import { vercelStatus } from "./vercel.ts";

const URL = "https://vercel.com/team/project/abc123";
const CI_FAILED = {
  context: "ci",
  state: "failure",
  description: "failed",
  target_url: null,
} as const;

describe("vercelStatus", () => {
  it("is undefined until Vercel reports", () => {
    expect(vercelStatus({ statuses: [] })).toBeUndefined();
    expect(vercelStatus({ statuses: [CI_FAILED] })).toBeUndefined();
  });

  it("reads Vercel's entry, including a per-project context", () => {
    const status = vercelStatus({
      statuses: [
        CI_FAILED,
        {
          context: "Vercel – recommendo",
          state: "pending",
          description: "Vercel is deploying your app",
          target_url: URL,
        },
      ],
    });
    expect(status).toEqual({
      state: "pending",
      description: "Vercel is deploying your app",
      url: URL,
    });
  });

  it("falls back to the state when there is no description", () => {
    const status = vercelStatus({
      statuses: [{ context: "Vercel", state: "error", description: null, target_url: null }],
    });
    expect(status).toEqual({ state: "error", description: "error", url: undefined });
  });
});
