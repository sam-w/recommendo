import { beforeEach, describe, expect, it } from "vitest";
import type { DataContext } from "./context";
import { user } from "./db/schema";
import {
  getHiddenServices,
  parseHiddenServices,
  setServiceHidden,
  setViewerServiceHidden,
  viewerHiddenServices,
  withServiceHidden,
} from "./preferences";
import { createTestContext, fakeCookies, insertUser, signedInLocals } from "./testing";

let ctx: DataContext;

beforeEach(async () => {
  ctx = await createTestContext();
  await insertUser(ctx, { id: "user-a", name: "Ada", email: "ada@example.com" });
});

describe("parseHiddenServices", () => {
  it("reads comma-separated ids, dropping malformed and repeated ones", () => {
    expect(parseHiddenServices("binge,stan,,Bad Id,binge,tmdb-2285")).toEqual([
      "binge",
      "stan",
      "tmdb-2285",
    ]);
  });

  it("is empty without a cookie", () => {
    expect(parseHiddenServices(undefined)).toEqual([]);
  });

  it("keeps the newest 100", () => {
    const ids = Array.from({ length: 105 }, (_, i) => `s${i}`);

    const kept = parseHiddenServices(ids.join(","));

    expect(kept).toHaveLength(100);
    expect(kept[0]).toBe("s5");
  });
});

describe("withServiceHidden", () => {
  it("adds to the end and removes", () => {
    expect(withServiceHidden(["binge"], "stan", true)).toEqual(["binge", "stan"]);
    expect(withServiceHidden(["binge", "stan"], "binge", false)).toEqual(["stan"]);
  });

  it("does not add an id twice", () => {
    expect(withServiceHidden(["binge", "stan"], "binge", true)).toEqual(["stan", "binge"]);
  });
});

describe("setServiceHidden", () => {
  it("saves hidden services to the user's preferences", async () => {
    expect(await getHiddenServices(ctx, "user-a")).toEqual([]);

    await setServiceHidden(ctx, "user-a", "binge", true);
    await setServiceHidden(ctx, "user-a", "stan", true);
    await setServiceHidden(ctx, "user-a", "binge", false);

    expect(await getHiddenServices(ctx, "user-a")).toEqual(["stan"]);
  });

  it("is deleted with the user", async () => {
    await setServiceHidden(ctx, "user-a", "binge", true);

    await ctx.db.delete(user);

    expect(await ctx.db.query.preferences.findMany()).toEqual([]);
  });
});

describe("viewer preferences", () => {
  const ada = signedInLocals("user-a", "ada@example.com");

  it("uses the account when signed in and leaves the cookie alone", async () => {
    const { jar, cookies } = fakeCookies({ "hidden-services": "stan" });

    await setViewerServiceHidden(ctx, { locals: ada, cookies }, "binge", true);

    expect(await viewerHiddenServices(ctx, { locals: ada, cookies })).toEqual(["binge"]);
    expect(jar.get("hidden-services")).toBe("stan");
  });

  it("uses the cookie when signed out", async () => {
    const { jar, cookies } = fakeCookies({ "hidden-services": "stan" });

    await setViewerServiceHidden(ctx, { locals: {}, cookies }, "binge", true);

    expect(jar.get("hidden-services")).toBe("stan,binge");
    expect(await viewerHiddenServices(ctx, { locals: {}, cookies })).toEqual(["stan", "binge"]);
    expect(await getHiddenServices(ctx, "user-a")).toEqual([]);
  });

  it("deletes the cookie when nothing is hidden", async () => {
    const { jar, cookies } = fakeCookies({ "hidden-services": "stan" });

    await setViewerServiceHidden(ctx, { locals: {}, cookies }, "stan", false);

    expect(jar.has("hidden-services")).toBe(false);
  });
});
