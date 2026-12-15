import { beforeEach, describe, expect, it } from "vitest";
import type { DataContext } from "./context";
import { listDiscoverable } from "./discover";
import { setHandle } from "./profiles";
import { createRecommendation } from "./recommendations";
import { addGodTier, createTestContext, insertUser, severance } from "./testing";

let ctx: DataContext;

beforeEach(async () => {
  ctx = await createTestContext();
  await insertUser(ctx, { id: "user-a", name: "Ada", email: "ada@example.com" });
  await insertUser(ctx, { id: "user-b", name: "Bo", email: "bo@example.com" });
  await insertUser(ctx, { id: "user-c", name: "Cy", email: "cy@example.com" });
});

describe("listDiscoverable", () => {
  it("lists everyone with a handle alphabetically, including those with nothing recommended", async () => {
    await setHandle(ctx, "user-a", "zed");
    await setHandle(ctx, "user-b", "bob");
    await createRecommendation(ctx, "user-b", severance);

    expect(await listDiscoverable(ctx)).toEqual([
      { handle: "bob", recommended: 0, picks: [] },
      { handle: "zed", recommended: 0, picks: [] },
    ]);
  });

  it("picks up to three God-tier titles, most recently consumed first", async () => {
    await setHandle(ctx, "user-a", "ada");
    await addGodTier(ctx, "user-a", "tv", 4);
    await createRecommendation(
      ctx,
      "user-a",
      { title: "Close", kind: "movie" },
      { consumed: true, rating: "2" },
    );
    await createRecommendation(ctx, "user-a", severance);

    expect(await listDiscoverable(ctx)).toEqual([
      {
        handle: "ada",
        recommended: 5, // 4 God-tier and 1 Close to Perfection; To consume doesn't count
        picks: [
          { title: "tv 4", imageUrl: null, rating: 1 },
          { title: "tv 3", imageUrl: null, rating: 1 },
          { title: "tv 2", imageUrl: null, rating: 1 },
        ],
      },
    ]);
  });

  it("without God-tier titles, picks the single highest-rated one", async () => {
    await setHandle(ctx, "user-a", "ada");
    await createRecommendation(ctx, "user-a", severance, { consumed: true, rating: "3" });
    await createRecommendation(ctx, "user-a", { title: "Unrated", kind: "tv" }, { consumed: true });

    expect(await listDiscoverable(ctx)).toEqual([
      {
        handle: "ada",
        recommended: 2,
        picks: [{ title: "Severance", imageUrl: severance.imageUrl, rating: 3 }],
      },
    ]);
  });

  it("without any ratings, picks the most recently consumed title", async () => {
    await setHandle(ctx, "user-a", "ada");
    await createRecommendation(ctx, "user-a", { title: "Older", kind: "tv" }, { consumed: true });
    await createRecommendation(ctx, "user-a", { title: "Newer", kind: "tv" }, { consumed: true });

    expect(await listDiscoverable(ctx)).toEqual([
      { handle: "ada", recommended: 2, picks: [{ title: "Newer", imageUrl: null, rating: null }] },
    ]);
  });
});
